/**
 * Booking-related type definitions for TaskZA
 */

export type TaskType = "instant" | "posted"

export type PricingMode = "fixed" | "negotiable"

export type TaskStatus =
  | "searching"
  | "awaiting-acceptance"
  | "accepted"
  | "on-the-way"
  | "in-progress"
  | "completed"
  | "cancelled"
  | "no-tasker"

/**
 * Address captured during booking or address selection.
 * Matches the Phase 1.C location model.
 */
export interface Address {
  label: string
  city: string
  suburb: string
  postalCode?: string
  streetAddress: string
  buildingOrComplex?: string
  unitNumber?: string
  accessInstructions?: string
  formattedAddress?: string
  latitude?: number
  longitude?: number
  providerPlaceId?: string
  verificationStatus?: "verified" | "unverified" | "pending"
}

/**
 * Extended location model for maps and geocoding results.
 */
export interface LocationResult {
  formattedAddress: string
  streetAddress: string
  buildingName?: string
  unitNumber?: string
  suburb: string
  city: string
  province?: string
  postalCode?: string
  latitude: number
  longitude: number
  providerPlaceId: string
  verificationStatus: "verified" | "unverified"
  accessInstructions?: string
}

/**
 * Price breakdown shown to the customer before confirmation.
 */
export interface PriceBreakdown {
  basePrice: number
  urgencyFee: number
  platformFee: number
  customerTotal: number
  description: string
}

/**
 * Urgency / priority level.
 */
export type UrgencyLevel = "standard" | "instant"

/**
 * The full booking form state, persisted across steps.
 */
export interface BookingData {
  id?: string

  categoryId: string
  categoryTitle: string
  taskTitle: string
  taskDescription: string
  taskType: TaskType
  urgency: UrgencyLevel

  pickupAddress?: Address
  destinationAddress?: Address

  preferredDate: string
  preferredTime: string

  /**
   * Pricing configuration.
   *
   * fixed:
   * - Customer specifies offeredPrice.
   * - Tasker can accept or decline.
   * - No counteroffers.
   *
   * negotiable:
   * - Customer specifies maxBudget.
   * - Tasker sees estimatedPrice, not maxBudget.
   * - Tasker can submit counteroffers within maxBudget.
   */
  pricingMode?: PricingMode
  offeredPrice?: number
  maxBudget?: number
  estimatedPrice?: number

  /**
   * Legacy field retained temporarily for compatibility.
   * Do not use this for the new pricing workflow.
   */
  budget?: number

  customDetails?: string
  handling?: string
  specialInstructions?: string
}

/**
 * Persisted booking draft (saved to localStorage while unauthenticated).
 */
export interface BookingDraft {
  data: BookingData
  step: number
  updatedAt: string
}

/**
 * A task record as returned from (or saved to) the demo mock data.
 * Keep price for compatibility until all TaskRecord usages are migrated.
 */
export interface TaskRecord {
  id: string
  title: string
  categoryId: string
  categoryTitle: string
  description: string
  location: string
  pickupAddress?: Address | null
  destinationAddress?: Address | null
  price: number
  status: TaskStatus
  type: TaskType
  urgency: UrgencyLevel
  customerName: string
  customerId: string
  taskerId?: string | null
  taskerName?: string | null
  createdAt: string
  updatedAt: string
  completedAt?: string | null
  cancelledAt?: string | null
  cancelReason?: string | null
}

/**
 * Profile document shape stored in profiles / tasker_profiles.
 */
export interface ProfileRecord {
  id: string
  name: string
  email: string
  role: "customer" | "tasker"
  approved?: boolean
  city?: string
  skills?: string[]
  rating?: number
  hourlyRate?: number
  verificationStatus?: "verified" | "unverified"
}