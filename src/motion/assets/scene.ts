/**
 * محوّل ملفات المشهد والسيناريو إلى صيغة المحرك `rakan.motion` (الإصدار 4).
 *
 * لا نغيّر صيغة المحرك ولا قاعدة البيانات: `scene.json` و`scenario.json` بيانات
 * جديدة تُقرأ وتُحوَّل عند الفتح. لذلك كل مشروع محفوظ قبل هذا التغيير يبقى يعمل.
 *
 * أي معرّف في الملف غير موجود في المكتبة يرمي خطأ عربيًا واضحًا بدل أن يمر صامتًا.
 */
import {
  ANIMATIONS,
  CAMERA_MODES,
  CHARACTERS,
  EMOTIONS,
  ENVIRONMENTS,
  MUSIC_TRACKS,
  PROPS,
  VEHICLES,
  VFX_EFFECTS,
  type AnimClipId,
  type CameraModeId,
  type CharacterAssetId,
  type EmotionId,
  type EnvironmentId,
  type MusicTrackId,
  type PropAssetId,
  type VehicleAssetId,
  type VfxEffectId,
  type WeaponId,
} from "../catalog";
import type { CastMember, MotionEvent, MotionScenario } from "../schema";
import type { SceneDoc, ScenarioDoc } from "./types";

const has = (record: object, key: string) => Object.hasOwn(record, key);

const CHAR_PREFIX = "char_";
const VEH_PREFIX = "veh_";
const PROP_PREFIX = "prop_";
const CAM_PREFIX = "cam_";

function fail(message: string): never {
  throw new Error(message);
}

function libraryCharacter(asset: string, at: string): CharacterAssetId {
  if (!asset.startsWith(CHAR_PREFIX)) fail(`${at}: معرّف الشخصية يجب أن يبدأ بـ ${CHAR_PREFIX} (وجد "${asset}").`);
  const id = asset.slice(CHAR_PREFIX.length);
  if (!has(CHARACTERS, id)) fail(`${at}: الشخصية "${id}" غير موجودة في المكتبة.`);
  return id as CharacterAssetId;
}

function libraryVehicle(asset: string, at: string): VehicleAssetId {
  if (!asset.startsWith(VEH_PREFIX)) fail(`${at}: معرّف الآلية يجب أن يبدأ بـ ${VEH_PREFIX} (وجد "${asset}").`);
  const id = asset.slice(VEH_PREFIX.length);
  if (!has(VEHICLES, id)) fail(`${at}: الآلية "${id}" غير موجودة في المكتبة.`);
  return id as VehicleAssetId;
}

function libraryProp(asset: string, at: string): PropAssetId {
  if (!asset.startsWith(PROP_PREFIX)) fail(`${at}: معرّف الجسم يجب أن يبدأ بـ ${PROP_PREFIX} (وجد "${asset}").`);
  const id = asset.slice(PROP_PREFIX.length);
  if (!has(PROPS, id)) fail(`${at}: الجسم "${id}" غير موجود في المكتبة.`);
  return id as PropAssetId;
}

function emotionOf(value: string | undefined, at: string): EmotionId | undefined {
  if (!value) return undefined;
  if (!has(EMOTIONS, value)) fail(`${at}: الشعور "${value}" غير معرّف.`);
  return value as EmotionId;
}

function cameraModeOf(shot: string, at: string): CameraModeId {
  const mode = shot.startsWith(CAM_PREFIX) ? shot.slice(CAM_PREFIX.length) : shot;
  if (!has(CAMERA_MODES, mode)) fail(`${at}: اللقطة "${shot}" لا تقابل وضعية كاميرا معروفة.`);
  return mode as CameraModeId;
}

