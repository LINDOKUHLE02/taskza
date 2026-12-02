/**
 * TaskZA Settings Page
 * Tabs: Profile (edit details + photo), Security (password), Notifications, Account (delete).
 * Reads the first tab from ?tab=profile|security|notifications|account.
 */

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useProfile } from "@/lib/useProfile";
import {
  AVATAR_MAX_BYTES, DEFAULT_NOTIFICATIONS, SA_CITIES, TASK_CATEGORIES,
  changePassword, requestAccountDeletion, saveProfile, uploadAvatar,
  type Notifications, type Profile,
} from "@/lib/profile";

type Tab = "profile" | "security" | "notifications" | "account";
const TABS: { id: Tab; label: string }[] = [
  { id: "profile", label: "Profile" },
  { id: "security", label: "Security" },
  { id: "notifications", label: "Notifications" },
  { id: "account", label: "Account" },
];

const inputClass =
  "block w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-navy placeholder:text-gray-400 focus:border-emerald focus:outline-none focus:ring-2 focus:ring-emerald/30";
const labelClass = "mb-1 block text-sm font-medium text-navy";
const primaryBtn =
  "rounded-full bg-emerald px-6 py-2.5 font-semibold text-navy shadow-md transition-colors hover:bg-emerald-dark disabled:cursor-not-allowed disabled:opacity-50";

type Notice = { type: "success" | "error"; text: string } | null;

