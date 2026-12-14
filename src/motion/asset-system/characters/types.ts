import type { CharacterAssetId } from "../../config/characters";
import type { EmotionId } from "../../config/emotions";
import type { AssetRecord, LoadedModelAsset } from "../asset-types";

export type CharacterAssetStatus = "missing" | "verified" | "invalid";

/** A rig description is discovered from the actual loaded file; no standard rig is assumed. */
export interface SkeletonProfile {
  boneNames: string[];
  parentByBone: Record<string, string | null>;
  signature: string;
}

export interface CharacterPivot {
  name: string;
  position: [number, number, number];
  quaternion: [number, number, number, number];
}

export interface CharacterDefinition {
  id: CharacterAssetId;
  name_ar: string;
  modelAssetId: string;
  /** Expected canonical location only. A path does not imply the file exists. */
  expectedPath: string;
  status: CharacterAssetStatus;
  statusReason: string;
  skeleton: SkeletonProfile | null;
  compatibleAnimations: string[];
  materialNames: string[];
  textureNames: string[];
  expressionNames: string[];
  pivotNames: string[];
  pivots: CharacterPivot[];
  source: string | null;
  license: string | null;
  transform: { scale?: number; yawDegrees?: number; originOffset?: [number, number, number] } | null;
  emotionMap: Partial<Record<EmotionId, string>>;
}

export interface CharacterAssetInspection {
  definition: CharacterDefinition;
  asset: AssetRecord;
  source: LoadedModelAsset;
  skeleton: SkeletonProfile;
  skinnedMeshCount: number;
  materialNames: string[];
  textureNames: string[];
  expressionNames: string[];
  pivotNames: string[];
  pivots: CharacterPivot[];
}

export interface CharacterInstance {
  id: string;
  characterId: CharacterAssetId;
  root: import("three").Group;
  inspection: CharacterAssetInspection;
  release(): void;
}
