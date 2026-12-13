"use client";
import { useRef, useEffect, useId, useState, type ReactNode } from "react";
import {
  X,
  Plus,
  Check,
  Film as FilmIcon,
  Code2,
  Download,
  LoaderCircle,
  Copy,
  Trash2,
  ChevronUp,
  ChevronDown,
  FolderOpen,
  Image as FrameIcon,
} from "lucide-react";
import {
  ACTORS,
  LOOKS,
  STAGES,
  CAMERAS,
  SOUNDS,
  RATIOS,
  makeShot,
  stamp,
  duration,
  validateFilm,
  downloadFile,
  type ActorId,
  type Camera,
  type Film,
  type Shot,
  type Stage,
  type Sound,
  type Look,
  type FrameSize,
} from "./model";
import { exportMovie } from "./export";
import { loadImages, renderFrame } from "./render";
export function Dialog({
  title,
  kicker,
  close,
  children,
  wide = false,
}: {
  title: string;
  kicker: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null),
    closeRef = useRef(close),
    id = useId();
  useEffect(() => {
    closeRef.current = close;
  }, [close]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
      if (e.key === "Tab") {
        const all = Array.from(
          ref.current?.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input, textarea, select, a[href], [tabindex="0"]',
          ) ?? [],
        ).filter((e) => e.offsetParent !== null);
        if (!all.length) return;
        const first = all[0],
          last = all[all.length - 1];
        if (
          e.shiftKey &&
          (document.activeElement === first ||
            document.activeElement === ref.current)
        ) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", key);
      previous?.focus();
    };
  }, []);
  return (
    <div
      className="dialog-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className={"studio-dialog " + (wide ? "wide" : "")}
      >
        <header>
          <div>
            <span className="dialog-kicker">{kicker}</span>
            <h2 id={id}>{title}</h2>
          </div>
          <button
            aria-label="إغلاق النافذة"
            className="icon-btn close-btn"
            onClick={close}
          >
            <X size={18} />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}
