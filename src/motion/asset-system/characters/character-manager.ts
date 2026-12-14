import { clone as cloneSkinnedModel } from "three/addons/utils/SkeletonUtils.js";
import * as THREE from "three";
import { AssetError } from "../asset-errors";
import { CharacterLoader } from "./character-loader";
import { getCharacterDefinition } from "./registry";
import type { CharacterAssetId } from "../../config/characters";
import type { CharacterInstance } from "./types";

/** Shared character models, independent scene instances, and explicit reference-counted release. */
export class CharacterManager {
  private inspections = new Map<CharacterAssetId, Promise<Awaited<ReturnType<CharacterLoader["inspect"]>>>>();
  private refs = new Map<CharacterAssetId, number>();
  private sequence = 0;

  constructor(private readonly loader: CharacterLoader) {}

  private inspection(id: CharacterAssetId) {
    let pending = this.inspections.get(id);
    if (!pending) {
      pending = this.loader.inspect(id).catch((error: unknown) => { this.inspections.delete(id); throw error; });
      this.inspections.set(id, pending);
    }
    return pending;
  }

  async inspect(id: string) {
    if (!getCharacterDefinition(id)) throw new AssetError({ code: "ASSET_NOT_FOUND", reason: "character id is not in the project roster", asset: { id, type: "character" } });
    return this.inspection(id as CharacterAssetId);
  }

  async spawn(id: string): Promise<CharacterInstance> {
    if (!getCharacterDefinition(id)) throw new AssetError({ code: "ASSET_NOT_FOUND", reason: "character id is not in the project roster", asset: { id, type: "character" } });
    const characterId = id as CharacterAssetId;
    const inspection = await this.inspection(characterId);
    const root = cloneSkinnedModel(inspection.source.scene) as THREE.Group;
    root.name = `character:${characterId}`;
    const transform = inspection.definition.transform;
    if (transform?.scale !== undefined) root.scale.setScalar(transform.scale);
    if (transform?.yawDegrees !== undefined) root.rotation.y = THREE.MathUtils.degToRad(transform.yawDegrees);
    if (transform?.originOffset) root.position.set(...transform.originOffset);
    this.refs.set(characterId, (this.refs.get(characterId) ?? 0) + 1);
    let released = false;
    const instance: CharacterInstance = {
      id: `${characterId}:${++this.sequence}`,
      characterId,
      root,
      inspection,
      release: () => {
        if (released) return;
        released = true;
        root.removeFromParent();
        const remaining = Math.max(0, (this.refs.get(characterId) ?? 1) - 1);
        if (remaining === 0) this.refs.delete(characterId); else this.refs.set(characterId, remaining);
      },
    };
    return instance;
  }

  /** Unloads the shared source only after every clone for the character has been released. */
  unload(id: string): void {
    if (!getCharacterDefinition(id)) throw new AssetError({ code: "ASSET_NOT_FOUND", reason: "character id is not in the project roster", asset: { id, type: "character" } });
    const characterId = id as CharacterAssetId;
    const active = this.refs.get(characterId) ?? 0;
    if (active > 0) throw new AssetError({ code: "ASSET_LOAD_FAILED", reason: `cannot unload ${active} active character instance(s); release them first`, asset: { id, type: "character", name_ar: getCharacterDefinition(id)?.name_ar } });
    this.inspections.delete(characterId);
    this.loader.release(characterId);
  }

  activeInstanceCount(id: string): number { return this.refs.get(id as CharacterAssetId) ?? 0; }
}
