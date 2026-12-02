"use client";

import { useCallback, useEffect, useState } from "react";
import {
  addTaskEvent, fetchIncidents, fetchReviews, fetchTaskEvents, reportIncident, submitReview,
  type Incident, type Review, type TaskEvent,
} from "@/lib/taskActivity";

const REFRESH_MS = 10_000;

/** Live timeline, incidents and ratings for one task. Refreshes every 10 seconds while the tab is visible. */
export function useTaskActivity(taskId: string | undefined) {
  const [events, setEvents] = useState<TaskEvent[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!taskId) return;
    try {
      const [e, i, r] = await Promise.all([fetchTaskEvents(taskId), fetchIncidents(taskId), fetchReviews(taskId)]);
      setEvents(e);
      setIncidents(i);
      setReviews(r);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't load the task activity.");
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  const run = async (action: () => Promise<unknown>) => {
    await action();
    await refresh();
  };

  return {
    events, incidents, reviews, loading, error, refresh,
    postUpdate: (message: string) => run(() => addTaskEvent(taskId!, "status_update", message)),
    requestUpdate: () => run(() => addTaskEvent(taskId!, "update_request", "")),
    report: (kind: "emergency" | "issue", message: string) => run(() => reportIncident(taskId!, kind, message)),
    rate: (rating: number, comment: string) => run(() => submitReview(taskId!, rating, comment)),
  };
}