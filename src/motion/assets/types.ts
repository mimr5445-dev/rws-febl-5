/**
 * أنواع ملفات الأصول.
 *
 * كل ما يُرى ويُسمع له معرّف ثابت في `public/assets/manifest.json`،
 * والكود لا يعرف مسارًا إلا من الفهرس. هذه الأنواع تُفحص في `validate.ts`
 * وتُقرأ في `loader.ts`.
 *
 * القاعدة: المعرّفات المنشورة في `src/motion/config/*.ts` لا تتغير.
 * معرّفات الفهرس الجديدة تُشتق منها: `char_rashid`، `anim_idle`، `env_desert_front`…
 */

export type AssetType =
  | "character" // ملف الموديل: characters/<id>/model.glb
  | "character_doc" // بطاقة الشخصية: characters/<id>/character.json
  | "animation" // حركة مجردة: animations/<clip>.glb
  | "animation_index" // فهرس الحركات: animations/animations.json
  | "environment" // أرضية المكان: environments/<place>/ground.glb
  | "building" // مبنى داخل مكان: environments/<place>/buildings/*.glb
  | "place" // بطاقة المكان: environments/<place>/place.json
  | "sky" // سماء وضباب المكان: environments/<place>/sky.json
  | "prop" // جسم أو مبنى صغير: props/<id>.glb
  | "vehicle" // آلية: vehicles/<id>.glb
  | "music" // موسيقى طويلة: audio/music/*
  | "sfx" // مؤثر قصير: audio/sfx/*
  | "voice" // صوت شخصية: audio/voice/*
  | "ambience" // جو المكان: audio/ambience/*
  | "audio_index" // فهرس الصوت: audio/audio.json
  | "camera" // مسار كاميرا: cameras/<shot>.json
  | "lights" // مجموعة إضاءة: lights/<rig>.json
  | "scene" // مشهد: scenes/<scene>.json
  | "scenario" // سيناريو مراحل: scenarios/<id>.json
  | "vfx" // مؤثر بصري (ملف أو وصف): vfx/<id>.*
  | "texture"; // خامة: textures/*

export type AssetStatus = "ready" | "missing";

/** صف واحد في الفهرس. كل مسار نسبي إلى `/assets/`. */
export interface AssetEntry {
  id: string;
  type: AssetType;
  path: string;
  bytes: number;
  sha256: string | null;
  name_ar?: string;
  status: AssetStatus;
  /** ربط اختياري بالأصل المنشور: rashid، idle، desert_front… */
  meta?: Record<string, string | number | boolean>;
}

