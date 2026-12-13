// يبني محرك الحركة كملف واحد يُقدَّم من /assets-preview/motion-engine.js
// كي تفتح صفحة «تركيب الأرضية» المحرك من ذاكرة المتصفح دون شبكة،
// ويستفيد منها «معرض ثلاثي الأبعاد» في أندرويد (قائمة ← أرضية) ليعيد الملف للمحرك.
//
// التشغيل: node scripts/build-engine-bundle.mjs   (يُشغَّل تلقائيًا قبل next build)
import { build } from "esbuild";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const outdir = resolve(root, "public/assets-preview");
const shared = {
  bundle: true,
  format: "esm",
  platform: "browser",
  target: ["es2020"],
  minify: true,
  legalComments: "none",
  logLevel: "warning",
};

await build({ ...shared, entryPoints: [resolve(root, "src/motion/engine.ts")], outfile: resolve(outdir, "motion-engine.js") });
// محمّل الموديلات وحده لصفحة «تركيب الأرضية» (بلا محرك كامل).
await build({ ...shared, entryPoints: [resolve(root, "src/motion/assets3d.ts")], outfile: resolve(outdir, "model-loader.js") });
console.log("bundles → public/assets-preview/{motion-engine,model-loader}.js");
