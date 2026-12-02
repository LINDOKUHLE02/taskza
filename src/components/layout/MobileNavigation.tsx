"use client"

/**
 * TaskZA Mobile Navigation
 * Uses useState for menu toggle functionality
 */

import { Icon } from "../ui/Icon"
import { useState } from "react"
import Link from "next/link"

export const MobileNavigation = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  const navLinks = [
    { key: "home", label: "Home" },
    { key: "how-it-works", label: "How It Works" },
    { key: "browse-tasks", label: "Browse Tasks" },
    { key: "for-taskers", label: "For Taskers" },
  ]

  const authLinks = [
    { label: "Login", href: "/login", variant: "outline" },
    { label: "Sign Up", href: "/signup", variant: "primary" },
  ]

  return (
    <nav className="border-b border-border bg-background/80 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto flex items-center justify-between px-4 py-3">
        {/* Left: TaskZA Logo */}
        <div className="flex items-center gap-2">
          <Icon
            className="h-6 w-6 text-emerald-600"
            icon="MapPin"
          />
          <span className="text-xl font-bold text-navy">
            TaskZA
          </span>
        </div>

        {/* Mobile Menu Button */}
        <button
          onClick={() => setIsMenuOpen(true)}
          className="md:hidden p-2"
        >
          <Icon className="h-6 w-6" icon="Menu" />
        </button>
      </div>

      {/* Mobile Menu */}
      {isMenuOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex flex-col items-center justify-center gap-8 pt-20">
          <Link
            href="/"
            className="text-2xl font-bold text-navy underline underline-offset-4"
          >
            Home
          </Link>
          <div className="w-full flex gap-8">
            {navLinks.map((link) => (
              <Link
                key={link.key}
                href={`/${link.key}`}
                className="text-xl font-medium text-navy hover:text-emerald-600 transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </div>
          <div className="w-full flex gap-8">
            {authLinks.map((link) => (
              <div key={link.label} className="flex gap-2">
                <Link
                  href={link.href}
                  className="flex-1 px-4 py-2 rounded text-emerald-600 font-medium hover:bg-emerald-100 transition-colors"
                >
                  {link.label}
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </nav>
  )
}