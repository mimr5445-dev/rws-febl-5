import { BookOpenText, Box, Download, Fingerprint, Languages, ShieldCheck } from "lucide-react";
import Link from "next/link";

const rows = [
  {
    icon: Box,
    title: "ما هذا التطبيق",
    body: "Rakan WS: استوديو إخراج حتمي ملفه مصدر واحد للحقيقة. العالم مبني مرة — الشخصيات بهويات ثابتة، الخشبات لا تنجرف، الكاميرات حركات مسماة، الصوت يُفك داخل المحرك متزامنًا مع العلامة الزمنية.",
  },
  {
    icon: ShieldCheck,
    title: "ما الذي يضمنه المحرك",
    body: "إعادة التشغيل تُنتج المشهد نفسه بالضبط: نفس الأصول، نفس التوقيت، نفس الأثر. التسجيل باللمس سيُكتب على الخط نفسه بالمرحلة القادمة. لا يتغير وجه شخصية لأن النموذج «تخيّل» أفضل.",
  },
  {
    icon: Fingerprint,
    title: "عقد الإضافة",
    body: "كل أصل جديد يدخل عبر مسار واحد: التعريف في المكتبة ← تحديث الدليل الموازي ← الفهرس ← البصمة. لا أصل يصل بلا سجل. هذا ما يمنع الانجراف الذي يقتل المشاريع بين وكيل ووكيل.",
  },
  {
    icon: Languages,
    title: "اللغة الآن، والتطوير بعدها",
    body: "المرحلة الحالية تثبت التشغيل الحتمي والصوت المتزامن واليد. الكلام المسموع مرحلة لاحقة تحتاج مولد صوت محلي — المسار محجوز في الخط الزمني ولا يكسر شيئًا.",
  },
  {
    icon: Download,
    title: "ثبّت على هاتفك",
    body: "من متصفح أندرويد افتح التطبيق → القائمة ⋮ → «إضافة إلى الشاشة الرئيسية». سيفتتح بملء الشاشة كتطبيق مستقل بالاسم RAKAN WS. البناء الموقع للنشر لاحقًا يُنتج من المستودع مباشرة.",
  },
];

export function AboutView() {
  return (
    <div className="h-full overflow-y-auto bg-[#090807] px-4 pb-8 pt-3 text-[#efe6d6]">
      <p className="text-[10px] uppercase tracking-[0.2em] text-[#e0c17a]">ABOUT THE ENGINE</p>
      <h2 className="text-lg font-semibold">عن Rakan WS</h2>

      <div className="mt-3 grid gap-2">
        {rows.map((row) => (
          <section key={row.title} className="rounded-2xl border border-white/8 bg-white/[0.03] p-3">
            <h3 className="flex items-center gap-2 text-[13px] font-semibold text-[#e6d3a3]">
              <row.icon size={16} strokeWidth={1.8} className="text-[#e0c17a]" />
              {row.title}
            </h3>
            <p className="mt-1.5 text-[12px] leading-relaxed text-[#cfc4b2]">{row.body}</p>
          </section>
        ))}
      </div>

      <Link href="/read" className="mt-4 flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#e0c17a]/30 text-[13px] font-semibold text-[#e0c17a] active:scale-[0.98]">
        <BookOpenText size={17} strokeWidth={1.8} />
        غرفة الدستور — لماذا وُجد هذا المشروع
      </Link>
      <p className="mt-3 text-center text-[10px] text-[#57503f]" dir="ltr">Rakan WS 1.0 — deterministic directing engine</p>
    </div>
  );
}
