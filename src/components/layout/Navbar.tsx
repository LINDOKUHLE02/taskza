"use client"

import { useState, useRef, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Icon } from "../ui/Icon"
import { ActiveTaskBanner } from "@/components/tasks/ActiveTaskBanner"
import { useAuth } from "@/contexts/AuthContext"

const navLinks = [
  { label: "Home", href: "/" },
  { label: "My Tasks", href: "/tasks" },
  { label: "Services", href: "/services" },
  { label: "How It Works", href: "/how-it-works" },
  { label: "Contact", href: "/contact" },
]

const menuItemClass =
  "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-navy transition-colors hover:bg-emerald/10 focus:bg-emerald/10 focus:outline-none"

export const Navbar = () => {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState<string | null>(null)

  const menuRef = useRef<HTMLDivElement>(null)

  const { user, userRole, logout, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }

    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false)
        setConfirmOpen(false)
        setMobileOpen(false)
      }
    }

    document.addEventListener("keydown", handler)
    return () => document.removeEventListener("keydown", handler)
  }, [])

  const handleLogout = async () => {
    setLoggingOut(true)
    setLogoutError(null)

    try {
      await logout()
      setConfirmOpen(false)
      setMenuOpen(false)
      setMobileOpen(false)
      router.push("/")
    } catch (err) {
      setLogoutError(
        err instanceof Error ? err.message : "Logout failed"
      )
    } finally {
      setLoggingOut(false)
    }
  }

  const roleLabel =
    userRole === "tasker"
      ? "Tasker"
      : userRole === "customer"
        ? "Customer"
        : "Account"

  // Display name and initial for the account button (falls back to the role label)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const displayName: string = (user as any)?.name || (user as any)?.email?.split("@")[0] || roleLabel
  const initial = displayName.charAt(0).toUpperCase()

  const closeMobileMenu = () => setMobileOpen(false)

  return (
    <nav className="bg-navy text-white shadow-lg sticky top-0 z-40">
      <div className="container mx-auto flex items-center justify-between h-16 px-4">

        {/* Logo */}
        <Link
          href="/"
          className="flex items-center gap-2"
          onClick={closeMobileMenu}
        >
          <Icon icon="MapPin" className="h-7 w-7 text-emerald" />
          <span className="text-2xl font-bold">
            <span className="text-white">Task</span>
            <span className="text-emerald">ZA</span>
          </span>
        </Link>

        {/* Desktop navigation */}
        <div className="hidden md:flex items-center gap-8">
          {navLinks.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className="nav-link-active text-white hover:text-emerald font-medium text-sm transition-colors pb-1"
            >
              {link.label}
            </Link>
          ))}
        </div>

        {/* Desktop account section */}
        <div
          className="hidden md:flex items-center gap-3"
          ref={menuRef}
        >
          {!loading && !user && (
            <>
              <Link
                href="/login"
                className="text-sm font-medium text-gray-300 hover:text-white transition-colors"
              >
                Login
              </Link>

              <Link
                href="/signup"
                className="bg-emerald hover:bg-emerald-dark text-navy font-semibold px-5 py-2 rounded-full transition-colors"
              >
                Sign Up
              </Link>
            </>
          )}

          {!loading && user && (
            <div className="relative">
              <button
                type="button"
                aria-label="Account menu"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-full border border-white/20 bg-white/10 py-1 pl-1 pr-3 text-white transition-colors hover:border-emerald hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald/60"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald text-sm font-bold text-navy">
                  {initial}
                </span>
                <span className="max-w-[7rem] truncate text-sm font-semibold">{displayName}</span>
                <svg
                  className={`h-4 w-4 text-emerald transition-transform ${menuOpen ? "rotate-180" : ""}`}
                  viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2"
                  strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
                >
                  <path d="M5 8l5 5 5-5" />
                </svg>
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-50 mt-3 w-64 rounded-2xl border border-gray-100 bg-white p-2 text-navy shadow-2xl"
                >
                  <div className="border-b border-gray-100 px-3 pb-3 pt-2">
                    <p className="truncate text-sm font-bold text-navy">{displayName}</p>
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {(user as any)?.email && (
                      <p className="truncate text-xs text-gray-500">{(user as any).email}</p>
                    )}
                    <span className="mt-2 inline-block rounded-full bg-emerald/15 px-2.5 py-0.5 text-xs font-semibold text-navy">
                      {roleLabel}
                    </span>
                  </div>

                  <div className="py-2">
                    <Link href="/profile" role="menuitem" onClick={() => setMenuOpen(false)} className={menuItemClass}>
                      <svg className="h-4 w-4 text-emerald" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
                      </svg>
                      My Profile
                    </Link>

                    <Link href="/settings" role="menuitem" onClick={() => setMenuOpen(false)} className={menuItemClass}>
                      <svg className="h-4 w-4 text-emerald" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <line x1="4" y1="6" x2="20" y2="6" /><line x1="4" y1="12" x2="20" y2="12" /><line x1="4" y1="18" x2="20" y2="18" />
                        <circle cx="9" cy="6" r="2" fill="white" /><circle cx="15" cy="12" r="2" fill="white" /><circle cx="8" cy="18" r="2" fill="white" />
                      </svg>
                      Settings
                    </Link>
                  </div>

                  <div className="border-t border-gray-100 pt-2">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false)
                        setConfirmOpen(true)
                      }}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-red-600 transition-colors hover:bg-red-50 focus:bg-red-50 focus:outline-none"
                    >
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5" /><path d="M21 12H9" />
                      </svg>
                      Log out
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          className="md:hidden rounded-lg p-2 text-white transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald/60"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle menu"
          aria-expanded={mobileOpen}
        >
          <Icon
            icon={mobileOpen ? "X" : "Menu"}
            className="h-6 w-6"
          />
        </button>
      </div>

      {/* Mobile navigation */}
      {mobileOpen && (
        <div
          className="mobile-nav-overlay active"
          onClick={closeMobileMenu}
        >
          <div
            className="mobile-nav-panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b border-gray-700">
              <div className="flex items-center gap-2">
                <Icon
                  icon="MapPin"
                  className="h-7 w-7 text-emerald"
                />
                <span className="text-2xl font-bold">
                  <span className="text-white">Task</span>
                  <span className="text-emerald">ZA</span>
                </span>
              </div>
            </div>

            <div className="py-4">
              {navLinks.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  className="block px-6 py-3 text-white hover:bg-navy-light transition-colors"
                  onClick={closeMobileMenu}
                >
                  {link.label}
                </Link>
              ))}
            </div>

            <div className="p-6 border-t border-gray-700">
              {!loading && !user && (
                <>
                  <Link
                    href="/signup"
                    className="w-full bg-emerald hover:bg-emerald-dark text-navy font-semibold py-3 rounded-full text-sm transition-colors mb-3 block text-center"
                    onClick={closeMobileMenu}
                  >
                    Sign Up
                  </Link>

                  <Link
                    href="/login"
                    className="w-full text-gray-300 hover:text-white font-medium py-3 text-sm transition-colors block text-center"
                    onClick={closeMobileMenu}
                  >
                    Login
                  </Link>
                </>
              )}

              {!loading && user && (
                <div className="space-y-2">
                  <div className="mb-3 flex items-center justify-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald text-sm font-bold text-navy">
                      {initial}
                    </span>
                    <div className="text-left">
                      <p className="text-sm font-semibold text-white">{displayName}</p>
                      <p className="text-xs text-gray-300">{roleLabel}</p>
                    </div>
                  </div>

                  <Link
                    href="/profile"
                    className="block w-full text-center text-white hover:text-emerald font-medium py-3 text-sm"
                    onClick={closeMobileMenu}
                  >
                    My Profile
                  </Link>

                  <Link
                    href="/settings"
                    className="block w-full text-center text-white hover:text-emerald font-medium py-3 text-sm"
                    onClick={closeMobileMenu}
                  >
                    Settings
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false)
                      setConfirmOpen(true)
                    }}
                    className="w-full rounded-full border border-red-400 py-3 text-sm font-semibold text-red-300 transition-colors hover:bg-red-500/10"
                  >
                    Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Logout confirmation */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-navy/60 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !loggingOut) setConfirmOpen(false)
          }}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-6 text-navy shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-title"
          >
            <h3
              id="logout-title"
              className="text-xl font-bold text-navy"
            >
              Log out of TaskZA?
            </h3>

            <p className="mt-2 text-sm text-gray-600">
              You&apos;ll need to sign in again to see your jobs and tasks.
            </p>

            {logoutError && (
              <p className="mt-2 text-sm text-red-600">
                {logoutError}
              </p>
            )}

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                autoFocus
                onClick={() => setConfirmOpen(false)}
                disabled={loggingOut}
                className="flex-1 rounded-full border-2 border-navy bg-white py-2.5 text-sm font-semibold text-navy transition-colors hover:bg-navy hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40 disabled:opacity-60"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="flex-1 rounded-full bg-red-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400 disabled:opacity-60"
              >
                {loggingOut ? "Logging out..." : "Log out"}
              </button>
            </div>
          </div>
        </div>
      )}
      <ActiveTaskBanner />
    </nav>
  )
}
