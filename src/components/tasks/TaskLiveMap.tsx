
/**
 * Live map card for a task (Uber-style).
 * - Shows pickup (A), drop-off (B), the route, the time left and trip progress.
 * - Tasker: chooses whether to share their live position. The choice is remembered.
 * - Customer: sees the tasker's fresh live position and how far away they are.
 */

"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { Task } from "@/data/mockTasks";
import {
  formatDistance,
  formatEta,
  geocodeAddress,
  getRoute,
  haversineM,
  type LatLng,
  type RouteInfo,
} from "@/lib/geo";
import {
  useSharedLocation,
  useSharePref,
  useTaskerLocation,
} from "@/hooks/useLiveLocation";

const TaskMap = dynamic(() => import("./TaskMap"), {
  ssr: false,
  loading: () => (
    <div
      className="h-full w-full animate-pulse bg-gray-200"
      aria-label="Loading map"
    />
  ),
});

const FRESH_MS = 45_000;

const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));

export default function TaskLiveMap({
  task,
  isTasker,
  isCustomer,
}: {
  task: Task;
  isTasker: boolean;
  isCustomer: boolean;
}) {
  const status = task.status;

  const isAccepted = status === "accepted";
  const isRunning =
    status === "in_progress" ||
    status === "in-progress" ||
    status === "on-the-way";

  const isActive = isAccepted || isRunning;
  const isDone = status === "completed";

  const [pickup, setPickup] = useState<LatLng | null>(null);
  const [dropoff, setDropoff] = useState<LatLng | null>(null);
  const [route, setRoute] = useState<RouteInfo | null>(null);
  const [placesLoaded, setPlacesLoaded] = useState(false);
  const [leg, setLeg] = useState<RouteInfo | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const lastLeg = useRef<{ from: LatLng; at: number } | null>(null);

  // Resolve pickup and drop-off addresses.
  useEffect(() => {
    let cancelled = false;

    setPlacesLoaded(false);
    setPickup(null);
    setDropoff(null);
    setRoute(null);

    (async () => {
      const a = await geocodeAddress(task.pickupAddress);
      const b = await geocodeAddress(task.destinationAddress, a);

      if (cancelled) return;

      setPickup(a);
      setDropoff(b);
      setPlacesLoaded(true);

      if (a && b) {
        const result = await getRoute(a, b);

        if (!cancelled) {
          setRoute(result);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [task.pickupAddress, task.destinationAddress]);

  // Tasker's saved sharing preference.
  const { enabled: wantsShare, set: setShare } = useSharePref(
    task.id,
    isRunning
  );

  const sharing = isTasker && isActive && wantsShare;

  // Tasker reads their own device location.
  const shared = useSharedLocation();
  const mine = shared.taskId === task.id ? shared : null;

  // Customer reads the tasker's saved location.
  const theirs = useTaskerLocation(task.id, isCustomer && isActive);

  // Refresh the freshness calculation.
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 5000);

    return () => window.clearInterval(timer);
  }, []);

  // A customer's location marker is only valid for 45 seconds.
  const customerSeesLive =
    isCustomer &&
    !!theirs.location &&
    now - theirs.location.updatedAt >= 0 &&
    now - theirs.location.updatedAt < FRESH_MS;

  // Never pass an old customer location to the map.
  const customerPoint: LatLng | null = customerSeesLive
    ? {
        lat: theirs.location!.lat,
        lng: theirs.location!.lng,
      }
    : null;

  const taskerPoint: LatLng | null = isTasker
    ? sharing
      ? mine?.position ?? null
      : null
    : customerPoint;

  const isLive = isTasker ? sharing : customerSeesLive;

  // Route to pickup before starting; route to drop-off after starting.
  const target = isAccepted ? pickup : dropoff;

  useEffect(() => {
    if (!taskerPoint || !target || !isActive) {
      setLeg(null);
      lastLeg.current = null;
      return;
    }

    const last = lastLeg.current;

    if (
      last &&
      haversineM(last.from, taskerPoint) < 200 &&
      Date.now() - last.at < 60_000
    ) {
      return;
    }

    lastLeg.current = {
      from: taskerPoint,
      at: Date.now(),
    };

    let cancelled = false;

    getRoute(taskerPoint, target).then((result) => {
      if (!cancelled) {
        setLeg(result);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    taskerPoint?.lat,
    taskerPoint?.lng,
    target?.lat,
    target?.lng,
    isActive,
  ]);

  const taskerName = task.taskerName || "Your tasker";
  const noPlaces = placesLoaded && !pickup && !dropoff;

  // Approximate trip progress based on the current route and remaining distance.
  const total =
    route?.distanceM ??
    (pickup && dropoff ? haversineM(pickup, dropoff) * 1.3 : null);

  const remaining =
    leg?.distanceM ??
    (taskerPoint && target
      ? haversineM(taskerPoint, target) * 1.3
      : null);

  let fraction = 0;

  if (isDone) {
    fraction = 1;
  } else if (isRunning && total && remaining != null) {
    fraction = clamp(1 - remaining / total, 0.03, 0.97);
  } else if (isRunning) {
    fraction = 0.05;
  }

  const stage = isDone
    ? "Delivered"
    : isRunning
      ? "On the way to the drop-off"
      : "Heading to the pickup";

  const hasLiveTrip =
    isActive && !!taskerPoint && remaining != null;

  return (
    <section
      className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm"
      aria-label="Live map"
    >
      <div className="relative isolate h-72 sm:h-96">
        {noPlaces ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 bg-gray-50 p-6 text-center">
            <p className="font-bold text-[#14243B]">
              We couldn&apos;t place these addresses on the map
            </p>

            <p className="max-w-sm text-sm text-gray-500">
              {task.pickupAddress || "Pickup"} →{" "}
              {task.destinationAddress || "Drop-off"}
            </p>
          </div>
        ) : (
          <TaskMap
            pickup={pickup}
            dropoff={dropoff}
            tasker={taskerPoint}
            route={route?.points ?? null}
            leg={leg?.points ?? null}
          />
        )}

        {/* Live status */}
        {isActive && (
          <div className="pointer-events-none absolute left-4 top-4 z-[500] flex items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-[#14243B] shadow-lg">
            <span className="relative flex h-2.5 w-2.5">
              <span
                className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${
                  isLive
                    ? "animate-ping bg-emerald-400"
                    : "bg-gray-300"
                }`}
              />

              <span
                className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                  isLive ? "bg-emerald-500" : "bg-gray-400"
                }`}
              />
            </span>

            {isTasker
              ? sharing
                ? "Sharing live location"
                : "Location off"
              : customerSeesLive
                ? "Live"
                : "Waiting for location"}
          </div>
        )}
      </div>

      <div className="space-y-5 p-5 sm:p-6">
        {/* ETA and distance */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              {stage}
            </p>

            {hasLiveTrip ? (
              <p className="text-3xl font-bold tabular-nums text-[#14243B]">
                {leg ? formatEta(leg.durationS) : "Nearby"}

                <span className="ml-2 text-base font-semibold text-gray-500">
                  {formatDistance(remaining!)} away
                </span>
              </p>
            ) : (
              <p className="text-lg font-bold text-[#14243B]">
                {route
                  ? `${formatDistance(route.distanceM)} · about ${formatEta(route.durationS)} trip`
                  : pickup && dropoff
                    ? `${formatDistance(
                        haversineM(pickup, dropoff)
                      )} between pickup and drop-off`
                    : "Route"}
              </p>
            )}
          </div>

          <p className="text-sm font-semibold text-gray-500">
            {Math.round(fraction * 100)}% of the trip
          </p>
        </div>

        {/* Trip progress */}
        <div
          role="img"
          aria-label={`Trip ${Math.round(fraction * 100)} percent complete`}
        >
          <div className="relative h-10">
            <div className="absolute left-4 right-4 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-gray-200" />

            <div
              className="absolute left-4 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-emerald-500 transition-all duration-1000"
              style={{
                width: `calc((100% - 2rem) * ${fraction})`,
              }}
            />

            <span className="absolute left-0 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border-[3px] border-white bg-emerald-600 text-xs font-bold text-white shadow">
              A
            </span>

            <span className="absolute right-0 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border-[3px] border-white bg-[#14243B] text-xs font-bold text-white shadow">
              B
            </span>

            {!isDone && (
              <span
                className="absolute top-1/2 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center transition-all duration-1000"
                style={{
                  left: `calc(1rem + (100% - 2rem) * ${fraction})`,
                }}
              >
                {isLive && (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-400 opacity-60" />
                )}

                <span className="relative inline-flex h-4 w-4 rounded-full border-[3px] border-white bg-blue-600 shadow" />
              </span>
            )}
          </div>

          <div className="flex justify-between text-xs font-semibold text-gray-500">
            <span>Pickup</span>
            <span>Drop-off</span>
          </div>
        </div>

        {/* Tasker location-sharing control */}
        {isTasker && isActive && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gray-50 p-4">
            <div className="max-w-md">
              <p className="text-sm font-bold text-[#14243B]">
                Share my live location
              </p>

              <p className="text-xs text-gray-500">
                Only {task.customerName || "the customer"} can see it, and it
                stops when the task is finished.
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={sharing}
              aria-label="Share my live location"
              onClick={() => setShare(!sharing)}
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                sharing ? "bg-emerald-600" : "bg-gray-300"
              }`}
            >
              <span
                className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
                  sharing ? "left-[1.4rem]" : "left-0.5"
                }`}
              />
            </button>
          </div>
        )}

        {/* Tasker's location errors */}
        {isTasker && sharing && mine?.error && (
          <p
            role="alert"
            className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800"
          >
            {mine.error}
          </p>
        )}

        {isTasker &&
          sharing &&
          !mine?.error &&
          !mine?.position && (
            <p className="text-sm text-gray-500">
              Finding your location...
            </p>
          )}

        {/* Customer location status */}
        {isCustomer && isActive && (
          <p className="text-sm text-gray-600">
            {customerSeesLive
              ? `${taskerName} is sharing their live location. Updated ${Math.max(
                  0,
                  Math.round(
                    (now - theirs.location!.updatedAt) / 1000
                  )
                )} seconds ago.`
              : `Live location is currently unavailable. ${taskerName}'s position will appear here when sharing is active.`}
          </p>
        )}
      </div>
    </section>
  );
}
