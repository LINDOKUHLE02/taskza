/**
 * Appwrite Client Configuration
 *
 * All configuration is read from NEXT_PUBLIC_APPWRITE_* environment variables.
 * The client is browser-only; never expose server API keys here.
 *
 * Required environment variables (set in .env.local):
 * - NEXT_PUBLIC_APPWRITE_ENDPOINT
 * - NEXT_PUBLIC_APPWRITE_PROJECT_ID
 * - NEXT_PUBLIC_APPWRITE_DATABASE_ID
 * - NEXT_PUBLIC_APPWRITE_PROFILES_TABLE_ID
 * - NEXT_PUBLIC_APPWRITE_TASKERS_TABLE_ID
 * - NEXT_PUBLIC_APPWRITE_TASKS_TABLE_ID
 */

import { Client, Account, Databases, ID, Query, Realtime } from "appwrite";

// ─── Environment variables ───────────────────────────────────────────────
export const APPWRITE_ENDPOINT =
  process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || "";

export const APPWRITE_PROJECT_ID =
  process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID || "";

export const APPWRITE_DATABASE_ID =
  process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID || "";

export const APPWRITE_PROFILES_TABLE_ID =
  process.env.NEXT_PUBLIC_APPWRITE_PROFILES_TABLE_ID || "";

export const APPWRITE_TASKERS_TABLE_ID =
  process.env.NEXT_PUBLIC_APPWRITE_TASKERS_TABLE_ID || "";

export const APPWRITE_TASKS_TABLE_ID =
  process.env.NEXT_PUBLIC_APPWRITE_TASKS_TABLE_ID || "tasks";

// ─── Singleton client ────────────────────────────────────────────────────
let clientInstance: Client | null = null;

/**
 * Returns a singleton Appwrite Client configured with the project endpoint.
 * Throws if required environment variables are missing.
 */
export function getAppwriteClient(): Client {
  if (clientInstance) return clientInstance;

  if (!APPWRITE_ENDPOINT) {
    throw new Error(
      "NEXT_PUBLIC_APPWRITE_ENDPOINT is not set. Check your .env.local."
    );
  }
  if (!APPWRITE_PROJECT_ID) {
    throw new Error(
      "NEXT_PUBLIC_APPWRITE_PROJECT_ID is not set. Check your .env.local."
    );
  }

  clientInstance = new Client()
    .setEndpoint(APPWRITE_ENDPOINT)
    .setProject(APPWRITE_PROJECT_ID);

  return clientInstance;
}

// ─── Service singletons ──────────────────────────────────────────────────
let accountInstance: Account | null = null;
let databasesInstance: Databases | null = null;

export function getAccount(): Account {
  if (accountInstance) return accountInstance;
  accountInstance = new Account(getAppwriteClient());
  return accountInstance;
}

export function getDatabases(): Databases {
  if (databasesInstance) return databasesInstance;
  databasesInstance = new Databases(getAppwriteClient());
  return databasesInstance;
}

// ─── Auth helper functions ───────────────────────────────────────────────

export interface SignupData {
  fullName: string;
  email: string;
  password: string;
  accountType: "customer" | "tasker";
}

export interface LoginResult {
  success: boolean;
  error?: string;
}

/**
 * Creates a new Appwrite user account and session.
 * For tasker account type, a profile document is created with approved=false.
 * Approval is intentionally left to trusted server-side logic — new taskers
 * must NOT be able to self-approve.
 */
export async function signupWithAppwrite(
  data: SignupData
): Promise<LoginResult> {
  try {
    const account = getAccount();

    // Create the Auth user
    const user = await account.create(
      ID.unique(),
      data.email,
      data.password,
      data.fullName
    );

    // Create a session immediately (Appwrite requires createEmailPasswordSession after create)
    await account.createEmailPasswordSession(data.email, data.password);

    // Write profile document (read-only: only non-sensitive fields)
    // The "approved" field is intentionally set to false for taskers.
    // Trusted admin logic must set approved=true later.
    if (accountTypeRequiresProfile(data.accountType)) {
      const databases = getDatabases();
      const tableId =
        data.accountType === "tasker"
          ? APPWRITE_TASKERS_TABLE_ID
          : APPWRITE_PROFILES_TABLE_ID;

      await databases.createDocument(
        APPWRITE_DATABASE_ID,
        tableId,
        user.$id,
        {
          user_id: user.$id,
          name: data.fullName,
          email: data.email,
          account_type: data.accountType,
          approved: false, // NEVER self-approved
          created_at: new Date().toISOString(),
        }
      );
    }

    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: translateAuthError(err) };
  }
}

