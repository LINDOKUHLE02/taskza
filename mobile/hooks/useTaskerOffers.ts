import { useCallback, useEffect, useRef, useState } from 'react';

import { supabase } from '@/lib/supabase';

export type TaskerOffer = {
  id: string;
  taskId: string;
  amount: number;
  createdAt: string;
  expiresAt: string;
  message: string | null;
};

type TaskerOfferRow = {
  id: string;
  task_id: string;
  amount: number | string;
  created_at: string;
  expires_at: string;
  message: string | null;
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong while loading offers.';
}

export function useTaskerOffers(userId: string | null) {
  const [offers, setOffers] = useState<TaskerOffer[]>([]);
  const [loading, setLoading] = useState(Boolean(userId));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const load = useCallback(async (isRefresh = false) => {
    const currentRequest = ++requestId.current;
    if (!userId) {
      setOffers([]);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return;
    }

    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const { data, error: queryError } = await supabase
        .from('task_offers')
        .select('id,task_id,amount,created_at,expires_at,message')
        .eq('tasker_id', userId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (queryError) throw new Error(queryError.message);
      if (currentRequest !== requestId.current) return;

      setOffers(
        ((data ?? []) as TaskerOfferRow[]).map((offer) => ({
          id: offer.id,
          taskId: offer.task_id,
          amount: Number(offer.amount),
          createdAt: offer.created_at,
          expiresAt: offer.expires_at,
          message: offer.message,
        }))
      );
    } catch (loadError) {
      if (currentRequest === requestId.current) setError(getErrorMessage(loadError));
    } finally {
      if (currentRequest === requestId.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [userId]);

  const refresh = useCallback(() => load(true), [load]);

  useEffect(() => {
    void load();
    return () => {
      requestId.current += 1;
    };
  }, [load]);

  return {
    offers,
    count: offers.length,
    loading,
    refreshing,
    error,
    refresh,
  };
}
