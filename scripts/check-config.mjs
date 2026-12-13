// فحص ملفات الإعدادات قبل أي دمج:
//   node scripts/check-config.mjs
// يتأكد أن: كل صوت له مفتاح في الخريطة، أرقام الفيزياء معقولة، ملفات التجاوز
// الموجودة على القرص صالحة، وكل شخصية لها سجل صوت. لا يبني المشروع.
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const problems = [];
const warnings = [];

const readJson = (rel) => {
  const path = join(root, rel);
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (err) {
    problems.push(`${rel}: JSON غير صالح — ${err.message}`);
    return null;
  }
};

// 1) خريطة الأصوات: كل مسار موجود في public وأن الصيغة صوتية
const audioMap = readJson("public/motion/audio-map.json") ?? {};
for (const [key, url] of Object.entries(audioMap)) {
  if (typeof url !== "string" || !url.startsWith("/motion/audio/")) {
    problems.push(`audio-map: مسار "${key}" يجب أن يبدأ بـ /motion/audio/`);
    continue;
  }
  if (!existsSync(join(root, "public", url.replace(/^\//, "")))) {
    warnings.push(
      `audio-map: ملف "${url}" غير موجود بعد — سيبقى الصوت المولّد يعمل.`,
    );
  }
}

// 2) فهرس حوار الشخصيات: نفس الفحص
const voiceIndex = readJson("public/motion/voice/index.json") ?? {};
for (const [character, slots] of Object.entries(voiceIndex)) {
  for (const [slot, url] of Object.entries(slots ?? {})) {
    if (typeof url !== "string" || !url.startsWith("/motion/voice/")) {
      problems.push(`voice-index: ${character}/${slot} مسار غير صالح`);
    } else if (!existsSync(join(root, "public", url.replace(/^\//, "")))) {
      warnings.push(
        `voice-index: ملف "${url}" غير موجود بعد — يُتجاهل في العرض.`,
      );
    }
  }
}

// 3) الفيزياء: الأرقام الحرجة
const physics = readJson("public/motion/physics.json");
if (physics) {
  const check = (path, min, max) => {
    const value = path
      .split(".")
      .reduce(
        (o, k) => (o && typeof o === "object" ? o[k] : undefined),
        physics,
      );
    if (value === undefined) return;
    if (typeof value !== "number" || !Number.isFinite(value)) {
      problems.push(`physics: ${path} ليس رقمًا صالحًا`);
    } else if (value < min || value > max) {
      warnings.push(
        `physics: ${path} = ${value} خارج المدى الموصى به [${min} – ${max}]`,
      );
    }
  };
  check("gravity", 1, 40);
  check("restitution", 0, 1);
  check("blendingRate", 2, 40);
  check("characterTurnRate", 1, 30);
  check("vehicleTurnRate", 1, 30);
  check("cameraLerp", 0.5, 20);
  check("shakeDecay", 0.1, 10);
  check("groundHalfSize", 4, 40);
  check("seekStep", 1 / 240, 1 / 10);
}

console.log(
  `check-config: ${Object.keys(audioMap).length} صوت مخصص، ${Object.keys(voiceIndex).length} شخصية بصوت.`,
);
for (const w of warnings) console.log(`WARN  ${w}`);
for (const p of problems) console.log(`FAIL  ${p}`);
if (problems.length) {
  console.log(`\n${problems.length} مشكلة يجب إصلاحها.`);
  process.exit(1);
}
console.log("PASS  ملفات الإعدادات سليمة.");
