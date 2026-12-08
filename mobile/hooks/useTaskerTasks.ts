import { useCallback, useEffect, useRef, useState } from 'react';

import { supabase } from '@/lib/supabase';

export type TaskerTask = {
  id: string;
  title: string;
  status: string;
  pickupAddress: string | null;
  destinationAddress: string | null;
  agreedPrice: number | string | null;
  acceptedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  customerName: string;
  hasReviewed: boolean;
};

type TaskerTaskRow = {
  id: string;
  title: string;
  status: string;
  pickup_address: string | null;
  destination_address: string | null;
  agreed_price: number | string | null;
  accepted_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
};

type CustomerNameRow = {
  task_id: string;
  customer_name: string | null;
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong while loading your jobs.';
}

export function useTaskerTasks(userId: string | null) {
  const [tasks, setTasks] = useState<TaskerTask[]>([]);
  const [loading, setLoading] = useState(Boolean(userId));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const load = useCallback(async (isRefresh = false) => {
    const currentRequest = ++requestId.current;
    if (!userId) {
      setTasks([]);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return;
    }

    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const { data, error: taskError } = await supabase
        .from('tasks')
        .select('id,title,status,pickup_address,destination_address,agreed_price,accepted_at,completed_at,cancelled_at')
        .eq('tasker_id', userId)
        .order('created_at', { ascending: false });

      if (taskError) throw new Error(taskError.message);
      const rows = (data ?? []) as TaskerTaskRow[];
      const taskIds = rows.map((task) => task.id);

      let customerNames = new Map<string, string>();
      if (taskIds.length > 0) {
        const { data: names, error: namesError } = await supabase.rpc(
          'get_task_customer_names',
          { p_task_ids: taskIds }
        );
        if (namesError) throw new Error(namesError.message);
        customerNames = new Map(
          ((names ?? []) as CustomerNameRow[])
            .filter((row): row is CustomerNameRow & { customer_name: string } => Boolean(row.customer_name))
            .map((row) => [row.task_id, row.customer_name])
        );
      }

      const completedTasks = rows.filter((task) => task.status === 'completed');
      const reviewStates = await Promise.all(
        completedTasks.map(async (task) => {
          const { data: hasReviewed, error: reviewError } = await supabase.rpc(
            'has_reviewed',
            { p_task_id: task.id }
          );
          if (reviewError) throw new Error(reviewError.message);
          return [task.id, hasReviewed === true] as const;
        })
      );
      const reviewedByTask = new Map(reviewStates);

      if (currentRequest !== requestId.current) return;
      setTasks(
        rows.map((task) => ({
          id: task.id,
          title: task.title,
          status: task.status,
          pickupAddress: task.pickup_address,
          destinationAddress: task.destination_address,
          agreedPrice: task.agreed_price,
          acceptedAt: task.accepted_at,
          completedAt: task.completed_at,
          cancelledAt: task.cancelled_at,
          customerName: customerNames.get(task.id) ?? 'Customer',
          hasReviewed: reviewedByTask.get(task.id) ?? false,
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

  return { tasks, loading, refreshing, error, refresh };
}
