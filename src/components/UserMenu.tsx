/**
 * TaskZA User Menu
 *
 * Avatar button in the navbar that opens a dropdown with Profile, Settings
 * and Log out. Log out opens a confirmation dialog with clearly visible
 * Cancel and Log out buttons.
 *
 * ASSUMPTIONS (adjust to match your project):
 *  - useAuth() returns { user, logout }
 *  - routes are /profile and /settings
 *  - user.name and user.email hold the display name and email
 */

"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";

const itemClass =
  "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-navy transition-colors hover:bg-emerald/10 focus:bg-emerald/10 focus:outline-none";

export default function UserMenu() {
  const router = useRouter();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { user, logout } = useAuth() as any;
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const name: string = user?.name || user?.email?.split("@")[0] || "Account";
  const initial = name.charAt(0).toUpperCase();

  // Close the dropdown on outside click or Escape; Escape also closes the dialog.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        if (!loggingOut) setConfirming(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [loggingOut]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      router.push("/login");
    } finally {
      setLoggingOut(false);
      setConfirming(false);
    }
  };

  return (
    <>
      <div ref={wrapRef} className="relative">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-haspopup="menu"
          aria-expanded={open}
          className="flex items-center gap-2 rounded-full border border-navy/15 bg-white py-1 pl-1 pr-3 shadow-sm transition-colors hover:border-emerald focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald/50"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald text-sm font-bold text-navy">
            {initial}
          </span>
          <span className="hidden max-w-[8rem] truncate text-sm font-semibold text-navy sm:block">{name}</span>
          <svg className={`h-4 w-4 text-navy transition-transform ${open ? "rotate-180" : ""}`} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 8l5 5 5-5" />
          </svg>
        </button>

        {open && (
          <div role="menu" className="absolute right-0 z-50 mt-2 w-64 rounded-2xl border border-navy/10 bg-white p-2 shadow-xl">
            <div className="border-b border-navy/10 px-3 pb-3 pt-2">
              <p className="truncate text-sm font-bold text-navy">{name}</p>
              {user?.email && <p className="truncate text-xs text-gray-500">{user.email}</p>}
            </div>

            <div className="py-2">
              <Link href="/profile" role="menuitem" onClick={() => setOpen(false)} className={itemClass}>
                <svg className="h-4 w-4 text-emerald" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
                </svg>
                My profile
              </Link>
              <Link href="/settings" role="menuitem" onClick={() => setOpen(false)} className={itemClass}>
                <svg className="h-4 w-4 text-emerald" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
                </svg>
                Settings
              </Link>
            </div>

            <div className="border-t border-navy/10 pt-2">
              <button
                type="button"
                role="menuitem"
                onClick={() => { setOpen(false); setConfirming(true); }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-red-600 transition-colors hover:bg-red-50 focus:bg-red-50 focus:outline-none"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5" /><path d="M21 12H9" />
                </svg>
                Log out
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Log out confirmation */}
      {confirming && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-navy/60 p-4 backdrop-blur-sm"
          onMouseDown={(e) => { if (e.target === e.currentTarget && !loggingOut) setConfirming(false); }}
        >
          <div role="dialog" aria-modal="true" aria-labelledby="logout-title" className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <h2 id="logout-title" className="text-xl font-bold text-navy">Log out of TaskZA?</h2>
            <p className="mt-2 text-sm text-gray-600">You&apos;ll need to sign in again to see your jobs and tasks.</p>
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                autoFocus
                disabled={loggingOut}
                onClick={() => setConfirming(false)}
                className="flex-1 rounded-full border-2 border-navy bg-white py-2.5 text-sm font-semibold text-navy transition-colors hover:bg-navy hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={loggingOut}
                onClick={handleLogout}
                className="flex-1 rounded-full bg-red-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400 disabled:opacity-60"
              >
                {loggingOut ? "Logging out..." : "Log out"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
