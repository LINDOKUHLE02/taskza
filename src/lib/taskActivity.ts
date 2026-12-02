/**
 * Everything that happens around a task: who is who, the live timeline, update requests,
 * emergencies and ratings. All writes go through database functions that check who is allowed.
 * Every function here THROWS on failure so screens can show the real reason.
 */
import { supabaseBrowser } from "@/lib/supabase";
import type { Task } from "@/data/mockTasks";

export type EventKind =
  | "accepted" | "started" | "status_update" | "update_request" | "note" | "incident" | "completed" | "cancelled";

export type TaskEvent = {
  id: string;
  taskId: string;
  actorId: string | null;
  kind: EventKind;
  message: string;
  createdAt: Date;
};

export type Incident = {
  id: string;
  taskId: string;
  reporterId: string;
  kind: "emergency" | "issue";
  message: string;
  status: "open" | "resolved";
  createdAt: Date;
};

export type Review = {
  id: string;
  taskId: string;
  reviewerId: string;
  revieweeId: string;
  rating: number;
  comment: string;
  createdAt: Date;
};

export type UserRating = { average: number | null; count: number };

/* eslint-disable @typescript-eslint/no-explicit-any */

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabaseBrowser.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export async function fetchTaskEvents(taskId: string): Promise<TaskEvent[]> {
  const { data, error } = await supabaseBrowser
    .from("task_events").select("*").eq("task_id", taskId).order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r: any) => ({
    id: r.id, taskId: r.task_id, actorId: r.actor_id, kind: r.kind, message: r.message ?? "", createdAt: new Date(r.created_at),
  }));
}

export async function fetchIncidents(taskId: string): Promise<Incident[]> {
  const { data, error } = await supabaseBrowser
    .from("task_incidents").select("*").eq("task_id", taskId).order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r: any) => ({
    id: r.id, taskId: r.task_id, reporterId: r.reporter_id, kind: r.kind, message: r.message ?? "",
    status: r.status, createdAt: new Date(r.created_at),
  }));
}

export async function fetchReviews(taskId: string): Promise<Review[]> {
  const { data, error } = await supabaseBrowser
    .from("task_reviews").select("*").eq("task_id", taskId).order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r: any) => ({
    id: r.id, taskId: r.task_id, reviewerId: r.reviewer_id, revieweeId: r.reviewee_id,
    rating: r.rating, comment: r.comment ?? "", createdAt: new Date(r.created_at),
  }));
}

export const addTaskEvent = (taskId: string, kind: "status_update" | "update_request" | "note", message = "") =>
  rpc<string>("add_task_event", { p_task_id: taskId, p_kind: kind, p_message: message });

export const reportIncident = (taskId: string, kind: "emergency" | "issue", message = "") =>
  rpc<string>("report_incident", { p_task_id: taskId, p_kind: kind, p_message: message });

export const submitReview = (taskId: string, rating: number, comment = "") =>
  rpc<string>("submit_review", { p_task_id: taskId, p_rating: rating, p_comment: comment });

export async function fetchUserRating(userId: string): Promise<UserRating> {
  const rows = await rpc<Array<{ average: number | string | null; review_count: number }>>("get_user_rating", { p_user_id: userId });
  const row = rows?.[0];
  return { average: row?.average != null ? Number(row.average) : null, count: row?.review_count ?? 0 };
}

/**
 * Adds real names to a list of tasks.
 * Taskers see who posted each job. Customers see the tasker on their job and on each offer.
 * A name that can't be loaded is skipped, so tasks still show.
 */
export async function attachNames(tasks: Task[], role: string): Promise<Task[]> {
  if (tasks.length === 0) return tasks;
  const ids = tasks.map((t) => t.id);

  try {
    if (role === "tasker") {
      const rows = await rpc<Array<{ task_id: string; customer_name: string | null }>>("get_task_customer_names", { p_task_ids: ids });
      const names = new Map(rows.map((r) => [r.task_id, r.customer_name]));
      return tasks.map((t) => ({ ...t, customerName: names.get(t.id) || t.customerName }));
    }

    const rows = await rpc<Array<{ task_id: string; tasker_id: string; tasker_name: string | null }>>("get_task_tasker_names", { p_task_ids: ids });
    const names = new Map(rows.map((r) => [`${r.task_id}:${r.tasker_id}`, r.tasker_name]));
    return tasks.map((t) => {
      const notes = t.notes?.map((n) => ({ ...n, taskerName: names.get(`${t.id}:${n.taskerId}`) || n.taskerName }));
      const latestOffer = t.latestOffer
        ? { ...t.latestOffer, taskerName: names.get(`${t.id}:${t.latestOffer.taskerId}`) || t.latestOffer.taskerName }
        : undefined;
      return {
        ...t,
        taskerName: t.taskerId ? names.get(`${t.id}:${t.taskerId}`) || t.taskerName : t.taskerName,
        notes,
        latestOffer,
      };
    });
  } catch (error) {
    console.warn("Could not load names:", error);
    return tasks;
  }
}