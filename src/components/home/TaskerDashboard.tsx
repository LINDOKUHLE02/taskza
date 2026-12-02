
"use client";

import { type FormEvent, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useTasks } from "@/hooks/useTasks";
import type { Task } from "@/types";
import { Icon } from "@/components/ui/Icon";

const categoryOptions = [
  { id: "all", label: "All categories" },
  { id: "parcel-pickup", label: "Parcel Pickup" },
  { id: "queue-standing", label: "Queue Standing" },
  { id: "shopping", label: "Shopping" },
  { id: "document-delivery", label: "Document Delivery" },
  { id: "pharmacy-pickup", label: "Pharmacy Pickup" },
  { id: "car-errands", label: "Car Errands" },
];

type PricingMode = "fixed" | "negotiable";
type ViewMode = "view" | "negotiate" | "pending" | "renegotiate";

type TaskWithPricing = Task & {
  pricingMode?: PricingMode;
};

const getPricingMode = (task: Task): PricingMode =>
  (task as TaskWithPricing).pricingMode ?? "fixed";

const formatPrice = (price: number) =>
  new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
    maximumFractionDigits: 0,
  }).format(price);

const priceLabel = (task: Task) => {
  if (getPricingMode(task) === "negotiable") {
    return task.price > 0
      ? formatPrice(task.price)
      : "Open to offers";
  }

  return formatPrice(task.price);
};

