/**
 * فحص ملفات الأصول قبل التشغيل.
 *
 * كل ملف بيانات يُفحص بمخططه هنا. الفحص لا يعتمد على `three` ولا على المتصفح،
 * لذلك يعمل نفسه في المتصفح وفي `scripts/check-assets-config.mjs`.
 *
 * رسائل الخطأ عربية وتذكر اسم الحقل والملف، لتظهر في الواجهة كما هي.
 */
import type {
  AnimationsDoc,
  AssetEntry,
  AssetManifest,
  AssetType,
  AudioDoc,
  CameraShotDoc,
  CharacterDoc,
  LightRigDoc,
  PlaceDoc,
  ScenarioDoc,
  SceneDoc,
  SkyDoc,
  ValidationResult,
} from "./types";

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const str = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const oneOf = <T extends string>(v: unknown, values: readonly T[]): v is T =>
  typeof v === "string" && (values as readonly string[]).includes(v);

export const ASSET_TYPES: readonly AssetType[] = [
  "character",
  "character_doc",
  "animation",
  "animation_index",
  "environment",
  "building",
  "place",
  "sky",
  "prop",
  "vehicle",
  "music",
  "sfx",
  "voice",
  "ambience",
  "audio_index",
  "camera",
  "lights",
  "scene",
  "scenario",
  "vfx",
  "texture",
];

const TIMES = ["dawn", "day", "sunset", "night"] as const;
const WEATHERS = ["clear", "rain", "dust", "snow", "fog"] as const;

const fail = (error: string): ValidationResult<never> => ({ ok: false, error });
const parse = <T>(raw: string, label: string): ValidationResult<unknown> => {
  try {
    const value = JSON.parse(raw);
    if (!isObj(value)) return fail(`${label}: الملف ليس كائن JSON.`);
    return { ok: true, value };
  } catch {
    return fail(`${label}: صيغة JSON غير صحيحة.`);
  }
};

/** يزيل الحقول غير المعروفة ويبقي الأنواع صريحة. */
function vec(v: unknown, path: string): ValidationResult<{ x: number; y: number; z: number }> {
  if (!isObj(v)) return fail(`${path}: يجب أن يكون { x, y, z }.`);
  const xyz = { x: Number(v.x ?? 0), y: Number(v.y ?? 0), z: Number(v.z ?? 0) };
  if (!num(xyz.x) || !num(xyz.y) || !num(xyz.z)) return fail(`${path}: قيمة إحداثي غير رقمية.`);
  return { ok: true, value: xyz };
}

/* ------------------------------------------------------------------ */

export function validateManifest(raw: string): ValidationResult<AssetManifest> {
  const p = parse(raw, "manifest.json");
  if (!p.ok) return p;
  const root = p.value as Obj;
  if (root.format !== "rakan.assets" || root.version !== 1) {
    return fail('manifest.json: يجب أن يحتوي "format": "rakan.assets" و "version": 1.');
  }
  if (!Array.isArray(root.assets)) return fail("manifest.json: الحقل assets يجب أن يكون مصفوفة.");
  const assets = [] as AssetEntry[];
  const ids = new Set<string>();
  const paths = new Set<string>();
  for (let i = 0; i < root.assets.length; i++) {
    const row = root.assets[i];
    const at = `manifest.json › الأصل #${i + 1}`;
    if (!isObj(row)) return fail(`${at}: ليس كائنًا.`);
    if (!str(row.id)) return fail(`${at}: معرّف id مفقود.`);
    if (ids.has(row.id)) return fail(`${at}: المعرّف "${row.id}" مكرر.`);
    if (!oneOf(row.type, ASSET_TYPES)) return fail(`${at}: النوع "${String(row.type)}" غير معروف.`);
    if (!str(row.path) || row.path.startsWith("/") || row.path.includes("..")) {
      return fail(`${at}: المسار يجب أن يكون نسبيًا داخل public/assets.`);
    }
    if (paths.has(row.path)) return fail(`${at}: المسار "${row.path}" مكرر.`);
    if (!num(row.bytes) || row.bytes < 0) return fail(`${at}: الحجم bytes غير صالح.`);
    if (row.status !== "ready" && row.status !== "missing") {
      return fail(`${at}: الحالة يجب أن تكون ready أو missing.`);
    }
    ids.add(row.id);
    paths.add(row.path);
    assets.push({
      id: row.id,
      type: row.type,
      path: row.path,
      bytes: row.bytes,
      sha256: typeof row.sha256 === "string" ? row.sha256 : null,
      name_ar: typeof row.name_ar === "string" ? row.name_ar : undefined,
      status: row.status === "ready" ? "ready" : "missing",
      meta: isObj(row.meta) ? (row.meta as Record<string, string | number | boolean>) : undefined,
    });
  }
  return {
    ok: true,
    value: {
      format: "rakan.assets",
      version: 1,
      generated: typeof root.generated === "string" ? root.generated : "",
      assets,
    },
  };
}

