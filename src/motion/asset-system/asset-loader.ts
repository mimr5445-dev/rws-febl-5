import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { AudioLoader } from "three";
import { AssetCache } from "./asset-cache";
import { loadAssetManifest } from "./asset-manifest";
import { AssetError } from "./asset-errors";
import type { AssetRecord, LoadedAsset, LoadedAudioAsset, LoadedJsonAsset, LoadedModelAsset } from "./asset-types";

/** Unified, opt-in loader for manifest assets. Existing motion-engine loaders remain untouched. */
export class AssetLoader {
  private readonly cache = new AssetCache<LoadedAsset>();
  private readonly baseUrl: string;
  private readonly fetcher: typeof fetch;
  private manifestPromise: ReturnType<typeof loadAssetManifest> | null = null;

  constructor(options: { baseUrl?: string; fetcher?: typeof fetch } = {}) {
    this.baseUrl = (options.baseUrl ?? "/assets/").replace(/\/$/, "");
    this.fetcher = options.fetcher ?? fetch;
  }

  async manifest() {
    if (!this.manifestPromise) {
      this.manifestPromise = loadAssetManifest({ fetcher: this.fetcher }).catch((error: unknown) => {
        this.manifestPromise = null;
        throw error;
      });
    }
    return this.manifestPromise;
  }

  async find(id: string): Promise<AssetRecord> {
    const manifest = await this.manifest();
    const asset = manifest.assets.find((entry) => entry.id === id);
    if (!asset) throw new AssetError({ code: "ASSET_NOT_FOUND", reason: "identifier does not exist in manifest", asset: { id } });
    return asset;
  }

  async load(id: string): Promise<LoadedAsset> {
    return this.cache.getOrLoad(id, async () => {
      const asset = await this.find(id);
      const url = `${this.baseUrl}/${asset.path.split("/").map(encodeURIComponent).join("/")}`;
      try {
        if (["character", "vehicle", "environment", "prop", "animation"].includes(asset.type) || (asset.type === "vfx" && !asset.path.toLowerCase().endsWith(".json"))) {
          const gltf = await new GLTFLoader().loadAsync(url);
          const result: LoadedModelAsset = { kind: "model", id, asset, scene: gltf.scene, animations: gltf.animations };
          return result;
        }
        if (["music", "sfx", "voice", "ambience"].includes(asset.type)) {
          const buffer = await new AudioLoader().loadAsync(url);
          const result: LoadedAudioAsset = { kind: "audio", id, asset, buffer };
          return result;
        }
        const response = await this.fetcher(url);
        if (!response.ok) throw new AssetError({ code: "ASSET_FILE_MISSING", reason: `HTTP ${response.status}`, asset });
        let data: unknown;
        try { data = await response.json(); } catch (cause) {
          throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: "expected valid JSON data", asset, cause });
        }
        const result: LoadedJsonAsset = { kind: "json", id, asset, data };
        return result;
      } catch (cause) {
        if (cause instanceof AssetError) throw cause;
        throw new AssetError({ code: "ASSET_LOAD_FAILED", reason: cause instanceof Error ? cause.message : "unknown loader failure", asset, cause });
      }
    });
  }

  /** Release the cached asset after all scene/audio consumers have finished with it. */
  release(id: string): void {
    const pending = this.cache.get(id);
    this.cache.delete(id);
    if (pending) void pending.then(disposeLoadedAsset).catch(() => undefined);
  }

  clear(): void { for (const id of this.cache.keys()) this.release(id); }
  get cachedAssetCount(): number { return this.cache.size; }
}

/** Dispose a loaded model only when no scene instance still uses its geometry or materials. */
export function disposeLoadedAsset(asset: LoadedAsset): void {
  if (asset.kind !== "model") return;
  asset.scene.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) value.dispose();
      }
      material.dispose();
    }
  });
}
