
"use client"

import type { JourneyMilestone } from "@/lib/taskJourneys"

type TaskJourneyTimelineProps = {
  milestones: JourneyMilestone[]
  completedKeys: string[]
}

export function TaskJourneyTimeline({
  milestones,
  completedKeys,
}: TaskJourneyTimelineProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="mb-5">
        <h3 className="font-semibold text-slate-900">
          Task journey
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          Follow each stage as your task progresses.
        </p>
      </div>

      <div>
        {milestones.map((milestone, index) => {
          const completed = completedKeys.includes(milestone.key)
          const last = index === milestones.length - 1

          return (
            <div key={milestone.key} className="relative flex gap-3">
              <div className="flex flex-col items-center">
                <div
                  className={`z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 ${
                    completed
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-slate-300 bg-white text-slate-400"
                  }`}
                >
                  {completed ? (
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      className="h-4 w-4"
                      aria-hidden="true"
                    >
                      <path d="m5 12 4 4L19 6" />
                    </svg>
                  ) : (
                    <span className="text-xs font-semibold">
                      {index + 1}
                    </span>
                  )}
                </div>

                {!last && (
                  <div
                    className={`my-1 min-h-9 w-0.5 flex-1 ${
                      completed ? "bg-emerald-500" : "bg-slate-200"
                    }`}
                  />
                )}
              </div>

              <div className="pb-7">
                <p
                  className={`text-sm font-semibold ${
                    completed ? "text-emerald-700" : "text-slate-700"
                  }`}
                >
                  {milestone.label}
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  {completed
                    ? milestone.customerMessage
                    : milestone.description}
                </p>

                {completed && (
                  <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Update confirmed
                  </span>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