export function validateCharacterDoc(raw: string): ValidationResult<CharacterDoc> {
  const p = parse(raw, "character.json");
  if (!p.ok) return p;
  const r = p.value as Obj;
  if (r.format !== "rakan.character" || r.version !== 1) {
    return fail('character.json: يجب أن يحتوي "format": "rakan.character" و "version": 1.');
  }
  for (const key of ["id", "library_id", "name_ar", "name_en", "role", "group"]) {
    if (!str(r[key])) return fail(`character.json: الحقل ${key} مفقود.`);
  }
  if (!num(r.height) || r.height <= 0) return fail("character.json: height يجب أن يكون رقمًا موجبًا.");
  if (r.model !== null && !str(r.model)) return fail("character.json: model يجب أن يكون معرّفًا أو null.");
  if (r.voice !== null && !str(r.voice)) return fail("character.json: voice يجب أن يكون معرّفًا أو null.");
  if (!isObj(r.animations)) return fail("character.json: animations يجب أن يكون كائنًا.");
  const animations: Record<string, string> = {};
  for (const [k, v] of Object.entries(r.animations)) {
    if (!str(v)) return fail(`character.json: الحركة "${k}" يجب أن تكون اسم clip أو معرّفًا.`);
    animations[k] = v;
  }
  return {
    ok: true,
    value: {
      format: "rakan.character",
      version: 1,
      id: String(r.id),
      library_id: String(r.library_id),
      name_ar: String(r.name_ar),
      name_en: String(r.name_en),
      role: String(r.role),
      group: String(r.group),
      height: Number(r.height),
      model: r.model === null ? null : String(r.model),
      voice: r.voice === null ? null : String(r.voice),
      animations,
      tags: Array.isArray(r.tags) ? r.tags.filter((x): x is string => typeof x === "string") : undefined,
    },
  };
}

export function validateAnimationsDoc(raw: string): ValidationResult<AnimationsDoc> {
  const p = parse(raw, "animations/animations.json");
  if (!p.ok) return p;
  const r = p.value as Obj;
  if (r.format !== "rakan.animations" || r.version !== 1) {
    return fail('animations.json: يجب أن يحتوي "format": "rakan.animations" و "version": 1.');
  }
  if (!str(r.skeleton)) return fail("animations.json: الحقل skeleton مفقود.");
  if (!Array.isArray(r.clips)) return fail("animations.json: clips يجب أن تكون مصفوفة.");
  const clips = [];
  const ids = new Set<string>();
  for (let i = 0; i < r.clips.length; i++) {
    const c = r.clips[i];
    const at = `animations.json › الحركة #${i + 1}`;
    if (!isObj(c) || !str(c.id) || !str(c.clip) || !str(c.name_ar) || !str(c.category)) {
      return fail(`${at}: id أو clip أو name_ar أو category مفقود.`);
    }
    if (ids.has(c.id)) return fail(`${at}: المعرّف "${c.id}" مكرر.`);
    if (!num(c.duration) || c.duration < 0) return fail(`${at}: duration غير صالح.`);
    ids.add(c.id);
    clips.push({
      id: String(c.id),
      clip: String(c.clip),
      name_ar: String(c.name_ar),
      category: String(c.category),
      duration: Number(c.duration),
      loop: c.loop !== false,
      file: c.file === null || c.file === undefined ? null : String(c.file),
      aliases: Array.isArray(c.aliases) ? c.aliases.filter((x): x is string => typeof x === "string") : undefined,
    });
  }
  return { ok: true, value: { format: "rakan.animations", version: 1, skeleton: String(r.skeleton), clips } };
}

