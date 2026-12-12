"use client";
import {
  useEffect,
  useState,
  useRef,
  type CSSProperties,
  type PointerEvent,
} from "react";
import {
  MonitorPlay,
  ChevronDown,
  Hand,
  Maximize,
  Minimize,
  Volume2,
  VolumeX,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  LoaderCircle,
} from "lucide-react";
import {
  duration,
  locate,
  shotStart,
  stamp,
  RATIOS,
  FPS,
  limit,
  type Film,
  type Shot,
  type FrameSize,
  type Mark,
} from "./model";
import { loadImages, renderFrame, pointerWorld, type Images } from "./render";
import type { Transport } from "./use-transport";
export function Monitor({
  film,
  transport: p,
  size,
  setSize,
  onMark,
  onWalk,
  onClearMarks,
  notify,
}: {
  film: Film;
  transport: Transport;
  size: FrameSize;
  setSize: (s: FrameSize) => void;
  onMark: (mark: Mark) => void;
  onWalk: () => void;
  onClearMarks: () => void;
  notify: (m: string) => void;
}) {
  const { shot, index, local } = locate(film, p.time),
    total = duration(film);
  const c = useRef<HTMLCanvasElement>(null),
    root = useRef<HTMLDivElement>(null);
  const [images, ready] = useState<Images | null>(null),
    [error, fail] = useState(""),
    [retry, again] = useState(0),
    [hand, edit] = useState(false),
    [expanded, expand] = useState(false),
    [drag, setDrag] = useState<Mark | null>(null),
    [selected, setSelected] = useState<string | null>(null);
  const isDrag = useRef(false),
    point = useRef<Mark | null>(null);
  const ratio = RATIOS[size];
  useEffect(() => {
    let alive = true;
    loadImages()
      .then((i) => {
        if (alive) {
          ready(i);
          fail("");
        }
      })
      .catch((e) => {
        if (alive) fail(e.message);
      });
    return () => {
      alive = false;
    };
  }, [retry]);
  useEffect(() => {
    if (!c.current || !images) return;
    const showing: Shot = drag ? { ...shot, marks: [{ ...drag, t: 0 }] } : shot;
    renderFrame(c.current, images, showing, local);
  }, [shot, local, images, drag, size]);
  useEffect(() => {
    const f = () => expand(!!document.fullscreenElement);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") expand(false);
    };
    document.addEventListener("fullscreenchange", f);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("fullscreenchange", f);
      document.removeEventListener("keydown", key);
    };
  }, []);
  const full = async () => {
    if (expanded) {
      if (document.fullscreenElement) await document.exitFullscreen();
      expand(false);
    } else if (root.current?.requestFullscreen) {
      try {
        await root.current.requestFullscreen();
        expand(true);
      } catch {
        expand(true);
      }
    } else expand(true);
  };
  const calc = (e: PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    const v = pointerWorld(
      shot,
      local,
      (e.clientX - r.left) / r.width,
      (e.clientY - r.top) / r.height,
    );
    return {
      t: Math.round(local * FPS) / FPS,
      x: +v.x.toFixed(4),
      y: +v.y.toFixed(4),
    };
  };
  const jump = (dir: number) =>
    p.seek(shotStart(film, limit(index + dir, 0, film.shots.length - 1)));
  return (
    <section
      ref={root}
      className={
        "studio-panel monitor-panel" + (expanded ? " is-expanded" : "")
      }
      aria-label="شاشة المعاينة"
    >
      <div className="panel-heading">
        <div className="heading-name">
          <MonitorPlay size={17} />
          <h2>شاشة المعاينة</h2>
        </div>
        <div className="preview-tags">
          <span className="fhd">FHD</span>
          <label className="ratio-select">
            <span>{ratio.label}</span>
            <ChevronDown size={11} />
            <select
              aria-label="نسبة أبعاد الفيلم"
              value={size}
              onChange={(e) => {
                p.pause();
                setSize(e.target.value as FrameSize);
              }}
            >
              {Object.entries(RATIOS).map(([id, r]) => (
                <option value={id} key={id}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <div
        className={
          "screen-window " + (size === "portrait" ? "vertical-screen" : "")
        }
      >
        <div
          className={"camera-feed" + (hand ? " touch-direct" : "")}
          style={{ "--ratio": ratio.width / ratio.height } as CSSProperties}
          onPointerDown={(e) => {
            if (!hand || shot.actor === "none" || !images) return;
            p.pause();
            isDrag.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            point.current = calc(e);
            setDrag(point.current);
          }}
          onPointerMove={(e) => {
            if (isDrag.current) {
              point.current = calc(e);
              setDrag(point.current);
            }
          }}
          onPointerUp={() => {
            if (isDrag.current && point.current) {
              isDrag.current = false;
              onMark(point.current);
              point.current = null;
              setDrag(null);
            }
          }}
          onPointerCancel={() => {
            isDrag.current = false;
            setDrag(null);
          }}
        >
          <img
            src={`/frames/${shot.stage}-poster.webp`}
            alt={shot.title}
            className="preview-poster"
            fetchPriority="high"
          />
          <canvas
            ref={c}
            width={ratio.width}
            height={ratio.height}
            style={{ opacity: images ? 1 : 0 }}
            aria-label={"لقطة " + shot.title}
          />
          <div className="view-vignette" />
          <i className="gate-corner tl" />
          <i className="gate-corner tr" />
          <i className="gate-corner bl" />
          <i className="gate-corner br" />
          <div className="monitor-hud">
            <span className="live-chip">
              <i /> {p.playing ? "PLAYBACK" : "PREVIEW"}
            </span>
            <span className="cam-chip">CAM A</span>
          </div>
          <div className="shot-caption">
            <span className="latin scene-take">
              SCENE {String(index + 1).padStart(2, "0")} <b>/</b> TAKE 01
            </span>
            <strong>{shot.title}</strong>
          </div>
          <div className="film-specs">
            {shot.lens} MM <span>•</span> 24 FPS
          </div>
          {error && (
            <button className="load-err" onClick={() => again((n) => n + 1)}>
              تعذّر تحميل اللوحات · إعادة المحاولة
            </button>
          )}
        </div>
      </div>
      {hand && (
        <div className="hand-panel">
          <div className="hand-top">
            <span className="hand-tip">
              <Hand size={12} />{" "}
              {selected
                ? `المحدد: ${selected} · ${p.time.toFixed(1)}ث`
                : "المس شخصية، ثم اسحب لإضافة علامة في هذا التوقيت"}
            </span>
            <span className="mark-count">
              {shot.marks.length} علامة ·{" "}
              {shot.marks.length < 2 ? "واقفة" : "تتحرك"}
            </span>
          </div>
          <div className="walk-strip">
            <button type="button" className="walk-btn" onClick={onWalk}>
              أضف مشيًا تلقائيًا
            </button>
            <button
              type="button"
              className="mark-clear"
              onClick={onClearMarks}
              disabled={shot.marks.length < 2}
            >
              امسح ما بعد البداية
            </button>
          </div>
          <div className="mark-chips">
            {shot.marks.map((m, i) => (
              <span key={`${m.t}-${i}`} className="mark-chip">
                {i + 1}. {m.t.toFixed(1)}ث · {Math.round(m.x * 100)}٪ ·{" "}
                {Math.round(m.y * 100)}٪
              </span>
            ))}
          </div>
          {!selected ? (
            <p className="hand-idle">
              اختر المسافر أو التاجر من الكادر. اللمس عند زمن مختلف يضيف علامة
              جديدة ويصنع الحركة.
            </p>
          ) : null}
        </div>
      )}
      <input
        type="range"
        className="progress-scrub"
        dir="ltr"
        aria-label="موضع التشغيل"
        min="0"
        max={total}
        step={1 / FPS}
        value={p.time}
        style={{ "--pct": `${(p.time / total) * 100}%` } as CSSProperties}
        onChange={(e) => p.seek(+e.target.value)}
      />
      <div className="transport-bar">
        <div className="time-display" dir="ltr">
          <strong>{stamp(p.time, true)}</strong>
          <span>/</span>
          <small>{stamp(total, true)}</small>
        </div>
        <div className="play-controls" dir="ltr">
          <button
            className="icon-btn"
            aria-label="اللقطة السابقة"
            onClick={() => jump(-1)}
          >
            <SkipBack size={15} fill="currentColor" />
          </button>
          <button
            className="play-big"
            aria-label={p.playing ? "إيقاف مؤقت" : "تشغيل الفيلم"}
            onClick={() => {
              edit(false);
              void p.play();
            }}
            disabled={!images}
          >
            {p.starting ? (
              <LoaderCircle className="spin" size={17} />
            ) : p.playing ? (
              <Pause size={17} fill="currentColor" />
            ) : (
              <Play size={17} fill="currentColor" />
            )}
          </button>
          <button
            className="icon-btn"
            aria-label="اللقطة التالية"
            onClick={() => jump(1)}
          >
            <SkipForward size={15} fill="currentColor" />
          </button>
        </div>
        <div className="monitor-tools">
          <button
            className={"icon-btn hand-tool " + (hand ? "tool-on" : "")}
            title="تسجيل موضع الشخصية"
            aria-label="تحريك الشخصية"
            aria-pressed={hand}
            onClick={() => {
              if (shot.actor === "none") {
                notify("أضف المسافر من المكتبة أولًا.");
                return;
              }
              p.pause();
              edit(!hand);
            }}
          >
            <Hand size={16} />
          </button>
          <button
            className="icon-btn"
            title={p.muted ? "تشغيل الصوت" : "كتم الصوت"}
            aria-label={p.muted ? "تشغيل الصوت" : "كتم الصوت"}
            onClick={p.mute}
          >
            {p.muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
          <span className="tool-divider" />
          <button
            className="icon-btn"
            title="ملء الشاشة"
            aria-label="ملء الشاشة"
            onClick={() => void full()}
          >
            {expanded ? <Minimize size={16} /> : <Maximize size={16} />}
          </button>
        </div>
      </div>
    </section>
  );
}
