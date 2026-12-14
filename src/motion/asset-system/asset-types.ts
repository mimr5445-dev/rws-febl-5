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
  /** Exact model node names used by vehicle controls and interaction adapters. */
  parts?: {
    wheels?: string[]; tracks?: string[]; rotors?: string[]; steering?: string[]; doors?: string[];
    pivots?: string[]; turret?: string[]; barrels?: string[]; interactive?: string[];
  };
  /** Optional expected material texture slots, e.g. ["map", "normalMap"]. */
  required_textures?: string[];
  /** Reusable environment composition metadata; referenced assets must exist and have allowed types. */
  controls?: {
    forward_axis?: [number, number, number]; turn_axis?: [number, number, number];
    wheel_axis?: [number, number, number]; track_axis?: [number, number, number]; rotor_axis?: [number, number, number];
    steering_axis?: [number, number, number]; door_axis?: [number, number, number];
    wheel_radius?: number; door_open_radians?: number;
  };
  composition?: {
    ground_asset_id?: string; building_asset_ids?: string[]; prop_asset_ids?: string[];
    placements?: { asset_id: string; position: [number, number, number]; rotation?: [number, number, number]; scale?: number | [number, number, number] }[];
    character_spawn_points?: { name: string; position: [number, number, number]; yaw_degrees?: number }[];
    vehicle_spawn_points?: { name: string; position: [number, number, number]; yaw_degrees?: number }[];
    bounds?: { min: [number, number, number]; max: [number, number, number] };
    collision_asset_ids?: string[];
    lighting?: { key_color?: string; ambient_color?: string; key_intensity?: number };
  };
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
