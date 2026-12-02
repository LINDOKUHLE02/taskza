import { supabaseBrowser } from "@/lib/supabase";

/** Create a message notification for the other participant on the task. */
export async function createMessageNotification(
  taskId: string,
  actorId: string,
  recipientId: string
): Promise<void> {
  const { error } = await supabaseBrowser.from("notifications").insert({
    task_id: taskId,
    actor_id: actorId,
    recipient_id: recipientId,
    type: "message",
  });
  if (error) throw new Error(error.message);
}

/** Mark a specific notification as read. */
export async function markNotificationRead(notificationId: string): Promise<void> {
  const { error } = await supabaseBrowser
    .from("notifications")
    .update({ read: true })
    .eq("id", notificationId);
  if (error) throw new Error(error.message);
}

/** Fetch unread count for the current user. */
export async function fetchUnreadCount(userId: string): Promise<number> {
  const { count, error } = await supabaseBrowser
    .from("notifications")
    .select("*", { count: "exact", head: true })
    .eq("recipient_id", userId)
    .eq("read", false);
  if (error) throw new Error(error.message);
  return count ?? 0;
}