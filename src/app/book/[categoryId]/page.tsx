"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { useAuth } from "@/contexts/AuthContext"
import { useLocationContext } from "@/contexts/BookingContext"
import { findCategory } from "@/data/categories"
import type { Address, BookingData, UrgencyLevel } from "@/types/booking"
import { Icon } from "@/components/ui/Icon"
import { SimpleMap } from "@/components/ui/SimpleMap"
import { formatBookingAddress, isValidSouthAfricanPostalCode } from "@/lib/booking-address"
import {
  searchAddresses,
  type GeocodeResult,
  type GeocodeSearchResult,
} from "@/lib/geocoding/nominatim"

const PARCEL_TYPES = [
  { id: "document-envelope", label: "Document / envelope", description: "Letters, documents and small flat items" },
  { id: "small-parcel", label: "Small parcel", description: "Shoebox-sized or smaller" },
  { id: "medium-parcel", label: "Medium parcel", description: "Around carry-on bag size" },
  { id: "large-parcel", label: "Large parcel", description: "Large boxes or bulky items" },
  { id: "other", label: "Something else", description: "Describe the item below" },
] as const

const HANDLING_OPTIONS = [
  { id: "standard", label: "Standard", description: "Normal handling" },
  { id: "fragile", label: "Fragile", description: "Handle with extra care" },
  { id: "keep-upright", label: "Keep upright", description: "Must remain vertical" },
  { id: "other", label: "Special handling", description: "Explain any special requirements" },
] as const

const DELIVERY_SPEEDS = [
  { id: "standard", label: "Standard", description: "Same or next day", urgency: "standard" as UrgencyLevel },
  { id: "urgent", label: "Instant", description: "As soon as possible", urgency: "instant" as UrgencyLevel },
] as const

const TIME_SLOTS = Array.from({ length: 10 }, (_, index) => `${String(index + 8).padStart(2, "0")}:00`)

const isParcelCategory = (id: string) =>
  ["parcel-pickup", "document-delivery"].includes(id)

function getSouthAfricanToday(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Johannesburg",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date())
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? ""
  return `${value("year")}-${value("month")}-${value("day")}`
}

function formatDate(value: string): string {
  if (!value) return "Not selected"
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-ZA", {
        weekday: "short",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
}

function SectionHeading({
  icon,
  title,
  description,
}: {
  icon: string
  title: string
  description?: string
}) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
        <Icon icon={icon} className="h-5 w-5" />
      </span>
      <div>
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
    </div>
  )
}

function ChoiceCard({
  title,
  description,
  selected,
  onClick,
}: {
  title: string
  description: string
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex w-full items-start justify-between gap-3 rounded-xl border p-4 text-left transition ${
        selected
          ? "border-emerald-500 bg-emerald-50 ring-1 ring-emerald-500"
          : "border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50"
      }`}
    >
      <span>
        <span className="block font-semibold text-slate-900">{title}</span>
        <span className="mt-1 block text-sm leading-5 text-slate-500">{description}</span>
      </span>
      <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
        selected ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-300"
      }`}>
        {selected && <Icon icon="Check" className="h-3.5 w-3.5" />}
      </span>
    </button>
  )
}

interface AddressInputProps {
  label: string
  idPrefix: string
  value?: Address
  onChange: (address: Address) => void
  error?: string
}

