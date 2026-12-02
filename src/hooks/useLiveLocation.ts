"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { supabaseBrowser } from "@/lib/supabase";
import type { LatLng } from "@/lib/geo";

const SEND_EVERY_MS = 8_000;
const POLL_EVERY_MS = 5_000;

/* ---------- The tasker's "share my live location" choice, remembered per task ---------- */

const prefKey = (taskId: string) => `taskza_share_location_${taskId}`;
const PREF_EVENT = "taskza:share-pref";

function readPref(taskId: string): boolean | null {
  try {
    const value = localStorage.getItem(prefKey(taskId));
    return value === null ? null : value === "1";
  } catch {
    return null;
  }
}

export function writeSharePref(taskId: string, value: boolean) {
  try {
    localStorage.setItem(prefKey(taskId), value ? "1" : "0");
  } catch {
    /* storage blocked: the choice just won't be remembered */
  }
  window.dispatchEvent(new CustomEvent(PREF_EVENT, { detail: taskId }));
}

/**
 * The saved choice for a task, or `fallback` if the tasker never chose.
 * Once the switch is turned on it stays on, across reloads and on every page, until turned off.
 */
export function useSharePref(taskId: string, fallback: boolean) {
  const [saved, setSaved] = useState<boolean | null>(null);

  useEffect(() => {
    if (!taskId) return;
    const sync = () => setSaved(readPref(taskId));
    sync();
    window.addEventListener(PREF_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PREF_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [taskId]);

  return { enabled: saved ?? fallback, set: (value: boolean) => writeSharePref(taskId, value) };
}

/* ---------- The latest shared position, kept in one place so any component can read it ---------- */

type SharedLocation = {
  taskId: string | null;
  position: LatLng | null;
  error: string | null;
  lastSentAt: number | null;
};

let shared: SharedLocation = { taskId: null, position: null, error: null, lastSentAt: null };
const listeners = new Set<() => void>();

function setShared(patch: Partial<SharedLocation>) {
  shared = { ...shared, ...patch };
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export function useSharedLocation(): SharedLocation {
  return useSyncExternalStore(subscribe, () => shared, () => shared);
}

/**
 * TASKER side: while `enabled`, watches this device's position and sends it to the task every
 * few seconds. It runs from the always-on pill, so it keeps going on every page.
 * (Browsers only allow location on https:// pages or on localhost.)
 */
export function useShareLocation(taskId: string, enabled: boolean) {
  const lastSent = useRef(0);

  useEffect(() => {
    if (!enabled || !taskId) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setShared({ taskId, error: "This device can't share its location." });
      return;
    }
    setShared({ taskId, error: null });

    const watchId = navigator.geolocation.watchPosition(
      async (pos) => {
        const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setShared({ taskId, position: here });

        const now = Date.now();
        if (now - lastSent.current < SEND_EVERY_MS) return;
        lastSent.current = now;

        const { error } = await supabaseBrowser.rpc("update_task_location", {
          p_task_id: taskId,
          p_lat: here.lat,
          p_lng: here.lng,
          p_heading: pos.coords.heading ?? null,
          p_accuracy: pos.coords.accuracy ?? null,
        });
        if (error) setShared({ error: error.message });
        else setShared({ error: null, lastSentAt: now });
      },
      (geoError) =>
        setShared({
          error:
            geoError.code === 1
              ? "Location is blocked. Allow location access for this site in your browser settings."
              : "We couldn't get your location right now.",
        }),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [enabled, taskId]);
}

/** CUSTOMER side: the tasker's latest shared position, checked every 5 seconds. */
export function useTaskerLocation(taskId: string, enabled: boolean) {
  const [location, setLocation] = useState<
    (LatLng & { updatedAt: number }) | null
  >(null);

  useEffect(() => {
    let cancelled = false;

    // Never retain a previous task's location when tracking is disabled.
    if (!enabled || !taskId) {
      setLocation(null);
      return;
    }

    const load = async () => {
      if (document.visibilityState !== "visible") return;

      const { data, error } = await supabaseBrowser
        .from("task_locations")
        .select("lat, lng, updated_at")
        .eq("task_id", taskId)
        .maybeSingle();

      if (cancelled) return;

      if (error || !data) {
        setLocation(null);
        return;
      }

      setLocation({
        lat: Number(data.lat),
        lng: Number(data.lng),
        updatedAt: new Date(data.updated_at).getTime(),
      });
    };

    setLocation(null);
    void load();

    const timer = window.setInterval(() => {
      void load();
    }, POLL_EVERY_MS);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [taskId, enabled]);

  return { location };
}
