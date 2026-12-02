
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useTasks } from "@/hooks/useTasks";
import {
  useShareLocation,
  useSharePref,
  useTaskerLocation,
} from "@/hooks/useLiveLocation";

const ACTIVE = ["accepted", "in_progress", "in-progress", "on-the-way"];
const FRESH_MS = 45_000;

const clock = (ms: number) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;

  return (h > 0 ? [h, m, s] : [m, s])
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
};

export function ActiveTaskBanner() {
  const { user } = useAuth();
  const { tasks } = useTasks();
  const pathname = usePathname();

  const current = useMemo(() => {
    if (!user?.id) return undefined;

    const mine = tasks.filter(
      (task) =>
        ACTIVE.includes(task.status) &&
        (task.taskerId === user.id || task.customerId === user.id)
    );

    // Prefer a task that has already started.
    return mine.find((task) => task.status !== "accepted") ?? mine[0];
  }, [tasks, user?.id]);

  const running = !!current && current.status !== "accepted";
  const isTasker = !!current && current.taskerId === user?.id;
  const isCustomer = !!current && current.customerId === user?.id;
  const currentId = current?.id ?? "";

  // Tasker live-location sharing.
  const share = useSharePref(currentId, running);
  useShareLocation(currentId, isTasker && share.enabled);

  // Customer live-location tracking.
  const tasker = useTaskerLocation(currentId, isCustomer);

  // Keep the timer client-side.
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (!current || !running) return;

    setNow(Date.now());

    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => window.clearInterval(timer);
  }, [current?.id, running]);

  // Hide when there is no active task.
  if (!user || !current) return null;

  // Hide on the task's own page and authentication pages.
  if (
    pathname === `/tasks/${current.id}` ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup")
  ) {
    return null;
  }

  // Only show live location when it has been recently updated.
  const loc = tasker.location;

  const live =
    !!loc &&
    now > 0 &&
    now - loc.updatedAt < FRESH_MS;

  let label: string;

  if (isCustomer && live) {
    label = "Your tasker is nearby";
  } else if (running) {
    label = "Task in progress";
  } else if (isTasker) {
    label = "Task accepted. Ready to start?";
  } else {
    label = "Tasker assigned to your task";
  }

  return (
    <Link
      href={`/tasks/${current.id}`}
      className="fixed bottom-4 left-1/2 z-[60] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-full border border-white/10 bg-[#12243D] py-3 pl-4 pr-5 text-white shadow-2xl transition hover:bg-[#1A3556] focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
      aria-label={`${label}: ${current.title}. Open task`}
    >
      <span className="relative flex h-3 w-3 shrink-0">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-400" />
      </span>

      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold">
          {label}
        </span>

        <span className="block truncate text-xs text-slate-300">
          {current.title}
        </span>
      </span>

      {running && now > 0 && (
        <span className="font-mono text-sm font-bold tabular-nums text-emerald-300">
          {clock(now - now)}
        </span>
      )}

      <span aria-hidden="true" className="text-lg text-slate-300">
        →
      </span>
    </Link>
  );
}
