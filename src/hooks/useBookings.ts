/**
 * Booking hook - simplified version
 */
"use client"

import { useState, useCallback } from "react"
import { Task, TaskStatus, TaskType, mockTasks } from "../data/mockTasks"
import { mockTaskers } from "../data/mockTaskers"
import { mockCustomers } from "../data/mockCustomers"

export const useBookings = () => {
  const [bookingStep, setBookingStep] = useState(1)
  const [formData, setFormData] = useState({
    title: "",
    categoryId: "",
    description: "",
    pickupAddress: "",
    destinationAddress: "",
    location: "",
    budget: undefined,
    preferredTime: "",
    urgency: "normal",
  })
  const [availableTaskers, setAvailableTaskers] = useState<
    typeof mockTaskers
  >([])
  const [selectedTasker, setSelectedTasker] = useState<string | null>(null)

  const nextStep = useCallback(() => {
    setBookingStep((prev) => Math.min(prev + 1, 10))
  }, [])

  const prevStep = useCallback(() => {
    setBookingStep((prev) => Math.max(prev - 1, 1))
  }, [])

  const goToStep = useCallback((step: number) => {
    setBookingStep(step)
  }, [])

  const updateFormData = useCallback(
    (field: keyof typeof formData, value: string | number | undefined) => {
      setFormData((prev) => ({ ...prev, [field]: value }))
    },
    []
  )

  const resetForm = useCallback(() => {
    setFormData({
      title: "",
      categoryId: "",
      description: "",
      pickupAddress: "",
      destinationAddress: "",
      location: "",
      budget: undefined,
      preferredTime: "",
      urgency: "normal",
    })
    setBookingStep(1)
  }, [])

  const handleBookInstant = useCallback(() => {
    const newTask = {
      id: `task-${Date.now()}`,
      title: formData.title || "New task",
      categoryId: formData.categoryId,
      description: formData.description,
      location: formData.location,
      pickupAddress: formData.pickupAddress || "",
      destinationAddress: formData.destinationAddress || "",
      price: typeof formData.budget === "number" ? formData.budget : 50,
      status: "searching",
      type: "instant",
      customerName: mockCustomers[0]?.name || "Customer",
      customerId: mockCustomers[0]?.id || "cust-001",
      taskerId: undefined,
      taskerName: undefined,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      offeredAt: undefined,
      acceptedAt: undefined,
      completedAt: undefined,
    }

    // Simulate finding a tasker after 2 seconds
    setTimeout(() => {
      const available = mockTaskers.filter(
        (t) => t.availability === "online"
      )
      if (available.length > 0) {
        const tasker = available[0]
        ;(newTask as any).taskerId = tasker.id
        ;(newTask as any).taskerName = tasker.name
        ;(newTask as any).status = "accepted"
      } else {
        ;(newTask as any).status = "no-tasker"
      }
      setBookingStep(10) // Completed with tasker
    }, 2000)

    setBookingStep(7) // Finding tasker
    return newTask
  }, [formData])

  const postTask = useCallback(() => {
    const newTask = {
      id: `task-${Date.now()}`,
      title: formData.title,
      categoryId: formData.categoryId,
      description: formData.description,
      location: formData.location,
      pickupAddress: formData.pickupAddress || undefined,
      destinationAddress: formData.destinationAddress || undefined,
      price: typeof formData.budget === "number" ? formData.budget : undefined,
      status: "posted",
      type: "posted",
      customerName: mockCustomers[0]?.name || "Customer",
      customerId: mockCustomers[0]?.id || "cust-001",
      taskerId: undefined,
      taskerName: undefined,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      offeredAt: undefined,
      acceptedAt: undefined,
      completedAt: undefined,
    }

    setBookingStep(1)
    return newTask
  }, [formData])

  const submitOffer = useCallback(
    (taskId: string, proposedPrice: number, message: string) => {
      const task = mockTasks.find((t) => t.id === taskId)
      if (!task) return null

      if (task.status === "accepted" || task.status === "in-progress") {
        return { error: "Task already has an accepted tasker" }
      }

      if (!task.notes) task.notes = []
      ;(task.notes as any[]).push({
        id: `offer-${Date.now()}`,
        price: proposedPrice,
        message,
        taskerId: mockTaskers[0]?.id,
        taskerName: mockTaskers[0]?.name,
      })

      return task
    },
    []
  )

  const acceptOffer = useCallback(
    (taskId: string, taskerId: string) => {
      const task = mockTasks.find((t) => t.id === taskId)
      if (!task) return null

      const tasker = mockTaskers.find((t) => t.id === taskerId)
      if (!tasker) return null

      task.status = "accepted"
      task.taskerId = taskerId
      task.taskerName = tasker.name

      return task
    },
    []
  )

  return {
    bookingStep,
    formData,
    setFormData,
    availableTaskers,
    selectedTasker,
    nextStep,
    prevStep,
    goToStep,
    updateFormData,
    resetForm,
    handleBookInstant,
    postTask,
    submitOffer,
    acceptOffer,
  }
}