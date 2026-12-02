/**
 * TaskZA Services Page
 * Lists every task category with a starting price.
 * Taskers cannot post tasks, so they see "browse jobs" instead of "post a task".
 */

"use client";

import Link from "next/link";
import { useRole } from "@/lib/useRole";

const services = [
  { name: "Parcel Pickup", desc: "Collect and deliver parcels and packages quickly.", price: "R70", note: "Same-day available" },
  { name: "Shopping", desc: "Groceries or specific items bought and brought to you.", price: "R80", note: "Receipts included" },
  { name: "Queue Standing", desc: "Skip the wait at Home Affairs, banks and clinics.", price: "R100", note: "Priced per hour" },
  { name: "Document Delivery", desc: "Important papers moved safely from A to B.", price: "R50", note: "Signed on delivery" },
  { name: "Car Errands", desc: "Fuel, car wash, licence disc or maintenance runs.", price: "R120", note: "Keys handled with care" },
  { name: "Household Help", desc: "Cleaning, organising and small home tasks.", price: "R60", note: "Priced per hour" },
  { name: "Pharmacy Pickup", desc: "Collect medication from your pharmacy or clinic.", price: "R40", note: "ID check on handover" },
  { name: "Pet Errands", desc: "Vet visits, dog walking and grooming drop-offs.", price: "R80", note: "Animal-friendly taskers" },
];

export default function ServicesPage() {
  const isTasker = useRole() === "tasker";

  return (
    <main className="bg-off-white font-sans">
      {/* Hero */}
      <section className="mx-auto max-w-6xl px-6 pb-12 pt-16 md:pt-24">
        <p className="mb-3 text-sm font-semibold text-emerald">Services</p>
        <h1 className="max-w-3xl text-4xl font-bold leading-tight text-navy md:text-5xl">
          Whatever is on your list, there&apos;s a tasker for it.
        </h1>
        <p className="mt-5 max-w-xl text-lg text-gray-600">
          {isTasker
            ? "These are the categories customers book on TaskZA. Prices show what customers typically start at, so you know what kind of work to look for."
            : "Pick a category, set your budget and get matched with a verified tasker near you. Prices start low and you always see the full cost before you confirm."}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/" className="rounded-full bg-emerald px-6 py-3 font-semibold text-navy shadow-md transition-colors hover:bg-emerald-dark">
            {isTasker ? "Browse available jobs" : "Post a task"}
          </Link>
          <Link href="/how-it-works" className="rounded-full border border-navy/20 px-6 py-3 font-semibold text-navy transition-colors hover:bg-white">
            See how it works
          </Link>
        </div>
      </section>

      {/* Service list */}
      <section className="mx-auto max-w-6xl px-6 pb-16">
        <ul className="divide-y divide-navy/10 overflow-hidden rounded-3xl bg-white shadow-xl">
          {services.map((s) => (
            <li
              key={s.name}
              className="flex flex-col gap-3 px-6 py-6 transition-colors hover:bg-emerald/5 md:flex-row md:items-center md:justify-between md:px-10"
            >
              <div className="md:w-1/3">
                <h2 className="text-xl font-bold text-navy">{s.name}</h2>
                <p className="mt-1 text-sm text-gray-500">{s.note}</p>
              </div>
              <p className="text-gray-600 md:w-1/3">{s.desc}</p>
              <p className="text-navy md:w-1/6 md:text-right">
                <span className="text-sm text-gray-500">From </span>
                <span className="text-2xl font-bold">{s.price}</span>
              </p>
            </li>
          ))}
        </ul>

        <div className="mt-6 flex flex-col gap-2 rounded-3xl bg-navy p-8 text-white md:flex-row md:items-center md:justify-between md:p-10">
          <div>
            <h2 className="text-2xl font-bold">
              {isTasker ? "Custom tasks are open to you too" : "Something we haven\u2019t listed?"}
            </h2>
            <p className="mt-1 text-white/70">
              {isTasker
                ? "Customers post one-off requests that don\u2019t fit a category. Send an offer on the ones you can do."
                : "Post a custom task and taskers will send you offers."}
            </p>
          </div>
          <Link href="/" className="mt-4 w-fit rounded-full bg-emerald px-6 py-3 font-semibold text-navy transition-colors hover:bg-emerald-dark md:mt-0">
            {isTasker ? "Find jobs" : "Post a custom task"}
          </Link>
        </div>
      </section>
    </main>
  );
}
