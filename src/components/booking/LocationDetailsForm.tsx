/**
 * Location Details Form
 *
 * Captures full address details for pickup and/or dropoff locations.
 * Uses the LocationSelector component for city / suburb selection.
 */
"use client"

import { useState, useEffect } from "react"
import { Icon } from "../ui/Icon"
import { LocationSelector } from "./LocationSelector"
import { Address } from "@/types/booking"

interface LocationDetailsFormProps {
  label: string
  address?: Address
  onChange: (address: Address) => void
  onValidityChange?: (valid: boolean) => void
  required?: boolean
}

export const LocationDetailsForm = ({
  label,
  address,
  onChange,
  onValidityChange,
  required = true,
}: LocationDetailsFormProps) => {
  const [city, setCity] = useState(address?.city || "")
  const [suburb, setSuburb] = useState(address?.suburb || "")
  const [streetAddress, setStreetAddress] = useState(address?.streetAddress || "")
  const [buildingOrComplex, setBuildingOrComplex] = useState(address?.buildingOrComplex || "")
  const [unitNumber, setUnitNumber] = useState(address?.unitNumber || "")
  const [accessInstructions, setAccessInstructions] =
    useState(address?.accessInstructions || "")

  // Propagate changes to parent whenever fields change
  useEffect(() => {
    const isValid = city.length > 0 && streetAddress.length > 0
    onValidityChange?.(isValid)

    onChange({
      label,
      city,
      suburb,
      streetAddress,
      buildingOrComplex: buildingOrComplex || undefined,
      unitNumber: unitNumber || undefined,
      accessInstructions: accessInstructions || undefined,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city, suburb, streetAddress, buildingOrComplex, unitNumber, accessInstructions])

  const handleCitySelect = (selectedCity: string, selectedSuburb?: string) => {
    setCity(selectedCity)
    if (selectedSuburb) setSuburb(selectedSuburb)
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-navy">{label}</h3>

      {/* City / Suburb selector */}
      <LocationSelector
        selectedCity={city}
        selectedSuburb={suburb || undefined}
        onSelect={handleCitySelect}
        placeholder="Select city & suburb"
      />

      {/* Street address */}
      <div>
        <label
          htmlFor={`street-${label}`}
          className="mb-1 block text-sm font-medium text-navy"
        >
          Street Address {required && <span className="text-red-500">*</span>}
        </label>
        <input
          id={`street-${label}`}
          type="text"
          value={streetAddress}
          onChange={(e) => setStreetAddress(e.target.value)}
          className="w-full rounded border border-border bg-white px-4 py-2.5 text-text placeholder:text-text-secondary focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          placeholder="e.g. 123 Main Street"
          required={required}
        />
      </div>

      {/* Building / Complex name */}
      <div>
        <label
          htmlFor={`building-${label}`}
          className="mb-1 block text-sm font-medium text-navy"
        >
          Building / Complex Name
        </label>
        <input
          id={`building-${label}`}
          type="text"
          value={buildingOrComplex}
          onChange={(e) => setBuildingOrComplex(e.target.value)}
          className="w-full rounded border border-border bg-white px-4 py-2.5 text-text placeholder:text-text-secondary focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          placeholder="Optional"
        />
      </div>

      {/* Unit number */}
      <div>
        <label
          htmlFor={`unit-${label}`}
          className="mb-1 block text-sm font-medium text-navy"
        >
          Unit / Apartment Number
        </label>
        <input
          id={`unit-${label}`}
          type="text"
          value={unitNumber}
          onChange={(e) => setUnitNumber(e.target.value)}
          className="w-full rounded border border-border bg-white px-4 py-2.5 text-text placeholder:text-text-secondary focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          placeholder="e.g. Unit 4B, Apt 12"
        />
      </div>

      {/* Access instructions */}
      <div>
        <label
          htmlFor={`access-${label}`}
          className="mb-1 block text-sm font-medium text-navy"
        >
          Access Instructions
        </label>
        <div className="relative">
          <textarea
            id={`access-${label}`}
            value={accessInstructions}
            onChange={(e) => setAccessInstructions(e.target.value)}
            className="w-full rounded border border-border bg-white px-4 py-2.5 text-text placeholder:text-text-secondary focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            placeholder="e.g. Gate code 1234, ring buzzer 5678"
            rows={2}
          />
          <Icon
            icon="Info"
            className="absolute left-3 top-2.5 h-5 w-5 text-gray-400"
          />
        </div>
      </div>
    </div>
  )
}
