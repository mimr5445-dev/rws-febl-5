/**
 * كتالوج المكتبة — يجمع ملفات الإعداد في مكان واحد.
 *
 * لا تكتب أسماء المكتبة هنا. كل اسم وشخصية وآلية وبيئة وحركة وصوت
 * يعيش في ملفه الخاص داخل `src/motion/config/`:
 *
 * | القسم        | الملف                        |
 * |--------------|------------------------------|
 * | المشاعر      | `config/emotions.ts`         |
 * | الشخصيات     | `config/characters.ts`       |
 * | الآليات      | `config/vehicles.ts`         |
 * | الأجسام      | `config/props.ts`            |
 * | البيئات      | `config/environments.ts`     |
 * | الحركات      | `config/animations.ts`       |
 * | الكاميرات    | `config/cameras.ts`          |
 * | الصوت        | `config/audio.ts`            |
 * | المؤثرات     | `config/vfx.ts`              |
 * | الفيزياء     | `config/physics.ts`          |
 *
 * هذا الملف يعيد التصدير للواجهة والمحرك والفحص، ويبني دليل المخرج.
 */
import { ANIMATIONS, ANIM_CATEGORIES } from "./config/animations";
import { MUSIC_TRACKS } from "./config/audio";
import { CAMERA_MODES } from "./config/cameras";
import { CHARACTERS, CHARACTER_GROUPS } from "./config/characters";
import { EMOTIONS } from "./config/emotions";
import { ENVIRONMENTS, TIMES_OF_DAY, WEATHERS } from "./config/environments";
import { PROPS } from "./config/props";
import { VEHICLES } from "./config/vehicles";
import { AUDIO_FILES } from "./config/sounds";
import type { AudioFilesConfig } from "./config/audio";
import { VFX_EFFECTS } from "./config/vfx";

export const MOTION_VERSION = "5.1.0";

export { ANIMATIONS, ANIM_CATEGORIES } from "./config/animations";
export { MUSIC_TRACKS } from "./config/audio";
export { AUDIO_FILES } from "./config/sounds";
export { AUDIO_SFX_SLOTS, CHARACTER_VOICES, masterVolume, musicFileFor, sfxFileFor } from "./config/sounds";
export { CAMERA_MODES } from "./config/cameras";
export { CHARACTERS, CHARACTER_GROUPS } from "./config/characters";
export { EMOTIONS } from "./config/emotions";
export { ENVIRONMENTS, TIMES_OF_DAY, WEATHERS } from "./config/environments";
export { PHYSICS, RENDER } from "./config/physics";
export { MODEL_CLIPS } from "./config/model-clips";
export { PROPS } from "./config/props";
export { VEHICLES, VEHICLE_CLASSES } from "./config/vehicles";
export { VFX_EFFECTS } from "./config/vfx";

export type {
  AnimCategory,
  AnimClipId,
  AudioFilesConfig,
  CameraModeId,
  CharacterAssetId,
  CharacterGroup,
  CharacterSpec,
  EmotionId,
  EnvironmentId,
  EnvironmentModelLook,
  ModelLook,
  MotionPhysics,
  MusicTrackId,
  PropAssetId,
  PropModelLook,
  RenderSettings,
  SfxMap,
  TimeOfDayId,
  VehicleAssetId,
  VehicleClass,
  VehicleModelLook,
  VfxEffectId,
  WeatherId,
  WeaponId,
} from "./config/catalog-types";

export const LIBRARY_COUNTS = {
  characters: Object.keys(CHARACTERS).length,
  vehicles: Object.keys(VEHICLES).length,
  environments: Object.keys(ENVIRONMENTS).length,
  props: Object.keys(PROPS).length,
  animations: Object.keys(ANIMATIONS).length,
  emotions: Object.keys(EMOTIONS).length,
  cameras: Object.keys(CAMERA_MODES).length,
  music: Object.keys(MUSIC_TRACKS).length,
  effects: Object.keys(VFX_EFFECTS).length,
};

export function buildMotionDirectorGuide(sampleJson: string): string {
  const list = <T,>(rows: T[], line: (r: T) => string) => rows.map(line).join("\n");
  return `# دليل المخرج الموازي — Rakan Studios v${MOTION_VERSION}

## تعليمات للنموذج المخرج
أنت لا تبرمج محركًا ولا ترسم شيئًا. كل الشخصيات والآليات والحركات والكاميرات والأصوات مثبّتة مسبقًا في التطبيق.
مهمتك الوحيدة: تحويل القصة إلى ملف JSON بصيغة \`rakan.motion\` (version 4) بتوقيت متسلسل. يُلصق في تبويب «السيناريو» فيتحرك المشهد كاملًا.

## قواعد لا تُكسر
1. أعد JSON صالحًا فقط. لا تخترع معرّفًا غير موجود في هذا الدليل.
2. الأرض: \`x\` و\`z\` بين -14 و14. \`facing\` بالدرجات (0 = نحو الكاميرا، 90 = يمين الشاشة).
3. لا تضع كل الأحداث عند \`t: 0\`. رتّبها: دخول ← وصول ← فعل ← ردّ فعل ← صمت.
4. الشخصية لا تنفّذ حركتين في اللحظة نفسها. اترك للحركة مدتها \`dur\` قبل التالية.
5. الأصوات (خطوات، طلقات، انفجارات، زجاج) تُزامَن تلقائيًا. أنت تختار الموسيقى ولحظات الصمت فقط.
6. \`timeOfDay\` و\`weather\` اختياريان على مستوى المشهد. البيئات الداخلية تتجاهل الطقس.

## البيئات (\`environment\`)
${list(Object.values(ENVIRONMENTS), (e) => `- \`${e.id}\` — ${e.name} (${e.mood}${e.indoor ? "، داخلية" : ""}): ${e.desc}`)}

