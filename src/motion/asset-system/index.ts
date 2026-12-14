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
export type { CharacterAssetStatus, CharacterDefinition, CharacterInstance, CharacterPivot, SkeletonProfile } from "./characters/types";
export type { AnimationAssetStatus, AnimationDefinition, LoadedAnimation, PlayAnimationOptions } from "./animations/types";
