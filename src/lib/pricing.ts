/**
 * Pricing utility for TaskZA
 * Platform fee: 15% of tasker pay
 * Urgency surcharge: configurable (25 % for development)
 * All prices are in South African Rands
 */

/**
 * Urgency surcharge percentage applied to the customer total.
 * ⚠  Development default — replace with the final TaskZA pricing
 *    policy once confirmed.  This is clearly labelled as a dev example.
 */
export const URGENCY_SURCHARGE_PERCENT = 25

/**
 * Calculate platform fee from tasker earnings (15 %)
 */
export const calculatePlatformFee = (taskerEarnings: number): number =>
  Math.round(taskerEarnings * 0.15)

/**
 * Calculate customer total from tasker earnings (tasker pay + 15 % platform fee)
 */
export const calculateCustomerTotal = (taskerEarnings: number): number =>
  taskerEarnings + calculatePlatformFee(taskerEarnings)

/**
 * Calculate the urgency surcharge for a given base amount.
 * @param baseAmount  The pre-surcharge amount (typically the customer total)
 * @param percent     Optional override; defaults to URGENCY_SURCHARGE_PERCENT
 */
export const calculateUrgencyFee = (
  baseAmount: number,
  percent: number = URGENCY_SURCHARGE_PERCENT
): number => Math.round((baseAmount * percent) / 100)

/**
 * Price breakdown shown to the customer before final confirmation.
 */
export interface PriceBreakdown {
  taskerEarnings: number
  platformFee: number
  urgencyFee: number
  customerTotal: number
  description: string
  isUrgencyApplied: boolean
}

/**
 * Compute a full price breakdown.
 *
 * @param taskerEarnings  The base amount paid to the tasker.
 * @param isUrgent        Whether the task is marked as urgent / instant.
 * @param surchargePercent Optional surcharge override (defaults to the dev value).
 * @param description     Human-readable label for the platform fee line.
 */
export const getPriceBreakdown = (
  taskerEarnings: number,
  isUrgent: boolean = false,
  surchargePercent: number = URGENCY_SURCHARGE_PERCENT,
  description: string = "Platform service fee (15 %)"
): PriceBreakdown => {
  const platformFee = calculatePlatformFee(taskerEarnings)
  const baseTotal = taskerEarnings + platformFee
  const urgencyFee = isUrgent
    ? calculateUrgencyFee(baseTotal, surchargePercent)
    : 0
  const customerTotal = baseTotal + urgencyFee

  return {
    taskerEarnings,
    platformFee,
    urgencyFee,
    customerTotal,
    description,
    isUrgencyApplied: isUrgent,
  }
}