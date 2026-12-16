"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { ArrowRight, Search } from "lucide-react";
import { assetSlots } from "@/motion/user-assets";
import type { LibraryAsset, LibraryKind } from "@/lib/library-rules";
import { jsonFetcher, type LibrarySession } from "./library-client";
import { OwnerBar } from "./OwnerBar";
import { UploadPanel } from "./UploadPanel";
import { AssetGrid } from "./AssetGrid";
import { SlotCoverage } from "./SlotCoverage";
import { PreviewDialog } from "./PreviewDialog";

type View = "files" | "slots";
type KindFilter = "all" | LibraryKind;

const KIND_FILTERS: [KindFilter, string][] = [
  ["all", "الكل"],
  ["model", "موديلات"],
  ["sound", "أصوات"],
];

export function LibraryApp({ initialAssets, initialSession }: { initialAssets: LibraryAsset[]; initialSession: LibrarySession }) {
  const { data: assets = initialAssets, mutate } = useSWR<LibraryAsset[]>("/api/library/assets", jsonFetcher, {
    fallbackData: initialAssets,
    revalidateOnMount: false,
  });
  const { data: session = initialSession, mutate: mutateSession } = useSWR<LibrarySession>("/api/library/session", jsonFetcher, {
    fallbackData: initialSession,
    revalidateOnMount: false,
  });

  const slots = useMemo(() => assetSlots(), []);
  const [view, setView] = useState<View>("files");
  const [kind, setKind] = useState<KindFilter>("all");
  const [query, setQuery] = useState("");
  const [preview, setPreview] = useState<LibraryAsset | null>(null);
  const [uploadSlot, setUploadSlot] = useState<{ key: string | null; n: number }>({ key: null, n: 0 });
  const uploadRef = useRef<HTMLElement>(null);

  const q = query.trim().toLowerCase();
  const shownAssets = assets.filter(
    (a) => (kind === "all" || a.kind === kind) && (!q || a.name.toLowerCase().includes(q) || a.fileName.toLowerCase().includes(q)),
  );
  const shownSlots = slots.filter((s) => (kind === "all" || s.kind === kind) && (!q || s.label.toLowerCase().includes(q) || s.key.includes(q)));

  const startUploadFor = (slotKey: string) => {
    setUploadSlot((prev) => ({ key: slotKey, n: prev.n + 1 }));
    uploadRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <main className="lib" dir="rtl">
      <header className="lib-top">
        <Link href="/" className="lib-back">
          <ArrowRight size={16} aria-hidden="true" />
          <span>الاستوديوهات</span>
        </Link>
        <OwnerBar session={session} onChange={(next) => mutateSession(next, { revalidate: false })} />
      </header>

      <section className="lib-hero">
        <h1>مكتبة الأصول</h1>
        <p>
          كل موديل وصوت ترفعه هنا يُحفظ في السحابة ويظهر في الاستوديو على أي جهاز. اربط الملف بفتحة — مثل شخصية أو مقطوعة — فيحلّ محلّ الشكل
          المولَّد في كل المشاهد.
        </p>
        <SlotCoverage.Meter slots={slots} assets={assets} />
      </section>

      {session.owner ? (
        <section ref={uploadRef} className="lib-section" aria-labelledby="upload-title">
          <UploadPanel
            key={uploadSlot.n}
            slots={slots}
            assets={assets}
            initialSlotKey={uploadSlot.key}
            onUploaded={(asset) => mutate((list = []) => [asset, ...list.map((a) => (asset.slotKey && a.slotKey === asset.slotKey ? { ...a, slotKey: null } : a))], { revalidate: false })}
          />
        </section>
      ) : null}

      <section className="lib-section" aria-label="تصفح المكتبة">
        <div className="lib-toolbar">
          <div className="lib-tabs" role="tablist" aria-label="طريقة العرض">
            <button role="tab" aria-selected={view === "files"} className={view === "files" ? "active" : ""} onClick={() => setView("files")}>
              الملفات <span className="latin">{assets.length}</span>
            </button>
            <button role="tab" aria-selected={view === "slots"} className={view === "slots" ? "active" : ""} onClick={() => setView("slots")}>
              فتحات المشهد <span className="latin">{slots.length}</span>
            </button>
          </div>
          <label className="lib-search">
            <Search size={15} aria-hidden="true" />
            <span className="sr-only">بحث</span>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ابحث بالاسم…" />
          </label>
          <div className="lib-chips" role="group" aria-label="النوع">
            {KIND_FILTERS.map(([id, label]) => (
              <button key={id} aria-pressed={kind === id} className={kind === id ? "active" : ""} onClick={() => setKind(id)}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {view === "files" ? (
          <AssetGrid
            assets={shownAssets}
            total={assets.length}
            slots={slots}
            owner={session.owner}
            onPreview={setPreview}
            onChanged={() => mutate()}
          />
        ) : (
          <SlotCoverage.List slots={shownSlots} assets={assets} owner={session.owner} onUpload={startUploadFor} onPreview={setPreview} />
        )}
      </section>

      <PreviewDialog asset={preview} onClose={() => setPreview(null)} />
    </main>
  );
}
