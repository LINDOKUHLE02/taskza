/**
 * Sign-in state for the TaskZA mobile app. It follows the same rules as the website:
 *  - the role (customer or tasker) comes ONLY from the database: public.profiles.role
 *  - a tasker is approved only when public.tasker_profiles.approved is true
 *  - sign-up sends the same details the website sends (full_name and role)
 */

import type { Session, User } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { supabase } from '@/lib/supabase';

export type UserRole = 'customer' | 'tasker' | null;
export type AccountType = 'customer' | 'tasker';

export type AccountProfile = {
  fullName: string;
  email: string;
  avatarPath: string | null;
};

export type AuthResult = { success: boolean; error?: string; needsEmailConfirmation?: boolean };

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  profile: AccountProfile | null;
  role: UserRole;
  isTasker: boolean;
  isApproved: boolean;
  approvalStatus: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthResult>;
  signup: (input: { fullName: string; email: string; password: string; accountType: AccountType }) => Promise<AuthResult>;
  logout: () => Promise<void>;
  refetch: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}

const friendlyError = (message: string) => {
  if (/invalid login credentials/i.test(message)) return 'Your email or password is incorrect.';
  if (/email not confirmed/i.test(message)) return 'Please confirm your email address first, then sign in.';
  if (/already registered/i.test(message)) return 'An account with this email already exists. Please sign in.';
  if (/network|fetch/i.test(message)) return 'We could not reach TaskZA. Check your connection and try again.';
  return message;
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [role, setRole] = useState<UserRole>(null);
  const [isApproved, setIsApproved] = useState(false);
  const [approvalStatus, setApprovalStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const requestId = useRef(0);
  const currentUserId = useRef<string | null>(null);

  const clear = useCallback(() => {
    requestId.current += 1;
    currentUserId.current = null;
    setSession(null);
    setUser(null);
    setProfile(null);
    setRole(null);
    setIsApproved(false);
    setApprovalStatus(null);
    setLoading(false);
  }, []);

  const hydrate = useCallback(
    async (next: Session | null) => {
      if (!next?.user) {
        clear();
        return;
      }

      const myRequest = ++requestId.current;
      const sameUser = currentUserId.current === next.user.id;

      setSession(next);
      setUser(next.user);

      // A different account must never inherit the previous account's role.
      if (!sameUser) {
        currentUserId.current = next.user.id;
        setProfile(null);
        setRole(null);
        setIsApproved(false);
        setApprovalStatus(null);
        setLoading(true);
      }

      try {
        const { data: row, error } = await supabase
          .from('profiles')
          .select('id, full_name, email, role, avatar_path')
          .eq('id', next.user.id)
          .maybeSingle();
        if (myRequest !== requestId.current) return;

        if (error || !row) {
          console.warn('Could not load the profile:', error?.message ?? 'no profile row');
          return;
        }

        const resolved: UserRole = row.role === 'customer' || row.role === 'tasker' ? row.role : null;
        if (!resolved) return;

        setProfile({ fullName: row.full_name ?? '', email: row.email ?? next.user.email ?? '', avatarPath: row.avatar_path ?? null });
        setRole(resolved);

        if (resolved === 'tasker') {
          const { data: tasker, error: taskerError } = await supabase
            .from('tasker_profiles')
            .select('approved,approval_status')
            .eq('user_id', next.user.id)
            .maybeSingle();
          if (myRequest !== requestId.current) return;
          setIsApproved(resolved === 'tasker' && !taskerError && tasker?.approved === true);
          setApprovalStatus(!taskerError ? tasker?.approval_status ?? null : null);
        } else {
          setIsApproved(false);
          setApprovalStatus(null);
        }
      } catch (error) {
        console.warn('Profile lookup failed:', error);
      } finally {
        if (myRequest === requestId.current) setLoading(false);
      }
    },
    [clear]
  );

  // Restores the saved session on launch and follows later sign-in / sign-out events.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'TOKEN_REFRESHED') {
        setSession(next);
        return;
      }
      // Run outside the callback so Supabase's auth lock isn't held during database queries.
      setTimeout(() => {
        void hydrate(next);
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [hydrate]);

  const login = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) return { success: false, error: friendlyError(error.message) };
      return { success: true };
    } catch (error) {
      return { success: false, error: friendlyError(error instanceof Error ? error.message : 'Sign in failed') };
    }
  }, []);

  const signup = useCallback(
    async (input: { fullName: string; email: string; password: string; accountType: AccountType }): Promise<AuthResult> => {
      try {
        const { data, error } = await supabase.auth.signUp({
          email: input.email.trim(),
          password: input.password,
          // The same details the website sends. The database creates the profile from them.
          options: { data: { full_name: input.fullName.trim(), role: input.accountType } },
        });
        if (error) return { success: false, error: friendlyError(error.message) };

        // An existing email can come back without an error but with no identities.
        if (data.user && data.user.identities && data.user.identities.length === 0) {
          return { success: false, error: 'An account with this email already exists. Please sign in.' };
        }
        return { success: true, needsEmailConfirmation: !data.session };
      } catch (error) {
        return { success: false, error: friendlyError(error instanceof Error ? error.message : 'Sign up failed') };
      }
    },
    []
  );

  const logout = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    clear();
  }, [clear]);

  const refetch = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    await hydrate(data.session);
  }, [hydrate]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user,
      profile,
      role,
      isTasker: role === 'tasker',
      isApproved,
      approvalStatus,
      loading,
      login,
      signup,
      logout,
      refetch,
    }),
    [session, user, profile, role, isApproved, approvalStatus, loading, login, signup, logout, refetch]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
