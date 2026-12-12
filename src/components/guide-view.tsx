"use client";

import { useState } from "react";
import { Check, Copy, Play, ScrollText } from "lucide-react";
import { EXAMPLE_SCRIPT } from "@/engine/assets";
import type { RakanScript } from "@/engine/validate";
import { validateScript } from "@/engine/validate";

const actionRows = [
  ["actor", "idle · walk · run · point · aim", "{ t, id, action, from, to, dur, mood }"],
  ["vehicle", "drive · fire", "drive: { from, to, dur } — fire: { target, dur }"],
  ["camera", "establishing · close_up · over_shoulder · tracking · high_crane · handheld · static_wide", "{ move, target, dur }"],
  ["sound", "wind_hall · vehicle_idle · cannon_report · impact_ground · explosion_far", "{ asset, gain, dur? }"],
  ["music", "tension_low · silence", "{ asset, gain, fadeIn? }"],
  ["title", "سطر يظهر أسفل الشاشة", "{ text, dur }"],
  ["cut", "قطع عبر أسود", "{ dur? } — الافتراضي 0.45 ثانية"],
];

const agentLaws = [
  "اقرأ سجل الأخطاء ونسخة المكتبة المثبتة قبل كتابة أي ملف.",
  "لا أصل غير موجود في المكتبة. إن احتجت أصلًا جديدًا: اطلب إضافته عبر مسار الإضافة، لا ترتجله داخل المشهد.",
  "الزمن عقد: كل أمر له t بالثواني. كتابتك لا تُقبول إذا كانت كل الأحداث دفعةً واحدة.",
  "الصوت يبدأ مع علامته داخل المحرك، لا بعد الصورة. لا تعتمد مزامنة خارجية.",
  "الشخصية والمكان لا يتبدلان بين اللقطات. مكان ثابت أو لا لقطة.",
  "مشاهد الحرب مواد إخراج خيالية. لا تكتب إرشاد ضرر واقعي، ولا تُستنسخ أصول ألعاب مغلقة.",
  "الحد 200 أمر للمشهد الواحد ومدة قصوى 120 ثانية. قسّم الفيلم مشاهد.",
];

export function GuideView({ onRunExample }: { onRunExample: (script: RakanScript) => void }) {
  const [copied, setCopied] = useState(false);

  const copyExample = async () => {
    try {
      await navigator.clipboard.writeText(EXAMPLE_SCRIPT);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const runExample = () => {
    const checked = validateScript(EXAMPLE_SCRIPT);
    if (checked.ok) onRunExample(checked.script);
  };

  return (
    <div className="h-full overflow-y-auto bg-[#090807] px-4 pb-8 pt-3 text-[#efe6d6]">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#e0c17a]">DIRECTOR’S GUIDE</p>
          <h2 className="text-lg font-semibold">دليل المخرج — موازٍ للمحرك</h2>
        </div>
        <ScrollText size={26} strokeWidth={1.5} className="text-[#6f665a]" />
      </div>
      <p className="mt-1 rounded-xl border border-[#e0c17a]/20 bg-[#e0c17a]/5 px-3 py-2 text-[12px] leading-relaxed text-[#e6d3a3]">
        هذا الدليل هو كل ما يحتاجه نموذج ذكاء اصطناعي ليكتب مشهداً يعمل. ليس فيه شرح ل how المحرك مرسوم — فقط ماذا تقول ومتى. شفرتك لا تُكتب هنا؛ تُكتب في مكان التشغيل، وتُشغَّل فورًا.
      </p>

      <section className="mt-4">
        <h3 className="text-[13px] font-semibold text-[#d8cdbb]">شكل الملف</h3>
        <pre dir="ltr" className="mt-1 overflow-x-auto rounded-xl border border-white/10 bg-[#12100d] p-3 text-left font-mono text-[10px] leading-relaxed text-[#cfc4b2]">
{`{
  "title": "اسم المشهد",
  "stage": "old_city_alley",
  "duration": 14,
  "timeline": [ { "t": 0.0, "do": "…" }, … ]
}`}
        </pre>
      </section>

      <section className="mt-4">
        <h3 className="text-[13px] font-semibold text-[#d8cdbb]">مرجع الأفعال</h3>
        <div className="mt-1 overflow-hidden rounded-xl border border-white/10">
          {actionRows.map(([command, verbs, params]) => (
            <div key={command} className="grid grid-cols-[52px_1fr] gap-2 border-b border-white/6 bg-[#12100d] px-3 py-2 last:border-0">
              <code dir="ltr" className="pt-0.5 font-mono text-[10px] text-[#e0c17a]">{command}</code>
              <span>
                <span dir="ltr" className="block text-[10px] leading-snug text-[#cfc4b2]">{verbs}</span>
                <span dir="ltr" className="mt-0.5 block font-mono text-[9px] leading-snug text-[#7d7466]">{params}</span>
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-4">
        <h3 className="text-[13px] font-semibold text-[#d8cdbb]">قوانين الوكيل المخرج — لا تُكسر</h3>
        <ol className="mt-1 grid list-decimal gap-1.5 ps-5 text-[12px] leading-relaxed text-[#cfc4b2]">
          {agentLaws.map((law) => (
            <li key={law}>{law}</li>
          ))}
        </ol>
      </section>

      <section className="mt-4">
        <div className="flex items-center justify-between">
          <h3 className="text-[13px] font-semibold text-[#d8cdbb]">المثال الكامل — «الباب: اللحظة الأولى»</h3>
          <div className="flex gap-2">
            <button onClick={copyExample} className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 text-[#d8cdbb]" aria-label="انسخ المثال">
              {copied ? <Check size={15} className="text-[#6d8b6a]" /> : <Copy size={15} strokeWidth={1.8} />}
            </button>
            <button onClick={runExample} className="flex h-9 items-center gap-1.5 rounded-lg bg-[#e0c17a] px-3 text-[12px] font-semibold text-[#171207]">
              <Play size={13} strokeWidth={2.4} />شغّل المثال
            </button>
          </div>
        </div>
        <pre dir="ltr" className="mt-1 max-h-64 overflow-auto rounded-xl border border-white/10 bg-[#12100d] p-3 text-left font-mono text-[9px] leading-relaxed text-[#b7ab97]">
{EXAMPLE_SCRIPT}
        </pre>
        <p className="mt-2 text-[10px] leading-relaxed text-[#6f665a]">
          الشرح الكامل للشخصيات والمواضع والكافرات في تبويب «المكتبة». انسخ الاسم كما هو — حرفًا بحرف.
        </p>
      </section>
    </div>
  );
}
