/**
 * TaskZA profile data layer.
 * All profile reads and writes live here, so pages never talk to the database directly.
 */

import { supabaseBrowser } from "@/lib/supabase";

export type Notifications = {
  task_updates: boolean;
  job_alerts: boolean;
  marketing: boolean;
};

export type Profile = {
  user_id: string;
  account_type: "customer" | "tasker";
  name: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  suburb: string | null;
  bio: string | null;
  avatar_path: string | null;
  skills: string[];
  hourly_rate: number | null;
  is_available: boolean;
  verification_status: "unverified" | "pending" | "verified";
  notifications: Notifications;
  created_at: string | null;
};

export const TASK_CATEGORIES = [
  "Parcel Pickup", "Shopping", "Queue Standing", "Document Delivery",
  "Car Errands", "Household Help", "Pharmacy Pickup", "Pet Errands", "Custom Tasks",
];

export const SA_CITIES = [
  "Pretoria", "Johannesburg", "Midrand", "Centurion", "Sandton", "Cape Town",
  "Durban", "Port Elizabeth (Gqeberha)", "Bloemfontein", "Polokwane", "Nelspruit (Mbombela)",
  "East London", "Pietermaritzburg", "Other",
];

export const DEFAULT_NOTIFICATIONS: Notifications = {
  task_updates: true,
  job_alerts: true,
  marketing: false,
};

/** Works with Supabase-style (id) and Appwrite-style ($id) user objects. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const getUserId = (user: any): string | null => user?.$id ?? user?.id ?? null;

/**
 * The database table uses `id` for the user, `full_name` for the name and `role`
 * for the account type. The rest of the app uses user_id, name and account_type,
 * so these two helpers translate between them in one place.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function fromRow(row: any): Profile {
  return {
    user_id: row.id,
    account_type: row.role === "tasker" ? "tasker" : "customer",
    name: row.full_name ?? null,
    email: row.email ?? null,
    phone: row.phone ?? null,
    city: row.city ?? null,
    suburb: row.suburb ?? null,
    bio: row.bio ?? null,
    avatar_path: row.avatar_path ?? null,
    skills: row.skills ?? [],
    hourly_rate: row.hourly_rate ?? null,
    is_available: row.is_available ?? true,
    verification_status: row.verification_status ?? "unverified",
    notifications: { ...DEFAULT_NOTIFICATIONS, ...(row.notifications ?? {}) },
    created_at: row.created_at ?? null,
  };
}

function toRow(patch: Partial<Profile>): Record<string, unknown> {
  const { user_id, account_type, name, created_at, ...rest } = patch;
  void user_id; void created_at;
  const row: Record<string, unknown> = { ...rest };
  if (name !== undefined) row.full_name = name;
  if (account_type !== undefined) row.role = account_type;
  return row;
}

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabaseBrowser
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? fromRow(data) : null;
}

/** Updates the existing row. If the person has no row yet, creates one. */
export async function saveProfile(userId: string, patch: Partial<Profile>): Promise<void> {
  const row = { ...toRow(patch), updated_at: new Date().toISOString() };

  const { data, error } = await supabaseBrowser
    .from("profiles")
    .update(row)
    .eq("id", userId)
    .select("id");
  if (error) throw new Error(error.message);
  if (data && data.length > 0) return;

  // No row yet: create one. full_name and email are required by the table.
  const email = (patch.email as string | undefined) ?? "";
  const { error: insertError } = await supabaseBrowser.from("profiles").insert({
    full_name: email.split("@")[0] || "TaskZA user",
    role: "customer",
    ...row,
    id: userId,
    email,
  });
  if (insertError) throw new Error(insertError.message);
}

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Uploads a photo and returns the stored path. */
export async function uploadAvatar(userId: string, file: File): Promise<string> {
  if (!AVATAR_TYPES.includes(file.type)) throw new Error("Please choose a JPG, PNG or WebP image.");
  if (file.size > AVATAR_MAX_BYTES) throw new Error("That photo is larger than 2 MB. Please choose a smaller one.");
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${userId}/avatar-${Date.now()}.${ext}`;
  const { error } = await supabaseBrowser.storage.from("profile-photos").upload(path, file, { upsert: true });
  if (error) throw new Error(error.message);
  return path;
}

/** Private bucket, so we need a short-lived signed link to show the photo. */
export async function getAvatarUrl(path: string | null | undefined): Promise<string | null> {
  if (!path) return null;
  const { data, error } = await supabaseBrowser.storage.from("profile-photos").createSignedUrl(path, 60 * 60);
  if (error) return null;
  return data.signedUrl;
}

export type CompletenessItem = { key: string; label: string; done: boolean };

export function getCompleteness(p: Partial<Profile> | null, isTasker: boolean) {
  const items: CompletenessItem[] = [
    { key: "avatar", label: "Add a profile photo", done: !!p?.avatar_path },
    { key: "name", label: "Add your full name", done: !!p?.name?.trim() },
    { key: "phone", label: "Add a phone number", done: !!p?.phone?.trim() },
    { key: "city", label: "Choose your city", done: !!p?.city },
    { key: "bio", label: isTasker ? "Write a short bio for customers" : "Tell taskers a little about you", done: !!p?.bio?.trim() },
  ];
  if (isTasker) {
    items.push({ key: "skills", label: "Pick the services you offer", done: (p?.skills?.length ?? 0) > 0 });
    items.push({ key: "rate", label: "Set your hourly rate", done: !!p?.hourly_rate });
  }
  const done = items.filter((i) => i.done).length;
  return { items, done, total: items.length, percent: Math.round((done / items.length) * 100) };
}

/**
 * Changes the login password.
 * Checks the current password first, then sets the new one, using the same
 * Supabase client the rest of the app already uses.
 */
export async function changePassword(email: string, currentPassword: string, newPassword: string): Promise<void> {
  const { error: verifyError } = await supabaseBrowser.auth.signInWithPassword({ email, password: currentPassword });
  if (verifyError) throw new Error("Your current password is incorrect.");
  const { error } = await supabaseBrowser.auth.updateUser({ password: newPassword });
  if (error) throw new Error(error.message);
}

/** Marks the account for deletion. A server job should do the real delete (the browser can't). */
export async function requestAccountDeletion(userId: string): Promise<void> {
  const { error } = await supabaseBrowser
    .from("profiles")
    .update({ deletion_requested_at: new Date().toISOString(), is_available: false })
    .eq("id", userId);
  if (error) throw new Error(error.message);
}
