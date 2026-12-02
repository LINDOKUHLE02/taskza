
"use client"

import type { JourneyMilestone } from "@/lib/taskJourneys"

type TaskJourneyActionProps = {
  milestone: JourneyMilestone | null
  onConfirm: (milestone: JourneyMilestone) => void
  disabled?: boolean
  loading?: boolean
}

export function TaskJourneyAction({
  milestone,
  onConfirm,
  disabled = false,
  loading = false,
}: TaskJourneyActionProps) {
  if (!milestone) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
        <p className="font-semibold text-emerald-800">
          Journey milestones completed
        </p>
        <p className="mt-1 text-sm text-emerald-700">
          You have recorded all the progress updates for this task.
        </p>
      </div>
    )
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="h-5 w-5"
            aria-hidden="true"
          >
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </span>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Next task update
          </p>
          <h3 className="font-semibold text-slate-900">
            {milestone.label}
          </h3>
        </div>
      </div>

      <p className="mb-4 text-sm text-slate-600">
        {milestone.description}
      </p>

      <button
        type="button"
        disabled={disabled || loading}
        onClick={() => onConfirm(milestone)}
        className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? "Updating task..." : milestone.actionLabel}
      </button>

      <p className="mt-3 text-xs text-slate-500">
        Only confirm this update once the action has actually happened.
      </p>
    </section>
  )
}
