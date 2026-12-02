/**
 * Utility functions for TaskZA
 */

/**
 * Format a number as South African Rand
 */
export const formatRand = (amount: number): string =>
  new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" }).format(amount)

/**
 * Calculate platform fee (15% of tasker pay)
 */
export const calculatePlatformFee = (taskerEarnings: number): number =>
  Math.round(taskerEarnings * 0.15)

/**
 * Calculate customer total (tasker earnings + platform fee)
 */
export const calculateCustomerTotal = (taskerEarnings: number): number =>
  taskerEarnings + calculatePlatformFee(taskerEarnings)

/**
 * Get status label and color class
 */
export const getStatusLabel = (status: string): { label: string; class: string } => {
  const map: Record<string, { label: string; class: string }> = {
    searching: { label: "Searching", class: "bg-yellow-100 text-yellow-800" },
    "awaiting-acceptance": {
      label: "Awaiting Acceptance",
      class: "bg-orange-100 text-orange-800",
    },
    accepted: { label: "Accepted", class: "bg-green-100 text-green-800" },
    declined: { label: "Declined", class: "bg-red-100 text-red-800" },
    renegotiating: {
      label: "Renegotiating",
      class: "bg-amber-100 text-amber-800",
    },
    "on-the-way": {
      label: "On the Way",
      class: "bg-blue-100 text-blue-800",
    },
    "in-progress": { label: "In Progress", class: "bg-purple-100 text-purple-800" },
    completed: { label: "Completed", class: "bg-emerald-100 text-emerald-800" },
    cancelled: { label: "Cancelled", class: "bg-red-100 text-red-800" },
    "no-tasker": { label: "No Tasker Available", class: "bg-gray-100 text-gray-800" },
  }
  return map[status] || { label: status, class: "bg-gray-100 text-gray-800" }
}

/**
 * Check if status is terminal (completed or cancelled)
 */
export const isStatusTerminal = (status: string) =>
  ["completed", "cancelled"].includes(status)

/**
 * Check if status is searching/awaiting
 */
export const isStatusActive = (status: string) =>
  ["searching", "awaiting-acceptance", "on-the-way", "in-progress"].includes(status)