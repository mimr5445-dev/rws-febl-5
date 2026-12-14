import type { AnimClipId } from "../../config/animations";
import type { AnimationClip, Group } from "three";
import type { AssetRecord } from "../asset-types";
import type { SkeletonProfile } from "../characters/types";
import type { SkeletonRequirement } from "../characters/rig";

export type AnimationAssetStatus = "missing" | "verified" | "invalid";
export interface AnimationDefinition {
  id: AnimClipId;
  name_ar: string;
  assetId: string;
  expectedPath: string;
  /** Exact source clip name; null means it must be configured from the real file before use. */
  clipName: string | null;
  status: AnimationAssetStatus;
  statusReason: string;
  source: string | null;
  license: string | null;
}
export interface LoadedAnimation {
  definition: AnimationDefinition;
  asset: AssetRecord;
  scene: Group;
  clip: AnimationClip;
  rig: SkeletonProfile | null;
  requirement: SkeletonRequirement;
}
export interface PlayAnimationOptions {
  fadeSeconds?: number;
  speed?: number;
  weight?: number;
  loop?: boolean;
  repetitions?: number;
  startSeconds?: number;
  endSeconds?: number;
}
