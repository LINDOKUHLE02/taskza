/**
 * TaskZA Contact Page
 * Simple contact form. The submit handler is a stub: wire it to your
 * backend (e.g. an Appwrite function or an email API route) when ready.
 */

"use client";

import { useState } from "react";

const inputClass =
  "block w-full rounded border border-border bg-white px-4 py-2.5 text-text placeholder:text-text-secondary focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("General question");
  const [message, setMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSending(true);
    // TODO: send { name, email, topic, message } to your backend here.
    await new Promise((r) => setTimeout(r, 600));
    setIsSending(false);
    setSent(true);
  };

  return (
    <main className="bg-off-white font-sans">
      <section className="mx-auto grid max-w-6xl gap-12 px-6 py-16 md:grid-cols-5 md:py-24">
        <div className="md:col-span-2">
          <p className="mb-3 text-sm font-semibold text-emerald">Contact</p>
          <h1 className="text-4xl font-bold leading-tight text-navy">Talk to a real person.</h1>
          <p className="mt-5 text-lg text-gray-600">
            Questions about a task, a payment or becoming a tasker? Send us a message and we&apos;ll
            reply within one business day.
          </p>

          <dl className="mt-10 space-y-6">
            <div className="border-l-2 border-emerald pl-4">
              <dt className="text-sm text-gray-500">Email</dt>
              <dd className="font-semibold text-navy">support@taskza.co.za</dd>
            </div>
            <div className="border-l-2 border-emerald pl-4">
              <dt className="text-sm text-gray-500">Support hours</dt>
              <dd className="font-semibold text-navy">Monday to Saturday, 8:00 to 18:00</dd>
            </div>
            <div className="border-l-2 border-emerald pl-4">
              <dt className="text-sm text-gray-500">Based in</dt>
              <dd className="font-semibold text-navy">Pretoria, South Africa</dd>
            </div>
          </dl>
        </div>

        <div className="md:col-span-3">
          {sent ? (
            <div className="rounded-3xl bg-white p-10 shadow-xl" role="status">
              <h2 className="text-2xl font-bold text-navy">Message sent</h2>
              <p className="mt-2 text-gray-600">
                Thanks, {name || "there"}. We&apos;ll reply to {email} within one business day.
              </p>
              <button
                type="button"
                onClick={() => { setSent(false); setMessage(""); }}
                className="mt-6 rounded-full border border-navy/20 px-6 py-2.5 font-semibold text-navy transition-colors hover:bg-off-white"
              >
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5 rounded-3xl bg-white p-8 shadow-xl md:p-10">
              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label htmlFor="name" className="mb-1 block text-sm font-medium text-navy">Name</label>
                  <input id="name" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} placeholder="Your name" />
                </div>
                <div>
                  <label htmlFor="email" className="mb-1 block text-sm font-medium text-navy">Email address</label>
                  <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} placeholder="you@example.com" />
                </div>
              </div>

              <div>
                <label htmlFor="topic" className="mb-1 block text-sm font-medium text-navy">What is this about?</label>
                <select id="topic" value={topic} onChange={(e) => setTopic(e.target.value)} className={inputClass}>
                  <option>General question</option>
                  <option>A task I posted</option>
                  <option>Payments</option>
                  <option>Becoming a tasker</option>
                  <option>Report a problem</option>
                </select>
              </div>

              <div>
                <label htmlFor="message" className="mb-1 block text-sm font-medium text-navy">Message</label>
                <textarea id="message" required rows={6} value={message} onChange={(e) => setMessage(e.target.value)} className={inputClass} placeholder="Tell us how we can help" />
              </div>

              <button
                type="submit"
                disabled={isSending}
                className="w-full rounded-full bg-emerald py-3 font-semibold text-navy shadow-md transition-colors hover:bg-emerald-dark disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSending ? "Sending..." : "Send message"}
              </button>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
