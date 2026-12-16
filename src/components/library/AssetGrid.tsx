"use client";

import { useMemo, useState } from "react";
import { AudioLines, Box, Play, Trash2 } from "lucide-react";
import type { AssetSlot } from "@/motion/user-assets";
import { formatBytes, type LibraryAsset } from "@/lib/library-rules";
import { libraryRequest } from "./library-client";

interface Props {
  assets: LibraryAsset[];
  total: number;
  slots: AssetSlot[];
  owner: boolean;
  onPreview: (asset: LibraryAsset) => void;
  onChanged: () => void;
}

const dateFormat = new Intl.DateTimeFormat("ar", { day: "numeric", month: "short", year: "numeric" });

export function AssetGrid({ assets, total, slots, owner, onPreview, onChanged }: Props) {
  const slotByKey = useMemo(() => new Map(slots.map((s) => [s.key, s])), [slots]);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const act = async (id: number, run: () => Promise<unknown>) => {
    setBusyId(id);
    setError("");
    try {
      await run();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذّر التنفيذ");
    } finally {
      setBusyId(null);
    }
  };

  if (assets.length === 0) {
    return (
      <div className="lib-empty">
        <p>{total === 0 ? "المكتبة فارغة بعد." : "لا نتائج تطابق البحث."}</p>
        {total === 0 ? (
          <small>{owner ? "ارفع أول موديل أو صوت من الأعلى." : "سجّل الدخول بمفتاح المالك لرفع الملفات."}</small>
        ) : null}
      </div>
    );
  }

  return (
    <>
      {error ? (
        <p className="lib-error" role="alert">
          {error}
        </p>
      ) : null}
      <ul className="lib-grid">
        {assets.map((asset) => {
          const Icon = asset.kind === "model" ? Box : AudioLines;
          const slot = asset.slotKey ? slotByKey.get(asset.slotKey) : undefined;
          const busy = busyId === asset.id;
          return (
            <li key={asset.id} className={`lib-card${slot ? " linked" : ""}`} aria-busy={busy}>
              <button className="lib-thumb" onClick={() => onPreview(asset)} aria-label={`معاينة ${asset.name}`}>
                <Icon size={26} aria-hidden="true" />
                <span className="lib-play">
                  <Play size={12} aria-hidden="true" /> معاينة
                </span>
              </button>
              <div className="lib-card-body">
                <h3>{asset.name}</h3>
                <p className="lib-meta">
                  <span>{asset.kind === "model" ? "موديل" : "صوت"}</span>
                  <span className="latin">{formatBytes(asset.bytes)}</span>
                  <span>{dateFormat.format(new Date(asset.createdAt))}</span>
                </p>
                {owner ? (
                  <div className="lib-card-actions">
                    <label className="sr-only" htmlFor={`slot-${asset.id}`}>
                      الفتحة المرتبطة
                    </label>
                    <select
                      id={`slot-${asset.id}`}
                      value={asset.slotKey ?? ""}
                      disabled={busy}
                      onChange={(e) =>
                        act(asset.id, () => libraryRequest(`/api/library/assets/${asset.id}`, "PATCH", { slotKey: e.target.value || null }))
                      }
                    >
                      <option value="">غير مرتبط بفتحة</option>
                      {slots
                        .filter((s) => s.kind === asset.kind)
                        .map((s) => (
                          <option key={s.key} value={s.key}>
                            {s.section} · {s.label}
                          </option>
                        ))}
                    </select>
                    <button
                      className="lib-icon-btn"
                      disabled={busy}
                      aria-label={`حذف ${asset.name}`}
                      onClick={() => {
                        if (window.confirm(`حذف «${asset.name}» نهائيًا من السحابة؟`)) {
                          void act(asset.id, () => libraryRequest(`/api/library/assets/${asset.id}`, "DELETE"));
                        }
                      }}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <p className="lib-slot">{slot ? `يحلّ محلّ: ${slot.label}` : "غير مرتبط بفتحة"}</p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
