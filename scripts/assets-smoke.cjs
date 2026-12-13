// فحص الأصول الحقيقية: كل ملف GLB/صوت تجده في public/models وpublic/audio يُحمَّل ويُفكّ.
// يشغّل حِزمة المحرك في Page مع fetch، فتعمل نفس شفرة المتصفح دون واجهة.
//   node scripts/assets-smoke.cjs            (يحتاج STARTED server أو ملفات محلية فقط)
// يفشل عند أي ملف تالف — وهذا هو الغرض: لا نُسلّم أصلًا لا يُفتح.
const { chromium } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");
const base = process.env.TEST_URL || "http://127.0.0.1:3000";

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

(async () => {
  const models = walk("public/models").filter((f) => /\.(glb|gltf|fbx)$/i.test(f));
  const sounds = walk("public/audio").filter((f) => /\.(mp3|m4a|ogg|wav|webm)$/i.test(f));
  console.log(`found ${models.length} models, ${sounds.length} sounds`);

  const browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${base}/motion`, { waitUntil: "domcontentloaded" });

  for (const file of models) {
    const url = "/" + file.replace(/^public\//, "");
    const result = await page.evaluate(async (src) => {
      const { loadModel } = await import("/assets-preview/model-loader.js");
      const model = await loadModel(src);
      return model ? model.animations.length : -1;
    }, url);
    if (result < 0) throw new Error(`model failed to load: ${url}`);
    console.log(`PASS model ${url} (${result} clips)`);
  }

  for (const file of sounds) {
    const url = "/" + file.replace(/^public\//, "");
    const ok = await page.evaluate(async (src) => {
      const ctx = new AudioContext();
      const data = await (await fetch(src)).arrayBuffer();
      try {
        await ctx.decodeAudioData(data);
        return true;
      } catch {
        return false;
      } finally {
        await ctx.close();
      }
    }, url);
    if (!ok) throw new Error(`sound failed to decode: ${url}`);
    console.log(`PASS sound ${url}`);
  }

  if (errors.length) throw new Error(`page errors: ${errors.join(" | ")}`);
  console.log(`PASS assets: ${models.length} models and ${sounds.length} sounds load with no page error`);
  await browser.close();
})().catch((err) => {
  console.error("FAIL", err.message);
  process.exit(1);
});
