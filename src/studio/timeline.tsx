"use client";
import {
  useState,
  useRef,
  memo,
  type CSSProperties,
  type PointerEvent,
} from "react";
import {
  AudioLines,
  Film as FilmIcon,
  ListVideo,
  Minus,
  Plus,
  Undo2,
  Redo2,
  Clock3,
} from "lucide-react";
import { duration, stamp, SOUNDS, type Film, type Sound } from "./model";
import type { Transport } from "./use-transport";
import waveforms from "./waveforms.json";
function Waveform({
  sound,
  volume,
  seconds,
}: {
  sound: Sound;
  volume: number;
  seconds: number;
}) {
  const peaks =
      (waveforms as Record<string, number[]>)[sound] ?? waveforms.wind,
    count = Math.min(270, Math.max(40, Math.round(seconds * 18)));
  return (
    <svg
      className="wave-svg"
      viewBox={`0 0 ${count * 3} 44`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {Array.from({ length: count }, (_, i) => {
        const h =
          sound === "silence"
            ? 1
            : Math.max(
                1,
                peaks[
                  Math.floor(
                    ((((i / count) * seconds) % 12) / 12) * peaks.length,
                  )
                ] *
                  Math.sqrt(volume) *
                  58,
              );
        return (
          <path
            key={i}
            d={`M${i * 3 + 1} ${22 - h / 2}v${h}`}
            stroke="currentColor"
            strokeWidth="1.7"
          />
        );
      })}
    </svg>
  );
}
const Wave = memo(Waveform);
export function Timeline({
  film,
  p,
  index,
  onSelect,
  onEdit,
  undo,
  redo,
  canUndo,
  canRedo,
}: {
  film: Film;
  p: Transport;
  index: number;
  onSelect: (n: number) => void;
  onEdit: (n: number) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}) {
  const [zoom, setZoom] = useState(1),
    [scrub, setScrub] = useState(false);
  const ruler = useRef<HTMLDivElement>(null),
    total = duration(film);
  const ticks = 6;
  const at = (e: PointerEvent) => {
    if (!ruler.current) return;
    const r = ruler.current.getBoundingClientRect();
    p.seek(((e.clientX - r.left) / r.width) * total);
  };
  return (
    <section className="studio-panel timeline-panel">
      <div className="panel-heading">
        <div className="heading-name">
          <ListVideo size={18} />
          <h2>الخط الزمني</h2>
          <span className="minor-en">TIMELINE</span>
        </div>
        <div className="timeline-tools">
          <button
            className="icon-btn"
            disabled={!canUndo}
            title="تراجع"
            aria-label="تراجع"
            onClick={undo}
          >
            <Undo2 size={15} />
          </button>
          <button
            className="icon-btn"
            disabled={!canRedo}
            title="إعادة"
            aria-label="إعادة"
            onClick={redo}
          >
            <Redo2 size={15} />
          </button>
          <i className="tool-divider" />
          <div className="zoom-group" dir="ltr">
            <button
              aria-label="تصغير الخط الزمني"
              className="icon-btn"
              disabled={zoom === 1}
              onClick={() => setZoom((z) => Math.max(1, z - 0.5))}
            >
              <Minus size={13} />
            </button>
            <span>{zoom * 100}%</span>
            <button
              aria-label="تكبير الخط الزمني"
              className="icon-btn"
              disabled={zoom === 3}
              onClick={() => setZoom((z) => Math.min(3, z + 0.5))}
            >
              <Plus size={13} />
            </button>
          </div>
        </div>
      </div>
      <div className="time-work">
        <div className="track-labels">
          <div className="ruler-label">
            <Clock3 size={12} />
            <span>الزمن</span>
          </div>
          <div className="track-name">
            <FilmIcon size={15} />
            <div>
              الصورة<small>VIDEO 01</small>
            </div>
          </div>
          <div className="track-name audio-name">
            <AudioLines size={16} />
            <div>
              الصوت<small>AUDIO 01</small>
            </div>
          </div>
        </div>
        <div className="timeline-scroll" dir="ltr">
          <div className="sequence-body" style={{ width: `${zoom * 100}%` }}>
            <div
              className="ruler"
              ref={ruler}
              onPointerDown={(e) => {
                setScrub(true);
                e.currentTarget.setPointerCapture(e.pointerId);
                at(e);
              }}
              onPointerMove={(e) => {
                if (scrub) at(e);
              }}
              onPointerUp={() => setScrub(false)}
              onPointerCancel={() => setScrub(false)}
              title="اسحب للتنقّل زمنيًا"
            >
              {Array.from({ length: ticks + 1 }, (_, i) => (
                <span key={i} style={{ left: `${(i / ticks) * 100}%` }}>
                  {stamp((total * i) / ticks)}
                </span>
              ))}
            </div>
            <div className="video-track">
              {film.shots.map((s, i) => (
                <button
                  key={s.id}
                  className={
                    "video-clip " + (i === index ? "clip-selected" : "")
                  }
                  style={
                    {
                      flex: s.duration,
                      "--thumb": `url(/frames/${s.stage}-thumb.webp)`,
                    } as CSSProperties
                  }
                  onClick={() => onSelect(i)}
                  onDoubleClick={() => onEdit(i)}
                  title={s.title + " · " + s.duration + "s"}
                >
                  <span className="clip-title" dir="rtl">
                    <span className="clip-no">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    {s.title}
                  </span>
                </button>
              ))}
            </div>
            <div className="audio-track">
              {film.shots.map((s, i) => (
                <button
                  className="audio-clip"
                  style={{ flex: s.duration }}
                  key={s.id}
                  title={SOUNDS[s.sound]}
                  onClick={() => onEdit(i)}
                >
                  <Wave
                    sound={s.sound}
                    volume={s.volume}
                    seconds={s.duration}
                  />
                  <span dir="rtl">
                    {s.sound === "silence" ? (
                      "صمت"
                    ) : i === 0 ? (
                      <>
                        <AudioLines size={11} />
                        {SOUNDS[s.sound]}
                      </>
                    ) : null}
                  </span>
                </button>
              ))}
            </div>
            <div
              className="playhead"
              style={{ left: `${Math.min(99.9, (p.time / total) * 100)}%` }}
            >
              <i />
            </div>
          </div>
        </div>
      </div>
      <div className="timeline-foot">
        <span>
          <i className="little-dot orange-dot" /> {film.shots.length} لقطات{" "}
          <b>·</b> مساران
        </span>
        <span className="mono" dir="ltr">
          24 FPS <b>/</b> {stamp(total)} TOTAL
        </span>
      </div>
    </section>
  );
}