function AddressInput({ label, idPrefix, value, onChange, error }: AddressInputProps) {
  const [query, setQuery] = useState(value?.formattedAddress ?? "")
  const [results, setResults] = useState<GeocodeResult[]>([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState("")
  const [showMap, setShowMap] = useState(false)
  const [fields, setFields] = useState({
    streetAddress: value?.streetAddress ?? "",
    suburb: value?.suburb ?? "",
    city: value?.city ?? "",
    postalCode: value?.postalCode ?? "",
    buildingOrComplex: value?.buildingOrComplex ?? "",
    unitNumber: value?.unitNumber ?? "",
    accessInstructions: value?.accessInstructions ?? "",
  })
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null)
  const requestId = useRef(0)

  useEffect(() => {
    setFields({
      streetAddress: value?.streetAddress ?? "",
      suburb: value?.suburb ?? "",
      city: value?.city ?? "",
      postalCode: value?.postalCode ?? "",
      buildingOrComplex: value?.buildingOrComplex ?? "",
      unitNumber: value?.unitNumber ?? "",
      accessInstructions: value?.accessInstructions ?? "",
    })
    if (value?.verificationStatus === "verified") setQuery(value.formattedAddress ?? "")
  }, [
    value?.streetAddress,
    value?.suburb,
    value?.city,
    value?.postalCode,
    value?.buildingOrComplex,
    value?.unitNumber,
    value?.accessInstructions,
    value?.formattedAddress,
    value?.verificationStatus,
  ])

  const runSearch = useCallback(async (text: string) => {
    const trimmed = text.trim()
    if (trimmed.length < 3) {
      setResults([])
      setSearchError("")
      return
    }

    const currentRequest = ++requestId.current
    setSearching(true)
    setSearchError("")
    try {
      const response: GeocodeSearchResult = await searchAddresses(trimmed, {
        countryCodes: ["za"],
        limit: 8,
      })
      if (currentRequest !== requestId.current) return
      setResults(response.results)
      if (response.error === "rate_limited") {
        setSearchError("Address search is temporarily rate-limited. Please try again shortly.")
      } else if (response.error === "network_error" || response.error === "service_error") {
        setSearchError("Address search is unavailable. Enter the required fields below.")
      } else if (!response.results.length) {
        setSearchError("No matching addresses found. Try a more specific search or complete the required fields below.")
      }
    } catch {
      if (currentRequest === requestId.current) {
        setResults([])
        setSearchError("Address search is unavailable. Enter the required fields below.")
      }
    } finally {
      if (currentRequest === requestId.current) setSearching(false)
    }
  }, [])

  useEffect(() => {
    if (debounce.current) clearTimeout(debounce.current)
    if (query.trim().length < 3) {
      setResults([])
      setSearchError("")
      return
    }
    debounce.current = setTimeout(() => void runSearch(query), 450)
    return () => {
      if (debounce.current) clearTimeout(debounce.current)
    }
  }, [query, runSearch])

  const chooseResult = (result: GeocodeResult) => {
    if (!result.streetAddress?.trim()) {
      setSearchError("Choose a street-level result, or enter the full address manually.")
      return
    }
    const nextFields = {
      ...fields,
      streetAddress: result.streetAddress,
      suburb: result.suburb ?? "",
      city: result.city ?? "",
      postalCode: (result.postalCode ?? "").replace(/\D/g, "").slice(0, 4),
    }
    setFields(nextFields)
    setQuery(result.formattedAddress)
    setResults([])
    setSearchError("")
    onChange({
      label,
      ...nextFields,
      formattedAddress: formatBookingAddress({ label, ...nextFields }),
      latitude: result.latitude,
      longitude: result.longitude,
      providerPlaceId: result.placeId,
      verificationStatus: "verified",
    })
  }

  const updateManualField = (key: keyof typeof fields, nextValue: string) => {
    const next = { ...fields, [key]: nextValue }
    setFields(next)
    setQuery("")
    setResults([])
    setSearchError("")
    onChange({
      label,
      ...next,
      formattedAddress: formatBookingAddress({ label, ...next }),
      verificationStatus: "unverified",
    })
  }

  const verified = value?.verificationStatus === "verified"
  const hasCoordinates =
    typeof value?.latitude === "number" &&
    typeof value?.longitude === "number" &&
    Number.isFinite(value.latitude) &&
    Number.isFinite(value.longitude)

  return (
    <div className="space-y-3">
      <label className="block text-sm font-semibold text-slate-800">{label}</label>
      <div className="relative">
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
              <Icon icon="Search" className="h-4 w-4" />
            </span>
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
              }}
              onFocus={() => setSearchError("")}
              placeholder="Optional: search to fill the address fields"
              className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
            />
          </div>
          <button
            type="button"
            onClick={() => void runSearch(query)}
            disabled={searching || query.trim().length < 3}
            className="rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {searching ? "Searching" : "Search"}
          </button>
        </div>

        {results.length > 0 && (
          <div className="absolute z-30 mt-2 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
            {results.map((result) => (
              <button
                key={result.placeId}
                type="button"
                onClick={() => chooseResult(result)}
                className="w-full rounded-lg px-3 py-3 text-left transition hover:bg-emerald-50"
              >
                <span className="block text-sm font-medium text-slate-800">{result.formattedAddress}</span>
                <span className="mt-1 block text-xs text-slate-500">
                  {[result.streetAddress, result.suburb, result.city].filter(Boolean).join(", ")}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {searching && <p className="text-xs text-slate-500">Searching South African addresses…</p>}
      {searchError && <p className="text-sm text-amber-700">{searchError}</p>}
      {error && <p className="text-sm text-rose-600">{error}</p>}

      <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor={`${idPrefix}-street`} className="mb-1 block text-xs font-semibold text-slate-600">Street address *</label>
          <input id={`${idPrefix}-street`} value={fields.streetAddress} onChange={(e) => updateManualField("streetAddress", e.target.value)} placeholder="Street number and name" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500" />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-suburb`} className="mb-1 block text-xs font-semibold text-slate-600">Suburb *</label>
          <input id={`${idPrefix}-suburb`} value={fields.suburb} onChange={(e) => updateManualField("suburb", e.target.value)} placeholder="Suburb" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500" />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-city`} className="mb-1 block text-xs font-semibold text-slate-600">City *</label>
          <input id={`${idPrefix}-city`} value={fields.city} onChange={(e) => updateManualField("city", e.target.value)} placeholder="City" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500" />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-postal-code`} className="mb-1 block text-xs font-semibold text-slate-600">Postal code *</label>
          <input id={`${idPrefix}-postal-code`} value={fields.postalCode} maxLength={4} inputMode="numeric" onChange={(e) => updateManualField("postalCode", e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="4 digits" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500" />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-building`} className="mb-1 block text-xs font-semibold text-slate-600">Building / complex</label>
          <input id={`${idPrefix}-building`} value={fields.buildingOrComplex} onChange={(e) => updateManualField("buildingOrComplex", e.target.value)} placeholder="Optional" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500" />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-unit`} className="mb-1 block text-xs font-semibold text-slate-600">Unit number</label>
          <input id={`${idPrefix}-unit`} value={fields.unitNumber} onChange={(e) => updateManualField("unitNumber", e.target.value)} placeholder="Optional" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor={`${idPrefix}-instructions`} className="mb-1 block text-xs font-semibold text-slate-600">Delivery instructions</label>
          <input id={`${idPrefix}-instructions`} value={fields.accessInstructions} onChange={(e) => updateManualField("accessInstructions", e.target.value)} placeholder="Optional instructions for this address" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500" />
        </div>
        <p className="sm:col-span-2 text-xs text-slate-500">All four required address fields must be complete. Postal codes are four digits.</p>
      </div>

      {value?.streetAddress && (
        <div className={`rounded-xl border p-3 ${verified ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}>
          <div className="flex items-center gap-2">
            <Icon icon={verified ? "CheckCircle" : "AlertTriangle"} className={`h-4 w-4 ${verified ? "text-emerald-700" : "text-amber-700"}`} />
            <span className={`text-sm font-semibold ${verified ? "text-emerald-800" : "text-amber-800"}`}>
              {verified ? "Address selected from map search" : "Manually entered address"}
            </span>
          </div>
          <p className={`mt-1 text-sm ${verified ? "text-emerald-800" : "text-amber-800"}`}>
            {formatBookingAddress(value)}
          </p>
          {hasCoordinates && (
            <button type="button" onClick={() => setShowMap((current) => !current)} className="mt-2 text-xs font-semibold text-emerald-800 underline">
              {showMap ? "Hide map" : "View selected location on map"}
            </button>
          )}
          {showMap && hasCoordinates && (
            <div className="mt-3 overflow-hidden rounded-lg">
              <SimpleMap latitude={value.latitude!} longitude={value.longitude!} zoom={16} className="h-56 w-full" />
            </div>
          )}
        </div>
      )}
      <p className="text-xs text-slate-400">
        Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline">OpenStreetMap</a> contributors.
      </p>
    </div>
  )
}

export default function BookingPage() {
  const router = useRouter()
  const params = useParams<{ categoryId: string }>()
  const categoryId = params?.categoryId ?? ""
  const category = findCategory(categoryId)
  const { user, userRole } = useAuth()
  const { data, updateData, step, setStep, reset } = useLocationContext()

  const parcelCategory = isParcelCategory(categoryId)
  const displayName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    "Customer"

  const [parcelType, setParcelType] = useState(data.customDetails ?? "")
  const [handling, setHandling] = useState<"standard" | "fragile" | "keep-upright" | "other">(
    (data.handling as "standard" | "fragile" | "keep-upright" | "other") || "standard"
  )
  const [deliverySpeed, setDeliverySpeed] = useState<"standard" | "urgent">(
    data.urgency === "instant" ? "urgent" : "standard"
  )
  const [specialInstructions, setSpecialInstructions] = useState(data.specialInstructions ?? "")
  const [collection, setCollection] = useState<Address | undefined>(data.pickupAddress)
  const [destination, setDestination] = useState<Address | undefined>(data.destinationAddress)
  const [preferredDate, setPreferredDate] = useState(data.preferredDate ?? "")
  const [preferredTime, setPreferredTime] = useState(data.preferredTime ?? "")
  const [notes, setNotes] = useState(data.taskDescription ?? "")
  const [pricingMode, setPricingMode] = useState<"fixed" | "negotiable">(data.pricingMode ?? "fixed")
  const [offeredPrice, setOfferedPrice] = useState(data.offeredPrice?.toString() ?? "")
  const [maxBudget, setMaxBudget] = useState(data.maxBudget?.toString() ?? "")
  const [estimatedPrice, setEstimatedPrice] = useState(data.estimatedPrice?.toString() ?? "")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const minDate = getSouthAfricanToday()

  useEffect(() => {
    setStep(0)
  }, [categoryId, setStep])

  useEffect(() => {
    if (category) updateData({ categoryId: category.id, categoryTitle: category.title })
  }, [category, updateData])

  const buildDraft = useCallback((): Partial<BookingData> => {
    const parcelLabel = PARCEL_TYPES.find((item) => item.id === parcelType)?.label ?? parcelType
    const handlingLabel = HANDLING_OPTIONS.find((item) => item.id === handling)?.label ?? handling
    const taskTitle = parcelCategory
      ? `${category?.title ?? "Parcel delivery"} - ${parcelLabel || "Parcel"}`
      : `${category?.title ?? "Task"} booking`

    const descriptionParts = [
      parcelCategory ? `Item: ${parcelLabel}` : "",
      parcelCategory ? `Handling: ${handlingLabel}` : "",
      specialInstructions.trim() ? `Special instructions: ${specialInstructions.trim()}` : "",
      notes.trim(),
    ].filter(Boolean)

    return {
      categoryId,
      categoryTitle: category?.title ?? "Task",
      taskTitle,
      taskDescription: descriptionParts.join("\n"),
      taskType: data.taskType ?? "posted",
      urgency: deliverySpeed === "urgent" ? "instant" : "standard",
      pickupAddress: collection,
      destinationAddress: destination,
      preferredDate,
      preferredTime,
      customDetails: parcelCategory ? parcelType : notes,
      handling,
      specialInstructions,
      pricingMode,
      offeredPrice: pricingMode === "fixed" ? Number(offeredPrice) : undefined,
      maxBudget: pricingMode === "negotiable" ? Number(maxBudget) : undefined,
      estimatedPrice: pricingMode === "negotiable" && estimatedPrice.trim() ? Number(estimatedPrice) : undefined,
    }
  }, [
    parcelType, handling, parcelCategory, category, specialInstructions, notes,
    categoryId, data.taskType, deliverySpeed, collection, destination,
    preferredDate, preferredTime, pricingMode, offeredPrice, maxBudget, estimatedPrice,
  ])

  const validate = useCallback(() => {
    const next: Record<string, string> = {}

    if (parcelCategory) {
      if (!parcelType) next.parcelType = "Please select an item type."
      if (parcelType === "other" && !specialInstructions.trim()) {
        next.specialInstructions = "Please describe the item."
      }
      if (handling === "other" && !specialInstructions.trim()) {
        next.specialInstructions = "Please explain the special handling required."
      }
    }

    if (
      !collection?.streetAddress.trim()
      || !collection.suburb.trim()
      || !collection.city.trim()
      || !isValidSouthAfricanPostalCode(collection.postalCode)
    ) {
      next.collection = "Enter a street address, suburb, city and valid four-digit postal code."
    }
    if (
      !destination?.streetAddress.trim()
      || !destination.suburb.trim()
      || !destination.city.trim()
      || !isValidSouthAfricanPostalCode(destination.postalCode)
    ) {
      next.destination = "Enter a street address, suburb, city and valid four-digit postal code."
    }
    if (!preferredDate) {
      next.preferredDate = "Please select a date."
    } else if (preferredDate < minDate) {
      next.preferredDate = "Choose today or a future date."
    }
    if (!preferredTime) next.preferredTime = "Please select a time."

    if (pricingMode === "fixed") {
      const amount = Number(offeredPrice)
      if (!offeredPrice.trim() || !Number.isFinite(amount) || amount <= 0) {
        next.offeredPrice = "Enter an amount greater than R0."
      }
    } else {
  const budget = Number(maxBudget)
  const preferredPrice = Number(estimatedPrice)

  if (!maxBudget.trim() || !Number.isFinite(budget) || budget <= 0) {
    next.maxBudget = "Enter a maximum budget greater than R0."
  }

  if (!estimatedPrice.trim() || !Number.isFinite(preferredPrice) || preferredPrice <= 0) {
    next.estimatedPrice = "Enter a preferred starting price greater than R0."
  }
}

    setErrors(next)
    return Object.keys(next).length === 0
  }, [
    parcelCategory, parcelType, specialInstructions, handling, collection,
    destination, preferredDate, preferredTime, minDate, pricingMode,
    offeredPrice, maxBudget, estimatedPrice,
  ])

  const handleContinue = () => {
    if (!validate()) return
    updateData(buildDraft())
    setStep(1)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const handleLoginRedirect = () => {
    if (!validate()) return
    updateData(buildDraft())
    router.push(`/login?redirect=${encodeURIComponent(`/book/${categoryId}`)}`)
  }

  const submitBooking = async () => {
    if (!validate() || isSubmitting) return
    if (!user) {
      handleLoginRedirect()
      return
    }

    setIsSubmitting(true)
    setErrors({})
    const booking = { ...data, ...buildDraft() } as BookingData
    updateData(buildDraft())

    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          categoryId: booking.categoryId,
          categoryTitle: booking.categoryTitle,
          taskTitle: booking.taskTitle,
          taskDescription: booking.taskDescription,
          taskType: booking.taskType,
          urgency: booking.urgency,
          pickupAddress: booking.pickupAddress,
          destinationAddress: booking.destinationAddress,
          preferredDate: booking.preferredDate,
          preferredTime: booking.preferredTime,
          customDetails: booking.customDetails,
          handling: booking.handling,
          specialInstructions: booking.specialInstructions,
          pricingMode: booking.pricingMode,
          offeredPrice: booking.pricingMode === "fixed" ? booking.offeredPrice : null,
          maxBudget: booking.pricingMode === "negotiable" ? booking.maxBudget : null,
          estimatedPrice: booking.pricingMode === "negotiable" ? booking.estimatedPrice ?? null : null,
        }),
      })

      const result = await response.json().catch(() => ({}))
      if (!response.ok || !result.success) {
        setErrors({ submit: result.error || "We couldn't submit your booking. Please try again." })
        return
      }

      const taskId = result.taskId
      try {
        const current = JSON.parse(localStorage.getItem("taskza_demo_tasks") || "[]") as Array<{ id: string }>
        const demoTask = {
          id: taskId,
          title: booking.taskTitle,
          categoryId: booking.categoryId,
          categoryTitle: booking.categoryTitle,
          description: booking.taskDescription,
          location: [
            booking.pickupAddress?.suburb || booking.pickupAddress?.city,
            booking.destinationAddress?.suburb || booking.destinationAddress?.city,
          ].filter(Boolean).join(" → "),
          pickupAddress: booking.pickupAddress,
          destinationAddress: booking.destinationAddress,
          price:
  booking.pricingMode === "fixed"
    ? booking.offeredPrice
    : booking.estimatedPrice,
          status: "searching",
          type: "posted",
          urgency: booking.urgency,
          customerName: displayName,
          customerId: user.id,
          pricingMode: booking.pricingMode,
          createdAt: new Date().toISOString(),
        }
        localStorage.setItem(
          "taskza_demo_tasks",
          JSON.stringify([demoTask, ...current.filter((item) => item.id !== taskId)])
        )
      } catch (storageError) {
        console.warn("Could not update local demo task list:", storageError)
      }

      reset()
      router.push(`/tasks?task=${encodeURIComponent(taskId)}&submitted=true`)
    } catch (error) {
      console.error("Booking submission failed:", error)
      setErrors({ submit: "A network error occurred. Your details are still available; please try again." })
    } finally {
      setIsSubmitting(false)
    }
  }

  const reviewDate = useMemo(() => formatDate(preferredDate), [preferredDate])

  if (!category) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">Category not found</h1>
          <p className="mt-2 text-sm text-slate-500">This booking category may no longer be available.</p>
          <button type="button" onClick={() => router.push("/")} className="mt-5 rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800">
            Return home
          </button>
        </div>
      </main>
    )
  }

  const panelClass = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
  const roleLabel = userRole === "tasker" ? "Tasker account" : user ? "Customer account" : "Guest"

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-6xl">
        <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <button type="button" onClick={() => router.back()} className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-emerald-700">
              <Icon icon="ArrowLeft" className="h-4 w-4" /> Back
            </button>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">TaskZA booking</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
              {step >= 1 ? "Review your request" : `Book ${category.title}`}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
              {step >= 1
                ? "Check your details before sending your task to available taskers."
                : "Tell us what you need, where it needs to happen and what you're offering."}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm">
            <p className="font-semibold text-slate-800">{displayName}</p>
            <p className="mt-0.5 text-xs text-slate-500">{roleLabel}</p>
          </div>
        </div>

        <div className="mb-7 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex items-center justify-between text-xs font-semibold">
            <span className={step === 0 ? "text-emerald-700" : "text-slate-400"}>1. Booking details</span>
            <span className={step >= 1 ? "text-emerald-700" : "text-slate-400"}>2. Review & submit</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div className={`h-full rounded-full bg-emerald-600 transition-all duration-300 ${step >= 1 ? "w-full" : "w-1/2"}`} />
          </div>
        </div>

        {step >= 1 ? (
          <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
            <section className={`${panelClass} space-y-6`}>
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-5">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Request summary</p>
                  <h2 className="mt-1 text-xl font-bold text-slate-900">{buildDraft().taskTitle}</h2>
                  <p className="mt-1 text-sm text-slate-500">{category.title}</p>
                </div>
                <button type="button" onClick={() => setStep(0)} className="text-sm font-semibold text-emerald-700 hover:underline">Edit</button>
              </div>

              {parcelCategory && (
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-semibold text-slate-900">Item and handling</h3>
                    <p className="mt-1 text-sm text-slate-600">
                      {PARCEL_TYPES.find((item) => item.id === parcelType)?.label ?? parcelType}
                      {" · "}{HANDLING_OPTIONS.find((item) => item.id === handling)?.label}
                    </p>
                    {specialInstructions && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-500">{specialInstructions}</p>}
                  </div>
                  <button type="button" onClick={() => setStep(0)} className="text-sm font-semibold text-emerald-700 hover:underline">Edit</button>
                </div>
              )}

              <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="font-semibold text-slate-900">Pickup address</h3>
                    <p className="mt-1 break-words text-sm text-slate-600">{formatBookingAddress(collection)}</p>
                    <p className={`mt-1 text-xs font-medium ${collection?.verificationStatus === "verified" ? "text-emerald-700" : "text-amber-700"}`}>
                      {collection?.verificationStatus === "verified" ? "Map selected" : "Manually entered / unverified"}
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex items-start justify-between gap-4 border-t border-emerald-100 pt-4">
                  <div className="min-w-0">
                    <h3 className="font-semibold text-slate-900">Destination address</h3>
                    <p className="mt-1 break-words text-sm text-slate-600">{formatBookingAddress(destination)}</p>
                    <p className={`mt-1 text-xs font-medium ${destination?.verificationStatus === "verified" ? "text-emerald-700" : "text-amber-700"}`}>
                      {destination?.verificationStatus === "verified" ? "Map selected" : "Manually entered / unverified"}
                    </p>
                  </div>
                  <button type="button" onClick={() => setStep(0)} className="shrink-0 text-sm font-semibold text-emerald-700 hover:underline">Edit</button>
                </div>
              </div>

              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-semibold text-slate-900">Date and time</h3>
                  <p className="mt-1 text-sm text-slate-600">{reviewDate} at {preferredTime}</p>
                  <p className="mt-1 text-sm text-slate-500">{deliverySpeed === "urgent" ? "Instant request" : "Standard request"}</p>
                </div>
                <button type="button" onClick={() => setStep(0)} className="text-sm font-semibold text-emerald-700 hover:underline">Edit</button>
              </div>

              {notes.trim() && (
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-semibold text-slate-900">Additional details</h3>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{notes}</p>
                  </div>
                  <button type="button" onClick={() => setStep(0)} className="text-sm font-semibold text-emerald-700 hover:underline">Edit</button>
                </div>
              )}

              {errors.submit && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{errors.submit}</p>}
              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row">
                <button type="button" onClick={() => setStep(0)} className="rounded-xl border border-slate-200 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-50">Back to edit</button>
                <button type="button" onClick={submitBooking} disabled={isSubmitting} className="flex-1 rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60">
                  {isSubmitting ? "Submitting request…" : user ? "Submit booking request" : "Sign in to continue"}
                </button>
              </div>
              <p className="text-center text-xs text-slate-500">This is a task request, not a confirmed booking. A tasker must accept it before it is confirmed.</p>
            </section>

            <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Price arrangement</p>
              {pricingMode === "fixed" ? (
                <>
                  <p className="mt-2 text-3xl font-bold text-slate-950">R{Number(offeredPrice).toFixed(2)}</p>
                  <p className="mt-2 text-sm leading-6 text-slate-500">Fixed offer. The tasker can accept or decline, but cannot counteroffer.</p>
                </>
              ) : (
                <>
                  <p className="mt-2 text-sm text-slate-500">Maximum budget</p>
                  <p className="text-3xl font-bold text-slate-950">R{Number(maxBudget).toFixed(2)}</p>
                  {estimatedPrice && <p className="mt-2 text-sm text-slate-600">Indicative starting price: R{Number(estimatedPrice).toFixed(2)}</p>}
                  <p className="mt-2 text-sm leading-6 text-slate-500">Taskers may submit counteroffers within your budget. Your maximum is not shown to them.</p>
                </>
              )}
              <div className="mt-5 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-500">
                The amount and final arrangement are subject to the tasker's acceptance and the platform's applicable fees.
              </div>
            </aside>
          </div>
        ) : (
          <form onSubmit={(event) => { event.preventDefault(); handleContinue() }} className="grid gap-6 lg:grid-cols-[1fr_320px]">
            <div className="space-y-6">
              {parcelCategory && (
                <section className={panelClass}>
                  <SectionHeading icon="Package" title="What are you sending?" description="Choose the item type and tell the tasker how it should be handled." />
                  <div className="grid gap-3 sm:grid-cols-2">
                    {PARCEL_TYPES.map((item) => (
                      <ChoiceCard key={item.id} title={item.label} description={item.description} selected={parcelType === item.id} onClick={() => setParcelType(item.id)} />
                    ))}
                  </div>
                  {errors.parcelType && <p className="mt-2 text-sm text-rose-600">{errors.parcelType}</p>}

                  <div className="mt-6">
                    <h3 className="mb-3 text-sm font-semibold text-slate-800">Handling instructions</h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {HANDLING_OPTIONS.map((item) => (
                        <ChoiceCard key={item.id} title={item.label} description={item.description} selected={handling === item.id} onClick={() => setHandling(item.id)} />
                      ))}
                    </div>
                  </div>
                  {(parcelType === "other" || handling === "other") && (
                    <div className="mt-5">
                      <label className="mb-2 block text-sm font-semibold text-slate-800">
                        {parcelType === "other" ? "Describe the item" : "Describe the handling required"} *
                      </label>
                      <textarea value={specialInstructions} onChange={(event) => setSpecialInstructions(event.target.value)} rows={3} placeholder="Add the details the tasker needs to know…" className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
                      {errors.specialInstructions && <p className="mt-1 text-sm text-rose-600">{errors.specialInstructions}</p>}
                    </div>
                  )}
                </section>
              )}

              <section className={panelClass}>
                <SectionHeading icon="MapPin" title="Where should the task happen?" description="Add both addresses so the tasker knows where to collect and where to go." />
                <div className="space-y-6">
                  <AddressInput label="Pickup address" idPrefix="pickup" value={collection} onChange={setCollection} error={errors.collection} />
                  <div className="border-t border-dashed border-slate-200" />
                  <AddressInput label="Destination address" idPrefix="destination" value={destination} onChange={setDestination} error={errors.destination} />
                </div>
              </section>

              <section className={panelClass}>
                <SectionHeading icon="CalendarDays" title="When do you need it?" description="Choose your preferred date, time and delivery speed." />
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="preferred-date" className="mb-2 block text-sm font-semibold text-slate-800">Preferred date *</label>
                    <input id="preferred-date" type="date" min={minDate} value={preferredDate} onChange={(event) => setPreferredDate(event.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
                    {errors.preferredDate && <p className="mt-1 text-sm text-rose-600">{errors.preferredDate}</p>}
                  </div>
                  <div>
                    <label htmlFor="preferred-time" className="mb-2 block text-sm font-semibold text-slate-800">Preferred time *</label>
                    <select id="preferred-time" value={preferredTime} onChange={(event) => setPreferredTime(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10">
                      <option value="">Select a time</option>
                      {TIME_SLOTS.map((slot) => <option key={slot} value={slot}>{slot}</option>)}
                    </select>
                    {errors.preferredTime && <p className="mt-1 text-sm text-rose-600">{errors.preferredTime}</p>}
                  </div>
                </div>
                <div className="mt-5">
                  <h3 className="mb-3 text-sm font-semibold text-slate-800">How quickly do you need it?</h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {DELIVERY_SPEEDS.map((item) => (
                      <ChoiceCard key={item.id} title={item.label} description={item.description} selected={deliverySpeed === item.id} onClick={() => setDeliverySpeed(item.id)} />
                    ))}
                  </div>
                  <p className="mt-3 text-xs text-slate-500">All times are South African local time. Scheduling depends on tasker availability and acceptance.</p>
                </div>
              </section>

              <section className={panelClass}>
                <SectionHeading icon="Wallet" title="Set your price" description="Choose the amount you are offering or set a budget for tasker offers." />
                <div className="grid gap-3 sm:grid-cols-2">
                  <ChoiceCard title="Fixed price" description="The tasker can accept or decline your offer. No counteroffers." selected={pricingMode === "fixed"} onClick={() => setPricingMode("fixed")} />
                  <ChoiceCard title="Allow negotiation" description="Taskers can make counteroffers within your maximum budget." selected={pricingMode === "negotiable"} onClick={() => setPricingMode("negotiable")} />
                </div>

                {pricingMode === "fixed" ? (
                  <div className="mt-5">
                    <label htmlFor="offered-price" className="mb-2 block text-sm font-semibold text-slate-800">Your offered price (R) *</label>
                    <input id="offered-price" type="number" min="1" step="0.01" value={offeredPrice} onChange={(event) => setOfferedPrice(event.target.value)} placeholder="e.g. 150" className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
                    {errors.offeredPrice && <p className="mt-1 text-sm text-rose-600">{errors.offeredPrice}</p>}
                    <p className="mt-2 text-xs text-slate-500">This is the offer shown to taskers, before any applicable platform fees.</p>
                  </div>
                ) : (
                  <div className="mt-5 space-y-4">
                    <div>
                      <label htmlFor="max-budget" className="mb-2 block text-sm font-semibold text-slate-800">Maximum budget (R) *</label>
                      <input id="max-budget" type="number" min="1" step="0.01" value={maxBudget} onChange={(event) => setMaxBudget(event.target.value)} placeholder="e.g. 250" className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
                      {errors.maxBudget && <p className="mt-1 text-sm text-rose-600">{errors.maxBudget}</p>}
                      <p className="mt-2 text-xs text-slate-500">Your maximum budget is not shown to taskers.</p>
                    </div>
                    <div>
                      <label htmlFor="estimated-price" className="mb-2 block text-sm font-semibold text-slate-800">Indicative starting price (R) — optional</label>
                      <input id="estimated-price" type="number" min="1" step="0.01" value={estimatedPrice} onChange={(event) => setEstimatedPrice(event.target.value)} placeholder="e.g. 150" className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
                      {errors.estimatedPrice && <p className="mt-1 text-sm text-rose-600">{errors.estimatedPrice}</p>}
                    </div>
                  </div>
                )}
              </section>

              <section className={panelClass}>
                <SectionHeading icon="MessageCircle" title="Anything else the tasker should know?" description="Add access details or other instructions. This is optional." />
                <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={4} placeholder="For example: gate code, floor number, where to park, shopping preferences…" className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
              </section>

              <button type="submit" className="w-full rounded-xl bg-emerald-700 px-6 py-4 text-base font-bold text-white shadow-sm transition hover:bg-emerald-800 focus:outline-none focus:ring-4 focus:ring-emerald-500/20">
                Review booking <Icon icon="ArrowRight" className="ml-2 inline h-4 w-4" />
              </button>
              <p className="text-center text-xs text-slate-500">Your request is not sent until you review and submit it.</p>
            </div>

            <aside className="h-fit space-y-4 lg:sticky lg:top-6">
              <div className="rounded-2xl bg-slate-950 p-5 text-white shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">Your task</p>
                <h2 className="mt-2 text-xl font-bold">{category.title}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-300">Complete the details on the left. You can review everything before submitting your request.</p>
                <div className="mt-5 space-y-3 border-t border-white/10 pt-4 text-sm">
                  <div className="flex items-center gap-2 text-slate-300"><Icon icon="MapPin" className="h-4 w-4 text-emerald-300" /> Two addresses required</div>
                  <div className="flex items-center gap-2 text-slate-300"><Icon icon="CalendarDays" className="h-4 w-4 text-emerald-300" /> Choose a date and time</div>
                  <div className="flex items-center gap-2 text-slate-300"><Icon icon="Wallet" className="h-4 w-4 text-emerald-300" /> Set your price</div>
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-2 text-slate-800"><Icon icon="ShieldCheck" className="h-5 w-5 text-emerald-700" /><h3 className="font-semibold">Before you submit</h3></div>
                <p className="mt-2 text-sm leading-6 text-slate-500">Check that both addresses are correct. Selecting a search suggestion adds map coordinates; manual addresses are marked unverified.</p>
              </div>
            </aside>
          </form>
        )}
      </div>
    </main>
  )
}