export function validatePlaceDoc(raw: string): ValidationResult<PlaceDoc> {
  const p = parse(raw, "place.json");
  if (!p.ok) return p;
  const r = p.value as Obj;
  if (r.format !== "rakan.place" || r.version !== 1) {
    return fail('place.json: يجب أن يحتوي "format": "rakan.place" و "version": 1.');
  }
  for (const key of ["id", "asset_id", "name_ar", "name_en", "mood", "desc", "lights"]) {
    if (!str(r[key])) return fail(`place.json: الحقل ${key} مفقود.`);
  }
  if (!oneOf(r.time_of_day, TIMES)) return fail("place.json: time_of_day غير معروف.");
  if (!oneOf(r.weather, WEATHERS)) return fail("place.json: weather غير معروف.");
  if (typeof r.indoor !== "boolean") return fail("place.json: indoor يجب أن يكون true أو false.");
  if (!Array.isArray(r.swatch) || r.swatch.length !== 2 || !r.swatch.every((x) => str(x))) {
    return fail("place.json: swatch يجب أن يكون لونين نصيين.");
  }
  const list = (v: unknown, at: string): ValidationResult<string[]> => {
    if (v === undefined || v === null) return { ok: true, value: [] };
    if (!Array.isArray(v) || !v.every((x) => str(x))) return fail(`${at}: يجب أن تكون مصفوفة معرّفات.`);
    return { ok: true, value: v.map(String) };
  };
  const buildings = list(r.buildings, "place.json: buildings");
  if (!buildings.ok) return buildings;
  const props = list(r.props, "place.json: props");
  if (!props.ok) return props;
  return {
    ok: true,
    value: {
      format: "rakan.place",
      version: 1,
      id: String(r.id),
      asset_id: String(r.asset_id),
      name_ar: String(r.name_ar),
      name_en: String(r.name_en),
      mood: String(r.mood),
      desc: String(r.desc),
      indoor: Boolean(r.indoor),
      time_of_day: r.time_of_day,
      weather: r.weather,
      swatch: [String(r.swatch[0]), String(r.swatch[1])],
      lights: String(r.lights),
      ground: r.ground === null || r.ground === undefined ? null : String(r.ground),
      buildings: buildings.value,
      props: props.value,
      ambience: r.ambience === null || r.ambience === undefined ? null : String(r.ambience),
    },
  };
}

export function validateSkyDoc(raw: string): ValidationResult<SkyDoc> {
  const p = parse(raw, "sky.json");
  if (!p.ok) return p;
  const r = p.value as Obj;
  if (r.format !== "rakan.sky" || r.version !== 1) {
    return fail('sky.json: يجب أن يحتوي "format": "rakan.sky" و "version": 1.');
  }
  if (!str(r.id) || !str(r.place)) return fail("sky.json: id أو place مفقود.");
  if (!Array.isArray(r.gradient) || r.gradient.length !== 3 || !r.gradient.every((x) => str(x))) {
    return fail("sky.json: gradient يجب أن يكون ثلاثة ألوان.");
  }
  if (!str(r.fog_color)) return fail("sky.json: fog_color مفقود.");
  if (!isObj(r.fog_density)) return fail("sky.json: fog_density مفقود.");
  const fog_density = {} as SkyDoc["fog_density"];
  for (const w of WEATHERS) {
    const v = (r.fog_density as Obj)[w];
    if (!num(v) || v < 0) return fail(`sky.json: fog_density.${w} غير صالح.`);
    fog_density[w] = Number(v);
  }
  if (!num(r.exposure)) return fail("sky.json: exposure غير صالح.");
  return {
    ok: true,
    value: {
      format: "rakan.sky",
      version: 1,
      id: String(r.id),
      place: String(r.place),
      gradient: [String(r.gradient[0]), String(r.gradient[1]), String(r.gradient[2])],
      fog_color: String(r.fog_color),
      fog_density,
      exposure: Number(r.exposure),
    },
  };
}

