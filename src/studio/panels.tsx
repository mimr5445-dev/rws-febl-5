"use client";
import {
  ListOrdered,
  Plus,
  MoreHorizontal,
  SlidersHorizontal,
  ChevronDown,
  Video,
  Aperture,
} from "lucide-react";
import {
  CAMERAS,
  LOOKS,
  STAGES,
  stamp,
  type Film,
  type Shot,
  type Camera,
  type Look,
} from "./model";
export function ShotPanels({
  film,
  index,
  onSelect,
  add,
  edit,
  change,
}: {
  film: Film;
  index: number;
  onSelect: (i: number) => void;
  add: () => void;
  edit: (i: number) => void;
  change: (s: Partial<Shot>) => void;
}) {
  const shot = film.shots[index];
  return (
    <aside className="inspector">
      <section className="studio-panel shot-panel">
        <div className="panel-heading">
          <div className="heading-name">
            <ListOrdered size={17} />
            <h2>قائمة اللقطات</h2>
            <b className="count-tag">
              {String(film.shots.length).padStart(2, "0")}
            </b>
          </div>
          <span className="minor-en">SHOT LIST</span>
        </div>
        <div className="shot-list">
          {film.shots.map((s, i) => (
            <div
              className={"shot-row " + (i === index ? "selected" : "")}
              key={s.id}
            >
              <button
                className="shot-select"
                aria-pressed={i === index}
                onClick={() => onSelect(i)}
              >
                <div className="shot-thumb">
                  <img src={`/frames/${s.stage}-thumb.webp`} alt="" />
                  <span>{String(i + 1).padStart(2, "0")}</span>
                </div>
                <div className="shot-text">
                  <strong>{s.title}</strong>
                  <p>
                    <span>{STAGES[s.stage].name}</span>
                    <i /> <code>{stamp(s.duration)}</code>
                  </p>
                </div>
              </button>
              <button
                className="icon-btn shot-more"
                aria-label={"تعديل " + s.title}
                title="خصائص اللقطة"
                onClick={() => edit(i)}
              >
                <MoreHorizontal size={16} />
              </button>
            </div>
          ))}
        </div>
        <button className="add-shot" onClick={add}>
          <Plus size={15} />
          إضافة لقطة
        </button>
      </section>
      <section className="studio-panel settings-panel">
        <div className="panel-heading">
          <div className="heading-name">
            <SlidersHorizontal size={16} />
            <h2>خصائص اللقطة</h2>
          </div>
          <span className="selected-mark">
            SHOT {String(index + 1).padStart(2, "0")}
          </span>
        </div>
        <div className="quick-form">
          <label>
            <span>
              <Video size={13} /> حركة الكاميرا
            </span>
            <div className="select-box">
              <select
                value={shot.camera}
                onChange={(e) => change({ camera: e.target.value as Camera })}
              >
                {Object.entries(CAMERAS).map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
              <ChevronDown size={12} />
            </div>
          </label>
          <label>
            <span>
              <Aperture size={13} /> العدسة
            </span>
            <div className="select-box">
              <select
                value={shot.lens}
                onChange={(e) => change({ lens: +e.target.value })}
              >
                {[24, 35, 50, 85].map((v) => (
                  <option value={v} key={v}>
                    {v} mm
                  </option>
                ))}
              </select>
              <ChevronDown size={12} />
            </div>
          </label>
          <label>
            <span>
              <Aperture size={13} /> الدرجة اللونية
            </span>
            <div className="select-box">
              <select
                value={shot.look ?? "neutral"}
                onChange={(e) => change({ look: e.target.value as Look })}
              >
                {Object.entries(LOOKS).map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
              <ChevronDown size={12} />
            </div>
          </label>
        </div>
      </section>
    </aside>
  );
}
