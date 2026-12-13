/**
 * تجميع الأنواع المشتركة في مكان واحد ليعيد تصديرها `catalog.ts`.
 * لا بيانات هنا — البيانات في ملفات `config/` المجاورة.
 */
export type { AnimCategory, AnimClipId } from "./animations";
export type { AudioFilesConfig, MusicTrackId, SfxMap } from "./audio";
export type { CameraModeId } from "./cameras";
export type { CharacterAssetId, CharacterGroup, CharacterSpec, ModelLook } from "./characters";
export type { EmotionId } from "./emotions";
export type { EnvironmentId, EnvironmentModelLook, TimeOfDayId, WeatherId } from "./environments";
export type { MotionPhysics, RenderSettings } from "./physics";
export type { PropAssetId, PropModelLook } from "./props";
export type { VehicleAssetId, VehicleClass, VehicleModelLook, WeaponId } from "./vehicles";
export type { VfxEffectId } from "./vfx";
