"use client";

import { useState } from "react";
import { BadgeCheck, LibraryBig, X } from "lucide-react";
import { ACTORS, CAMERA_MOVES, IMPACTS, MUSIC, POSITIONS, SOUNDS, STAGES, VEHICLES } from "@/engine/assets";

type Item = { id: string; name: string; en: string; desc: string; meta: string };

const groups: { label: string; items: Item[] }[] = [
  {
    label: "الشخصيات",
    items: ACTORS.map((a) => ({
      id: a.id,
      name: a.name,
      en: a.en,
      desc: `${a.desc} — ${a.style}`,
      meta: `دور: ${a.role} · مزاج: ${a.moods.join("، ")}`,
    })),
  },
  {
    label: "الخشبات",
    items: STAGES.map((s) => ({ id: s.id, name: s.name, en: s.en, desc: s.desc, meta: "ثابتة بين اللقطات" })),
  },
  {
    label: "الآليات",
    items: VEHICLES.map((v) => ({ id: v.id, name: v.name, en: v.en, desc: v.desc, meta: `دور: ${v.role}` })),
  },
  {
    label: "الكاميرا",
    items: CAMERA_MOVES.map((c) => ({ id: c.id, name: c.name, en: c.en, desc: c.when, meta: `المعطيات: ${c.params}` })),
  },
  {
    label: "الصوت",
    items: SOUNDS.map((s) => ({ id: s.id, name: s.name, en: s.en, desc: `${s.when} · المدة: ${s.dur} · المستوى ${s.gain}`, meta: "يُفك داخل المحرك في وقته — لا بعد الصورة" })),
  },
  {
    label: "الموسيقى",
    items: MUSIC.map((m) => ({ id: m.id, name: m.name, en: m.en, desc: `${m.when} · المستوى ${m.gain}`, meta: "الدخول والخروج جزء من الأداة" })),
  },
  {
    label: "الأثر",
    items: IMPACTS.map((i) => ({ id: i.id, name: i.name, en: i.en, desc: i.when, meta: "جزء من النظام — لا يُرسم يدوياً داخل مشهد" })),
  },
];

const positionsList = Object.keys(POSITIONS);

export function LibraryView() {
  const [filter, setFilter] = useState("الكل");
  const [selected, setSelected] = useState<Item | null>(null);
  const [copied, setCopied] = useState(false);

  const visible = groups.filter((g) => filter === "الكل" || g.label === filter);

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-[#090807] px-4 pb-6 pt-3 text-[#efe6d6]">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#e0c17a]">WORLD LIBRARY</p>
          <h2 className="text-lg font-semibold">مكتبة العالم الثابت</h2>
        </div>
        <LibraryBig size={26} strokeWidth={1.5} className="text-[#6f665a]" />
      </div>
      <p className="mt-1 text-[11px] leading-relaxed text-[#8f8474]">
        كل أصل هنا موجود حقيقة في المحرك. ما ليس هنا لا يجوز استدعاؤه. الحالة: جاهز للعرض.
      </p>

      <div className="mt-2 flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
        {["الكل", ...groups.map((g) => g.label)].map((label) => (
          <button
            key={label}
            onClick={() => setFilter(label)}
            className={`min-h-10 shrink-0 rounded-full border px-4 text-[12px] transition ${
              filter === label ? "border-[#e0c17a]/60 bg-[#e0c17a]/15 text-[#e0c17a]" : "border-white/10 text-[#a89a86]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {visible.map((group) => (
        <section key={group.label} className="mt-3">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6f665a]">{group.label} · {group.items.length}</h3>
          <div className="mt-1.5 grid gap-2">
            {group.items.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setSelected(item);
                  setCopied(false);
                }}
                className="flex items-start justify-between gap-3 rounded-2xl border border-white/8 bg-white/[0.03] px-3 py-2.5 text-start active:scale-[0.99]"
              >
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold text-[#efe6d6]">{item.name} <span className="font-normal text-[#6f665a]">· {item.en}</span></span>
                  <span className="mt-0.5 block text-[10px] text-[#8f8474]" dir="ltr">{item.id}</span>
                  <span className="mt-1 block text-[11px] leading-snug text-[#b7ab97]">{item.desc}</span>
                </span>
                <BadgeCheck size={16} strokeWidth={1.8} className="mt-1 shrink-0 text-[#6d8b6a]" />
              </button>
            ))}
          </div>
        </section>
      ))}

      <section className="mt-4">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6f665a]">المواضع المسماة · {positionsList.length}</h3>
        <div className="mt-1.5 flex flex-wrap gap-1.5" dir="ltr">
          {positionsList.map((id) => (
            <code key={id} className="rounded-md border border-white/10 bg-[#12100d] px-2 py-1 text-[10px] text-[#d8cdbb]">{id}</code>
          ))}
        </div>
      </section>

      {selected ? (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/70" onClick={() => setSelected(null)}>
          <div className="w-full max-w-md rounded-t-3xl border-t border-[#e0c17a]/25 bg-[#14110d] p-5 pb-8" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h4 className="text-xl font-semibold text-[#f4ecdf]">{selected.name}</h4>
                <p dir="ltr" className="mt-0.5 font-mono text-[11px] text-[#e0c17a]">{selected.id}</p>
              </div>
              <button onClick={() => setSelected(null)} className="grid h-10 w-10 place-items-center rounded-full border border-white/10 text-[#d8cdbb]" aria-label="إغلاق">
                <X size={18} />
              </button>
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-[#cfc4b2]">{selected.desc}</p>
            <p className="mt-2 text-[11px] leading-relaxed text-[#8f8474]">{selected.meta}</p>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(selected.id);
                  setCopied(true);
                } catch {
                  setCopied(false);
                }
              }}
              className="mt-4 min-h-12 w-full rounded-xl bg-[#e0c17a] font-semibold text-[#171207] active:scale-[0.98]"
            >
              {copied ? "نُسخ الاسم ✓" : "انسخ اسم الأصل للوكيل"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
