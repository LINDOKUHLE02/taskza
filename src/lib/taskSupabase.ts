/**
 * Task data layer for Supabase.
 *
 * Built on the database's own functions, which enforce who may do what:
 *   get_tasker_pending_tasks_priced()  open tasks for approved taskers (hides the customer's max budget)
 *   create_task_with_pricing(...)      customer posts a task with its pricing
 *   accept_task(task)                  tasker accepts a fixed-price task
 *   submit_counteroffer(task, amount)  tasker offers a price on a negotiable task
 *   accept_counteroffer(offer)         customer accepts an offer
 *   reject_counteroffer(offer)         customer rejects an offer
 *   start_task / complete_task / cancel_task
 *
 * Every function here THROWS on failure so screens can show the real reason.
 */
import { supabaseBrowser } from "@/lib/supabase";
import type { Task, TaskStatus } from "@/data/mockTasks";

/* eslint-disable @typescript-eslint/no-explicit-any */

type TaskRow = {
  id: string;
  customer_id: string | null;
  category_id: string;
  title: string;
  description: string | null;
  pickup_address: string | null;
  destination_address: string | null;
  details: Record<string, any> | string | null;
  status: string | null;
  tasker_id: string | null;
  pricing_mode: string | null;
  offered_price: number | string | null;
  max_budget: number | string | null;
  agreed_price: number | string | null;
  estimated_price: number | string | null;
  created_at: string | null;
  accepted_at: string | null;
  completed_at: string | null;
};

/** What get_tasker_pending_tasks_priced() returns. */
type OpenTaskRow = {
  id: string;
  category_id: string;
  title: string;
  description: string | null;
  pickup_address: string | null;
  destination_address: string | null;
  urgency: string | null;
  created_at: string | null;
  pricing_mode: string | null;
  offered_price: number | string | null;
  estimated_price: number | string | null;
};

type OfferRow = {
  id: string;
  task_id: string;
  tasker_id: string;
  amount: number | string;
  status: "pending" | "accepted" | "rejected" | "expired" | "closed";
  created_at: string;
  expires_at: string | null;
};

const toDate = (value?: string | null) => {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
};

const parseDetails = (details: TaskRow["details"]): Record<string, any> => {
  if (!details) return {};
  if (typeof details === "string") {
    try { return JSON.parse(details); } catch { return {}; }
  }
  return details;
};

const mapOffers = (offers: OfferRow[]) =>
  [...offers]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((o) => {
      const live = o.status === "pending" && (!o.expires_at || new Date(o.expires_at) > new Date());
      return {
        id: o.id,
        price: Number(o.amount),
        message: "",
        taskerId: o.tasker_id,
        createdAt: toDate(o.created_at),
        status: (o.status === "accepted" ? "accepted" : live ? "pending" : "declined") as "pending" | "accepted" | "declined",
      };
    });

type Shared = {
  id: string; title: string; categoryId: string; description: string;
  pickup?: string | null; destination?: string | null; urgency?: string | null;
  pricingMode?: string | null; price: number; dbStatus: string; taskerId?: string | null;
  createdAt?: string | null; acceptedAt?: string | null; completedAt?: string | null;
  customerId?: string | null;
};

