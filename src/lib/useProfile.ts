"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { fetchProfile, getAvatarUrl, getUserId, type Profile } from "@/lib/profile";

/** Loads the signed-in user's profile and a viewable photo link. */
export function useProfile() {
  const { user, userRole, loading: authLoading } = useAuth();
  const userId = getUserId(user);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!userId) return;
    setError(null);
    try {
      const p = await fetchProfile(userId);
      setProfile(p);
      setAvatarUrl(await getAvatarUrl(p?.avatar_path));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your profile.");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (authLoading) return;
    if (!userId) { setLoading(false); return; }
    refresh();
  }, [authLoading, userId, refresh]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const authUser = user as any;
  const email: string = profile?.email || authUser?.email || "";
  const displayName: string = profile?.name || authUser?.name || email.split("@")[0] || "there";
  const isTasker = (profile?.account_type ?? userRole) === "tasker";

  return {
    user, userId, profile, avatarUrl, email, displayName, isTasker,
    loading: authLoading || loading, error, refresh, setProfile, setAvatarUrl,
  };
}
