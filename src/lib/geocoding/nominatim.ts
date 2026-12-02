/**
 * Geocoding service using OpenStreetMap Nominatim (free tier).
 * Supports South African address autocomplete, geocoding, and reverse geocoding.
 * No API key required for development, but production use should follow
 * Nominatim usage policy: https://operations.osmfoundation.org/policies/nominatim/
 */

import { Address } from "@/types/booking"

const NOMINATIM_BASE = "https://nominatim.openstreetmap.org"

const REQUEST_DELAY_MS = 1000 // 1 request per second per Nominatim policy

let lastRequestTime = 0

const throttle = async () => {
  const now = Date.now()
  const elapsed = now - lastRequestTime
  if (elapsed < REQUEST_DELAY_MS) {
    await new Promise((resolve) => setTimeout(resolve, REQUEST_DELAY_MS - elapsed))
  }
  lastRequestTime = Date.now()
}

export interface GeocodeResult {
  placeId: string
  formattedAddress: string
  streetAddress: string
  suburb: string
  city: string
  province?: string
  postalCode?: string
  latitude: number
  longitude: number
  country: string
  verificationStatus: "verified" | "unverified"
}

export interface GeocodeSearchResult {
  results: GeocodeResult[]
  error: string | null
}

/**
 * Search for addresses matching a query string.
 * Returns up to 10 results relevant to South Africa.
 * Throws on HTTP/network errors so callers can distinguish
 * "no results" from "service unavailable."
 */
export async function searchAddresses(
  query: string,
  options?: { countryCodes?: string[]; limit?: number }
): Promise<GeocodeSearchResult> {
  if (!query || query.trim().length < 2) {
    return { results: [], error: null }
  }

  await throttle()

  const params = new URLSearchParams({
    q: query.trim(),
    format: "json",
    limit: String(options?.limit ?? 10),
    countrycodes: (options?.countryCodes ?? ["za"]).join(","),
    "accept-language": "en",
    "addressdetails": "1",
  })

  try {
    const response = await fetch(`${NOMINATIM_BASE}/search?${params}`, {
      headers: {
        "Accept-Language": "en",
        "User-Agent": "TaskZA/1.0 (https://taskza.co.za)",
      },
    })

    if (response.status === 403) {
      return { results: [], error: "rate_limited" }
    }

    if (response.status === 429) {
      return { results: [], error: "rate_limited" }
    }

    if (!response.ok) {
      return { results: [], error: "service_error" }
    }

    const data = await response.json()

    if (!Array.isArray(data) || data.length === 0) {
      return { results: [], error: null }
    }

    return {
      results: data.map((item: any) => ({
        placeId: item.place_id,
        formattedAddress: item.display_name,
        streetAddress: item.address?.house_number
          ? `${item.address.house_number} ${item.address.road || ""}`.trim()
          : item.address?.road || "",
        suburb: item.address?.suburb || item.address?.neighbourhood || "",
        city: item.address?.city || item.address?.town || "",
        province: item.address?.state,
        postalCode: item.address?.postcode,
        latitude: parseFloat(item.lat),
        longitude: parseFloat(item.lon),
        country: item.address?.country || "South Africa",
        verificationStatus: "verified" as const,
      })),
      error: null,
    }
  } catch (err) {
    if (err instanceof TypeError && err.message.includes("fetch")) {
      return { results: [], error: "network_error" }
    }
    console.error("Geocoding search failed:", err)
    return { results: [], error: "service_error" }
  }
}

/**
 * Reverse geocode latitude/longitude to an address.
 */
export async function reverseGeocode(
  lat: number,
  lon: number
): Promise<GeocodeResult | null> {
  await throttle()

  const params = new URLSearchParams({
    lat: lat.toString(),
    lon: lon.toString(),
    format: "json",
    "accept-language": "en",
    "addressdetails": "1",
  })

  try {
    const response = await fetch(`${NOMINATIM_BASE}/reverse?${params}`, {
      headers: {
        "Accept-Language": "en",
        "User-Agent": "TaskZA/1.0 (https://taskza.co.za)",
      },
    })

    if (!response.ok) {
      throw new Error(`Reverse geocoding error: ${response.status}`)
    }

    const data = await response.json()
    if (!data || !data.display_name) {
      return null
    }

    return {
      placeId: data.place_id,
      formattedAddress: data.display_name,
      streetAddress: data.address?.house_number
        ? `${data.address.house_number} ${data.address.road || ""}`.trim()
        : data.address?.road || "",
      suburb: data.address?.suburb || data.address?.neighbourhood || "",
      city: data.address?.city || data.address?.town || "",
      province: data.address?.state,
      postalCode: data.address?.postcode,
      latitude: parseFloat(data.lat),
      longitude: parseFloat(data.lon),
      country: data.address?.country || "South Africa",
      verificationStatus: "verified",
    }
  } catch (err) {
    console.error("Reverse geocoding failed:", err)
    return null
  }
}

/**
 * Convert a GeocodeResult to an Address for booking.
 */
export function geocodeResultToAddress(
  result: GeocodeResult,
  label: string
): Address {
  return {
    label,
    city: result.city,
    suburb: result.suburb,
    streetAddress: result.streetAddress,
    buildingOrComplex: undefined,
    unitNumber: undefined,
    accessInstructions: undefined,
    formattedAddress: result.formattedAddress,
    latitude: result.latitude,
    longitude: result.longitude,
    providerPlaceId: result.placeId,
    verificationStatus: result.verificationStatus,
  }
}