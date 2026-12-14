import { AssetError } from "../asset-errors";
import type { AssetLoader as CentralAssetLoader } from "../asset-loader";
import type { LoadedAsset } from "../asset-types";
import type { AudioAssetKind, AudioAssetLease } from "./types";

/** Thin typed lease over the central AssetLoader; decoding/caching stays centralized. */
export class AudioLoader {
  private references = new Map<string, number>();
  constructor(private readonly assets: Pick<CentralAssetLoader, "load" | "release">) {}

  async acquire(id: string, kind: AudioAssetKind): Promise<AudioAssetLease> {
    let loaded: LoadedAsset;
    try { loaded = await this.assets.load(id); }
    catch (cause) { throw cause; }
    if (loaded.kind !== "audio" || loaded.asset.type !== kind) {
      this.assets.release(id);
      throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: `expected ${kind} AudioBuffer asset; received ${loaded.asset.type}/${loaded.kind}`, asset: loaded.asset });
    }
    if (!loaded.asset.source || !loaded.asset.license) {
      this.assets.release(id);
      throw new AssetError({ code: "ASSET_SCHEMA_INVALID", reason: "source and license metadata are required for verified audio assets", asset: loaded.asset });
    }
    if (!loaded.buffer || !Number.isFinite(loaded.buffer.duration) || loaded.buffer.duration <= 0 || loaded.buffer.numberOfChannels < 1) {
      this.assets.release(id);
      throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: "decoded AudioBuffer is empty or invalid", asset: loaded.asset });
    }
    this.references.set(id, (this.references.get(id) ?? 0) + 1);
    let released = false;
    return {
      asset: loaded.asset,
      buffer: loaded.buffer,
      release: () => {
        if (released) return;
        released = true;
        const remaining = Math.max(0, (this.references.get(id) ?? 1) - 1);
        if (remaining === 0) { this.references.delete(id); this.assets.release(id); }
        else this.references.set(id, remaining);
      },
    };
  }
  get activeAssetCount(): number { return this.references.size; }
}
