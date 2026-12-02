
"use client"

import { useState } from "react"
import Image from "next/image"
import { Icon } from "../ui/Icon"
import { Address } from "@/types/booking"

export const HeroSection = ({
  initialCity,
}: {
  initialCity?: string
}) => {
  const [selectedCity, setSelectedCity] = useState<string>(
    initialCity || ""
  )
  const [selectedSuburb, setSelectedSuburb] = useState<string | undefined>(
    undefined
  )
  const [pickupAddress, setPickupAddress] = useState<Address | null>(null)

  const handleLocationSelect = (city: string, suburb?: string) => {
    setSelectedCity(city)
    setSelectedSuburb(suburb)
    setPickupAddress(null)
  }

  const handleAddressChange = (address: Address) => {
    setPickupAddress(address)
  }

  return (
    <section className="hero-section relative bg-gradient-to-br from-navy via-navy-light to-navy text-white overflow-hidden">

      {/* Background decorations */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 right-10 w-64 h-64 bg-emerald/10 rounded-full blur-3xl" />
        <div className="absolute bottom-10 left-10 w-80 h-80 bg-blue/10 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-1/4 w-40 h-40 bg-emerald/5 rounded-full blur-2xl" />
      </div>

      <div className="container mx-auto relative py-16 px-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center min-h-[560px]">

          {/* Left Column */}
          <div className="space-y-8">

            <div className="space-y-4">
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold leading-tight">
                <span className="text-white">
                  Professional Task
                </span>

                <span className="text-emerald block mt-2">
                  Running Services
                </span>
              </h1>

              <p className="text-lg text-gray-300 max-w-lg leading-relaxed">
                Need someone to run errands, deliver parcels, or stand in
                queue? TaskZA connects you with verified, professional
                taskers across South Africa. Fast, reliable, and affordable.
              </p>
            </div>

            {/* Trust Indicators */}
            <div className="flex flex-wrap items-center gap-6 pt-2">

              <div className="trust-indicator flex items-center gap-2">
                <Icon icon="Check" className="h-5 w-5 text-emerald" />
                <span>Quick &amp; Reliable</span>
              </div>

              <div className="trust-indicator flex items-center gap-2">
                <Icon icon="UserCheck" className="h-5 w-5 text-emerald" />
                <span>Verified Taskers</span>
              </div>

              <div className="trust-indicator flex items-center gap-2">
                <Icon icon="Globe" className="h-5 w-5 text-emerald" />
                <span>Local to You</span>
              </div>

            </div>
          </div>

          {/* Right Column - Main Hero Image */}
          <div className="relative flex justify-center lg:justify-end">

            <div className="relative w-full max-w-xl">

              {/* Main Image */}
              <div className="relative overflow-hidden rounded-3xl border border-white/10 shadow-2xl aspect-[5/4]">

                <Image
                  src="/images/Friendly Package Handoff.png"
                  alt="TaskZA tasker handing a parcel to a customer"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />

                {/* Image overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-navy/40 via-transparent to-transparent" />

              </div>

              {/* Floating Location Card */}
              <div className="absolute -bottom-6 -left-3 md:-left-8 bg-white text-navy rounded-2xl shadow-xl p-4 flex items-center gap-3 z-20">

                <div className="h-11 w-11 rounded-xl bg-emerald/10 flex items-center justify-center">
                  <Icon
                    icon="MapPin"
                    className="h-6 w-6 text-emerald"
                  />
                </div>

                <div>
                  <p className="font-semibold text-sm">
                    Pretoria, South Africa
                  </p>

                  <p className="text-xs text-gray-500">
                    Delivering to your doorstep
                  </p>
                </div>

              </div>

              {/* Floating Verified Badge */}
              <div className="absolute -top-4 -right-3 md:-right-5 bg-white rounded-xl shadow-lg px-4 py-3 flex items-center gap-2 z-20">

                <Icon
                  icon="ShieldCheck"
                  className="h-5 w-5 text-emerald"
                />

                <span className="text-sm font-semibold text-navy">
                  Trusted Taskers
                </span>

              </div>

            </div>
          </div>

        </div>
      </div>
    </section>
  )
}
