import type { Object3D, SkinnedMesh } from "three";
import { AssetError } from "../asset-errors";
import type { AssetRecord } from "../asset-types";
import type { CharacterPivot, SkeletonProfile } from "./types";

export interface RigInspection {
  profile: SkeletonProfile | null;
  skinnedMeshCount: number;
  materialNames: string[];
  textureNames: string[];
  expressionNames: string[];
  pivotNames: string[];
  pivots: CharacterPivot[];
}

function hashText(value: string): string {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) { hash ^= value.charCodeAt(i); hash = Math.imul(hash, 16777619); }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/** Inspect only data explicitly present in the loaded model; no humanoid bone map is assumed. */
export function inspectRig(root: Object3D): RigInspection {
  const boneByName = new Map<string, string | null>();
  const materials = new Set<string>();
  const textures = new Set<string>();
  const expressions = new Set<string>();
  const pivotByName = new Map<string, CharacterPivot>();
  let skinnedMeshCount = 0;
  root.traverse((node) => {
    if ((node as { isBone?: boolean }).isBone) {
      const parent = node.parent && (node.parent as { isBone?: boolean }).isBone ? node.parent.name : null;
      if (!boneByName.has(node.name)) boneByName.set(node.name, parent);
    }
    if (node.userData?.rakanPivot === true) pivotByName.set(node.name || "(unnamed pivot)", { name: node.name || "(unnamed pivot)", position: node.position.toArray() as [number, number, number], quaternion: node.quaternion.toArray() as [number, number, number, number] });
    const mesh = node as SkinnedMesh;
    if (mesh.isSkinnedMesh) {
      skinnedMeshCount++;
      for (const bone of mesh.skeleton?.bones ?? []) {
        const parent = bone.parent && (bone.parent as { isBone?: boolean }).isBone ? bone.parent.name : null;
        if (!boneByName.has(bone.name)) boneByName.set(bone.name, parent);
      }
      for (const name of Object.keys(mesh.morphTargetDictionary ?? {})) expressions.add(name);
    }
    const meshLike = node as { isMesh?: boolean; material?: import("three").Material | import("three").Material[] };
    if (meshLike.isMesh && meshLike.material) {
      const mats = Array.isArray(meshLike.material) ? meshLike.material : [meshLike.material];
      for (const material of mats) {
        if (material.name) materials.add(material.name);
        for (const [key, value] of Object.entries(material)) {
          if (value && typeof value === "object" && (value as { isTexture?: boolean }).isTexture) {
            const texture = value as { name?: string };
            textures.add(texture.name || key);
          }
        }
      }
    }
  });
  const pivots = [...pivotByName.values()].sort((a, b) => a.name.localeCompare(b.name));
  if (boneByName.size === 0) return { profile: null, skinnedMeshCount, materialNames: [...materials], textureNames: [...textures], expressionNames: [...expressions], pivotNames: pivots.map((pivot) => pivot.name), pivots };
  const boneNames = [...boneByName.keys()].sort();
  const parentByBone = Object.fromEntries([...boneByName.entries()].sort(([a], [b]) => a.localeCompare(b)));
  const signatureInput = boneNames.map((name) => `${name}>${parentByBone[name] ?? ""}`).join("\n");
  return {
    profile: { boneNames, parentByBone, signature: hashText(signatureInput) }, skinnedMeshCount,
    materialNames: [...materials].sort(), textureNames: [...textures].sort(), expressionNames: [...expressions].sort(), pivotNames: pivots.map((pivot) => pivot.name), pivots,
  };
}

export interface SkeletonRequirement {
  targetBoneNames: string[];
  parentByBone?: Record<string, string | null>;
  requiredPivots?: string[];
}
export interface CompatibilityResult { compatible: boolean; reason: string; matchedBones: string[]; missingBones: string[]; retargetingSupported: false; }

function normalizedBoneName(name: string): string {
  return name.toLowerCase().replace(/\\/g, "/").split(/[/:|]/).filter(Boolean).at(-1)?.replace(/[^a-z0-9]/g, "") ?? "";
}

/** Strict direct-retarget compatibility check. It never silently remaps unlike rigs. */
export function checkSkeletonCompatibility(
  character: SkeletonProfile | null,
  animation: SkeletonRequirement,
  availablePivots: readonly string[] = [],
): CompatibilityResult {
  const fail = (reason: string, matched: string[] = [], missing: string[] = []): CompatibilityResult => ({ compatible: false, reason, matchedBones: matched, missingBones: missing, retargetingSupported: false });
  if (!character || character.boneNames.length === 0) return fail("الشخصية لا تحتوي Skeleton قابلًا للفحص.");
  if (animation.targetBoneNames.length === 0) return fail("ملف الحركة لا يستهدف أي عظمة معروفة.");
  const modelNames = new Map(character.boneNames.map((name) => [normalizedBoneName(name), name]));
  const matches = new Map<string, string>();
  const missing: string[] = [];
  for (const sourceName of animation.targetBoneNames) {
    const target = modelNames.get(normalizedBoneName(sourceName));
    if (!target) missing.push(sourceName); else matches.set(sourceName, target);
  }
  if (missing.length) return fail(`عظام الحركة غير موجودة في Rig الشخصية: ${missing.join(", ")}`, [...matches.values()], missing);
  if (animation.parentByBone) {
    for (const [sourceName, sourceParent] of Object.entries(animation.parentByBone)) {
      if (!matches.has(sourceName)) continue;
      if (!sourceParent) continue;
      const expectedParent = modelNames.get(normalizedBoneName(sourceParent));
      if (!expectedParent) return fail(`عظمة الأب ${sourceParent} المطلوبة لبنية ${sourceName} غير موجودة في Rig الشخصية.`, [...matches.values()], [sourceParent]);
      const modelBone = matches.get(sourceName)!;
      const actualParent = character.parentByBone[modelBone];
      if (actualParent !== expectedParent) return fail(`اختلاف بنية الهيكل عند العظمة ${sourceName}: الأب في الشخصية (${actualParent ?? "root"}) لا يطابق الحركة (${sourceParent}).`, [...matches.values()]);
    }
  }
  const absentPivots = (animation.requiredPivots ?? []).filter((pivot) => !availablePivots.includes(pivot));
  if (absentPivots.length) return fail(`نقاط الارتكاز المطلوبة غير موجودة: ${absentPivots.join(", ")}`, [...matches.values()], absentPivots);
  return { compatible: true, reason: "أسماء العظام وبنيتها ونقاط الارتكاز المطلوبة متوافقة مباشرة؛ لا يجري أي retargeting ضمني.", matchedBones: [...matches.values()], missingBones: [], retargetingSupported: false };
}

export function requireSkinnedRig(profile: SkeletonProfile | null, skinnedMeshCount: number, asset: AssetRecord): asserts profile is SkeletonProfile {
  if (!profile || skinnedMeshCount < 1) {
    throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: `expected a real skinned Rig; found ${skinnedMeshCount} skinned meshes and ${profile?.boneNames.length ?? 0} bones`, asset });
  }
}
