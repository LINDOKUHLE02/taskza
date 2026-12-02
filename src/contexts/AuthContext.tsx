'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
  useCallback,
  useRef,
} from 'react';
import { supabaseBrowser } from '@/lib/supabase';

export type UserRole = 'customer' | 'tasker' | null;

export interface AuthState {
  user: any | null;
  session: any | null;
  loading: boolean;
  userRole: UserRole;
  isTasker: boolean;
  isApproved: boolean;
}

export interface AuthContextValue extends AuthState {
  login: (
    email: string,
    password: string
  ) => Promise<{ success: boolean; error?: string }>;
  signup: (data: {
    fullName: string;
    email: string;
    password: string;
    accountType: 'customer' | 'tasker';
  }) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  refetch: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }

  return context;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<any | null>(null);
  const [session, setSession] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState<UserRole>(null);
  const [isTasker, setIsTasker] = useState(false);
  const [isApproved, setIsApproved] = useState(false);

  // Ensures older profile requests cannot overwrite newer auth state.
  const profileRequestId = useRef(0);

  const clearAuthState = useCallback(() => {
    profileRequestId.current += 1;

    setUser(null);
    setSession(null);
    setUserRole(null);
    setIsTasker(false);
    setIsApproved(false);
    setLoading(false);
  }, []);

  /**
   * Loads the user's role exclusively from public.profiles.
   *
   * Auth metadata is deliberately NOT used as a fallback.
   * If the database lookup fails or the profile is missing,
   * the user receives no application role.
   */
  
const loadUserProfile = useCallback(async (authUser: any) => {
  const requestId = ++profileRequestId.current;

  if (!authUser?.id) {
    setUserRole(null);
    setIsTasker(false);
    setIsApproved(false);
    return;
  }

  // Clear previous account permissions while loading.
  setUserRole(null);
  setIsTasker(false);
  setIsApproved(false);

  try {
    // Load profile using the actual public.profiles schema.
    const { data: profile, error: profileError } =
      await supabaseBrowser
        .from('profiles')
        .select('id, full_name, email, role, avatar_path')
        .eq('id', authUser.id)
        .maybeSingle();

    // Ignore outdated requests.
    if (requestId !== profileRequestId.current) return;

    if (profileError) {
      console.error('Profile role lookup error:', profileError);
      return;
    }

    if (!profile) {
      console.error(
        'No profile found for authenticated user:',
        authUser.id
      );
      return;
    }

    // Only trust the database role.
    const rawRole = profile.role;

    const resolvedRole: UserRole =
      rawRole === 'customer' || rawRole === 'tasker'
        ? rawRole
        : null;

    if (!resolvedRole) {
      console.warn(
        'Invalid profile role:',
        rawRole,
        'for user:',
        authUser.id
      );
      return;
    }

    setUserRole(resolvedRole);
    setIsTasker(resolvedRole === 'tasker');

    // Customers do not require tasker approval.
    if (resolvedRole === 'customer') {
      setIsApproved(false);
      return;
    }

    // Only taskers need an approval lookup.
    const { data: taskerProfile, error: taskerError } =
      await supabaseBrowser
        .from('tasker_profiles')
        .select('approved')
        .eq('user_id', authUser.id)
        .maybeSingle();

    if (requestId !== profileRequestId.current) return;

    if (taskerError) {
      console.error(
        'Tasker approval lookup error:',
        taskerError
      );
      setIsApproved(false);
      return;
    }

    setIsApproved(taskerProfile?.approved === true);

  } catch (error) {
    if (requestId !== profileRequestId.current) return;

    console.error('Profile lookup failed:', error);

    setUserRole(null);
    setIsTasker(false);
    setIsApproved(false);
  }
}, []);


  /**
   * Applies a Supabase session and loads its database profile.
   */
  const applySession = useCallback(
    async (nextSession: any | null) => {
      if (!nextSession?.user) {
        clearAuthState();
        return;
      }

      setLoading(true);

      setSession(nextSession);
      setUser(nextSession.user);

      try {
        await loadUserProfile(nextSession.user);
      } finally {
        setLoading(false);
      }
    },
    [clearAuthState, loadUserProfile]
  );

  /**
   * Restore the existing Supabase session.
   */
  useEffect(() => {
    let mounted = true;

    const initializeSession = async () => {
      try {
        const { data, error } =
          await supabaseBrowser.auth.getSession();

        if (error) throw error;

        if (mounted) {
          await applySession(data.session);
        }
      } catch (error) {
        console.error('Session initialization error:', error);

        if (mounted) {
          clearAuthState();
        }
      }
    };

    void initializeSession();

    return () => {
      mounted = false;
    };
  }, [applySession, clearAuthState]);

  /**
   * Keep application state synchronised with Supabase auth events.
   *
   * Database requests are scheduled outside the auth callback
   * to avoid holding Supabase's auth lock during profile queries.
   */
  useEffect(() => {
    let mounted = true;

    const {
      data: { subscription },
    } = supabaseBrowser.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!mounted) return;

        if (!nextSession?.user) {
          clearAuthState();
          return;
        }

        setSession(nextSession);
        setUser(nextSession.user);

        // Do not temporarily retain the previous account's role.
        setUserRole(null);
        setIsTasker(false);
        setIsApproved(false);
        setLoading(true);

        setTimeout(() => {
          if (mounted) {
            void applySession(nextSession);
          }
        }, 0);
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [applySession, clearAuthState]);

  /**
   * Login with email and password.
   */
  const login = async (email: string, password: string) => {
    try {
      const { data, error } =
        await supabaseBrowser.auth.signInWithPassword({
          email,
          password,
        });

      if (error) {
        return { success: false, error: error.message };
      }

      await applySession(data.session);

      return { success: true };
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Login failed';

      return { success: false, error: message };
    }
  };

  /**
   * Register a new customer or tasker.
   */
  const signup = async (data: {
    fullName: string;
    email: string;
    password: string;
    accountType: 'customer' | 'tasker';
  }) => {
    try {
      const { data: signUpData, error } =
        await supabaseBrowser.auth.signUp({
          email: data.email,
          password: data.password,
          options: {
            data: {
              full_name: data.fullName,
              role: data.accountType,
            },
          },
        });

      if (error) {
        return { success: false, error: error.message };
      }

      const { data: sessionData, error: sessionError } =
        await supabaseBrowser.auth.getSession();

      if (sessionError) {
        console.error('Signup session lookup error:', sessionError);
      }

      if (sessionData.session) {
        await applySession(sessionData.session);
      } else if (signUpData.user) {
        // Email confirmation may be required before a session exists.
        setUser(signUpData.user);
        setSession(null);
        setUserRole(null);
        setIsTasker(false);
        setIsApproved(false);
        setLoading(false);
      }

      return { success: true };
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Signup failed';

      return { success: false, error: message };
    }
  };

  /**
   * Sign out and clear all application permissions.
   */
  const logout = async () => {
    const { error } = await supabaseBrowser.auth.signOut();

    if (error) {
      throw error;
    }

    clearAuthState();
  };

  /**
   * Reload the current session and database role.
   */
  const refetch = async () => {
    setLoading(true);

    try {
      const { data, error } =
        await supabaseBrowser.auth.getSession();

      if (error) throw error;

      await applySession(data.session);
    } catch (error) {
      console.error('Auth refetch error:', error);
      clearAuthState();
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        userRole,
        isTasker,
        isApproved,
        login,
        signup,
        logout,
        refetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}