export function validateCameraShot(raw: string): ValidationResult<CameraShotDoc> {
  const p = parse(raw, "camera.json");
  if (!p.ok) return p;
  const r = p.value as Obj;
  if (r.format !== "rakan.camera" || r.version !== 1) {
    return fail('camera.json: يجب أن يحتوي "format": "rakan.camera" و "version": 1.');
  }
  for (const key of ["id", "mode", "name_ar"]) {
    if (!str(r[key])) return fail(`camera.json: الحقل ${key} مفقود.`);
  }
  if (!num(r.duration) || r.duration <= 0) return fail("camera.json: duration يجب أن يكون موجبًا.");
  if (r.space !== "actor" && r.space !== "world") return fail("camera.json: space يجب أن يكون actor أو world.");
  if (!oneOf(r.anchor, ["target_position", "actor_forward", "pair_toward"] as const)) {
    return fail("camera.json: anchor غير معروف.");
  }
  if (!Array.isArray(r.keys) || r.keys.length < 1) return fail("camera.json: keys تحتاج مفتاحًا واحدًا على الأقل.");
  const keys = [];
  for (let i = 0; i < r.keys.length; i++) {
    const k = r.keys[i];
    const at = `camera.json › المفتاح #${i + 1}`;
    if (!isObj(k) || !num(k.t)) return fail(`${at}: t مفقود.`);
    const position = vec(k.position, `${at}.position`);
    if (!position.ok) return position;
    const target = vec(k.target, `${at}.target`);
    if (!target.ok) return target;
    if (!num(k.fov)) return fail(`${at}: fov مفقود.`);
    keys.push({
      t: Number(k.t),
      position: position.value,
      target: target.value,
      fov: Number(k.fov),
      ease: oneOf(k.ease, ["linear", "smooth", "in", "out"] as const) ? k.ease : undefined,
    });
  }
  return {
    ok: true,
    value: {
      format: "rakan.camera",
      version: 1,
      id: String(r.id),
      mode: String(r.mode),
      name_ar: String(r.name_ar),
      description: typeof r.description === "string" ? r.description : "",
      duration: Number(r.duration),
      loop: r.loop === true,
      space: r.space,
      anchor: r.anchor,
      keys,
      handheld: r.handheld === true,
      roll: num(r.roll) ? Number(r.roll) : undefined,
    },
  };
}

export function validateLightRig(raw: string): ValidationResult<LightRigDoc> {
  const p = parse(raw, "lights.json");
  if (!p.ok) return p;
  const r = p.value as Obj;
  if (r.format !== "rakan.lights" || r.version !== 1) {
    return fail('lights.json: يجب أن يحتوي "format": "rakan.lights" و "version": 1.');
  }
  if (!str(r.id) || !str(r.name_ar)) return fail("lights.json: id أو name_ar مفقود.");
  if (!oneOf(r.time_of_day, [...TIMES, "indoor"] as const)) return fail("lights.json: time_of_day غير معروف.");
  if (!isObj(r.weather_dim)) return fail("lights.json: weather_dim مفقود.");
  const dim = {} as LightRigDoc["weather_dim"];
  for (const w of WEATHERS) {
    const v = (r.weather_dim as Obj)[w];
    if (!num(v) || v <= 0) return fail(`lights.json: weather_dim.${w} غير صالح.`);
    dim[w] = Number(v);
  }
  if (!Array.isArray(r.lights) || r.lights.length === 0) return fail("lights.json: lights مصفوفة فارغة.");
  const lights = [];
  for (let i = 0; i < r.lights.length; i++) {
    const l = r.lights[i];
    const at = `lights.json › الضوء #${i + 1}`;
    if (!isObj(l) || !oneOf(l.type, ["hemisphere", "directional", "point", "spot", "ambient"] as const)) {
      return fail(`${at}: نوع الضوء غير معروف.`);
    }
    if (!str(l.color) || !num(l.intensity)) return fail(`${at}: color أو intensity مفقود.`);
    lights.push({
      type: l.type,
      color: String(l.color),
      ground_color: typeof l.ground_color === "string" ? l.ground_color : undefined,
      intensity: Number(l.intensity),
      position: Array.isArray(l.position) ? (l.position as [number, number, number]) : undefined,
      target: Array.isArray(l.target) ? (l.target as [number, number, number]) : undefined,
      angle: num(l.angle) ? Number(l.angle) : undefined,
      penumbra: num(l.penumbra) ? Number(l.penumbra) : undefined,
      distance: num(l.distance) ? Number(l.distance) : undefined,
      decay: num(l.decay) ? Number(l.decay) : undefined,
      cast_shadow: l.cast_shadow === true,
    });
  }
  return {
    ok: true,
    value: {
      format: "rakan.lights",
      version: 1,
      id: String(r.id),
      name_ar: String(r.name_ar),
      time_of_day: r.time_of_day,
      weather_dim: dim,
      lights,
    },
  };
}

