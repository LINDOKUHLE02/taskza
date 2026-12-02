"use client"

import { useEffect, useRef, useState } from "react"
import { Icon } from "../ui/Icon"
import { SimpleMap } from "../ui/SimpleMap"
import { LocationSelector } from "./LocationSelector"
import { Address } from "@/types/booking"
import { searchAddresses } from "@/lib/geocoding/nominatim"

interface AddressSelectorProps {
  label: string
  address?: Address
  onChange: (address: Address) => void
  onValidityChange?: (valid: boolean) => void
  required?: boolean
}

type Step = "select-location" | "review-address"


export const AddressSelector = ({
  label,
  address: initialAddress,
  onChange,
  onValidityChange,
  required = true,
}: AddressSelectorProps) => {
  const [step, setStep] = useState<Step>("select-location")
  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<any[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [selectedResult, setSelectedResult] = useState<any | null>(null)
  const [showOptional, setShowOptional] = useState(false)

  const [form, setForm] = useState({
    city: initialAddress?.city || "",
    suburb: initialAddress?.suburb || "",
    streetAddress: initialAddress?.streetAddress || "",
    buildingOrComplex: initialAddress?.buildingOrComplex || "",
    unitNumber: initialAddress?.unitNumber || "",
    accessInstructions: initialAddress?.accessInstructions || "",
  })

  const searchRef = useRef<NodeJS.Timeout | null>(null)
const handleBackToLocation = () => {
    setStep("select-location")
    setSelectedResult(null)
  }

  const handleConfirmAddress = () => {
    const address: Address = {
      label,
      city: form.city,
      suburb: form.suburb,
      streetAddress: form.streetAddress,
      buildingOrComplex: form.buildingOrComplex || undefined,
      unitNumber: form.unitNumber || undefined,
      accessInstructions: form.accessInstructions || undefined,
      formattedAddress: selectedResult?.formattedAddress,
      latitude: selectedResult?.latitude,
      longitude: selectedResult?.longitude,
      providerPlaceId: selectedResult?.placeId,
      verificationStatus: selectedResult
        ? selectedResult.verificationStatus
        : "unverified",
    }
    onChange(address)

    const isValid = form.city.length > 0 && form.streetAddress.length > 0
    onValidityChange?.(isValid)
  }

  const isValid = form.city.length > 0 && form.streetAddress.length > 0

  useEffect(() => {
    onValidityChange?.(isValid)
    onChange({
      label,
      city: form.city,
      suburb: form.suburb,
      streetAddress: form.streetAddress,
      buildingOrComplex: form.buildingOrComplex || undefined,
      unitNumber: form.unitNumber || undefined,
      accessInstructions: form.accessInstructions || undefined,
    })
  }, [form, label, onChange, onValidityChange])

  const handleCitySelect = (city: string, suburb?: string) => {
    setForm((prev) => ({ ...prev, city, suburb: suburb || "" }))
    setSearchQuery("")
    setSearchResults([])
    setSelectedResult(null)
    setStep("select-location")
  }

  const handleResultSelect = (result: any) => {
    setSelectedResult(result)
    setForm((prev) => ({
      ...prev,
      city: result.city,
      suburb: result.suburb,
      streetAddress: result.streetAddress,
    }))
    setSearchQuery(result.formattedAddress)
    setSearchResults([])
    setStep("review-address")
  }

  useEffect(() => {
    if (initialAddress) {
      setForm({
        city: initialAddress.city,
        suburb: initialAddress.suburb,
        streetAddress: initialAddress.streetAddress,
        buildingOrComplex: initialAddress.buildingOrComplex || "",
        unitNumber: initialAddress.unitNumber || "",
        accessInstructions: initialAddress.accessInstructions || "",
      })
      setSelectedResult(null)
    }
  }, [initialAddress])

  useEffect(() => {
    if (searchRef.current) {
      clearTimeout(searchRef.current)
    }

    if (!searchQuery || searchQuery.trim().length < 3) {
      setSearchResults([])
      setSearchError(null)
      setSelectedResult(null)
      return
    }

    setIsSearching(true)
    setSearchError(null)

    searchRef.current = setTimeout(async () => {
      try {
        const results = await searchAddresses(searchQuery.trim(), {
          countryCodes: ["za"],
          limit: 10,
        })
        setSearchResults(results.results)
        setIsSearching(false)
      } catch (err) {
        setSearchError("Unable to search addresses. Please try again.")
        setIsSearching(false)
      }
    }, 500)

    return () => {
      if (searchRef.current) {
        clearTimeout(searchRef.current)
      }
    }
  }, [searchQuery])

  const handleInputChange = (key: string, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    if (key === "streetAddress" || key === "city" || key === "suburb") {
      setSelectedResult(null)
      setStep("select-location")
    }
  }
  return (
    <div>
      {step === "select-location" && (
        <div>
          {/* Select location section - placeholder */}
        </div>
      )}

{step === "review-address" && (
        <div className="bg-white rounded-xl border border-border p-6 shadow-sm">
          <div className="flex items-start gap-4">
            <Icon icon="MapPin" className="h-5 w-5 text-emerald mt-0.5" />
            <div className="flex-1">
              <h4 className="text-sm font-semibold text-navy">Review Your Address</h4>
              <p className="text-sm text-gray-600">
                {form.streetAddress}{form.buildingOrComplex ? ", " + form.buildingOrComplex : ""}{form.unitNumber ? ", Unit " + form.unitNumber : ""}
              </p>
              <p className="text-sm text-gray-600 mt-1">
                {form.suburb}, {form.city}
              </p>
              {selectedResult && (
                <div className="mt-2 p-3 bg-emerald-50 rounded border border-emerald-100">
                  <div className="flex items-start gap-2 mb-1">
                    <Icon icon="CheckCircle" className="h-4 w-4 text-emerald-600 mt-0.5" />
                    <span className="text-sm text-emerald-800">
                      Address verified by OpenStreetMap
                    </span>
                  </div>
                  <p className="text-xs text-emerald-700">
                    {selectedResult.formattedAddress}
                  </p>
                </div>
              )}
              {!selectedResult && (
                <div className="mt-2 p-3 bg-amber-50 rounded border border-amber-100">
                  <div className="flex items-start gap-2 mb-1">
                    <Icon icon="AlertTriangle" className="h-4 w-4 text-amber-600 mt-0.5" />
                    <span className="text-sm text-amber-800">
                      Address not verified
                    </span>
                  </div>
                  <p className="text-xs text-amber-700">
                    This address was entered manually and could not be confirmed.
                    Please review carefully.
                  </p>
                </div>
              )}
              {selectedResult?.latitude && selectedResult?.longitude && (
                <div className="mt-4">
                  <SimpleMap
                    latitude={selectedResult.latitude}
                    longitude={selectedResult.longitude}
                    zoom={16}
                  />
                </div>
              )}
            </div>
          </div>
          <div className="mt-6 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleBackToLocation}
              className="flex-1 py-3 rounded-lg border border-border text-gray-600 hover:bg-gray-50 transition-colors"
            >
              Edit Location
            </button>
            <button
              type="button"
              onClick={handleConfirmAddress}
              className="flex-1 py-3 rounded-lg bg-emerald text-navy font-semibold hover:bg-emerald-dark transition-colors"
            >
              Confirm Address
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