/**
 * Creates an email/password session via Appwrite.
 */
export async function loginWithAppwrite(
  email: string,
  password: string
): Promise<LoginResult> {
  try {
    const account = getAccount();
    await account.createEmailPasswordSession(email, password);
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: translateAuthError(err) };
  }
}

/**
 * Destroy the current session (logout).
 */
export async function logoutFromAppwrite(): Promise<void> {
  const account = getAccount();
  await account.deleteSession("current");
}

function accountTypeRequiresProfile(type: "customer" | "tasker"): boolean {
  // Both account types need a profile document
  return type === "customer" || type === "tasker";
}

// ─── Task management ─────────────────────────────────────────────────

export interface CreateTaskData {
  title: string;
  categoryId: string;
  categoryTitle: string;
  description: string;
  location: string;
  customerName: string;
  customerId: string;
  type: "instant" | "posted";
  urgency: "standard" | "instant";
  price: number;
  pickupAddress?: string;
  destinationAddress?: string;
  preferredDate?: string;
  preferredTime?: string;
  customDetails?: string;
}

/**
 * Create a new task document in the Appwrite tasks table.
 * Returns the created document or throws on failure.
 */
export async function createTaskRecord(data: CreateTaskData) {
  const databases = getDatabases();
  const now = new Date().toISOString();

  const document: Record<string, unknown> = {
    title: data.title,
    category_id: data.categoryId,
    category_title: data.categoryTitle,
    description: data.description,
    location: data.location,
    customer_name: data.customerName,
    customer_id: data.customerId,
    type: data.type,
    urgency: data.urgency,
    price: data.price,
    status: "searching",
    created_at: now,
    updated_at: now,
  };

  if (data.pickupAddress) document.pickup_address = data.pickupAddress;
  if (data.destinationAddress)
    document.destination_address = data.destinationAddress;
  if (data.preferredDate) document.preferred_date = data.preferredDate;
  if (data.preferredTime) document.preferred_time = data.preferredTime;
  if (data.customDetails) document.custom_details = data.customDetails;

  return databases.createDocument(
    APPWRITE_DATABASE_ID,
    APPWRITE_TASKS_TABLE_ID,
    ID.unique(),
    document
  );
}

/**
 * Fetch a single task by ID.
 */
export async function getTaskById(taskId: string) {
  const databases = getDatabases();
  return databases.getDocument(
    APPWRITE_DATABASE_ID,
    APPWRITE_TASKS_TABLE_ID,
    taskId
  );
}

/**
 * Subscribe to real-time updates for a specific task.
 * Returns an unsubscribe function.
 */
export async function subscribeToTaskUpdates(
  taskId: string,
  callback: (payload: { event: string; payload: unknown }) => void
): Promise<() => void> {
  const realtime = new Realtime(getAppwriteClient());
  const channel = `databases.${APPWRITE_DATABASE_ID}.collections.${APPWRITE_TASKS_TABLE_ID}.documents.${taskId}`;

  const subscription = await realtime.subscribe(channel, (event) => {
    callback({
      event: event.events?.[0] ?? "",
      payload: event.payload,
    });
  });

  return () => subscription.unsubscribe();
}

/**
 * Translate Appwrite auth errors into user-friendly messages.
 */
function translateAuthError(err: unknown): string {
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    if (
      msg.includes("project") &&
      (msg.includes("not found") || msg.includes("invalid"))
    ) {
      return "Appwrite project could not be found. Verify NEXT_PUBLIC_APPWRITE_PROJECT_ID in your .env.local matches the project ID in the Appwrite Console.";
    }
    if (err.message.includes("X-Appwrite-Project")) {
      return "Project header is missing or invalid. Check that NEXT_PUBLIC_APPWRITE_PROJECT_ID is set in .env.local.";
    }
    if (msg.includes("email") && msg.includes("already")) {
      return "An account with this email address already exists. Try logging in instead.";
    }
    if (msg.includes("password") && msg.includes("short")) {
      return "Password must be at least 8 characters long.";
    }
    if (msg.includes("invalid") || msg.includes("credential")) {
      return "Invalid email or password. Please check your credentials and try again.";
    }
    return err.message;
  }
  return "An unexpected error occurred. Please try again.";
}

