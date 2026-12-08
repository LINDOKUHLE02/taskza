import { useEffect } from 'react';
import { useRouter } from 'expo-router';

import { useAuth } from '@/contexts/AuthContext';

export function useRequireAuth(): boolean {
  const router = useRouter();
  const { session, loading } = useAuth();

  useEffect(() => {
    if (!loading && !session) router.replace('/sign-in');
  }, [loading, router, session]);

  return !loading && !!session;
}
