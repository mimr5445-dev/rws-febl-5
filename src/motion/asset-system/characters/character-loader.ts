import { AssetError } from "../asset-errors";
import type { AssetRecord, LoadedModelAsset } from "../asset-types";
import { getCharacterDefinition } from "./registry";
import { inspectRig, requireSkinnedRig } from "./rig";
import type { CharacterAssetInspection, CharacterDefinition } from "./types";

export interface CharacterAssetSource {
  load(id: string): Promise<import("../asset-types").LoadedAsset>;
  release(id: string): void;
}

export class CharacterLoader {
  constructor(private readonly assets: CharacterAssetSource) {}

  async status(id: string): Promise<CharacterDefinition> {
    const definition = getCharacterDefinition(id);
    if (!definition) throw new AssetError({ code: "ASSET_NOT_FOUND", reason: "character id is not in the project roster", asset: { id, type: "character" } });
    try { return (await this.inspect(id)).definition; }
    catch (error) {
      if (error instanceof AssetError && error.code === "ASSET_NOT_FOUND") return { ...definition, status: definition.status === "invalid" ? "invalid" : "missing", statusReason: definition.status === "invalid" ? definition.statusReason : error.reason };
      return { ...definition, status: "invalid", statusReason: error instanceof Error ? error.message : String(error) };
    }
  }

  async inspect(id: string): Promise<CharacterAssetInspection> {
    const definition = getCharacterDefinition(id);
    if (!definition) throw new AssetError({ code: "ASSET_NOT_FOUND", reason: "character id is not in the project roster", asset: { id, type: "character" } });
    let loaded;
    try { loaded = await this.assets.load(definition.modelAssetId); }
    catch (cause) {
      if (cause instanceof AssetError && cause.code === "ASSET_NOT_FOUND") {
        throw new AssetError({ code: "ASSET_NOT_FOUND", reason: `الشخصية ${definition.name_ar} لا تملك نموذجًا مسجلًا. المسار المتوقع: ${definition.expectedPath}`, asset: { id, type: "character", path: definition.expectedPath, name_ar: definition.name_ar }, cause });
      }
      throw cause;
    }
    const asset: AssetRecord = loaded.asset;
    if (asset.type !== "character") { this.assets.release(id); throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: `manifest type is ${asset.type}, expected character`, asset }); }
    if (loaded.kind !== "model") { this.assets.release(id); throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: `character asset loader returned ${loaded.kind}, expected model`, asset }); }
    if (!asset.source || !asset.license) { this.assets.release(id); throw new AssetError({ code: "ASSET_SCHEMA_INVALID", reason: "source and license metadata are required before a character can be marked verified or used", asset }); }

    const rig = inspectRig(loaded.scene);
    try {
      requireSkinnedRig(rig.profile, rig.skinnedMeshCount, asset);
      for (const [emotion, shape] of Object.entries(asset.emotion_map ?? {})) {
        if (!rig.expressionNames.includes(shape)) throw new AssetError({ code: "ASSET_SCHEMA_INVALID", reason: `emotion_map ${emotion} references missing morph target "${shape}"`, asset });
      }
    } catch (error) { this.assets.release(id); throw error; }

    const verifiedDefinition: CharacterDefinition = {
      ...definition,
      status: "verified",
      statusReason: "GLTF parsed; skinned meshes and skeleton inspected successfully.",
      skeleton: rig.profile,
      compatibleAnimations: [],
      materialNames: rig.materialNames,
      textureNames: rig.textureNames,
      expressionNames: rig.expressionNames,
      pivotNames: rig.pivotNames,
      pivots: rig.pivots,
      source: asset.source ?? definition.source,
      license: asset.license ?? definition.license,
      emotionMap: asset.emotion_map ?? {},
      transform: {
        ...(asset.scale !== undefined ? { scale: asset.scale } : {}),
        ...(asset.yaw_degrees !== undefined ? { yawDegrees: asset.yaw_degrees } : {}),
        ...(asset.origin_offset !== undefined ? { originOffset: asset.origin_offset } : {}),
      },
    };
    return { definition: verifiedDefinition, asset, source: loaded as LoadedModelAsset, skeleton: rig.profile, skinnedMeshCount: rig.skinnedMeshCount, materialNames: rig.materialNames, textureNames: rig.textureNames, expressionNames: rig.expressionNames, pivotNames: rig.pivotNames, pivots: rig.pivots };
  }

  release(id: string): void { this.assets.release(id); }
}