const build = (s: Shared, offers: OfferRow[]): Task => {
  const notes = mapOffers(offers);
  const pending = notes.filter((n) => n.status === "pending");
  const latest = pending[pending.length - 1] ?? notes[notes.length - 1];

  // An open task with an offer waiting shows as "awaiting acceptance".
  const status = (s.dbStatus === "pending" && pending.length > 0 ? "awaiting-acceptance" : s.dbStatus) as TaskStatus;

  let customerDecision: Task["customerDecision"];
  if (s.dbStatus === "pending" && pending.length === 0 && latest?.status === "declined") customerDecision = "declined";
  if (s.dbStatus !== "pending" && latest?.status === "accepted") customerDecision = "accepted";

  return {
    id: s.id,
    title: s.title,
    categoryId: s.categoryId,
    description: s.description,
    location: [s.pickup, s.destination].filter(Boolean).join(" → "),
    pickupAddress: s.pickup ?? undefined,
    destinationAddress: s.destination ?? undefined,
    price: s.price,
    status,
    type: s.urgency === "instant" ? "instant" : "posted",
    customerName: "Customer",
    customerId: s.customerId ?? "",
    taskerId: s.taskerId ?? undefined,
    pricingMode: s.pricingMode === "negotiable" ? "negotiable" : "fixed",
    notes: notes.length ? notes : undefined,
    latestOffer: latest
      ? { price: latest.price, message: latest.message, taskerId: latest.taskerId, createdAt: latest.createdAt ?? new Date() }
      : undefined,
    customerDecision,
    createdAt: toDate(s.createdAt) ?? new Date(),
    acceptedAt: toDate(s.acceptedAt),
    completedAt: toDate(s.completedAt),
  };
};

const fromTaskRow = (row: TaskRow, offers: OfferRow[]): Task => {
  const details = parseDetails(row.details);
  return build(
    {
      id: row.id, title: row.title, categoryId: row.category_id,
      description: row.description ?? details.customDetails ?? "",
      pickup: row.pickup_address, destination: row.destination_address, urgency: details.urgency,
      pricingMode: row.pricing_mode,
      price: Number(row.agreed_price ?? row.offered_price ?? row.max_budget ?? row.estimated_price ?? 0),
      dbStatus: row.status ?? "pending", taskerId: row.tasker_id, createdAt: row.created_at,
      acceptedAt: row.accepted_at, completedAt: row.completed_at, customerId: row.customer_id,
    },
    offers
  );
};

const fromOpenRow = (row: OpenTaskRow, offers: OfferRow[]): Task =>
  build(
    {
      id: row.id, title: row.title, categoryId: row.category_id, description: row.description ?? "",
      pickup: row.pickup_address, destination: row.destination_address, urgency: row.urgency,
      pricingMode: row.pricing_mode,
      // Taskers never see the customer's max budget. Negotiable tasks show only the estimate, if any.
      price: Number(row.offered_price ?? row.estimated_price ?? 0),
      dbStatus: "pending", createdAt: row.created_at,
    },
    offers
  );

const groupOffers = (rows: OfferRow[]) => {
  const byTask = new Map<string, OfferRow[]>();
  for (const o of rows) byTask.set(o.task_id, [...(byTask.get(o.task_id) ?? []), o]);
  return byTask;
};

/** Customers get their own tasks and the offers on them. Taskers get open jobs and their own jobs. */
export async function fetchTasksForUser(userId: string, role: string): Promise<Task[]> {
  if (role === "tasker") {
    const [open, mine, offers] = await Promise.all([
      supabaseBrowser.rpc("get_tasker_pending_tasks_priced"),
      supabaseBrowser.from("tasks").select("*").eq("tasker_id", userId).order("created_at", { ascending: false }),
      supabaseBrowser.from("task_offers").select("*").eq("tasker_id", userId),
    ]);
    if (open.error) throw new Error(open.error.message);
    if (mine.error) throw new Error(mine.error.message);
    // Offers are extra detail: if they can't be read, still show the jobs.
    if (offers.error) console.warn("Could not load your offers:", offers.error.message);

    const byTask = groupOffers(offers.error ? [] : ((offers.data ?? []) as OfferRow[]));
    return [
      ...((open.data ?? []) as OpenTaskRow[]).map((r) => fromOpenRow(r, byTask.get(r.id) ?? [])),
      ...((mine.data ?? []) as TaskRow[]).map((r) => fromTaskRow(r, byTask.get(r.id) ?? [])),
    ];
  }

  const { data, error } = await supabaseBrowser
    .from("tasks").select("*").eq("customer_id", userId).order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as TaskRow[];

  let byTask = new Map<string, OfferRow[]>();
  if (rows.length > 0) {
    const offers = await supabaseBrowser.from("task_offers").select("*").in("task_id", rows.map((r) => r.id));
    if (offers.error) console.warn("Could not load offers:", offers.error.message);
    else byTask = groupOffers((offers.data ?? []) as OfferRow[]);
  }
  return rows.map((r) => fromTaskRow(r, byTask.get(r.id) ?? []));
}

