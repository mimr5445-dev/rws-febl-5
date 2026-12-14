import assert from "node:assert/strict";
import { buildSync } from "esbuild";
import { createRequire, Module } from "node:module";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const require = createRequire(import.meta.url);
process.env.NODE_PATH = resolve("node_modules"); Module._initPaths();
const temp = mkdtempSync(join(tmpdir(), "rws-scene-assets-"));
try {
  const bundle = join(temp, "scene-assets.cjs");
  buildSync({ entryPoints: [resolve("src/motion/asset-system/index.ts")], bundle: true, platform: "node", format: "cjs", outfile: bundle, external: ["three", "three/addons/loaders/GLTFLoader.js"] });
  const THREE = require("three");
  const { AssetError, SceneModelPool, VehicleLoader, VehicleManager, EnvironmentLoader, EnvironmentManager, PropLoader, PropManager, CollisionManager, MaterialManager, createSceneAssetManagers } = require(bundle);
  const makeModel = (id, type, overrides = {}) => {
    const scene = new THREE.Group(); scene.name = id;
    const texture = new THREE.Texture(); texture.name = "albedo"; texture.image = { data: new Uint8Array([1, 2, 3]) };
    const material = new THREE.MeshStandardMaterial({ map: texture }); material.name = "Paint";
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 4), material); mesh.name = `${id}_mesh`; scene.add(mesh);
    const wheel = new THREE.Group(); wheel.name = `${id}_wheel`; wheel.position.set(0.8, 0.3, 1); scene.add(wheel);
    const door = new THREE.Group(); door.name = `${id}_door`; door.position.set(0.5, 0.5, 0); scene.add(door);
    const interactive = new THREE.Group(); interactive.name = `${id}_interactive`; scene.add(interactive);
    const { parts: extraParts, ...otherOverrides } = overrides;
    const asset = { id, type, path: `${type}s/${id}.glb`, name_ar: id, source: "test fixture", license: "test only", parts: { wheels: [`${id}_wheel`], doors: [`${id}_door`], ...(extraParts ?? {}) }, controls: { forward_axis: [0, 0, 1], turn_axis: [0, 1, 0], wheel_axis: [1, 0, 0], door_axis: [0, 1, 0], wheel_radius: 0.3, door_open_radians: 1.2 }, ...otherOverrides };
    return { kind: "model", id, asset, scene, animations: [] };
  };
  const records = new Map([
    ["tank", makeModel("tank", "vehicle")],
    ["aleppo_street", makeModel("aleppo_street", "environment", { composition: { ground_asset_id: "ground_prop", building_asset_ids: ["watchtower"], prop_asset_ids: ["street_lamp"], placements: [{ asset_id: "watchtower", position: [0, 0, -6], rotation: [0, 0.4, 0], scale: 1.5 }], vehicle_spawn_points: [{ name: "entry", position: [2, 0, 3], yaw_degrees: 90 }], bounds: { min: [-10, -2, -10], max: [10, 15, 10] }, collision_asset_ids: ["tank"] } })],
    ["ground_prop", makeModel("ground_prop", "prop")],
    ["watchtower", makeModel("watchtower", "prop")],
    ["street_lamp", makeModel("street_lamp", "prop", { parts: { interactive: ["street_lamp_interactive"] } })],
    ["bad_model", makeModel("bad_model", "prop", { required_textures: ["normalMap"] })],
  ]);
  let loadCounts = new Map(), releaseCounts = new Map();
  const assets = {
    async find(id) { const loaded = records.get(id); if (!loaded) throw new AssetError({ code: "ASSET_NOT_FOUND", reason: "missing test fixture", asset: { id } }); return loaded.asset; },
    async load(id) { loadCounts.set(id, (loadCounts.get(id) ?? 0) + 1); const loaded = records.get(id); if (!loaded) throw new AssetError({ code: "ASSET_NOT_FOUND", reason: "missing test fixture", asset: { id } }); return loaded; },
    release(id) { releaseCounts.set(id, (releaseCounts.get(id) ?? 0) + 1); },
  };
  const integrated = createSceneAssetManagers(assets);
  assert.ok(integrated.characterLoader && integrated.characterManager && integrated.animationLoader, "stage 3 character/animation managers are exposed against the shared AssetLoader");
  const pool = new SceneModelPool(assets);
  const vehicleManager = new VehicleManager(new VehicleLoader(pool));
  const environmentManager = new EnvironmentManager(new EnvironmentLoader(pool));
  const propManager = new PropManager(new PropLoader(pool));
  const materials = new MaterialManager(pool);

  const vehicleA = await vehicleManager.spawn("tank");
  const vehicleB = await vehicleManager.spawn("tank");
  assert.equal(loadCounts.get("tank"), 1, "two vehicle instances share one central loaded model");
  assert.notEqual(vehicleA.root, vehicleB.root, "instances have independent scene graphs");
  const wheel = vehicleA.root.getObjectByName("tank_wheel");
  const door = vehicleA.root.getObjectByName("tank_door");
  vehicleA.update(0.25, { linearSpeed: 4, turnRate: 0.4, steering: 0.25, doorsOpen: true }, 1.25);
  assert.ok(vehicleA.root.position.z > 0.9);
  assert.ok(wheel.rotation.x > 0, "only manifest-listed wheel rotates");
  assert.ok(door.rotation.y > 1, "only manifest-listed door opens");
  assert.equal(vehicleB.root.position.length(), 0, "other instance remains independent");
  vehicleA.release(); assert.equal(releaseCounts.get("tank") ?? 0, 0, "source remains until all clones release");
  vehicleB.release(); assert.equal(releaseCounts.get("tank"), 1, "source released after final instance");
  await assert.rejects(() => vehicleManager.spawn("unknown_vehicle"), (e) => e.code === "ASSET_NOT_FOUND");

  const environment = await environmentManager.load("aleppo_street");
  assert.deepEqual(environment.composition.building_asset_ids, ["watchtower"]);
  assert.deepEqual(environment.vehicleSpawn("entry").toArray(), [2, 0, 3]);
  assert.equal(environment.bounds.max.y, 15);
  const placedTower = environment.root.children.find((child) => child.name === "watchtower");
  assert.ok(placedTower, "environment composition loads and places referenced model");
  assert.equal(placedTower.position.z, -6); assert.equal(placedTower.scale.x, 1.5);
  const lampA = await propManager.spawn("street_lamp", { position: [1, 0, 2] });
  const lampB = await propManager.spawn("street_lamp", { position: [-1, 0, 2], scale: 2 });
  assert.notEqual(lampA.root, lampB.root);
  assert.equal(lampA.root.position.x, 1); assert.equal(lampB.root.scale.x, 2);
  lampA.setInteractivePartVisible("street_lamp_interactive", false);
  assert.equal(lampA.root.getObjectByName("street_lamp_interactive").visible, false);
  lampA.setIntact(false); assert.equal(lampA.root.visible, false); lampA.setIntact(true);
  assert.throws(() => lampA.setInteractivePartVisible("invented_door", true), (e) => e.code === "ASSET_SCHEMA_INVALID");
  assert.equal(loadCounts.get("street_lamp"), 1);
  const multi = await propManager.spawnMany([{ id: "watchtower", placement: { position: [0, 0, -4] } }, { id: "street_lamp" }]);
  assert.equal(multi.length, 2, "multiple props are instantiated together");
  const sceneVehicle = await vehicleManager.spawn("tank");
  const composedScene = new THREE.Group(); composedScene.add(environment.root, lampA.root, lampB.root, ...multi.map((prop) => prop.root), sceneVehicle.root);
  assert.equal(composedScene.children.length, 6, "scene contains independently loaded environment, vehicle and multiple props");
  assert.ok(new THREE.Box3().setFromObject(composedScene).isEmpty() === false);
  assert.ok((await materials.inspect("tank", "vehicle")).textures.some((item) => item.slot === "map" && item.imagePresent));
  const collisions = new CollisionManager();
  collisions.register("a", vehicleA.root, { min: [-1, -1, -1], max: [1, 1, 1] });
  collisions.register("b", lampA.root, { min: [-0.5, -0.5, -0.5], max: [0.5, 0.5, 0.5] });
  assert.equal(collisions.intersects("a", "b"), true);
  collisions.unregister("b");
  assert.throws(() => collisions.intersects("a", "b"), (e) => e.code === "ASSET_NOT_FOUND");
  environment.release(); lampA.release(); lampB.release(); multi.forEach((prop) => prop.release()); sceneVehicle.release();

  await assert.rejects(() => propManager.spawn("glass_wall"), (e) => e.code === "ASSET_NOT_FOUND");
  await assert.rejects(() => materials.inspect("bad_model", "prop"), (e) => e.code === "ASSET_FORMAT_INVALID" && e.reason.includes("required texture"));

  const brokenPool = new SceneModelPool({ ...assets, async load(id) { if (id === "broken") return { kind: "model", id, asset: { id, type: "prop", path: "props/broken.glb", name_ar: id, source: "fixture", license: "fixture" }, scene: new THREE.Group(), animations: [] }; return assets.load(id); } });
  await assert.rejects(() => brokenPool.acquire("broken", "prop"), (e) => e.code === "ASSET_FORMAT_INVALID" && e.reason.includes("no meshes"));
  records.get("aleppo_street").asset.composition.ground_asset_id = "missing_ground";
  await assert.rejects(() => environmentManager.load("aleppo_street"), (e) => e.code === "ASSET_NOT_FOUND" && e.assetId === "missing_ground");

  console.log("PASS scene-assets: roster ids, manifest type checks, actual-node parts, motion/steering/wheel/door timeline controls, shared model cache, independent clones, ref-counted release, environment composition/spawn/bounds, repeated prop placement, material/texture audit, missing/broken model, collision AABBs.");
} finally { rmSync(temp, { recursive: true, force: true }); }
