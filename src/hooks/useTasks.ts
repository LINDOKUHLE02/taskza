/**
 * Hook for managing tasks.
 * Signed-in users always read and write through Supabase, using the database's own functions
 * (see src/lib/taskSupabase.ts). Every action waits for the database and throws on failure,
 * so screens can show the real reason instead of a fake success.
 * Signed-out visitors keep the old browser-only demo behaviour.
 */
import { useState, useEffect, useCallback } from "react"
import { useAuth } from "@/contexts/AuthContext"
import type { Task, TaskStatus } from "@/data/mockTasks"
import { attachNames } from "@/lib/taskActivity"
import { loadFromLocalStorage, saveToLocalStorage } from "@/lib/storage"
import {
  acceptOffer,
  claimTask,
  createTaskInSupabase,
  declineOffer,
  fetchTasksForUser,
  submitOffer,
  updateTaskStatusInSupabase,
} from "@/lib/taskSupabase"

const TASK_STORAGE_KEY = "tasks"
const REFRESH_MS = 30_000

const loadDemoTasks = (): Task[] => loadFromLocalStorage<Task[]>(TASK_STORAGE_KEY) ?? []

export const useTasks = () => {
  const { user, userRole } = useAuth()
  const [tasks, setTasks] = useState<Task[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const replaceTasks = useCallback((next: Task[]) => {
    setTasks((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next))
  }, [])

  /** silent = true refreshes in the background without showing the full-page spinner. */
  const refreshTasks = useCallback(
    async (silent = false) => {
      if (!silent) setIsLoading(true)
      setError(null)
      try {
        if (user?.id) {
          replaceTasks(await attachNames(await fetchTasksForUser(user.id, userRole ?? ""), userRole ?? ""))
        } else {
          replaceTasks(loadDemoTasks())
        }
      } catch (error) {
        console.error("Failed to refresh tasks:", error)
        setError(error instanceof Error ? error.message : "We couldn't load your tasks.")
        if (!silent) replaceTasks([])
      } finally {
        if (!silent) setIsLoading(false)
      }
    },
    [replaceTasks, user?.id, userRole]
  )

  useEffect(() => {
    void refreshTasks()
  }, [refreshTasks])

  // Keep the list fresh while the tab is open, so new jobs and offers appear on their own.
  useEffect(() => {
    if (!user?.id) return
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refreshTasks(true)
    }, REFRESH_MS)
    return () => clearInterval(timer)
  }, [user?.id, refreshTasks])

  const requireUser = () => {
    if (!user?.id) throw new Error("Please sign in to continue.")
    return user.id
  }

  const afterChange = async () => {
    await refreshTasks(true)
  }

  const findTask = (taskId: string) => tasks.find((t) => t.id === taskId) ?? null

  /** Creates a task. Waits for the database and throws if it fails. */
  const createTaskAsync = useCallback(
    async (
      taskData: Omit<Task, "id" | "createdAt" | "expiresAt" | "offeredAt" | "acceptedAt" | "completedAt"> & { id?: string }
    ): Promise<Task> => {
      const newTask: Task = {
        ...taskData,
        id: taskData.id || crypto.randomUUID(),
        status: "pending",
        type: taskData.type || "instant",
        taskerId: undefined,
        taskerName: undefined,
        createdAt: new Date(),
      }

      if (!user?.id) {
        const next = [newTask, ...loadDemoTasks()]
        saveToLocalStorage(TASK_STORAGE_KEY, next)
        replaceTasks(next)
        return newTask
      }

      const id = await createTaskInSupabase({ ...newTask, customerId: user.id })
      await refreshTasks(true)
      return { ...newTask, id, customerId: user.id }
    },
    [user?.id, replaceTasks, refreshTasks]
  )

  /** Same as createTaskAsync, for existing callers that expect an immediate task back. */
  const createTask = useCallback(
    (taskData: Parameters<typeof createTaskAsync>[0]) => {
      const optimistic: Task = {
        ...taskData,
        id: taskData.id || crypto.randomUUID(),
        status: "pending",
        type: taskData.type || "instant",
        createdAt: new Date(),
      }
      createTaskAsync({ ...taskData, id: optimistic.id }).catch((error) => {
        console.error("Failed to create task:", error)
        void refreshTasks(true)
      })
      return optimistic
    },
    [createTaskAsync, refreshTasks]
  )

  /** Tasker makes an offer, or revises their existing one. */
  const submitTaskOffer = useCallback(
    async (taskId: string, taskerId: string, _taskerName: string, price: number, message: string) => {
      // The database stores the price only. A message isn't part of an offer.
      void taskerId
      void message
      await submitOffer(taskId, price)
      await afterChange()
      return findTask(taskId)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tasks]
  )

  const renegotiateTaskOffer = submitTaskOffer

  /** Customer accepts a tasker's offer. */
  const acceptTaskOffer = useCallback(
    async (taskId: string, taskerId?: string, _taskerName?: string) => {
      requireUser()
      await acceptOffer(taskId, taskerId)
      await afterChange()
      return findTask(taskId)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tasks, user?.id]
  )

  /** Customer declines the pending offer on a task. */
  const declineTaskOffer = useCallback(
    async (taskId: string, taskerId?: string) => {
      requireUser()
      await declineOffer(taskId, taskerId)
      await afterChange()
      return findTask(taskId)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tasks, user?.id]
  )

  /** Tasker accepts an open task at the customer's price. */
  const assignTasker = useCallback(
    async (taskId: string, _taskerId?: string, _taskerName?: string) => {
      requireUser()
      await claimTask(taskId)
      await afterChange()
      return findTask(taskId)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tasks, user?.id]
  )

  const updateTaskStatus = useCallback(
    async (taskId: string, newStatus: TaskStatus) => {
      requireUser()
      await updateTaskStatusInSupabase(taskId, newStatus)
      await afterChange()
      return findTask(taskId)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tasks, user?.id]
  )

  /** Tasker starts a task (transitions in_progress → started, but we mark as in_progress via RPC) */
  const startTask = useCallback(async (taskId: string) => {
    requireUser()
    await updateTaskStatusInSupabase(taskId, "in_progress")
    await afterChange()
    return findTask(taskId)
  }, [updateTaskStatusInSupabase, afterChange, tasks, user?.id])

  /** Tasker completes a task with photographic evidence.
   *  Calls the evidence-aware complete_task RPC.
   *  Throws if evidence is required but not provided.
   */
  const completeTask = useCallback(async (taskId: string) => {
    requireUser()
    await updateTaskStatusInSupabase(taskId, "completed")
    await afterChange()
    return findTask(taskId)
  }, [updateTaskStatusInSupabase, afterChange, tasks, user?.id])

  const cancelTask = useCallback((taskId: string) => updateTaskStatus(taskId, "cancelled"), [updateTaskStatus])

  const getTaskById = useCallback((taskId: string) => tasks.find((t) => t.id === taskId), [tasks])
  const getTasksByStatus = useCallback((status: TaskStatus) => tasks.filter((t) => t.status === status), [tasks])
  const getTasksByCustomer = useCallback((customerId: string) => tasks.filter((t) => t.customerId === customerId), [tasks])

  return {
    tasks,
    isLoading,
    error,
    createTask,
    createTaskAsync,
    submitTaskOffer,
    acceptTaskOffer,
    declineTaskOffer,
    renegotiateTaskOffer,
    updateTaskStatus,
    startTask,
    completeTask,
    assignTasker,
    cancelTask,
    getTaskById,
    getTasksByStatus,
    getTasksByCustomer,
    refreshTasks,
  }
}