const formatDate = (date: string | Date) =>
  new Date(date).toLocaleDateString("en-ZA", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const isOpenForOffers = (task: Task) =>
  !task.taskerId &&
  (task.status === "pending" || task.status === "awaiting-acceptance");

const hasOwnPendingOffer = (task: Task, taskerId?: string) =>
  Boolean(taskerId) &&
  (task.notes ?? []).some(
    (note) => note.taskerId === taskerId && note.status === "pending"
  );

const errorText = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

/* =====================================================
   TASKER DASHBOARD
===================================================== */

export const TaskerDashboard = () => {
  const { user, userRole, isApproved, loading } = useAuth();

  const {
    tasks,
    isLoading: tasksLoading,
    error: loadError,
    assignTasker,
    submitTaskOffer,
  } = useTasks();

  /* -----------------------------
     FILTER STATE
  ----------------------------- */

  const [filterCategory, setFilterCategory] = useState("all");
  const [filterLocation, setFilterLocation] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [maxPrice, setMaxPrice] = useState("");

  /* -----------------------------
     MODAL STATE
  ----------------------------- */

  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("view");

  /* -----------------------------
     OFFER STATE
  ----------------------------- */

  const [offerPrice, setOfferPrice] = useState("");
  const [offerNotice, setOfferNotice] = useState("");
  const [actionError, setActionError] = useState("");

  const [isAccepting, setIsAccepting] = useState(false);
  const [isSubmittingOffer, setIsSubmittingOffer] = useState(false);

  /* -----------------------------
     TASK CALCULATIONS
  ----------------------------- */

  const pendingOfferTasks = useMemo(
    () =>
      tasks.filter(
        (task) =>
          !task.taskerId &&
          isOpenForOffers(task) &&
          hasOwnPendingOffer(task, user?.id)
      ),
    [tasks, user?.id]
  );

  const availableTasks = useMemo(
    () =>
      tasks.filter(
        (task) =>
          isOpenForOffers(task) &&
          !hasOwnPendingOffer(task, user?.id)
      ),
    [tasks, user?.id]
  );

  const myTasks = useMemo(
    () => tasks.filter((task) => task.taskerId === user?.id),
    [tasks, user?.id]
  );

  const activeTasks = myTasks.filter((task) =>
    ["accepted", "in_progress", "in-progress", "on-the-way"].includes(
      task.status
    )
  );

  const completedTasks = myTasks.filter(
    (task) => task.status === "completed"
  );

  /* -----------------------------
     FILTERED TASKS
  ----------------------------- */

  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const location = filterLocation.trim().toLowerCase();

    return availableTasks.filter((task) => {
      if (
        filterCategory !== "all" &&
        task.categoryId !== filterCategory
      ) {
        return false;
      }

      if (
        location &&
        !(task.location ?? "").toLowerCase().includes(location)
      ) {
        return false;
      }

      if (
        query &&
        !`${task.title} ${task.description} ${task.type}`
          .toLowerCase()
          .includes(query)
      ) {
        return false;
      }

      if (
        maxPrice &&
        task.price > 0 &&
        task.price > Number(maxPrice)
      ) {
        return false;
      }

      return true;
    });
  }, [
    availableTasks,
    filterCategory,
    filterLocation,
    searchQuery,
    maxPrice,
  ]);

  /* -----------------------------
     SELECTED TASK AND OFFERS
  ----------------------------- */

  const selectedTask =
    tasks.find((task) => task.id === selectedTaskId) ?? null;

  const isPendingDecision = selectedTask
    ? hasOwnPendingOffer(selectedTask, user?.id)
    : false;

  const ownOffers = selectedTask
    ? (selectedTask.notes ?? []).filter(
        (note) => note.taskerId === user?.id
      )
    : [];

  const latestOwnOffer = ownOffers[ownOffers.length - 1];

  /* -----------------------------
     FILTER ACTIONS
  ----------------------------- */

  const resetFilters = () => {
    setFilterCategory("all");
    setFilterLocation("");
    setSearchQuery("");
    setMaxPrice("");
  };

  /* -----------------------------
     MODAL ACTIONS
  ----------------------------- */

  const closeModal = () => {
    if (isAccepting || isSubmittingOffer) return;

    setSelectedTaskId(null);
    setViewMode("view");
    setActionError("");
    setOfferNotice("");
    setOfferPrice("");
  };

  const openTask = (
    task: Task,
    nextMode: ViewMode = "view"
  ) => {
    setSelectedTaskId(task.id);

    setViewMode(
      hasOwnPendingOffer(task, user?.id) && nextMode === "negotiate"
        ? "pending"
        : nextMode
    );

    setActionError("");
    setOfferNotice("");
    setOfferPrice(task.price ? String(task.price) : "");
  };

  /* -----------------------------
     ACCEPT FIXED-PRICE TASK
  ----------------------------- */

  const handleAcceptTask = async (taskId: string) => {
    if (!user || isAccepting) return;

    setIsAccepting(true);
    setActionError("");

    try {
      await assignTasker(
        taskId,
        user.id,
        user.email || "Tasker"
      );

      setSelectedTaskId(null);
      setViewMode("view");
    } catch (error) {
      console.error("Failed to accept task:", error);

      setActionError(
        errorText(
          error,
          "We couldn't accept this task. Please refresh and try again."
        )
      );
    } finally {
      setIsAccepting(false);
    }
  };

  /* -----------------------------
     SUBMIT OR REVISE OFFER
  ----------------------------- */

  const handleSubmitOffer = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!selectedTask || !user || isSubmittingOffer) return;

    const validPrice = Number(offerPrice);

    if (!Number.isFinite(validPrice) || validPrice <= 0) {
      setActionError("Please enter a valid offer amount.");
      return;
    }

    setIsSubmittingOffer(true);
    setActionError("");

    try {
      await submitTaskOffer(
        selectedTask.id,
        user.id,
        user.email || "Tasker",
        validPrice,
        ""
      );

      setOfferNotice(
        viewMode === "renegotiate"
          ? "Your revised offer has been submitted."
          : "Your offer has been submitted."
      );

      setViewMode("pending");
      setOfferPrice(String(validPrice));
    } catch (error) {
      console.error("Failed to submit offer:", error);

      setActionError(
        errorText(
          error,
          "Your offer could not be submitted. Please try again."
        )
      );
    } finally {
      setIsSubmittingOffer(false);
    }
  };

  /* -----------------------------
     LOADING STATE
  ----------------------------- */

  if (loading || tasksLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F7FA]">
        <div className="flex flex-col items-center gap-4">
          <div className="h-11 w-11 animate-spin rounded-full border-4 border-emerald-100 border-t-emerald-600" />
          <p className="text-sm font-medium text-gray-500">
            Preparing your workspace...
          </p>
        </div>
      </div>
    );
  }

  if (userRole !== "tasker") return null;

  /* -----------------------------
     APPROVAL STATE
  ----------------------------- */

  if (!isApproved) {
    return (
      <div className="flex min-h-[75vh] items-center justify-center bg-[#F5F7FA] px-4">
        <div className="w-full max-w-md rounded-3xl border border-gray-100 bg-white p-10 text-center shadow-sm">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50">
            <Icon icon="Clock" className="h-8 w-8 text-amber-500" />
          </div>

          <h1 className="text-2xl font-bold text-[#14243B]">
            Account under review
          </h1>

          <p className="mt-3 text-sm leading-7 text-gray-500">
            Your TaskZA tasker account is currently being reviewed.
            You will be able to browse and accept jobs once your
            account has been approved.
          </p>

          <div className="mt-6 rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
            Approval pending
          </div>
        </div>
      </div>
    );
  }

  /* =====================================================
     DASHBOARD UI
  ===================================================== */

  return (
    <div className="min-h-screen bg-[#F5F7FA] pb-16 font-sans">

      {/* WELCOME SECTION */}

      <section className="relative overflow-hidden bg-[#12243D]">
        <div className="pointer-events-none absolute -right-20 -top-32 h-96 w-96 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 left-1/3 h-80 w-80 rounded-full bg-blue-400/10 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1.5 text-xs font-semibold text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                TASKER WORKSPACE
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
                Find work.
                <span className="text-emerald-400"> Earn more.</span>
              </h1>

              <p className="mt-4 max-w-xl text-sm leading-7 text-slate-300 sm:text-base">
                Welcome to your TaskZA workspace. Discover opportunities,
                choose the jobs that suit you and grow your earnings one
                task at a time.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <a
                  href="#available-jobs"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-emerald-400"
                >
                  <Icon icon="Search" className="h-4 w-4" />
                  Browse available jobs
                </a>

                <a
                  href="/tasks"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  My tasks
                  <Icon icon="ArrowRight" className="h-4 w-4" />
                </a>
              </div>
            </div>

            <div className="hidden items-center justify-center lg:flex">
              <div className="flex h-40 w-40 items-center justify-center rounded-full border border-white/10 bg-white/5">
                <div className="flex h-28 w-28 items-center justify-center rounded-full bg-emerald-500/15">
                  <Icon icon="BriefcaseBusiness" className="h-14 w-14 text-emerald-400" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

        {/* STATISTICS */}

        <section className="relative -mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Available jobs"
            value={availableTasks.length}
            description="Opportunities to explore"
            icon="BriefcaseBusiness"
            color="emerald"
          />

          <StatCard
            label="Pending offers"
            value={pendingOfferTasks.length}
            description="Waiting for customer response"
            icon="Clock"
            color="amber"
          />

          <StatCard
            label="Active jobs"
            value={activeTasks.length}
            description="Jobs assigned to you"
            icon="Briefcase"
            color="blue"
          />

          <StatCard
            label="Completed jobs"
            value={completedTasks.length}
            description="Successfully completed"
            icon="CheckCircle"
            color="purple"
          />
        </section>

        {/* PENDING OFFERS */}

        <section id="pending-offers" className="scroll-mt-8 pt-10">
          <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="mb-2 flex items-center gap-2">
                <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />
                <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
                  Your applications
                </span>
              </div>

              <h2 className="text-2xl font-bold tracking-tight text-[#14243B]">
                Pending offers
              </h2>

              <p className="mt-2 text-sm text-gray-500">
                Track the offers you've sent and see when customers respond.
              </p>
            </div>

            <span className="inline-flex w-fit items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-800">
              <Icon icon="Clock" className="h-4 w-4" />
              {pendingOfferTasks.length} awaiting response
            </span>
          </div>

          {pendingOfferTasks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-10 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gray-50">
                <Icon icon="Send" className="h-6 w-6 text-gray-400" />
              </div>

              <h3 className="font-bold text-[#14243B]">
                No pending offers
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">
                When you submit an offer for a job, it will appear here.
                You can track it while the customer considers your application.
              </p>

              <a
                href="#available-jobs"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700"
              >
                Browse available jobs
                <Icon icon="ArrowRight" className="h-4 w-4" />
              </a>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {pendingOfferTasks.map((task) => (
                <PendingOfferCard
                  key={task.id}
                  task={task}
                  taskerId={user?.id ?? ""}
                  onView={() => openTask(task, "pending")}
                />
              ))}
            </div>
          )}
        </section>

        {/* AVAILABLE JOBS */}

        <section id="available-jobs" className="scroll-mt-8 pt-12">
          <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="mb-2 flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Task marketplace
                </span>
              </div>

              <h2 className="text-2xl font-bold tracking-tight text-[#14243B] sm:text-3xl">
                Find your next job
              </h2>

              <p className="mt-2 text-sm text-gray-500">
                Browse customer requests and find work that suits you.
              </p>
            </div>

            <div className="inline-flex w-fit items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-600">
              <Icon icon="BriefcaseBusiness" className="h-4 w-4 text-emerald-600" />
              {filteredTasks.length} available
            </div>
          </div>

          {loadError && (
            <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              We couldn't load jobs: {loadError}
            </div>
          )}

          {/* FILTERS */}

          <div className="mb-8 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Icon icon="SlidersHorizontal" className="h-5 w-5 text-[#14243B]" />
                <h3 className="font-bold text-[#14243B]">
                  Find the right job
                </h3>
              </div>

              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-emerald-700 transition hover:text-emerald-900"
              >
                Reset filters
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div className="lg:col-span-2">
                <label htmlFor="job-search" className="mb-2 block text-xs font-semibold text-gray-600">
                  Search jobs
                </label>

                <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 px-4 transition focus-within:border-emerald-500 focus-within:bg-white">
                  <Icon icon="Search" className="h-4 w-4 text-gray-400" />
                  <input
                    id="job-search"
                    type="text"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Search by task name or description..."
                    className="w-full bg-transparent py-3 text-sm text-gray-800 outline-none placeholder:text-gray-400"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="job-category" className="mb-2 block text-xs font-semibold text-gray-600">
                  Category
                </label>

                <select
                  id="job-category"
                  value={filterCategory}
                  onChange={(event) => setFilterCategory(event.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700 outline-none focus:border-emerald-500"
                >
                  {categoryOptions.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
  htmlFor="job-max-price"
  className="mb-2 block text-xs font-semibold text-gray-600"
>
  Preferred price up to
</label>

                <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-4 focus-within:border-emerald-500">
                  <span className="text-sm font-semibold text-gray-400">R</span>
                  <input
                    id="job-max-price"
                    type="number"
                    min="0"
                    value={maxPrice}
                    onChange={(event) => setMaxPrice(event.target.value)}
                    placeholder="Any price"
                    className="w-full bg-transparent py-3 text-sm text-gray-800 outline-none placeholder:text-gray-400"
                  />
                </div>
              </div>

              <div className="md:col-span-2 lg:col-span-4">
                <label htmlFor="job-location" className="mb-2 block text-xs font-semibold text-gray-600">
                  Location
                </label>

                <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 px-4 focus-within:border-emerald-500 focus-within:bg-white">
                  <Icon icon="MapPin" className="h-4 w-4 text-gray-400" />
                  <input
                    id="job-location"
                    type="text"
                    value={filterLocation}
                    onChange={(event) => setFilterLocation(event.target.value)}
                    placeholder="Enter a town, suburb or area..."
                    className="w-full bg-transparent py-3 text-sm text-gray-800 outline-none placeholder:text-gray-400"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* TASK RESULTS */}

          <div className="mb-5 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-[#14243B]">
                Available opportunities
              </h3>
              <p className="mt-1 text-xs text-gray-500">
                Jobs posted by customers on TaskZA
              </p>
            </div>

            <span className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">
              {filteredTasks.length} results
            </span>
          </div>

          {filteredTasks.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-gray-300 bg-white px-6 py-16 text-center">
              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-50">
                <Icon icon="Search" className="h-8 w-8 text-gray-400" />
              </div>

              <h3 className="text-xl font-bold text-[#14243B]">
                {availableTasks.length === 0
                  ? "No jobs available right now"
                  : "No matching jobs found"}
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">
                {availableTasks.length === 0
                  ? "There are currently no customer requests waiting for a tasker. Check back soon for new opportunities."
                  : "We couldn't find jobs matching your filters. Try changing your search or removing some filters."}
              </p>

              {availableTasks.length > 0 && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-6 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700"
                >
                  Clear all filters
                </button>
              )}

              <div className="mt-8 flex items-center justify-center gap-2 text-xs text-gray-400">
                <Icon icon="RefreshCw" className="h-3.5 w-3.5" />
                New opportunities will appear here when available.
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {filteredTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  pricingMode={getPricingMode(task)}
                  onViewTask={openTask}
                  onNegotiate={openTask}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      {/* =================================================
          TASK DETAILS MODAL
      ================================================= */}

      {selectedTask && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#101D32]/70 p-3 backdrop-blur-sm sm:p-6"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !isAccepting &&
              !isSubmittingOffer
            ) {
              closeModal();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="task-modal-title"
            className="my-auto w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl"
          >
            {/* MODAL HEADER */}

            <div className="flex items-start justify-between bg-[#12243D] p-6 text-white sm:p-8">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                  Task details
                </span>

                <h3 id="task-modal-title" className="mt-3 text-2xl font-bold">
                  {selectedTask.title}
                </h3>

                <p className="mt-2 text-sm text-slate-300">
                  Review the job before you respond.
                </p>
              </div>

              <button
                type="button"
                disabled={isAccepting || isSubmittingOffer}
                onClick={closeModal}
                className="rounded-xl border border-white/15 bg-white/10 p-2 text-white transition hover:bg-white/20 disabled:opacity-50"
                aria-label="Close task details"
              >
                <Icon icon="X" className="h-5 w-5" />
              </button>
            </div>

            {/* MODAL CONTENT */}

            <div className="max-h-[65vh] space-y-5 overflow-y-auto p-6 sm:p-8">
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">
                  {selectedTask.type}
                </span>

                <span
                  className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                    getPricingMode(selectedTask) === "negotiable"
                      ? "bg-blue-50 text-blue-700"
                      : "bg-gray-100 text-gray-700"
                  }`}
                >
                  {getPricingMode(selectedTask) === "negotiable"
                    ? "Negotiable"
                    : "Fixed price"}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-gray-100 bg-gray-50 p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                    Posted by
                  </p>
                  <p className="mt-2 font-bold text-[#14243B]">
                    {selectedTask.customerName}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">Customer</p>
                </div>

                <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                    {getPricingMode(selectedTask) === "negotiable"
                      ? "Price"
                      : "Customer price"}
                  </p>

                  <p className="mt-2 text-2xl font-bold text-emerald-800">
                    {priceLabel(selectedTask)}
                  </p>

                  <p className="mt-1 text-xs text-emerald-700">
                    {getPricingMode(selectedTask) === "negotiable"
  ? "Customer's preferred price — open to negotiation"
  : "Fixed customer price"}
                  </p>
                </div>
              </div>

              <div>
                <h4 className="mb-2 text-sm font-bold text-[#14243B]">
                  About this task
                </h4>

                <p className="rounded-2xl border border-gray-100 bg-white p-5 text-sm leading-7 text-gray-600">
                  {selectedTask.description ||
                    "The customer didn't add any extra details."}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex items-start gap-3 rounded-2xl bg-gray-50 p-4">
                  <div className="rounded-xl bg-white p-2 text-emerald-600">
                    <Icon icon="MapPin" className="h-5 w-5" />
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-gray-400">
                      Location
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#14243B]">
                      {selectedTask.location}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl bg-gray-50 p-4">
                  <div className="rounded-xl bg-white p-2 text-emerald-600">
                    <Icon icon="Calendar" className="h-5 w-5" />
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-gray-400">
                      Date posted
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#14243B]">
                      {formatDate(selectedTask.createdAt)}
                    </p>
                  </div>
                </div>
              </div>

              {/* LATEST OFFER */}

              {latestOwnOffer && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
                  <p className="mb-3 text-xs font-bold uppercase tracking-wider text-amber-800">
                    Your latest offer
                  </p>

                  <p className="text-lg font-bold text-[#14243B]">
                    {formatPrice(latestOwnOffer.price)}
                  </p>

                  <p className="mt-2 text-sm leading-6 text-gray-600">
                    {latestOwnOffer.status === "pending"
                      ? "Waiting for the customer to respond."
                      : latestOwnOffer.status === "accepted"
                        ? "The customer accepted this offer."
                        : "This offer is no longer active. You can send a new one."}
                  </p>
                </div>
              )}

              {/* ACTION ERROR */}

              {actionError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                >
                  {actionError}
                </div>
              )}

              {/* PENDING OFFER */}

              {(viewMode === "pending" ||
                (isPendingDecision && viewMode === "view")) && (
                <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5">
                  <div className="flex items-start gap-3">
                    <Icon icon="Clock" className="mt-0.5 h-5 w-5 text-blue-600" />

                    <div>
                      <p className="font-bold text-blue-900">
                        {offerNotice || "Offer submitted"}
                      </p>

                      <p className="mt-1 text-sm leading-6 text-blue-700">
                        Your offer is awaiting the customer's response.
                        You can revise your offer if necessary.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setViewMode("renegotiate");
                      setOfferPrice(
                        latestOwnOffer
                          ? String(latestOwnOffer.price)
                          : ""
                      );
                      setOfferNotice("");
                      setActionError("");
                    }}
                    className="mt-4 rounded-xl border border-blue-200 bg-white px-4 py-2.5 text-sm font-semibold text-blue-800 transition hover:bg-blue-100"
                  >
                    Revise my offer
                  </button>
                </div>
              )}

              {/* OFFER FORM */}

              {(viewMode === "negotiate" ||
                viewMode === "renegotiate") && (
                <form
                  onSubmit={handleSubmitOffer}
                  className="space-y-4 rounded-2xl border border-gray-200 bg-gray-50 p-5"
                >
                  <div>
                    <h4 className="font-bold text-[#14243B]">
                      {viewMode === "renegotiate"
                        ? "Revise your offer"
                        : "Make your offer"}
                    </h4>

                    <p className="mt-1 text-xs text-gray-500">
                      Propose the amount you believe is fair for completing this job. You can submit an amount above or below the customer's preferred price.
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="offer-price"
                      className="mb-2 block text-xs font-semibold text-gray-600"
                    >
                      Your proposed price (R)
                    </label>

                    <input
                      id="offer-price"
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      value={offerPrice}
                      onChange={(event) =>
                        setOfferPrice(event.target.value)
                      }
                      className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-emerald-500"
                      placeholder="Enter your price"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmittingOffer}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSubmittingOffer ? (
                      <>
                        <Icon icon="Loader2Cw" className="h-4 w-4 animate-spin" />
                        Submitting...
                      </>
                    ) : (
                      <>
                        <Icon icon="Send" className="h-4 w-4" />
                        {viewMode === "renegotiate"
                          ? "Submit revised offer"
                          : "Submit offer"}
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>

            
{/* MODAL FOOTER */}

<div className="border-t border-gray-100 bg-gray-50 p-5 sm:px-8">
  <div className="flex flex-col gap-3 sm:flex-row">

    {/* ACCEPT FIXED-PRICE TASK */}

    {viewMode === "view" &&
      getPricingMode(selectedTask) === "fixed" &&
      !selectedTask.taskerId && (
        <button
          type="button"
          onClick={() => handleAcceptTask(selectedTask.id)}
          disabled={isAccepting}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#14243B] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#203B5E] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isAccepting ? (
            <>
              <Icon icon="Loader2Cw" className="h-4 w-4 animate-spin" />
              Accepting...
            </>
          ) : (
            <>
              <Icon icon="Check" className="h-4 w-4" />
              Accept {priceLabel(selectedTask)}
            </>
          )}
        </button>
      )}

    {/* NEGOTIABLE TASK ACTIONS */}

    {viewMode === "view" &&
      getPricingMode(selectedTask) === "negotiable" &&
      !isPendingDecision &&
      !selectedTask.taskerId && (
        <>
          {/* Accept customer's preferred price */}

          <button
            type="button"
            onClick={() => handleAcceptTask(selectedTask.id)}
            disabled={isAccepting}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#14243B] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#203B5E] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isAccepting ? (
              <>
                <Icon icon="Loader2Cw" className="h-4 w-4 animate-spin" />
                Accepting...
              </>
            ) : (
              <>
                <Icon icon="Check" className="h-4 w-4" />
                Accept {priceLabel(selectedTask)}
              </>
            )}
          </button>

          {/* Submit a different price */}

          <button
            type="button"
            onClick={() => {
              setViewMode("negotiate");
              setOfferPrice("");
              setActionError("");
            }}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-700"
          >
            <Icon icon="Send" className="h-4 w-4" />
            Make an offer
          </button>
        </>
      )}

    {/* RETURN TO TASK DETAILS */}

    {viewMode !== "view" && viewMode !== "pending" && (
      <button
        type="button"
        onClick={() => {
          setViewMode(isPendingDecision ? "pending" : "view");
          setActionError("");
        }}
        className="flex-1 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-100"
      >
        Back to details
      </button>
    )}

    {/* CLOSE PENDING OFFER */}

    {viewMode === "pending" && (
      <button
        type="button"
        onClick={closeModal}
        disabled={isAccepting || isSubmittingOffer}
        className="flex-1 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-100 disabled:opacity-50"
      >
        Close
      </button>
    )}

  </div>
</div>

          </div>
        </div>
      )}
    </div>
  );
};

/* =====================================================
   PENDING OFFER CARD
===================================================== */

const PendingOfferCard = ({
  task,
  taskerId,
  onView,
}: {
  task: Task;
  taskerId: string;
  onView: () => void;
}) => {
  const ownOffers = (task.notes ?? []).filter(
    (note) => note.taskerId === taskerId
  );

  const latestOffer = ownOffers[ownOffers.length - 1];

  return (
    <article className="overflow-hidden rounded-2xl border border-amber-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-md">
      <div className="h-1.5 bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-200" />

      <div className="p-5 sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800">
              <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />
              Awaiting customer
            </span>

            <h3 className="mt-3 text-lg font-bold leading-snug text-[#14243B]">
              {task.title}
            </h3>
          </div>

          <div className="shrink-0 text-right">
            <p className="text-xs font-medium text-gray-400">Your offer</p>
            <p className="mt-1 text-xl font-bold text-emerald-700">
              {latestOffer
                ? formatPrice(latestOffer.price)
                : "—"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-sm text-gray-500">
          <Icon icon="MapPin" className="h-4 w-4 shrink-0 text-emerald-600" />
          <span className="line-clamp-1">{task.location}</span>
        </div>

        <div className="mt-5 rounded-xl border border-amber-100 bg-amber-50/70 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-amber-600">
              <Icon icon="Clock" className="h-5 w-5 animate-pulse" />
            </div>

            <div>
              <p className="text-sm font-bold text-amber-900">
                Your offer has been sent
              </p>
              <p className="mt-0.5 text-xs leading-5 text-amber-800">
                The customer has not responded yet. We'll show their
                decision here when it becomes available.
              </p>
            </div>
          </div>

          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-amber-200">
            <div className="h-full w-1/3 animate-pulse rounded-full bg-amber-500" />
          </div>

          <p className="mt-2 text-[11px] font-medium text-amber-700">
            Waiting for customer response
          </p>
        </div>

        <button
          type="button"
          onClick={onView}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-[#14243B] transition hover:border-amber-300 hover:bg-amber-50"
        >
          View offer details
          <Icon icon="ArrowRight" className="h-4 w-4" />
        </button>
      </div>
    </article>
  );
};

/* =====================================================
   STATISTICS CARD
===================================================== */

const StatCard = ({
  label,
  value,
  description,
  icon,
  color,
}: {
  label: string;
  value: number;
  description: string;
  icon: string;
  color: "emerald" | "blue" | "purple" | "amber";
}) => {
  const colorStyles = {
    emerald: "bg-emerald-50 text-emerald-600",
    blue: "bg-blue-50 text-blue-600",
    purple: "bg-purple-50 text-purple-600",
    amber: "bg-amber-50 text-amber-600",
  };

  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-md sm:p-6">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500">{label}</p>
          <p className="mt-3 text-3xl font-bold tracking-tight text-[#14243B]">
            {value}
          </p>
          <p className="mt-1 text-xs text-gray-400">{description}</p>
        </div>

        <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${colorStyles[color]}`}>
          <Icon icon={icon} className="h-6 w-6" />
        </div>
      </div>
    </div>
  );
};

/* =====================================================
   TASK CARD
===================================================== */

const TaskCard = ({
  task,
  onViewTask,
  onNegotiate,
  pricingMode,
}: {
  task: Task;
  onViewTask: (task: Task, mode?: ViewMode) => void;
  onNegotiate: (task: Task, mode?: ViewMode) => void;
  pricingMode: PricingMode;
}) => {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-emerald-100 hover:shadow-xl">
      <div className="h-1.5 bg-gradient-to-r from-emerald-500 to-emerald-300" />

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#14243B] text-sm font-bold text-white">
              {(task.customerName || "C").charAt(0).toUpperCase()}
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#14243B]">
                {task.customerName}
              </p>
              <p className="mt-0.5 text-xs text-gray-400">
                Customer request
              </p>
            </div>
          </div>

          <div className="shrink-0 text-right">
            <p className="text-xl font-bold text-emerald-700">
              {priceLabel(task)}
            </p>
            <p className="text-[10px] font-medium uppercase tracking-wider text-gray-400">
              {pricingMode === "negotiable"
  ? "Customer's preferred price"
  : "Fixed customer price"}
            </p>
          </div>
        </div>

        <div className="mb-4 flex flex-wrap gap-2">
          <span className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700">
            {task.type}
          </span>

          {pricingMode === "negotiable" ? (
            <span className="rounded-lg bg-blue-50 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-blue-700">
              Negotiable
            </span>
          ) : (
            <span className="rounded-lg bg-gray-100 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-gray-600">
              Fixed price
            </span>
          )}
        </div>

        <h3 className="text-lg font-bold leading-snug text-[#14243B] transition group-hover:text-emerald-700">
          {task.title}
        </h3>

        <p className="mt-2 line-clamp-2 min-h-12 text-sm leading-6 text-gray-500">
          {task.description}
        </p>

        <div className="my-5 space-y-3 border-y border-gray-100 py-4">
          <div className="flex items-center gap-3 text-sm text-gray-600">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gray-50 text-emerald-600">
              <Icon icon="MapPin" className="h-4 w-4" />
            </div>
            <span className="line-clamp-1">{task.location}</span>
          </div>

          <div className="flex items-center gap-3 text-sm text-gray-600">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gray-50 text-emerald-600">
              <Icon icon="Calendar" className="h-4 w-4" />
            </div>
            <span>Posted {formatDate(task.createdAt)}</span>
          </div>
        </div>

        <div className="mt-auto flex gap-2">
          <button
            type="button"
            onClick={() => onViewTask(task, "view")}
            className="flex-1 rounded-xl border border-gray-200 bg-white px-3 py-3 text-sm font-semibold text-[#14243B] transition hover:border-emerald-300 hover:bg-emerald-50"
          >
            View details
          </button>

          {pricingMode === "negotiable" ? (
            <button
              type="button"
              onClick={() => onNegotiate(task, "negotiate")}
              className="flex-1 rounded-xl bg-emerald-600 px-3 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700"
            >
              Make an offer
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onViewTask(task, "view")}
              className="flex-1 rounded-xl bg-[#14243B] px-3 py-3 text-sm font-semibold text-white transition hover:bg-[#203B5E]"
            >
              View job
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
