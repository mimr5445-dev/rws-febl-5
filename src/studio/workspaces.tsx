"use client";
import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import {
  ArrowLeft,
  BookOpen,
  Braces,
  Check,
  CheckCheck,
  Code2,
  Copy,
  Download,
  FileJson,
  Music2,
  Image as ImageIcon,
  Plus,
  Search,
  Upload,
  UserRound,
  Video,
} from "lucide-react";
import {
  ACTORS,
  LOOKS,
  STAGES,
  CAMERAS,
  SOUNDS,
  INITIAL,
  directorGuide,
  downloadFile,
  validateFilm,
  type Film,
  type Shot,
  type Stage,
  type Sound,
  type Camera,
} from "./model";
export function Library({
  change,
  add,
  notify,
}: {
  change: (patch: Partial<Shot>) => void;
  add: (s: Stage) => void;
  notify: (s: string) => void;
}) {
  const [cat, set] = useState("البيئات"),
    [q, search] = useState(""),
    [listening, listen] = useState("");
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(
    () => () => {
      audio.current?.pause();
    },
    [],
  );
  const has = (s: string) => s.includes(q.trim());
  const items =
    cat === "البيئات"
      ? Object.entries(STAGES).map(([id, s]) => ({
          id,
          name: s.name,
          desc: s.desc,
          en: s.en,
        }))
      : cat === "الشخصيات"
        ? Object.entries(ACTORS).map(([id, a]) => ({
            id,
            name: a.name,
            en: a.en,
            desc: a.desc,
          }))
        : cat === "الكاميرات"
          ? Object.entries(CAMERAS).map(([id, name]) => ({
              id,
              name,
              en: id.toUpperCase(),
              desc: {
                drift: "انزلاق هادئ مع اقتراب تدريجي.",
                push: "اقتراب بطيء لتوجيه الانتباه نحو الشخصية.",
                pan: "تتبّع عرضي يكشف تفاصيل المكان.",
                locked: "تكوين ثابت على امتداد اللقطة.",
              }[id],
            }))
          : Object.entries(SOUNDS).map(([id, name]) => ({
              id,
              name,
              en: id.toUpperCase(),
              desc: {
                wind: "ريح ناعمة متكررة، صالحة للمشاهد المفتوحة.",
                score: "لحن هادئ من نغمات دافئة فوق طبقة هوائية.",
                silence: "لقطة بلا موسيقى أو مؤثرات صوتية.",
              }[id],
            }));
  return (
    <section className="secondary-workspace">
      <div className="library-controls">
        <div className="filter-pills">
          {[
            ["البيئات", ImageIcon],
            ["الشخصيات", UserRound],
            ["الكاميرات", Video],
            ["الصوت", Music2],
          ].map(([name, I]) => {
            const Icon = I as typeof ImageIcon;
            return (
              <button
                key={String(name)}
                className={cat === name ? "active" : ""}
                onClick={() => {
                  audio.current?.pause();
                  listen("");
                  set(String(name));
                }}
              >
                <Icon size={15} />
                {String(name)}
              </button>
            );
          })}
        </div>
        <label className="search-field">
          <Search size={15} />
          <input
            value={q}
            onChange={(e) => search(e.target.value)}
            placeholder="ابحث في الأصول…"
          />
        </label>
      </div>
      <div className="asset-grid">
        {items
          .filter((it) => has(it.name + " " + it.id))
          .map((it, i) => (
            <article className="asset-card" key={it.id}>
              <div
                className={
                  "asset-img " + (cat === "الشخصيات" ? "portrait-asset" : "")
                }
              >
                {cat === "البيئات" ? (
                  <img src={`/frames/${it.id}.webp`} alt={it.name} />
                ) : cat === "الشخصيات" ? (
                  <img src={`/frames/${it.id}.webp`} alt={it.name} />
                ) : cat === "الكاميرات" ? (
                  <div className={"camera-diagram move-" + it.id}>
                    <i />
                    <span />
                    <Video size={38} />
                  </div>
                ) : (
                  <div className="sound-illustration">
                    {Array.from({ length: 32 }, (_, j) => (
                      <i
                        key={j}
                        style={{
                          height:
                            (it.id === "silence"
                              ? 2
                              : 10 + Math.abs(Math.sin(j * i + j * 0.8)) * 54) +
                            "%",
                        }}
                      />
                    ))}
                  </div>
                )}
                <span className="asset-index">
                  {String(i + 1).padStart(2, "0")}
                </span>
              </div>
              <div className="asset-info">
                <p className="dialog-kicker">{it.en}</p>
                <h3>{it.name}</h3>
                <p>{it.desc}</p>
                <div className="asset-bottom">
                  <button
                    className="button outline"
                    onClick={() => {
                      if (cat === "البيئات") change({ stage: it.id as Stage });
                      else if (cat === "الشخصيات")
                        change({ actor: it.id as keyof typeof ACTORS });
                      else if (cat === "الكاميرات")
                        change({ camera: it.id as Camera });
                      else change({ sound: it.id as Sound });
                    }}
                  >
                    <Check size={14} />
                    استخدام في اللقطة
                  </button>
                  {cat === "البيئات" ? (
                    <button
                      className="icon-btn"
                      title="إضافة كلقطة جديدة"
                      aria-label={"إضافة " + it.name + " كلقطة"}
                      onClick={() => add(it.id as Stage)}
                    >
                      <Plus size={17} />
                    </button>
                  ) : cat === "الصوت" && it.id !== "silence" ? (
                    <button
                      className="subtle-btn"
                      onClick={() => {
                        audio.current?.pause();
                        if (listening === it.id) {
                          listen("");
                          return;
                        }
                        const a = new Audio("/sound/" + it.id + ".wav");
                        audio.current = a;
                        a.volume = 0.6;
                        a.onended = () => listen("");
                        a.play()
                          .then(() => listen(it.id))
                          .catch(() => notify("تعذّر تشغيل المعاينة الصوتية."));
                      }}
                    >
                      {listening === it.id ? "إيقاف" : "استماع"}
                    </button>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
      </div>
      {!items.some((i) => has(i.name + " " + i.id)) && (
        <div className="empty-state">
          <Search size={30} />
          <strong>لا توجد أصول بهذا الاسم</strong>
          <button className="subtle-btn" onClick={() => search("")}>
            مسح البحث
          </button>
        </div>
      )}
    </section>
  );
}
export function ScriptEditor({
  film,
  apply,
  notify,
}: {
  film: Film;
  apply: (f: Film) => void;
  notify: (s: string) => void;
}) {
  const [raw, write] = useState(() => JSON.stringify(film, null, 2)),
    [error, fail] = useState(""),
    [valid, ok] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const change = (v: string) => {
    write(v);
    fail("");
    ok(false);
  };
  const check = (run: boolean) => {
    const r = validateFilm(raw);
    if (!r.ok) {
      fail(r.message);
      ok(false);
    } else {
      fail("");
      ok(true);
      if (run) apply(r.film);
    }
  };
  return (
    <div className="editor-grid">
      <section className="studio-panel code-panel">
        <div className="panel-heading">
          <div className="heading-name">
            <FileJson size={17} />
            <h2>ملف السيناريو</h2>
          </div>
          <span className="file-tag">film.rakan.json</span>
        </div>
        <div className="code-shell">
          <div className="line-nos" aria-hidden="true">
            {Array.from({ length: 18 }, (_, i) => (
              <span key={i}>{i + 1}</span>
            ))}
          </div>
          <textarea
            value={raw}
            dir="ltr"
            spellCheck={false}
            onChange={(e) => change(e.target.value)}
            aria-label="سيناريو الفيلم JSON"
          />
        </div>
        <div className="editor-actions">
          <button className="button orange" onClick={() => check(true)}>
            <CheckCheck size={16} />
            تطبيق على الخط الزمني
          </button>
          <button className="button outline" onClick={() => check(false)}>
            <Braces size={15} />
            تحقق
          </button>
          <button
            className="icon-btn"
            aria-label="استيراد ملف JSON"
            onClick={() => input.current?.click()}
          >
            <Upload size={16} />
          </button>
          <input
            type="file"
            ref={input}
            accept="application/json,.json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) {
                if (f.size > 250000) fail("الملف أكبر من الحد المسموح.");
                else change(await f.text());
              }
            }}
          />
        </div>
        {error && (
          <p role="alert" className="error-box">
            {error}
          </p>
        )}
        {valid && (
          <p className="success-box">
            <Check size={14} />
            السيناريو صالح للتشغيل.
          </p>
        )}
      </section>
      <aside className="studio-panel help-card">
        <Code2 size={24} />
        <p className="dialog-kicker">SCENARIO ENGINE</p>
        <h3>من الكود إلى الكادر</h3>
        <p>
          الصق الملف الذي كتبه المخرج، ثم تحقّق منه وطبّقه. تظهر اللقطات على الخط
          الزمني بالترتيب نفسه.
        </p>
        <dl>
          <dt>الصيغة</dt>
          <dd>rakan.film / v2</dd>
          <dt>التوقيت</dt>
          <dd>24 FPS</dd>
          <dt>حد اللقطات</dt>
          <dd>30</dd>
        </dl>
        <button
          className="button outline"
          onClick={() => {
            change(JSON.stringify(INITIAL, null, 2));
            notify("حُمّل المثال في المحرر. لم يتغيّر المشروع بعد.");
          }}
        >
          تحميل مثال جاهز <ArrowLeft size={14} />
        </button>
        <a className="subtle-btn" href="/studio/classic">
          فتح سيناريو الإصدار الأول <ArrowLeft size={14} />
        </a>
      </aside>
    </div>
  );
}
export function Director({ notify }: { notify: (s: string) => void }) {
  const [copied, set] = useState(false);
  return (
    <div className="guide-grid">
      <section className="studio-panel guide-lead">
        <div className="guide-symbol">
          <BookOpen size={28} />
        </div>
        <p className="dialog-kicker">DIRECTOR&apos;S HANDBOOK / 02</p>
        <h2>المكتبة نفسها. لغة واحدة للإخراج.</h2>
        <p>
          أرسل هذا الدليل إلى كاتب السيناريو. سيجد أسماء الأصول المتاحة، وكيفية
          ضبط حركة الكاميرا وتوقيت الشخصية والصوت، ومثالًا كاملًا يقبله المحرر.
        </p>
        <div className="button-row">
          <button
            className="button orange"
            onClick={() =>
              downloadFile(
                directorGuide(),
                "rakan-ws-director-v2.md",
                "text/markdown;charset=utf-8",
              )
            }
          >
            <Download size={16} />
            تنزيل الدليل
          </button>
          <button
            className="button outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(directorGuide());
                set(true);
              } catch {
                notify("النسخ غير متاح. استخدم تنزيل الدليل.");
              }
            }}
          >
            {copied ? <Check size={15} /> : <Copy size={15} />}{" "}
            {copied ? "تم النسخ" : "نسخ النص"}
          </button>
        </div>
      </section>
      <div className="guide-chapters">
        {[
          [
            "01",
            "الأصول والهوية",
            "سبع بيئات ثابتة وشخصيتان مرسومتان. استخدم أي اسم من الكتالوج، واضبط actor وlook داخل اللقطة.",
          ],
          [
            "02",
            "الحركة على الزمن",
            "الحركة تحتاج علامتين على الأقل بدءًا من t=0. يُستوفى المشي بين العلامات، وتُحفظ لمساتك في المسار نفسه. علامة واحدة تعني شخصية واقفة.",
          ],
          [
            "03",
            "الصوت والكاميرا",
            "اختر إحدى أربع حركات، وعدسة من 24 إلى 85 مم. درجات الصوت متدرجة الدخول والخروج، والصمت اختيار صريح.",
          ],
          [
            "04",
            "التحقق والتصدير",
            "يتحقق المحرر من كل مرجع وزمن وحد. صدّر الفيلم بصوته أو نزّل ملف JSON قابلًا للتعديل. يختار الاستوديو حاوية فيديو يدعمها جهازك.",
          ],
        ].map(([n, t, d]) => (
          <details key={n} open={n === "01"}>
            <summary>
              <span className="mono">{n}</span>
              {t}
              <Plus size={15} />
            </summary>
            <p>{d}</p>
          </details>
        ))}
      </div>
      <a
        href="/releases/RakanWS-director-3.0.zip"
        download
        className="button outline director-pack"
      >
        <Download size={16} />
        حزمة المخرج: الدليل والأصول والمثال · ZIP
      </a>
      <Link href="/read" className="docs-link">
        <BookOpen size={16} />
        دستور المشروع وسجل التصميم
        <ArrowLeft size={15} />
      </Link>
    </div>
  );
}
