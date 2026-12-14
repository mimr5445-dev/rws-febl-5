import { ANIMATIONS, type AnimClipId } from "../../config/animations";
import type { AnimationDefinition } from "./types";

/** Inventory for existing animation IDs. No entry is present in the asset manifest yet. */
export const ANIMATION_REGISTRY: Readonly<Record<AnimClipId, AnimationDefinition>> = Object.fromEntries(
  (Object.keys(ANIMATIONS) as AnimClipId[]).map((id) => [id, {
    id,
    name_ar: ANIMATIONS[id].name,
    assetId: id,
    expectedPath: `animations/${id}.glb`,
    clipName: null,
    status: "missing" as const,
    statusReason: "لا يوجد ملف حركة حقيقي مسجل لهذا المعرّف في manifest؛ لم تُنشأ حركة بديلة.",
    source: null,
    license: null,
  }]),
) as Record<AnimClipId, AnimationDefinition>;

export function getAnimationDefinition(id: string): AnimationDefinition | undefined {
  return Object.hasOwn(ANIMATION_REGISTRY, id) ? ANIMATION_REGISTRY[id as AnimClipId] : undefined;
}
