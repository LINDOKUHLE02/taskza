"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useTasks } from "@/hooks/useTasks";
import type { Task } from "@/data/mockTasks";
import { Icon } from "@/components/ui/Icon";

type TaskGroup = "Pending" | "Current" | "Finished";

const normalize = (status: string) => String(status).toLowerCase().replace(/-/g, "_");

const getStatusGroup = (task: Task): TaskGroup => {
  const status = normalize(task.status);

  if (["pending", "searching", "awaiting_acceptance", "declined", "renegotiating", "offer_pending"].includes(status)) {
    return "Pending";
  }
  if (["accepted", "on_the_way", "in_progress"].includes(status)) return "Current";
  return "Finished";
};

const statusStyles: Record<TaskGroup, string> = {
  Pending: "border-amber-200 bg-amber-50 text-amber-700",
  Current: "border-emerald-200 bg-emerald-50 text-emerald-700",
  Finished: "border-slate-200 bg-slate-100 text-slate-600",
};

const formatStatus = (status: string) => {
  const labels: Record<string, string> = {
    pending: "Pending",
    searching: "Searching",
    awaiting_acceptance: "Awaiting acceptance",
    declined: "Offer declined",
    renegotiating: "Renegotiating",
    offer_pending: "Offer submitted",
    accepted: "Accepted",
    on_the_way: "On the way",
    in_progress: "In progress",
    completed: "Completed",
    cancelled: "Cancelled",
  };
  const normalized = normalize(status);
  return labels[normalized] || normalized.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const formatDate = (date: Date | string | undefined) => {
  if (!date) return "Not set";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "Not set";
  return parsed.toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" });
};

const formatPrice = (price: number) =>
  new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", minimumFractionDigits: 2 }).format(Number(price || 0));

const errorText = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

/** Three-step progress bar: Accepted, In progress, Completed. */
function ProgressBar({ status }: { status: string }) {
  const s = normalize(status);
  const step = s === "completed" ? 2 : s === "in_progress" || s === "on_the_way" ? 1 : 0;
  const labels = ["Accepted", "In progress", "Completed"];
  return (
    <ol className="grid grid-cols-3 gap-1.5" aria-label="Task progress">
      {labels.map((label, i) => (
        <li key={label} aria-current={i === step ? "step" : undefined}>
          <div className={`h-1.5 rounded-full ${i <= step ? "bg-emerald-500" : "bg-gray-200"}`} />
          <p className={`mt-1.5 text-[10px] font-semibold ${i <= step ? "text-[#14243B]" : "text-gray-400"}`}>{label}</p>
        </li>
      ))}
    </ol>
  );
}

export default function TasksPage() {
  const router = useRouter();
  const { user, userRole, loading } = useAuth();
  const { tasks, isLoading, refreshTasks, acceptTaskOffer, declineTaskOffer } = useTasks();

  const [busyOffer, setBusyOffer] = useState<string | null>(null);
  const [offerError, setOfferError] = useState<{ taskId: string; message: string } | null>(null);

  useEffect(() => {
    refreshTasks();
  }, [refreshTasks]);

  useEffect(() => {
    if (!loading && !user) router.push("/login?redirect=/tasks");
  }, [loading, router, user]);

  const isTasker = userRole === "tasker";

  const myTasks = useMemo(() => {
    if (!user) return [];
    return tasks.filter((task) => {
      if (isTasker) {
        const isAssigned = task.taskerId === user.id;
        const hasOwnOffer = (task.notes ?? []).some((note) => note.taskerId === user.id);
        return isAssigned || hasOwnOffer;
      }
      return task.customerId === user.id;
    });
  }, [tasks, user, isTasker]);

  const pendingTasks = myTasks.filter((task) => getStatusGroup(task) === "Pending");
  const currentTasks = myTasks.filter((task) => getStatusGroup(task) === "Current");
  const finishedTasks = myTasks.filter((task) => getStatusGroup(task) === "Finished");

  const respondToOffer = async (task: Task, taskerId: string | undefined, accept: boolean) => {
    const key = `${task.id}:${taskerId ?? ""}`;
    setBusyOffer(key);
    setOfferError(null);
    try {
      if (accept) await acceptTaskOffer(task.id, taskerId);
      else await declineTaskOffer(task.id, taskerId);
    } catch (error) {
      setOfferError({ taskId: task.id, message: errorText(error, "We couldn't update that offer. Please try again.") });
    } finally {
      setBusyOffer(null);
    }
  };

  if (loading || isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F7FA]">
        <div className="flex flex-col items-center gap-4">
          <div className="h-11 w-11 animate-spin rounded-full border-4 border-emerald-100 border-t-emerald-600" />
          <p className="text-sm font-medium text-gray-500">Loading your workspace...</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  const groups = [
    {
      title: "Pending" as const,
      description: isTasker
        ? "Offers awaiting a response and jobs awaiting confirmation."
        : "Bookings waiting for a tasker.",
      tasks: pendingTasks,
      icon: "Clock",
      color: "amber",
    },
    {
      title: "Current" as const,
      description: "Jobs that are currently underway or assigned.",
      tasks: currentTasks,
      icon: "BriefcaseBusiness",
      color: "emerald",
    },
    {
      title: "Finished" as const,
      description: "Your completed and closed jobs.",
      tasks: finishedTasks,
      icon: "CheckCircle",
      color: "slate",
    },
  ];

  const colorClasses = (color: string) =>
    color === "amber" ? "bg-amber-50 text-amber-600" : color === "emerald" ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-600";

  return (
    <div className="min-h-screen bg-[#F5F7FA] pb-16">
      {/* Page header */}
      <section className="relative overflow-hidden bg-[#12243D]">
        <div className="pointer-events-none absolute -right-24 -top-32 h-96 w-96 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-14">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                {isTasker ? "Tasker workspace" : "Customer workspace"}
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                {isTasker ? "My jobs" : "My tasks"}
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-7 text-slate-300 sm:text-base">
                {isTasker
                  ? "Keep track of your offers, accepted jobs and completed work. Everything you need to manage your TaskZA activity."
                  : "Manage your bookings, track your requests and keep up with your tasks."}
              </p>
            </div>

            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-900/20 transition hover:bg-emerald-400"
            >
              <Icon icon={isTasker ? "Search" : "Plus"} className="h-4 w-4" />
              {isTasker ? "Find jobs" : "Create a task"}
            </Link>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Live job highlight: the thing to act on first */}
        {currentTasks.length > 0 && (
          <section className="relative -mt-6 mb-6 space-y-3" aria-label="Jobs happening now">
            {currentTasks.map((task) => {
              const running = ["in_progress", "on_the_way"].includes(normalize(task.status));
              const otherName = isTasker ? task.customerName : task.taskerName;
              return (
                <Link
                  key={task.id}
                  href={`/tasks/${task.id}`}
                  className="group flex flex-col gap-4 rounded-2xl border border-emerald-200 bg-white p-5 shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl sm:flex-row sm:items-center sm:justify-between sm:p-6"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    <span className="relative flex h-4 w-4 shrink-0">
                      <span className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${running ? "animate-ping bg-emerald-400" : "animate-ping bg-amber-300"}`} />
                      <span className={`relative inline-flex h-4 w-4 rounded-full ${running ? "bg-emerald-500" : "bg-amber-400"}`} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                        {running ? "Happening now" : isTasker ? "Ready to start" : "Tasker assigned"}
                      </p>
                      <p className="truncate text-lg font-bold text-[#14243B]">{task.title}</p>
                      <p className="truncate text-sm text-gray-500">
                        {task.location}
                        {otherName ? ` · ${isTasker ? "For" : "With"} ${otherName}` : ""}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#14243B] px-6 py-3 text-sm font-bold text-white transition group-hover:bg-[#203B5E]">
                    {running ? (isTasker ? "Open live task" : "Track live") : isTasker ? "Start task" : "View task"}
                    <span aria-hidden="true">→</span>
                  </span>
                </Link>
              );
            })}
          </section>
        )}

        {/* Overview statistics */}
        <section className={`relative grid grid-cols-1 gap-4 sm:grid-cols-3 ${currentTasks.length > 0 ? "" : "-mt-6"}`}>
          {groups.map((group) => (
            <div key={group.title} className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-500">{group.title}</p>
                  <p className="mt-3 text-3xl font-bold text-[#14243B]">{group.tasks.length}</p>
                </div>

                <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${colorClasses(group.color)}`}>
                  <Icon icon={group.icon} className="h-6 w-6" />
                </div>
              </div>

              <p className="mt-3 text-xs text-gray-400">{group.description}</p>
            </div>
          ))}
        </section>

        {/* Task sections */}
        <section className="pt-12">
          <div className="mb-7">
            <h2 className="text-2xl font-bold text-[#14243B]">
              {isTasker ? "Your job activity" : "Your booking activity"}
            </h2>
            <p className="mt-2 text-sm text-gray-500">Track the progress of everything associated with your account.</p>
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            {groups.map((group) => (
              <section key={group.title} className="flex min-w-0 flex-col rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-5">
                {/* Column heading */}
                <div className="mb-5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${colorClasses(group.color)}`}>
                      <Icon icon={group.icon} className="h-5 w-5" />
                    </div>

                    <div>
                      <h3 className="font-bold text-[#14243B]">{group.title}</h3>
                      <p className="text-xs text-gray-400">
                        {group.tasks.length} job{group.tasks.length !== 1 ? "s" : ""}
                      </p>
                    </div>
                  </div>

                  <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-bold text-gray-600">{group.tasks.length}</span>
                </div>

                {/* Empty state */}
                {group.tasks.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-gray-200 bg-gray-50/70 px-4 py-10 text-center">
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow-sm">
                      <Icon icon={group.icon} className="h-6 w-6 text-gray-400" />
                    </div>

                    <h4 className="text-sm font-bold text-[#14243B]">No {group.title.toLowerCase()} jobs</h4>

                    <p className="mt-2 max-w-[220px] text-xs leading-5 text-gray-400">
                      {group.title === "Pending"
                        ? isTasker
                          ? "Your submitted offers and pending jobs will appear here."
                          : "Your new bookings will appear here."
                        : group.title === "Current"
                          ? "Jobs that are underway will appear here."
                          : "Your completed jobs will be saved here."}
                    </p>

                    {isTasker && group.title === "Pending" && (
                      <Link href="/" className="mt-4 text-xs font-bold text-emerald-700 hover:text-emerald-800">
                        Browse available jobs
                      </Link>
                    )}
                  </div>
                ) : (
                  /* Job cards */
                  <div className="space-y-3">
                    {group.tasks.map((task) => {
                      const pendingOffers = (task.notes ?? []).filter((note) => note.status === "pending");
                      const ownOffer = (task.notes ?? []).filter((note) => note.taskerId === user.id).slice(-1)[0];
                      const running = ["in_progress", "on_the_way"].includes(normalize(task.status));

                      const body = (
                        <>
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h4 className="break-words text-sm font-bold text-[#14243B]">{task.title}</h4>

                              <div className="mt-2 flex items-center gap-1.5 text-xs text-gray-500">
                                <Icon icon="MapPin" className="h-3.5 w-3.5 shrink-0" />
                                <span className="break-words">{task.location || "Location not set"}</span>
                              </div>
                            </div>

                            <span className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-1 text-[10px] font-bold ${statusStyles[group.title]}`}>
                              {group.title === "Current" && (
                                <span className="relative flex h-2 w-2">
                                  <span className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${running ? "animate-ping bg-emerald-400" : "bg-amber-300"}`} />
                                  <span className={`relative inline-flex h-2 w-2 rounded-full ${running ? "bg-emerald-500" : "bg-amber-400"}`} />
                                </span>
                              )}
                              {running ? "Live" : formatStatus(task.status)}
                            </span>
                          </div>

                          {task.description && (
                            <p className="mt-3 line-clamp-3 text-xs leading-5 text-gray-500">{task.description}</p>
                          )}

                          {group.title === "Current" && (
                            <div className="mt-4">
                              <ProgressBar status={task.status} />
                            </div>
                          )}

                          {/* Tasker: their own pending offer */}
                          {isTasker && group.title === "Pending" && ownOffer && (
                            <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50/70 p-3">
                              <p className="text-xs font-bold text-blue-900">Your offer</p>
                              <p className="mt-1 text-sm font-bold text-[#14243B]">{formatPrice(ownOffer.price)}</p>
                              <p className="mt-1 text-xs text-blue-800">
                                {ownOffer.status === "pending" ? "Waiting for the customer to respond." : "This offer is no longer active."}
                              </p>
                            </div>
                          )}

                          <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3">
                            <div>
                              <p className="text-[10px] font-medium uppercase tracking-wide text-gray-400">Date created</p>
                              <p className="mt-1 text-xs font-medium text-gray-600">{formatDate(task.createdAt)}</p>
                            </div>

                            <div className="text-right">
                              <p className="text-[10px] font-medium uppercase tracking-wide text-gray-400">Task value</p>
                              <p className="mt-1 text-sm font-bold text-emerald-700">{formatPrice(Number(task.price || 0))}</p>
                            </div>
                          </div>

                          {group.title !== "Pending" && (
                            <p className="mt-3 text-xs font-bold text-emerald-700 transition group-hover:text-emerald-900">
                              {group.title === "Current" ? (running ? "Open live task →" : "View task →") : "View details and rating →"}
                            </p>
                          )}
                        </>
                      );

                      // Current and finished jobs open the task page.
                      if (group.title !== "Pending") {
                        return (
                          <Link
                            key={task.id}
                            href={`/tasks/${task.id}`}
                            className="group block rounded-xl border border-gray-100 bg-white p-4 transition hover:border-emerald-300 hover:shadow-md"
                          >
                            {body}
                          </Link>
                        );
                      }

                      // Pending jobs stay on this page, with offers to answer when you are the customer.
                      return (
                        <article key={task.id} className="rounded-xl border border-gray-100 bg-white p-4 transition hover:border-emerald-200 hover:shadow-sm">
                          {body}

                          {!isTasker && pendingOffers.length > 0 && (
                            <div className="mt-4 space-y-3 border-t border-gray-100 pt-4">
                              <p className="text-xs font-bold uppercase tracking-wide text-[#14243B]">
                                {pendingOffers.length === 1 ? "You have an offer" : `You have ${pendingOffers.length} offers`}
                              </p>

                              {pendingOffers.map((offer) => {
                                const key = `${task.id}:${offer.taskerId ?? ""}`;
                                const busy = busyOffer === key;
                                return (
                                  <div key={offer.id} className="rounded-xl border border-blue-100 bg-blue-50/70 p-3">
                                    <p className="text-xs text-blue-900">{offer.taskerName || "A tasker"} offered</p>
                                    <p className="text-lg font-bold text-[#14243B]">{formatPrice(offer.price)}</p>
                                    <div className="mt-3 flex gap-2">
                                      <button
                                        type="button"
                                        disabled={busyOffer !== null}
                                        onClick={() => respondToOffer(task, offer.taskerId, true)}
                                        className="flex-1 rounded-full bg-emerald-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                                      >
                                        {busy ? "Working..." : "Accept offer"}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={busyOffer !== null}
                                        onClick={() => respondToOffer(task, offer.taskerId, false)}
                                        className="flex-1 rounded-full border-2 border-[#14243B] bg-white px-3 py-2 text-xs font-bold text-[#14243B] transition hover:bg-[#14243B] hover:text-white disabled:opacity-60"
                                      >
                                        Decline
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}

                              {offerError?.taskId === task.id && (
                                <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-700">{offerError.message}</p>
                              )}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            ))}
          </div>
        </section>

        {/* Footer information */}
        <div className="mt-10 flex flex-col gap-3 rounded-2xl border border-gray-100 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Icon icon="ShieldCheck" className="h-5 w-5" />
            </div>

            <div>
              <p className="text-sm font-bold text-[#14243B]">Your TaskZA workspace</p>
              <p className="text-xs text-gray-500">Manage your activity in one place.</p>
            </div>
          </div>

          {isTasker && (
            <Link href="/" className="text-sm font-bold text-emerald-700 transition hover:text-emerald-900">
              Explore available jobs →
            </Link>
          )}
        </div>
      </main>
    </div>
  );
}
