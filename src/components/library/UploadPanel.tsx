"use client";

import { useMemo, useState, type FormEvent } from "react";
import { upload } from "@vercel/blob/client";
import { UploadCloud } from "lucide-react";
import type { AssetSlot } from "@/motion/user-assets";
import {
  CONTENT_TYPES,
  MAX_BYTES,
  extensionOf,
  formatBytes,
  kindForExtension,
  storagePathname,
  type LibraryAsset,
} from "@/lib/library-rules";
import { libraryRequest } from "./library-client";

interface Props {
  slots: AssetSlot[];
  assets: LibraryAsset[];
  initialSlotKey: string | null;
  onUploaded: (asset: LibraryAsset) => void;
}

export function UploadPanel({ slots, assets, initialSlotKey, onUploaded }: Props) {
  const presetSlot = slots.find((s) => s.key === initialSlotKey) ?? null;
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState(presetSlot?.label ?? "");
  const [slotKey, setSlotKey] = useState(presetSlot?.key ?? "");
  const [progress, setProgress] = useState<number | null>(null);
  const [status, setStatus] = useState<{ tone: "error" | "ok"; text: string } | null>(null);

  const ext = file ? extensionOf(file.name) : "";
  const kind = file ? kindForExtension(ext) : (presetSlot?.kind ?? null);
  const filled = useMemo(() => new Set(assets.map((a) => a.slotKey).filter(Boolean)), [assets]);
  const sections = useMemo(() => {
    const map = new Map<string, AssetSlot[]>();
    for (const slot of slots) {
      if (kind && slot.kind !== kind) continue;
      map.set(slot.section, [...(map.get(slot.section) ?? []), slot]);
    }
    return [...map.entries()];
  }, [slots, kind]);

  const accept = presetSlot ? presetSlot.accept : ".glb,.gltf,.mp3,.m4a,.ogg,.wav";

  const chooseFile = (next: File | null) => {
    setStatus(null);
    setFile(next);
    if (!next) return;
    const nextKind = kindForExtension(extensionOf(next.name));
    if (!nextKind) {
      setStatus({ tone: "error", text: "صيغة غير مدعومة. الموديلات glb/gltf، والأصوات mp3 · m4a · ogg · wav." });
      return;
    }
    if (next.size > MAX_BYTES[nextKind]) {
      setStatus({ tone: "error", text: `الملف أكبر من ${formatBytes(MAX_BYTES[nextKind])}.` });
      return;
    }
    if (slotKey && slots.find((s) => s.key === slotKey)?.kind !== nextKind) setSlotKey("");
    if (!name) setName(next.name.replace(/\.[^.]+$/, ""));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file || !kind || status?.tone === "error") return;
    setProgress(0);
    setStatus(null);
    try {
      const blob = await upload(storagePathname(kind, file.name), file, {
        access: "private",
        handleUploadUrl: "/api/library/upload",
        contentType: CONTENT_TYPES[ext],
        multipart: file.size > 8 * 1024 * 1024,
        onUploadProgress: ({ percentage }) => setProgress(Math.round(percentage)),
      });
      const asset = await libraryRequest<LibraryAsset>("/api/library/assets", "POST", {
        pathname: blob.pathname,
        name: name.trim() || file.name,
        slotKey: slotKey || null,
      });
      onUploaded(asset);
      setFile(null);
      setName("");
      setSlotKey("");
      setStatus({ tone: "ok", text: `حُفظ «${asset.name}» في المكتبة السحابية.` });
    } catch (err) {
      setStatus({ tone: "error", text: err instanceof Error ? err.message : "تعذّر الرفع" });
    } finally {
      setProgress(null);
    }
  };

  const busy = progress !== null;

  return (
    <form className="lib-upload" onSubmit={submit}>
      <h2 id="upload-title">رفع ملف جديد</h2>

      <label className={`lib-drop${file ? " has-file" : ""}`}>
        <UploadCloud size={22} aria-hidden="true" />
        <span>{file ? file.name : "اختر موديل GLB أو ملفًا صوتيًا من جهازك"}</span>
        <small className="latin">{file ? formatBytes(file.size) : "GLB ≤ 60 MB · Audio ≤ 25 MB"}</small>
        <input type="file" accept={accept} className="sr-only" onChange={(e) => chooseFile(e.target.files?.[0] ?? null)} disabled={busy} />
      </label>

      <div className="lib-fields">
        <label>
          <span>الاسم في المكتبة</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="مثل: راشد — بدلة الميدان" disabled={busy} />
        </label>
        <label>
          <span>يحلّ محلّ (اختياري)</span>
          <select value={slotKey} onChange={(e) => setSlotKey(e.target.value)} disabled={busy}>
            <option value="">بلا ربط — يبقى في المكتبة فقط</option>
            {sections.map(([section, items]) => (
              <optgroup key={section} label={section}>
                {items.map((slot) => (
                  <option key={slot.key} value={slot.key}>
                    {slot.label}
                    {filled.has(slot.key) ? " (سيُستبدل الحالي)" : ""}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      </div>

      {busy ? (
        <div className="lib-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
          <span style={{ width: `${progress}%` }} />
        </div>
      ) : null}

      {status ? (
        <p className={status.tone === "error" ? "lib-error" : "lib-ok"} role={status.tone === "error" ? "alert" : "status"}>
          {status.text}
        </p>
      ) : null}

      <button type="submit" className="lib-btn primary" disabled={!file || !kind || busy || status?.tone === "error"}>
        {busy ? `جارٍ الرفع ${progress}%` : "ارفع إلى السحابة"}
      </button>
    </form>
  );
}
