"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase";
import { createMessageNotification } from "@/lib/notifications";
import type { TaskMessage, TaskMessageInsert } from "@/lib/supabase";

/** Database enforces a 4,000 character limit on task_messages.message. */
const MAX_MESSAGE_LENGTH = 4000;

const NAVY = "text-[#14243B]";
const card = "rounded-3xl border border-gray-100 bg-white p-6 shadow-sm sm:p-8";

interface TaskChatProps {
  taskId: string;
  customerId: string;
  taskerId: string | undefined;
  customerName: string | undefined;
  taskerName: string | undefined;
  status: string;
  userId: string | null;
  isTasker: boolean;
  isCustomer: boolean;
}

type ChatMessage = TaskMessage & {
  senderName: string;
  own: boolean;
};

const formatTime = (d: Date) => {
  try {
    return d.toLocaleString("en-ZA", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
};

const sortMessages = (a: ChatMessage, b: ChatMessage) =>
  a.created_at.localeCompare(b.created_at);

export default function TaskChat({
  taskId,
  customerId,
  taskerId,
  customerName,
  taskerName,
  status,
  userId,
  isTasker,
  isCustomer,
}: TaskChatProps) {
  const canParticipate = isCustomer || isTasker;
  const isPending = status === "pending";
  const isActive =
    status === "accepted" ||
    status === "in_progress" ||
    status === "in-progress" ||
    status === "on-the-way";
  const isReadOnly = status === "completed" || status === "cancelled";
  const canSend = canParticipate && isActive && !!userId;

  const otherName = isCustomer
    ? taskerName || "Tasker"
    : customerName || "Customer";
  const myRole = isCustomer ? "customer" : "tasker";
  const theirRole = isCustomer ? "tasker" : "customer";

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [inputValue, setInputValue] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const senderNameFor = useCallback(
    (senderId: string) => {
      if (senderId === customerId) return customerName || "Customer";
      if (taskerId && senderId === taskerId) return taskerName || "Tasker";
      return "Participant";
    },
    [customerId, taskerId, customerName, taskerName]
  );

  const toMessage = useCallback(
    (record: TaskMessage): ChatMessage => ({
      ...record,
      senderName: senderNameFor(record.sender_id),
      own: record.sender_id === userId,
    }),
    [userId, senderNameFor]
  );
  const loadMessages = useCallback(async () => {
    if (!canParticipate) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: dbError } = await supabaseBrowser
        .from("task_messages")
        .select("id, task_id, sender_id, message, created_at")
        .eq("task_id", taskId)
        .order("created_at", { ascending: true });
      if (dbError) throw dbError;
      setMessages((data ?? []).map(toMessage));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "We couldn't load the messages."
      );
    } finally {
      setLoading(false);
    }
  }, [canParticipate, taskId, toMessage]);

  useEffect(() => {
    void loadMessages();

    if (!canParticipate) return;

    const channel = supabaseBrowser.channel(`task-chat:${taskId}`);

    channel
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "task_messages",
          filter: `task_id=eq.${taskId}`,
        },
        (payload: any) => {
          const incoming = payload.new as TaskMessage;
          setMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev;
            return [...prev, toMessage(incoming)].sort(sortMessages);
          });
        },
      )
      .subscribe((status: string) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setError(
            "Realtime connection lost. New messages may not appear until you reconnect."
          );
        }
      });

    return () => {
      supabaseBrowser.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId, userId, canParticipate, loadMessages, toMessage]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages]);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setError(null);
      const text = inputValue.trim();
      if (!text) return;
      if (text.length > MAX_MESSAGE_LENGTH) {
        setError(
          `Message is too long. Maximum ${MAX_MESSAGE_LENGTH} characters.`
        );
        return;
      }
      if (!userId) {
        setError("You must be signed in to send messages.");
        return;
      }

      setSending(true);
      try {
        const insert: TaskMessageInsert = {
          task_id: taskId,
          sender_id: userId, // Never trust a sender id supplied by the UI.
          message: text,
        };
        const { error: dbError } = await supabaseBrowser
          .from("task_messages")
          .insert(insert);
        if (dbError) throw dbError;
        setInputValue("");
        await loadMessages();
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to send message. Please try again."
        );
      } finally {
        setSending(false);
      }
    },
    [inputValue, userId, taskId, loadMessages]
  );

  const statusLabel = (() => {
    switch (status) {
      case "accepted": return "Accepted";
      case "in_progress":
      case "in-progress":
      case "on-the-way": return "In progress";
      case "completed": return "Completed";
      case "cancelled": return "Cancelled";
      default: return "Pending";
    }
  })();

  const statusChipColor =
    isActive ? "bg-emerald-100 text-emerald-700 border-emerald-200" : "bg-gray-100 text-gray-600 border-gray-200";

  return (
    <section className={card}>
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
          <div>
            <h2 className={`text-lg font-bold ${NAVY}`}>Task chat</h2>
            <p className="text-xs text-gray-500">
              {isPending
                ? "Chat is unavailable until this task is accepted."
                : isReadOnly
                ? "This conversation has ended. You can still read the history below."
                : `You are chatting with the ${theirRole} (${otherName}).`}
            </p>
          </div>
          <span
            className={`text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${statusChipColor}`}
          >
            {statusLabel}
          </span>
        </div>

        <p className="text-xs text-gray-500">
          You are the {myRole} on this task &middot; Chatting with {otherName}
        </p>

        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div
          className="flex-1 min-h-[200px] max-h-[64vh] overflow-y-auto border border-gray-200 rounded-2xl bg-gray-50 p-3 pr-2 space-y-2"
        >
          {loading && (
            <p className="text-sm text-gray-500 text-center py-4">
              Loading messages…
            </p>
          )}
          {!loading &&
            messages.length === 0 &&
            !error && (
              <p className="text-sm text-gray-500 text-center py-4">
                No messages yet. Start the conversation.
              </p>
            )}
          {messages.map((m) => {
            const own = m.own;
            const name = own ? "You" : m.senderName;
            return (
              <div
                key={m.id}
                className={`mb-2 flex ${own ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm ${
                    own
                      ? "bg-emerald-600 text-white"
                      : "bg-white border border-gray-200 text-[#14243B]"
                  }`}
                >
                  {!own && (
                    <p className="text-xs font-bold mb-1 opacity-70 uppercase tracking-wider">
                      {name}
                    </p>
                  )}
                  <p className="whitespace-pre-line break-words">
                    {m.message}
                  </p>
                  <p
                    className={`text-[10px] mt-1.5 ${
                      own ? "text-emerald-200" : "text-gray-500"
                    }`}
                  >
                    {formatTime(new Date(m.created_at))}
                  </p>
                </div>
              </div>
            );
          })}
          <div ref={scrollRef} />
        </div>

        {canSend ? (
          <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
            <textarea
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              maxLength={MAX_MESSAGE_LENGTH}
              rows={1}
              disabled={sending}
              placeholder="Type a message…"
              className="flex-1 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm text-[#14243B] outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={sending || !inputValue.trim()}
              className="rounded-full bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {sending ? "Sending…" : "Send"}
            </button>
          </form>
        ) : isPending ? (
          <p className="text-sm text-gray-500">
            Send a message once this task is accepted.
          </p>
        ) : (
          <p className="text-sm text-gray-500">
            Messaging is closed for this {statusLabel.toLowerCase()} task.
          </p>
        )}
      </div>
    </section>
  );
}