export function validateSceneDoc(raw: string): ValidationResult<SceneDoc> {
  const p = parse(raw, "scene.json");
  if (!p.ok) return p;
  const r = p.value as Obj;
  if (r.format !== "rakan.scene" || r.version !== 1) {
    return fail('scene.json: يجب أن يحتوي "format": "rakan.scene" و "version": 1.');
  }
  for (const key of ["id", "name_ar", "studio", "environment", "lights", "camera"]) {
    if (!str(r[key])) return fail(`scene.json: الحقل ${key} مفقود.`);
  }
  if (!num(r.duration) || r.duration < 2 || r.duration > 180) {
    return fail("scene.json: duration يجب أن يكون بين 2 و180 ثانية.");
  }
  if (r.time_of_day !== null && r.time_of_day !== undefined && !oneOf(r.time_of_day, TIMES)) {
    return fail("scene.json: time_of_day غير معروف.");
  }
  if (r.weather !== null && r.weather !== undefined && !oneOf(r.weather, WEATHERS)) {
    return fail("scene.json: weather غير معروف.");
  }
  if (!isObj(r.music) || !str(r.music.track)) return fail("scene.json: music.track مفقود.");
  if (!Array.isArray(r.actors) || r.actors.length === 0 || r.actors.length > 24) {
    return fail("scene.json: actors يجب أن يحتوي 1 إلى 24 ممثلًا.");
  }
  const actors = [];
  const actorIds = new Set<string>();
  for (let i = 0; i < r.actors.length; i++) {
    const a = r.actors[i];
    const at = `scene.json › الممثل #${i + 1}`;
    if (!isObj(a) || !str(a.id) || !str(a.asset)) return fail(`${at}: id أو asset مفقود.`);
    if (actorIds.has(a.id)) return fail(`${at}: المعرّف "${a.id}" مكرر.`);
    if (!oneOf(a.kind, ["character", "vehicle", "prop"] as const)) return fail(`${at}: kind غير معروف.`);
    const start = vec(a.start_position, `${at}.start_position`);
    if (!start.ok) return start;
    if (!num(a.start_facing)) return fail(`${at}: start_facing مفقود.`);
    actorIds.add(a.id);
    actors.push({
      id: String(a.id),
      asset: String(a.asset),
      kind: a.kind,
      label: typeof a.label === "string" ? a.label : undefined,
      start_position: start.value,
      start_facing: Number(a.start_facing),
      initial_animation: a.initial_animation === null || a.initial_animation === undefined ? null : String(a.initial_animation),
      emotion: typeof a.emotion === "string" ? a.emotion : undefined,
    });
  }
  if (!Array.isArray(r.timeline) || r.timeline.length > 300) {
    return fail("scene.json: timeline يجب أن تكون مصفوفة (حتى 300 حدث).");
  }
  const timeline = [];
  for (let i = 0; i < r.timeline.length; i++) {
    const ev = r.timeline[i];
    const at = `scene.json › الحدث #${i + 1}`;
    if (!isObj(ev) || !num(ev.t)) return fail(`${at}: t مفقود.`);
    if (Number(ev.t) < 0 || Number(ev.t) > Number(r.duration)) {
      return fail(`${at}: التوقيت خارج مدة المشهد.`);
    }
    const type = String(ev.type ?? "");
    if (type === "animation") {
      if (!actorIds.has(String(ev.actor))) return fail(`${at}: الممثل غير موجود.`);
      if (!str(ev.animation) || !num(ev.dur)) return fail(`${at}: animation أو dur مفقود.`);
    } else if (type === "move") {
      if (!actorIds.has(String(ev.actor))) return fail(`${at}: الممثل غير موجود.`);
      const to = vec(ev.to, `${at}.to`);
      if (!to.ok) return to;
      if (!oneOf(ev.speed, ["walk", "run", "sneak", "crawl"] as const)) return fail(`${at}: speed غير معروف.`);
      if (!num(ev.dur) || Number(ev.dur) <= 0) return fail(`${at}: dur غير صالح.`);
    } else if (type === "vehicle_move") {
      if (!actorIds.has(String(ev.actor))) return fail(`${at}: الممثل غير موجود.`);
      const to = vec(ev.to, `${at}.to`);
      if (!to.ok) return to;
      if (!num(ev.dur) || Number(ev.dur) <= 0) return fail(`${at}: dur غير صالح.`);
    } else if (type === "fire") {
      if (!actorIds.has(String(ev.actor))) return fail(`${at}: الممثل غير موجود.`);
      const target = vec({ x: (ev.target as Obj)?.x, z: (ev.target as Obj)?.z }, `${at}.target`);
      if (!target.ok) return target;
      if (!str(ev.weapon)) return fail(`${at}: weapon مفقود.`);
    } else if (type === "camera_cut") {
      if (!str(ev.shot)) return fail(`${at}: shot مفقود.`);
      if (!num(ev.dur) || Number(ev.dur) <= 0) return fail(`${at}: dur غير صالح.`);
    } else if (type === "sound") {
      if (!str(ev.sound)) return fail(`${at}: sound مفقود.`);
    } else if (type === "voice") {
      if (!actorIds.has(String(ev.actor))) return fail(`${at}: الممثل غير موجود.`);
      if (!str(ev.voice)) return fail(`${at}: voice مفقود.`);
    } else if (type === "music") {
      if (!str(ev.track)) return fail(`${at}: track مفقود.`);
    } else if (type === "vfx") {
      if (!str(ev.effect)) return fail(`${at}: effect مفقود.`);
      const pos = vec(ev.position, `${at}.position`);
      if (!pos.ok) return pos;
    } else if (type === "caption") {
      if (!str(ev.text)) return fail(`${at}: text مفقود.`);
      if (!num(ev.dur)) return fail(`${at}: dur مفقود.`);
    } else {
      return fail(`${at}: نوع الحدث "${type}" غير معروف.`);
    }
    timeline.push(ev as SceneDoc["timeline"][number]);
  }
  return {
    ok: true,
    value: {
      format: "rakan.scene",
      version: 1,
      id: String(r.id),
      name_ar: String(r.name_ar),
      studio: String(r.studio),
      blurb: typeof r.blurb === "string" ? r.blurb : "",
      environment: String(r.environment),
      lights: String(r.lights),
      camera: String(r.camera),
      time_of_day: r.time_of_day === null || r.time_of_day === undefined ? null : r.time_of_day,
      weather: r.weather === null || r.weather === undefined ? null : r.weather,
      duration: Number(r.duration),
      music: {
        track: String((r.music as Obj).track),
        volume: num((r.music as Obj).volume) ? Number((r.music as Obj).volume) : 0.5,
        fade_in: num((r.music as Obj).fade_in) ? Number((r.music as Obj).fade_in) : 1.2,
        fade_out: num((r.music as Obj).fade_out) ? Number((r.music as Obj).fade_out) : 1.8,
      },
      actors,
      timeline,
    },
  };
}

