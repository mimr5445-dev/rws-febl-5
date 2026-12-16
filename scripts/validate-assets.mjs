/**
 * يفحص كل ملفات public/assets بمخططات src/motion/assets/validate.ts
 * ويحوّل كل مشهد إلى سيناريو المحرك. يفشل عند أي ملف غير صالح.
 *
 *   node scripts/validate-assets.mjs
 */
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { mkdir } from "node:fs/promises";
import { build } from "esbuild";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outdir = path.join(root, "node_modules", ".cache", "rakan-assets");
const outfile = path.join(outdir, "validate-all.mjs");

await mkdir(outdir, { recursive: true });
await build({
  entryPoints: [path.join(root, "scripts", "assets", "validate-all.ts")],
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
