import type { EmotionId } from "../../config/emotions";
import type { CharacterInstance } from "./types";

export type ExpressionResult = { supported: true; shape: string; affectedMeshes: number } | { supported: false; reason: string };

/** Applies only explicitly discovered morph targets; an absent emotion never gets a procedural substitute. */
export class ExpressionManager {
  available(instance: CharacterInstance): string[] { return [...instance.inspection.expressionNames]; }

  apply(instance: CharacterInstance, shapeName: string, weight: number): ExpressionResult {
    const normalizedWeight = Math.max(0, Math.min(1, weight));
    let affectedMeshes = 0;
    instance.root.traverse((node) => {
      const mesh = node as import("three").Mesh & { morphTargetDictionary?: Record<string, number>; morphTargetInfluences?: number[] };
      const index = mesh.morphTargetDictionary?.[shapeName];
      if (index === undefined || !mesh.morphTargetInfluences) return;
      mesh.morphTargetInfluences[index] = normalizedWeight;
      affectedMeshes++;
    });
    if (!affectedMeshes) return { supported: false, reason: `التعبير/Blend Shape "${shapeName}" غير موجود في الشخصية ${instance.inspection.definition.name_ar}.` };
    return { supported: true, shape: shapeName, affectedMeshes };
  }

  setEmotion(instance: CharacterInstance, emotion: EmotionId, weight = 1): ExpressionResult {
    const shape = instance.inspection.definition.emotionMap[emotion];
    if (!shape) return { supported: false, reason: `الشخصية ${instance.inspection.definition.name_ar} لا تعرّف Blend Shape موثقًا للشعور ${emotion}.` };
    return this.apply(instance, shape, weight);
  }
}