export function validateScenarioDoc(raw: string): ValidationResult<ScenarioDoc> {
  const p = parse(raw, "scenario.json");
  if (!p.ok) return p;
  const r = p.value as Obj;
  if (r.format !== "rakan.scenario" || r.version !== 1) {
    return fail('scenario.json: يجب أن يحتوي "format": "rakan.scenario" و "version": 1.');
  }
  for (const key of ["id", "name_ar", "studio"]) {
    if (!str(r[key])) return fail(`scenario.json: الحقل ${key} مفقود.`);
  }
  if (!Array.isArray(r.stages) || r.stages.length === 0) return fail("scenario.json: stages فارغة.");
  const stages = [];
  const ids = new Set<string>();
  for (let i = 0; i < r.stages.length; i++) {
    const s = r.stages[i];
    const at = `scenario.json › المرحلة #${i + 1}`;
    if (!isObj(s) || !str(s.id) || !str(s.name_ar) || !str(s.scene)) {
      return fail(`${at}: id أو name_ar أو scene مفقود.`);
    }
    if (ids.has(s.id)) return fail(`${at}: المعرّف "${s.id}" مكرر.`);
    if (!num(s.duration) || Number(s.duration) <= 0) return fail(`${at}: duration غير صالح.`);
    const trans = (v: unknown, key: string) => {
      if (!isObj(v)) return null;
      if (!oneOf(v.type, ["cut", "fade", "dissolve"] as const)) return null;
      if (!num(v.duration) || Number(v.duration) < 0) return null;
      return { type: v.type, duration: Number(v.duration) } as const;
    };
    const tin = trans(s.transition_in, "transition_in");
    const tout = trans(s.transition_out, "transition_out");
    if (!tin || !tout) return fail(`${at}: الانتقال يجب أن يكون cut/fade/dissolve بمدة رقمية.`);
    ids.add(s.id);
    stages.push({
      id: String(s.id),
      name_ar: String(s.name_ar),
      scene: String(s.scene),
      duration: Number(s.duration),
      transition_in: tin,
      transition_out: tout,
    });
  }
  return {
    ok: true,
    value: {
      format: "rakan.scenario",
      version: 1,
      id: String(r.id),
      name_ar: String(r.name_ar),
      studio: String(r.studio),
      stages,
    },
  };
}

