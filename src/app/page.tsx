import fs from "node:fs";
import path from "node:path";
import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowLeft, GraduationCap, Heart, Landmark, Map as MapIcon, Sparkles, Swords, Zap } from "lucide-react";
import { LIBRARY_COUNTS, MOTION_VERSION } from "@/motion/catalog";
import { STUDIO_PRESETS } from "@/motion/presets";
import { STUDIO_ORDER, STUDIOS, type StudioId } from "@/motion/studios";
import "./hub.css";

export const metadata = {
  title: "Rakan Studios — اختر استوديو فيلمك",
  description: "سبعة استوديوهات إخراج ثلاثية الأبعاد فوق محرك حركة واحد ومكتبة مشتركة من الشخصيات والآليات والبيئات.",
};

const ICONS: Record<StudioId, typeof Swords> = {
  battle: Swords,
  action: Zap,
  story: Heart,
  strategy: MapIcon,
  explainer: GraduationCap,
  history: Landmark,
  free: Sparkles,
};

const STATS: [number, string][] = [
  [LIBRARY_COUNTS.characters, "شخصية"],
  [LIBRARY_COUNTS.vehicles, "آلية وطائرة"],
  [LIBRARY_COUNTS.environments, "بيئة"],
  [LIBRARY_COUNTS.props, "جسمًا"],
  [LIBRARY_COUNTS.animations, "حركة"],
  [LIBRARY_COUNTS.cameras, "كاميرا"],
  [LIBRARY_COUNTS.music, "مسارًا صوتيًا"],
  [STUDIO_PRESETS.length, "مشهدًا جاهزًا"],
];

export default function StudiosHub() {
  const hasCover = (id: string) => fs.existsSync(path.join(process.cwd(), "public", "hub", `${id}.jpg`));

  return (
    <main className="hub" dir="rtl">
      <header className="hub-top">
        <div className="hub-brand">
          <strong className="latin">RAKAN STUDIOS</strong>
          <small className="latin">v{MOTION_VERSION}</small>
        </div>
        <nav className="hub-toplinks" aria-label="روابط">
          <Link href="/library" className="hub-toplink">
            مكتبة الأصول
          </Link>
          <Link href="/read" className="hub-toplink">
            غرفة الدستور
          </Link>
        </nav>
      </header>

      <section className="hub-hero">
        <h1>اختر الاستوديو المناسب لفيلمك</h1>
        <p>
          سبعة استوديوهات فوق محرك حركة واحد ومكتبة مشتركة. كل استوديو يفتح بمشهد جاهز يتحرك، ويقدّم الشخصيات والكاميرات والموسيقى الأقرب
          لنوع فيلمه — والمكتبة كلها تبقى متاحة في أيٍّ منها.
        </p>
        <ul className="hub-stats">
          {STATS.map(([n, label]) => (
            <li key={label}>
              <strong className="latin">{n}</strong>
              <span>{label}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="hub-grid" aria-label="الاستوديوهات">
        {STUDIO_ORDER.map((id) => {
          const studio = STUDIOS[id];
          const Icon = ICONS[id];
          const scenes = id === "free" ? STUDIO_PRESETS.length : STUDIO_PRESETS.filter((p) => p.studio === id).length;
          return (
            <Link key={id} href={id === "free" ? "/motion" : `/studios/${id}`} className="hub-card" style={{ "--accent": studio.accent } as CSSProperties}>
              <div className="hub-cover">
                {hasCover(id) ? <img src={`/hub/${id}.jpg`} alt={`لقطة من ${studio.name}`} loading="lazy" /> : null}
                <span className="hub-icon">
                  <Icon size={20} />
                </span>
              </div>
              <div className="hub-body">
                <small className="latin">{studio.en}</small>
                <h2>{studio.name}</h2>
                <p>{studio.desc}</p>
                <div className="hub-meta">
                  <span>{scenes} مشاهد جاهزة</span>
                  <span>{studio.characters.length || LIBRARY_COUNTS.characters} شخصية {id === "free" ? "" : "مقترحة"}</span>
                </div>
                <span className="hub-enter">
                  ادخل الاستوديو <ArrowLeft size={15} />
                </span>
              </div>
            </Link>
          );
        })}
      </section>

      <section className="hub-legacy">
        <h2>الإصدارات السابقة</h2>
        <div>
          <Link href="/studio">استوديو اللوحات المصوّرة</Link>
          <Link href="/studio/classic">المسرح الأول</Link>
          <Link href="/read">غرفة الدستور وسجل المشروع</Link>
        </div>
      </section>
    </main>
  );
}
