// فحص إعداد الأصول بلا متصفح ولا قاعدة بيانات:
//   1) كل ملف GLB/صوت مذكور في config/ موجود فعلًا في public/
//   2) كل ملف موجود في public/models وpublic/audio مذكور أو مسجّل في تبويب الأصول
//   3) أسماء الحركات في config/model-clips.ts تغطي كل حركة في config/animations.ts
//
// التشغيل: node scripts/check-assets-config.mjs   (يفشل عند أي مرجع مكسور)
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, relative, resolve, sep } from "node:path";

const root = process.cwd();
const failures = [];
const notes = [];

const walk = (dir) => {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
};

const read = (file) => readFileSync(join(root, file), "utf8");
const publicFiles = new Set(walk(join(root, "public")).map((f) => "/" + relative(join(root, "public"), f).replaceAll("\\", "/")));

// 1+2) كل مسار يبدأ بـ /models أو /audio داخل config/sounds.ts أو config/*.ts
const configDir = join(root, "src/motion/config");
const configFiles = readdirSync(configDir).filter((f) => f.endsWith(".ts"));
const referenced = new Set();
for (const file of configFiles) {
  const text = read(join("src/motion/config", file));
  const lines = text.split("\n");
  for (const line of lines) {
    // التعليقات أمثلة توضيحية لا مراجع فعلية: لا تُفحص.
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) continue;
    for (const match of line.matchAll(/["'](\/(?:models|audio)\/[^"']+)["']/g)) {
      const url = match[1];
      if (url.endsWith("/")) continue; // مجلد حوار مسجّل
      referenced.add(url);
      if (!publicFiles.has(url)) failures.push(`مرجع مكسور في ${file}: ${url} غير موجود في public/`);
    }
  }
}

const assetDirs = ["public/models", "public/audio"];
const present = assetDirs.flatMap((d) => walk(join(root, d)))
  .map((f) => "/" + relative(join(root, "public"), f).replaceAll("\\", "/"))
  .filter((url) => !url.endsWith("README.md") && !url.endsWith(".gitkeep"));
for (const url of present) {
  if (!referenced.has(url)) notes.push(`ملف موجود وغير مذكور في config: ${url} (يمكن استبداله من تبويب الأصول أو إضافته إلى config)`);
}

