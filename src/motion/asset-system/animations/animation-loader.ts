import type { AnimationClip, KeyframeTrack } from "three";
import { AssetError } from "../asset-errors";
import type { LoadedAsset } from "../asset-types";
import type { CharacterAssetSource } from "../characters/character-loader";
import { inspectRig } from "../characters/rig";
import { getAnimationDefinition } from "./registry";
import type { LoadedAnimation } from "./types";

export type AnimationAssetSource = Pick<CharacterAssetSource, "load" | "release">;

function targetName(track: KeyframeTrack): string | null {
  const bracketed = track.name.match(/\[([^\]]+)\]/);
  if (bracketed) return bracketed[1];
  const beforeProperty = track.name.replace(/\.(position|quaternion|scale|rotation|morphTargetInfluences)(\[.*\])?$/i, "");
  const nodePath = beforeProperty.split(/[\/|]/).filter(Boolean);
  const name = nodePath[nodePath.length - 1];
  return name || null;
}

export function animationRequirement(clip: AnimationClip, rig: ReturnType<typeof inspectRig>["profile"]) {
  const targetBoneNames = [...new Set(clip.tracks.map(targetName).filter((name): name is string => Boolean(name)))].sort();
  const parentByBone = rig?.parentByBone;
  return { targetBoneNames, ...(parentByBone ? { parentByBone } : {}) };
}

export class AnimationLoader {
  constructor(private readonly assets: AnimationAssetSource) {}

  async status(id: string) {
    const definition = getAnimationDefinition(id);
    if (!definition) throw new AssetError({ code: "ASSET_NOT_FOUND", reason: "animation id is not in the project catalog", asset: { id, type: "animation" } });
    try { return (await this.load(id)).definition; }
    catch (error) {
      return { ...definition, status: error instanceof AssetError && error.code === "ASSET_NOT_FOUND" ? "missing" as const : "invalid" as const, statusReason: error instanceof Error ? error.message : String(error) };
    }
  }

  async load(id: string): Promise<LoadedAnimation> {
    const definition = getAnimationDefinition(id);
    if (!definition) throw new AssetError({ code: "ASSET_NOT_FOUND", reason: "animation id is not in the project catalog", asset: { id, type: "animation" } });
    let loaded: LoadedAsset;
    try { loaded = await this.assets.load(definition.assetId); }
    catch (cause) {
      if (cause instanceof AssetError && cause.code === "ASSET_NOT_FOUND") {
        throw new AssetError({ code: "ASSET_NOT_FOUND", reason: `ملف الحركة ${definition.name_ar} غير موجود. المسار المتوقع: ${definition.expectedPath}`, asset: { id, type: "animation", path: definition.expectedPath, name_ar: definition.name_ar }, cause });
      }
      throw cause;
    }
    if (loaded.asset.type !== "animation") { this.assets.release(id); throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: `manifest type is ${loaded.asset.type}, expected animation`, asset: loaded.asset }); }
    if (loaded.kind !== "model") { this.assets.release(id); throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: `animation loader returned ${loaded.kind}, expected GLB/GLTF`, asset: loaded.asset }); }
    if (!loaded.asset.source || !loaded.asset.license) { this.assets.release(id); throw new AssetError({ code: "ASSET_SCHEMA_INVALID", reason: "source and license metadata are required before an animation can be marked verified or used", asset: loaded.asset }); }
    const clipName = loaded.asset.clip_name ?? definition.clipName;
    if (!clipName) { this.assets.release(id); throw new AssetError({ code: "ASSET_SCHEMA_INVALID", reason: "the real GLTF clip name must be explicitly recorded; no default or substitute is selected", asset: loaded.asset }); }
    const clip = loaded.animations.find((candidate) => candidate.name === clipName);
    if (!clip) { this.assets.release(id); throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: `named animation clip "${clipName}" is absent; available clips: ${loaded.animations.map((c) => c.name || "(unnamed)").join(", ") || "none"}`, asset: loaded.asset }); }
    const rig = inspectRig(loaded.scene).profile;
    const requirement = { ...animationRequirement(clip, rig), ...(loaded.asset.required_pivots ? { requiredPivots: loaded.asset.required_pivots } : {}) };
    if (requirement.targetBoneNames.length === 0) { this.assets.release(id); throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: `animation clip "${clipName}" contains no identifiable track targets`, asset: loaded.asset }); }
    return { definition: { ...definition, status: "verified", statusReason: `GLTF loaded and exact named clip "${clipName}" inspected.`, source: loaded.asset.source ?? null, license: loaded.asset.license ?? null }, asset: loaded.asset, scene: loaded.scene, clip, rig, requirement };
  }

  release(id: string): void { this.assets.release(id); }
}
