/**
 * فحص كل ملفات بيانات الأصول: الفهرس، بطاقات الشخصيات، الأماكن، السماء،
 * الكاميرات، الإضاءة، الصوت، المشاهد، السيناريوهات — ثم تحويل كل مشهد
 * إلى `rakan.motion` للتأكد أن المحرك سيفهمه.
 *
 *   node scripts/validate-assets.mjs
 *
 * لا يحتاج متصفحًا ولا Three.js: المخططات نفسها التي تعمل في الواجهة.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";

import { validateManifest } from "../../src/motion/assets/validate";
import {
  validateAnimationsDoc,
  validateAudioDoc,
  validateCameraShot,
  validateCharacterDoc,
  validateLightRig,
  validatePlaceDoc,
  validateScenarioDoc,
  validateSceneDoc,
  validateSkyDoc,
} from "../../src/motion/assets/validate";
import { sceneToScenario } from "../../src/motion/assets/scene";
import { validateMotionScenario } from "../../src/motion/schema";
import type { AssetEntry, SceneDoc, ScenarioDoc, ValidationResult } from "../../src/motion/assets/types";

const ROOT = process.cwd();
const ASSETS = path.join(ROOT, "public", "assets");

const read = (rel: string) => readFile(path.join(ASSETS, rel), "utf8");

async function main() {
  const failures: string[] = [];
  const counts: Record<string, number> = {};
  const scenes = new Map<string, SceneDoc>();

  const manifestRaw = await read("manifest.json");
  const manifest = validateManifest(manifestRaw);
  if (!manifest.ok) {
    console.error(`✖ ${manifest.error}`);
    process.exit(1);
  }
  const entries = manifest.value.assets.filter((a) => a.status === "ready");

  const jsonValidators = new Map<string, (raw: string) => ValidationResult<unknown>>([
    ["character_doc", validateCharacterDoc],
    ["animation_index", validateAnimationsDoc],
    ["place", validatePlaceDoc],
    ["sky", validateSkyDoc],
    ["camera", validateCameraShot],
    ["lights", validateLightRig],
    ["audio_index", validateAudioDoc],
    ["scene", validateSceneDoc],
    ["scenario", validateScenarioDoc],
  ]);

  for (const entry of entries) {
    const validate = jsonValidators.get(entry.type);
    if (!validate) continue;
    counts[entry.type] = (counts[entry.type] ?? 0) + 1;
    const checked = validate(await read(entry.path));
    if (!checked.ok) {
      failures.push(checked.error ?? `${entry.id}: خطأ غير معروف`);
      continue;
    }
    if (entry.type === "scene") scenes.set(entry.id, checked.value as SceneDoc);
  }

  // كل مشهد يجب أن يُحوَّل إلى سيناريو محرك صالح بلا استثناء.
  for (const scene of scenes.values()) {
    try {
      const scenario = sceneToScenario(scene);
      // بوابة المحرك نفسها: لا يكفي أن يُبنى الكائن، يجب أن يقبله validateMotionScenario.
      const accepted = validateMotionScenario(JSON.stringify(scenario));
      if (!accepted.ok) failures.push(`المشهد ${scene.id}: المحرك يرفضه — ${accepted.error}`);
      if (scenario.cast.length !== scene.actors.length) {
        failures.push(`المشهد ${scene.id}: عدد الممثلين تغيّر عند التحويل.`);
      }
      if (scenario.events.length !== scene.timeline.length) {
        failures.push(`المشهد ${scene.id}: عدد الأحداث تغيّر عند التحويل.`);
      }
    } catch (err) {
      failures.push(`المشهد ${scene.id}: فشل التحويل — ${err instanceof Error ? err.message : "خطأ"}`);
    }
  }

  // كل سيناريو يجب أن تشير مراحله إلى مشاهد موجودة.
  for (const entry of entries.filter((e) => e.type === "scenario")) {
    const checked = validateScenarioDoc(await read(entry.path));
    if (!checked.ok) continue; // سُجّل أعلاه
    const doc = checked.value as ScenarioDoc;
    for (const stage of doc.stages) {
      if (!scenes.has(stage.scene)) {
        failures.push(`السيناريو ${doc.id}: المرحلة ${stage.id} تشير إلى مشهد مفقود ${stage.scene}.`);
      }
    }
  }

  const summary = Object.entries(counts)
    .map(([type, n]) => `${type}: ${n}`)
    .join(" · ");
  console.log(`فُحص ${Object.values(counts).reduce((a, b) => a + b, 0)} ملفًا — ${summary}`);
  console.log(`المشاهد المحوَّلة إلى راكان.موشن: ${scenes.size}`);
  if (failures.length) {
    for (const failure of failures) console.error(`✖ ${failure}`);
    process.exit(1);
  }
  console.log("PASS: كل ملفات الأصول صالحة، وكل مشهد يُحوَّل إلى سيناريو محرك بلا فقدان.");
}

void main();

// يُبقي المدقق مستوردًا حتى لا يُحذف من الحزمة.
export type { AssetEntry };
