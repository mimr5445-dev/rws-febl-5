export { AssetLoader, disposeLoadedAsset } from "./asset-loader";
export { loadAssetManifest, clearAssetManifestCache } from "./asset-manifest";
export { validateManifest, verifyManifestFiles, isSafeAssetPath } from "./asset-validator";
export { AssetError, isAssetError } from "./asset-errors";
export { AssetCache } from "./asset-cache";
export { ASSET_TYPES } from "./asset-types";
export type {
  AssetErrorCode,
} from "./asset-errors";
export type {
  AssetManifest, AssetRecord, AssetType, AssetValidationOptions, LoadedAsset, LoadedAudioAsset,
  LoadedJsonAsset, LoadedModelAsset,
} from "./asset-types";

export { CHARACTER_REGISTRY, getCharacterDefinition } from "./characters/registry";
export { CharacterLoader } from "./characters/character-loader";
export { CharacterManager } from "./characters/character-manager";
export { ExpressionManager } from "./characters/expression-manager";
export { checkSkeletonCompatibility, inspectRig, requireSkinnedRig } from "./characters/rig";
export { ANIMATION_REGISTRY, getAnimationDefinition } from "./animations/registry";
export { AnimationLoader, animationRequirement } from "./animations/animation-loader";
export { AnimationManager, assertAnimationCompatible } from "./animations/animation-manager";
export { SceneModelPool } from "./scene-assets/model-pool";
export {
  VehicleLoader, VehicleManager, VehicleInstance, EnvironmentLoader, EnvironmentManager, EnvironmentInstance,
  PropLoader, PropManager, PropInstance, MaterialManager, CollisionManager, createSceneAssetManagers,
} from "./scene-assets/managers";
export type {
  EnvironmentComposition, EnvironmentModelId, MaterialAudit, ModelParts, PropModelId,
  SceneAssetKind, SceneBounds, SceneModelInstance, SpawnPoint, VehicleModelId,
} from "./scene-assets/types";
export type { PropPlacement, SceneAssetStatus, VehicleMotionCommand } from "./scene-assets/managers";
export { AudioLoader } from "./audio/audio-loader";
export { AudioMixer } from "./audio/audio-mixer";
export { AudioPlayback } from "./audio/audio-playback";
export { AudioManager, MusicManager, SFXManager, VoiceManager, AmbienceManager, createAudioManagers } from "./audio/audio-manager";
export type { AudioHandle, SfxAssetId } from "./audio/audio-manager";
export { AudioTimeline } from "./audio/audio-timeline";
export type { AudioAssetKind, AudioAssetLease, AudioAssetSource, AudioBusId, AudioPlayOptions, AudioSpatialOptions, AudioTimelineClip, AudioTimelineResolver } from "./audio/types";
export type { CharacterAssetStatus, CharacterDefinition, CharacterInstance, CharacterPivot, SkeletonProfile } from "./characters/types";
export type { AnimationAssetStatus, AnimationDefinition, LoadedAnimation, PlayAnimationOptions } from "./animations/types";
