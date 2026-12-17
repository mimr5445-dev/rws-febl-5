// فحص نواة المحرك في Node: يبني الفحوص بـ esbuild ثم ينفّذها ويتلو نتائجها.
// لا يحتاج متصفحًا ولا خادمًا ولا WebGL، لذلك يعمل في أي بيئة وفي CI.
//
// التشغيل: node scripts/engine-core-smoke.mjs
import { build } from "esbuild";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const work = mkdtempSync(join(tmpdir(), "rakan-engine-core-"));
const outfile = join(work, "engine-core-checks.mjs");

try {
  await build({
    entryPoints: [resolve(root, "scripts/checks/engine-core.ts")],
    outfile,
    bundle: true,
    format: "esm",
    platform: "node",
    target: ["node20"],
    logLevel: "warning",
  });

  const mod = await import(pathToFileURL(outfile).href);
  const results = mod.runEngineCoreChecks();
  let failed = 0;
  for (const result of results) {
    const mark = result.ok ? "PASS" : "FAIL";
    if (!result.ok) failed++;
    console.log(`${mark}  ${result.name} — ${result.detail}`);
  }
  console.log(`\n${results.length - failed}/${results.length} فحصًا نجح.`);
  if (failed > 0) process.exitCode = 1;
} finally {
  rmSync(work, { recursive: true, force: true });
}