export function validateAudioDoc(raw: string): ValidationResult<AudioDoc> {
  const p = parse(raw, "audio.json");
  if (!p.ok) return p;
  const r = p.value as Obj;
  if (r.format !== "rakan.audio" || r.version !== 1) {
    return fail('audio.json: يجب أن يحتوي "format": "rakan.audio" و "version": 1.');
  }
  if (!num(r.master)) return fail("audio.json: master غير صالح.");
  const lists = ["music", "sfx", "ambience", "voice"] as const;
  const out = { master: Number(r.master) } as AudioDoc;
  for (const key of lists) {
    if (!Array.isArray(r[key])) return fail(`audio.json: ${key} يجب أن تكون مصفوفة.`);
    const clips = [];
    const ids = new Set<string>();
    for (let i = 0; i < (r[key] as unknown[]).length; i++) {
      const c = (r[key] as unknown[])[i];
      const at = `audio.json › ${key} #${i + 1}`;
      if (!isObj(c) || !str(c.id) || !str(c.name_ar)) return fail(`${at}: id أو name_ar مفقود.`);
      if (ids.has(c.id)) return fail(`${at}: المعرّف "${c.id}" مكرر.`);
      if (c.path !== null && !str(c.path)) return fail(`${at}: path يجب أن يكون مسارًا أو null.`);
      if (!num(c.volume)) return fail(`${at}: volume مفقود.`);
      ids.add(c.id);
      clips.push({
        id: String(c.id),
        name_ar: String(c.name_ar),
        path: c.path === null ? null : String(c.path),
        volume: Number(c.volume),
        loop: c.loop !== false,
        duration: num(c.duration) ? Number(c.duration) : null,
        role: typeof c.role === "string" ? c.role : undefined,
        character: typeof c.character === "string" ? c.character : undefined,
        status: c.status === "ready" ? ("ready" as const) : ("missing" as const),
      });
    }
    out[key] = clips;
  }
  return { ok: true, value: out };
}
