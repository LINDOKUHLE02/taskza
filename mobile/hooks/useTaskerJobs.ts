import { useCallback, useEffect, useRef, useState } from 'react';

import { signCustomerPhoto } from '@/lib/customerPhotos';
import { supabase } from '@/lib/supabase';

export type TaskerJob = {
  id: string;
  categoryId: string;
  title: string;
  description: string;
  pickupAddress: string | null;
  destinationAddress: string | null;
  urgency: string | null;
  createdAt: string | null;
  pricingMode: string;
  price: number | null;
  customerName: string;
  customerAvatarUrl: string | null;
  customerAverageRating: number | null;
  customerReviewCount: number;
};

export type TaskerPendingJobRow = {
  id: string;
  category_id: string;
  title: string;
  description: string | null;
  pickup_address: string | null;
  destination_address: string | null;
  urgency: string | null;
  handling: string | null;
  preferred_date: string | null;
  preferred_time: string | null;
  created_at: string | null;
  pricing_mode: string;
  offered_price: number | string | null;
  estimated_price: number | string | null;
};

type AssignedTaskRow = {
  id: string;
  status: string | null;
};

type CustomerProfileRow = {
  task_id: string;
  customer_name: string | null;
  avatar_path: string | null;
};

type CustomerRatingRow = {
  task_id: string;
  average: number | string | null;
  review_count: number;
};

function toPrice(value: number | string | null): number | null {
  if (value === null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function toAverage(value: number | string | null | undefined): number | null {
  if (value == null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong while loading jobs.';
}

export function useTaskerJobs(userId: string | null) {
  const [availableJobs, setAvailableJobs] = useState<TaskerJob[]>([]);
  const [activeCount, setActiveCount] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [loading, setLoading] = useState(Boolean(userId));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const requestId = useRef(0);

  const load = useCallback(async (isRefresh = false) => {
    const currentRequest = ++requestId.current;
    if (!userId) {
      setAvailableJobs([]);
      setActiveCount(0);
      setCompletedCount(0);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      setAvatarError(null);
      return;
    }

    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    setAvatarError(null);

    try {
      const [pendingResult, assignedResult] = await Promise.all([
        supabase.rpc('get_tasker_pending_tasks_priced'),
        supabase.from('tasks').select('id,status').eq('tasker_id', userId),
      ]);

      if (pendingResult.error) throw new Error(pendingResult.error.message);
      if (assignedResult.error) throw new Error(assignedResult.error.message);

      const pendingRows = (pendingResult.data ?? []) as TaskerPendingJobRow[];
      const assignedRows = (assignedResult.data ?? []) as AssignedTaskRow[];
      const taskIds = pendingRows.map((task) => task.id);

      let customerProfiles = new Map<string, CustomerProfileRow>();
      let customerRatings = new Map<string, CustomerRatingRow>();
      let avatarUrls = new Map<string, string>();
      let signingError: string | null = null;
      if (taskIds.length > 0) {
        const [profilesResult, ratingsResult] = await Promise.all([
          supabase.rpc('get_task_customer_profiles', { p_task_ids: taskIds }),
          supabase.rpc('get_task_customer_ratings', { p_task_ids: taskIds }),
        ]);
        if (profilesResult.error) throw new Error(profilesResult.error.message);
        if (ratingsResult.error) throw new Error(ratingsResult.error.message);
        const profileRows = (profilesResult.data ?? []) as CustomerProfileRow[];
        const ratingRows = (ratingsResult.data ?? []) as CustomerRatingRow[];
        customerProfiles = new Map(profileRows.map((row) => [row.task_id, row]));
        customerRatings = new Map(ratingRows.map((row) => [row.task_id, row]));

        const avatarPaths = [...new Set(profileRows
          .map((row) => row.avatar_path?.trim())
          .filter((path): path is string => Boolean(path)))];
        const signedResults = await Promise.all(
          avatarPaths.map(async (path) => {
            const result = await signCustomerPhoto(path);
            return { path, ...result };
          })
        );
        avatarUrls = new Map(
          signedResults
            .filter((result): result is typeof result & { url: string } => Boolean(result.url))
            .map((result) => [result.path, result.url])
        );
        signingError = signedResults.find((result) => result.error)?.error ?? null;
      }

      if (currentRequest !== requestId.current) return;
      if (signingError) {
        console.warn('Could not load some customer profile photos:', signingError);
        setAvatarError('Some customer profile photos could not be loaded. Pull to refresh and try again.');
      }

      setAvailableJobs(
        pendingRows.map((row) => {
          const pricingMode = row.pricing_mode === 'negotiable' ? 'negotiable' : 'fixed';
          const customerProfile = customerProfiles.get(row.id);
          const customerRating = customerRatings.get(row.id);
          return {
            id: row.id,
            categoryId: row.category_id,
            title: row.title,
            description: row.description ?? '',
            pickupAddress: row.pickup_address,
            destinationAddress: row.destination_address,
            urgency: row.urgency,
            createdAt: row.created_at,
            pricingMode,
            price: toPrice(pricingMode === 'fixed' ? row.offered_price : row.estimated_price),
            customerName: customerProfile?.customer_name ?? 'Customer',
            customerAvatarUrl: customerProfile?.avatar_path
              ? avatarUrls.get(customerProfile.avatar_path.trim()) ?? null
              : null,
            customerAverageRating: toAverage(customerRating?.average),
            customerReviewCount: Number(customerRating?.review_count ?? 0),
          };
        })
      );
      setActiveCount(
        assignedRows.filter((task) =>
          task.status === 'accepted'
          || task.status === 'in_progress'
          || task.status === 'in-progress'
          || task.status === 'on-the-way'
        ).length
      );
      setCompletedCount(assignedRows.filter((task) => task.status === 'completed').length);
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
    availableJobs,
    activeCount,
    completedCount,
    loading,
    refreshing,
    error,
    avatarError,
    refresh,
  };
}
