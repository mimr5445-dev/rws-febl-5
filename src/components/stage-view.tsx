"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Captions,
  Camera,
  Clapperboard,
  Hand,
  Pause,
  Play,
  RotateCcw,
  Target,
  VolumeX,
} from "lucide-react";
import { POSITIONS } from "@/engine/assets";
import { StudioWorld, type FrameInfo } from "@/engine/world";
import type { RakanScript } from "@/engine/validate";
import { EXAMPLE_SCRIPT } from "@/engine/assets";
import { createValueStore } from "@/lib/value-store";

export type TimelineEvent = { t: number; label: string; key: string };

const POSITION_LABELS: Record<string, string> = {
  left_edge: "الحافة اليسرى",
  market_left: "يسار السوق",
  center: "الوسط",
  front_center: "المقدمة",
  ground_center: "نقطة الارتطام",
  right_edge: "الحافة اليمنى",
  door_right: "عند الباب",
  far_left: "العمق يسار",
  far_right: "العمق يمين",
  back_alley: "عمق الحارة",
};

const CAMERA_CHIPS = [
  ["establishing", "تأسيسية"],
  ["close_up", "قريبة"],
  ["tracking", "مرافقة"],
  ["high_crane", "رافعة"],
  ["handheld", "محمولة"],
  ["over_shoulder", "خلف الكتف"],
  ["static_wide", "واسعة ثابتة"],
] as const;

// عنوان المثال الثابت يُقرأ مرة واحدة من الملف، ولا يحتاج حالة.
const EXAMPLE_TITLE: string | null = (() => {
  try {
    return (JSON.parse(EXAMPLE_SCRIPT) as RakanScript).title;
  } catch {
    return null;
  }
})();

