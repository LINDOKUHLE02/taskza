"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { supabaseBrowser } from "@/lib/supabase";

const provinces = ["Eastern Cape","Free State","Gauteng","KwaZulu-Natal","Limpopo","Mpumalanga","Northern Cape","North West","Western Cape"];

export default function CompleteProfilePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [province, setProvince] = useState("");
  const [city, setCity] = useState("");
  const [employment, setEmployment] = useState("");
  const [intent, setIntent] = useState("");
  const [discovery, setDiscovery] = useState("");
  const [other, setOther] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading) return <div className="p-8 text-center">Loading...</div>;
  if (!user) { if (typeof window !== "undefined") router.push("/login?redirect=/complete-profile"); return null; }

  const next = () => setStep((s) => Math.min(s + 1, 4));
  const back = () => setStep((s) => Math.max(s - 1, 1));
  const finish = async () => {
    if (!user?.id) return;
    setSaving(true); setError(null);
    const { error: err } = await supabaseBrowser.auth.updateUser({
      data: { profile_completed: true, province, city, employment: employment || null, intent: intent || null, discovery: discovery || null, discovery_other: other || null },
    });
    if (err) setError(err.message); else router.push("/");
    setSaving(false);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-off-white font-sans px-4">
      <div className="w-full max-w-lg space-y-6 rounded-2xl bg-white p-8 shadow-xl">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-navy">Complete your profile</h1>
          <p className="text-sm text-gray-600 mt-1">Step {step} of 4</p>
        </div>
        {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="font-semibold text-navy">Location</h2>
            <p className="text-xs text-gray-500">Helps TaskZA show relevant local services.</p>
            <div>
              <label className="block text-sm font-medium text-navy mb-1">Province</label>
              <select value={province} onChange={(e) => setProvince(e.target.value)} required className="w-full rounded border border-border px-4 py-2.5">
                <option value="">Select province</option>
                {provinces.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-navy mb-1">City / town</label>
              <input value={city} onChange={(e) => setCity(e.target.value)} required className="w-full rounded border border-border px-4 py-2.5" />
            </div>
            <button onClick={next} disabled={!province || !city} className="w-full rounded-full bg-emerald py-2.5 font-semibold text-navy disabled:opacity-60">Continue</button>
          </div>
        )}
        {step === 2 && (
          <div className="space-y-4">
            <h2 className="font-semibold text-navy">About you (optional)</h2>
            <div>
              <label className="block text-sm font-medium text-navy mb-1">Employment status</label>
              <select value={employment} onChange={(e) => setEmployment(e.target.value)} className="w-full rounded border border-border px-4 py-2.5">
                <option value="">Skip</option>
                <option>Employed full-time</option>
                <option>Employed part-time</option>
                <option>Self-employed</option>
                <option>Student</option>
                <option>Unemployed</option>
                <option>Prefer not to say</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-navy mb-1">What will you use TaskZA for?</label>
              <select value={intent} onChange={(e) => setIntent(e.target.value)} className="w-full rounded border border-border px-4 py-2.5">
                <option value="">Skip</option>
                <option>Find and book services</option>
                <option>Earn money by completing tasks</option>
                <option>Both</option>
                <option>Just exploring for now</option>
              </select>
            </div>
            <div className="flex gap-2">
              <button onClick={back} className="flex-1 rounded-full border border-gray-300 py-2.5 font-medium">Back</button>
              <button onClick={next} className="flex-1 rounded-full bg-emerald py-2.5 font-semibold text-navy">Continue</button>
            </div>
          </div>
        )}
        {step === 3 && (
          <div className="space-y-4">
            <h2 className="font-semibold text-navy">How did you hear about us? (optional)</h2>
            <div>
              <label className="block text-sm font-medium text-navy mb-1">Source</label>
              <select value={discovery} onChange={(e) => setDiscovery(e.target.value)} className="w-full rounded border border-border px-4 py-2.5">
                <option value="">Skip</option>
                <option>Friend or family</option>
                <option>Social media</option>
                <option>Google or another search engine</option>
                <option>Advertisement</option>
                <option>Referral</option>
                <option>Other</option>
                <option>Prefer not to say</option>
              </select>
            </div>
            {discovery === "Other" && (
              <div>
                <label className="block text-sm font-medium text-navy mb-1">Tell us more</label>
                <input value={other} onChange={(e) => setOther(e.target.value)} className="w-full rounded border border-border px-4 py-2.5" />
              </div>
            )}
            <div className="flex gap-2">
              <button onClick={back} className="flex-1 rounded-full border border-gray-300 py-2.5 font-medium">Back</button>
              <button onClick={next} className="flex-1 rounded-full bg-emerald py-2.5 font-semibold text-navy">Continue</button>
            </div>
          </div>
        )}
        {step === 4 && (
          <div className="space-y-4">
            <h2 className="font-semibold text-navy">Review</h2>
            <ul className="text-sm text-gray-700 space-y-1">
              <li><strong>Province:</strong> {province}</li>
              <li><strong>City:</strong> {city}</li>
              <li><strong>Employment:</strong> {employment || "Skipped"}</li>
              <li><strong>Intent:</strong> {intent || "Skipped"}</li>
              <li><strong>Discovery:</strong> {discovery || "Skipped"}{discovery === "Other" && other ? ` (${other})` : ""}</li>
            </ul>
            <p className="text-xs text-gray-500">Your information manages your account and improves your experience. Optional questions may be skipped. You can change these later.</p>
            <div className="flex gap-2">
              <button onClick={back} className="flex-1 rounded-full border border-gray-300 py-2.5 font-medium">Back</button>
              <button onClick={finish} disabled={saving} className="flex-1 rounded-full bg-emerald py-2.5 font-semibold text-navy disabled:opacity-60">
                {saving ? "Saving..." : "Complete My Profile"}
              </button>
            </div>
          </div>
        )}
        <div className="text-center text-sm">
          <Link href="/" className="text-emerald hover:underline">Back to homepage</Link>
        </div>
      </div>
    </div>
  );
}
