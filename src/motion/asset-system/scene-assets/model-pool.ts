import * as THREE from "three";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
import { AssetError } from "../asset-errors";
import type { AssetLoader } from "../asset-loader";
import type { AssetRecord, LoadedAsset, LoadedModelAsset } from "../asset-types";
import type { InspectedSceneModel, MaterialAudit, ModelParts, SceneAssetKind, SceneBounds, SceneModelInstance } from "./types";

const TEXTURE_SLOTS = ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "emissiveMap", "alphaMap", "bumpMap", "displacementMap", "envMap", "lightMap"] as const;
type PoolEntry = { promise: Promise<InspectedSceneModel>; references: number };

function fail(asset: AssetRecord, reason: string): never {
  throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason, asset });
}

function inspectModel(asset: AssetRecord, loaded: LoadedModelAsset): InspectedSceneModel {
  const nodeNames: string[] = [];
  const nameSet = new Set<string>();
  const materialNames: string[] = [];
  const textures: MaterialAudit["textures"] = [];
  const issues: string[] = [];
  let meshCount = 0, vertexCount = 0, triangleCount = 0;
  loaded.scene.traverse((node) => {
    if (node.name) { nodeNames.push(node.name); nameSet.add(node.name); }
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshCount++;
    const position = mesh.geometry?.getAttribute("position");
    if (!position || position.count < 3) issues.push(`mesh "${node.name || "(unnamed)"}" has no valid position geometry`);
    else {
      vertexCount += position.count;
      triangleCount += mesh.geometry.index ? mesh.geometry.index.count / 3 : position.count / 3;
    }
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of materials) {
      if (!materialNames.includes(mat.name)) materialNames.push(mat.name);
      const record = mat as THREE.Material & Record<string, unknown>;
      for (const slot of TEXTURE_SLOTS) {
        const value = record[slot];
        if (!(value instanceof THREE.Texture)) continue;
        const image = value.source?.data ?? value.image;
        const imagePresent = Boolean(image && (typeof image !== "object" || Object.keys(image as object).length > 0));
        textures.push({ material: mat.name || "(unnamed)", slot, textureName: value.name || null, imagePresent });
        if (!imagePresent) issues.push(`material "${mat.name || "(unnamed)"}" slot ${slot} has an empty texture source`);
      }
    }
  });
  if (meshCount === 0) issues.push("model contains no meshes");
  if (issues.length) fail(asset, issues.join("; "));
  for (const slot of asset.required_textures ?? []) {
    if (!textures.some((texture) => texture.slot === slot && texture.imagePresent)) issues.push(`required texture slot "${slot}" is not present`);
  }
  for (const [group, names] of Object.entries(asset.parts ?? {})) {
    for (const name of names ?? []) if (!nameSet.has(name)) issues.push(`parts.${group} references missing model node "${name}"`);
  }
  if (issues.length) fail(asset, issues.join("; "));
  loaded.scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(loaded.scene);
  const min = box.min.toArray(), max = box.max.toArray();
  if (box.isEmpty() || [...min, ...max].some((n) => !Number.isFinite(n)) || min.some((n, i) => n >= max[i])) fail(asset, "model has empty or non-finite bounds");
  return {
    asset, model: loaded, nodeNames, parts: (asset.parts ?? {}) as ModelParts,
    materials: { materialNames, textures, issues, meshCount, vertexCount, triangleCount }, composition: asset.composition ?? {},
    bounds: { min: min as [number, number, number], max: max as [number, number, number] }, status: "verified",
  };
}

/** Shared reference-counted cache on top of the central AssetLoader. Clones share GPU resources until the last lease is released. */
export class SceneModelPool {
  private entries = new Map<string, PoolEntry>();
  constructor(private readonly assets: Pick<AssetLoader, "load" | "release" | "find">) {}
  findRecord(id: string) { return this.assets.find(id); }

  private entry(id: string): PoolEntry {
    let entry = this.entries.get(id);
    if (!entry) {
      const created: PoolEntry = { references: 0, promise: Promise.resolve(null as never) };
      let loadedSuccessfully = false;
      created.promise = this.assets.load(id).then((loaded: LoadedAsset) => {
        loadedSuccessfully = true;
        if (loaded.kind !== "model") throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: `asset ${id} did not load as a model`, asset: loaded.asset });
        if (!loaded.asset.source || !loaded.asset.license) throw new AssetError({ code: "ASSET_SCHEMA_INVALID", reason: "source and license metadata are required for verified scene models", asset: loaded.asset });
        return inspectModel(loaded.asset, loaded);
      }).catch((error: unknown) => {
        if (this.entries.get(id) === created) this.entries.delete(id);
        if (loadedSuccessfully) this.assets.release(id);
        throw error;
      });
      entry = created;
      this.entries.set(id, entry);
    }
    return entry;
  }

  async acquire(id: string, expectedType: SceneAssetKind): Promise<SceneModelInstance> {
    const entry = this.entry(id);
    entry.references++;
    let inspected: InspectedSceneModel;
    let root: THREE.Group;
    try {
      inspected = await entry.promise;
      if (inspected.asset.type !== expectedType) throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: `manifest type is ${inspected.asset.type}; expected ${expectedType}`, asset: inspected.asset });
      root = cloneSkinned(inspected.model.scene) as THREE.Group;
      root.scale.setScalar(inspected.asset.scale ?? 1);
      root.rotation.y = THREE.MathUtils.degToRad(inspected.asset.yaw_degrees ?? 0);
      if (inspected.asset.origin_offset) root.position.fromArray(inspected.asset.origin_offset);
    } catch (cause) {
      entry.references = Math.max(0, entry.references - 1);
      if (entry.references === 0 && this.entries.get(id) === entry) { this.entries.delete(id); this.assets.release(id); }
      if (cause instanceof AssetError) throw cause;
      throw new AssetError({ code: "ASSET_LOAD_FAILED", reason: "model clone failed", cause });
    }
    let released = false;
    const { model: _sourceModel, ...metadata } = inspected;
    return {
      ...metadata, instanceId: `${id}:${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`}`, root,
      release: () => {
        if (released) return;
        released = true;
        entry.references = Math.max(0, entry.references - 1);
        if (entry.references === 0 && this.entries.get(id) === entry) {
          this.entries.delete(id);
          this.assets.release(id);
        }
      },
    };
  }

  async inspect(id: string, expectedType: SceneAssetKind): Promise<Omit<InspectedSceneModel, "model">> {
    const instance = await this.acquire(id, expectedType);
    const { instanceId: _instanceId, root: _root, release: _release, ...summary } = instance;
    instance.release();
    return summary;
  }

  async status(id: string, expectedType: SceneAssetKind) {
    try { const result = await this.inspect(id, expectedType); return { status: "verified" as const, result }; }
    catch (error) { return { status: error instanceof AssetError && error.code === "ASSET_NOT_FOUND" ? "missing" as const : "invalid" as const, error: error instanceof Error ? error.message : String(error) }; }
  }

  clear(): void {
    for (const [id, entry] of this.entries) {
      if (entry.references !== 0) continue;
      this.entries.delete(id);
      this.assets.release(id);
    }
  }
  get activeSourceCount(): number { return this.entries.size; }
}
