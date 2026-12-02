"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { supabaseBrowser } from "@/lib/supabase";
import { categories } from "@/data/categories";

const STEPS = ["About you", "Skills & services", "Education & experience", "Review & submit"];
const QUALITY_OPTIONS = ["Reliable", "Friendly", "Careful", "Good at following instructions", "Good with people", "Practical and hands-on", "Organised", "Willing to learn"];
const SKILL_OPTIONS: Record<string, string[]> = {
  "parcel-pickup": ["Collecting parcels", "Delivering parcels", "Handling fragile items"],
  shopping: ["Grocery shopping", "Price comparison", "Handling payments"],
  "queue-standing": ["Standing in queues", "Collecting tickets", "Waiting patiently"],
  "document-delivery": ["Document handling", "Confidential delivery", "Signature collection"],
  "car-errands": ["Fuel runs", "Car wash", "Maintenance errands"],
  "household-help": ["Cleaning", "Organising", "Basic home tasks"],
  "pharmacy-pickup": ["Collecting medication", "Following instructions", "Discreet handling"],
  "pet-errands": ["Pet walking", "Vet visits", "Pet grooming errands"],
  "custom-tasks": ["General errands", "Following instructions", "Problem solving"],
};

type EducationState = {
  level?: string;
  gradeCompleted?: string;
  matricStatus?: string;
  tradeAreas?: string[];
  tradeStatus?: string;
  tradeOther?: string;
  trainingAreas?: string[];
  trainingOther?: string;
  provider?: string;
  qualificationType?: string;
  institution?: string;
  qualification?: string;
  courses?: string;
  other?: string;
  [key: string]: string | string[] | undefined;
};