/** يحوّل مشهدًا واحدًا إلى السيناريو الذي يفهمه المحرك. */
export function sceneToScenario(scene: SceneDoc): MotionScenario {
  if (!has(ENVIRONMENTS, scene.environment)) {
    fail(`المشهد "${scene.id}": البيئة "${scene.environment}" غير معروفة.`);
  }
  if (!has(MUSIC_TRACKS, scene.music.track)) {
    fail(`المشهد "${scene.id}": المسار الموسيقي "${scene.music.track}" غير معروف.`);
  }

  const cast: CastMember[] = scene.actors.map((actor, i) => {
    const at = `المشهد "${scene.id}" › الممثل #${i + 1}`;
    const emotion = emotionOf(actor.emotion, at);
    if (actor.kind === "character") {
      return {
        id: actor.id,
        asset: libraryCharacter(actor.asset, at),
        kind: "character",
        label: actor.label,
        x: actor.start_position.x,
        z: actor.start_position.z,
        facing: actor.start_facing,
        ...(emotion ? { emotion } : {}),
      };
    }
    if (actor.kind === "vehicle") {
      return {
        id: actor.id,
        asset: libraryVehicle(actor.asset, at),
        kind: "vehicle",
        label: actor.label,
        x: actor.start_position.x,
        y: actor.start_position.y || undefined,
        z: actor.start_position.z,
        facing: actor.start_facing,
      };
    }
    return {
      id: actor.id,
      asset: libraryProp(actor.asset, at),
      kind: "prop",
      label: actor.label,
      x: actor.start_position.x,
      z: actor.start_position.z,
      facing: actor.start_facing,
    };
  });

  const castIds = new Set(cast.map((c) => c.id));
  const events: MotionEvent[] = scene.timeline.map((ev, i) => {
    const at = `المشهد "${scene.id}" › الحدث #${i + 1}`;
    const id = `ev_${scene.id}_${i}`;
    if (ev.type === "animation") {
      if (!has(ANIMATIONS, ev.animation)) fail(`${at}: الحركة "${ev.animation}" غير معروفة.`);
      const emotion = emotionOf(ev.emotion, at);
      return {
        id,
        t: ev.t,
        type: "action",
        actor: ev.actor,
        anim: ev.animation as AnimClipId,
        dur: ev.dur,
        ...(emotion ? { emotion } : {}),
        ...(ev.look_at ? { lookAt: ev.look_at } : {}),
      };
    }
    if (ev.type === "move") {
      const emotion = emotionOf(ev.emotion, at);
      return {
        id,
        t: ev.t,
        type: "move",
        actor: ev.actor,
        toX: ev.to.x,
        toZ: ev.to.z,
        speed: ev.speed,
        dur: ev.dur,
        ...(emotion ? { emotion } : {}),
      };
    }
    if (ev.type === "vehicle_move") {
      return {
        id,
        t: ev.t,
        type: "vehicle_move",
        actor: ev.actor,
        toX: ev.to.x,
        toY: ev.to.y || undefined,
        toZ: ev.to.z,
        dur: ev.dur,
      };
    }
    if (ev.type === "fire") {
      return {
        id,
        t: ev.t,
        type: "fire",
        actor: ev.actor,
        weapon: ev.weapon as WeaponId,
        targetX: ev.target.x,
        targetZ: ev.target.z,
        dur: ev.dur,
      };
    }
    if (ev.type === "camera_cut") {
      return {
        id,
        t: ev.t,
        type: "camera",
        mode: cameraModeOf(ev.shot, at),
        ...(ev.target && castIds.has(ev.target) ? { target: ev.target } : {}),
        dur: ev.dur,
      };
    }
    if (ev.type === "sound") {
      return { id, t: ev.t, type: "sound", sound: ev.sound, volume: ev.volume };
    }
    if (ev.type === "voice") {
      if (!castIds.has(ev.actor)) fail(`${at}: الممثل "${ev.actor}" غير موجود.`);
      return { id, t: ev.t, type: "voice", actor: ev.actor, voice: ev.voice, volume: 1 };
    }
    if (ev.type === "music") {
      if (!has(MUSIC_TRACKS, ev.track)) fail(`${at}: المسار "${ev.track}" غير معروف.`);
      return {
        id,
        t: ev.t,
        type: "music",
        track: ev.track as MusicTrackId,
        volume: ev.volume,
        fade: ev.fade,
      };
    }
    if (ev.type === "vfx") {
      if (!has(VFX_EFFECTS, ev.effect)) fail(`${at}: المؤثر "${ev.effect}" غير معروف.`);
      return { id, t: ev.t, type: "vfx", effect: ev.effect as VfxEffectId, x: ev.position.x, z: ev.position.z };
    }
    return { id, t: ev.t, type: "caption", text: ev.text, dur: ev.dur };
  });

  events.sort((a, b) => a.t - b.t || String(a.id).localeCompare(String(b.id)));

  return {
    format: "rakan.motion",
    version: 4,
    title: scene.name_ar,
    environment: scene.environment as EnvironmentId,
    ...(scene.time_of_day ? { timeOfDay: scene.time_of_day } : {}),
    ...(scene.weather ? { weather: scene.weather } : {}),
    duration: scene.duration,
    music: {
      track: scene.music.track as MusicTrackId,
      volume: scene.music.volume,
      fadeIn: scene.music.fade_in,
      fadeOut: scene.music.fade_out,
    },
    cast,
    events,
  };
}

/** مجموع مدد المراحل — لمقارنة حجم السيناريو مع المحتوى. */
export function scenarioTotalDuration(scenario: ScenarioDoc, scenes: Map<string, SceneDoc>): number {
  let total = 0;
  for (const stage of scenario.stages) {
    const scene = scenes.get(stage.scene);
    total += scene ? scene.duration : stage.duration;
  }
  return total;
}

/** يفحص أن كل مرحلة تشير إلى مشهد موجود، وأن المدد متوافقة. */
export function scenarioIssues(scenario: ScenarioDoc, scenes: Map<string, SceneDoc>): string[] {
  const issues: string[] = [];
  for (const stage of scenario.stages) {
    const scene = scenes.get(stage.scene);
    if (!scene) {
      issues.push(`السيناريو "${scenario.id}": المرحلة "${stage.id}" تشير إلى مشهد مفقود "${stage.scene}".`);
      continue;
    }
    if (Math.abs(stage.duration - scene.duration) > 0.01) {
      issues.push(
        `السيناريو "${scenario.id}": مدة المرحلة "${stage.id}" (${stage.duration}) لا تساوي مدة المشهد (${scene.duration}).`,
      );
    }
  }
  return issues;
}