export function StageView({
  run,
  events,
  onInsert,
}: {
  run: { script: RakanScript; nonce: number } | null;
  events: TimelineEvent[];
  onInsert: (commands: Record<string, unknown>[], label: string) => boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<StudioWorld | null>(null);
  const [frame, setFrame] = useState<FrameInfo>({
    progress: 0,
    duration: 0,
    caption: null,
    black: 0,
    ended: false,
    running: false,
  });
  const [hand, setHand] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [here, setHere] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [fatalStore] = useState(() => createValueStore<string | null>(null));
  const fatal = useSyncExternalStore(fatalStore.subscribe, fatalStore.get, () => null);
  const lastPaint = useRef(0);
  const timeRef = useRef(0);
  const selectedRef = useRef<string | null>(null);
  const hereRef = useRef<string | null>(null);
  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let world: StudioWorld;
    try {
      world = new StudioWorld(container, (info) => {
      timeRef.current = info.progress;
      const sel = selectedRef.current;
      const at = sel ? world.nearestPosition(sel) : null;
      if (at !== hereRef.current) {
        hereRef.current = at;
        setHere(at);
      }
      const now = performance.now();
      setFrame((previous) => {
        const important =
          previous.caption !== info.caption ||
          previous.ended !== info.ended ||
          previous.running !== info.running ||
          previous.duration !== info.duration ||
          Math.abs(previous.black - info.black) > 0.02 ||
          Math.abs(previous.progress - info.progress) > 0.24;
        if (!important && now - lastPaint.current < 120) return previous;
        lastPaint.current = now;
        return info;
      });
      });
    } catch {
      fatalStore.set("تعذّر تشغيل WebGL على هذا الجهاز. المحرك يحتاج متصفحاً يدعم الرسوم ثلاثية الأبعاد.");
      return;
    }
    worldRef.current = world;
    if (!run) {
      try {
        const example = JSON.parse(EXAMPLE_SCRIPT) as RakanScript;
        world.load(example);
      } catch {
        // المثال ثابت داخل المستودع.
      }
    }
    return () => {
      world.dispose();
      worldRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  useEffect(() => {
    if (run && worldRef.current) {
      worldRef.current.load(run.script);
      worldRef.current.play();
    }
  }, [run]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 1800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const insert = (commands: Record<string, unknown>[], label: string) => {
    const ok = onInsert(commands, label);
    setToast(ok ? `سُجّل على الخط: ${label}` : "السيناريو الحالي غير صالح JSON — صححه في التبويب المخصص ثم أعد");
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!hand || !worldRef.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const id = worldRef.current.pick(event.clientX, event.clientY);
    setSelected(id);
    worldRef.current.select(id);
    void rect;
  };

  const progress = frame.duration > 0 ? frame.progress / frame.duration : 0;
  const sceneTitle = run ? run.script.title : (EXAMPLE_TITLE ?? "بانتظار ملف السيناريو");
  const currentEvent = [...events]
    .reverse()
    .find((event) => event.t <= frame.progress + 0.001);

  if (fatal) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 bg-[#050505] px-6 text-center">
        <p className="text-[10px] uppercase tracking-[0.22em] text-[#e0c17a]">WEBGL UNAVAILABLE</p>
        <p className="text-sm leading-relaxed text-[#d8cdbb]">{fatal}</p>
        <p className="text-[11px] leading-relaxed text-[#6f665a]">
          المكتبة ودليل المخرج ومحرر السيناريو تعمل بلا رسوم — يمكنك متابعة العمل على السيناريو.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-[#050505]">
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div
          ref={containerRef}
          onPointerDown={handlePointerDown}
          className="absolute inset-0"
          aria-label="خشبة الاستوديو ثلاثية الأبعاد"
          style={{ cursor: hand ? "crosshair" : "default" }}
        />

        <div className="pointer-events-none absolute right-3 top-3 flex items-center gap-2 rounded-full border border-white/10 bg-black/55 px-3 py-1 backdrop-blur-sm">
          <Clapperboard size={13} className="text-[#e0c17a]" strokeWidth={1.8} />
          <span className="max-w-40 truncate text-[11px] text-[#e9dcc3]">{sceneTitle}</span>
        </div>

        <button
          onClick={() => {
            setHand((value) => !value);
            if (hand) {
              setSelected(null);
              worldRef.current?.select(null);
            }
          }}
          className={`absolute left-3 top-3 flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[11px] backdrop-blur-sm ${
            hand ? "border-[#e0c17a]/70 bg-[#e0c17a] text-[#171207]" : "border-white/12 bg-black/55 text-[#d8cdbb]"
          }`}
        >
          <Hand size={13} strokeWidth={2} />
          {hand ? "اليد مفعّلة" : "اليد"}
        </button>

        <div className="pointer-events-none absolute inset-x-0 top-0 h-5 bg-black transition-opacity" style={{ opacity: frame.running ? 0.85 : 0 }} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-5 bg-black transition-opacity" style={{ opacity: frame.running ? 0.85 : 0 }} />
        <div className="pointer-events-none absolute inset-0 bg-black transition-opacity duration-100" style={{ opacity: frame.black }} />

        {frame.caption ? (
          <div className="pointer-events-none absolute inset-x-4 bottom-7 text-center">
            <p className="inline-block rounded-xl border border-white/10 bg-black/65 px-5 py-2 text-lg leading-snug text-[#f4ecdf] backdrop-blur-md">
              {frame.caption}
            </p>
          </div>
        ) : null}

        {toast ? (
          <div className="pointer-events-none absolute inset-x-0 top-12 flex justify-center">
            <p className="rounded-full border border-[#e0c17a]/35 bg-black/70 px-4 py-1.5 text-[11px] text-[#e0c17a] backdrop-blur-md">{toast}</p>
          </div>
        ) : null}

        {frame.ended ? (
          <div className="absolute inset-0 grid place-items-center bg-black/35">
            <button
              onClick={() => worldRef.current?.restart()}
              className="flex items-center gap-2 rounded-full border border-[#e0c17a]/40 bg-[#e0c17a] px-5 py-3 font-semibold text-[#171207] shadow-[0_10px_40px_rgba(224,193,122,0.35)] active:scale-95"
            >
              <RotateCcw size={17} strokeWidth={2.2} />
              أعد المشهد
            </button>
          </div>
        ) : null}
      </div>

      {hand ? (
        <div className="max-h-[38%] overflow-y-auto border-t border-[#e0c17a]/25 bg-[#100d0a] px-3 py-2.5">
          <div className="flex items-center gap-2 text-[11px] text-[#e0c17a]">
            <Target size={13} />
            {selected ? (
              <span>
                المحدد: <strong>{selected}</strong> عند <code dir="ltr" className="text-[#d8cdbb]">{here ?? "center"}</code> · تسجيل عند {frame.progress.toFixed(1)}ث
              </span>
            ) : (
              <span className="text-[#a89a86]">المس شخصية أو آلية على الخشبة لتسجيل حركتها كسيناريو</span>
            )}
          </div>

          {selected ? (
            <>
              <p className="mt-2 text-[10px] uppercase tracking-[0.16em] text-[#6f665a]">الوجهة</p>
              <div className="mt-1 flex gap-1.5 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
                {Object.keys(POSITIONS).map((pos) => (
                  <button
                    key={pos}
                    onClick={() =>
                      insert(
                        [
                          selected === "breaker"
                            ? { t: Number(timeRef.current.toFixed(2)), do: "vehicle", id: selected, action: "drive", from: worldRef.current?.nearestPosition(selected), to: pos, dur: 2.6 }
                            : { t: Number(timeRef.current.toFixed(2)), do: "actor", id: selected, action: "walk", from: worldRef.current?.nearestPosition(selected), to: pos, dur: 2.2, mood: "focused" },
                        ],
                        `${POSITION_LABELS[pos] ?? pos}`,
                      )
                    }
                    className="min-h-9 shrink-0 rounded-full border border-white/12 px-3 text-[11px] text-[#d8cdbb] active:scale-95"
                  >
                    {POSITION_LABELS[pos] ?? pos}
                  </button>
                ))}
              </div>

              <p className="mt-2 text-[10px] uppercase tracking-[0.16em] text-[#6f665a]">الفعل</p>
              <div className="mt-1 flex gap-1.5 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
                {selected === "breaker" ? (
                  <>
                    <button
                      onClick={() =>
                        insert(
                          [
                            { t: Number(timeRef.current.toFixed(2)), do: "vehicle", id: selected, action: "fire", target: "ground_center", dur: 1.7 },
                            { t: Number(timeRef.current.toFixed(2)), do: "sound", asset: "cannon_report", gain: 0.95 },
                            { t: Number((timeRef.current + 0.3).toFixed(2)), do: "sound", asset: "impact_ground", gain: 0.8 },
                          ],
                          "إطلاق مع صوت متزامن",
                        )
                      }
                      className="min-h-9 shrink-0 rounded-full border border-[#9d3d34]/50 bg-[#9d3d34]/20 px-3 text-[11px] text-[#f0c4bd] active:scale-95"
                    >
                      أطلق + صوت
                    </button>
                    <button
                      onClick={() => insert([{ t: Number(timeRef.current.toFixed(2)), do: "sound", asset: "vehicle_idle", gain: 0.42, dur: 5 }], "خرير محرك")}
                      className="min-h-9 shrink-0 rounded-full border border-white/12 px-3 text-[11px] text-[#d8cdbb] active:scale-95"
                    >
                      خرير محرك
                    </button>
                  </>
                ) : (
                  ([
                    ["walk", "يمشي"],
                    ["run", "يجري"],
                    ["point", "يشير"],
                    ["aim", "يستهدف"],
                    ["idle", "يهدأ"],
                  ] as const).map(([action, label]) => (
                    <button
                      key={action}
                      onClick={() =>
                        insert(
                          [{ t: Number(timeRef.current.toFixed(2)), do: "actor", id: selected, action, dur: 1.5, at: here ?? undefined, mood: "focused" }],
                          label,
                        )
                      }
                      className="min-h-9 shrink-0 rounded-full border border-white/12 px-3 text-[11px] text-[#d8cdbb] active:scale-95"
                    >
                      {label}
                    </button>
                  ))
                )}
              </div>

              <p className="mt-2 text-[10px] uppercase tracking-[0.16em] text-[#6f665a]">
                <Camera size={11} className="inline" /> الكاميرا على الهدف
              </p>
              <div className="mt-1 flex gap-1.5 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
                {CAMERA_CHIPS.map(([move, label]) => (
                  <button
                    key={move}
                    onClick={() => insert([{ t: Number(timeRef.current.toFixed(2)), do: "camera", move, target: selected, dur: 3.2 }], `كاميرا: ${label}`)}
                    className="min-h-9 shrink-0 rounded-full border border-[#e0c17a]/30 bg-[#e0c17a]/10 px-3 text-[11px] text-[#e0c17a] active:scale-95"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </div>
      ) : null}

      <div className="border-t border-white/8 bg-[#0b0a08] px-4 pb-3 pt-2">
        <div className="flex items-center gap-3">
          <button
            onClick={() => (frame.running ? worldRef.current?.pause() : worldRef.current?.play())}
            className="grid h-12 w-12 place-items-center rounded-full bg-[#e0c17a] text-[#171207] active:scale-95"
            aria-label={frame.running ? "إيقاف مؤقت" : "تشغيل"}
          >
            {frame.running ? <Pause size={19} strokeWidth={2.4} /> : <Play size={19} strokeWidth={2.4} className="translate-x-[-1px]" />}
          </button>
          <button
            onClick={() => worldRef.current?.restart()}
            className="grid h-11 w-11 place-items-center rounded-full border border-white/12 text-[#d8cdbb] active:scale-95"
            aria-label="من البداية"
          >
            <RotateCcw size={17} strokeWidth={2} />
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between text-[10px] tabular-nums text-[#8f8474]">
              <span>{frame.progress.toFixed(1)}ث</span>
              <span className="truncate px-2 text-[#c0b39f]">{currentEvent?.label ?? "—"}</span>
              <span>{frame.duration.toFixed(1)}ث</span>
            </div>
            <div className="relative mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-[#e0c17a] transition-[width] duration-150" style={{ width: `${progress * 100}%` }} />
              {events.map((event) => (
                <span
                  key={event.key}
                  className="absolute top-0 h-full w-[2px] bg-[#6f665a]"
                  style={{ right: `${frame.duration > 0 ? (event.t / frame.duration) * 100 : 0}%` }}
                />
              ))}
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-[#6f665a]" title="الصوت يُفك داخل المحرك في وقته">
            <VolumeX size={15} strokeWidth={1.8} />
            <Captions size={15} strokeWidth={1.8} />
          </div>
        </div>
      </div>
    </div>
  );
}