export default function TaskerActivatePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState<string>("Not submitted");
  const currentLevel = education.level ?? "";

  const [intro, setIntro] = useState("");
  const [why, setWhy] = useState("");
  const [province, setProvince] = useState("");
  const [city, setCity] = useState("");
  const [qualities, setQualities] = useState<string[]>([]);
  const [customQualities, setCustomQualities] = useState<string[]>([]);
  const [customQuality, setCustomQuality] = useState("");
  const [showCustomQuality, setShowCustomQuality] = useState(false);
  const [languages, setLanguages] = useState("");
  const [selectedCats, setSelectedCats] = useState<string[]>([]);
  const [skillsByCategory, setSkillsByCategory] = useState<Record<string, string[]>>({});
  const [otherSkills, setOtherSkills] = useState<Record<string, string>>({});
  const [noneSkills, setNoneSkills] = useState(false);
  const [availabilityType, setAvailabilityType] = useState("flexible");
  const [availabilityDays, setAvailabilityDays] = useState<string[]>([]);
  const [availabilityStart, setAvailabilityStart] = useState("08:00");
  const [availabilityEnd, setAvailabilityEnd] = useState("17:00");
  const [education, setEducation] = useState<EducationState>({ level: "" });
  const [reliable, setReliable] = useState("");
  const [communication, setCommunication] = useState("");
  const [safety, setSafety] = useState("");

  useEffect(() => {
    if (!loading && !user) router.push("/login?redirect=/tasker/activate");
  }, [loading, user, router]);

  useEffect(() => {
    if (!user?.id) return;
    (async () => {
      const { data } = await supabaseBrowser
        .from("tasker_profiles")
        .select("user_id, city, province, approved, approval_status, intro, languages, application_data")
        .or(`user_id.eq.${user.id},id.eq.${user.id}`)
        .maybeSingle();
      if (data) {
        if (data.city) setCity(data.city);
        if (data.province) setProvince(data.province);
        if (data.intro) setIntro(data.intro);
        if (Array.isArray(data.languages)) setLanguages(data.languages.join(", "));
        const ad = (data.application_data || {}) as Record<string, unknown>;
        if (Array.isArray(ad.qualities)) {
          const nextQualities = ad.qualities.filter((q): q is string => typeof q === "string");
          setQualities(nextQualities);
          setCustomQualities(nextQualities.filter((q: string) => !QUALITY_OPTIONS.includes(q)));
        }
        if (typeof ad.why === "string") setWhy(ad.why);
        if (Array.isArray(ad.selectedCats)) setSelectedCats(ad.selectedCats.filter((cat): cat is string => typeof cat === "string"));
        if (ad.skillsByCategory && typeof ad.skillsByCategory === "object") setSkillsByCategory(ad.skillsByCategory as Record<string, string[]>);
        if (ad.otherSkills && typeof ad.otherSkills === "object") setOtherSkills(ad.otherSkills as Record<string, string>);
        if (typeof ad.noneSkills === "boolean") setNoneSkills(ad.noneSkills);
        const availability = ad.availability && typeof ad.availability === "object" ? ad.availability as Record<string, unknown> : null;
        if (availability) {
          if (typeof availability.type === "string") setAvailabilityType(availability.type);
          if (Array.isArray(availability.days)) setAvailabilityDays(availability.days.filter((day): day is string => typeof day === "string"));
          if (typeof availability.startTime === "string") setAvailabilityStart(availability.startTime);
          if (typeof availability.endTime === "string") setAvailabilityEnd(availability.endTime);
        }
        if (ad.education && typeof ad.education === "object") setEducation(ad.education as EducationState);
        if (typeof ad.reliable === "string") setReliable(ad.reliable);
        if (typeof ad.communication === "string") setCommunication(ad.communication);
        if (typeof ad.safety === "string") setSafety(ad.safety);
        const approved = data.approved === true;
        const s = data.approval_status || (approved ? "approved" : "pending");
        setStatus(approved ? "Approved" : s === "pending" ? "Pending approval" : s);
        if (s === "pending") setDone(true);
      }
    })();
  }, [user]);

  const toggle = (arr: string[], setArr: (v: string[]) => void, val: string) =>
    setArr(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  const toggleCat = (id: string) =>
    setSelectedCats((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const submit = async () => {
    if (!user?.id || !city || !province) { setError("Province and city are required."); return; }
    setSaving(true);
    setError(null);
    const payload = {
      user_id: user.id,
      city,
      province,
      intro,
      languages: languages.split(",").map((s) => s.trim()).filter(Boolean),
      application_data: {
        qualities,
        why,
        selectedCats,
        skillsByCategory,
        otherSkills,
        noneSkills,
        availability: {
          type: availabilityType,
          days: availabilityDays,
          startTime: availabilityType === "custom" ? availabilityStart : null,
          endTime: availabilityType === "custom" ? availabilityEnd : null,
        },
        education,
        reliable,
        communication,
        safety,
      },
    };
    const { error: err } = await supabaseBrowser
      .from("tasker_profiles")
      .upsert(payload, { onConflict: "user_id" });
    if (err) setError(err.message);
    else { setDone(true); setEditing(false); setStatus("Pending approval"); }
    setSaving(false);
  };

  if (loading) return <div className="p-8">Loading...</div>;

  return (
    <div className="flex min-h-screen items-center justify-center bg-off-white font-sans p-4">
      <div className="w-full max-w-2xl space-y-6 rounded-2xl bg-white p-8 shadow-xl">
        <h1 className="text-2xl font-bold text-navy text-center">Become a Tasker</h1>
        <div className="text-center text-sm"><span className="font-medium">Status:</span> {status}</div>
        <div className="flex gap-1">
          {STEPS.map((s, i) => (
            <button type="button" key={s} onClick={() => setStep(i)} className={`h-2 flex-1 rounded ${i <= step ? "bg-emerald" : "bg-gray-200"}`} />
          ))}
        </div>
        <p className="text-xs text-gray-500 text-center">{STEPS[step]}</p>

        {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

        {done && !editing ? (
          <div className="text-center space-y-2">
            <div className="text-emerald font-semibold">Tasker profile saved. Pending approval.</div>
            <p className="text-xs text-gray-500">Your application must be reviewed before you can accept jobs.</p>
            <button type="button" onClick={() => setEditing(true)} className="rounded-full border border-gray-300 px-4 py-2 font-medium">Edit application</button>
          </div>
        ) : (
          <>
EOF
            {step === 0 && (
              <div className="space-y-4">
                <p className="text-sm font-medium text-navy">What describes you? (select all that apply)</p>
                <div className="flex flex-wrap gap-2">
                  {QUALITY_OPTIONS.map((q) => (
                    <button type="button" key={q} onClick={() => toggle(qualities, setQualities, q)}
                      className={`rounded-full px-3 py-1.5 text-sm border ${qualities.includes(q) ? "bg-emerald text-navy border-emerald" : "bg-white text-navy border-gray-300"}`}>
                      {q}
                    </button>
                  ))}
                  {customQualities.map((q) => (
                    <span key={q} className={`rounded-full px-3 py-1.5 text-sm border inline-flex items-center gap-1 ${qualities.includes(q) ? "bg-emerald text-navy border-emerald" : "bg-white text-navy border-gray-300"}`}>
                      <button type="button" onClick={() => toggle(qualities, setQualities, q)}>{q}</button>
                      <button type="button" aria-label={`Remove custom quality: ${q}`} onClick={(e) => { e.stopPropagation(); setCustomQualities((prev) => prev.filter((x) => x !== q)); setQualities((prev) => prev.filter((x) => x !== q)); }} className="text-xs font-bold">×</button>
                    </span>
                  ))}
                  <button type="button" onClick={() => setShowCustomQuality((v) => !v)} className="rounded-full px-3 py-1.5 text-sm border bg-white text-navy border-gray-300">Add your own</button>
                </div>
                {showCustomQuality && (
                  <div className="flex gap-2">
                    <input value={customQuality} onChange={(e) => setCustomQuality(e.target.value)} placeholder="Custom quality" className="flex-1 rounded border border-border px-4 py-2.5" />
                    <button type="button" onClick={() => {
                      const v = customQuality.trim();
                      if (!v) return;
                      if (qualities.some((q) => q.toLowerCase() === v.toLowerCase())) {
                        // select existing
                        if (!qualities.includes(v)) setQualities([...qualities, v]);
                        setCustomQuality("");
                        setShowCustomQuality(false);
                        return;
                      }
                      setCustomQualities((prev) => [...prev, v]);
                      setQualities([...qualities, v]);
                      setCustomQuality("");
                      setShowCustomQuality(false);
                    }} className="rounded-full bg-emerald px-4 py-2 font-semibold text-navy">Add</button>
                    <button type="button" onClick={() => { setCustomQuality(""); setShowCustomQuality(false); }} className="rounded-full border border-gray-300 px-4 py-2 font-medium">Cancel</button>
                  </div>
                )}
                <textarea placeholder="Optional short introduction (not required)" value={intro} onChange={(e) => setIntro(e.target.value)} className="w-full rounded border border-border px-4 py-2.5" rows={2} />
                <label className="text-sm font-medium text-navy">Province</label>
            <select value={province} onChange={(e) => setProvince(e.target.value)} required className="w-full rounded border border-border px-4 py-2.5">
              <option value="">Select province</option>
              {["Eastern Cape","Free State","Gauteng","KwaZulu-Natal","Limpopo","Mpumalanga","North West","Northern Cape","Western Cape"].map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
                <input placeholder="City / town" value={city} onChange={(e) => setCity(e.target.value)} required className="w-full rounded border border-border px-4 py-2.5" />
                <label className="text-sm font-medium text-navy">Languages spoken</label>
            <details className="w-full rounded border border-border px-4 py-2.5">
              <summary className="cursor-pointer">Select languages ({languages.split(",").filter(Boolean).length})</summary>
              <div className="mt-2 space-y-1">
                {["isiZulu","isiXhosa","Afrikaans","English","Sepedi","Setswana","Sesotho","Xitsonga","siSwati","Tshivenda","isiNdebele"].map((l) => {
                  const sel = languages.split(",").map((s) => s.trim()).filter(Boolean);
                  const checked = sel.includes(l);
                  return (
                    <label key={l} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={checked} onChange={() => {
                        const next = checked ? sel.filter((x) => x !== l) : [...sel, l];
                        setLanguages(next.join(","));
                      }} />
                      {l}
                    </label>
                  );
                })}
              </div>
            </details>
              </div>
            )}
            {step === 1 && (
              <div className="space-y-4">
                <p className="text-sm font-medium text-navy">Which services can you do?</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {categories.map((c) => (
                    <button type="button" key={c.id} onClick={() => toggleCat(c.id)}
                      className={`rounded-xl border p-3 text-left ${selectedCats.includes(c.id) ? "bg-emerald/20 border-emerald" : "bg-white border-gray-300"}`}>
                      <div className="font-medium text-navy">{c.title}</div>
                      <div className="text-xs text-gray-500">{c.description}</div>
                    </button>
                  ))}
                </div>
                {selectedCats.map((catId) => {
                  const cat = categories.find((c) => c.id === catId);
                  const opts = SKILL_OPTIONS[catId] || [];
                  const sel = skillsByCategory[catId] || [];
                  return (
                    <div key={catId} className="space-y-2 border-t pt-3">
                      <p className="text-sm font-medium text-navy">{cat?.title} skills</p>
                      <div className="flex flex-wrap gap-2">
                        {opts.map((sk) => (
                          <button type="button" key={sk} onClick={() => {
                            const next = sel.includes(sk) ? sel.filter((x) => x !== sk) : [...sel, sk];
                            setSkillsByCategory({ ...skillsByCategory, [catId]: next });
                          }}
                            className={`rounded-full px-3 py-1.5 text-sm border ${sel.includes(sk) ? "bg-emerald text-navy border-emerald" : "bg-white text-navy border-gray-300"}`}>
                            {sk}
                          </button>
                        ))}
                        <button type="button" onClick={() => {
                          setOtherSkills({ ...otherSkills, [catId]: otherSkills[catId] ? "" : "" });
                        }}
                          className={`rounded-full px-3 py-1.5 text-sm border ${otherSkills[catId] ? "bg-emerald text-navy border-emerald" : "bg-white text-navy border-gray-300"}`}>
                          Other skill
                        </button>
                      </div>
                      {otherSkills[catId] !== undefined && otherSkills[catId] !== "" && (
                        <input placeholder="Custom skill" value={otherSkills[catId]} onChange={(e) => setOtherSkills({ ...otherSkills, [catId]: e.target.value })} className="w-full rounded border border-border px-4 py-2.5" />
                      )}
                    </div>
                  );
                })}
                <div className="space-y-2 border-t pt-3">
                  <p className="text-sm font-medium text-navy">Availability</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { v: "all-day", l: "All day", d: "Available throughout the day (not 24 hours)" },
                      { v: "morning", l: "Morning", d: "06:00-12:00" },
                      { v: "afternoon", l: "Afternoon", d: "12:00-17:00" },
                      { v: "evening", l: "Evening", d: "17:00-21:00" },
                      { v: "custom", l: "Custom hours", d: "Choose your own times" },
                      { v: "flexible", l: "Flexible / varies", d: "Varies by day" },
                    ].map((o) => (
                      <button type="button" key={o.v} onClick={() => setAvailabilityType(o.v)}
                        className={`rounded-xl border p-2 text-left text-sm ${availabilityType === o.v ? "bg-emerald/20 border-emerald" : "bg-white border-gray-300"}`}>
                        <div className="font-medium text-navy">{o.l}</div>
                        <div className="text-xs text-gray-500">{o.d}</div>
                      </button>
                    ))}
                  </div>
                  {availabilityType === "custom" && (
                    <div className="flex gap-2">
                      <input type="time" value={availabilityStart} onChange={(e) => setAvailabilityStart(e.target.value)} className="rounded border border-border px-3 py-2" />
                      <input type="time" value={availabilityEnd} onChange={(e) => setAvailabilityEnd(e.target.value)} className="rounded border border-border px-3 py-2" />
                    </div>
                  )}
                  <div className="flex gap-2 text-xs">
                    <button type="button" onClick={() => setAvailabilityDays(["monday","tuesday","wednesday","thursday","friday"])} className="underline">Weekdays</button>
                    <button type="button" onClick={() => setAvailabilityDays(["saturday","sunday"])} className="underline">Weekend</button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {["monday","tuesday","wednesday","thursday","friday","saturday","sunday"].map((d) => (
                      <label key={d} className="flex items-center gap-1 text-sm">
                        <input type="checkbox" checked={availabilityDays.includes(d)} onChange={() => setAvailabilityDays((prev) => prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d])} />
                        {d}
                      </label>
                    ))}
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={noneSkills} onChange={(e) => setNoneSkills(e.target.checked)} />
                  None of these
                </label>
              </div>
              </div>

              </div>

            )}
            {step === 2 && (
              <div className="space-y-4">
                <p className="text-sm font-medium text-navy">What is the highest level of education you reached?</p>
                <p className="text-xs text-gray-500">Select the highest grade or qualification you reached, even if you did not complete it.</p>
                <div className="grid grid-cols-2 gap-2">
                  {["No formal schooling","Grade 1-8","Grade 9","Grade 10","Grade 11","Matric / Grade 12","TVET / College","University","Apprenticeship / Trade qualification","Short course / Training","Other","Prefer not to say"].map((lvl) => (
                    <button type="button" key={lvl} onClick={() => setEducation(education.level === lvl ? {} : { level: lvl })}
                      className={`rounded-xl border p-2 text-left text-sm ${education.level === lvl ? "bg-emerald/20 border-emerald" : "bg-white border-gray-300"}`}>
                      {lvl}
                    </button>
                  ))}
                </div>
                {["Grade 1-8","Grade 9","Grade 10","Grade 11"].includes(education.level) && (
                  <>
                    <p className="text-sm font-medium text-navy">Did you complete this grade?</p>
                    <div className="flex flex-wrap gap-2">
                      {["Yes, completed this grade","No, did not complete this grade","Prefer not to say"].map((s) => (
                        <button type="button" key={s} onClick={() => setEducation({ ...education, gradeCompleted: s })}
                          className={`rounded-full px-3 py-1.5 text-sm border ${education.gradeCompleted === s ? "bg-emerald text-navy border-emerald" : "bg-white text-navy border-gray-300"}`}>{s}</button>
                      ))}
                    </div>
                  </>
                )}
                {education.level === "Matric / Grade 12" && (
                  <div className="flex flex-wrap gap-2">
                    {["Yes, completed Matric (National Senior Certificate)","No, did not complete Matric","Currently studying / completing Grade 12","Prefer not to say"].map((s) => (
                      <button type="button" key={s} onClick={() => setEducation({ ...education, matricStatus: s })}
                        className={`rounded-full px-3 py-1.5 text-sm border ${education.matricStatus === s ? "bg-emerald text-navy border-emerald" : "bg-white text-navy border-gray-300"}`}>{s}</button>
                    ))}
                  </div>
                )}
                {education.level === "Apprenticeship / Trade qualification" && (
                  <>
                    <p className="text-sm font-medium text-navy">Trade areas</p>
                    <div className="flex flex-wrap gap-2">
                      {["Electrical","Plumbing","Mechanical","Welding","Automotive","Construction","Other"].map((t) => {
                        const sel = education.tradeAreas || [];
                        return (
                          <button type="button" key={t} onClick={() => setEducation({ ...education, tradeAreas: sel.includes(t) ? sel.filter((x: string) => x !== t) : [...sel, t] })}
                            className={`rounded-full px-3 py-1.5 text-sm border ${sel.includes(t) ? "bg-emerald text-navy border-emerald" : "bg-white text-navy border-gray-300"}`}>{t}</button>
                        );
                      })}
                    </div>
                    <p className="text-sm font-medium text-navy">Training status</p>
                    <div className="flex flex-wrap gap-2">
                      {["Currently training","Completed training","Hold a trade qualification","Started but did not complete","Prefer not to say"].map((s) => (
                        <button type="button" key={s} onClick={() => setEducation({ ...education, tradeStatus: s })}
                          className={`rounded-full px-3 py-1.5 text-sm border ${education.tradeStatus === s ? "bg-emerald text-navy border-emerald" : "bg-white text-navy border-gray-300"}`}>{s}</button>
                      ))}
                    </div>
                    {Array.isArray(education.tradeAreas) && education.tradeAreas.includes("Other") && (
                      <input placeholder="Other trade (optional)" value={education.tradeOther || ""} onChange={(e) => setEducation({ ...education, tradeOther: e.target.value })} className="w-full rounded border border-border px-4 py-2.5" />
                    )}
                  </>
                )}
                {education.level === "Short course / Training" && (
                  <>
                    <div className="flex flex-wrap gap-2">
                      {["First aid","Cleaning","Customer service","Computer skills","Food handling","Health and safety","Other"].map((t) => {
                        const sel = education.trainingAreas || [];
                        return (
                          <button type="button" key={t} onClick={() => setEducation({ ...education, trainingAreas: sel.includes(t) ? sel.filter((x: string) => x !== t) : [...sel, t] })}
                            className={`rounded-full px-3 py-1.5 text-sm border ${sel.includes(t) ? "bg-emerald text-navy border-emerald" : "bg-white text-navy border-gray-300"}`}>{t}</button>
                        );
                      })}
                    </div>
                    {Array.isArray(education.trainingAreas) && education.trainingAreas.includes("Other") && (
                      <input placeholder="Other training (optional)" value={education.trainingOther || ""} onChange={(e) => setEducation({ ...education, trainingOther: e.target.value })} className="w-full rounded border border-border px-4 py-2.5" />
                    )}
                    <input placeholder="Provider (optional)" value={education.provider || ""} onChange={(e) => setEducation({ ...education, provider: e.target.value })} className="w-full rounded border border-border px-4 py-2.5" />
                  </>
                )}
                {education.level === "Other" && (
                  <input placeholder="Please specify (optional)" value={education.other || ""} onChange={(e) => setEducation({ ...education, other: e.target.value })} className="w-full rounded border border-border px-4 py-2.5" />
                )}
                {["TVET / College","University"].includes(education.level) && (
                  <>
                    <p className="text-sm font-medium text-navy">Qualification type</p>
                    <div className="flex flex-wrap gap-2">
                      {(education.level === "TVET / College"
                        ? ["NCV","NATED N1","NATED N2","NATED N3","NATED N4","NATED N5","NATED N6","Certificate","Diploma","Other"]
                        : ["Higher Certificate","Diploma","Bachelor's Degree","Honours Degree","Postgraduate Diploma","Master's Degree","Doctoral Degree","Other"]).map((q) => (
                        <button type="button" key={q} onClick={() => setEducation({ ...education, qualificationType: q })}
                          className={`rounded-full px-3 py-1.5 text-sm border ${education.qualificationType === q ? "bg-emerald text-navy border-emerald" : "bg-white text-navy border-gray-300"}`}>{q}</button>
                      ))}
                    </div>
                    <p className="text-sm font-medium text-navy">Study status</p>
                    <div className="flex flex-wrap gap-2">
                      {["Completed","Currently studying","Started but did not complete","Prefer not to say"].map((s) => (
                        <button type="button" key={s} onClick={() => setEducation({ ...education, studyStatus: s })}
                          className={`rounded-full px-3 py-1.5 text-sm border ${education.studyStatus === s ? "bg-emerald text-navy border-emerald" : "bg-white text-navy border-gray-300"}`}>{s}</button>
                      ))}
                    </div>
                    <input placeholder="Field of study (optional)" value={education.fieldOfStudy || ""} onChange={(e) => setEducation({ ...education, fieldOfStudy: e.target.value })} className="w-full rounded border border-border px-4 py-2.5" />
                  </>
                )}
                {education.level && education.level !== "No formal schooling" && education.level !== "Prefer not to say" && (
                  <input placeholder="Institution / provider (optional)" value={education.institution || ""} onChange={(e) => setEducation({ ...education, institution: e.target.value })} className="w-full rounded border border-border px-4 py-2.5" />
                )}
                {education.level === "Other" && (
                  <input placeholder="Please specify (optional)" value={education.other || ""} onChange={(e) => setEducation({ ...education, other: e.target.value })} className="w-full rounded border border-border px-4 py-2.5" />
                )}
              </div>
            )}
            {step === 3 && (
              <div className="space-y-4">
                <textarea placeholder="Why should customers consider you reliable?" value={reliable} onChange={(e) => setReliable(e.target.value)} className="w-full rounded border border-border px-4 py-2.5" rows={3} />
                <textarea placeholder="How do you communicate and handle commitments?" value={communication} onChange={(e) => setCommunication(e.target.value)} className="w-full rounded border border-border px-4 py-2.5" rows={3} />
                <textarea placeholder="Relevant safety practices" value={safety} onChange={(e) => setSafety(e.target.value)} className="w-full rounded border border-border px-4 py-2.5" rows={3} />
                <div className="text-sm space-y-1 border-t pt-3">
                  <p><strong>Intro:</strong> {intro || "—"}</p>
                  <p><strong>Province/City:</strong> {province}, {city}</p>
                  <p><strong>Services:</strong> {selectedCats.join(", ") || "—"}</p>
                  <p><strong>Education:</strong> {education?.level || "Not provided (optional)"}</p>
                  <p className="text-xs text-gray-500 mt-2">Submission does not mean approval. Approval is required before accepting jobs.</p>
                </div>
              </div>
            )}

            <div className="flex gap-2">
              {step > 0 && <button type="button" onClick={() => setStep((s) => s - 1)} className="rounded-full border border-gray-300 px-4 py-2 font-medium">Back</button>}
              {step < STEPS.length - 1 && <button type="button" onClick={() => setStep((s) => s + 1)} className="ml-auto rounded-full bg-emerald px-4 py-2 font-semibold text-navy">Continue</button>}
              {step === STEPS.length - 1 && (
                <button type="button" onClick={submit} disabled={saving} className="ml-auto rounded-full bg-emerald px-4 py-2 font-semibold text-navy disabled:opacity-60">
                  {saving ? "Submitting..." : "Submit application"}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
