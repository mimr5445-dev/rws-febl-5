// فحص إعداد الأصول بلا متصفح ولا قاعدة بيانات:
//   1) كل ملف GLB/صوت مذكور في config/ موجود فعلًا في public/
//   2) كل ملف موجود في public/models وpublic/audio مذكور أو مسجّل في تبويب الأصول
//   3) أسماء الحركات في config/model-clips.ts تغطي كل حركة في config/animations.ts
//
// التشغيل: node scripts/check-assets-config.mjs   (يفشل عند أي مرجع مكسور)
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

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

// 4) أقسام تبويب الأصول يجب أن تغطي كل المكتبة
const slots = read("src/motion/user-assets.ts");
for (const group of ["CHARACTERS", "VEHICLES", "PROPS", "ENVIRONMENTS", "MUSIC_TRACKS", "AUDIO_SFX_SLOTS"]) {
  if (!slots.includes(group)) failures.push(`تبويب الأصول لا يغطي ${group}`);
}

// 5) فهرس الأصول public/assets/manifest.json: الأحجام والبصمات والملفات غير المذكورة
const manifestFile = join(root, "public/assets/manifest.json");
let manifestCount = 0;
if (!existsSync(manifestFile)) {
  notes.push("لا يوجد public/assets/manifest.json — شغّل node scripts/build-assets.mjs");
} else {
  let manifest = null;
  try {
    manifest = JSON.parse(readFileSync(manifestFile, "utf8"));
  } catch {
    failures.push("public/assets/manifest.json: صيغة JSON غير صحيحة.");
  }
  if (manifest) {
    if (manifest.format !== "rakan.assets" || manifest.version !== 1) {
      failures.push('public/assets/manifest.json: يجب "format": "rakan.assets" و "version": 1.');
    }
    const ids = new Set();
    const rels = new Set();
    for (const entry of Array.isArray(manifest.assets) ? manifest.assets : []) {
      if (!entry || typeof entry.id !== "string" || !entry.id) {
        failures.push("public/assets/manifest.json: صف بلا معرّف id.");
        continue;
      }
      if (ids.has(entry.id)) failures.push(`manifest.json: المعرّف "${entry.id}" مكرر.`);
      ids.add(entry.id);
      if (typeof entry.path !== "string" || entry.path.startsWith("/") || entry.path.includes("..")) {
        failures.push(`manifest.json: مسار غير صالح للمعرّف "${entry.id}".`);
        continue;
      }
      if (rels.has(entry.path)) failures.push(`manifest.json: المسار "${entry.path}" مكرر.`);
      rels.add(entry.path);
      const full = join(root, "public", "assets", entry.path);
      const exists = existsSync(full);
      if (entry.status === "ready") {
        if (!exists) {
          failures.push(`manifest.json: "${entry.id}" مسجّل ready والملف مفقود: public/assets/${entry.path}`);
        } else {
          const bytes = statSync(full).size;
          if (bytes !== entry.bytes) {
            failures.push(
              `manifest.json: حجم "${entry.id}" لا يطابق الملف (${entry.bytes} في الفهرس، ${bytes} فعليًا) — أعد node scripts/build-assets.mjs`,
            );
          }
        }
      } else if (entry.status === "missing") {
        if (exists) failures.push(`manifest.json: "${entry.id}" مسجّل missing والملف موجود — أعد node scripts/build-assets.mjs`);
      } else {
        failures.push(`manifest.json: حالة "${entry.id}" يجب أن تكون ready أو missing.`);
      }
      manifestCount++;
    }
    const declared = new Set([...rels].map((p) => "/assets/" + p.replaceAll("\\", "/")));
    for (const url of publicFiles) {
      if (!url.startsWith("/assets/")) continue;
      if (url === "/assets/manifest.json" || url.endsWith("/README.md") || url.endsWith("/.gitkeep")) continue;
      if (!declared.has(url)) {
        failures.push(`ملف في public${url} غير مذكور في manifest.json — شغّل node scripts/build-assets.mjs`);
      }
    }
  }
}

console.log(
  `config: ${referenced.size} ملف مذكور · public: ${present.length} ملف · حركات: ${animIds.length} (${clipIds.size} لها أسماء GLB) · فهرس الأصول: ${manifestCount}`,
);
for (const note of notes) console.log(`ملاحظة: ${note}`);
if (failures.length) {
  for (const f of failures) console.error(`خطأ: ${f}`);
  process.exit(1);
}
console.log("PASS assets config: كل المراجع موجودة، وكل حركة لها أسماء GLB، وتبويب الأصول يغطي المكتبة");
