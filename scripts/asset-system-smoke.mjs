import assert from "node:assert/strict";
import { buildSync } from "esbuild";
import { createHash } from "node:crypto";
import { createRequire, Module } from "node:module";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const require = createRequire(import.meta.url);
process.env.NODE_PATH = resolve("node_modules");
Module._initPaths();
const temp = mkdtempSync(join(tmpdir(), "rws-asset-system-"));
try {
  const bundle = join(temp, "asset-system.cjs");
  buildSync({ entryPoints: [resolve("src/motion/asset-system/index.ts")], bundle: true, platform: "node", format: "cjs", outfile: bundle, external: ["three", "three/addons/loaders/GLTFLoader.js"] });
  const { validateManifest, verifyManifestFiles, AssetError, AssetCache, AssetLoader } = require(bundle);
  const record = { id: "test_scene", type: "scene", path: "scenes/test.json", name_ar: "مشهد اختبار" };
  const valid = { schema_version: 1, assets: [record] };
  assert.equal(validateManifest(valid).assets.length, 1);
  const expectCode = (fn, code) => assert.throws(fn, (error) => error instanceof AssetError && error.code === code, `expected ${code}`);
  expectCode(() => validateManifest({ schema_version: 1, assets: [record, record] }), "ASSET_DUPLICATE_ID");
  expectCode(() => validateManifest({ schema_version: 1, assets: [{ ...record, path: "../escape.json" }] }), "ASSET_UNSAFE_PATH");
  expectCode(() => validateManifest({ schema_version: 7, assets: [] }), "ASSET_SCHEMA_INVALID");
  expectCode(() => validateManifest({ schema_version: 1, assets: [{ ...record, path: "scenes/test.glb" }] }), "ASSET_FORMAT_INVALID");
  expectCode(() => validateManifest({ schema_version: 1, assets: [{ ...record, controls: { wheel_axis: [0, 0, 0] } }] }), "ASSET_SCHEMA_INVALID");
  expectCode(() => validateManifest({ schema_version: 1, assets: [{ ...record, parts: { wheels: [""] } }] }), "ASSET_SCHEMA_INVALID");
  expectCode(() => validateManifest({ schema_version: 1, assets: [{ ...record, composition: { placements: [{ asset_id: "../escape", position: [0, 0, 0] }] } }] }), "ASSET_SCHEMA_INVALID");
  expectCode(() => validateManifest({ schema_version: 1, assets: [{ id: "unknown_codec", type: "sfx", path: "audio/sfx/unknown_codec.xyz", name_ar: "ترميز غير مدعوم" }] }), "ASSET_FORMAT_INVALID");

  const payload = new TextEncoder().encode('{"title":"verified"}');
  const hash = createHash("sha256").update(payload).digest("hex");
  await verifyManifestFiles({ schema_version: 1, assets: [{ ...record, bytes: payload.byteLength, sha256: hash }] }, {
    fetcher: async () => new Response(payload, { status: 200 }),
  });
  await assert.rejects(() => verifyManifestFiles(valid, { fetcher: async () => new Response("missing", { status: 404 }) }), (e) => e.code === "ASSET_FILE_MISSING");
  await assert.rejects(() => verifyManifestFiles({ schema_version: 1, assets: [{ ...record, bytes: 999 }] }, { fetcher: async () => new Response(payload) }), (e) => e.code === "ASSET_FORMAT_INVALID");
  await assert.rejects(() => verifyManifestFiles({ schema_version: 1, assets: [{ ...record, sha256: "0".repeat(64) }] }, { fetcher: async () => new Response(payload) }), (e) => e.code === "ASSET_HASH_MISMATCH");

  const cache = new AssetCache(); let loads = 0;
  const loaderFn = async () => { loads++; await new Promise((resolve) => setTimeout(resolve, 5)); return { ok: true }; };
  const [one, two] = await Promise.all([cache.getOrLoad("same", loaderFn), cache.getOrLoad("same", loaderFn)]);
  assert.equal(one, two); assert.equal(loads, 1);
  await assert.rejects(cache.getOrLoad("retry", async () => { throw new Error("expected failure"); }));
  assert.equal(cache.has("retry"), false, "failed loads must be evicted for retry");

  let sceneFetches = 0;
  const loader = new AssetLoader({ fetcher: async (url) => {
    if (url === "/assets/manifest.json") return Response.json(valid);
    if (url === "/assets/scenes/test.json") { sceneFetches++; return Response.json({ title: "verified" }); }
    return new Response("missing", { status: 404 });
  } });
  const [sceneA, sceneB] = await Promise.all([loader.load("test_scene"), loader.load("test_scene")]);
  assert.equal(sceneA, sceneB); assert.equal(sceneFetches, 1, "same asset must not fetch twice while cached");
  loader.release("test_scene");
  assert.equal(loader.cachedAssetCount, 0);
  await loader.load("test_scene"); assert.equal(sceneFetches, 2, "released asset should reload");
  await assert.rejects(() => loader.load("missing_id"), (e) => e.code === "ASSET_NOT_FOUND");
  console.log("PASS asset-system: schema, duplicate IDs, unsafe paths, extensions, file absence, size/hash checks, shared cache, failure retry, release/reload, missing ID");
} finally {
  rmSync(temp, { recursive: true, force: true });
}
