/**
 * مولّد مجلد الأصول `public/assets/` من ملفات الإعداد المنشورة.
 *
 * يُشغَّل بـ`node scripts/build-assets.mjs`. لا يُعدَّل الناتج يدويًا:
 * عدّل `src/motion/config/*.ts` ثم أعد التوليد، أو أضف ملفاتك الحقيقية
 * في المجلدات نفسها وأعد التوليد ليُحدَّث الفهرس بالأحجام والبصمات.
 *
 * هذا الملف يعمل في Node فقط (لا Three.js ولا متصفح).
 */
import { createHash } from "node:crypto";
import { copyFile, mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

import { ANIMATIONS } from "../../src/motion/config/animations";
import { MUSIC_TRACKS } from "../../src/motion/config/audio";
import { CAMERA_MODES } from "../../src/motion/config/cameras";
import { CHARACTERS } from "../../src/motion/config/characters";
import { ENVIRONMENTS } from "../../src/motion/config/environments";
import { MODEL_CLIPS } from "../../src/motion/config/model-clips";
import { PROPS } from "../../src/motion/config/props";
import { AUDIO_SFX_SLOTS } from "../../src/motion/config/sounds";
import { VEHICLES } from "../../src/motion/config/vehicles";
import { VFX_EFFECTS } from "../../src/motion/config/vfx";
import { STUDIO_PRESETS } from "../../src/motion/presets";
import { STUDIO_ORDER, STUDIOS } from "../../src/motion/studios";
import type {
  AnimationsDoc,
  AssetEntry,
  AssetType,
  AudioClipDoc,
  AudioDoc,
  CameraKey,
  CameraShotDoc,
  CharacterDoc,
  LightDoc,
  LightRigDoc,
  PlaceDoc,
  SceneActor,
  SceneDoc,
  SceneEvent,
  ScenarioDoc,
  SkyDoc,
} from "../../src/motion/assets/types";
import type { MotionEvent, MotionScenario } from "../../src/motion/schema";

const ROOT = process.cwd();
const ASSETS = path.join(ROOT, "public", "assets");
const MANIFEST = path.join(ASSETS, "manifest.json");

type Declared = {
  id: string;
  type: AssetType;
  rel: string; // relative to public/assets
  name_ar?: string;
  meta?: Record<string, string | number | boolean>;
  source?: string;
  license?: string;
};

const declared: Declared[] = [];
const declare = (entry: Declared) => {
  if (declared.some((d) => d.id === entry.id)) throw new Error(`معرّف مكرر: ${entry.id}`);
  if (declared.some((d) => d.rel === entry.rel && entry.type !== "character_doc")) {
    // نفس الملف قد يخدم أكثر من معرّف (نادر) — نسمح فقط للمستندات.
    throw new Error(`مسار مكرر: ${entry.rel}`);
  }
  declared.push(entry);
};

async function ensureDir(file: string) {
  await mkdir(path.dirname(file), { recursive: true });
}

async function writeJson(rel: string, data: unknown) {
  const file = path.join(ASSETS, rel);
  await ensureDir(file);
  await writeFile(file, JSON.stringify(data, null, 2) + "\n", "utf8");
  return file;
}

async function copyInto(from: string, rel: string) {
  const file = path.join(ASSETS, rel);
  await ensureDir(file);
  await copyFile(from, file);
  return file;
}

const slug = (value: string) => value.replace(/-/g, "_");

/* ------------------------------------------------------------------ */
/* 1) نسخ الملفات الحقيقية الموجودة إلى مجلد الأصول                    */
/* ------------------------------------------------------------------ */

await mkdir(ASSETS, { recursive: true });
await copyInto(path.join(ROOT, "public/models/characters/rashid.glb"), "characters/rashid/model.glb");
await copyInto(path.join(ROOT, "public/models/new-project.gltf"), "characters/prisma_human/model.gltf");

const SOUND = (name: string) => path.join(ROOT, "public/sound", name);
const audioCopies: { from: string; rel: string }[] = [
  { from: SOUND("wind.wav"), rel: "audio/ambience/wind.wav" },
  { from: SOUND("rain.wav"), rel: "audio/ambience/rain.wav" },
  { from: SOUND("crowd.wav"), rel: "audio/ambience/city.wav" },
  { from: SOUND("night.wav"), rel: "audio/ambience/night.wav" },
  { from: SOUND("drums.wav"), rel: "audio/music/war_drums.wav" },
  { from: SOUND("score.wav"), rel: "audio/music/epic_tension.wav" },
  { from: SOUND("wind.wav"), rel: "audio/music/desert_wind.wav" },
  { from: SOUND("rain.wav"), rel: "audio/music/city_rain.wav" },
  { from: SOUND("crowd.wav"), rel: "audio/music/market_ambience.wav" },
  { from: SOUND("night.wav"), rel: "audio/music/night_crickets.wav" },
];
for (const copy of audioCopies) await copyInto(copy.from, copy.rel);

/* ------------------------------------------------------------------ */
/* 2) الشخصيات                                                         */
/* ------------------------------------------------------------------ */

const characterDocs: CharacterDoc[] = [];
// ملفات المصدر المنسوخة إلى مجلد الأصول: الامتداد يختلف بحسب الملف الأصلي.
const MODEL_FILE: Record<string, string> = { prisma_human: "model.gltf" };
for (const [libraryId, spec] of Object.entries(CHARACTERS)) {
  const dir = `characters/${libraryId}`;
  const modelFile = MODEL_FILE[libraryId] ?? "model.glb";
  const animations: Record<string, string> = {};
  for (const anim of Object.keys(ANIMATIONS)) animations[anim] = MODEL_CLIPS[anim]?.[0] ?? anim;
  const doc: CharacterDoc = {
    format: "rakan.character",
    version: 1,
    id: `char_${libraryId}`,
    library_id: libraryId,
    name_ar: spec.name,
    name_en: spec.en,
    role: spec.role,
    group: spec.group,
    height: 1.82 * spec.height,
    model: `char_${libraryId}_model`,
    voice: `voice_${libraryId}`,
    animations,
    tags: [spec.group, spec.role],
  };
  characterDocs.push(doc);
  await writeJson(`${dir}/character.json`, doc);
  declare({
    id: `char_${libraryId}`,
    type: "character_doc",
    rel: `${dir}/character.json`,
    name_ar: spec.name,
    meta: { library_id: libraryId, kind: "character" },
  });
  declare({
    id: `char_${libraryId}_model`,
    type: "character",
    rel: `${dir}/${modelFile}`,
    name_ar: spec.name,
    meta: { library_id: libraryId, kind: "model" },
    ...(libraryId === "prisma_human"
      ? {
          source: "أنشأه المستخدم؛ أكد المستخدم ملكيته في المحادثة بتاريخ 2026-12-14.",
          license: "مملوك للمستخدم؛ أذن المستخدم بإضافته إلى هذا التطبيق.",
        }
      : {}),
  });
}

// نموذج Prisma3D الثاني الذي رفعه المستخدم (ثمانية أجزاء بهيكل 31 عظماً وحركة واحدة وخامات).
declare({
  id: "char_prisma_cozmo_model",
  type: "character",
  rel: "characters/prisma_cozmo/model.gltf",
  name_ar: "كوزمو — نموذج المستخدم (Prisma3D)",
  meta: { library_id: "prisma_cozmo", kind: "model" },
  source: "أنشأه المستخدم في Prisma3D Pro؛ رفعه المستخدم في المحادثة.",
  license: "مملوك للمستخدم؛ أذن المستخدم بإضافته إلى هذا التطبيق.",
});

/* ------------------------------------------------------------------ */
/* 3) الحركات                                                          */
/* ------------------------------------------------------------------ */

const animationsDoc: AnimationsDoc = {
  format: "rakan.animations",
  version: 1,
  skeleton: "Humanoid (Hips/Spine/Head/Arms/Legs) — Mixamo-compatible",
  clips: Object.entries(ANIMATIONS).map(([id, spec]) => ({
    id: `anim_${id}`,
    clip: MODEL_CLIPS[id]?.[0] ?? id,
    name_ar: spec.name,
    category: spec.category,
    duration: 2,
    loop: spec.category !== "combat",
    file: `animations/${id}.glb`,
    aliases: MODEL_CLIPS[id],
  })),
};
await writeJson("animations/animations.json", animationsDoc);
declare({ id: "animations_index", type: "animation_index", rel: "animations/animations.json", name_ar: "فهرس الحركات" });
for (const clip of animationsDoc.clips) {
  declare({
    id: clip.id,
    type: "animation",
    rel: `animations/${clip.id.slice("anim_".length)}.glb`,
    name_ar: clip.name_ar,
    meta: { clip: clip.clip, category: clip.category },
  });
}

/* ------------------------------------------------------------------ */
/* 4) الأماكن                                                          */
/* ------------------------------------------------------------------ */

const AMBIENCE_BY_ENV: Record<string, string | null> = {
  aleppo_street: "ambience_city",
  desert_front: "ambience_wind",
  city_plaza: "ambience_rain",
  harbor_docks: "ambience_rain",
  studio_stage: null,
  war_map: null,
  mountain_pass: "ambience_wind",
  green_village: "ambience_night",
  palace_hall: null,
  airbase: "ambience_wind",
  forest_dawn: "ambience_wind",
  tech_lab: null,
};

const PALETTES = {
  dawn: { sky: ["#2a3a5c", "#c98a6a", "#f2c79a"], fog: "#8a7468", key: "#ffcfa0", keyInt: 1.9, keyPos: [-9, 6, 7], hemiSky: "#a9b4d0", hemiGround: "#3a2c22", hemiInt: 0.9 },
  day: { sky: ["#2f6fb5", "#7fb3e0", "#d9ecf7"], fog: "#a9bfd0", key: "#fff4e0", keyInt: 2.5, keyPos: [6, 16, 5], hemiSky: "#cfe2f5", hemiGround: "#4a4032", hemiInt: 1.0 },
  sunset: { sky: ["#1b2336", "#6a3a26", "#dc8a45"], fog: "#4a3426", key: "#ffc88a", keyInt: 2.1, keyPos: [10, 7, 8], hemiSky: "#8b86a4", hemiGround: "#2a1f16", hemiInt: 0.85 },
  night: { sky: ["#05070f", "#0d1626", "#1c2b40"], fog: "#0e1622", key: "#9fbcff", keyInt: 1.2, keyPos: [-6, 13, 6], hemiSky: "#55688f", hemiGround: "#10141c", hemiInt: 0.75 },
  indoor: { sky: ["#0b0c10", "#16161c", "#22201e"], fog: "#121116", key: "#ffe6c4", keyInt: 1.9, keyPos: [6, 12, 8], hemiSky: "#9a98a8", hemiGround: "#1c1816", hemiInt: 0.9 },
} as const;

const WEATHER_DIM = { clear: 1, rain: 0.7, dust: 0.78, snow: 0.88, fog: 0.62 };
const FOG_DENSITY = { clear: 0.011, rain: 0.018, dust: 0.032, snow: 0.021, fog: 0.046 };

const lightRigs: LightRigDoc[] = (["dawn", "day", "sunset", "night", "indoor"] as const).map((time) => {
  const p = PALETTES[time];
  const lights: LightDoc[] = [
    {
      type: "directional",
      color: p.key,
      intensity: p.keyInt,
      position: [...p.keyPos],
      target: [0, 0, 0],
      cast_shadow: true,
    },
    { type: "directional", color: "#88a8e0", intensity: 0.6, position: [-10, 8, -9], target: [0, 1, 0] },
    { type: "directional", color: "#ffb470", intensity: 0.3, position: [0, 4, 12], target: [0, 1, 0] },
    { type: "hemisphere", color: p.hemiSky, ground_color: p.hemiGround, intensity: p.hemiInt },
  ];
  return {
    format: "rakan.lights",
    version: 1,
    id: `rig_${time}`,
    name_ar: time === "indoor" ? "إضاءة داخلية" : `إضاءة ${time}`,
    time_of_day: time,
    weather_dim: WEATHER_DIM,
    lights,
  };
});
for (const rig of lightRigs) {
  const time = rig.time_of_day;
  await writeJson(`lights/${time}.json`, rig);
  declare({ id: rig.id, type: "lights", rel: `lights/${time}.json`, name_ar: rig.name_ar });
}

const placeDocs: PlaceDoc[] = [];
for (const [envId, spec] of Object.entries(ENVIRONMENTS)) {
  const dir = `environments/${envId}`;
  const isIndoor = spec.indoor;
  const rig = isIndoor ? "rig_indoor" : `rig_${spec.time}`;
  const place: PlaceDoc = {
    format: "rakan.place",
    version: 1,
    id: `env_${envId}`,
    asset_id: `env_${envId}`,
    name_ar: spec.name,
    name_en: spec.en,
    mood: spec.mood,
    desc: spec.desc,
    indoor: spec.indoor,
    time_of_day: spec.time,
    weather: spec.weather,
    swatch: spec.swatch,
    lights: rig,
    ground: `env_${envId}_ground`,
    buildings: [],
    props: [],
    ambience: AMBIENCE_BY_ENV[envId] ?? null,
  };
  placeDocs.push(place);
  await writeJson(`${dir}/place.json`, place);
  declare({
    id: `env_${envId}`,
    type: "place",
    rel: `${dir}/place.json`,
    name_ar: spec.name,
    meta: { kind: "place", indoor: spec.indoor },
  });
  declare({
    id: `env_${envId}_ground`,
    type: "environment",
    rel: `${dir}/ground.glb`,
    name_ar: spec.name,
    meta: { kind: "ground" },
  });

  const palette = isIndoor ? PALETTES.indoor : PALETTES[spec.time];
  const sky: SkyDoc = {
    format: "rakan.sky",
    version: 1,
    id: `env_${envId}_sky`,
    place: envId,
    gradient: palette.sky as unknown as [string, string, string],
    fog_color: palette.fog,
    fog_density: FOG_DENSITY,
    exposure: 1,
  };
  await writeJson(`${dir}/sky.json`, sky);
  declare({ id: sky.id, type: "sky", rel: `${dir}/sky.json`, name_ar: `${spec.name} — سماء` });
}

/* ------------------------------------------------------------------ */
/* 5) الأجسام والآليات والمؤثرات                                        */
/* ------------------------------------------------------------------ */

for (const [id, spec] of Object.entries(PROPS)) {
  declare({ id: `prop_${id}`, type: "prop", rel: `props/${id}.glb`, name_ar: spec.name, meta: { library_id: id } });
}
for (const [id, spec] of Object.entries(VEHICLES)) {
  declare({ id: `veh_${id}`, type: "vehicle", rel: `vehicles/${id}.glb`, name_ar: spec.name, meta: { library_id: id } });
}
for (const [id, spec] of Object.entries(VFX_EFFECTS)) {
  declare({ id: `vfx_${id}`, type: "vfx", rel: `vfx/${id}.json`, name_ar: spec.name, meta: { effect: id } });
}

/* ------------------------------------------------------------------ */
/* 6) الكاميرات                                                        */
/* ------------------------------------------------------------------ */

const FOCUS_Y = 1.3;
const cameraShots: CameraShotDoc[] = [];
for (const [mode, spec] of Object.entries(CAMERA_MODES)) {
  const keys: CameraKey[] = [];
  const at = (t: number, pos: [number, number, number], target: [number, number, number], fov = 46) => {
    keys.push({
      t,
      position: { x: pos[0], y: pos[1] - FOCUS_Y, z: pos[2] },
      target: { x: target[0], y: target[1] - FOCUS_Y, z: target[2] },
      fov,
      ease: "smooth",
    });
  };
  const f = [0, FOCUS_Y, 0] as const;
  const smooth = (u: number) => u * u * (3 - 2 * u);
  const lerp = (a: number, b: number, e: number) => a + (b - a) * e;
  switch (mode) {
    case "establishing":
      for (const u of [0, 0.5, 1]) {
        const e = smooth(u);
        at(u, [f[0] + lerp(-5.5, 2.8, e), lerp(5.8, 3.6, e), f[2] + lerp(13.5, 9.2, e)], [f[0], f[1], f[2]]);
      }
      break;
    case "close_up":
      for (const u of [0, 0.5, 1]) {
        const e = smooth(u);
        at(u, [f[0] + lerp(1.4, 0.7, e), f[1] + 0.15, f[2] + lerp(2.7, 1.75, e)], [f[0], f[1], f[2]]);
      }
      break;
    case "crane_rise":
      for (const u of [0, 0.5, 1]) {
        const e = smooth(u);
        at(u, [f[0] + lerp(1.5, -2.5, e), lerp(2.4, 11.5, e), f[2] + lerp(6.5, 13.5, e)], [f[0], f[1], f[2]]);
      }
      break;
    case "orbit_dramatic":
      for (const u of [0, 0.25, 0.5, 0.75, 1]) {
        const ang = 0.6 + smooth(u) * Math.PI * 1.15;
        at(u, [f[0] + Math.sin(ang) * 6.2, f[1] + 1.5, f[2] + Math.cos(ang) * 6.2], [f[0], f[1], f[2]]);
      }
      break;
    case "top_tactical":
      for (const u of [0, 0.5, 1]) at(u, [f[0] + lerp(-2, 2, smooth(u)), 15.5, f[2] + 8.5], [f[0], f[1], f[2]]);
      break;
    case "dolly_track":
      for (const u of [0, 0.5, 1]) at(u, [f[0] + lerp(-4.5, 4.5, smooth(u)), f[1] + 1.4, f[2] + 6.4], [f[0], f[1], f[2]]);
      break;
    case "pull_back":
      for (const u of [0, 0.5, 1]) {
        const e = smooth(u);
        at(u, [f[0] + 0.6, f[1] + lerp(0.3, 3.2, e), f[2] + lerp(2.2, 12.5, e)], [f[0], f[1], f[2]]);
      }
      break;
    case "push_in":
      for (const u of [0, 0.5, 1]) {
        const e = smooth(u);
        at(u, [f[0] + 0.4, f[1] + lerp(1.8, 0.2, e), f[2] + lerp(10.5, 2.4, e)], [f[0], f[1], f[2]]);
      }
      break;
    case "whip_pan":
      for (const u of [0, 0.5, 1]) {
        const e = smooth(u);
        at(u, [f[0] + 1.2, f[1] + 0.6, f[2] + 5.2], [f[0] + Math.sin((1 - e) * 2.2) * 9 * (1 - e), f[1], f[2]]);
      }
      break;
    case "birds_eye":
      for (const u of [0, 0.5, 1]) {
        const ang = smooth(u) * Math.PI * 0.9;
        at(u, [f[0] + Math.sin(ang) * 1.5, 19, f[2] + Math.cos(ang) * 1.5], [f[0], f[1], f[2]]);
      }
      break;
    case "ground_level":
      for (const u of [0, 0.5, 1]) at(u, [f[0] + lerp(-2.6, 1.2, smooth(u)), 0.22, f[2] + 3.4], [f[0], 1.3, f[2]]);
      break;
    case "vertigo":
      for (const u of [0, 0.5, 1]) {
        const e = smooth(u);
        at(u, [f[0] + 0.5, f[1] + 0.2, f[2] + lerp(9, 2.6, e)], [f[0], f[1], f[2]], lerp(24, 74, e));
      }
      break;
    case "handheld_action":
      at(0, [f[0] + 2.6, f[1] + 0.65, f[2] + 5.4], [f[0], f[1], f[2]], 46);
      at(1, [f[0] + 2.84, f[1] + 0.47, f[2] + 5.6], [f[0], f[1], f[2]], 46);
      break;
    case "over_shoulder":
      at(0, [f[0] - 1.5, f[1] + 0.35, f[2] + 2.1], [f[0] + 1.6, f[1] - 0.05, f[2] - 1.5], 46);
      break;
    case "low_hero":
      at(0, [f[0] + 2.2, 0.75, f[2] + 4.4], [f[0], f[1] + 0.4, f[2]], 46);
      break;
    case "two_shot":
      at(0, [f[0], f[1] + 0.35, f[2] + 5.35], [f[0], f[1], f[2]], 46);
      break;
    case "dutch_tension":
      at(0, [f[0] + 2.8, f[1] + 0.9, f[2] + 4.6], [f[0], f[1], f[2]], 46);
      break;
    case "follow_smooth":
      at(0, [f[0] - 2.6, f[1] + 1.6, f[2] + 5.8], [f[0], f[1], f[2]], 46);
      break;
    case "rear_follow":
      at(0, [f[0], f[1] + 1.3, f[2] - 4.6], [f[0], f[1], f[2]], 46);
      break;
    case "side_profile":
      at(0, [f[0] + 5.4, f[1] + 0.1, f[2] + 0.2], [f[0], f[1], f[2]], 46);
      break;
    case "pov":
      at(0, [f[0], f[1] + 0.2, f[2] + 0.24], [f[0], f[1] - 0.1, f[2] + 8], 62);
      break;
    case "free_orbit":
    default:
      at(0, [Math.sin(0.55) * 13.5, f[1] + Math.sin(0.36) * 13.5, Math.cos(0.55) * 13.5], [f[0], f[1], f[2]], 46);
      break;
  }
  const shot: CameraShotDoc = {
    format: "rakan.camera",
    version: 1,
    id: `cam_${mode}`,
    mode,
    name_ar: spec.name,
    description: spec.desc,
    duration: 3.5,
    loop: mode === "free_orbit" || mode === "birds_eye" || mode === "orbit_dramatic",
    space: "actor",
    anchor: mode === "pov" || mode === "rear_follow" ? "actor_forward" : mode === "two_shot" ? "pair_toward" : "target_position",
    keys,
    handheld: mode === "handheld_action",
    roll: mode === "dutch_tension" ? 12 : mode === "handheld_action" ? 2 : 0,
  };
  cameraShots.push(shot);
  await writeJson(`cameras/${mode}.json`, shot);
  declare({ id: shot.id, type: "camera", rel: `cameras/${mode}.json`, name_ar: spec.name, meta: { mode } });
}

/* ------------------------------------------------------------------ */
/* 7) الصوت                                                            */
/* ------------------------------------------------------------------ */

const MUSIC_READY: Record<string, string> = {
  epic_tension: "audio/music/epic_tension.wav",
  war_drums: "audio/music/war_drums.wav",
  desert_wind: "audio/music/desert_wind.wav",
  city_rain: "audio/music/city_rain.wav",
  market_ambience: "audio/music/market_ambience.wav",
  night_crickets: "audio/music/night_crickets.wav",
};

const musicClips: AudioClipDoc[] = Object.entries(MUSIC_TRACKS).map(([id, spec]) => {
  const rel = MUSIC_READY[id] ?? `audio/music/${id}.mp3`;
  const ready = Boolean(MUSIC_READY[id]);
  return {
    id: `music_${id}`,
    name_ar: spec.name,
    path: rel,
    volume: 0.5,
    loop: true,
    duration: 12,
    role: id.includes("wind") || id.includes("rain") || id.includes("ambience") || id.includes("crickets") ? "ambience" : "music",
    status: ready ? "ready" : "missing",
  };
});

const sfxClips: AudioClipDoc[] = AUDIO_SFX_SLOTS.concat([{ id: "sparks", label: "شرر", usedBy: "مؤثر الشرر" }]).map((slot) => ({
  id: `sfx_${slot.id}`,
  name_ar: slot.label,
  path: `audio/sfx/${slot.id}.wav`,
  volume: 0.8,
  loop: false,
  duration: 1,
  role: "sfx",
  status: "missing",
}));

const ambienceClips: AudioClipDoc[] = [
  { id: "ambience_wind", name_ar: "ريح الصحراء", path: "audio/ambience/wind.wav" },
  { id: "ambience_rain", name_ar: "مطر المدينة", path: "audio/ambience/rain.wav" },
  { id: "ambience_city", name_ar: "ضجيج المدينة", path: "audio/ambience/city.wav" },
  { id: "ambience_night", name_ar: "ليل هادئ", path: "audio/ambience/night.wav" },
].map((row) => ({
  ...row,
  volume: 0.35,
  loop: true,
  duration: 12,
  role: "ambience",
  status: "ready" as const,
}));

const voiceClips: AudioClipDoc[] = characterDocs.map((doc) => ({
  id: `voice_${doc.library_id}`,
  name_ar: `صوت ${doc.name_ar}`,
  path: `audio/voice/${doc.library_id}/greeting.ogg`,
  volume: 1,
  loop: false,
  duration: null,
  role: "voice",
  character: `char_${doc.library_id}`,
  status: "missing",
}));

const audioDoc: AudioDoc = {
  format: "rakan.audio",
  version: 1,
  master: 0.85,
  music: musicClips,
  sfx: sfxClips,
  ambience: ambienceClips,
  voice: voiceClips,
};
await writeJson("audio/audio.json", audioDoc);
declare({ id: "audio_index", type: "audio_index", rel: "audio/audio.json", name_ar: "فهرس الصوت" });
for (const clip of musicClips) {
  declare({
    id: clip.id,
    type: "music",
    rel: clip.path!,
    name_ar: clip.name_ar,
    meta: { track: clip.id.slice("music_".length) },
  });
}
for (const clip of sfxClips) {
  declare({ id: clip.id, type: "sfx", rel: clip.path!, name_ar: clip.name_ar, meta: { slot: clip.id.slice("sfx_".length) } });
}
for (const clip of ambienceClips) {
  declare({ id: clip.id, type: "ambience", rel: clip.path!, name_ar: clip.name_ar });
}
for (const clip of voiceClips) {
  declare({
    id: clip.id,
    type: "voice",
    rel: clip.path!,
    name_ar: clip.name_ar,
    meta: { character: clip.character! },
  });
}

/* ------------------------------------------------------------------ */
/* 8) المشاهد                                                          */
/* ------------------------------------------------------------------ */

const CHAR_ID = (asset: string) => `char_${asset}`;
const VEH_ID = (asset: string) => `veh_${asset}`;
const PROP_ID = (asset: string) => `prop_${asset}`;

function actorFromCast(member: MotionScenario["cast"][number]): SceneActor {
  return {
    id: member.id,
    asset:
      member.kind === "character" ? CHAR_ID(member.asset) : member.kind === "vehicle" ? VEH_ID(member.asset) : PROP_ID(member.asset),
    kind: member.kind,
    label: member.label,
    start_position: { x: member.x, y: member.y ?? 0, z: member.z },
    start_facing: member.facing ?? 0,
    initial_animation: member.kind === "character" ? "anim_idle" : null,
    ...(member.emotion ? { emotion: member.emotion } : {}),
  };
}

function eventFromMotion(ev: MotionEvent): SceneEvent {
  switch (ev.type) {
    case "action":
      return {
        t: ev.t,
        type: "animation",
        actor: ev.actor,
        animation: ev.anim,
        dur: ev.dur,
        ...(ev.emotion ? { emotion: ev.emotion } : {}),
        ...(ev.lookAt ? { look_at: ev.lookAt } : {}),
      };
    case "move":
      return {
        t: ev.t,
        type: "move",
        actor: ev.actor,
        to: { x: ev.toX, z: ev.toZ },
        speed: ev.speed ?? "walk",
        dur: ev.dur,
        ...(ev.emotion ? { emotion: ev.emotion } : {}),
      };
    case "vehicle_move":
      return { t: ev.t, type: "vehicle_move", actor: ev.actor, to: { x: ev.toX, y: ev.toY ?? 0, z: ev.toZ }, dur: ev.dur };
    case "fire":
      return {
        t: ev.t,
        type: "fire",
        actor: ev.actor,
        weapon: ev.weapon ?? "rifle",
        target: { x: ev.targetX, z: ev.targetZ },
        dur: ev.dur ?? 1.2,
      };
    case "vfx":
      return { t: ev.t, type: "vfx", effect: ev.effect, position: { x: ev.x, z: ev.z } };
    case "camera":
      return { t: ev.t, type: "camera_cut", shot: `cam_${ev.mode}`, ...(ev.target ? { target: ev.target } : {}), dur: ev.dur };
    case "music":
      return { t: ev.t, type: "music", track: ev.track, ...(ev.volume !== undefined ? { volume: ev.volume } : {}), ...(ev.fade !== undefined ? { fade: ev.fade } : {}) };
    case "voice":
      return { t: ev.t, type: "voice", actor: ev.actor, voice: ev.voice };
    case "sound":
      return { t: ev.t, type: "sound", sound: ev.sound, ...(ev.volume !== undefined ? { volume: ev.volume } : {}) };
    default:
      return { t: ev.t, type: "caption", text: ev.text, dur: ev.dur };
  }
}

function sceneDocFromPreset(preset: (typeof STUDIO_PRESETS)[number]): SceneDoc {
  const scenario = preset.scenario;
  const env = ENVIRONMENTS[scenario.environment];
  const time = scenario.timeOfDay ?? env.time;
  const firstCamera = scenario.events.find((ev) => ev.type === "camera");
  return {
    format: "rakan.scene",
    version: 1,
    id: `scene_${slug(preset.id)}`,
    name_ar: scenario.title,
    studio: preset.studio,
    blurb: preset.blurb,
    environment: scenario.environment,
    lights: env.indoor ? "rig_indoor" : `rig_${time}`,
    camera: firstCamera && firstCamera.type === "camera" ? `cam_${firstCamera.mode}` : "cam_establishing",
    time_of_day: scenario.timeOfDay ?? null,
    weather: scenario.weather ?? null,
    duration: scenario.duration,
    music: {
      track: scenario.music.track,
      volume: scenario.music.volume,
      fade_in: scenario.music.fadeIn,
      fade_out: scenario.music.fadeOut,
    },
    actors: scenario.cast.map(actorFromCast),
    timeline: scenario.events.map(eventFromMotion),
  };
}

const sceneDocs: SceneDoc[] = STUDIO_PRESETS.map(sceneDocFromPreset);

// مشهد تجريبي بأصول حقيقية: الشخصية المرفقة (New Project.gltf) وراشد (rashid.glb).
const realAssetsScene: SceneDoc = {
  format: "rakan.scene",
  version: 1,
  id: "scene_real_assets",
  name_ar: "الأصول الحقيقية — أول مشهد",
  studio: "story",
  blurb: "الشخصية المرفقة وراشد في استوديو التصوير: ملفات GLB حقيقية بلا رسم برمجي.",
  environment: "studio_stage",
  lights: "rig_indoor",
  camera: "cam_establishing",
  time_of_day: null,
  weather: null,
  duration: 12,
  music: { track: "emotional_piano", volume: 0.45, fade_in: 1.2, fade_out: 1.6 },
  actors: [
    {
      id: "prisma_1",
      asset: "char_prisma_human",
      kind: "character",
      label: "الإنسان المستورد",
      start_position: { x: -2.2, y: 0, z: 0.6 },
      start_facing: 80,
      initial_animation: "anim_idle",
      emotion: "neutral",
    },
    {
      id: "rashid_1",
      asset: "char_rashid",
      kind: "character",
      label: "راشد",
      start_position: { x: 2.2, y: 0, z: 0.4 },
      start_facing: -80,
      initial_animation: "anim_idle",
      emotion: "focused",
    },
  ],
  timeline: [
    { t: 0, type: "camera_cut", shot: "cam_establishing", target: "prisma_1", dur: 3.2 },
    { t: 0.2, type: "caption", text: "كل ما تراه الآن ملف حقيقي داخل public/assets", dur: 3.2 },
    { t: 3.4, type: "camera_cut", shot: "cam_close_up", target: "prisma_1", dur: 2.6 },
    { t: 3.6, type: "animation", actor: "prisma_1", animation: "idle", dur: 4, emotion: "neutral" },
    { t: 6.2, type: "camera_cut", shot: "cam_two_shot", target: "prisma_1", dur: 2.8 },
    { t: 6.4, type: "animation", actor: "rashid_1", animation: "point", dur: 2.4, emotion: "focused", look_at: "prisma_1" },
    { t: 9.2, type: "camera_cut", shot: "cam_pull_back", target: "prisma_1", dur: 2.6 },
    { t: 9.4, type: "caption", text: "استبدل أي ملف من تبويب الأصول وسيُستخدم فورًا", dur: 2.4 },
  ],
};
sceneDocs.push(realAssetsScene);

for (const doc of sceneDocs) {
  await writeJson(`scenes/${doc.id.slice("scene_".length)}.json`, doc);
  declare({
    id: doc.id,
    type: "scene",
    rel: `scenes/${doc.id.slice("scene_".length)}.json`,
    name_ar: doc.name_ar,
    meta: { studio: doc.studio, environment: doc.environment },
  });
}

/* ------------------------------------------------------------------ */
/* 9) السيناريوهات                                                     */
/* ------------------------------------------------------------------ */

// كل استوديو يعرض مشاهد الآخرين بعده، كما كان `presetsFor` يفعل.
const sceneByPreset = new Map<string, SceneDoc>();
STUDIO_PRESETS.forEach((preset, i) => sceneByPreset.set(preset.id, sceneDocs[i]));

const scenarioDocs: ScenarioDoc[] = STUDIO_ORDER.map((studioId) => {
  const own = STUDIO_PRESETS.filter((p) => p.studio === studioId);
  const rest = STUDIO_PRESETS.filter((p) => p.studio !== studioId);
  const ordered = studioId === "free" ? STUDIO_PRESETS : [...own, ...rest];
  const stages = ordered.map((preset, index) => {
    const scene = sceneByPreset.get(preset.id)!;
    return {
      id: `stage_${slug(preset.id)}`,
      name_ar: scene.name_ar,
      scene: scene.id,
      duration: scene.duration,
      transition_in: index === 0 ? { type: "cut" as const, duration: 0 } : { type: "fade" as const, duration: 0.6 },
      transition_out: index === ordered.length - 1 ? { type: "fade" as const, duration: 1.2 } : { type: "fade" as const, duration: 0.6 },
    };
  });
  // المشهد الحقيقي أولًا في استوديو القصص ليكون ظاهرًا بلا بحث.
  if (studioId === "story") {
    stages.unshift({
      id: "stage_real_assets",
      name_ar: realAssetsScene.name_ar,
      scene: realAssetsScene.id,
      duration: realAssetsScene.duration,
      transition_in: { type: "cut", duration: 0 },
      transition_out: { type: "fade", duration: 0.6 },
    });
  }
  return {
    format: "rakan.scenario",
    version: 1,
    id: `scenario_${studioId}`,
    name_ar: STUDIOS[studioId].name,
    studio: studioId,
    stages,
  };
});

for (const doc of scenarioDocs) {
  await writeJson(`scenarios/${doc.studio}.json`, doc);
  declare({
    id: doc.id,
    type: "scenario",
    rel: `scenarios/${doc.studio}.json`,
    name_ar: doc.name_ar,
    meta: { studio: doc.studio },
  });
}

/* ------------------------------------------------------------------ */
/* 10) الفهرس                                                         */
/* ------------------------------------------------------------------ */

const entries: AssetEntry[] = [];
for (const item of declared) {
  const file = path.join(ASSETS, item.rel);
  let size = 0;
  let sha256: string | null = null;
  let exists = true;
  try {
    const info = await stat(file);
    if (!info.isFile()) exists = false;
    else {
      size = info.size;
      const bytes = await readFile(file);
      sha256 = createHash("sha256").update(bytes).digest("hex");
    }
  } catch {
    exists = false;
  }
  entries.push({
    id: item.id,
    type: item.type,
    path: item.rel.split(path.sep).join("/"),
    bytes: exists ? size : 0,
    sha256,
    name_ar: item.name_ar,
    status: exists ? "ready" : "missing",
    meta: item.meta,
    ...(item.source ? { source: item.source } : {}),
    ...(item.license ? { license: item.license } : {}),
  });
}

entries.sort((a, b) => a.type.localeCompare(b.type) || a.id.localeCompare(b.id));
const manifest = {
  format: "rakan.assets",
  version: 1,
  generated: new Date().toISOString(),
  assets: entries,
};
await writeFile(MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");

const ready = entries.filter((e) => e.status === "ready").length;
const missing = entries.length - ready;
console.log(`✔ manifest.json: ${entries.length} أصلًا — ${ready} جاهز، ${missing} ناقص`);
console.log(`  الشخصيات: ${characterDocs.length} · الحركات: ${animationsDoc.clips.length} · الأماكن: ${placeDocs.length}`);
console.log(`  المشاهد: ${sceneDocs.length} · السيناريوهات: ${scenarioDocs.length} · الكاميرات: ${cameraShots.length}`);
console.log(`  الموسيقى: ${musicClips.length} · المؤثرات: ${sfxClips.length} · أصوات الشخصيات: ${voiceClips.length}`);

// ملف تعليمات قصير لصاحب المشروع (لا يُستبدل إن كتب فيه).
const readme = path.join(ASSETS, "README.md");
try {
  await stat(readme);
} catch {
  await writeFile(
    readme,
    `# مجلد الأصول الحقيقي

كل ما يُرى ويُسمع في الاستوديو يأتي من هنا عبر \`manifest.json\`.

## أين أضع ملفاتي؟

| النوع | المسار المتوقع |
|---|---|
| شخصية ثلاثية الأبعاد | \`characters/<المعرّف>/model.glb\` |
| حركة مستقلة | \`animations/<الحركة>.glb\` |
| أرضية مكان | \`environments/<المكان>/ground.glb\` |
| مبنى داخل مكان | \`environments/<المكان>/buildings/<الاسم>.glb\` |
| جسم صغير | \`props/<المعرّف>.glb\` |
| آلية | \`vehicles/<المعرّف>.glb\` |
| موسيقى | \`audio/music/<المعرّف>.mp3\` |
| مؤثر قصير | \`audio/sfx/<المعرّف>.wav\` |
| صوت شخصية | \`audio/voice/<المعرّف>/…\` |
| جو المكان | \`audio/ambience/<المعرّف>.wav\` |

بعد إضافة أي ملف: افتح الطرفية في المشروع وشغّل \`node scripts/build-assets.mjs\`
ليُحدَّث الفهرس بالأحجام والبصمات. الملفات الناقصة لا تُستبدل تلقائيًا:
تظهر رسالة «أصل مفقود: \`المعرّف\`» في تبويب الأصول.

## ما هو جاهز الآن؟

- \`characters/rashid/model.glb\` — ملف GLB حقيقي.
- \`characters/prisma_human/model.gltf\` — الملف المرفق (New Project.gltf) مع حركته المضمّنة.
- ستة أصوات حقيقية (ريح، مطر، مدينة، ليل، طبول، موسيقى) في \`audio/\`.
- أماكن وأجسام وآليات: البطاقات جاهزة، والملفات تُضاف لاحقًا.
`,
    "utf8",
  );
}
