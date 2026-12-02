/**
 * Tells pages who is looking at them: a tasker, a customer or a guest.
 * Uses the same `user` and `userRole` the Navbar reads from AuthContext.
 */

"use client";

import { useAuth } from "@/contexts/AuthContext";

export type Role = "tasker" | "customer" | "guest";

export function useRole(): Role {
  const { user, userRole } = useAuth();
  if (!user) return "guest";
  return userRole === "tasker" ? "tasker" : "customer";
}
