import {
  ANIMATIONS,
  CAMERA_MODES,
  CHARACTERS,
  EMOTIONS,
  ENVIRONMENTS,
  MUSIC_TRACKS,
  PROPS,
  TIMES_OF_DAY,
  VEHICLES,
  VFX_EFFECTS,
  WEATHERS,
  type AnimClipId,
  type TimeOfDayId,
  type VfxEffectId,
  type WeatherId,
  type CameraModeId,
  type CharacterAssetId,
  type EmotionId,
  type EnvironmentId,
  type MusicTrackId,
  type PropAssetId,
  type VehicleAssetId,
  type WeaponId,
} from "./catalog";
import type { AudioBusId, AudioTimelineClip } from "./asset-system/audio/types";

export interface CastMember {
  id: string;
  asset: CharacterAssetId | VehicleAssetId | PropAssetId;
  kind: "character" | "vehicle" | "prop";
  label?: string;
  x: number;
  y?: number;
  z: number;
  facing?: number; // degrees
  emotion?: EmotionId;
}

export type MotionEvent =
  | {
      id?: string;
      t: number;
      type: "move";
      actor: string;
      toX: number;
      toZ: number;
      speed?: "walk" | "run" | "sneak" | "crawl";
      dur: number;
      emotion?: EmotionId;
    }
  | {
      id?: string;
      t: number;
      type: "action";
      actor: string;
      anim: AnimClipId;
      dur: number;
      emotion?: EmotionId;
      lookAt?: string;
    }
  | {
      id?: string;
      t: number;
      type: "vehicle_move";
      actor: string;
      toX: number;
      toY?: number;
      toZ: number;
      dur: number;
    }
  | {
      id?: string;
      t: number;
      type: "fire";
      actor: string;
      weapon?: WeaponId;
      targetX: number;
      targetZ: number;
      dur?: number;
    }
  | {
      id?: string;
      t: number;
      type: "vfx";
      effect: VfxEffectId;
      x: number;
      z: number;
    }
  | {
      id?: string;
      t: number;
      type: "camera";
      mode: CameraModeId;
      target?: string;
      dur: number;
    }
  | {
      id?: string;
      t: number;
      type: "music";
      track: MusicTrackId;
      volume?: number;
      fade?: number;
    }
  | {
      id?: string;
      t: number;
      type: "voice";
      /** ممثل من cast. */
      actor: string;
      /** معرّف ملف الصوت في manifest.json (مثل voice_rashid). */
      voice: string;
      volume?: number;
    }
  | {
      id?: string;
      t: number;
      type: "sound";
      /** اسم مؤثر من `AUDIO_SFX_SLOTS` (مثل explosion). */
      sound: string;
      volume?: number;
    }
  | {
      id?: string;
      t: number;
      type: "caption";
      text: string;
      dur: number;
    };

export interface MotionScenario {
  format: "rakan.motion";
  version: 4;
  title: string;
  environment: EnvironmentId;
  timeOfDay?: TimeOfDayId;
  weather?: WeatherId;
  duration: number;
  music: {
    track: MusicTrackId;
    volume: number;
    fadeIn: number;
    fadeOut: number;
  };
  cast: CastMember[];
  events: MotionEvent[];
  /** Optional real-file audio lanes; legacy v4 projects remain unchanged when absent. */
  audioTimeline?: AudioTimelineClip[];
}

export function inferAssetKind(
  asset: string,
): "character" | "vehicle" | "prop" | null {
  if (Object.hasOwn(CHARACTERS, asset)) return "character";
  if (Object.hasOwn(VEHICLES, asset)) return "vehicle";
  if (Object.hasOwn(PROPS, asset)) return "prop";
  return null;
}

const WEAPONS = new Set<string>([
  "rifle",
  "cannon",
  "missile",
  "rocket_salvo",
  "autocannon",
]);

