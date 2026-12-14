import { CHARACTERS, type CharacterAssetId } from "../../config/characters";
import type { CharacterDefinition } from "./types";

/**
 * Inventory snapshot for the existing 28 IDs. Paths are expected destinations, not proof of files.
 * No model is marked verified until CharacterLoader successfully inspects a manifest-backed GLB/GLTF.
 */
export const CHARACTER_REGISTRY: Readonly<Record<CharacterAssetId, CharacterDefinition>> = Object.fromEntries(
  (Object.keys(CHARACTERS) as CharacterAssetId[]).map((id) => {
    const isLegacyRashidSample = id === "rashid";
    const definition: CharacterDefinition = {
      id,
      name_ar: CHARACTERS[id].name,
      modelAssetId: id,
      expectedPath: `characters/${id}.glb`,
      status: isLegacyRashidSample ? "invalid" : "missing",
      statusReason: isLegacyRashidSample
        ? "الملف القديم public/models/characters/rashid.glb حاوية GLB صحيحة، لكنه يحتوي mesh بلا Skin أو Skeleton أو Animation؛ لا يصلح كشخصية Rigged."
        : "لا يوجد أصل بهذا المعرّف في public/assets/manifest.json؛ لم يُنشأ ملف بديل.",
      skeleton: null,
      compatibleAnimations: [],
      materialNames: [],
      textureNames: [],
      expressionNames: [],
      pivotNames: [],
      pivots: [],
      source: isLegacyRashidSample ? "legacy repository sample (not manifest-backed)" : null,
      license: null,
      transform: null,
      emotionMap: {},
    };
    return [id, definition];
  }),
) as Record<CharacterAssetId, CharacterDefinition>;

export function getCharacterDefinition(id: string): CharacterDefinition | undefined {
  return Object.hasOwn(CHARACTER_REGISTRY, id) ? CHARACTER_REGISTRY[id as CharacterAssetId] : undefined;
}
