import type { AssetRecord, AssetType, LoadedModelAsset } from "../asset-types";

export const VEHICLE_ASSET_IDS = ["tank", "apc", "launcher", "artillery", "helicopter", "fighter_jet", "drone", "jeep", "truck", "ambulance", "sedan", "motorcycle"] as const;
export const ENVIRONMENT_ASSET_IDS = ["aleppo_street", "desert_front", "city_plaza", "harbor_docks", "studio_stage", "war_map", "mountain_pass", "green_village", "palace_hall", "airbase", "forest_dawn", "tech_lab"] as const;
export const PROP_ASSET_IDS = ["glass_wall", "fuel_barrel", "wooden_crate", "sandbags", "barrier", "street_lamp", "palm_tree", "tent", "campfire", "flag", "podium", "screen", "market_stall", "watchtower"] as const;
export type VehicleModelId = (typeof VEHICLE_ASSET_IDS)[number];
export type EnvironmentModelId = (typeof ENVIRONMENT_ASSET_IDS)[number];
export type PropModelId = (typeof PROP_ASSET_IDS)[number];

/** Only real node names listed here are animated. Missing nodes invalidate the feature map. */
export interface ModelParts {
  wheels?: string[];
  tracks?: string[];
  rotors?: string[];
  steering?: string[];
  doors?: string[];
  pivots?: string[];
  turret?: string[];
  barrels?: string[];
  interactive?: string[];
}
export interface SpawnPoint { name: string; position: [number, number, number]; yaw_degrees?: number }
export interface SceneBounds { min: [number, number, number]; max: [number, number, number] }
export interface EnvironmentComposition {
  ground_asset_id?: string;
  building_asset_ids?: string[];
  prop_asset_ids?: string[];
  placements?: { asset_id: string; position: [number, number, number]; rotation?: [number, number, number]; scale?: number | [number, number, number] }[];
  character_spawn_points?: SpawnPoint[];
  vehicle_spawn_points?: SpawnPoint[];
  bounds?: SceneBounds;
  collision_asset_ids?: string[];
  lighting?: { key_color?: string; ambient_color?: string; key_intensity?: number };
}
export type SceneModelStatus = "missing" | "verified" | "invalid";
export interface MaterialAudit {
  materialNames: string[];
  textures: { material: string; slot: string; textureName: string | null; imagePresent: boolean }[];
  issues: string[];
  meshCount: number;
  vertexCount: number;
  triangleCount: number;
}
export interface InspectedSceneModel {
  asset: AssetRecord;
  model: LoadedModelAsset;
  nodeNames: string[];
  parts: ModelParts;
  materials: MaterialAudit;
  composition: EnvironmentComposition;
  bounds: SceneBounds;
  status: "verified";
}
export interface SceneModelInstance extends Omit<InspectedSceneModel, "model"> {
  instanceId: string;
  root: import("three").Group;
  release(): void;
}
export type SceneAssetKind = Extract<AssetType, "vehicle" | "environment" | "prop">;
