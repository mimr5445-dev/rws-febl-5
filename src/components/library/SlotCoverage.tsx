"use client";

import { useMemo } from "react";
import type { AssetSlot } from "@/motion/user-assets";
import type { LibraryAsset } from "@/lib/library-rules";

function useLinked(assets: LibraryAsset[]) {
  return useMemo(() => {
    const map = new Map<string, LibraryAsset>();
    for (const a of assets) if (a.slotKey) map.set(a.slotKey, a);
    return map;
  }, [assets]);
}

/** A film-strip of every replaceable slot: lit frames already have a real cloud file. */
function Meter({ slots, assets }: { slots: AssetSlot[]; assets: LibraryAsset[] }) {
  const linked = useLinked(assets);
  const done = slots.filter((s) => linked.has(s.key)).length;
  return (
    <figure className="lib-meter">
      <div className="lib-strip" aria-hidden="true">
        {slots.map((s) => (
          <span key={s.key} className={linked.has(s.key) ? "on" : ""} />
        ))}
      </div>
      <figcaption>
        <strong className="latin">{done}</strong>
        <span>
          من <span className="latin">{slots.length}</span> فتحة لها ملف حقيقي في السحابة
        </span>
      </figcaption>
    </figure>
  );
}

interface ListProps {
  slots: AssetSlot[];
  assets: LibraryAsset[];
  owner: boolean;
  onUpload: (slotKey: string) => void;
  onPreview: (asset: LibraryAsset) => void;
}

function List({ slots, assets, owner, onUpload, onPreview }: ListProps) {
  const linked = useLinked(assets);
  const sections = useMemo(() => {
    const map = new Map<string, AssetSlot[]>();
    for (const s of slots) map.set(s.section, [...(map.get(s.section) ?? []), s]);
    return [...map.entries()];
  }, [slots]);

  if (sections.length === 0) {
    return (
      <div className="lib-empty">
        <p>لا فتحات تطابق البحث.</p>
      </div>
    );
  }

  return (
    <div className="lib-slots">
      {sections.map(([section, items]) => (
        <section key={section} aria-label={section}>
          <h3>
            {section} <span className="latin">{items.filter((s) => linked.has(s.key)).length}/{items.length}</span>
          </h3>
          <ul>
            {items.map((slot) => {
              const asset = linked.get(slot.key);
              return (
                <li key={slot.key}>
                  <div>
                    <strong>{slot.label}</strong>
                    <small>
                      {asset ? (
                        <span className="tag on">سحابي: {asset.name}</span>
                      ) : slot.fallback ? (
                        <span className="tag">ملف المشروع</span>
                      ) : (
                        <span className="tag">مولَّد تلقائيًا</span>
                      )}
                    </small>
                  </div>
                  <div className="lib-slot-actions">
                    {asset ? (
                      <button className="lib-link" onClick={() => onPreview(asset)}>
                        معاينة
                      </button>
                    ) : null}
                    {owner ? (
                      <button className="lib-link accent" onClick={() => onUpload(slot.key)}>
                        {asset ? "استبدال" : "رفع"}
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

export const SlotCoverage = { Meter, List };