export function validateMotionScenario(
  raw: string,
): { ok: true; scenario: MotionScenario } | { ok: false; error: string } {
  try {
    if (raw.length > 300000) {
      return { ok: false, error: "حجم ملف السيناريو يتجاوز 300 كيلوبايت." };
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") {
      return { ok: false, error: "الملف ليس كائن JSON صالحًا." };
    }
    if (parsed.format !== "rakan.motion" || parsed.version !== 4) {
      return {
        ok: false,
        error: 'يجب أن يحتوي الملف على "format": "rakan.motion" و "version": 4.',
      };
    }
    const title = typeof parsed.title === "string" ? parsed.title.trim() : "";
    if (!title || title.length > 120) {
      return { ok: false, error: "أدخل عنوانًا للمشهد بين حرف و120 حرفًا." };
    }
    const env = String(parsed.environment ?? "");
    if (!Object.hasOwn(ENVIRONMENTS, env)) {
      return {
        ok: false,
        error: `البيئة "${env}" غير موجودة. المتاح: ${Object.keys(ENVIRONMENTS).join("، ")}`,
      };
    }
    const duration = Number(parsed.duration);
    if (!Number.isFinite(duration) || duration < 2 || duration > 180) {
      return { ok: false, error: "المدة duration يجب أن تكون بين 2 و180 ثانية." };
    }

    const musicRaw = (parsed.music ?? {}) as Record<string, unknown>;
    const track = String(musicRaw.track ?? "epic_tension");
    if (!Object.hasOwn(MUSIC_TRACKS, track)) {
      return { ok: false, error: `المسار الموسيقي "${track}" غير معرّف.` };
    }
    const musicVol = Number(musicRaw.volume ?? 0.45);
    const fadeIn = Number(musicRaw.fadeIn ?? 1.2);
    const fadeOut = Number(musicRaw.fadeOut ?? 1.5);

    if (!Array.isArray(parsed.cast) || parsed.cast.length === 0 || parsed.cast.length > 24) {
      return {
        ok: false,
        error: "يجب أن يحتوي cast على شخصية أو آلية واحدة على الأقل (حتى 24).",
      };
    }
    const castIds = new Set<string>();
    const cast: CastMember[] = [];
    for (let i = 0; i < parsed.cast.length; i++) {
      const row = parsed.cast[i] as Record<string, unknown>;
      const id = String(row?.id ?? "").trim();
      const asset = String(row?.asset ?? "").trim();
      const kind = inferAssetKind(asset);
      if (!id || castIds.has(id)) {
        return { ok: false, error: `عنصر الطاقم رقم ${i + 1}: معرّف مفقود أو مكرر.` };
      }
      if (!kind) {
        return { ok: false, error: `الأصل "${asset}" غير موجود في المكتبة.` };
      }
      const x = Number(row.x ?? 0);
      const z = Number(row.z ?? 0);
      const y = row.y !== undefined ? Number(row.y) : undefined;
      const facing = row.facing !== undefined ? Number(row.facing) : 0;
      const emotion = row.emotion ? String(row.emotion) : undefined;
      if (!Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 25 || Math.abs(z) > 25) {
        return { ok: false, error: `إحداثيات "${id}" خارج حدود الخشبة (-25 إلى 25).` };
      }
      if (emotion && !Object.hasOwn(EMOTIONS, emotion)) {
        return { ok: false, error: `الشعور "${emotion}" غير معرّف.` };
      }
      castIds.add(id);
      cast.push({
        id,
        asset: asset as CastMember["asset"],
        kind,
        label: typeof row.label === "string" ? row.label.slice(0, 40) : undefined,
        x,
        y: y !== undefined && Number.isFinite(y) ? y : undefined,
        z,
        facing: Number.isFinite(facing) ? facing : 0,
        emotion: emotion as EmotionId | undefined,
      });
    }

    if (!Array.isArray(parsed.events) || parsed.events.length > 300) {
      return { ok: false, error: "مصفوفة events غير صالحة أو تتجاوز 300 حدث." };
    }
    const events: MotionEvent[] = [];
    for (let i = 0; i < parsed.events.length; i++) {
      const ev = parsed.events[i] as Record<string, unknown>;
      const at = `الحدث #${i + 1}`;
      const t = Number(ev?.t);
      if (!Number.isFinite(t) || t < 0 || t > duration) {
        return { ok: false, error: `${at}: التوقيت t يجب أن يكون بين 0 و${duration}.` };
      }
      const type = String(ev.type ?? "");
      const id = typeof ev.id === "string" ? ev.id : `ev_${i}_${t}`;

      if (type === "move") {
        const actor = String(ev.actor ?? "");
        if (!castIds.has(actor)) return { ok: false, error: `${at}: الممثل "${actor}" غير موجود في cast.` };
        const toX = Number(ev.toX);
        const toZ = Number(ev.toZ);
        const dur = Number(ev.dur ?? 2.5);
        const speed = String(ev.speed ?? "walk");
        if (!Number.isFinite(toX) || !Number.isFinite(toZ) || !Number.isFinite(dur) || dur <= 0) {
          return { ok: false, error: `${at}: بيانات حركة غير صالحة.` };
        }
        if (!["walk", "run", "sneak", "crawl"].includes(speed)) {
          return { ok: false, error: `${at}: السرعة يجب أن تكون walk أو run أو sneak أو crawl.` };
        }
        events.push({
          id,
          t,
          type: "move",
          actor,
          toX,
          toZ,
          speed: speed as "walk" | "run" | "sneak" | "crawl",
          dur,
          emotion:
            ev.emotion && Object.hasOwn(EMOTIONS, String(ev.emotion))
              ? (String(ev.emotion) as EmotionId)
              : undefined,
        });
      } else if (type === "action") {
        const actor = String(ev.actor ?? "");
        const anim = String(ev.anim ?? "idle");
        const dur = Number(ev.dur ?? 1.8);
        if (!castIds.has(actor)) return { ok: false, error: `${at}: الممثل "${actor}" غير موجود.` };
        if (!Object.hasOwn(ANIMATIONS, anim)) return { ok: false, error: `${at}: الحركة "${anim}" غير موجودة.` };
        events.push({
          id,
          t,
          type: "action",
          actor,
          anim: anim as AnimClipId,
          dur: Number.isFinite(dur) && dur > 0 ? dur : 1.8,
          emotion:
            ev.emotion && Object.hasOwn(EMOTIONS, String(ev.emotion))
              ? (String(ev.emotion) as EmotionId)
              : undefined,
          lookAt: typeof ev.lookAt === "string" && castIds.has(ev.lookAt) ? ev.lookAt : undefined,
        });
      } else if (type === "vehicle_move") {
        const actor = String(ev.actor ?? "");
        if (!castIds.has(actor)) return { ok: false, error: `${at}: الآلية "${actor}" غير موجودة.` };
        const toX = Number(ev.toX);
        const toZ = Number(ev.toZ);
        const toY = ev.toY !== undefined ? Number(ev.toY) : undefined;
        const dur = Number(ev.dur ?? 3);
        if (!Number.isFinite(toX) || !Number.isFinite(toZ) || !Number.isFinite(dur) || dur <= 0) {
          return { ok: false, error: `${at}: إحداثيات الآلية غير صالحة.` };
        }
        events.push({
          id,
          t,
          type: "vehicle_move",
          actor,
          toX,
          toY: toY !== undefined && Number.isFinite(toY) ? toY : undefined,
          toZ,
          dur,
        });
      } else if (type === "fire") {
        const actor = String(ev.actor ?? "");
        if (!castIds.has(actor)) return { ok: false, error: `${at}: مطلق النار "${actor}" غير موجود.` };
        const weapon = ev.weapon ? String(ev.weapon) : undefined;
        if (weapon && !WEAPONS.has(weapon)) return { ok: false, error: `${at}: سلاح غير معرّف.` };
        const targetX = Number(ev.targetX ?? 0);
        const targetZ = Number(ev.targetZ ?? 0);
        const dur = Number(ev.dur ?? 1.2);
        events.push({
          id,
          t,
          type: "fire",
          actor,
          weapon: weapon as WeaponId | undefined,
          targetX: Number.isFinite(targetX) ? targetX : 0,
          targetZ: Number.isFinite(targetZ) ? targetZ : 0,
          dur: Number.isFinite(dur) && dur > 0 ? dur : 1.2,
        });
      } else if (type === "vfx") {
        const effect = String(ev.effect ?? "explosion");
        if (!Object.hasOwn(VFX_EFFECTS, effect)) {
          return { ok: false, error: `${at}: مؤثر غير معرّف "${effect}".` };
        }
        events.push({
          id,
          t,
          type: "vfx",
          effect: effect as VfxEffectId,
          x: Number.isFinite(Number(ev.x)) ? Number(ev.x) : 0,
          z: Number.isFinite(Number(ev.z)) ? Number(ev.z) : 0,
        });
      } else if (type === "camera") {
        const mode = String(ev.mode ?? "establishing");
        if (!Object.hasOwn(CAMERA_MODES, mode)) {
          return { ok: false, error: `${at}: وضعية الكاميرا "${mode}" غير معرّفة.` };
        }
        const dur = Number(ev.dur ?? 3.5);
        events.push({
          id,
          t,
          type: "camera",
          mode: mode as CameraModeId,
          target: typeof ev.target === "string" && castIds.has(ev.target) ? ev.target : undefined,
          dur: Number.isFinite(dur) && dur > 0 ? dur : 3.5,
        });
      } else if (type === "voice") {
        const actor = String(ev.actor ?? "");
        if (!castIds.has(actor)) return { ok: false, error: `${at}: الممثل "${actor}" غير موجود.` };
        const voice = String(ev.voice ?? "").trim();
        if (!voice) return { ok: false, error: `${at}: معرّف الصوت voice مطلوب.` };
        events.push({
          id,
          t,
          type: "voice",
          actor,
          voice,
          volume: Number.isFinite(Number(ev.volume)) ? Math.min(1, Math.max(0, Number(ev.volume))) : 1,
        });
      } else if (type === "sound") {
        const sound = String(ev.sound ?? "").trim();
        if (!sound) return { ok: false, error: `${at}: اسم المؤثر sound مطلوب.` };
        events.push({
          id,
          t,
          type: "sound",
          sound,
          volume: Number.isFinite(Number(ev.volume)) ? Math.min(1, Math.max(0, Number(ev.volume))) : 1,
        });
      } else if (type === "music") {
        const tr = String(ev.track ?? "silence");
        if (!Object.hasOwn(MUSIC_TRACKS, tr)) return { ok: false, error: `${at}: مسار صوت غير معرّف.` };
        events.push({
          id,
          t,
          type: "music",
          track: tr as MusicTrackId,
          volume: Number.isFinite(Number(ev.volume)) ? Math.min(1, Math.max(0, Number(ev.volume))) : 0.45,
          fade: Number.isFinite(Number(ev.fade)) ? Math.max(0.1, Number(ev.fade)) : 1.2,
        });
      } else if (type === "caption") {
        const text = String(ev.text ?? "").slice(0, 140);
        const dur = Number(ev.dur ?? 2.5);
        events.push({
          id,
          t,
          type: "caption",
          text,
          dur: Number.isFinite(dur) && dur > 0 ? dur : 2.5,
        });
      } else {
        return { ok: false, error: `${at}: نوع الحدث "${type}" غير معروف.` };
      }
    }

    let audioTimeline: AudioTimelineClip[] | undefined;
    if (parsed.audioTimeline !== undefined) {
      if (!Array.isArray(parsed.audioTimeline) || parsed.audioTimeline.length > 300) return { ok: false, error: "audioTimeline يجب أن يكون مصفوفة لا تتجاوز 300 مقطع." };
      const audioIds = new Set<string>();
      audioTimeline = [];
      for (let i = 0; i < parsed.audioTimeline.length; i++) {
        const row = parsed.audioTimeline[i] as Record<string, unknown>;
        const id = typeof row?.id === "string" ? row.id.trim() : "";
        const assetId = typeof row?.assetId === "string" ? row.assetId.trim() : "";
        const bus = String(row?.bus ?? "") as AudioBusId;
        const startTime = Number(row?.startTime);
        const endTime = Number(row?.endTime);
        if (!id || audioIds.has(id)) return { ok: false, error: `audioTimeline #${i + 1}: معرّف مفقود أو مكرر.` };
        if (!/^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/.test(assetId)) return { ok: false, error: `audioTimeline #${i + 1}: assetId غير صالح.` };
        if (!["music", "sfx", "voice", "ambience"].includes(bus)) return { ok: false, error: `audioTimeline #${i + 1}: bus غير معروف.` };
        if (!Number.isFinite(startTime) || !Number.isFinite(endTime) || startTime < 0 || endTime <= startTime || endTime > duration) return { ok: false, error: `audioTimeline #${i + 1}: النطاق الزمني خارج مدة المشهد.` };
        const optionalNumber = (key: string, fallback: number, min: number, max: number): number | undefined => {
          if (row[key] === undefined) return undefined;
          const value = Number(row[key]);
          return Number.isFinite(value) && value >= min && value <= max ? value : NaN;
        };
        const volume = optionalNumber("volume", 1, 0, 1);
        const startOffset = optionalNumber("startOffset", 0, 0, Number.MAX_SAFE_INTEGER);
        const fadeIn = optionalNumber("fadeIn", 0, 0, duration);
        const fadeOut = optionalNumber("fadeOut", 0, 0, duration);
        const playbackRate = optionalNumber("playbackRate", 1, 0.01, 4);
        const priority = optionalNumber("priority", 0, -100, 100);
        if ([volume, startOffset, fadeIn, fadeOut, playbackRate, priority].some((value) => value !== undefined && !Number.isFinite(value))) return { ok: false, error: `audioTimeline #${i + 1}: قيمة تحكم صوتية خارج النطاق.` };
        const characterId = row.characterId === undefined ? undefined : String(row.characterId);
        if (characterId && !castIds.has(characterId)) return { ok: false, error: `audioTimeline #${i + 1}: الشخصية المرتبطة غير موجودة في cast.` };
        let position: [number, number, number] | undefined;
        if (row.position !== undefined) {
          if (!Array.isArray(row.position) || row.position.length !== 3 || !row.position.every((value) => Number.isFinite(Number(value)))) return { ok: false, error: `audioTimeline #${i + 1}: position يجب أن تكون [x, y, z].` };
          position = row.position.map(Number) as [number, number, number];
        }
        if (characterId && position) return { ok: false, error: `audioTimeline #${i + 1}: اختر characterId أو position للصوت المكاني، لا كليهما.` };
        audioIds.add(id);
        audioTimeline.push({ id, assetId, bus, startTime, endTime, ...(volume !== undefined ? { volume } : {}), ...(startOffset !== undefined ? { startOffset } : {}), ...(typeof row.loop === "boolean" ? { loop: row.loop } : {}), ...(fadeIn !== undefined ? { fadeIn } : {}), ...(fadeOut !== undefined ? { fadeOut } : {}), ...(playbackRate !== undefined ? { playbackRate } : {}), ...(priority !== undefined ? { priority } : {}), ...(characterId ? { characterId } : {}), ...(position ? { position } : {}) });
      }
    }

    const timeRaw = parsed.timeOfDay === undefined ? undefined : String(parsed.timeOfDay);
    if (timeRaw !== undefined && !Object.hasOwn(TIMES_OF_DAY, timeRaw)) {
      return { ok: false, error: `وقت اليوم "${timeRaw}" غير معرّف. المتاح: ${Object.keys(TIMES_OF_DAY).join("، ")}` };
    }
    const weatherRaw = parsed.weather === undefined ? undefined : String(parsed.weather);
    if (weatherRaw !== undefined && !Object.hasOwn(WEATHERS, weatherRaw)) {
      return { ok: false, error: `الطقس "${weatherRaw}" غير معرّف. المتاح: ${Object.keys(WEATHERS).join("، ")}` };
    }

    events.sort((a, b) => a.t - b.t);
    return {
      ok: true,
      scenario: {
        format: "rakan.motion",
        version: 4,
        title,
        environment: env as EnvironmentId,
        ...(timeRaw ? { timeOfDay: timeRaw as TimeOfDayId } : {}),
        ...(weatherRaw ? { weather: weatherRaw as WeatherId } : {}),
        duration,
        music: {
          track: track as MusicTrackId,
          volume: Number.isFinite(musicVol) ? Math.min(1, Math.max(0, musicVol)) : 0.45,
          fadeIn: Number.isFinite(fadeIn) ? Math.max(0, fadeIn) : 1.2,
          fadeOut: Number.isFinite(fadeOut) ? Math.max(0, fadeOut) : 1.5,
        },
        cast,
        events,
        ...(audioTimeline ? { audioTimeline } : {}),
      },
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof SyntaxError
          ? "صيغة JSON غير صحيحة — راجع الأقواس والفواصل وعلامات الاقتباس."
          : "تعذّر تحليل ملف السيناريو.",
    };
  }
}

