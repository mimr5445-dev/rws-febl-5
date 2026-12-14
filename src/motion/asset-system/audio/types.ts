import type { AssetRecord, LoadedAudioAsset } from "../asset-types";

export type AudioBusId = "music" | "sfx" | "voice" | "ambience";
export interface AudioSpatialOptions {
  position?: [number, number, number];
  follow?: import("three").Object3D;
  refDistance?: number;
  maxDistance?: number;
  rolloffFactor?: number;
  panningModel?: "equalpower" | "HRTF";
}
export interface AudioPlayOptions {
  volume?: number;
  pan?: number;
  loop?: boolean;
  priority?: number;
  playbackRate?: number;
  startOffset?: number;
  startAt?: number;
  stopAt?: number;
  fadeIn?: number;
  fadeOut?: number;
  spatial?: AudioSpatialOptions;
}
export interface AudioAssetLease {
  asset: AssetRecord;
  buffer: AudioBuffer;
  release(): void;
}
export type AudioAssetKind = "music" | "sfx" | "voice" | "ambience";
export interface AudioAssetSource { acquire(id: string, kind: AudioAssetKind): Promise<AudioAssetLease> }
export interface AudioTimelineClip {
  id: string;
  assetId: string;
  bus: AudioBusId;
  startTime: number;
  endTime: number;
  volume?: number;
  startOffset?: number;
  loop?: boolean;
  fadeIn?: number;
  fadeOut?: number;
  playbackRate?: number;
  priority?: number;
  characterId?: string;
  position?: [number, number, number];
  maxDistance?: number;
  refDistance?: number;
}
export interface AudioTimelineResolver {
  resolveCharacter?(characterId: string): import("three").Object3D | undefined;
}
export interface AudioTimelineHandle {
  id: string;
  stop(fadeSeconds?: number): void;
}
export type { LoadedAudioAsset };