function NoticeBanner({ notice }: { notice: Notice }) {
  if (!notice) return null;
  const cls = notice.type === "success" ? "border-emerald/40 bg-emerald/10 text-navy" : "border-red-200 bg-red-50 text-red-700";
  return <div role={notice.type === "error" ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-sm ${cls}`}>{notice.text}</div>;
}

function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-4">
      <div>
        <p className="font-medium text-navy">{label}</p>
        {description && <p className="text-sm text-gray-500">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald/60 ${checked ? "bg-emerald" : "bg-gray-300"}`}
      >
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${checked ? "left-[1.4rem]" : "left-0.5"}`} />
      </button>
    </div>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const { logout } = useAuth();
  const { user, userId, profile, avatarUrl, email, displayName, isTasker, loading, refresh } = useProfile();
  const [tab, setTab] = useState<Tab>("profile");

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab") as Tab | null;
    if (t && TABS.some((x) => x.id === t)) setTab(t);
  }, []);

  useEffect(() => {
    if (!loading && !user) router.replace("/login?redirect=/settings");
  }, [loading, user, router]);

  /* ---------- Profile form ---------- */
  const [form, setForm] = useState({ name: "", phone: "", city: "", suburb: "", bio: "", hourly_rate: "", is_available: true, skills: [] as string[] });
  const [seeded, setSeeded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [profileNotice, setProfileNotice] = useState<Notice>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (loading || seeded) return;
    setForm({
      name: profile?.name ?? "",
      phone: profile?.phone ?? "",
      city: profile?.city ?? "",
      suburb: profile?.suburb ?? "",
      bio: profile?.bio ?? "",
      hourly_rate: profile?.hourly_rate ? String(profile.hourly_rate) : "",
      is_available: profile?.is_available ?? true,
      skills: profile?.skills ?? [],
    });
    setSeeded(true);
  }, [loading, profile, seeded]);

  const dirty = useMemo(() => {
    const saved = {
      name: profile?.name ?? "", phone: profile?.phone ?? "", city: profile?.city ?? "", suburb: profile?.suburb ?? "",
      bio: profile?.bio ?? "", hourly_rate: profile?.hourly_rate ? String(profile.hourly_rate) : "",
      is_available: profile?.is_available ?? true, skills: profile?.skills ?? [],
    };
    return JSON.stringify(saved) !== JSON.stringify(form);
  }, [profile, form]);

  const toggleSkill = (s: string) =>
    setForm((f) => ({ ...f, skills: f.skills.includes(s) ? f.skills.filter((x) => x !== s) : [...f.skills, s] }));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    setProfileNotice(null);

    if (!form.name.trim()) return setProfileNotice({ type: "error", text: "Please enter your name." });
    if (form.phone && !/^(\+27|0)[0-9\s-]{8,12}$/.test(form.phone.trim()))
      return setProfileNotice({ type: "error", text: "Enter a South African phone number, for example 082 123 4567." });
    const rate = form.hourly_rate ? Number(form.hourly_rate) : null;
    if (isTasker && rate !== null && (Number.isNaN(rate) || rate < 0 || rate > 5000))
      return setProfileNotice({ type: "error", text: "Enter an hourly rate between R0 and R5000." });

    setSaving(true);
    try {
      const patch: Partial<Profile> = {
        name: form.name.trim(), phone: form.phone.trim() || null, city: form.city || null,
        suburb: form.suburb.trim() || null, bio: form.bio.trim() || null, email,
      };
      if (!profile) patch.account_type = isTasker ? "tasker" : "customer";
      if (isTasker) Object.assign(patch, { hourly_rate: rate, is_available: form.is_available, skills: form.skills });
      await saveProfile(userId, patch);
      await refresh();
      setProfileNotice({ type: "success", text: "Your profile has been saved." });
    } catch (err) {
      setProfileNotice({ type: "error", text: err instanceof Error ? `We couldn't save your profile: ${err.message}` : "We couldn't save your profile." });
    } finally {
      setSaving(false);
    }
  };

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !userId) return;
    setPhotoBusy(true);
    setProfileNotice(null);
    try {
      const path = await uploadAvatar(userId, file);
      await saveProfile(userId, { avatar_path: path, email });
      await refresh();
      setProfileNotice({ type: "success", text: "Photo updated." });
    } catch (err) {
      setProfileNotice({ type: "error", text: err instanceof Error ? err.message : "We couldn't upload that photo." });
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = async () => {
    if (!userId) return;
    setPhotoBusy(true);
    try {
      await saveProfile(userId, { avatar_path: null });
      await refresh();
      setProfileNotice({ type: "success", text: "Photo removed." });
    } catch (err) {
      setProfileNotice({ type: "error", text: err instanceof Error ? err.message : "We couldn't remove your photo." });
    } finally {
      setPhotoBusy(false);
    }
  };

  /* ---------- Security ---------- */
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwBusy, setPwBusy] = useState(false);
  const [pwNotice, setPwNotice] = useState<Notice>(null);

  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwNotice(null);
    if (pw.next.length < 8) return setPwNotice({ type: "error", text: "Your new password must be at least 8 characters." });
    if (pw.next !== pw.confirm) return setPwNotice({ type: "error", text: "The new passwords don't match." });
    if (pw.next === pw.current) return setPwNotice({ type: "error", text: "Choose a password different from your current one." });
    setPwBusy(true);
    try {
      await changePassword(email, pw.current, pw.next);
      setPw({ current: "", next: "", confirm: "" });
      setPwNotice({ type: "success", text: "Password changed. Use the new one next time you sign in." });
    } catch (err) {
      setPwNotice({ type: "error", text: err instanceof Error && err.message ? err.message : "We couldn't change your password. Check your current password and try again." });
    } finally {
      setPwBusy(false);
    }
  };

  /* ---------- Notifications (saved as you toggle) ---------- */
  const [notifs, setNotifs] = useState<Notifications>(DEFAULT_NOTIFICATIONS);
  const [notifNotice, setNotifNotice] = useState<Notice>(null);
  useEffect(() => { if (profile) setNotifs(profile.notifications); }, [profile]);

  const updateNotif = async (key: keyof Notifications, value: boolean) => {
    if (!userId) return;
    const next = { ...notifs, [key]: value };
    setNotifs(next);
    setNotifNotice(null);
    try {
      await saveProfile(userId, { notifications: next, email });
      setNotifNotice({ type: "success", text: "Preference saved." });
    } catch {
      setNotifs(notifs);
      setNotifNotice({ type: "error", text: "We couldn't save that preference. Try again." });
    }
  };

  /* ---------- Delete account ---------- */
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteNotice, setDeleteNotice] = useState<Notice>(null);

  const handleDelete = async () => {
    if (!userId) return;
    setDeleteBusy(true);
    setDeleteNotice(null);
    try {
      await requestAccountDeletion(userId);
      await logout();
      router.push("/");
    } catch (err) {
      setDeleteNotice({ type: "error", text: err instanceof Error ? err.message : "We couldn't process that request." });
      setDeleteBusy(false);
    }
  };

  if (loading) return <div className="mx-auto max-w-4xl p-6"><div className="h-96 animate-pulse rounded-3xl bg-gray-200" /></div>;
  if (!user) return null;

  const initial = displayName.charAt(0).toUpperCase();

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6 font-sans">
      <div>
        <h1 className="text-3xl font-bold text-navy">Settings</h1>
        <p className="mt-1 text-gray-600">Update your details, keep your account secure and choose what we email you.</p>
      </div>

      {/* Tabs */}
      <div role="tablist" aria-label="Settings sections" className="flex gap-1 overflow-x-auto rounded-full bg-gray-100 p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`whitespace-nowrap rounded-full px-5 py-2 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald/60 ${tab === t.id ? "bg-navy text-white shadow" : "text-navy hover:bg-white"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* PROFILE */}
      {tab === "profile" && (
        <form onSubmit={handleSaveProfile} className="space-y-6">
          <NoticeBanner notice={profileNotice} />

          <section className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
            <h2 className="text-xl font-bold text-navy">Photo</h2>
            <div className="mt-4 flex flex-wrap items-center gap-5">
              <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-emerald text-3xl font-bold text-navy">
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarUrl} alt="Your profile photo" className="h-full w-full object-cover" />
                ) : initial}
              </div>
              <div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={photoBusy} onClick={() => fileRef.current?.click()} className="rounded-full border-2 border-navy px-5 py-2 text-sm font-semibold text-navy transition-colors hover:bg-navy hover:text-white disabled:opacity-50">
                    {photoBusy ? "Working..." : avatarUrl ? "Change photo" : "Upload photo"}
                  </button>
                  {avatarUrl && (
                    <button type="button" disabled={photoBusy} onClick={removePhoto} className="rounded-full px-5 py-2 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50">Remove</button>
                  )}
                </div>
                <p className="mt-2 text-sm text-gray-500">JPG, PNG or WebP, up to {AVATAR_MAX_BYTES / 1024 / 1024} MB. {isTasker ? "A clear face photo builds trust with customers." : ""}</p>
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handlePhoto} />
              </div>
            </div>
          </section>

          <section className="space-y-5 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
            <h2 className="text-xl font-bold text-navy">Personal details</h2>
            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label htmlFor="name" className={labelClass}>Full name</label>
                <input id="name" autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} placeholder="Your full name" />
              </div>
              <div>
                <label htmlFor="phone" className={labelClass}>Phone number</label>
                <input id="phone" type="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputClass} placeholder="082 123 4567" />
              </div>
              <div>
                <label htmlFor="city" className={labelClass}>City</label>
                <select id="city" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className={inputClass}>
                  <option value="">Select your city</option>
                  {SA_CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="suburb" className={labelClass}>Suburb</label>
                <input id="suburb" value={form.suburb} onChange={(e) => setForm({ ...form, suburb: e.target.value })} className={inputClass} placeholder="For example Hatfield" />
              </div>
            </div>
            <div>
              <label htmlFor="email" className={labelClass}>Email address</label>
              <input id="email" value={email} readOnly className={`${inputClass} cursor-not-allowed bg-gray-50 text-gray-500`} />
              <p className="mt-1 text-sm text-gray-500">This is your sign-in email, so it can&apos;t be changed here.</p>
            </div>
            <div>
              <label htmlFor="bio" className={labelClass}>{isTasker ? "Bio" : "About you"}</label>
              <textarea id="bio" rows={4} maxLength={300} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className={inputClass}
                placeholder={isTasker ? "Tell customers about your experience and how you work" : "A short note for taskers"} />
              <p className="mt-1 text-right text-xs text-gray-500">{form.bio.length}/300</p>
            </div>
          </section>

          {isTasker && (
            <section className="space-y-5 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
              <h2 className="text-xl font-bold text-navy">Tasker details</h2>
              <fieldset>
                <legend className={labelClass}>Services you offer</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {TASK_CATEGORIES.map((c) => {
                    const on = form.skills.includes(c);
                    return (
                      <button key={c} type="button" aria-pressed={on} onClick={() => toggleSkill(c)}
                        className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald/60 ${on ? "border-emerald bg-emerald text-navy" : "border-gray-300 bg-white text-navy hover:border-emerald"}`}>
                        {c}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              <div className="max-w-xs">
                <label htmlFor="rate" className={labelClass}>Hourly rate (ZAR)</label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-gray-500">R</span>
                  <input id="rate" inputMode="numeric" value={form.hourly_rate} onChange={(e) => setForm({ ...form, hourly_rate: e.target.value.replace(/[^0-9.]/g, "") })} className={`${inputClass} pl-8`} placeholder="85" />
                </div>
              </div>
              <div className="divide-y divide-gray-100 border-t border-gray-100">
                <Toggle checked={form.is_available} onChange={(v) => setForm({ ...form, is_available: v })} label="Available for jobs" description="Turn this off to stop appearing as online while you take a break." />
              </div>
            </section>
          )}

          <div className="sticky bottom-4 flex items-center justify-between gap-4 rounded-full border border-gray-100 bg-white px-6 py-3 shadow-xl">
            <p className="text-sm text-gray-600">{dirty ? "You have unsaved changes." : "Everything is up to date."}</p>
            <button type="submit" disabled={saving || !dirty} className={primaryBtn}>{saving ? "Saving..." : "Save changes"}</button>
          </div>
        </form>
      )}

      {/* SECURITY */}
      {tab === "security" && (
        <form onSubmit={handlePassword} className="space-y-5 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
          <div>
            <h2 className="text-xl font-bold text-navy">Change password</h2>
            <p className="mt-1 text-sm text-gray-600">Use at least 8 characters. Avoid passwords you use on other sites.</p>
          </div>
          <NoticeBanner notice={pwNotice} />
          <div className="max-w-md space-y-5">
            <div>
              <label htmlFor="cur" className={labelClass}>Current password</label>
              <input id="cur" type="password" autoComplete="current-password" required value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label htmlFor="new" className={labelClass}>New password</label>
              <input id="new" type="password" autoComplete="new-password" required minLength={8} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label htmlFor="conf" className={labelClass}>Confirm new password</label>
              <input id="conf" type="password" autoComplete="new-password" required value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} className={inputClass} />
            </div>
            <button type="submit" disabled={pwBusy || !pw.current || !pw.next || !pw.confirm} className={primaryBtn}>{pwBusy ? "Updating..." : "Update password"}</button>
          </div>
        </form>
      )}

      {/* NOTIFICATIONS */}
      {tab === "notifications" && (
        <section className="space-y-2 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
          <h2 className="text-xl font-bold text-navy">Email notifications</h2>
          <p className="text-sm text-gray-600">Changes save as soon as you switch them.</p>
          <NoticeBanner notice={notifNotice} />
          <div className="divide-y divide-gray-100">
            <Toggle checked={notifs.task_updates} onChange={(v) => updateNotif("task_updates", v)} label={isTasker ? "Job updates" : "Task updates"} description={isTasker ? "Offers accepted, jobs assigned and payment confirmations." : "Offers received, tasker arrival and completion."} />
            {isTasker && <Toggle checked={notifs.job_alerts} onChange={(v) => updateNotif("job_alerts", v)} label="New job alerts" description="Be told when jobs that match your services are posted." />}
            <Toggle checked={notifs.marketing} onChange={(v) => updateNotif("marketing", v)} label="Tips and offers" description="Occasional news from TaskZA. You can switch this off any time." />
          </div>
        </section>
      )}

      {/* ACCOUNT */}
      {tab === "account" && (
        <section className="space-y-6">
          <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
            <h2 className="text-xl font-bold text-navy">Account</h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div><dt className="text-sm text-gray-500">Email</dt><dd className="font-medium text-navy">{email}</dd></div>
              <div><dt className="text-sm text-gray-500">Account type</dt><dd className="font-medium text-navy">{isTasker ? "Tasker" : "Customer"}</dd></div>
            </dl>
          </div>

          <div className="rounded-3xl border border-red-200 bg-white p-6 shadow-sm md:p-8">
            <h2 className="text-xl font-bold text-red-700">Delete account</h2>
            <p className="mt-2 max-w-prose text-sm text-gray-600">
              This signs you out and queues your account and personal details for permanent deletion. Active {isTasker ? "jobs" : "tasks"} should be finished or cancelled first.
            </p>
            <button type="button" onClick={() => { setDeleteText(""); setDeleteNotice(null); setDeleteOpen(true); }} className="mt-4 rounded-full border-2 border-red-600 px-6 py-2.5 font-semibold text-red-600 transition-colors hover:bg-red-600 hover:text-white">
              Delete my account
            </button>
          </div>
        </section>
      )}

      {deleteOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-navy/60 p-4 backdrop-blur-sm"
          onMouseDown={(e) => { if (e.target === e.currentTarget && !deleteBusy) setDeleteOpen(false); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="del-title" className="w-full max-w-md rounded-2xl bg-white p-6 text-navy shadow-2xl">
            <h3 id="del-title" className="text-xl font-bold">Delete your account?</h3>
            <p className="mt-2 text-sm text-gray-600">This can&apos;t be undone. Type <strong>DELETE</strong> to confirm.</p>
            <input value={deleteText} onChange={(e) => setDeleteText(e.target.value)} className={`${inputClass} mt-4`} aria-label="Type DELETE to confirm" autoFocus />
            <div className="mt-3"><NoticeBanner notice={deleteNotice} /></div>
            <div className="mt-5 flex gap-3">
              <button type="button" disabled={deleteBusy} onClick={() => setDeleteOpen(false)} className="flex-1 rounded-full border-2 border-navy bg-white py-2.5 text-sm font-semibold text-navy transition-colors hover:bg-navy hover:text-white disabled:opacity-60">Cancel</button>
              <button type="button" disabled={deleteBusy || deleteText !== "DELETE"} onClick={handleDelete} className="flex-1 rounded-full bg-red-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-50">
                {deleteBusy ? "Deleting..." : "Delete account"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
