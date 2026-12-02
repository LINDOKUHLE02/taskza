/**
 * TaskZA Task Room  (/tasks/<id>)
 *
 * The shared page for a task once a tasker is assigned. It covers:
 *  - Before: who is doing the task, and the Start button for the tasker
 *  - During: a live timer, status updates from the tasker, "ask for an update" from the customer,
 *            and an emergency / problem button for both people
 *  - After: completion summary and in-app ratings (both sides rate each other)
 */

"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useTasks } from "@/hooks/useTasks";
import { useTaskActivity } from "@/hooks/useTaskActivity";
import { fetchUserRating, type TaskEvent, type UserRating } from "@/lib/taskActivity";
import TaskLiveMap from "@/components/tasks/TaskLiveMap";
import TaskChat from "@/components/tasks/TaskChat";
import { TaskJourney } from "@/components/tasks/TaskJourney";
import type { JourneyMilestone } from "@/lib/taskJourneys";


const NAVY = "text-[#14243B]";
const card = "rounded-3xl border border-gray-100 bg-white p-6 shadow-sm sm:p-8";

const formatPrice = (n: number) =>
  new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", maximumFractionDigits: 0 }).format(n);

const formatTime = (d: Date) =>
  d.toLocaleString("en-ZA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const formatClock = (ms: number) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
};

const formatDuration = (ms: number) => {
  const minutes = Math.max(1, Math.round(ms / 60000));
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
};

const errorText = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

function Stars({ value, size = "text-lg" }: { value: number; size?: string }) {
  return (
    <span className={`${size} tracking-tight text-amber-500`} aria-label={`${value} out of 5 stars`}>
      {"★".repeat(Math.round(value))}
      <span className="text-gray-300">{"★".repeat(5 - Math.round(value))}</span>
    </span>
  );
}

function RatingBadge({ rating }: { rating: UserRating | null }) {
  if (!rating) return null;
  if (rating.count === 0) return <span className="text-xs text-gray-400">No ratings yet</span>;
  return (
    <span className="inline-flex items-center gap-1 text-xs text-gray-500">
      <span className="text-amber-500">★</span>
      <strong className={NAVY}>{rating.average?.toFixed(1)}</strong>
      ({rating.count})
    </span>
  );
}

export default function TaskRoomPage() {
  const router = useRouter();
  const { taskId } = useParams<{ taskId: string }>();
  const { user, loading: authLoading } = useAuth();
  const { tasks, isLoading: tasksLoading, updateTaskStatus } = useTasks();
  const activity = useTaskActivity(taskId);

  const task = tasks.find((t) => t.id === taskId);
  const isTasker = !!task && task.taskerId === user?.id;
  const isCustomer = !!task && task.customerId === user?.id;
  const otherId = isTasker ? task?.customerId : task?.taskerId;
  const otherName = isTasker ? task?.customerName || "Customer" : task?.taskerName || "Your tasker";

  const [otherRating, setOtherRating] = useState<UserRating | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [confirmComplete, setConfirmComplete] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpKind, setHelpKind] = useState<"emergency" | "issue">("emergency");
  const [helpMessage, setHelpMessage] = useState("");
  const [helpSent, setHelpSent] = useState(false);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");

  useEffect(() => {
    if (!authLoading && !user) router.replace(`/login?redirect=/tasks/${taskId}`);
  }, [authLoading, user, router, taskId]);

  useEffect(() => {
    if (!otherId) return;
    fetchUserRating(otherId).then(setOtherRating).catch(() => setOtherRating(null));
  }, [otherId]);

  const status = task?.status ?? "";
  const isAccepted = status === "accepted";
  const isRunning = status === "in_progress" || status === "in-progress" || status === "on-the-way";
  const isActive = isAccepted || isRunning;
  const isDone = status === "completed";

  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isRunning]);

  const { events, incidents, reviews } = activity;

