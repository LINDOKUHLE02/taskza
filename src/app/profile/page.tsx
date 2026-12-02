/**
 * TaskZA Profile Page
 * Overview of the signed-in person: identity, completeness, and (for taskers) services and rate.
 * Editing happens on /settings.
 */

"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useProfile } from "@/lib/useProfile";
import { getCompleteness } from "@/lib/profile";

const verificationText = {
  verified: { label: "Verified", cls: "bg-emerald/15 text-navy" },
  pending: { label: "Verification pending", cls: "bg-amber-100 text-amber-900" },
  unverified: { label: "Not verified yet", cls: "bg-gray-100 text-gray-700" },
} as const;

export default function ProfilePage() {
  const router = useRouter();
  const { user, profile, avatarUrl, email, displayName, isTasker, loading, error } = useProfile();

  useEffect(() => {
    if (!loading && !user) router.replace("/login?redirect=/profile");
  }, [loading, user, router]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 p-6" aria-busy="true">
        <div className="h-56 animate-pulse rounded-3xl bg-gray-200" />
        <div className="grid gap-6 md:grid-cols-3">
          <div className="h-48 animate-pulse rounded-3xl bg-gray-200 md:col-span-2" />
          <div className="h-48 animate-pulse rounded-3xl bg-gray-200" />
        </div>
      </div>
    );
  }
  if (!user) return null;

  const initial = displayName.charAt(0).toUpperCase();
  const completeness = getCompleteness(profile, isTasker);
  const verification = verificationText[profile?.verification_status ?? "unverified"];
  const memberSinceRaw = profile?.created_at || (user as { $createdAt?: string }).$createdAt;
  const memberSince = memberSinceRaw
    ? new Date(memberSinceRaw).toLocaleDateString("en-ZA", { year: "numeric", month: "long" })
    : null;
  const location = [profile?.suburb, profile?.city].filter(Boolean).join(", ");

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6 font-sans">
      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          We couldn&apos;t load your saved details ({error}). You can still edit them in settings.
        </div>
      )}

      {/* Identity card */}
      <section className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-xl">
        <div className="h-28 bg-navy" />
        <div className="px-6 pb-8 md:px-10">
          <div className="-mt-14 flex flex-wrap items-end justify-between gap-4">
            <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-emerald text-4xl font-bold text-navy shadow-md">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt={`${displayName}'s photo`} className="h-full w-full object-cover" />
              ) : (
                initial
              )}
            </div>
            <div className="flex gap-3">
              <Link href="/settings" className="rounded-full bg-emerald px-6 py-2.5 font-semibold text-navy shadow-md transition-colors hover:bg-emerald-dark">
                Edit profile
              </Link>
              <Link href="/settings?tab=account" className="rounded-full border-2 border-navy px-6 py-2.5 font-semibold text-navy transition-colors hover:bg-navy hover:text-white">
                Account settings
              </Link>
            </div>
          </div>

          <h1 className="mt-5 text-3xl font-bold text-navy">{displayName}</h1>
          <p className="text-gray-500">{email}</p>

          <div className="mt-4 flex flex-wrap gap-2">
            <span className="rounded-full bg-navy px-3 py-1 text-sm font-semibold text-white">{isTasker ? "Tasker" : "Customer"}</span>
            {isTasker && <span className={`rounded-full px-3 py-1 text-sm font-semibold ${verification.cls}`}>{verification.label}</span>}
            {isTasker && (
              <span className={`rounded-full px-3 py-1 text-sm font-semibold ${profile?.is_available !== false ? "bg-emerald/15 text-navy" : "bg-gray-100 text-gray-700"}`}>
                {profile?.is_available !== false ? "Available for jobs" : "Not taking jobs"}
              </span>
            )}
            {location && <span className="rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-700">{location}</span>}
            {memberSince && <span className="rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-700">Member since {memberSince}</span>}
          </div>
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="space-y-6 md:col-span-2">
          {/* About */}
          <section className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
            <h2 className="text-xl font-bold text-navy">About</h2>
            {profile?.bio ? (
              <p className="mt-3 max-w-prose whitespace-pre-line text-gray-700">{profile.bio}</p>
            ) : (
              <p className="mt-3 text-gray-500">
                {isTasker
                  ? "Customers choose taskers they can picture. Add a short bio about your experience."
                  : "Add a line or two about yourself so taskers know who they are helping."}{" "}
                <Link href="/settings" className="font-semibold text-navy underline underline-offset-4 hover:text-emerald-dark">Write your bio</Link>
              </p>
            )}
            <dl className="mt-6 grid gap-4 border-t border-gray-100 pt-6 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-gray-500">Phone</dt>
                <dd className="mt-0.5 font-medium text-navy">{profile?.phone || "Not added yet"}</dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500">Location</dt>
                <dd className="mt-0.5 font-medium text-navy">{location || "Not added yet"}</dd>
              </div>
            </dl>
          </section>

          {/* Tasker services */}
          {isTasker && (
            <section className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
              <div className="flex items-start justify-between gap-4">
                <h2 className="text-xl font-bold text-navy">Services and rate</h2>
                <p className="text-right">
                  <span className="text-2xl font-bold text-navy">{profile?.hourly_rate ? `R${profile.hourly_rate}` : "Not set"}</span>
                  {profile?.hourly_rate ? <span className="text-sm text-gray-500"> / hour</span> : null}
                </p>
              </div>
              {profile?.skills?.length ? (
                <ul className="mt-4 flex flex-wrap gap-2">
                  {profile.skills.map((s) => (
                    <li key={s} className="rounded-full border border-emerald/40 bg-emerald/10 px-3 py-1 text-sm font-medium text-navy">{s}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-gray-500">
                  You haven&apos;t picked any services yet. <Link href="/settings" className="font-semibold text-navy underline underline-offset-4 hover:text-emerald-dark">Choose your services</Link>
                </p>
              )}
            </section>
          )}
        </div>

        <aside className="space-y-6">
          {/* Completeness */}
          <section className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-bold text-navy">Profile strength</h2>
              <span className="text-lg font-bold text-navy">{completeness.percent}%</span>
            </div>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-gray-100" role="progressbar" aria-valuenow={completeness.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Profile completeness">
              <div className="h-full rounded-full bg-emerald transition-all" style={{ width: `${completeness.percent}%` }} />
            </div>
            {completeness.percent < 100 ? (
              <ul className="mt-4 space-y-2">
                {completeness.items.filter((i) => !i.done).map((i) => (
                  <li key={i.key}>
                    <Link href="/settings" className="flex items-center gap-2 text-sm text-navy hover:text-emerald-dark">
                      <span className="h-4 w-4 rounded-full border-2 border-gray-300" aria-hidden="true" />
                      {i.label}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-gray-600">Your profile is complete. Nice work.</p>
            )}
          </section>

          {/* Quick links */}
          <section className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-navy">Quick links</h2>
            <ul className="mt-3 space-y-1 text-sm font-medium">
              {(isTasker
                ? [{ href: "/", label: "Browse available jobs" }, { href: "/tasks", label: "My jobs" }]
                : [{ href: "/", label: "Post a task" }, { href: "/tasks", label: "My tasks" }]
              ).map((l) => (
                <li key={l.href + l.label}>
                  <Link href={l.href} className="block rounded-lg px-3 py-2 text-navy hover:bg-emerald/10">{l.label}</Link>
                </li>
              ))}
              <li><Link href="/settings?tab=security" className="block rounded-lg px-3 py-2 text-navy hover:bg-emerald/10">Change password</Link></li>
              <li><Link href="/contact" className="block rounded-lg px-3 py-2 text-navy hover:bg-emerald/10">Get help</Link></li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
