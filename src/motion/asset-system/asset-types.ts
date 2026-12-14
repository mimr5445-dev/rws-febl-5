import type { EmotionId } from "../config/emotions";

export const ASSET_TYPES = [
  "character", "vehicle", "environment", "prop", "animation", "music", "sfx", "voice", "ambience",
  "camera", "light", "scene", "scenario", "vfx",
] as const;

export type AssetType = (typeof ASSET_TYPES)[number];

/** Paths are always relative to public/assets; never store a public URL here. */
export interface AssetRecord {
  id: string;
  type: AssetType;
  path: string;
  name_ar: string;
  bytes?: number;
  sha256?: string;
  source?: string;
  license?: string;
  scale?: number;
  yaw_degrees?: number;
  origin_offset?: [number, number, number];
  clip_name?: string;
  required_pivots?: string[];
  emotion_map?: Partial<Record<EmotionId, string>>;
}

export interface AssetManifest {
  schema_version: 1;
  assets: AssetRecord[];
}

export interface AssetValidationOptions {
  /** Root URL for files in public/assets. */
  baseUrl?: string;
  /** Full verification fetches every asset and checks optional byte/hash metadata. */
  verifyFiles?: boolean;
  fetcher?: typeof fetch;
}

export interface LoadedModelAsset {
  kind: "model";
  id: string;
  asset: AssetRecord;
  scene: import("three").Group;
  animations: import("three").AnimationClip[];
}

export interface LoadedAudioAsset {
  kind: "audio";
  id: string;
  asset: AssetRecord;
  buffer: AudioBuffer;
}

export interface LoadedJsonAsset {
  kind: "json";
  id: string;
  asset: AssetRecord;
  data: unknown;
}

export type LoadedAsset = LoadedModelAsset | LoadedAudioAsset | LoadedJsonAsset;
