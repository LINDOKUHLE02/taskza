
"use client"

import { Icon } from "../ui/Icon"
import { mockTaskers } from "@/data/mockTaskers"
import { useAuth } from "@/contexts/AuthContext"

export const FeaturedTaskers = () => {
  const { user, loading } = useAuth()

  // Hide Featured Taskers while authentication is loading
  // or whenever a user is logged in.
  if (loading || user) {
    return null
  }

  return (
    <section className="py-20 bg-off-white">
      <div className="container mx-auto px-4">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-navy mb-4">
            Featured Taskers
          </h2>
          <p className="text-gray-600 max-w-2xl mx-auto">
            Meet our top-rated, verified taskers. All background-checked and ready
            to help with your tasks across South Africa.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {mockTaskers.map((tasker) => (
            <div
              key={tasker.id}
              className="bg-white rounded-2xl shadow-md overflow-hidden border border-gray-100 transition-all duration-300 group"
            >
              <div className="p-6">
                <div className="flex items-center gap-4 mb-4">
                  <div className="relative">
                    <img
                      src={tasker.profileImage}
                      alt={tasker.name}
                      className="w-16 h-16 rounded-full object-cover border-2 border-gray-100"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement
                        target.style.display = "none"
                      }}
                    />
                    {tasker.availability === "online" && (
                      <div className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full bg-emerald border-2 border-white"></div>
                    )}
                  </div>

                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-navy text-lg">
                        {tasker.name}
                      </span>
                      {tasker.verificationStatus === "verified" && (
                        <Icon
                          icon="BadgeCheck"
                          className="h-5 w-5 text-emerald"
                        />
                      )}
                    </div>

                    <div className="flex items-center gap-1 mt-1">
                      <Icon icon="Star" className="h-4 w-4 text-yellow-400" />
                      <span className="font-medium">{tasker.rating}</span>
                      <span className="text-gray-400 text-sm">
                        ({tasker.completedTasks} tasks)
                      </span>
                    </div>

                    <div className="flex items-center gap-1 text-gray-500 text-sm mt-1">
                      <Icon icon="MapPin" className="h-4 w-4" />
                      {tasker.city}
                    </div>
                  </div>
                </div>

                <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                  {tasker.bio}
                </p>

                <div className="flex flex-wrap gap-2 mb-4">
                  {tasker.skills.map((skill) => (
                    <span key={skill} className="demo-label">
                      {skill}
                    </span>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                  <div>
                    <span className="text-navy font-bold text-xl">
                      R{tasker.hourlyRate}
                    </span>
                    <span className="text-gray-500 text-sm ml-1">
                      /hour
                    </span>
                  </div>

                  {tasker.availability === "online" ? (
                    <span className="inline-flex items-center gap-1 text-xs text-emerald font-medium">
                      <span className="h-2 w-2 rounded-full bg-emerald"></span>
                      Online
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-gray-400 font-medium">
                      <span className="h-2 w-2 rounded-full bg-gray-400"></span>
                      Offline
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