// Journey milestones are stored as task activity events.
const JOURNEY_EVENT_PREFIX = "[TASKZA_JOURNEY:";

const completedJourneyKeys = [
  ...new Set(
    events.flatMap((event) => {
      if (event.kind !== "status_update") return [];

      const match = event.message.match(
  /^\[TASKZA_JOURNEY:([a-z0-9_]+)\]/
);

      return match ? [match[1]] : [];
    })
  ),
];

// Save milestone confirmations through the existing activity service.
const advanceJourney = async (milestone: JourneyMilestone) => {
  await activity.postUpdate(
    `${JOURNEY_EVENT_PREFIX}${milestone.key}] ${milestone.customerMessage}`
  );

  await activity.refresh();
};

// Remove internal journey identifiers before displaying messages.
const cleanActivityMessage = (message: string) =>
  message.replace(/^\[TASKZA_JOURNEY:[a-z0-9_]+\]\s*/, "");
  const startedAt = events.find((e) => e.kind === "started")?.createdAt;
  const completedAt = events.find((e) => e.kind === "completed")?.createdAt;
  const openIncidents = incidents.filter((i) => i.status === "open");
  const latestUpdate = [...events].reverse().find((e) => e.kind === "status_update");

const latestCustomerRequest = [...events]
  .reverse()
  .find((e) => e.kind === "update_request" && e.actorId === task?.customerId);

const latestTaskerResponse = [...events]
  .reverse()
  .find((e) => e.kind === "status_update" && e.actorId === task?.taskerId);

const hasPendingUpdateRequest =
  !!latestCustomerRequest &&
  (!latestTaskerResponse ||
    latestCustomerRequest.createdAt.getTime() > latestTaskerResponse.createdAt.getTime());

const lastAsk = [...events]
  .reverse()
  .find((e) => e.kind === "update_request" && e.actorId === user?.id);

