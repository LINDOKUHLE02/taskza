import type { Address } from "@/types/booking"

function cleanText(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

export function formatBookingAddress(address?: Address | null): string {
  if (!address) return ""

  const unit = [address.unitNumber, address.buildingOrComplex]
    .map(cleanText)
    .filter(Boolean)
    .join(" ")

  return [
    unit,
    address.streetAddress,
    address.suburb,
    address.city,
    address.postalCode,
    "South Africa",
  ]
    .map(cleanText)
    .filter(Boolean)
    .join(", ")
}

export function isValidSouthAfricanPostalCode(postalCode?: string | null): boolean {
  return typeof postalCode === "string" && /^\d{4}$/.test(postalCode.trim())
}