/**
 * Subscribe to all task updates for a given customer.
 */
export async function subscribeToCustomerTasks(
  customerId: string,
  callback: (payload: { event: string; payload: unknown }) => void
): Promise<() => void> {
  const realtime = new Realtime(getAppwriteClient());
  const channel = `databases.${APPWRITE_DATABASE_ID}.collections.${APPWRITE_TASKS_TABLE_ID}.documents`;

  const subscription = await realtime.subscribe(channel, (event) => {
    const payload = event.payload as Record<string, unknown>;
    if (payload.customer_id === customerId) {
      callback({ event: event.events?.[0] ?? "", payload: event.payload });
    }
  });

  return () => subscription.unsubscribe();
}

// ─── Profile management ───────────────────────────────────────────────

export interface ProfileRecord {
  user_id: string;
  name: string;
  email: string;
  account_type: "customer" | "tasker";
  approved?: boolean;
  city?: string;
  skills?: string[];
  rating?: number;
  hourlyRate?: number;
  verificationStatus?: "verified" | "unverified";
}

/**
 * Fetch a user's profile document from either the profiles or
 * tasker_profiles table. Returns the profile and a boolean indicating
 * whether the user is an approved tasker.
 */
export async function getUserProfile(userId: string): Promise<{
  profile: ProfileRecord | null;
  isTasker: boolean;
  isApproved: boolean;
  error?: string;
}> {
  const databases = getDatabases();

  // Try the profiles table first
  try {
    const doc = await databases.getDocument(
      APPWRITE_DATABASE_ID,
      APPWRITE_PROFILES_TABLE_ID,
      userId
    );
    const profile = doc as unknown as ProfileRecord;
    return {
      profile,
      isTasker: profile.account_type === "tasker",
      isApproved: profile.approved === true,
    };
  } catch {
    // Not in profiles table — try tasker_profiles
  }

  // Try the tasker_profiles table
  try {
    const doc = await databases.getDocument(
      APPWRITE_DATABASE_ID,
      APPWRITE_TASKERS_TABLE_ID,
      userId
    );
    const profile = doc as unknown as ProfileRecord;
    return {
      profile,
      isTasker: profile.account_type === "tasker",
      isApproved: profile.approved === true,
    };
  } catch (err: unknown) {
    return {
      profile: null,
      isTasker: false,
      isApproved: false,
      error: translateAuthError(err),
    };
  }
}

/**
 * Query for tasks currently in "searching" status.
 */
export async function getAvailableTasks() {
  const databases = getDatabases();
  return databases.listDocuments(
    APPWRITE_DATABASE_ID,
    APPWRITE_TASKS_TABLE_ID,
    [
      Query.equal("status", "searching"),
      Query.orderDesc("created_at"),
      Query.limit(100),
    ]
  );
}

/**
 * Attempt to accept a task as a tasker.
 * Checks that the task is still "searching" before claiming.
 * NOTE: This is not truly atomic on the client SDK — a production
 * implementation requires an Appwrite Function for true atomicity.
 */
export async function attemptClaimTask(
  taskId: string,
  taskerId: string,
  taskerName: string
) {
  const databases = getDatabases();
  const task = await databases.getDocument(
    APPWRITE_DATABASE_ID,
    APPWRITE_TASKS_TABLE_ID,
    taskId
  );

  const status = (task as Record<string, unknown>).status as string;
  if (status !== "searching") {
    throw new Error("This task has already been claimed by another tasker.");
  }

  return databases.updateDocument(
    APPWRITE_DATABASE_ID,
    APPWRITE_TASKS_TABLE_ID,
    taskId,
    {
      tasker_id: taskerId,
      tasker_name: taskerName,
      status: "accepted",
      accepted_at: new Date().toISOString(),
    }
  );
}