const askedRecently =
  !!lastAsk && now - lastAsk.createdAt.getTime() < 5 * 60 * 1000;
  const myReview = reviews.find((r) => r.reviewerId === user?.id);
  const theirReview = reviews.find((r) => r.reviewerId !== user?.id);

  const who = (e: TaskEvent) => (e.actorId === user?.id ? "You" : otherName);
  const eventText = useMemo(
    () => (e: TaskEvent) => {
      switch (e.kind) {
        case "accepted": return "Task accepted";
        case "started": return "Task started";
        case "completed": return "Task completed";
        case "cancelled": return "Task cancelled";
        case "update_request": return `${who(e)} asked for an update`;
        case "incident": return e.message;
        case "status_update":
  return cleanActivityMessage(e.message);
        default: return e.message;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user?.id, otherName]
  );

  const act = async (fn: () => Promise<unknown>, after?: () => void) => {
    setBusy(true);
    setActionError("");
    try {
      await fn();
      after?.();
    } catch (error) {
      setActionError(errorText(error, "Something went wrong. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  if (authLoading || tasksLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-6" aria-busy="true">
        <div className="h-40 animate-pulse rounded-3xl bg-gray-200" />
        <div className="h-64 animate-pulse rounded-3xl bg-gray-200" />
      </div>
    );
  }
  if (!user) return null;

  if (!task || (!isTasker && !isCustomer)) {
    return (
      <div className="mx-auto max-w-xl p-10 text-center">
        <h1 className={`text-2xl font-bold ${NAVY}`}>We couldn&apos;t find this task</h1>
        <p className="mt-2 text-gray-600">It may have been removed, or it belongs to a different account.</p>
        <Link href="/tasks" className="mt-6 inline-block rounded-full bg-emerald-600 px-6 py-3 font-semibold text-white hover:bg-emerald-700">
          Back to my tasks
        </Link>
      </div>
    );
  }

  const stepIndex = isDone ? 2 : isRunning ? 1 : 0;
  const steps = ["Accepted", "In progress", "Completed"];

  return (
    <div className="min-h-screen bg-[#F5F7FA] pb-16 font-sans">
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <Link href="/tasks" className="text-sm font-semibold text-emerald-700 hover:text-emerald-900">
          ← Back to my tasks
        </Link>

        {/* Open emergencies are always at the top */}
        {openIncidents.length > 0 && (
          <div role="alert" className="rounded-2xl border-2 border-red-300 bg-red-50 p-5 text-red-800">
            <p className="font-bold">
              {openIncidents.some((i) => i.kind === "emergency") ? "An emergency was reported on this task" : "A problem was reported on this task"}
            </p>
            {openIncidents.map((i) => (
              <p key={i.id} className="mt-1 text-sm">
                {i.reporterId === user.id ? "You" : otherName} · {formatTime(i.createdAt)}
                {i.message ? `: ${i.message}` : ""}
              </p>
            ))}
            <p className="mt-2 text-sm">If anyone is in danger, call 112 or 10111 now.</p>
          </div>
        )}

        {/* Header */}
        <section className="overflow-hidden rounded-3xl bg-[#12243D] p-6 text-white shadow-lg sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                {isDone ? "Completed task" : isRunning ? "Task in progress" : isAccepted ? "Task accepted" : "Task"}
              </span>
              <h1 className="mt-2 text-2xl font-bold sm:text-3xl">{task.title}</h1>
              <p className="mt-2 text-sm text-slate-300">{task.location}</p>
            </div>
            <div className="text-right">
              <p className="text-xs uppercase tracking-wider text-slate-400">Agreed price</p>
              <p className="text-3xl font-bold text-emerald-400">{task.price ? formatPrice(task.price) : "To be confirmed"}</p>
            </div>
          </div>

          {/* Progress steps */}
          <ol className="mt-8 grid grid-cols-3 gap-2" aria-label="Task progress">
            {steps.map((label, i) => (
              <li key={label} aria-current={i === stepIndex ? "step" : undefined}>
                <div className={`h-1.5 rounded-full ${i <= stepIndex ? "bg-emerald-400" : "bg-white/20"}`} />
                <p className={`mt-2 text-xs font-semibold ${i <= stepIndex ? "text-white" : "text-slate-400"}`}>{label}</p>
              </li>
            ))}
          </ol>
        </section>

        {(isActive || isDone) && <TaskLiveMap task={task} isTasker={isTasker} isCustomer={isCustomer} />}
        <TaskChat
          taskId={taskId}
          customerId={task.customerId}
          taskerId={task.taskerId}
          customerName={task.customerName}
          taskerName={task.taskerName}
          status={status}
          userId={user.id}
          isTasker={isTasker}
          isCustomer={isCustomer}
        />

        {actionError && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{actionError}</div>
        )}
        {activity.error && (
          <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            Live updates are paused: {activity.error}
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-3">
          <div className="space-y-6 md:col-span-2">
            {/* Timer and actions */}
            {isActive && (
              <section className={card}>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                      {isRunning ? "Time on task" : "Waiting to start"}
                    </p>
                    <p className={`mt-1 font-mono text-4xl font-bold tabular-nums ${NAVY}`} aria-live="off">
                      {isRunning && startedAt ? formatClock(now - startedAt.getTime()) : "00:00:00"}
                    </p>
                    {isRunning && startedAt && <p className="mt-1 text-xs text-gray-500">Started {formatTime(startedAt)}</p>}
                  </div>

                  {isTasker && isAccepted && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => act(() => updateTaskStatus(task.id, "in_progress").then(activity.refresh))}
                      className="rounded-full bg-emerald-600 px-8 py-3 text-sm font-bold text-white shadow-md transition hover:bg-emerald-700 disabled:opacity-60"
                    >
                      {busy ? "Starting..." : "Start task"}
                    </button>
                  )}
                  {isTasker && isRunning && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmComplete(true)}
                      className="rounded-full bg-[#14243B] px-8 py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#203B5E] disabled:opacity-60"
                    >
                      Mark as complete
                    </button>
                  )}
                  {isCustomer && isAccepted && (
                    <p className="max-w-xs text-sm text-gray-500">
                      {otherName} will start the timer when the work begins.
                    </p>
                  )}
                </div>

                {/* Customer: latest news + ask for update */}
                {isCustomer && isRunning && (
                  <div className="mt-6 rounded-2xl bg-emerald-50 p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Latest update from {otherName}</p>
                    <p className={`mt-1 font-semibold ${NAVY}`}>{latestUpdate
  ? cleanActivityMessage(latestUpdate.message)
  : "No updates yet"}</p>
                    {latestUpdate && <p className="text-xs text-gray-500">{formatTime(latestUpdate.createdAt)}</p>}
                    <button
                      type="button"
                      disabled={busy || askedRecently}
                      onClick={() => act(() => activity.requestUpdate())}
                      className="mt-4 rounded-full border-2 border-emerald-600 bg-white px-5 py-2 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {askedRecently ? "Update requested. Please wait a few minutes" : "Ask for an update"}
                    </button>
                  </div>
                )}

               
{/* Shared journey: tasker actions and customer progress */}
{(isTasker || isCustomer) && isRunning && (
  <div className="mt-6">

    {/* Customer update request notification */}
    {isTasker &&
      hasPendingUpdateRequest &&
      latestCustomerRequest && (
        <div
          role="status"
          className="mb-5 rounded-2xl border-2 border-amber-300 bg-amber-50 p-4"
        >
          <p className="font-bold text-amber-900">
            {otherName} is waiting for an update
          </p>

          <p className="mt-1 text-sm text-amber-800">
            Update requested{" "}
            {formatTime(latestCustomerRequest.createdAt)}.
            Confirm your current progress below.
          </p>
        </div>
      )}

    <TaskJourney
      categoryId={task.categoryId}
      isTasker={isTasker}
      taskStarted={isRunning}
      completedKeys={completedJourneyKeys}
      onAdvance={advanceJourney}
      disabled={busy}
    />
  </div>
)}
              </section>
            )}

            {/* After the task */}
            {isDone && (
              <section className={card}>
                <h2 className={`text-xl font-bold ${NAVY}`}>Task completed</h2>
                {startedAt && completedAt && (
                  <p className="mt-1 text-sm text-gray-600">
                    Finished in {formatDuration(completedAt.getTime() - startedAt.getTime())}.
                  </p>
                )}

                {!myReview ? (
                  <form
                    className="mt-6 space-y-4"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (stars === 0) return setActionError("Please choose a star rating first.");
                      act(() => activity.rate(stars, comment.trim()));
                    }}
                  >
                    <div>
                      <p className={`font-bold ${NAVY}`}>How was {otherName}?</p>
                      <p className="text-sm text-gray-500">
                        {isCustomer ? "Your rating helps other customers choose a tasker." : "Your rating helps keep TaskZA safe and fair."}
                      </p>
                      <div role="radiogroup" aria-label="Star rating" className="mt-3 flex gap-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            role="radio"
                            aria-checked={stars === n}
                            aria-label={`${n} star${n > 1 ? "s" : ""}`}
                            onClick={() => setStars(n)}
                            className={`text-4xl leading-none transition hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${n <= stars ? "text-amber-500" : "text-gray-300"}`}
                          >
                            ★
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label htmlFor="review-comment" className="mb-1 block text-sm font-medium text-[#14243B]">Comment (optional)</label>
                      <textarea
                        id="review-comment"
                        rows={3}
                        maxLength={500}
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        placeholder="What went well? What could be better?"
                        className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-[#14243B] outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10"
                      />
                      <p className="text-right text-xs text-gray-400">{comment.length}/500</p>
                    </div>
                    <button type="submit" disabled={busy} className="rounded-full bg-emerald-600 px-8 py-3 text-sm font-bold text-white shadow-md hover:bg-emerald-700 disabled:opacity-60">
                      {busy ? "Submitting..." : "Submit rating"}
                    </button>
                  </form>
                ) : (
                  <div className="mt-6 space-y-4">
                    <div className="rounded-2xl bg-gray-50 p-5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Your rating of {otherName}</p>
                      <Stars value={myReview.rating} size="text-2xl" />
                      {myReview.comment && <p className="mt-1 text-sm text-gray-600">{myReview.comment}</p>}
                    </div>
                    {theirReview ? (
                      <div className="rounded-2xl bg-emerald-50 p-5">
                        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">{otherName} rated you</p>
                        <Stars value={theirReview.rating} size="text-2xl" />
                        {theirReview.comment && <p className="mt-1 text-sm text-gray-700">{theirReview.comment}</p>}
                      </div>
                    ) : (
                      <p className="text-sm text-gray-500">{otherName} hasn&apos;t rated yet. You&apos;ll see their rating here once they do.</p>
                    )}
                  </div>
                )}
              </section>
            )}

            {/* Timeline */}
            <section className={card}>
              <h2 className={`text-lg font-bold ${NAVY}`}>Activity</h2>
              {events.length === 0 ? (
                <p className="mt-3 text-sm text-gray-500">Nothing has happened yet. Updates will appear here as the task moves along.</p>
              ) : (
                <ol className="mt-5 space-y-4 border-l-2 border-gray-100 pl-5">
                  {[...events].reverse().map((e) => (
                    <li key={e.id} className="relative">
                      <span
                        className={`absolute -left-[1.6rem] top-1.5 h-3 w-3 rounded-full border-2 border-white ${
                          e.kind === "incident" ? "bg-red-500" : e.kind === "completed" ? "bg-[#14243B]" : "bg-emerald-500"
                        }`}
                      />
                      <p className={`text-sm font-semibold ${e.kind === "incident" ? "text-red-700" : NAVY}`}>{eventText(e)}</p>
                      <p className="text-xs text-gray-400">
                        {["status_update", "note", "incident"].includes(e.kind) ? `${who(e)} · ` : ""}{formatTime(e.createdAt)}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>

          {/* Side column */}
          <aside className="space-y-6">
            <section className={card}>
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">{isTasker ? "Customer" : "Your tasker"}</p>
              <div className="mt-3 flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#14243B] text-lg font-bold text-white">
                  {otherName.charAt(0).toUpperCase()}
                </span>
                <div>
                  <p className={`font-bold ${NAVY}`}>{otherName}</p>
                  <RatingBadge rating={otherRating} />
                </div>
              </div>
              <dl className="mt-5 space-y-3 border-t border-gray-100 pt-4 text-sm">
                <div><dt className="text-gray-400">Pickup</dt><dd className={`font-medium ${NAVY}`}>{task.pickupAddress || "Not specified"}</dd></div>
                <div><dt className="text-gray-400">Drop-off</dt><dd className={`font-medium ${NAVY}`}>{task.destinationAddress || "Not specified"}</dd></div>
              </dl>
            </section>

            {isActive && (
              <section className="rounded-3xl border-2 border-red-200 bg-white p-6">
                <h2 className="text-lg font-bold text-red-700">Need help?</h2>
                <p className="mt-1 text-sm text-gray-600">
                  If you or anyone is in danger, call <strong>112</strong> or <strong>10111</strong> first, then tell us here.
                </p>
                <button
                  type="button"
                  onClick={() => { setHelpOpen(true); setHelpSent(false); setHelpMessage(""); setActionError(""); }}
                  className="mt-4 w-full rounded-full bg-red-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-red-700"
                >
                  Get help
                </button>
              </section>
            )}
          </aside>
        </div>
      </div>

      {/* Confirm complete */}
      {confirmComplete && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#101D32]/70 p-4 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) setConfirmComplete(false); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="complete-title" className="w-full max-w-sm rounded-2xl bg-white p-6 text-[#14243B] shadow-2xl">
            <h3 id="complete-title" className="text-xl font-bold">Mark this task as complete?</h3>
            <p className="mt-2 text-sm text-gray-600">Only do this once the work is finished. {otherName} will be asked to rate you.</p>
            <div className="mt-6 flex gap-3">
              <button type="button" disabled={busy} onClick={() => setConfirmComplete(false)} className="flex-1 rounded-full border-2 border-[#14243B] bg-white py-2.5 text-sm font-semibold text-[#14243B] hover:bg-[#14243B] hover:text-white disabled:opacity-60">
                Not yet
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => act(() => updateTaskStatus(task.id, "completed").then(activity.refresh), () => setConfirmComplete(false))}
                className="flex-1 rounded-full bg-emerald-600 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {busy ? "Saving..." : "Yes, complete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Help dialog */}
      {helpOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#101D32]/70 p-4 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) setHelpOpen(false); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="help-title" className="my-auto w-full max-w-md rounded-2xl bg-white p-6 text-[#14243B] shadow-2xl">
            {helpSent ? (
              <>
                <h3 id="help-title" className="text-xl font-bold">We&apos;ve let {otherName} know</h3>
                <p className="mt-2 text-sm text-gray-600">
                  Your report is saved on this task. If anyone is in danger, call <strong>112</strong> or <strong>10111</strong> now.
                </p>
                <button type="button" onClick={() => setHelpOpen(false)} className="mt-6 w-full rounded-full bg-[#14243B] py-3 text-sm font-bold text-white hover:bg-[#203B5E]">
                  Close
                </button>
              </>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  act(() => activity.report(helpKind, helpMessage.trim()), () => setHelpSent(true));
                }}
              >
                <h3 id="help-title" className="text-xl font-bold">Get help</h3>
                <p className="mt-2 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-800">
                  In danger? Call 112 or 10111 first. This report does not replace calling emergency services.
                </p>

                <fieldset className="mt-4 space-y-2">
                  <legend className="sr-only">What kind of help do you need?</legend>
                  {([
                    ["emergency", "Emergency", "I or someone else is in danger or feels unsafe"],
                    ["issue", "Problem with the task", "Something went wrong, for example a delay, a missing item or a disagreement"],
                  ] as const).map(([value, title, hint]) => (
                    <label key={value} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${helpKind === value ? "border-red-400 bg-red-50" : "border-gray-200"}`}>
                      <input type="radio" name="help-kind" checked={helpKind === value} onChange={() => setHelpKind(value)} className="mt-1" />
                      <span>
                        <span className="block text-sm font-bold">{title}</span>
                        <span className="block text-xs text-gray-600">{hint}</span>
                      </span>
                    </label>
                  ))}
                </fieldset>

                <label htmlFor="help-message" className="mt-4 block text-sm font-medium">What is happening? (optional)</label>
                <textarea
                  id="help-message"
                  rows={3}
                  maxLength={500}
                  value={helpMessage}
                  onChange={(e) => setHelpMessage(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-[#14243B] outline-none focus:border-red-400 focus:ring-2 focus:ring-red-400/20"
                />

                {actionError && <p role="alert" className="mt-3 text-sm text-red-700">{actionError}</p>}

                <div className="mt-5 flex gap-3">
                  <button type="button" disabled={busy} onClick={() => setHelpOpen(false)} className="flex-1 rounded-full border-2 border-[#14243B] bg-white py-2.5 text-sm font-semibold text-[#14243B] hover:bg-[#14243B] hover:text-white disabled:opacity-60">
                    Cancel
                  </button>
                  <button type="submit" disabled={busy} className="flex-1 rounded-full bg-red-600 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60">
                    {busy ? "Sending..." : "Send report"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
