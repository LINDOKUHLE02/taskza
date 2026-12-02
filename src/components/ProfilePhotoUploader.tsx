"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase";

const MAX_SIZE = 5 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

export default function ProfilePhotoUploader({ userId, currentPath, onUpdated }: { userId: string; currentPath?: string | null; onUpdated?: (path: string | null) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  const onSelect = (f: File) => {
    if (!ALLOWED.includes(f.type)) { setStatus("Invalid image type"); return; }
    if (f.size > MAX_SIZE) { setStatus("Image must be 5 MB or less"); return; }
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setStatus("");
  };

  const upload = async () => {
    if (!file) return;
    setLoading(true);
    setStatus("Uploading...");
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${userId}/avatar.${ext}`;
    const { error: upErr } = await supabaseBrowser.storage.from("profile-photos").upload(path, file, { upsert: true, contentType: file.type });
    if (upErr) { setStatus(upErr.message); setLoading(false); return; }
    const { error: dbErr } = await supabaseBrowser.from("profiles").update({ avatar_path: path }).eq("id", userId);
    if (dbErr) { setStatus(dbErr.message); setLoading(false); return; }
    setFile(null);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setStatus("Photo saved");
    onUpdated?.(path);
    setLoading(false);
  };

  const remove = async () => {
    setLoading(true);
    setStatus("Removing...");
    const target = currentPath || `${userId}/avatar`;
    const { error: delErr } = await supabaseBrowser.storage.from("profile-photos").remove([target]);
    if (delErr && !/not found/i.test(delErr.message)) { setStatus(delErr.message); setLoading(false); return; }
    const { error: dbErr } = await supabaseBrowser.from("profiles").update({ avatar_path: null }).eq("id", userId);
    if (dbErr) { setStatus(dbErr.message); setLoading(false); return; }
    setFile(null);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setStatus("Photo removed");
    onUpdated?.(null);
    setLoading(false);
  };

  return (
    <div className="space-y-2">
      {preview && <img src={preview} alt="preview" className="h-20 w-20 rounded-full object-cover" />}
      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => e.target.files?.[0] && onSelect(e.target.files[0])} />
      <div className="flex gap-2">
        <button onClick={upload} disabled={loading || !file} className="px-3 py-1 border rounded">Upload</button>
<button onClick={remove} disabled={loading || !currentPath} className="px-3 py-1 border rounded">Remove</button>
      </div>
      {status && <p className="text-xs">{status}</p>}
    </div>
  );
}