وقت اليوم \`timeOfDay\`: ${Object.entries(TIMES_OF_DAY).map(([k, v]) => `\`${k}\` ${v}`).join(" · ")}
الطقس \`weather\`: ${Object.entries(WEATHERS).map(([k, v]) => `\`${k}\` ${v}`).join(" · ")}

## الشخصيات (\`asset\` داخل \`cast\`)
${list(Object.values(CHARACTERS), (c) => `- \`${c.id}\` — ${c.name}، ${c.role} [${CHARACTER_GROUPS[c.group]}]: ${c.sidecar}`)}

## الآليات والطائرات
${list(Object.values(VEHICLES), (v) => `- \`${v.id}\` — ${v.name}، ${v.role}${v.flying ? " (تطير: استخدم y و toY)" : ""}${v.armed ? ` (سلاح: ${v.defaultWeapon})` : " (غير مسلحة)"}: ${v.sidecar}`)}

## الأجسام
${list(Object.values(PROPS), (p) => `- \`${p.id}\` — ${p.name}${p.destructible ? " (يتحطم بالانفجار)" : ""}: ${p.sidecar}`)}

## الحركات (\`anim\`)
${list(Object.values(ANIMATIONS), (a) => `- \`${a.id}\` — ${a.name} [${ANIM_CATEGORIES[a.category]}]: ${a.desc}`)}

## المشاعر (\`emotion\`)
${list(Object.values(EMOTIONS), (e) => `- \`${e.id}\` — ${e.name}: ${e.desc}`)}

## الكاميرات (\`mode\`)
${list(Object.values(CAMERA_MODES), (c) => `- \`${c.id}\` — ${c.name}: ${c.desc}`)}

## الموسيقى والأجواء (\`track\`)
${list(Object.values(MUSIC_TRACKS), (m) => `- \`${m.id}\` — ${m.name}: ${m.sidecar}`)}

## المؤثرات (\`effect\`)
${list(Object.values(VFX_EFFECTS), (f) => `- \`${f.id}\` — ${f.name}: ${f.desc}`)}

## أنواع الأحداث في \`events\`
- مشي/ركض/تسلل/زحف: \`{ "t": 0.5, "type": "move", "actor": "rashid_1", "toX": 0, "toZ": 1, "speed": "walk|run|sneak|crawl", "dur": 3, "emotion": "angry" }\`
- حركة في المكان: \`{ "t": 3.6, "type": "action", "actor": "rashid_1", "anim": "punch", "dur": 1, "emotion": "angry", "lookAt": "tariq_1" }\`
- تحريك آلية: \`{ "t": 4, "type": "vehicle_move", "actor": "tank_1", "toX": 3.5, "toZ": -1, "toY": 6, "dur": 3.5 }\` (\`toY\` للطائرات)
- إطلاق: \`{ "t": 7.5, "type": "fire", "actor": "tank_1", "weapon": "cannon|missile|rocket_salvo|autocannon|rifle", "targetX": -3, "targetZ": -1.5, "dur": 1.3 }\`
- مؤثر: \`{ "t": 9, "type": "vfx", "effect": "explosion", "x": -2.5, "z": 0.5 }\`
- كاميرا: \`{ "t": 0, "type": "camera", "mode": "establishing", "target": "rashid_1", "dur": 4 }\`
- موسيقى أو صمت: \`{ "t": 11, "type": "music", "track": "silence", "volume": 0.5, "fade": 1.2 }\`
- نص على الشاشة: \`{ "t": 1, "type": "caption", "text": "…", "dur": 3 }\`

## مثال كامل يعمل
\`\`\`json
${sampleJson}
\`\`\`
`;
}

/** ملخّص الأصوات الحقيقية المستخدمة حاليًا (فارغ = كل شيء مولَّد داخل المتصفح). */
export function describeAudioFiles(files: AudioFilesConfig = AUDIO_FILES): string {
  const rows: string[] = [];
  if (files.master !== undefined) rows.push(`مستوى الصوت العام: ${files.master}`);
  for (const [key, file] of Object.entries(files.music ?? {})) rows.push(`موسيقى ${key} ← ${file}`);
  for (const [key, file] of Object.entries(files.sfx ?? {})) rows.push(`تأثير ${key} ← ${file}`);
  return rows.length ? rows.join("\n") : "كل الأصوات مولَّدة داخل المتصفح (لا ملفات خارجية بعد).";
}


