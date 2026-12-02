"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { Icon } from "../ui/Icon"
import {
  coverageAreas,
  allCities,
} from "@/data/coverage"

interface LocationSelectorProps {
  selectedCity: string
  selectedSuburb?: string
  onSelect: (city: string, suburb?: string) => void
  placeholder?: string
  compact?: boolean
}

export const LocationSelector = ({
  selectedCity,
  selectedSuburb,
  onSelect,
  placeholder = "Select a location",
  compact = false,
}: LocationSelectorProps) => {
  const [isOpen, setIsOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const dropdownRef = useRef<HTMLDivElement>(null)

  const handleClickOutside = useCallback((e: MouseEvent) => {
    if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
      setIsOpen(false)
      setSearchQuery("")
    }
  }, [])

  useEffect(() => {
    document.addEventListener("mousedown", handleClickOutside)
    document.addEventListener("keydown", handleEscapeKey)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
      document.removeEventListener("keydown", handleEscapeKey)
    }
  }, [handleClickOutside])

  const handleEscapeKey = useCallback((e: KeyboardEvent) => {
    if (e.key === "Escape") {
      setIsOpen(false)
      setSearchQuery("")
    }
  }, [])

  const filteredCities = allCities.filter(
    (c) => !searchQuery || c.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const selectedArea = selectedCity
    ? coverageAreas.find((a) => a.city === selectedCity)
    : null

  const displayLabel = selectedCity
    ? selectedSuburb
      ? `${selectedCity}, ${selectedSuburb}`
      : selectedCity
    : placeholder

  const handleCitySelect = (city: string) => {
    onSelect(city)
    setIsOpen(false)
    setSearchQuery("")
  }

  const handleSuburbSelect = (suburb: string) => {
    onSelect(selectedCity, suburb)
    setIsOpen(false)
    setSearchQuery("")
  }

  const clearSelection = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    onSelect("")
    setIsOpen(false)
    setSearchQuery("")
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <div className="relative flex items-center">
        <button
          type="button"
          onClick={() => {
            setIsOpen(!isOpen)
            if (!isOpen) setSearchQuery("")
          }}
          className={
            compact
              ? "flex w-full items-center gap-2 text-sm font-medium text-gray-700 hover:text-emerald focus:outline-none focus:ring-2 focus:ring-emerald/30 rounded"
              : "flex w-full items-center justify-between gap-2 rounded-xl bg-white border border-border px-4 py-3 text-left shadow-sm focus-within:border-emerald focus-within:ring-2 focus-within:ring-emerald/30"
          }
          aria-haspopup="listbox"
          aria-expanded={isOpen}
        >
          <span className="flex items-center gap-2">
            <Icon
              icon="MapPin"
              className={compact ? "h-4 w-4 text-emerald" : "h-5 w-5 text-emerald"}
            />
            <span className={selectedCity ? "text-navy" : "text-gray-500"}>
              {displayLabel}
            </span>
          </span>
          <Icon
            icon="ChevronDown"
            className={`h-5 w-5 text-gray-400 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
          />
        </button>
        {selectedCity && (
          <button
            type="button"
            onClick={clearSelection}
            className="absolute right-10 text-gray-400 hover:text-red-500 transition-colors"
            aria-label="Clear selection"
          >
            <Icon icon="X" className="h-4 w-4" />
          </button>
        )}
      </div>
      {isOpen && (
        <div className="absolute top-full mt-2 left-0 w-full z-50 bg-white border border-border rounded-xl shadow-2xl overflow-hidden">
          <div className="flex justify-between items-center px-4 py-3 bg-gray-50 border-b border-border">
            <h3 className="text-sm font-semibold text-navy">Select Location</h3>
            <button
              type="button"
              onClick={() => {
                setIsOpen(false)
                setSearchQuery("")
              }}
              className="text-gray-500 hover:text-red-600 hover:bg-red-50 rounded p-1 transition-colors"
              aria-label="Close"
            >
              <Icon icon="X" className="h-6 w-6" />
            </button>
          </div>
          <div className="p-3 border-b border-border">
            <div className="relative">
              <Icon icon="Search" className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search cities..."
                className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-input rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald/50"
                autoFocus
              />
            </div>
          </div>
          <div className="max-h-64 overflow-y-auto">
            <div className="px-3 pb-2">
              <h4 className="text-xs font-semibold uppercase text-gray-500 mb-2">
                Cities
              </h4>
              <ul className="space-y-1">
                {filteredCities.length === 0 && searchQuery ? (
                  <li className="px-3 py-2 text-sm text-gray-500">
                    No cities match "{searchQuery}"
                  </li>
                ) : (
                  filteredCities.map((city) => (
                    <li key={city}>
                      <button
                        type="button"
                        onClick={() => handleCitySelect(city)}
                        className="w-full text-left px-3 py-2 rounded-lg text-sm text-navy hover:bg-emerald-50 hover:text-emerald-700 focus:bg-emerald-50 focus:outline-none transition-colors"
                      >
                        {city}
                        {selectedCity === city && (
                          <Icon
                            icon="Check"
                            className="ml-2 h-4 w-4 text-emerald float-right"
                          />
                        )}
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </div>
            {selectedArea && (
              <div className="px-3 pb-4">
                <h4 className="text-xs font-semibold uppercase text-gray-500 mb-2">
                  Suburbs in {selectedCity}
                </h4>
                <ul className="space-y-1">
                  {selectedArea.suburbs
                    .filter(
                      (suburb) =>
                        !searchQuery ||
                        suburb.name
                          .toLowerCase()
                          .includes(searchQuery.toLowerCase())
                    )
                    .map((suburb) => (
                      <li key={suburb.id}>
                        <button
                          type="button"
                          onClick={() => handleSuburbSelect(suburb.name)}
                          className="w-full text-left px-3 py-2 rounded-lg text-sm text-navy hover:bg-emerald-50 hover:text-emerald-700 focus:bg-emerald-50 focus:outline-none transition-colors"
                        >
                          {suburb.name}
                          {selectedSuburb === suburb.name && (
                            <Icon
                              icon="Check"
                              className="ml-2 h-4 w-4 text-emerald float-right"
                            />
                          )}
                        </button>
                      </li>
                    ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}