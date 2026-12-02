
"use client"

import Link from "next/link"
import { Icon } from "../ui/Icon"

const footerSections = [
  {
    title: "Explore",
    links: [
      { label: "Home", href: "/" },
      { label: "Services", href: "/services" },
      { label: "How It Works", href: "/how-it-works" },
      { label: "Contact Us", href: "/contact" },
    ],
  },
  {
    title: "Popular Services",
    links: [
      { label: "Parcel Pickup", href: "/services" },
      { label: "Shopping", href: "/services" },
      { label: "Queue Standing", href: "/services" },
      { label: "Document Delivery", href: "/services" },
      { label: "Car Errands", href: "/services" },
      { label: "Household Help", href: "/services" },
      { label: "Pharmacy Pickup", href: "/services" },
      { label: "Pet Errands", href: "/services" },
    ],
  },
  {
    title: "Support",
    links: [
      { label: "Help Center", href: "/help" },
      { label: "Safety Information", href: "/safety" },
      { label: "Terms of Service", href: "/terms" },
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Contact Support", href: "/contact" },
    ],
  },
]

export const Footer = () => {
  return (
    <footer className="bg-[#101B32] text-white">
      <div className="container mx-auto px-4 pt-16 pb-8">

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-12 pb-14">

          {/* Brand */}
          <div className="lg:col-span-2">
            <Link href="/" className="inline-flex items-center gap-2 mb-5">
              <div className="h-11 w-11 rounded-xl bg-emerald-500 flex items-center justify-center">
                <Icon icon="MapPin" className="h-6 w-6 text-white" />
              </div>

              <span className="text-3xl font-extrabold tracking-tight">
                Task<span className="text-emerald-400">ZA</span>
              </span>
            </Link>

            <h3 className="text-xl font-bold mb-3">
              Your errands. Handled.
            </h3>

            <p className="text-gray-400 text-sm leading-7 max-w-sm">
              Life gets busy. TaskZA connects you with reliable people
              who can help you get things done, saving you time for
              what matters most.
            </p>

            <div className="flex items-center gap-2 mt-6 text-sm text-gray-400">
              <Icon icon="MapPin" className="h-4 w-4 text-emerald-400" />
              <span>Made for South Africa</span>
            </div>
          </div>

          {/* Navigation */}
          {footerSections.map((section) => (
            <div key={section.title}>
              <h4 className="font-bold text-white mb-5">
                {section.title}
              </h4>

              <ul className="space-y-3">
                {section.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-sm text-gray-400 hover:text-emerald-400 transition-colors duration-200"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom section */}
        <div className="border-t border-white/10 pt-7 flex flex-col md:flex-row justify-between items-center gap-4">

          <p className="text-sm text-gray-500">
            © {new Date().getFullYear()} TaskZA. All rights reserved.
          </p>

          <div className="flex items-center gap-2 text-sm text-gray-400">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Connecting people. Getting things done.
          </div>

        </div>
      </div>
    </footer>
  )
}