// 3) تغطية أسماء الحركات
const animIds = [...read("src/motion/config/animations.ts").matchAll(/^ {2}([a-z_]+): anim\(/gm)].map((m) => m[1]);
const clipIds = new Set([...read("src/motion/config/model-clips.ts").matchAll(/^ {2}([a-z_]+): \[/gm)].map((m) => m[1]));
for (const id of animIds) if (!clipIds.has(id)) failures.push(`لا أسماء GLB للحركة "${id}" في config/model-clips.ts`);

// 4) تحقق من الفهرس المركزي وملفات الأصول المسجلة (لا تُسجّل الأصول القديمة تلقائيًا).
const manifestFile = join(root, "public/assets/manifest.json");
const requiredAssetDirs = [
  "characters", "animations", "environments", "props", "vehicles", "audio/music", "audio/sfx", "audio/voice",
  "audio/ambience", "cameras", "lights", "scenes", "scenarios", "vfx",
];
for (const dir of requiredAssetDirs) if (!existsSync(join(root, "public/assets", dir))) failures.push(`مجلد الأصول المطلوب مفقود: public/assets/${dir}`);
if (!existsSync(manifestFile)) {
  failures.push("public/assets/manifest.json مفقود");
} else {
  try {
    const manifest = JSON.parse(readFileSync(manifestFile, "utf8"));
    const allowedTypes = new Set(["character", "vehicle", "environment", "prop", "animation", "music", "sfx", "voice", "ambience", "camera", "light", "scene", "scenario", "vfx"]);
    const extensions = {
      character: ["glb", "gltf"], vehicle: ["glb", "gltf"], environment: ["glb", "gltf"], prop: ["glb", "gltf"], animation: ["glb", "gltf"], vfx: ["glb", "gltf", "json"],
      music: ["mp3", "wav", "ogg", "m4a", "aac", "flac"], sfx: ["mp3", "wav", "ogg", "m4a", "aac", "flac"], voice: ["mp3", "wav", "ogg", "m4a", "aac", "flac"], ambience: ["mp3", "wav", "ogg", "m4a", "aac", "flac"],
      camera: ["json"], light: ["json"], scene: ["json"], scenario: ["json"],
    };
    if (manifest.schema_version !== 1 || !Array.isArray(manifest.assets)) failures.push("manifest يجب أن يحتوي schema_version=1 و assets[]");
    const ids = new Set(); const assetPaths = new Set();
    for (const a of Array.isArray(manifest.assets) ? manifest.assets : []) {
      const label = `asset ${a?.id ?? "(بدون id)"}`;
      if (!a || typeof a !== "object") { failures.push(`${label}: السجل ليس كائنًا`); continue; }
      if (typeof a.id !== "string" || !/^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/.test(a.id)) failures.push(`${label}: id ليس snake_case صالحًا`);
      if (ids.has(a.id)) failures.push(`${label}: معرّف مكرر`); ids.add(a.id);
      if (!allowedTypes.has(a.type)) failures.push(`${label}: نوع أصل غير مدعوم (${a.type})`);
      if (typeof a.name_ar !== "string" || !a.name_ar.trim()) failures.push(`${label}: name_ar مطلوب`);
      if (typeof a.path !== "string" || !a.path || a.path.startsWith("/") || a.path.includes("\\") || a.path.includes(":") || a.path.split("/").some((part) => !part || part === "." || part === "..")) { failures.push(`${label}: مسار غير آمن`); continue; }
      let decoded = a.path; try { decoded = decodeURIComponent(a.path); } catch { failures.push(`${label}: ترميز مسار غير صالح`); continue; }
      if (decoded.split("/").some((part) => !part || part === "." || part === "..") || decoded.startsWith("/")) { failures.push(`${label}: مسار مشفر غير آمن`); continue; }
      if (assetPaths.has(decoded)) failures.push(`${label}: مسار مكرر (${a.path})`); assetPaths.add(decoded);
      if (allowedTypes.has(a.type) && !extensions[a.type].includes(a.path.split(".").pop()?.toLowerCase())) failures.push(`${label}: امتداد غير متوافق مع النوع ${a.type}`);
      const file = resolve(root, "public/assets", ...decoded.split("/"));
      const assetRoot = resolve(root, "public/assets") + sep;
      if (!file.startsWith(assetRoot)) { failures.push(`${label}: المسار يخرج من مجلد الأصول`); continue; }
      if (!existsSync(file) || !statSync(file).isFile()) { failures.push(`${label}: الملف غير موجود: public/assets/${a.path}`); continue; }
      const actualBytes = statSync(file).size;
      if (actualBytes === 0) failures.push(`${label}: لا يمكن تسجيل أصل فارغ`);
      if (a.bytes !== undefined && (!Number.isSafeInteger(a.bytes) || a.bytes <= 0 || a.bytes !== actualBytes)) failures.push(`${label}: الحجم غير مطابق (manifest=${a.bytes}, actual=${actualBytes})`);
      if (a.sha256 !== undefined) {
        if (typeof a.sha256 !== "string" || !/^[a-f0-9]{64}$/i.test(a.sha256)) failures.push(`${label}: sha256 غير صالح`);
        else { const actual = createHash("sha256").update(readFileSync(file)).digest("hex"); if (actual !== a.sha256.toLowerCase()) failures.push(`${label}: SHA-256 غير مطابق`); }
      }
    }
    notes.push(`manifest: ${Array.isArray(manifest.assets) ? manifest.assets.length : 0} أصل مسجل`);
    const sceneRosters = {
      vehicles: ["tank", "apc", "launcher", "artillery", "helicopter", "fighter_jet", "drone", "jeep", "truck", "ambulance", "sedan", "motorcycle"],
      environments: ["aleppo_street", "desert_front", "city_plaza", "harbor_docks", "studio_stage", "war_map", "mountain_pass", "green_village", "palace_hall", "airbase", "forest_dawn", "tech_lab"],
      props: ["glass_wall", "fuel_barrel", "wooden_crate", "sandbags", "barrier", "street_lamp", "palm_tree", "tent", "campfire", "flag", "podium", "screen", "market_stall", "watchtower"],
    };
    for (const [section, ids] of Object.entries(sceneRosters)) {
      const type = section === "vehicles" ? "vehicle" : section === "environments" ? "environment" : "prop";
      const registered = new Set((manifest.assets ?? []).filter((asset) => asset.type === type).map((asset) => asset.id));
      const missing = ids.filter((id) => !registered.has(id));
      notes.push(`scene assets ${section}: ${ids.length - missing.length}/${ids.length} مسجل؛ مفقود: ${missing.length ? missing.join(", ") : "لا شيء"}`);
    }
    const audioCatalog = {
      music: ["epic_tension", "war_drums", "heroic_brass", "heartbeat", "mystery_drone", "emotional_piano", "sad_strings", "oud_melody", "tech_pulse", "desert_wind", "city_rain", "market_ambience", "night_crickets"],
      sfx: ["footstep", "footstep_run", "punch", "kick", "gunshot", "gunshot_heavy", "cannon", "missile", "explosion", "glass", "recoil", "flare"],
    };
    for (const [type, ids] of Object.entries(audioCatalog)) {
      const registered = new Set((manifest.assets ?? []).filter((asset) => asset.type === type).map((asset) => asset.id));
      const missing = ids.filter((id) => !registered.has(id));
      notes.push(`audio ${type}: ${ids.length - missing.length}/${ids.length} ملفًا مسجلًا؛ مفقود: ${missing.length ? missing.join(", ") : "لا شيء"}`);
    }
    notes.push(`audio voice: ${(manifest.assets ?? []).filter((asset) => asset.type === "voice").length} مسجل؛ ambience: ${(manifest.assets ?? []).filter((asset) => asset.type === "ambience").length} مسجل؛ silence مسار تحكم لا يحتاج ملفًا.`);
  } catch (error) { failures.push(`manifest غير صالح: ${error instanceof Error ? error.message : String(error)}`); }
}

// 5) أقسام تبويب الأصول يجب أن تغطي كل المكتبة
const slots = read("src/motion/user-assets.ts");
for (const group of ["CHARACTERS", "VEHICLES", "PROPS", "ENVIRONMENTS", "MUSIC_TRACKS", "AUDIO_SFX_SLOTS"]) {
  if (!slots.includes(group)) failures.push(`تبويب الأصول لا يغطي ${group}`);
}

console.log(`config: ${referenced.size} ملف مذكور · public: ${present.length} ملف · حركات: ${animIds.length} (${clipIds.size} لها أسماء GLB)`);
for (const note of notes) console.log(`ملاحظة: ${note}`);
if (failures.length) {
  for (const f of failures) console.error(`خطأ: ${f}`);
  process.exit(1);
}
console.log("PASS assets config: كل المراجع موجودة، وكل حركة لها أسماء GLB، وتبويب الأصول يغطي المكتبة");