export function ShotDialog({
  film,
  index,
  add,
  apply,
  remove,
  duplicate,
  move,
  close,
}: {
  film: Film;
  index: number;
  add: boolean;
  apply: (s: Shot) => void;
  remove: () => void;
  duplicate: () => void;
  move: (dir: number) => void;
  close: () => void;
}) {
  const [shot, set] = useState<Shot>(() =>
      add
        ? makeShot("dunes", "s" + Date.now().toString(36), "لقطة جديدة")
        : { ...film.shots[index] },
    ),
    [confirm, ask] = useState(false),
    [error, fail] = useState("");
  const patch = (s: Partial<Shot>) => set({ ...shot, ...s });
  return (
    <Dialog
      title={add ? "إضافة لقطة جديدة" : "تعديل اللقطة"}
      kicker={add ? "NEW SHOT" : "SHOT PROPERTIES"}
      close={close}
    >
      <form
        className="dialog-form"
        onSubmit={(e) => {
          e.preventDefault();
          let durationN = shot.duration;
          const adjusted = {
            ...shot,
            title: shot.title.trim(),
            marks: shot.marks.filter((m) => m.t <= durationN),
          };
          const r = validateFilm(
            JSON.stringify({ ...film, shots: [adjusted] }),
          );
          if (!r.ok) {
            fail(r.message);
            return;
          }
          apply(adjusted);
        }}
      >
        <label className="field">
          اسم اللقطة
          <input
            value={shot.title}
            maxLength={80}
            required
            onChange={(e) => patch({ title: e.target.value })}
          />
        </label>
        <label className="field">بيئة التصوير</label>
        <div className="stage-choices">
          {Object.entries(STAGES).map(([id, s]) => (
            <button
              type="button"
              key={id}
              className={shot.stage === id ? "chosen" : ""}
              onClick={() =>
                patch({ stage: id as Stage, ...(add ? { title: s.name } : {}) })
              }
            >
              <img src={`/frames/${id}-thumb.webp`} alt="" />
              <span>{s.name}</span>
              {shot.stage === id && <Check size={13} />}
            </button>
          ))}
        </div>
        <div className="form-cols">
          <label className="field">
            المدة بالثواني
            <input
              type="number"
              min={1}
              max={120}
              step={0.25}
              required
              value={shot.duration || ""}
              onChange={(e) => patch({ duration: Number(e.target.value) })}
            />
          </label>
          <label className="field">
            حركة الكاميرا
            <select
              value={shot.camera}
              onChange={(e) => patch({ camera: e.target.value as Camera })}
            >
              {Object.entries(CAMERAS).map(([id, n]) => (
                <option key={id} value={id}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="form-cols">
          <label className="field">
            الشخصية
            <select
              value={shot.actor}
              onChange={(e) =>
                patch({ actor: e.target.value as ActorId | "none" })
              }
            >
              {Object.entries(ACTORS).map(([id, a]) => (
                <option key={id} value={id}>
                  {a.name}
                </option>
              ))}
              <option value="none">بيئة بلا شخصية</option>
            </select>
          </label>
          <label className="field">
            الدرجة اللونية
            <select
              value={shot.look ?? "neutral"}
              onChange={(e) => patch({ look: e.target.value as Look })}
            >
              {Object.entries(LOOKS).map(([id, n]) => (
                <option key={id} value={id}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="walk-helper">
          <div>
            <strong>الشخصية واقفة؟</strong>
            <p>
              الحركة تحتاج علامتين على الأقل. أضف علامة وصول، ثم اسحبها باللمس
              من شاشة المعاينة.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              set({
                ...shot,
                marks: [
                  { t: 0, x: 0.18, y: 0.9 },
                  {
                    t: Math.max(
                      1,
                      Math.min(shot.duration, shot.duration * 0.75),
                    ),
                    x: 0.8,
                    y: 0.87,
                  },
                ],
              })
            }
          >
            أضف مشيًا
          </button>
        </div>
        <div className="form-cols">
          <label className="field" hidden>
            المسار الصوتي
            <select
              value={shot.sound}
              onChange={(e) => patch({ sound: e.target.value as Sound })}
            >
              {Object.entries(SOUNDS).map(([id, n]) => (
                <option key={id} value={id}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="field">
          مستوى الصوت{" "}
          <span className="val">{Math.round(shot.volume * 100)}%</span>
          <input
            type="range"
            dir="ltr"
            min={0}
            max={1}
            step=".01"
            value={shot.volume}
            onChange={(e) => patch({ volume: +e.target.value })}
          />
        </label>
        <label className="field">
          نص على الشاشة <small>اختياري</small>
          <input
            value={shot.caption}
            placeholder="اكتب سطرًا يظهر في هذه اللقطة…"
            maxLength={160}
            onChange={(e) => patch({ caption: e.target.value })}
          />
        </label>
        {!add && (
          <div className="edit-actions">
            <button type="button" className="subtle-btn" onClick={duplicate}>
              <Copy size={14} />
              تكرار
            </button>
            <button
              type="button"
              className="subtle-btn"
              onClick={() => move(-1)}
              disabled={index === 0}
            >
              <ChevronUp size={15} />
              تقديم
            </button>
            <button
              type="button"
              className="subtle-btn"
              onClick={() => move(1)}
              disabled={index === film.shots.length - 1}
            >
              <ChevronDown size={15} />
              تأخير
            </button>
            <button
              type="button"
              className="subtle-btn danger"
              disabled={film.shots.length <= 1}
              onClick={() => (confirm ? remove() : ask(true))}
            >
              <Trash2 size={14} />
              {confirm ? "تأكيد الحذف" : "حذف"}
            </button>
          </div>
        )}
        {error && (
          <p className="error-box" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="button orange full-btn">
          {add ? <Plus size={16} /> : <Check size={16} />}{" "}
          {add ? "إضافة إلى الخط الزمني" : "تطبيق التعديلات"}
        </button>
      </form>
    </Dialog>
  );
}
export function ExportDialog({
  film,
  size,
  shot,
  local,
  close,
}: {
  film: Film;
  size: FrameSize;
  shot: Shot;
  local: number;
  close: () => void;
}) {
  const [type, choose] = useState<"video" | "json" | "image">("video"),
    [hd, setHd] = useState(true),
    [busy, work] = useState(false),
    [pct, percent] = useState(0),
    [problem, fail] = useState(""),
    [blob, setBlob] = useState<Blob | null>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  const r = RATIOS[size],
    ext =
      type === "image"
        ? "png"
        : type === "json"
          ? "json"
          : blob?.type.includes("mp4")
            ? "mp4"
            : "webm";
  const actualClose = () => {
    abort.current?.abort();
    close();
  };
  const go = async () => {
    if (busy) {
      abort.current?.abort();
      return;
    }
    if (blob) {
      downloadFile(blob, film.title + "." + ext);
      return;
    }
    fail("");
    if (type === "json") {
      downloadFile(JSON.stringify(film, null, 2), film.title + ".rakan.json");
      return;
    }
    work(true);
    abort.current = new AbortController();
    try {
      let file: Blob;
      if (type === "image") {
        const c = document.createElement("canvas");
        c.width = r.width;
        c.height = r.height;
        renderFrame(c, await loadImages(), shot, local);
        file = await new Promise<Blob>((res, rej) =>
          c.toBlob(
            (b) => (b ? res(b) : rej(Error("تعذّر حفظ الإطار."))),
            "image/png",
          ),
        );
      } else
        file = await exportMovie(film, size, hd, percent, abort.current.signal);
      if (!abort.current.signal.aborted) {
        setBlob(file);
        downloadFile(
          file,
          film.title +
            "." +
            (type === "image"
              ? "png"
              : file.type.includes("mp4")
                ? "mp4"
                : "webm"),
        );
      }
    } catch (e) {
      fail(e instanceof Error ? e.message : "تعذّر التصدير.");
    } finally {
      work(false);
    }
  };
  return (
    <Dialog title="تصدير الفيلم" kicker="RENDER & EXPORT" close={actualClose}>
      <div
        className="export-banner"
        style={{ backgroundImage: `url(/frames/${shot.stage}-poster.webp)` }}
      >
        <div>
          <small>RAKAN ORIGINAL</small>
          <strong>{film.title}</strong>
        </div>
      </div>
      <div className="format-grid">
        {(
          [
            ["video", FilmIcon, "فيديو"],
            ["json", Code2, "سيناريو JSON"],
            ["image", FrameIcon, "إطار ثابت"],
          ] as const
        ).map(([id, Icon, text]) => (
          <button
            key={id}
            className={id === type ? "chosen" : ""}
            disabled={busy}
            onClick={() => {
              choose(id);
              setBlob(null);
              fail("");
            }}
          >
            <Icon size={19} />
            {text}
          </button>
        ))}
      </div>
      {type === "video" && (
        <label className="field">
          دقة التصدير
          <select
            disabled={busy}
            value={hd ? "full" : "small"}
            onChange={(e) => {
              setHd(e.target.value === "full");
              setBlob(null);
            }}
          >
            <option value="full">
              جودة عالية · {r.width} × {r.height}
            </option>
            <option value="small">
              حجم أخف · {Math.round(r.width / 3) * 2} ×{" "}
              {Math.round(r.height / 3) * 2}
            </option>
          </select>
        </label>
      )}
      <div className="export-facts">
        <span>
          المدة <b>{stamp(duration(film))}</b>
        </span>
        <span>
          اللقطات <b>{film.shots.length}</b>
        </span>
        <span>
          الإطارات <b>24 FPS</b>
        </span>
      </div>
      <p className="helper-text">
        {type === "video"
          ? "يُسجَّل الفيلم بصورته وصوته على جهازك. اترك النافذة مفتوحة طوال مدة الفيلم."
          : "image" === type
            ? "صورة عالية الدقة للإطار الحالي، بدون أدوات الاستوديو."
            : "ملف قابل للتحرير يتضمن ترتيب اللقطات وحركة الكاميرا والشخصية والصوت."}
      </p>
      {busy && (
        <div className="render-progress">
          <span style={{ width: pct + "%" }} />
        </div>
      )}
      {problem && (
        <p className="error-box" role="alert">
          {problem}
        </p>
      )}
      {blob && (
        <p className="success-box">
          <Check size={15} />
          الملف جاهز للتنزيل · {(blob.size / 1048576).toFixed(1)} MB
        </p>
      )}
      <button className="button orange full-btn" onClick={() => void go()}>
        {busy ? (
          <LoaderCircle className="spin" size={16} />
        ) : (
          <Download size={16} />
        )}{" "}
        {busy
          ? `تصدير ${pct}% · إلغاء`
          : blob
            ? "تنزيل مرة أخرى"
            : type === "json"
              ? "تنزيل السيناريو"
              : type === "image"
                ? "حفظ الإطار"
                : "بدء تصدير الفيديو"}
      </button>
    </Dialog>
  );
}
export type SavedFilm = {
  id: number;
  title: string;
  film: Film;
  updatedAt: string;
};
// يجلب قائمة المشاريع المحفوظة، ويُرمى خطأ عند الفشل.
async function loadSavedFilms(): Promise<SavedFilm[]> {
  const r = await fetch("/api/films", { cache: "no-store" });
  if (!r.ok) throw Error();
  const data = await r.json();
  return data.films;
}

export function ProjectsDialog({
  openFilm,
  newFilm,
  close,
}: {
  openFilm: (s: SavedFilm) => void;
  newFilm: () => void;
  close: () => void;
}) {
  const [rows, set] = useState<SavedFilm[] | null>(null),
    [err, fail] = useState(""),
    [confirm, ask] = useState<number | null>(null);
  const refresh = async () => {
    fail("");
    try {
      set(await loadSavedFilms());
    } catch {
      fail("تعذّر جلب المشاريع المحفوظة.");
    }
  };
  useEffect(() => {
    let active = true;
    loadSavedFilms()
      .then((films) => {
        if (active) set(films);
      })
      .catch(() => {
        if (active) fail("تعذّر جلب المشاريع المحفوظة.");
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <Dialog title="مشاريعي" kicker="PROJECT ARCHIVE" close={close}>
      <p className="helper-text">
        نسخ محفوظة في مساحة العمل. تُستعاد مسودتك الأخيرة تلقائيًا على هذا الجهاز.
      </p>
      <button className="button outline full-btn" onClick={newFilm}>
        <Plus size={16} />
        مشروع جديد
      </button>
      {err ? (
        <p className="error-box">
          {err} <button onClick={() => void refresh()}>إعادة المحاولة</button>
        </p>
      ) : rows === null ? (
        <p className="empty-msg">
          <LoaderCircle size={18} className="spin" />
          جاري التحميل…
        </p>
      ) : !rows.length ? (
        <div className="empty-state">
          <FolderOpen size={34} />
          <strong>المكتبة تنتظر فيلمك الأول</strong>
          <p>اضغط «حفظ المشروع» ليظهر هنا.</p>
        </div>
      ) : (
        <div className="project-list">
          {rows.map((s) => (
            <div key={s.id}>
              <button onClick={() => openFilm(s)}>
                <img
                  src={`/frames/${s.film.shots[0].stage}-thumb.webp`}
                  alt=""
                />
                <span>
                  <strong>{s.title}</strong>
                  <small>
                    {s.film.shots.length} لقطات ·{" "}
                    {new Date(s.updatedAt).toLocaleDateString("ar")}
                  </small>
                </span>
              </button>
              <button
                className="icon-btn danger"
                aria-label={"حذف المشروع " + s.title}
                onClick={async () => {
                  if (confirm !== s.id) {
                    ask(s.id);
                    return;
                  }
                  try {
                    const r = await fetch("/api/scripts/" + s.id, {
                      method: "DELETE",
                    });
                    if (!r.ok) throw Error();
                    await refresh();
                    ask(null);
                  } catch {
                    fail("تعذّر حذف المشروع.");
                  }
                }}
              >
                {confirm === s.id ? <Check size={16} /> : <Trash2 size={15} />}
              </button>
            </div>
          ))}
        </div>
      )}
    </Dialog>
  );
}
