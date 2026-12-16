import assert from "node:assert/strict";
import { buildSync } from "esbuild";
import { createRequire, Module } from "node:module";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const require = createRequire(import.meta.url);
process.env.NODE_PATH = resolve("node_modules"); Module._initPaths();
const temp = mkdtempSync(join(tmpdir(), "rws-character-system-"));
try {
  const bundle = join(temp, "system.cjs");
  buildSync({ entryPoints: [resolve("src/motion/asset-system/index.ts")], bundle: true, platform: "node", format: "cjs", outfile: bundle, external: ["three"] });
  const system = require(bundle);
  const THREE = require("three");
  const { CHARACTER_REGISTRY, ANIMATION_REGISTRY, checkSkeletonCompatibility, inspectRig, animationRequirement, requireSkinnedRig, AssetError, AssetLoader, CharacterLoader, AnimationLoader, AnimationManager, CharacterManager, ExpressionManager } = system;

  assert.equal(Object.keys(CHARACTER_REGISTRY).length, 29);
  assert.equal(Object.values(CHARACTER_REGISTRY).filter((c) => c.status === "missing").length, 28);
  assert.equal(CHARACTER_REGISTRY.rashid.status, "invalid");
  assert.equal(CHARACTER_REGISTRY.rashid.skeleton, null);
  assert.equal(CHARACTER_REGISTRY.rashid.license, null);
  assert.equal(Object.keys(ANIMATION_REGISTRY).length, 32);
  assert.ok(Object.values(ANIMATION_REGISTRY).every((a) => a.status === "missing" && a.clipName === null));
  const legacyRashidBytes = readFileSync(resolve("public/models/characters/rashid.glb"));
  assert.equal(legacyRashidBytes.subarray(0, 4).toString("ascii"), "glTF");
  assert.equal(legacyRashidBytes.readUInt32LE(4), 2);
  assert.equal(legacyRashidBytes.readUInt32LE(8), legacyRashidBytes.byteLength);
  const jsonLength = legacyRashidBytes.readUInt32LE(12);
  const legacyRashid = JSON.parse(legacyRashidBytes.subarray(20, 20 + jsonLength).toString("utf8").trim());
  assert.equal(legacyRashid.skins?.length ?? 0, 0);
  assert.equal(legacyRashid.animations?.length ?? 0, 0);

  const manifest = { schema_version: 1, assets: [] };
  const baseLoader = new AssetLoader({ fetcher: async () => Response.json(manifest) });
  const chars = new CharacterLoader(baseLoader);
  const animations = new AnimationLoader(baseLoader);
  await assert.rejects(() => chars.inspect("rashid"), (e) => e instanceof AssetError && e.code === "ASSET_NOT_FOUND" && e.message.includes("راشد") && e.message.includes("characters/rashid.glb"));
  await assert.rejects(() => chars.inspect("unknown_character"), (e) => e.code === "ASSET_NOT_FOUND");
  await assert.rejects(() => animations.load("walk"), (e) => e.code === "ASSET_NOT_FOUND" && e.message.includes("مشي") && e.message.includes("animations/walk.glb"));
  assert.equal((await chars.status("rashid")).status, "invalid");
  assert.equal((await chars.status("fares")).status, "missing");
  assert.equal((await animations.status("walk")).status, "missing");
  let invalidCharacterRelease = 0;
  const unriggedCharacterLoader = new CharacterLoader({
    load: async (id) => ({ kind: "model", id, asset: { id, type: "character", path: "characters/rashid.glb", name_ar: "راشد", source: "test fixture", license: "test-only" }, scene: new THREE.Group(), animations: [] }),
    release: () => invalidCharacterRelease++,
  });
  await assert.rejects(() => unriggedCharacterLoader.inspect("rashid"), (e) => e.code === "ASSET_FORMAT_INVALID" && e.message.includes("skinned"));
  assert.equal(invalidCharacterRelease, 1, "invalid character model is released rather than cached as usable");
  const unlicensedCharacterLoader = new CharacterLoader({
    load: async (id) => ({ kind: "model", id, asset: { id, type: "character", path: "characters/rashid.glb", name_ar: "راشد" }, scene: new THREE.Group(), animations: [] }),
    release() {},
  });
  await assert.rejects(() => unlicensedCharacterLoader.inspect("rashid"), (e) => e.code === "ASSET_SCHEMA_INVALID" && e.message.includes("license"));

  const charRig = { boneNames: ["root", "pelvis", "left_arm"], parentByBone: { root: null, pelvis: "root", left_arm: "pelvis" }, signature: "char-a" };
  const compatible = checkSkeletonCompatibility(charRig, { targetBoneNames: ["pelvis", "left_arm"], parentByBone: { pelvis: "root", left_arm: "pelvis" } });
  assert.equal(compatible.compatible, true);
  assert.equal(compatible.retargetingSupported, false);
  const missingBone = checkSkeletonCompatibility(charRig, { targetBoneNames: ["SpineX"] });
  assert.equal(missingBone.compatible, false); assert.deepEqual(missingBone.missingBones, ["SpineX"]);
  const wrongParent = checkSkeletonCompatibility(charRig, { targetBoneNames: ["root", "pelvis"], parentByBone: { root: null, pelvis: "root" } });
  assert.equal(wrongParent.compatible, true);
  const mismatch = checkSkeletonCompatibility(charRig, { targetBoneNames: ["root", "pelvis"], parentByBone: { root: null, pelvis: "missing_parent" } });
  assert.equal(mismatch.compatible, false);
  assert.throws(() => requireSkinnedRig(null, 0, { id: "rashid", type: "character", path: "characters/rashid.glb", name_ar: "راشد" }), (e) => e.code === "ASSET_FORMAT_INVALID");
  const unrigged = inspectRig(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()));
  assert.equal(unrigged.profile, null); assert.equal(unrigged.skinnedMeshCount, 0);

  // Real user-created GLTF technical inspection; manifest-backed as a generic asset, not mapped to a roster identity.
  globalThis.ProgressEvent ??= class extends Event { constructor(type, init = {}) { super(type); Object.assign(this, init); } };
  const manifestAsset = JSON.parse(readFileSync(resolve("public/assets/manifest.json"), "utf8")).assets.find((asset) => asset.id === "char_prisma_human_model");
  assert.ok(manifestAsset, "confirmed user-created character asset is registered in the manifest");
  assert.equal(manifestAsset.source.includes("المستخدم"), true);
  assert.equal(manifestAsset.license.includes("أذن المستخدم"), true);
  const userSampleText = readFileSync(resolve("public/assets/characters/prisma_human/model.gltf"), "utf8");
  const userSample = await new GLTFLoader().parseAsync(userSampleText, "/assets/characters/");
  const userSampleRig = inspectRig(userSample.scene);
  assert.equal(userSampleRig.skinnedMeshCount, 1);
  assert.equal(userSampleRig.profile?.boneNames.length, 31);
  assert.equal(userSample.animations.length, 1);
  assert.equal(userSample.animations[0].name, "Animation");
  assert.equal(Math.round(userSample.animations[0].duration * 10) / 10, 19.9);
  const actualRequirement = animationRequirement(userSample.animations[0], userSampleRig.profile);
  const actualCompatibility = checkSkeletonCompatibility(userSampleRig.profile, actualRequirement, userSampleRig.pivotNames);
  assert.equal(actualCompatibility.compatible, true);
  const actualInstance = { id: "unclassified-user-sample", characterId: "rashid", root: userSample.scene, inspection: { definition: { name_ar: "نموذج المستخدم غير المصنف" }, skeleton: userSampleRig.profile, pivotNames: userSampleRig.pivotNames, expressionNames: userSampleRig.expressionNames, source: { scene: userSample.scene } }, release() {} };
  const actualClipLoader = { load: async () => ({ definition: { id: "idle", name_ar: "Animation (file clip)", assetId: "unregistered", expectedPath: "", clipName: "Animation", status: "verified", statusReason: "technical test only", source: null, license: null }, asset: { id: "unregistered", type: "animation", path: "", name_ar: "Animation" }, scene: userSample.scene, clip: userSample.animations[0], rig: userSampleRig.profile, requirement: actualRequirement }) };
  const actualPlayer = new AnimationManager(actualInstance, actualClipLoader);
  const actualPlay = await actualPlayer.play("idle", { fadeSeconds: 0, startSeconds: 0, endSeconds: 1 });
  assert.equal(actualPlay.compatibility.compatible, true);
  actualPlayer.update(0.15); actualPlayer.pause(); actualPlayer.resume(); actualPlayer.dispose();

  const bone = new THREE.Bone(); bone.name = "root";
  const root = new THREE.Group(); root.add(bone);
  const profile = { boneNames: ["root"], parentByBone: { root: null }, signature: "root" };
  const makeLoaded = (id, endAngle) => {
    const clip = new THREE.AnimationClip(id, 1, [new THREE.QuaternionKeyframeTrack("root.quaternion", [0, 1], [0, 0, 0, 1, 0, Math.sin(endAngle / 2), 0, Math.cos(endAngle / 2)])]);
    return { definition: { id, name_ar: id, assetId: id, expectedPath: `animations/${id}.glb`, clipName: id, status: "verified", statusReason: "test fixture only", source: null, license: null }, asset: { id, type: "animation", path: `animations/${id}.glb`, name_ar: id }, scene: new THREE.Group(), clip, rig: profile, requirement: { targetBoneNames: ["root"], parentByBone: { root: null } } };
  };
  const loadedAnimations = { idle: makeLoaded("idle", 0.2), walk: makeLoaded("walk", 1), run: makeLoaded("run", 1.4) };
  const fakeAnimationLoader = { load: async (id) => { if (!loadedAnimations[id]) throw new AssetError({ code: "ASSET_NOT_FOUND", reason: "test clip absent", asset: { id, type: "animation" } }); return loadedAnimations[id]; } };
  const inspection = { definition: CHARACTER_REGISTRY.rashid, skeleton: profile, pivotNames: [], expressionNames: [], source: { scene: root }, asset: { id: "rashid", type: "character", path: "characters/rashid.glb", name_ar: "راشد" } };
  const instance = { id: "test:1", characterId: "rashid", root, inspection, release() {} };
  const player = new AnimationManager(instance, fakeAnimationLoader);
  const started = await player.play("walk", { fadeSeconds: 0, startSeconds: 0, endSeconds: 0.5, speed: 1 });
  assert.equal(started.compatibility.compatible, true);
  player.update(0.2); player.pause(); player.resume(); player.setSpeed(1.2); player.setWeight(0.6); player.seek(0.25);
  await player.play("run", { fadeSeconds: 0.05, loop: true, repetitions: 2 });
  assert.equal(player.currentAnimationId, "run");
  player.update(0.1); player.stop(); player.dispose();
  const wrongRigLoader = { load: async () => ({ ...loadedAnimations.walk, requirement: { targetBoneNames: ["unknown_bone"] } }) };
  const incompatiblePlayer = new AnimationManager(instance, wrongRigLoader);
  await assert.rejects(() => incompatiblePlayer.play("walk"), (e) => e.code === "ASSET_FORMAT_INVALID" && e.message.includes("راشد"));
  incompatiblePlayer.dispose();
  assert.deepEqual(new ExpressionManager().setEmotion(instance, "happy"), { supported: false, reason: "الشخصية راشد لا تعرّف Blend Shape موثقًا للشعور happy." });

  let releases = 0;
  const testInspection = { ...inspection, definition: { ...inspection.definition, status: "verified" } };
  const fakeCharacterLoader = { inspect: async () => testInspection, release: () => releases++ };
  const manager = new CharacterManager(fakeCharacterLoader);
  const a = await manager.spawn("rashid"), b = await manager.spawn("rashid");
  assert.equal(manager.activeInstanceCount("rashid"), 2); assert.notEqual(a.root, b.root);
  assert.throws(() => manager.unload("rashid"), (e) => e.code === "ASSET_LOAD_FAILED");
  a.release(); b.release(); manager.unload("rashid"); assert.equal(releases, 1);

  console.log("PASS character-animation: 29 roster entries (28 missing, 1 invalid), no-fallback missing errors, rig names/hierarchy/pivots, no-skin rejection, playback controls/range/crossfade/loop, incompatible rig rejection, unsupported expressions, multi-instance refs/releases. Parsed registered user-created GLTF: 1 skinned mesh, 31 bones, 1 x 19.87s clip; technically played in test only, not mapped to a roster identity. Extra generated clips are test-only fixtures.");
} finally {
  rmSync(temp, { recursive: true, force: true });
}
