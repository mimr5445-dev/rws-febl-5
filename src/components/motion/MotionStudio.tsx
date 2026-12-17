"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowDown, ArrowUp, BookOpen, Camera, Car, Check, Clapperboard, Code2, Copy, Crosshair, Download, Film, Flame,
  Boxes, FolderOpen, Hand, Layers, LayoutGrid, Loader2, MapPin, Minus, Music, Pause, Plane, Play, Plus, RotateCcw, Save,
  Search, Shield, Sparkles, Trash2, Truck, Undo2, Video, Volume2, VolumeX, X,
} from "lucide-react";
import {
  ANIMATIONS, ANIM_CATEGORIES, buildMotionDirectorGuide, CAMERA_MODES, CHARACTERS, CHARACTER_GROUPS, EMOTIONS,
  ENVIRONMENTS, LIBRARY_COUNTS, MOTION_VERSION, MUSIC_TRACKS, PROPS, TIMES_OF_DAY, VEHICLES, VFX_EFFECTS, WEATHERS,
  type AnimCategory, type AnimClipId, type CameraModeId, type CharacterAssetId, type CharacterGroup,
  type CharacterSpec, type EmotionId, type EnvironmentId, type MusicTrackId, type PropAssetId, type TimeOfDayId,
  type VehicleAssetId, type VehicleClass, type VfxEffectId, type WeatherId,
} from "@/motion/catalog";
import { MotionEngine, type EngineSnapshot } from "@/motion/engine";
import { QUALITY_LABELS } from "@/motion/core/perf";
import { physicsNow } from "@/motion/config/overrides";
import { presetsFor } from "@/motion/presets";
import { validateMotionScenario, type CastMember, type MotionEvent, type MotionScenario } from "@/motion/schema";
import { STUDIOS, type StudioId } from "@/motion/studios";
import { hydrateUserAssets } from "@/motion/user-assets";
import { AssetsPanel } from "./AssetsPanel";
import { PhysicsPanel } from "./PhysicsPanel";
import { createValueStore } from "@/lib/value-store";

type DrawerTab = "none" | "library" | "scene" | "script" | "guide" | "assets";
type TouchTool = "move" | "fire" | "place" | "orbit";
type LibCat = "characters" | "vehicles" | "envs" | "props" | "cameras" | "music" | "anims";
type MoveSpeed = "walk" | "run" | "sneak" | "crawl";

const SPEEDS: MoveSpeed[] = ["walk", "run", "sneak", "crawl"];
const SPEED_LABEL: Record<MoveSpeed, string> = { walk: "مشي", run: "ركض", sneak: "تسلل", crawl: "زحف" };
const LANES = ["ممثلون", "آليات", "كاميرا", "قتال ومؤثرات", "صوت ونص"];
const TOOL_HINT: Record<TouchTool, string> = {
  move: "المس الأرض ليتحرك إليها",
  fire: "المس الهدف للإطلاق نحوه",
  place: "المس الأرض لتغيير موضع البداية",
  orbit: "اسحب لتدوير الكاميرا",
};
const VEHICLE_ICON: Record<VehicleClass, typeof Shield> = { armor: Shield, air: Plane, support: Truck, civil: Car };

interface SavedProject {
  id: number;
  title: string;
  scenario: string;
  updatedAt: string;
}

const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;