/** Customer posts a task. The database sets the pricing rules and the status. */
export async function createTaskInSupabase(task: Task): Promise<string> {
  const negotiable = task.pricingMode === "negotiable";
  const { data, error } = await supabaseBrowser.rpc("create_task_with_pricing", {
    p_category_id: task.categoryId,
    p_title: task.title,
    p_description: task.description,
    p_pickup_address: task.pickupAddress ?? null,
    p_destination_address: task.destinationAddress ?? null,
    p_details: { urgency: task.type === "instant" ? "instant" : "standard", handling: "standard", customDetails: "" },
    p_pricing_mode: negotiable ? "negotiable" : "fixed",
    p_offered_price: negotiable ? null : Number(task.price),
    p_max_budget: negotiable ? Number(task.price) : null,
    p_estimated_price: null,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

/** Runs a database function that answers with a word such as "accepted" or "unavailable". */
async function runAction(
  fn: string,
  args: Record<string, unknown>,
  okWord: string,
  failMessage: string
) {
  console.log(`[RPC:${fn}] Request:`, args);

  const { data, error } = await supabaseBrowser.rpc(fn, args);

  console.log(`[RPC:${fn}] Response:`, {
    data,
    error: error
      ? {
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint,
        }
      : null,
  });

  if (error) {
    throw new Error(
      `${fn} failed: ${error.message} (code: ${error.code ?? "unknown"})`
    );
  }

  if (data !== okWord) {
    throw new Error(
      `${fn} returned "${data}". Expected "${okWord}".`
    );
  }
}

/** Tasker accepts a fixed-price task. */
export const claimTask = (taskId: string) =>
  runAction("accept_task", { p_task_id: taskId }, "accepted", "This task is no longer available.");

/** Tasker offers a price on a negotiable task. Replaces their earlier pending offer. */
export async function submitOffer(taskId: string, amount: number): Promise<void> {
  const { error } = await supabaseBrowser.rpc("submit_counteroffer", { p_task_id: taskId, p_amount: amount });
  if (error) throw new Error(error.message);
}

async function findPendingOfferId(taskId: string, taskerId?: string): Promise<string> {
  let q = supabaseBrowser.from("task_offers").select("id").eq("task_id", taskId).eq("status", "pending");
  if (taskerId) q = q.eq("tasker_id", taskerId);
  const { data, error } = await q.order("created_at", { ascending: false }).limit(1);
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) throw new Error("There is no pending offer to respond to.");
  return data[0].id as string;
}

/** Customer accepts a tasker's offer. */
export async function acceptOffer(taskId: string, taskerId?: string): Promise<void> {
  const offerId = await findPendingOfferId(taskId, taskerId);
  await runAction("accept_counteroffer", { p_offer_id: offerId }, "accepted", "That offer is no longer available.");
}

/** Customer rejects a tasker's offer. */
export async function declineOffer(taskId: string, taskerId?: string): Promise<void> {
  const offerId = await findPendingOfferId(taskId, taskerId);
  await runAction("reject_counteroffer", { p_offer_id: offerId }, "rejected", "That offer could not be rejected.");
}

/** Moves a task along its lifecycle with the database's own rules. */
export async function updateTaskStatusInSupabase(taskId: string, status: TaskStatus): Promise<void> {
  const args = { p_task_id: taskId };
  if (status === "on-the-way" || status === "in-progress" || status === "in_progress")
    return runAction("start_task", args, "started", "This job can't be started.");
  if (status === "completed")
    return runAction("complete_task", args, "completed", "This job can't be marked complete.");
  if (status === "cancelled")
    return runAction("cancel_task", args, "cancelled", "Only pending tasks can be cancelled.");
  throw new Error(`Status "${status}" can't be set directly.`);
}