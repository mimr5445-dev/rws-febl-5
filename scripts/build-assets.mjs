/**
 * يبني مجلد الأصول `public/assets/` وفهرسه.
 *
 *   node scripts/build-assets.mjs
 *
 * المصدر `scripts/assets/generate.ts` يقرأ ملفات `src/motion/config/*.ts`
 * المنشورة نفسها، فلا تتكرر الأسماء يدويًا. الناتج:
 *   public/assets/manifest.json
 *   public/assets/characters/<id>/{model.glb,character.json}
 *   public/assets/animations/animations.json
 *   public/assets/environments/<id>/{place.json,sky.json}
 *   public/assets/{props,vehicles}/<id>.glb          (بطاقات فقط حتى تُضاف الملفات)
 *   public/assets/audio/audio.json
 *   public/assets/cameras/<mode>.json
 *   public/assets/lights/<time>.json
 *   public/assets/scenes/<id>.json
 *   public/assets/scenarios/<studio>.json
 *
 * لا يمسّ أي ملف حقيقي أضفته: عند إعادة التوليد تُحدَّث الأحجام والبصمات
 * ويبقى كل ملف في مكانه.
 */
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { mkdir } from "node:fs/promises";
import { build } from "esbuild";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const entry = path.join(root, "scripts", "assets", "generate.ts");
const outdir = path.join(root, "node_modules", ".cache", "rakan-assets");
const outfile = path.join(outdir, "generate.mjs");

await mkdir(outdir, { recursive: true });
await build({
  entryPoints: [entry],
  outfile,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  logLevel: "warning",
  absWorkingDir: root,
});

process.chdir(root);
await import(pathToFileURL(outfile).href);