export const PRESET_SCENARIOS: MotionScenario[] = [
  {
    format: "rakan.motion",
    version: 4,
    title: "عملية حارة الباب — الاشتباك الأول",
    environment: "aleppo_street",
    duration: 20,
    music: { track: "epic_tension", volume: 0.48, fadeIn: 1.4, fadeOut: 2.0 },
    cast: [
      { id: "rashid_1", asset: "rashid", kind: "character", label: "راشد", x: -7.2, z: 2.0, facing: 85, emotion: "angry" },
      { id: "fares_1", asset: "fares", kind: "character", label: "النقيب فارس", x: -5.2, z: -2.2, facing: 90, emotion: "focused" },
      { id: "dania_1", asset: "dania", kind: "character", label: "دانيا", x: -3.5, z: 4.2, facing: 40, emotion: "fear" },
      { id: "tank_1", asset: "tank", kind: "vehicle", label: "دبابة الكاسر", x: 9.5, z: -0.6, facing: -90 },
      { id: "heli_1", asset: "helicopter", kind: "vehicle", label: "مروحية الصقر", x: 13.0, y: 6.2, z: -7.5, facing: -115 },
      { id: "glass_1", asset: "glass_wall", kind: "prop", label: "واجهة زجاجية", x: -1.8, z: -1.2, facing: 90 },
      { id: "barrel_1", asset: "fuel_barrel", kind: "prop", label: "برميل وقود", x: -1.4, z: -0.4, facing: 0 },
    ],
    events: [
      { id: "e1", t: 0.0, type: "camera", mode: "establishing", target: "rashid_1", dur: 3.4 },
      { id: "e2", t: 0.2, type: "caption", text: "حارة الباب — لحظة دخول الآليات", dur: 3.0 },
      { id: "e3", t: 0.4, type: "move", actor: "rashid_1", toX: -2.4, toZ: 1.5, speed: "run", dur: 2.8, emotion: "angry" },
      { id: "e4", t: 0.8, type: "move", actor: "fares_1", toX: -3.0, toZ: -2.4, speed: "sneak", dur: 2.5, emotion: "focused" },
      { id: "e5", t: 1.2, type: "move", actor: "dania_1", toX: -5.8, toZ: 3.8, speed: "run", dur: 2.2, emotion: "fear" },
      { id: "e6", t: 3.2, type: "camera", mode: "close_up", target: "rashid_1", dur: 2.2 },
      { id: "e7", t: 3.3, type: "action", actor: "rashid_1", anim: "point", dur: 2.0, emotion: "angry", lookAt: "tank_1" },
      { id: "e8", t: 3.4, type: "action", actor: "dania_1", anim: "crouch", dur: 4.5, emotion: "fear" },
      { id: "e9", t: 3.5, type: "action", actor: "fares_1", anim: "aim", dur: 2.4, emotion: "focused", lookAt: "tank_1" },
      { id: "e10", t: 4.0, type: "vehicle_move", actor: "tank_1", toX: 4.4, toZ: -0.5, dur: 4.2 },
      { id: "e11", t: 5.5, type: "camera", mode: "dolly_track", target: "tank_1", dur: 3.2 },
      { id: "e12", t: 5.6, type: "caption", text: "دبابة الكاسر تتقدم وتوجّه الفوهة نحو الساتر", dur: 2.8 },
      { id: "e13", t: 6.0, type: "fire", actor: "fares_1", weapon: "rifle", targetX: 4.6, targetZ: -0.5, dur: 1.0 },
      { id: "e14", t: 7.4, type: "action", actor: "rashid_1", anim: "crouch", dur: 3.2, emotion: "focused" },
      { id: "e15", t: 8.6, type: "camera", mode: "handheld_action", target: "tank_1", dur: 4.4 },
      { id: "e16", t: 8.8, type: "fire", actor: "tank_1", weapon: "missile", targetX: -1.6, targetZ: -0.8, dur: 1.3 },
      { id: "e17", t: 10.1, type: "vfx", effect: "glass_shatter", x: -1.8, z: -1.2 },
      { id: "e18", t: 10.2, type: "action", actor: "fares_1", anim: "hit", dur: 1.4, emotion: "fear" },
      { id: "e19", t: 11.4, type: "vehicle_move", actor: "heli_1", toX: -4.5, toY: 5.2, toZ: 2.0, dur: 6.5 },
      { id: "e20", t: 12.6, type: "camera", mode: "crane_rise", target: "rashid_1", dur: 4.5 },
      { id: "e21", t: 13.0, type: "fire", actor: "heli_1", weapon: "missile", targetX: 4.4, targetZ: -0.5, dur: 1.3 },
      { id: "e22", t: 14.5, type: "music", track: "silence", volume: 0, fade: 1.0 },
      { id: "e23", t: 15.2, type: "move", actor: "rashid_1", toX: -0.2, toZ: 1.4, speed: "walk", dur: 3.5, emotion: "focused" },
      { id: "e24", t: 15.4, type: "caption", text: "الصمت بعد العاصفة…", dur: 3.8 },
    ],
  },
  {
    format: "rakan.motion",
    version: 4,
    title: "مواجهة المطر — قتال قريب حقيقي",
    environment: "city_plaza",
    duration: 16,
    music: { track: "city_rain", volume: 0.55, fadeIn: 1.0, fadeOut: 1.5 },
    cast: [
      { id: "rashid_1", asset: "rashid", kind: "character", label: "راشد", x: -4.2, z: 0.4, facing: 90, emotion: "angry" },
      { id: "tariq_1", asset: "tariq", kind: "character", label: "طارق", x: 4.2, z: 0.4, facing: -90, emotion: "angry" },
      { id: "glass_1", asset: "glass_wall", kind: "prop", label: "زجاج المتجر", x: 2.3, z: -1.8, facing: 0 },
      { id: "jeep_1", asset: "jeep", kind: "vehicle", label: "مركبة 4×4", x: -9.5, z: -4.2, facing: 85 },
    ],
    events: [
      { id: "f1", t: 0.0, type: "camera", mode: "low_hero", target: "rashid_1", dur: 3.0 },
      { id: "f2", t: 0.2, type: "vehicle_move", actor: "jeep_1", toX: -3.2, toZ: -4.0, dur: 3.5 },
      { id: "f3", t: 0.4, type: "move", actor: "rashid_1", toX: -0.9, toZ: 0.4, speed: "walk", dur: 3.0, emotion: "angry" },
      { id: "f4", t: 0.4, type: "move", actor: "tariq_1", toX: 0.9, toZ: 0.4, speed: "walk", dur: 3.0, emotion: "angry" },
      { id: "f5", t: 3.4, type: "camera", mode: "over_shoulder", target: "rashid_1", dur: 2.6 },
      { id: "f6", t: 3.5, type: "action", actor: "rashid_1", anim: "talk", dur: 2.0, emotion: "angry", lookAt: "tariq_1" },
      { id: "f7", t: 3.5, type: "caption", text: "لم يعد هناك مجال للتراجع!", dur: 2.2 },
      { id: "f8", t: 5.6, type: "music", track: "war_drums", volume: 0.55, fade: 0.6 },
      { id: "f9", t: 5.8, type: "camera", mode: "handheld_action", target: "rashid_1", dur: 5.5 },
      { id: "f10", t: 6.0, type: "action", actor: "rashid_1", anim: "punch", dur: 1.0, emotion: "angry", lookAt: "tariq_1" },
      { id: "f11", t: 6.4, type: "action", actor: "tariq_1", anim: "hit", dur: 1.0, emotion: "fear", lookAt: "rashid_1" },
      { id: "f12", t: 7.5, type: "action", actor: "tariq_1", anim: "kick", dur: 1.1, emotion: "angry", lookAt: "rashid_1" },
      { id: "f13", t: 7.9, type: "action", actor: "rashid_1", anim: "hit", dur: 1.0, emotion: "angry", lookAt: "tariq_1" },
      { id: "f14", t: 9.2, type: "action", actor: "rashid_1", anim: "kick", dur: 1.2, emotion: "angry", lookAt: "tariq_1" },
      { id: "f15", t: 9.6, type: "vfx", effect: "glass_shatter", x: 2.3, z: -1.8 },
      { id: "f16", t: 9.7, type: "action", actor: "tariq_1", anim: "fall", dur: 4.5, emotion: "fear" },
      { id: "f17", t: 11.4, type: "camera", mode: "orbit_dramatic", target: "rashid_1", dur: 4.2 },
      { id: "f18", t: 11.8, type: "action", actor: "rashid_1", anim: "idle", dur: 3.5, emotion: "focused" },
    ],
  },
  {
    format: "rakan.motion",
    version: 4,
    title: "عاصفة الراجمات — الجبهة الصحراوية",
    environment: "desert_front",
    duration: 18,
    music: { track: "war_drums", volume: 0.55, fadeIn: 1.2, fadeOut: 2.0 },
    cast: [
      { id: "launcher_1", asset: "launcher", kind: "vehicle", label: "راجمة الصواريخ", x: -8.5, z: 2.5, facing: 75 },
      { id: "apc_1", asset: "apc", kind: "vehicle", label: "مدرعة العاصفة", x: -7.5, z: -3.2, facing: 85 },
      { id: "heli_1", asset: "helicopter", kind: "vehicle", label: "مروحية الصقر", x: -11.0, y: 5.5, z: -6.0, facing: 70 },
      { id: "drone_1", asset: "drone", kind: "vehicle", label: "مسيّرة استطلاع", x: 3.5, y: 4.8, z: 2.5, facing: -120 },
      { id: "fares_1", asset: "fares", kind: "character", label: "النقيب فارس", x: -3.0, z: 4.5, facing: 70, emotion: "focused" },
      { id: "barrel_1", asset: "fuel_barrel", kind: "prop", label: "هدف الوقود", x: 6.8, z: -1.2, facing: 0 },
      { id: "crate_1", asset: "wooden_crate", kind: "prop", label: "مستودع الذخيرة", x: 7.4, z: 0.2, facing: 15 },
    ],
    events: [
      { id: "d1", t: 0.0, type: "camera", mode: "top_tactical", target: "launcher_1", dur: 3.5 },
      { id: "d2", t: 0.2, type: "caption", text: "تشكيل الجبهة — تحرّك الراجمة والمدرعة", dur: 3.2 },
      { id: "d3", t: 0.4, type: "vehicle_move", actor: "launcher_1", toX: -4.2, toZ: 1.8, dur: 3.8 },
      { id: "d4", t: 0.6, type: "vehicle_move", actor: "apc_1", toX: -1.2, toZ: -2.8, dur: 4.5 },
      { id: "d5", t: 1.0, type: "action", actor: "fares_1", anim: "salute", dur: 2.0, emotion: "focused" },
      { id: "d6", t: 3.6, type: "camera", mode: "low_hero", target: "launcher_1", dur: 3.6 },
      { id: "d7", t: 4.0, type: "action", actor: "fares_1", anim: "point", dur: 2.2, emotion: "angry", lookAt: "barrel_1" },
      { id: "d8", t: 4.5, type: "fire", actor: "launcher_1", weapon: "rocket_salvo", targetX: 6.8, targetZ: -1.0, dur: 2.0 },
      { id: "d9", t: 5.2, type: "vehicle_move", actor: "heli_1", toX: 4.0, toY: 5.8, toZ: -4.5, dur: 6.0 },
      { id: "d10", t: 6.8, type: "camera", mode: "handheld_action", target: "apc_1", dur: 4.0 },
      { id: "d11", t: 7.2, type: "fire", actor: "apc_1", weapon: "autocannon", targetX: 7.2, targetZ: 0.2, dur: 1.8 },
      { id: "d12", t: 8.6, type: "vfx", effect: "crate_smash", x: 7.4, z: 0.2 },
      { id: "d13", t: 9.5, type: "vehicle_move", actor: "drone_1", toX: 1.0, toY: 4.2, toZ: -1.5, dur: 4.0 },
      { id: "d14", t: 10.8, type: "camera", mode: "crane_rise", target: "fares_1", dur: 5.5 },
      { id: "d15", t: 11.4, type: "fire", actor: "heli_1", weapon: "missile", targetX: 6.0, targetZ: -2.5, dur: 1.4 },
      { id: "d16", t: 13.5, type: "action", actor: "fares_1", anim: "celebrate", dur: 3.2, emotion: "happy" },
    ],
  },
  {
    format: "rakan.motion",
    version: 4,
    title: "خشبة الأفكار — سرد وحوار سينمائي",
    environment: "studio_stage",
    duration: 15,
    music: { track: "emotional_piano", volume: 0.5, fadeIn: 1.5, fadeOut: 2.0 },
    cast: [
      { id: "zaid_1", asset: "zaid", kind: "character", label: "زيد", x: -4.0, z: 0.8, facing: 90, emotion: "happy" },
      { id: "layla_1", asset: "layla", kind: "character", label: "ليلى", x: 2.2, z: 0.2, facing: -75, emotion: "neutral" },
      { id: "salim_1", asset: "salim", kind: "character", label: "الشيخ سليم", x: 0.2, z: -2.4, facing: 0, emotion: "neutral" },
    ],
    events: [
      { id: "s1", t: 0.0, type: "camera", mode: "establishing", target: "zaid_1", dur: 3.2 },
      { id: "s2", t: 0.3, type: "move", actor: "zaid_1", toX: -1.0, toZ: 0.6, speed: "walk", dur: 3.0, emotion: "happy" },
      { id: "s3", t: 0.6, type: "action", actor: "layla_1", anim: "wave", dur: 2.0, emotion: "happy", lookAt: "zaid_1" },
      { id: "s4", t: 3.4, type: "camera", mode: "over_shoulder", target: "zaid_1", dur: 3.5 },
      { id: "s5", t: 3.5, type: "action", actor: "zaid_1", anim: "talk", dur: 3.2, emotion: "focused", lookAt: "layla_1" },
      { id: "s6", t: 3.5, type: "caption", text: "الفكرة العظيمة تحتاج استوديو يحفظ العالم كما هو", dur: 3.4 },
      { id: "s7", t: 7.0, type: "camera", mode: "close_up", target: "layla_1", dur: 3.2 },
      { id: "s8", t: 7.2, type: "action", actor: "layla_1", anim: "talk", dur: 3.0, emotion: "happy", lookAt: "zaid_1" },
      { id: "s9", t: 7.2, type: "caption", text: "والشخصيات تتحرك بفيزياء حقيقية في كل مشهد", dur: 3.0 },
      { id: "s10", t: 10.4, type: "camera", mode: "orbit_dramatic", target: "salim_1", dur: 4.4 },
      { id: "s11", t: 10.6, type: "move", actor: "salim_1", toX: 0.2, toZ: -0.6, speed: "walk", dur: 3.4, emotion: "neutral" },
      { id: "s12", t: 11.2, type: "caption", text: "هنا تبدأ قصتك القادمة — Rakan Motion Studio", dur: 3.5 },
    ],
  },
];
