"use client"

/**
 * TaskZA Dashboard Sidebar Navigation
 */
import { Icon } from "../ui/Icon"
import Link from "next/link"
import { useState } from "react"

export const DashboardSidebar = () => {
  const [selectedSection, setSelectedSection] = useState("all-tasks")

  const sections = [
    { key: "all-tasks", label: "All Tasks", icon: "Layout" },
    { key: "instant-bookings", label: "Instant Bookings", icon: "Zap" },
    { key: "posted-tasks", label: "Posted Tasks", icon: "Square" },
    { key: "active", label: "Active", icon: "Loader2Cw" },
    { key: "completed", label: "Completed", icon: "CheckCircle" },
  ]

  return (
    <aside className="w-64 bg-navy h-full flex flex-col border-r border-border">
      <div className="p-6 border-b border-border">
        <div className="flex items-center gap-3">
          <Icon
            className="h-6 w-6 text-emerald-600"
            icon="MapPin"
          />
          <span className="text-font text-emerald-400">TaskZA</span>
        </div>
      </div>

      <nav className="flex-1 p-4">
        <ul className="space-y-2">
          {sections.map((section) => (
            <li key={section.key}>
              <Link
                href={`/#${section.key}`}
                className={`flex items-center gap-3 px-3 py-2 rounded ${selectedSection === section.key ? "bg-emerald-600/20 text-emerald-400" : "text-gray-300 hover:text-white transition-colors"} font-medium`}
              >
                <Icon
                  className="h-5 w-5"
                  icon={section.icon}
                />
                <span>{section.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  )
}