export interface AssetManifest {
  format: "rakan.assets";
  version: 1;
  generated: string;
  assets: AssetEntry[];
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/* ------------------------------------------------------------------ */
/* الشخصية والحركة                                                     */
/* ------------------------------------------------------------------ */

export interface CharacterDoc {
  format: "rakan.character";
  version: 1;
  /** معرّف الفهرس للشخصية: char_rashid */
  id: string;
  /** المعرّف المنشور في المكتبة والمشاريع المحفوظة: rashid */
  library_id: string;
  name_ar: string;
  name_en: string;
  role: string;
  group: string;
  height: number;
  /** معرّف الموديل في الفهرس، أو null إن لم يُضَف ملف بعد. */
  model: string | null;
  /** معرّف الصوت في الفهرس. */
  voice: string | null;
  /** حركة المكتبة ← اسم الـclip داخل ملف GLB أو معرّف حركة في الفهرس. */
  animations: Record<string, string>;
  tags?: string[];
}

export interface AnimationClipDoc {
  id: string;
  /** الاسم داخل ملف GLB إن كانت الحركة مضمّنة في ملف الشخصية. */
  clip: string;
  name_ar: string;
  category: string;
  duration: number;
  loop: boolean;
  /** معرّف ملف الحركة المستقل إن وُجد. */
  file: string | null;
  aliases?: string[];
}

export interface AnimationsDoc {
  format: "rakan.animations";
  version: 1;
  /** الهيكل العظمي المتوقع لكل ملفات الحركة. */
  skeleton: string;
  clips: AnimationClipDoc[];
}

/* ------------------------------------------------------------------ */
/* المكان                                                              */
/* ------------------------------------------------------------------ */

export interface PlaceDoc {
  format: "rakan.place";
  version: 1;
  /** معرّف المكان (منشور): aleppo_street */
  id: string;
  /** معرّف الفهرس: env_aleppo_street */
  asset_id: string;
  name_ar: string;
  name_en: string;
  mood: string;
  desc: string;
  indoor: boolean;
  time_of_day: "dawn" | "day" | "sunset" | "night";
  weather: "clear" | "rain" | "dust" | "snow" | "fog";
  swatch: [string, string];
  /** معرّف الإضاءة في الفهرس. */
  lights: string;
  /** معرّف أرضية المكان في الفهرس، أو null. */
  ground: string | null;
  buildings: string[];
  props: string[];
  /** معرّف جو الصوت في الفهرس، أو null. */
  ambience: string | null;
}

export interface SkyDoc {
  format: "rakan.sky";
  version: 1;
  id: string;
  place: string;
  /** ثلاث نقاط للتدرج: أعلى، وسط، أفق. */
  gradient: [string, string, string];
  fog_color: string;
  fog_density: Record<"clear" | "rain" | "dust" | "snow" | "fog", number>;
  exposure: number;
}

/* ------------------------------------------------------------------ */
/* الكاميرا والإضاءة                                                   */
/* ------------------------------------------------------------------ */

export interface CameraKey {
  /** زمن نسبي 0..1 داخل اللقطة. */
  t: number;
  /** إزاحة الموضع عن هدف اللقطة بالمتر. */
  position: Vec3;
  /** إزاحة نقطة النظر عن هدف اللقطة. */
  target: Vec3;
  fov: number;
  ease?: "linear" | "smooth" | "in" | "out";
}

export interface CameraShotDoc {
  format: "rakan.camera";
  version: 1;
  /** معرّف الفهرس: cam_establishing */
  id: string;
  /** الوضعية المنشورة التي تُشبه هذا المسار: establishing */
  mode: string;
  name_ar: string;
  description: string;
  duration: number;
  loop: boolean;
  /** actor: الإزاحات نسبة إلى الممثل · world: إحداثيات مطلقة. */
  space: "actor" | "world";
  /** اتجاه: actor_forward أو pair_toward أو target_position */
  anchor: "target_position" | "actor_forward" | "pair_toward";
  keys: CameraKey[];
  /** هل للقطة اهتزاز مصوّر؟ */
  handheld: boolean;
  roll?: number;
}

export type LightKind = "hemisphere" | "directional" | "point" | "spot" | "ambient";

export interface LightDoc {
  type: LightKind;
  color: string;
  /** لون الأرضية في hemisphere. */
  ground_color?: string;
  intensity: number;
  position?: [number, number, number];
  target?: [number, number, number];
  /** زاوية المخروط بالدرجات (spot). */
  angle?: number;
  penumbra?: number;
  distance?: number;
  decay?: number;
  cast_shadow?: boolean;
}

export interface LightRigDoc {
  format: "rakan.lights";
  version: 1;
  id: string;
  name_ar: string;
  time_of_day: "dawn" | "day" | "sunset" | "night" | "indoor";
  /** عامل خفوت لكل طقس. */
  weather_dim: Record<"clear" | "rain" | "dust" | "snow" | "fog", number>;
  lights: LightDoc[];
}

/* ------------------------------------------------------------------ */
/* المشهد والسيناريو                                                   */
/* ------------------------------------------------------------------ */

export type ActorKind = "character" | "vehicle" | "prop";

export interface SceneActor {
  id: string;
  /** معرّف الأصل في الفهرس: char_rashid · veh_tank · prop_fuel_barrel */
  asset: string;
  kind: ActorKind;
  label?: string;
  start_position: Vec3;
  /** بالدرجات. */
  start_facing: number;
  initial_animation: string | null;
  emotion?: string;
}

export type SceneEvent =
  | {
      t: number;
      type: "animation";
      actor: string;
      animation: string;
      dur: number;
      emotion?: string;
      look_at?: string;
    }
  | {
      t: number;
      type: "move";
      actor: string;
      to: { x: number; z: number };
      speed: "walk" | "run" | "sneak" | "crawl";
      dur: number;
      emotion?: string;
    }
  | {
      t: number;
      type: "vehicle_move";
      actor: string;
      to: Vec3;
      dur: number;
    }
  | {
      t: number;
      type: "fire";
      actor: string;
      weapon: string;
      target: { x: number; z: number };
      dur: number;
    }
  | { t: number; type: "camera_cut"; shot: string; target?: string; dur: number }
  | {
      t: number;
      type: "sound";
      sound: string;
      actor?: string;
      volume?: number;
    }
  | {
      t: number;
      type: "voice";
      actor: string;
      voice: string;
      dur?: number;
    }
  | { t: number; type: "music"; track: string; volume?: number; fade?: number }
  | { t: number; type: "vfx"; effect: string; position: { x: number; z: number } }
  | { t: number; type: "caption"; text: string; dur: number };

export interface SceneDoc {
  format: "rakan.scene";
  version: 1;
  id: string;
  name_ar: string;
  /** الاستوديو الذي يقدّم هذا المشهد أولًا (battle · action · … · free). */
  studio: string;
  /** سطر المكتبة القصير. */
  blurb: string;
  /** معرّف المكان في الفهرس. */
  environment: string;
  lights: string;
  camera: string;
  time_of_day: "dawn" | "day" | "sunset" | "night" | null;
  weather: "clear" | "rain" | "dust" | "snow" | "fog" | null;
  duration: number;
  music: {
    track: string;
    volume: number;
    fade_in: number;
    fade_out: number;
  };
  actors: SceneActor[];
  timeline: SceneEvent[];
}

export interface StageTransition {
  type: "cut" | "fade" | "dissolve";
  duration: number;
}

export interface ScenarioStage {
  id: string;
  name_ar: string;
  /** معرّف المشهد في الفهرس. */
  scene: string;
  duration: number;
  transition_in: StageTransition;
  transition_out: StageTransition;
}

export interface ScenarioDoc {
  format: "rakan.scenario";
  version: 1;
  id: string;
  name_ar: string;
  /** معرّف الاستوديو: battle · action · … */
  studio: string;
  stages: ScenarioStage[];
}

/* ------------------------------------------------------------------ */
/* الصوت                                                              */
/* ------------------------------------------------------------------ */

export interface AudioClipDoc {
  id: string;
  name_ar: string;
  /** مسار نسبي إلى `/assets/`. */
  path: string | null;
  volume: number;
  loop: boolean;
  duration: number | null;
  /** character · vehicle · ui · ambience … */
  role?: string;
  /** ربط بشخصية منشورة. */
  character?: string;
  status: AssetStatus;
}

export interface AudioDoc {
  format: "rakan.audio";
  version: 1;
  master: number;
  music: AudioClipDoc[];
  sfx: AudioClipDoc[];
  ambience: AudioClipDoc[];
  voice: AudioClipDoc[];
}

/* ------------------------------------------------------------------ */
/* نتيجة الفحص                                                         */
/* ------------------------------------------------------------------ */

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };
