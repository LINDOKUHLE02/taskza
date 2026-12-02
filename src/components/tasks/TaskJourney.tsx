
"use client"

import { useState } from "react"
import {
  getTaskJourney,
  getNextJourneyMilestone,
  isJourneyComplete,
  type JourneyMilestone,
} from "@/lib/taskJourneys"
import { TaskJourneyAction } from "./TaskJourneyAction"
import { TaskJourneyTimeline } from "./TaskJourneyTimeline"

type TaskJourneyProps = {
  categoryId: string
  isTasker: boolean
  taskStarted: boolean
  completedKeys?: string[]
  onAdvance: (milestone: JourneyMilestone) => Promise<void> | void
  disabled?: boolean
}

export function TaskJourney({
  categoryId,
  isTasker,
  taskStarted,
  completedKeys = [],
  onAdvance,
  disabled = false,
}: TaskJourneyProps) {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const journey = getTaskJourney(categoryId)
  const nextMilestone = getNextJourneyMilestone(categoryId, completedKeys)
  const journeyComplete = isJourneyComplete(categoryId, completedKeys)

  const handleAdvance = async (milestone: JourneyMilestone) => {
    if (submitting || disabled) return

    setSubmitting(true)
    setError(null)

    try {
      await onAdvance(milestone)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "We couldn't update the task journey. Please try again."
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900">
          {journey.title}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Live progress updates for this task.
        </p>
      </div>

      {!taskStarted && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm font-medium text-amber-800">
            The journey will become available once the tasker starts the task.
          </p>
        </div>
      )}

      {taskStarted && isTasker && !journeyComplete && (
        <TaskJourneyAction
          milestone={nextMilestone}
          onConfirm={handleAdvance}
          disabled={disabled}
          loading={submitting}
        />
      )}

      {taskStarted && journeyComplete && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="font-semibold text-emerald-800">
            All journey updates recorded
          </p>
          <p className="mt-1 text-sm text-emerald-700">
            The task journey is recorded. The tasker must still use the existing
            task completion process to officially complete the task.
          </p>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {taskStarted && (
        <TaskJourneyTimeline
          milestones={journey.milestones}
          completedKeys={completedKeys}
        />
      )}
    </section>
  )
}
