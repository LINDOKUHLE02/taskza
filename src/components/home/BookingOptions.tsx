
"use client"

import { Icon } from "../ui/Icon"
import { useAuth } from "@/contexts/AuthContext"

export const BookingOptions = () => {
  const { user, loading } = useAuth()

  // Only show booking options to logged-out visitors.
  if (loading || user) {
    return null
  }

  return (
    <section className="py-16 bg-off-white">
      <div className="container mx-auto px-4">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-navy mb-4">
            Choose Your Booking Type
          </h2>
          <p className="text-gray-600 max-w-2xl mx-auto">
            Book instantly with a nearby tasker or post a custom task
            and receive offers from multiple professionals.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Instant Booking */}
          <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-100 group transition-all duration-300">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center group-hover:bg-emerald-200 transition-colors">
                <Icon className="h-7 w-7 text-emerald-600" icon="Lightning" />
              </div>
              <div>
                <span className="badge-instant">Instant Booking</span>
              </div>
            </div>

            <h3 className="text-2xl font-bold text-navy mb-3">
              Instant Task
            </h3>
            <p className="text-gray-600 mb-6">
              Need something urgently? Book an instant task and get matched
              with a nearby verified tasker within minutes.
            </p>

            <div className="flex items-center justify-between pt-4 border-t border-gray-100">
              <div>
                <span className="text-3xl font-bold text-navy">R125</span>
                <span className="text-gray-500 text-sm ml-2">
                  avg. starting price
                </span>
              </div>
              <button className="arrow-btn group">
                <Icon icon="ArrowRight" className="h-6 w-6" />
              </button>
            </div>
          </div>

          {/* Custom Booking */}
          <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-100 group transition-all duration-300">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-14 h-14 rounded-full bg-blue-100 flex items-center justify-center group-hover:bg-blue-200 transition-colors">
                <Icon className="h-7 w-7 text-blue-600" icon="Clipboard" />
              </div>
              <div>
                <span className="badge-flexible">Flexible Booking</span>
              </div>
            </div>

            <h3 className="text-2xl font-bold text-navy mb-3">
              Custom Task
            </h3>
            <p className="text-gray-600 mb-6">
              Have something specific? Post a custom task description
              and receive offers from multiple taskers. Choose the best one.
            </p>

            <div className="flex items-center justify-between pt-4 border-t border-gray-100">
              <div>
                <span className="text-3xl font-bold text-navy">R85</span>
                <span className="text-gray-500 text-sm ml-2">
                  avg. starting price
                </span>
              </div>
              <button className="arrow-btn group">
                <Icon icon="ArrowRight" className="h-6 w-6" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
