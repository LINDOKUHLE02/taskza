/**
 * TaskZA How It Works Page
 * Three-step explainer plus safety and payment reassurance.
 * Taskers cannot post tasks, so the bottom call to action changes by role.
 */

"use client";

import Link from "next/link";
import { useRole } from "@/lib/useRole";

const steps = [
  {
    title: "Describe your task",
    body: "Choose a category, add the details and set your budget. The clearer the brief, the better the match.",
  },
  {
    title: "Get matched with a verified tasker",
    body: "Taskers in your area are background-checked and rated by past customers. Compare profiles, ratings and prices, then accept the one you like.",
  },
  {
    title: "Task done, pay securely",
    body: "Your tasker arrives and completes the job. Review the work, leave a rating and pay through the platform.",
  },
];

const promises = [
  { title: "Verified taskers", body: "Every tasker passes an identity and background check before taking jobs." },
  { title: "Secure payment", body: "You pay through TaskZA, so money only moves once the job is done." },
  { title: "Clear pricing", body: "You see the full price before you confirm. No surprises at the door." },
];

export default function HowItWorksPage() {
  const role = useRole();

  return (
    <main className="bg-off-white font-sans">
      <section className="mx-auto max-w-6xl px-6 pb-12 pt-16 md:pt-24">
        <p className="mb-3 text-sm font-semibold text-emerald">How it works</p>
        <h1 className="max-w-3xl text-4xl font-bold leading-tight text-navy md:text-5xl">
          From &ldquo;I need a hand&rdquo; to done in three steps.
        </h1>
        <p className="mt-5 max-w-xl text-lg text-gray-600">
          TaskZA connects you with professional taskers across South Africa. Here&apos;s what happens
          after you post.
        </p>
      </section>

      {/* Steps: a genuine sequence, so numbering is meaningful */}
      <section className="mx-auto max-w-6xl px-6 pb-16">
        <ol className="relative space-y-6 md:space-y-0 md:grid md:grid-cols-3 md:gap-6">
          {steps.map((step, i) => (
            <li key={step.title} className="rounded-3xl bg-white p-8 shadow-xl">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald text-xl font-bold text-navy">
                {i + 1}
              </span>
              <h2 className="mt-6 text-xl font-bold text-navy">{step.title}</h2>
              <p className="mt-3 text-gray-600">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Promises */}
      <section className="bg-navy">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <h2 className="max-w-xl text-3xl font-bold text-white">Built so you can trust who walks in.</h2>
          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {promises.map((p) => (
              <div key={p.title} className="border-t-2 border-emerald pt-5">
                <h3 className="text-lg font-bold text-white">{p.title}</h3>
                <p className="mt-2 text-white/70">{p.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Call to action changes by role: taskers can't post tasks */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        {role === "tasker" ? (
          <div className="rounded-3xl bg-white p-8 shadow-xl md:flex md:items-center md:justify-between md:p-10">
            <div>
              <h2 className="text-2xl font-bold text-navy">Ready for your next job?</h2>
              <p className="mt-2 text-gray-600">Browse customer requests and send offers on the ones that suit you.</p>
            </div>
            <Link href="/" className="mt-6 inline-block rounded-full bg-emerald px-6 py-3 font-semibold text-navy transition-colors hover:bg-emerald-dark md:mt-0">
              Browse available jobs
            </Link>
          </div>
        ) : role === "customer" ? (
          <div className="rounded-3xl bg-white p-8 shadow-xl md:flex md:items-center md:justify-between md:p-10">
            <div>
              <h2 className="text-2xl font-bold text-navy">Need something done?</h2>
              <p className="mt-2 text-gray-600">Post your first task in under two minutes.</p>
            </div>
            <Link href="/" className="mt-6 inline-block rounded-full bg-emerald px-6 py-3 font-semibold text-navy transition-colors hover:bg-emerald-dark md:mt-0">
              Post a task
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-3xl bg-white p-8 shadow-xl">
              <h2 className="text-2xl font-bold text-navy">Need something done?</h2>
              <p className="mt-2 text-gray-600">Post your first task in under two minutes.</p>
              <Link href="/signup" className="mt-6 inline-block rounded-full bg-emerald px-6 py-3 font-semibold text-navy transition-colors hover:bg-emerald-dark">
                Sign up to post a task
              </Link>
            </div>
            <div className="rounded-3xl bg-white p-8 shadow-xl">
              <h2 className="text-2xl font-bold text-navy">Want to earn as a tasker?</h2>
              <p className="mt-2 text-gray-600">Choose the jobs that suit you and grow your earnings.</p>
              <Link href="/signup" className="mt-6 inline-block rounded-full border border-navy/20 px-6 py-3 font-semibold text-navy transition-colors hover:bg-off-white">
                Sign up as a tasker
              </Link>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