/** Shown name of a cast member: its own label, otherwise the library name of its asset. */
function castName(m: CastMember): string {
  if (m.label) return m.label;
  if (m.kind === "character") return CHARACTERS[m.asset as CharacterAssetId].name;
  if (m.kind === "vehicle") return VEHICLES[m.asset as VehicleAssetId].name;
  return PROPS[m.asset as PropAssetId].name;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.replace(/[\\/:*?"<>|]/g, "-");
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 25000);
}

function laneOf(ev: MotionEvent): number {
  if (ev.type === "move" || ev.type === "action") return 0;
  if (ev.type === "vehicle_move") return 1;
  if (ev.type === "camera") return 2;
  if (ev.type === "fire" || ev.type === "vfx") return 3;
  return 4;
}
const LANE_COLOR = ["#f59e56", "#4fd1c5", "#64b5f6", "#ef5350", "#b39ddb"];

function eventSpan(ev: MotionEvent): number {
  if (ev.type === "vfx") return 0.5;
  if (ev.type === "music") return ev.fade ?? 1;
  if (ev.type === "voice") return 3;
  if (ev.type === "sound") return 0.6;
  return ev.dur ?? 1;
}

function eventSummary(ev: MotionEvent): string {
  switch (ev.type) {
    case "move":
      return `${SPEED_LABEL[ev.speed ?? "walk"]} · ${ev.actor}`;
    case "action":
      return `${ANIMATIONS[ev.anim].name} · ${ev.actor}`;
    case "vehicle_move":
      return `تحرّك · ${ev.actor}`;
    case "fire":
      return `إطلاق · ${ev.actor}`;
    case "vfx":
      return VFX_EFFECTS[ev.effect].name;
    case "camera":
      return `كاميرا · ${CAMERA_MODES[ev.mode].name}`;
    case "music":
      return `صوت · ${MUSIC_TRACKS[ev.track].name}`;
    case "caption":
      return `نص · ${ev.text.slice(0, 22)}`;
    case "voice":
      return `صوت · ${ev.actor}`;
    case "sound":
      return `مؤثر · ${ev.sound}`;
  }
}

function featuredFirst<T extends { id: string }>(all: T[], featured: readonly string[]) {
  const set = new Set(featured);
  return [...all]
    .sort((a, b) => Number(set.has(b.id)) - Number(set.has(a.id)))
    .map((item) => ({ item, featured: set.has(item.id) }));
}

/** Tiny colour portrait built from the character's own palette, so the library shows who is who without image files. */
function Avatar({ spec }: { spec: CharacterSpec }) {
  return (
    <svg viewBox="0 0 40 56" className="ms-avatar" aria-hidden="true">
      <rect x="12" y="36" width="7" height="18" rx="3" fill={hex(spec.pants)} />
      <rect x="21" y="36" width="7" height="18" rx="3" fill={hex(spec.pants)} />
      {spec.robe ? <path d="M9 30h22l3 23H6z" fill={hex(spec.jacket)} /> : null}
      <rect x="8" y="20" width="24" height="20" rx="8" fill={hex(spec.jacket)} />
      <rect x="17" y="20" width="6" height="11" fill={hex(spec.shirt)} />
      <circle cx="20" cy="11" r="8" fill={hex(spec.skin)} />
      {spec.beard ? <path d="M13.2 13a6.8 6.8 0 0 0 13.6 0z" fill={spec.beardWhite ? "#e2dcd2" : hex(spec.hair)} /> : null}
      {spec.headgear !== "none" ? (
        <path d="M11.6 10a8.4 8.4 0 0 1 16.8 0z" fill={hex(spec.accent)} />
      ) : spec.hairStyle !== "bald" ? (
        <path d="M12 9.5a8 8 0 0 1 16 0z" fill={hex(spec.hair)} />
      ) : null}
    </svg>
  );
}

function AssetCard(props: {
  title: string;
  sub?: string;
  code: string;
  text: string;
  featured?: boolean;
  active?: boolean;
  visual?: ReactNode;
  action: string;
  actionValue?: string;
  onAction: (event: React.MouseEvent<HTMLButtonElement>) => void;
}) {
  return (
    <article className={`ms-card ${props.active ? "active-card" : ""}`}>
      <div className="ms-card-top">
        {props.visual}
        <div className="ms-card-title">
          <h3>{props.title}</h3>
          {props.sub ? <small>{props.sub}</small> : null}
        </div>
        {props.featured ? <span className="ms-feat">مقترح</span> : null}
      </div>
      <p>{props.text}</p>
      <div className="ms-card-foot">
        <code className="latin">{props.code}</code>
        <button className="ms-btn-primary" data-value={props.actionValue} onClick={props.onAction}>
          {props.action}
        </button>
      </div>
    </article>
  );
}

export function MotionStudio({ studioId = "free" }: { studioId?: StudioId }) {
  const studio = STUDIOS[studioId];
  const presets = useMemo(() => presetsFor(studioId), [studioId]);
  const first = presets[0].scenario;

  const stageRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<MotionEngine | null>(null);
  const pointerRef = useRef({ down: false, x: 0, y: 0, moved: false });

  const [scenario, setScenario] = useState<MotionScenario>(first);
  const [history, setHistory] = useState<MotionScenario[]>([]);
  const [projectId, setProjectId] = useState<number | null>(null);
  const [savedList, setSavedList] = useState<SavedProject[]>([]);
  const [snap, setSnap] = useState<EngineSnapshot>({
    time: 0, duration: first.duration, playing: false, caption: null, cameraMode: "establishing",
    selectedId: null, recordingVideo: false, exportProgress: 0, fps: 0, quality: "high",
  });
  const [drawer, setDrawer] = useState<DrawerTab>("none");
  const [libCat, setLibCat] = useState<LibCat>("characters");
  const [charGroup, setCharGroup] = useState<CharacterGroup | "all">("all");
  const [query, setQuery] = useState("");
  const [touchTool, setTouchTool] = useState<TouchTool>("move");
  const [moveSpeed, setMoveSpeed] = useState<MoveSpeed>("run");
  const [dockTab, setDockTab] = useState<AnimCategory | "emotion">(studio.animCategory);
  const [muted, setMuted] = useState(false);
  const [speedRate, setSpeedRate] = useState(1);
  const [recordMode, setRecordMode] = useState(true);
  const [scriptText, setScriptText] = useState(() => JSON.stringify(first, null, 2));
  const [scriptError, setScriptError] = useState("");
  const [titleDraft, setTitleDraft] = useState(first.title);
  const [captionInput, setCaptionInput] = useState("");
  const [toast, setToast] = useState("");
  const [saving, setSaving] = useState(false);
  const [copiedGuide, setCopiedGuide] = useState(false);
  const [tuneTab, setTuneTab] = useState<"presets" | "physics">("presets");
  const [webglStore] = useState(() => createValueStore<string>(""));
  const webglError = useSyncExternalStore(webglStore.subscribe, webglStore.get, () => "");

  const notify = useCallback((msg: string) => setToast(msg), []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(""), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    let engine: MotionEngine;
    try {
      engine = new MotionEngine(el, setSnap);
    } catch {
      webglStore.set("تعذّر تشغيل الرسوم ثلاثية الأبعاد (WebGL) على هذا المتصفح. جرّب Chrome محدّثًا.");
      return;
    }
    engineRef.current = engine;
    engine.loadScenario(first, true);
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // The engine is created once per mounted studio; later scenarios go through applyScenario.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void hydrateUserAssets();
  }, []);

  /** بعد استبدال نموذج أو صوت من الهاتف: يُعاد بناء المشهد ليظهر الملف الجديد. */
  const reloadScenario = useCallback(() => {
    engineRef.current?.loadScenario(scenario, false);
  }, [scenario]);

  const refreshSaved = useCallback(async () => {
    try {
      const res = await fetch("/api/motion-projects", { cache: "no-store" });
      if (res.ok) setSavedList(((await res.json()) as { projects: SavedProject[] }).projects);
    } catch {
      // The list simply stays as it was while offline.
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/motion-projects", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { projects: SavedProject[] } | null) => {
        if (active && data) setSavedList(data.projects);
      })
      .catch(() => {
        // The list simply stays as it was while offline.
      });
    return () => {
      active = false;
    };
  }, []);

  const applyScenario = useCallback(
    (next: MotionScenario, autoPlay = false) => {
      setHistory((h) => [...h.slice(-24), scenario]);
      setScenario(next);
      setScriptText(JSON.stringify(next, null, 2));
      setTitleDraft(next.title);
      setScriptError("");
      engineRef.current?.loadScenario(next, autoPlay);
    },
    [scenario],
  );

  const appendEvent = useCallback(
    (ev: MotionEvent, previewNow = true) => {
      const stamped: MotionEvent = {
        ...ev,
        id: `ev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        t: Number(Math.min(scenario.duration - 0.1, Math.max(0, ev.t)).toFixed(2)),
      };
      if (previewNow) engineRef.current?.previewLiveEvent(stamped);
      if (!recordMode) return;
      const next = { ...scenario, events: [...scenario.events, stamped].sort((a, b) => a.t - b.t) };
      setHistory((h) => [...h.slice(-24), scenario]);
      setScenario(next);
      setScriptText(JSON.stringify(next, null, 2));
    },
    [recordMode, scenario],
  );

  const undo = () => {
    const prev = history.at(-1);
    if (!prev) return;
    setHistory((h) => h.slice(0, -1));
    setScenario(prev);
    setScriptText(JSON.stringify(prev, null, 2));
    setTitleDraft(prev.title);
    engineRef.current?.loadScenario(prev, false);
    notify("تم التراجع خطوة.");
  };

  const envDef = ENVIRONMENTS[scenario.environment];
  const timeOfDay = scenario.timeOfDay ?? envDef.time;
  const weather = scenario.weather ?? envDef.weather;
  const selectedCast = scenario.cast.find((c) => c.id === snap.selectedId) ?? null;
  const selectedVehicle = selectedCast?.kind === "vehicle" ? VEHICLES[selectedCast.asset as VehicleAssetId] : null;

  const onStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    pointerRef.current = { down: true, x: e.clientX, y: e.clientY, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ptr = pointerRef.current;
    if (!ptr.down) return;
    const dx = e.clientX - ptr.x;
    const dy = e.clientY - ptr.y;
    if (Math.hypot(dx, dy) > 6) ptr.moved = true;
    if (ptr.moved) {
      engineRef.current?.orbitDrag(dx, dy);
      ptr.x = e.clientX;
      ptr.y = e.clientY;
    }
  };
  const onStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const ptr = pointerRef.current;
    if (!ptr.down) return;
    ptr.down = false;
    const engine = engineRef.current;
    if (ptr.moved || !engine) return;

    const hit = engine.pickAt(e.clientX, e.clientY);
    if (hit.castId) {
      engine.selectCast(hit.castId);
      return;
    }
    if (!hit.groundPoint || !selectedCast) return;
    const { x, z } = hit.groundPoint;
    const t = snap.time;
    const label = castName(selectedCast);

    if (touchTool === "place") {
      applyScenario({ ...scenario, cast: scenario.cast.map((c) => (c.id === selectedCast.id ? { ...c, x, z } : c)) });
      notify(`موضع بداية «${label}» أصبح (${x}، ${z}).`);
    } else if (touchTool === "fire" && selectedCast.kind !== "prop") {
      if (selectedVehicle && !selectedVehicle.armed) {
        notify(`«${label}» غير مسلحة.`);
        return;
      }
      const weapon = selectedVehicle ? selectedVehicle.defaultWeapon : "rifle";
      appendEvent({ t, type: "fire", actor: selectedCast.id, weapon, targetX: x, targetZ: z, dur: weapon === "rifle" ? 0.9 : 1.25 });
      notify(`إطلاق نحو (${x}، ${z}) — سُجّل عند ${t.toFixed(1)}ث.`);
    } else if (touchTool === "move" && selectedCast.kind === "character") {
      const dur = { walk: 3, run: 2, sneak: 3.4, crawl: 4.2 }[moveSpeed];
      appendEvent({ t, type: "move", actor: selectedCast.id, toX: x, toZ: z, speed: moveSpeed, dur });
      notify(`${SPEED_LABEL[moveSpeed]} «${label}» — سُجّل عند ${t.toFixed(1)}ث.`);
    } else if (touchTool === "move" && selectedCast.kind === "vehicle") {
      appendEvent({ t, type: "vehicle_move", actor: selectedCast.id, toX: x, toZ: z, dur: 3 });
      notify(`تحرّك «${label}» — سُجّل عند ${t.toFixed(1)}ث.`);
    }
  };

  const spawnAsset = (kind: CastMember["kind"], asset: CastMember["asset"], name: string) => {
    if (scenario.cast.length >= 24) {
      notify("الحد الأقصى 24 عنصرًا في المشهد.");
      return;
    }
    let n = scenario.cast.filter((c) => c.asset === asset).length + 1;
    while (scenario.cast.some((c) => c.id === `${asset}_${n}`)) n++;
    const angle = scenario.cast.length * 1.1;
    const radius = kind === "vehicle" ? 5.5 : kind === "prop" ? 4 : 2.6;
    const member: CastMember = {
      id: `${asset}_${n}`,
      asset,
      kind,
      label: n > 1 ? `${name} ${n}` : name,
      x: Number((Math.cos(angle) * radius).toFixed(1)),
      z: Number((Math.sin(angle) * radius).toFixed(1)),
      facing: 0,
      ...(kind === "vehicle" && VEHICLES[asset as VehicleAssetId].flying ? { y: physicsNow().defaultAltitude } : {}),
      ...(kind === "character" ? { emotion: CHARACTERS[asset as CharacterAssetId].defaultEmotion } : {}),
    };
    applyScenario({ ...scenario, cast: [...scenario.cast, member] });
    engineRef.current?.selectCast(member.id);
    setTouchTool(kind === "prop" ? "place" : "move");
    setDrawer("none");
    notify(`أُضيف «${member.label}». ${kind === "prop" ? "المس الأرض لتحديد مكانه." : "المس الأرض لتحريكه."}`);
  };

  const removeSelected = () => {
    if (!selectedCast) return;
    const id = selectedCast.id;
    const events = scenario.events
      .filter((ev) => !("actor" in ev && ev.actor === id) && !(ev.type === "camera" && ev.target === id))
      .map((ev) => (ev.type === "action" && ev.lookAt === id ? { ...ev, lookAt: undefined } : ev));
    applyScenario({ ...scenario, cast: scenario.cast.filter((c) => c.id !== id), events });
    engineRef.current?.selectCast(null);
    notify(`حُذف «${castName(selectedCast)}» وأحداثه. يمكنك التراجع.`);
  };

  const actOn = (anim: AnimClipId) => {
    if (!selectedCast) return;
    const dur = anim === "fall" ? 3.5 : anim === "sit" || anim === "kneel" || anim === "crouch" ? 4 : anim === "punch" || anim === "kick" || anim === "dodge" ? 1 : anim === "jump" || anim === "throw" ? 1.2 : 2.2;
    appendEvent({ t: snap.time, type: "action", actor: selectedCast.id, anim, dur });
    notify(`${ANIMATIONS[anim].name} — سُجّلت عند ${snap.time.toFixed(1)}ث.`);
  };
  const feel = (emotion: EmotionId) => {
    if (!selectedCast) return;
    appendEvent({ t: snap.time, type: "action", actor: selectedCast.id, anim: "idle", emotion, dur: 1.5 });
    notify(`الشعور: ${EMOTIONS[emotion].name}.`);
  };
  const pickEmotion = (event: React.MouseEvent<HTMLButtonElement>) => {
    feel(event.currentTarget.dataset.emotion as EmotionId);
  };
  const pickAnimCard = (event: React.MouseEvent<HTMLButtonElement>) => {
    const id = event.currentTarget.dataset.value as AnimClipId | undefined;
    if (!id) return;
    if (selectedCast?.kind !== "character") return notify("حدّد شخصية من المسرح أولًا.");
    if ((SPEEDS as string[]).includes(id)) {
      setMoveSpeed(id as MoveSpeed);
      setTouchTool("move");
      notify(`المس الأرض: ${ANIMATIONS[id]?.name ?? id}.`);
    } else actOn(id);
    setDrawer("none");
  };
  const cueCamera = (mode: CameraModeId) => {
    const target = selectedCast?.id ?? scenario.cast[0]?.id;
    engineRef.current?.setCameraMode(mode, target ?? null);
    if (mode === "free_orbit") return;
    appendEvent({ t: snap.time, type: "camera", mode, target, dur: 3.5 }, false);
    notify(`كاميرا «${CAMERA_MODES[mode].name}» — سُجّلت عند ${snap.time.toFixed(1)}ث.`);
  };
  const cueMusic = (track: MusicTrackId) => {
    appendEvent({ t: snap.time, type: "music", track, volume: track === "silence" ? 0 : 0.5, fade: 1.2 });
    notify(`${MUSIC_TRACKS[track].name} — عند ${snap.time.toFixed(1)}ث.`);
  };
  const cueVfx = (effect: VfxEffectId) => {
    const pos = (selectedCast && engineRef.current?.getActorPosition(selectedCast.id)) || { x: 0, z: 0 };
    appendEvent({ t: snap.time, type: "vfx", effect, x: Number((pos.x + 1.6).toFixed(1)), z: Number(pos.z.toFixed(1)) });
    setDrawer("none");
    notify(`${VFX_EFFECTS[effect].name} — سُجّل عند ${snap.time.toFixed(1)}ث.`);
  };
  const changeAltitude = (delta: number) => {
    if (!selectedCast) return;
    const pos = engineRef.current?.getActorPosition(selectedCast.id);
    if (!pos) return;
    const toY = Math.min(physicsNow().maxAltitude, Math.max(1.2, pos.y + delta));
    appendEvent({ t: snap.time, type: "vehicle_move", actor: selectedCast.id, toX: Number(pos.x.toFixed(1)), toZ: Number(pos.z.toFixed(1)), toY: Number(toY.toFixed(1)), dur: 1.6 });
    notify(`الارتفاع ${toY.toFixed(1)} م.`);
  };
  const setDuration = (delta: number) => {
    const duration = Math.min(180, Math.max(5, scenario.duration + delta));
    applyScenario({ ...scenario, duration, events: scenario.events.filter((ev) => ev.t <= duration) });
  };
  const commitTitle = () => {
    const title = titleDraft.trim().slice(0, 120);
    if (title && title !== scenario.title) applyScenario({ ...scenario, title });
    else setTitleDraft(scenario.title);
  };
  const addCaption = () => {
    const text = captionInput.trim();
    if (!text) return;
    appendEvent({ t: snap.time, type: "caption", text, dur: 3 });
    setCaptionInput("");
    notify("أُضيف النص إلى الخط الزمني.");
  };

  const runScript = () => {
    const res = validateMotionScenario(scriptText);
    if (!res.ok) {
      setScriptError(res.error);
      return;
    }
    applyScenario(res.scenario, true);
    setDrawer("none");
    notify("السيناريو صالح — يُعرض الآن.");
  };

  const saveProject = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/motion-projects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: projectId, scenario }),
      });
      const data = (await res.json()) as { ok?: boolean; id?: number; error?: string };
      if (!res.ok || !data.ok) {
        if (res.status === 404) setProjectId(null);
        notify(data.error ?? "تعذّر الحفظ.");
      } else {
        setProjectId(data.id ?? null);
        notify("حُفظ المشروع.");
        void refreshSaved();
      }
    } catch {
      notify("تعذّر الاتصال بالخادم. المشهد ما زال مفتوحًا أمامك.");
    } finally {
      setSaving(false);
    }
  };

  const exportVideo = async () => {
    const engine = engineRef.current;
    if (!engine) return;
    if (snap.recordingVideo) {
      engine.cancelVideoExport();
      return;
    }
    notify("يُسجَّل الفيلم بزمنه الحقيقي. أبقِ الصفحة مفتوحة.");
    try {
      const blob = await engine.recordScenarioVideo();
      downloadBlob(blob, `Rakan-${scenario.title}.${blob.type.includes("mp4") ? "mp4" : "webm"}`);
      notify(`اكتمل التصدير (${(blob.size / 1048576).toFixed(1)} م.ب).`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "تعذّر تسجيل الفيديو.");
    }
  };

  const guideText = useMemo(() => buildMotionDirectorGuide(JSON.stringify(first, null, 2)), [first]);
  const q = query.trim();
  const match = (...texts: string[]) => !q || texts.some((t) => t.includes(q));
  const cameraOrder = useMemo(() => featuredFirst(Object.values(CAMERA_MODES), studio.cameras), [studio]);
  const dockAnims = dockTab === "emotion" ? [] : Object.values(ANIMATIONS).filter((a) => a.category === dockTab && !(SPEEDS as string[]).includes(a.id));

  return (
    <main className="ms-shell" dir="rtl" style={{ "--accent": studio.accent } as CSSProperties}>
      <header className="ms-header">
        <div className="ms-brand">
          <Link href="/" className="ms-logo" aria-label="كل الاستوديوهات" title="كل الاستوديوهات">
            <LayoutGrid size={17} strokeWidth={2.2} />
          </Link>
          <div>
            <strong>{studio.name}</strong>
            <small className="latin">RAKAN STUDIOS · v{MOTION_VERSION}</small>
          </div>
        </div>
        <div className="ms-header-actions">
          <Link className="ms-pill ms-pill-accent" href="/motion/anime"><Sparkles size={14} /><span>مشهد النموذج</span></Link>
          <button className="ms-pill" onClick={() => void saveProject()} disabled={saving}>
            {saving ? <Loader2 size={14} className="ms-spin" /> : <Save size={14} />}
            <span>حفظ</span>
          </button>
          <button className={`ms-pill ${snap.recordingVideo ? "ms-pill-danger" : "ms-pill-accent"}`} onClick={() => void exportVideo()}>
            <Video size={14} />
            <span>{snap.recordingVideo ? `${snap.exportProgress}% · إلغاء` : "فيديو"}</span>
          </button>
        </div>
      </header>

      <section className="ms-stage-wrap">
        {webglError ? (
          <div className="ms-fatal">
            <p>{webglError}</p>
          </div>
        ) : (
          <div
            ref={stageRef}
            className={`ms-canvas-host tool-${touchTool}`}
            onPointerDown={onStagePointerDown}
            onPointerMove={onStagePointerMove}
            onPointerUp={onStagePointerUp}
            onPointerCancel={() => (pointerRef.current.down = false)}
            onWheel={(e) => engineRef.current?.orbitZoom(e.deltaY)}
          />
        )}

        <div className="ms-hud-top">
          <div className="ms-hud-badge">
            <span className={`ms-dot ${snap.playing ? "live" : ""}`} />
            <strong>{scenario.title}</strong>
          </div>
          <div className="ms-hud-pills">
            <button className={`ms-hud-chip ${recordMode ? "rec-on" : ""}`} onClick={() => setRecordMode((r) => !r)} title="هل تُكتب لمساتك في السيناريو؟">
              <i>●</i> {recordMode ? "التسجيل يعمل" : "معاينة فقط"}
            </button>
            <span className="ms-hud-chip ms-hud-wide">
              <Camera size={11} /> {CAMERA_MODES[snap.cameraMode].name}
            </span>
            <span
              className={`ms-hud-chip latin ms-perf-chip perf-${snap.quality}`}
              title={`حاكم الأداء يضبط جودة الرسوم تلقائيًا · ${QUALITY_LABELS[snap.quality]}`}
            >
              {snap.fps > 0 ? `${snap.fps} FPS · ${QUALITY_LABELS[snap.quality]}` : "قياس الأداء…"}
            </span>
          </div>
        </div>

        <div className="ms-tool-rail" aria-label="أدوات اللمس">
          {(
            [
              ["move", Hand, "توجيه"],
              ["fire", Crosshair, "إطلاق"],
              ["place", MapPin, "تموضع"],
              ["orbit", Camera, "كاميرا"],
            ] as const
          ).map(([id, Icon, label]) => (
            <button key={id} className={touchTool === id ? `active ${id}` : ""} onClick={() => setTouchTool(id)} title={TOOL_HINT[id]}>
              <Icon size={16} />
              <span>{label}</span>
            </button>
          ))}
          <button onClick={undo} disabled={history.length === 0} title="تراجع عن آخر تعديل">
            <Undo2 size={16} />
            <span>تراجع</span>
          </button>
        </div>

        <div className="ms-cast-strip">
          {scenario.cast.map((member) => (
            <button
              key={member.id}
              className={`ms-cast-pill ${member.kind} ${snap.selectedId === member.id ? "selected" : ""}`}
              onClick={() => engineRef.current?.selectCast(member.id)}
            >
              {castName(member)}
            </button>
          ))}
        </div>

        {snap.caption ? (
          <div className={`ms-subtitle ${selectedCast && drawer === "none" ? "raised" : ""}`}>
            <p>{snap.caption}</p>
          </div>
        ) : null}

        {toast ? (
          <div className="ms-toast" role="status">
            <Sparkles size={14} />
            <span>{toast}</span>
          </div>
        ) : null}

        {selectedCast && drawer === "none" ? (
          <div className="ms-action-dock">
            <div className="ms-dock-head">
              <span>
                <strong>{castName(selectedCast)}</strong>
                <small> · {TOOL_HINT[touchTool]}</small>
              </span>
              <span className="ms-dock-tools">
                <button className="ms-icon-xs danger" onClick={removeSelected} aria-label="حذف من المشهد" title="حذف من المشهد">
                  <Trash2 size={14} />
                </button>
                <button className="ms-icon-xs" onClick={() => engineRef.current?.selectCast(null)} aria-label="إلغاء التحديد">
                  <X size={14} />
                </button>
              </span>
            </div>

            {selectedCast.kind === "character" ? (
              <>
                <div className="ms-dock-tabs">
                  {(Object.keys(ANIM_CATEGORIES) as AnimCategory[]).map((cat) => (
                    <button key={cat} className={dockTab === cat ? "active" : ""} onClick={() => setDockTab(cat)}>
                      {ANIM_CATEGORIES[cat]}
                    </button>
                  ))}
                  <button className={dockTab === "emotion" ? "active" : ""} onClick={() => setDockTab("emotion")}>
                    مشاعر
                  </button>
                </div>
                <div className="ms-chip-row">
                  {dockTab === "emotion"
                    ? (Object.keys(EMOTIONS) as EmotionId[]).map((em) => (
                        <button key={em} className="ms-chip" data-emotion={em} onClick={pickEmotion}>
                          {EMOTIONS[em].name}
                        </button>
                      ))
                    : null}
                  {dockTab === "move"
                    ? SPEEDS.map((spd) => (
                        <button
                          key={spd}
                          className={`ms-chip ${moveSpeed === spd && touchTool === "move" ? "ms-chip-accent" : "ms-chip-soft"}`}
                          onClick={() => {
                            setMoveSpeed(spd);
                            setTouchTool("move");
                          }}
                        >
                          {SPEED_LABEL[spd]} باللمس
                        </button>
                      ))
                    : null}
                  {dockTab === "move" ? <span className="ms-sep" /> : null}
                  {dockAnims.map((a) => (
                    <button key={a.id} className="ms-chip" onClick={() => actOn(a.id)}>
                      {a.name}
                    </button>
                  ))}
                </div>
              </>
            ) : selectedVehicle ? (
              <div className="ms-chip-row">
                {selectedVehicle.armed ? (
                  <>
                    <button className={`ms-chip ${touchTool === "fire" ? "ms-chip-danger" : ""}`} onClick={() => setTouchTool("fire")}>
                      <Crosshair size={13} /> حدّد الهدف باللمس
                    </button>
                    <button
                      className="ms-chip"
                      onClick={() => {
                        appendEvent({ t: snap.time, type: "fire", actor: selectedCast.id, weapon: selectedVehicle.defaultWeapon, targetX: 0, targetZ: 0, dur: 1.25 });
                        notify("إطلاق نحو مركز المشهد — سُجّل.");
                      }}
                    >
                      <Flame size={13} /> أطلق نحو المركز
                    </button>
                  </>
                ) : (
                  <span className="ms-mini-lbl">غير مسلحة</span>
                )}
                {selectedVehicle.flying ? (
                  <>
                    <button className="ms-chip" onClick={() => changeAltitude(1.6)}>
                      <ArrowUp size={13} /> ارتفاع
                    </button>
                    <button className="ms-chip" onClick={() => changeAltitude(-1.6)}>
                      <ArrowDown size={13} /> انخفاض
                    </button>
                  </>
                ) : null}
                <button className="ms-chip" onClick={() => cueCamera("dolly_track")}>
                  كاميرا ترافقها
                </button>
                <button className="ms-chip" onClick={() => cueCamera("rear_follow")}>
                  كاميرا خلفها
                </button>
              </div>
            ) : (
              <p className="ms-dock-note">جسم ثابت. اختر «تموضع» ثم المس الأرض لنقله، أو احذفه من الزر الأحمر.</p>
            )}
          </div>
        ) : null}
      </section>

      <section className="ms-timeline">
        <div className="ms-transport">
          <div className="ms-play-group">
            <button className="ms-play-btn" onClick={() => (snap.playing ? engineRef.current?.pause() : engineRef.current?.play())} aria-label={snap.playing ? "إيقاف مؤقت" : "تشغيل المشهد"}>
              {snap.playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
            </button>
            <button className="ms-round-btn" onClick={() => engineRef.current?.restart()} aria-label="إعادة من البداية">
              <RotateCcw size={15} />
            </button>
            <button
              className="ms-round-btn"
              onClick={() => {
                engineRef.current?.audio.setMuted(!muted);
                setMuted(!muted);
              }}
              aria-label={muted ? "تشغيل الصوت" : "كتم الصوت"}
            >
              {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
            <button
              className="ms-speed-btn latin"
              aria-label="سرعة العرض"
              onClick={() => {
                const rates = [0.5, 1, 1.5];
                const next = rates[(rates.indexOf(speedRate) + 1) % rates.length];
                setSpeedRate(next);
                engineRef.current?.setSpeed(next);
              }}
            >
              {speedRate}x
            </button>
          </div>
          <div className="ms-time-readout latin" dir="ltr">
            <strong>{snap.time.toFixed(1)}s</strong>
            <span>/</span>
            <small>{snap.duration.toFixed(1)}s</small>
          </div>
        </div>

        <div className="ms-lanes">
          {LANES.map((label, lane) => (
            <div className="ms-lane" key={label}>
              <span className="ms-lane-label">{label}</span>
              <div className="ms-lane-track" dir="ltr">
                {scenario.events.map((ev, i) =>
                  laneOf(ev) === lane ? (
                    <i
                      key={ev.id ?? i}
                      className="ms-lane-block"
                      title={`${ev.t.toFixed(1)}s · ${eventSummary(ev)}`}
                      style={{
                        left: `${(ev.t / scenario.duration) * 100}%`,
                        width: `${Math.max(0.9, (eventSpan(ev) / scenario.duration) * 100)}%`,
                        background: LANE_COLOR[lane],
                      }}
                    />
                  ) : null,
                )}
                <b className="ms-playhead" style={{ left: `${(snap.time / Math.max(0.1, snap.duration)) * 100}%` }} />
              </div>
            </div>
          ))}
          <div className="ms-lane">
            <span className="ms-lane-label" />
            <input
              type="range"
              className="ms-range"
              dir="ltr"
              aria-label="شريط الزمن"
              min={0}
              max={scenario.duration}
              step={0.1}
              value={snap.time}
              onChange={(e) => engineRef.current?.seek(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="ms-cam-strip">
          {cameraOrder.map(({ item }) => (
            <button key={item.id} className={`ms-cam-chip ${snap.cameraMode === item.id ? "active" : ""}`} onClick={() => cueCamera(item.id)}>
              {item.name}
            </button>
          ))}
        </div>
      </section>

      <nav className="ms-nav" aria-label="أقسام الاستوديو">
        {(
          [
            ["none", Clapperboard, "المسرح"],
            ["library", Layers, "المكتبة"],
            ["scene", Film, "المشهد"],
            ["script", Code2, "السيناريو"],
            ["assets", Boxes, "الأصول"],
            ["guide", BookOpen, "الدليل"],
          ] as const
        ).map(([id, Icon, label]) => (
          <button key={id} className={drawer === id ? "active" : ""} onClick={() => setDrawer(drawer === id ? "none" : id)}>
            <Icon size={18} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {drawer !== "none" ? (
        <div className="ms-drawer-backdrop" onClick={() => setDrawer("none")}>
          <section className="ms-drawer" onClick={(e) => e.stopPropagation()}>
            <header className="ms-drawer-head">
              <h2>{{ library: "المكتبة", scene: "المشهد", script: "السيناريو والمشاريع", guide: "دليل المخرج", assets: "الأصول — استبدال الشخصيات والأصوات" }[drawer]}</h2>
              <button className="ms-round-btn" onClick={() => setDrawer("none")} aria-label="إغلاق">
                <X size={16} />
              </button>
            </header>

            <div className="ms-drawer-body">
              {drawer === "library" ? (
                <>
                  <div className="ms-subtabs">
                    {(
                      [
                        ["characters", `الشخصيات ${LIBRARY_COUNTS.characters}`],
                        ["vehicles", `الآليات ${LIBRARY_COUNTS.vehicles}`],
                        ["envs", `البيئات ${LIBRARY_COUNTS.environments}`],
                        ["props", `الأجسام ${LIBRARY_COUNTS.props}`],
                        ["anims", `الحركات ${LIBRARY_COUNTS.animations}`],
                        ["cameras", `الكاميرات ${LIBRARY_COUNTS.cameras}`],
                        ["music", `الصوت ${LIBRARY_COUNTS.music}`],
                      ] as const
                    ).map(([id, label]) => (
                      <button key={id} className={libCat === id ? "active" : ""} onClick={() => setLibCat(id)}>
                        {label}
                      </button>
                    ))}
                  </div>
                  <label className="ms-search">
                    <Search size={15} />
                    <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ابحث بالاسم…" />
                    {query ? (
                      <button onClick={() => setQuery("")} aria-label="مسح البحث">
                        <X size={14} />
                      </button>
                    ) : null}
                  </label>

                  {libCat === "characters" ? (
                    <div className="ms-seg">
                      <button className={charGroup === "all" ? "active" : ""} onClick={() => setCharGroup("all")}>
                        الكل
                      </button>
                      {(Object.keys(CHARACTER_GROUPS) as CharacterGroup[]).map((g) => (
                        <button key={g} className={charGroup === g ? "active" : ""} onClick={() => setCharGroup(g)}>
                          {CHARACTER_GROUPS[g]}
                        </button>
                      ))}
                    </div>
                  ) : null}

                  <div className="ms-card-grid">
                    {libCat === "characters"
                      ? featuredFirst(Object.values(CHARACTERS), studio.characters)
                          .filter(({ item }) => (charGroup === "all" || item.group === charGroup) && match(item.name, item.role, item.id))
                          .map(({ item, featured }) => (
                            <AssetCard key={item.id} title={item.name} sub={`${item.role} · ${CHARACTER_GROUPS[item.group]}`} code={item.id} text={item.sidecar} featured={featured}
                              visual={<Avatar spec={item} />} action="أضف للمسرح" onAction={() => spawnAsset("character", item.id, item.name)} />
                          ))
                      : null}
                    {libCat === "vehicles"
                      ? featuredFirst(Object.values(VEHICLES), studio.vehicles)
                          .filter(({ item }) => match(item.name, item.role, item.id))
                          .map(({ item, featured }) => {
                            const Icon = VEHICLE_ICON[item.cls];
                            return (
                              <AssetCard key={item.id} title={item.name} sub={`${item.role}${item.armed ? "" : " · غير مسلحة"}`} code={item.id} text={item.sidecar} featured={featured}
                                visual={<span className="ms-veh-icon"><Icon size={18} /></span>} action="أنزلها للمسرح" onAction={() => spawnAsset("vehicle", item.id, item.name)} />
                            );
                          })
                      : null}
                    {libCat === "envs"
                      ? featuredFirst(Object.values(ENVIRONMENTS), studio.environments)
                          .filter(({ item }) => match(item.name, item.mood, item.id))
                          .map(({ item, featured }) => (
                            <AssetCard key={item.id} title={item.name} sub={`${item.mood}${item.indoor ? " · داخلية" : ""}`} code={item.id} text={item.desc} featured={featured}
                              active={scenario.environment === item.id}
                              visual={<span className="ms-env-swatch" style={{ background: `linear-gradient(180deg, ${item.swatch[0]} 0 56%, ${item.swatch[1]} 56% 100%)` }} />}
                              action={scenario.environment === item.id ? "البيئة الحالية" : "صوّر هنا"}
                              onAction={() => {
                                const next: MotionScenario = { ...scenario, environment: item.id as EnvironmentId };
                                delete next.timeOfDay;
                                delete next.weather;
                                applyScenario(next);
                                setDrawer("none");
                                notify(`البيئة: ${item.name}.`);
                              }} />
                          ))
                      : null}
                    {libCat === "props"
                      ? featuredFirst(Object.values(PROPS), studio.props)
                          .filter(({ item }) => match(item.name, item.id))
                          .map(({ item, featured }) => (
                            <AssetCard key={item.id} title={item.name} sub={item.destructible ? "يتحطم بالانفجار" : "ثابت"} code={item.id} text={item.sidecar} featured={featured}
                              action="ضعه في المشهد" onAction={() => spawnAsset("prop", item.id as PropAssetId, item.name)} />
                          ))
                      : null}
                    {libCat === "anims"
                      ? Object.values(ANIMATIONS)
                          .filter((a) => match(a.name, a.id))
                          .map((a) => (
                            <AssetCard key={a.id} title={a.name} sub={ANIM_CATEGORIES[a.category]} code={a.id} text={a.desc}
                              action={selectedCast?.kind === "character" ? `نفّذها على ${castName(selectedCast)}` : "حدّد شخصية أولًا"}
                              actionValue={a.id} onAction={pickAnimCard} />
                          ))
                      : null}
                    {libCat === "cameras"
                      ? cameraOrder
                          .filter(({ item }) => match(item.name, item.id))
                          .map(({ item, featured }) => (
                            <AssetCard key={item.id} title={item.name} code={item.id} text={item.desc} featured={featured} action={`سجّلها عند ${snap.time.toFixed(1)}ث`}
                              onAction={() => {
                                cueCamera(item.id);
                                setDrawer("none");
                              }} />
                          ))
                      : null}
                    {libCat === "music"
                      ? featuredFirst(Object.values(MUSIC_TRACKS), studio.music)
                          .filter(({ item }) => match(item.name, item.id))
                          .map(({ item, featured }) => (
                            <AssetCard key={item.id} title={item.name} code={item.id} text={item.sidecar} featured={featured} action={`شغّلها عند ${snap.time.toFixed(1)}ث`}
                              visual={<span className="ms-veh-icon"><Music size={17} /></span>}
                              onAction={() => {
                                cueMusic(item.id);
                                setDrawer("none");
                              }} />
                          ))
                      : null}
                  </div>
                </>
              ) : null}

              {drawer === "scene" ? (
                <div className="ms-stack">
                  <div className="ms-box">
                    <h3>إعدادات المشهد</h3>
                    <label className="ms-field">
                      <span>العنوان</span>
                      <input value={titleDraft} maxLength={120} onChange={(e) => setTitleDraft(e.target.value)} onBlur={commitTitle} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
                    </label>
                    <div className="ms-field">
                      <span>المدة</span>
                      <div className="ms-stepper">
                        <button onClick={() => setDuration(-5)} disabled={scenario.duration <= 5} aria-label="تقصير خمس ثوانٍ">
                          <Minus size={14} />
                        </button>
                        <strong className="latin">{scenario.duration}s</strong>
                        <button onClick={() => setDuration(5)} disabled={scenario.duration >= 180} aria-label="إطالة خمس ثوانٍ">
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>
                    <div className="ms-field">
                      <span>الوقت</span>
                      <div className="ms-seg">
                        {(Object.keys(TIMES_OF_DAY) as TimeOfDayId[]).map((id) => (
                          <button key={id} className={timeOfDay === id ? "active" : ""} disabled={envDef.indoor} onClick={() => applyScenario({ ...scenario, timeOfDay: id })}>
                            {TIMES_OF_DAY[id]}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="ms-field">
                      <span>الطقس</span>
                      <div className="ms-seg">
                        {(Object.keys(WEATHERS) as WeatherId[]).map((id) => (
                          <button key={id} className={weather === id ? "active" : ""} disabled={envDef.indoor} onClick={() => applyScenario({ ...scenario, weather: id })}>
                            {WEATHERS[id]}
                          </button>
                        ))}
                      </div>
                    </div>
                    {envDef.indoor ? <p className="ms-hint">«{envDef.name}» بيئة داخلية بإضاءتها الخاصة، فلا يظهر فيها الوقت ولا الطقس.</p> : null}
                  </div>

                  <div className="ms-box">
                    <h3>الحركة والفيزياء والجودة</h3>
                    <div className="ms-seg">
                      <button className={tuneTab === "presets" ? "active" : ""} onClick={() => setTuneTab("presets")}>
                        المشاهد الجاهزة والمؤثرات
                      </button>
                      <button className={tuneTab === "physics" ? "active" : ""} onClick={() => setTuneTab("physics")}>
                        أرقام الفيزياء
                      </button>
                    </div>
                    {tuneTab === "physics" ? (
                      <PhysicsPanel
                        onApplied={(needsRebuild) => {
                          // معظم الأرقام تُقرأ من المحرك في كل إطار فلا تحتاج إعادة بناء.
                          // ما يُبنى مع البيئة (كثافة المطر) يحتاج إعادة تركيب المشهد.
                          const engine = engineRef.current;
                          if (!engine) return;
                          if (needsRebuild) engine.loadScenario(scenario, false);
                          else engine.refreshRenderSettings();
                        }}
                      />
                    ) : (
                      <p className="ms-hint">المشاهد الجاهزة والمؤثرات في الأقسام أسفل هذه البطاقة.</p>
                    )}
                  </div>

                  <div className="ms-box">
                    <h3>مشاهد جاهزة</h3>
                    <div className="ms-event-list tall">
                      {presets.map((p) => (
                        <div key={p.id} className="ms-event-row">
                          <button
                            className="ms-event-jump"
                            onClick={() => {
                              setProjectId(null);
                              applyScenario(p.scenario, true);
                              setDrawer("none");
                            }}
                          >
                            <Play size={13} />
                            <strong>{p.scenario.title}</strong>
                            <small>
                              {STUDIOS[p.studio].name} · {p.blurb}
                            </small>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="ms-box">
                    <h3>مؤثر عند {snap.time.toFixed(1)}ث</h3>
                    <div className="ms-btn-row">
                      {(Object.keys(VFX_EFFECTS) as VfxEffectId[]).map((id) => (
                        <button key={id} className={id === "explosion" ? "ms-btn-danger" : "ms-btn-outline"} onClick={() => cueVfx(id)} title={VFX_EFFECTS[id].desc}>
                          {VFX_EFFECTS[id].name}
                        </button>
                      ))}
                    </div>
                    <div className="ms-inline-form">
                      <input value={captionInput} onChange={(e) => setCaptionInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addCaption()} placeholder="نص يظهر على الشاشة عند هذا التوقيت" maxLength={120} />
                      <button className="ms-btn-primary" onClick={addCaption}>
                        أضف النص
                      </button>
                    </div>
                  </div>

                  <div className="ms-box">
                    <h3>الأحداث المسجّلة · {scenario.events.length}</h3>
                    {scenario.events.length === 0 ? <p className="ms-hint">لا أحداث بعد. حدّد شخصية والمس الأرض ليبدأ التسجيل.</p> : null}
                    <div className="ms-event-list">
                      {scenario.events.map((ev, idx) => (
                        <div key={ev.id ?? idx} className="ms-event-row">
                          <button
                            className="ms-event-jump"
                            onClick={() => {
                              engineRef.current?.seek(ev.t);
                              setDrawer("none");
                            }}
                          >
                            <i style={{ background: LANE_COLOR[laneOf(ev)] }} />
                            <code className="latin">{ev.t.toFixed(1)}s</code>
                            <span>{eventSummary(ev)}</span>
                          </button>
                          <button className="ms-icon-xs danger" aria-label="حذف الحدث" onClick={() => applyScenario({ ...scenario, events: scenario.events.filter((_, i) => i !== idx) })}>
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}

              {drawer === "script" ? (
                <div className="ms-stack">
                  <p className="ms-hint">الصق هنا الملف الذي كتبه النموذج وفق «دليل المخرج». يُفحص كل معرّف وتوقيت قبل العرض.</p>
                  <div className="ms-btn-row">
                    <button className="ms-btn-primary" onClick={runScript}>
                      <Play size={14} /> شغّل السيناريو
                    </button>
                    <button className="ms-btn-outline" onClick={() => void saveProject()} disabled={saving}>
                      <Save size={14} /> احفظ المشروع
                    </button>
                    <button className="ms-btn-outline" onClick={() => downloadBlob(new Blob([scriptText], { type: "application/json" }), `Rakan-${scenario.title}.json`)}>
                      <Download size={14} /> نزّل JSON
                    </button>
                  </div>
                  {scriptError ? (
                    <p className="ms-error" role="alert">
                      {scriptError}
                    </p>
                  ) : null}
                  <textarea
                    className="ms-code"
                    dir="ltr"
                    spellCheck={false}
                    value={scriptText}
                    onChange={(e) => {
                      setScriptText(e.target.value);
                      setScriptError("");
                    }}
                    aria-label="ملف السيناريو JSON"
                  />
                  <div className="ms-box">
                    <h3>
                      <FolderOpen size={15} /> المشاريع المحفوظة · {savedList.length}
                    </h3>
                    {savedList.length === 0 ? <p className="ms-hint">لم يُحفظ مشروع بعد. «احفظ المشروع» يضعه هنا.</p> : null}
                    <div className="ms-event-list">
                      {savedList.map((proj) => (
                        <div key={proj.id} className="ms-event-row">
                          <button
                            className="ms-event-jump"
                            onClick={() => {
                              const parsed = validateMotionScenario(proj.scenario);
                              if (!parsed.ok) return notify(`تعذّر فتح المشروع: ${parsed.error}`);
                              setProjectId(proj.id);
                              applyScenario(parsed.scenario, true);
                              setDrawer("none");
                            }}
                          >
                            <strong>{proj.title}</strong>
                            <small>{new Date(proj.updatedAt).toLocaleString("ar")}</small>
                          </button>
                          <button
                            className="ms-icon-xs danger"
                            aria-label="حذف المشروع"
                            onClick={async () => {
                              await fetch(`/api/motion-projects/${proj.id}`, { method: "DELETE" });
                              if (projectId === proj.id) setProjectId(null);
                              void refreshSaved();
                            }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}

              {drawer === "assets" ? <AssetsPanel onChanged={reloadScenario} /> : null}

              {drawer === "guide" ? (
                <div className="ms-stack">
                  <p className="ms-hint">
                    أرسل هذا الدليل إلى أي نموذج ذكاء اصطناعي مع القصة التي تريدها. فيه كل اسم في المكتبة وطريقة استدعائه، بلا أي شفرة من المحرك.
                    الناتج ملف JSON تلصقه في تبويب «السيناريو».
                  </p>
                  <div className="ms-btn-row">
                    <button
                      className="ms-btn-primary"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(guideText);
                          setCopiedGuide(true);
                          window.setTimeout(() => setCopiedGuide(false), 2000);
                        } catch {
                          notify("النسخ غير متاح هنا. استخدم زر التنزيل.");
                        }
                      }}
                    >
                      {copiedGuide ? <Check size={14} /> : <Copy size={14} />}
                      {copiedGuide ? "نُسخ" : "انسخ الدليل"}
                    </button>
                    <button className="ms-btn-outline" onClick={() => downloadBlob(new Blob([guideText], { type: "text/markdown;charset=utf-8" }), `Rakan-Director-Guide-v${MOTION_VERSION}.md`)}>
                      <Download size={14} /> نزّل الدليل
                    </button>
                    <Link href="/read" className="ms-btn-outline">
                      غرفة الدستور
                    </Link>
                  </div>
                  <pre className="ms-guide-pre">{guideText}</pre>
                </div>
              ) : null}
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
