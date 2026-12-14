import * as THREE from "three";
import { AssetError } from "../asset-errors";
import { getCharacterDefinition } from "../characters/registry";
import type { CharacterInstance, SkeletonProfile } from "../characters/types";
import { checkSkeletonCompatibility } from "../characters/rig";
import { AnimationLoader } from "./animation-loader";
import type { LoadedAnimation, PlayAnimationOptions } from "./types";

interface ActiveAnimation {
  loaded: LoadedAnimation;
  action: THREE.AnimationAction;
  endSeconds: number;
  loop: boolean;
}

/** Real-clip playback with strict rig checks; no procedural clips or retargeting are generated. */
export class AnimationManager {
  private readonly mixer: THREE.AnimationMixer;
  private readonly root: THREE.Object3D;
  private current: ActiveAnimation | null = null;
  private paused = false;

  constructor(private readonly character: CharacterInstance, private readonly loader: AnimationLoader) {
    this.root = character.root;
    this.mixer = new THREE.AnimationMixer(this.root);
  }

  get currentAnimationId(): string | null { return this.current?.loaded.definition.id ?? null; }

  async play(id: string, options: PlayAnimationOptions = {}) {
    const loaded = await this.loader.load(id);
    const compatibility = checkSkeletonCompatibility(
      this.character.inspection.skeleton,
      loaded.requirement,
      this.character.inspection.pivotNames,
    );
    if (!compatibility.compatible) {
      throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: `الحركة ${loaded.definition.name_ar} مرفوضة للشخصية ${this.character.inspection.definition.name_ar}: ${compatibility.reason}`, asset: loaded.asset });
    }
    const speed = options.speed ?? 1;
    const weight = options.weight ?? 1;
    const fade = options.fadeSeconds ?? 0.2;
    const start = options.startSeconds ?? 0;
    const end = options.endSeconds ?? loaded.clip.duration;
    const loop = options.loop ?? false;
    const repetitions = options.repetitions;
    if (![speed, weight, fade, start, end].every(Number.isFinite) || speed <= 0 || weight < 0 || weight > 1 || fade < 0 || start < 0 || end <= start || end > loaded.clip.duration || (repetitions !== undefined && (!Number.isInteger(repetitions) || repetitions < 1)) || (loop && (start > 0 || end < loaded.clip.duration))) {
      throw new AssetError({ code: "ASSET_SCHEMA_INVALID", reason: `invalid playback range/options for clip duration ${loaded.clip.duration}`, asset: loaded.asset });
    }

    const action = this.mixer.clipAction(loaded.clip);
    action.reset();
    action.enabled = true;
    action.paused = false;
    action.time = start;
    action.timeScale = speed;
    action.setEffectiveWeight(weight);
    action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Math.max(1, options.repetitions ?? Infinity) : 1);
    action.clampWhenFinished = !loop;
    action.play();
    if (this.current) {
      if (fade > 0) this.current.action.crossFadeTo(action, fade, false);
      else this.current.action.stop();
    } else if (fade > 0) action.fadeIn(fade);
    this.current = { loaded, action, endSeconds: end, loop };
    this.paused = false;
    return { animationId: id, clipName: loaded.clip.name, duration: loaded.clip.duration, compatibility };
  }

  update(deltaSeconds: number): void {
    if (this.paused || !Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return;
    this.mixer.update(deltaSeconds);
    if (this.current && !this.current.loop && this.current.action.time >= this.current.endSeconds) {
      this.current.action.time = this.current.endSeconds;
      this.current.action.paused = true;
      this.paused = true;
    }
  }

  pause(): void { if (this.current) { this.current.action.paused = true; this.paused = true; } }
  resume(): void { if (this.current) { this.current.action.paused = false; this.paused = false; } }

  stop(fadeSeconds = 0): void {
    if (!this.current) return;
    if (fadeSeconds > 0) this.current.action.fadeOut(fadeSeconds);
    else this.current.action.stop();
    this.current = null;
    this.paused = false;
  }

  setSpeed(speed: number): void {
    if (!this.current || !Number.isFinite(speed) || speed <= 0) throw new AssetError({ code: "ASSET_SCHEMA_INVALID", reason: "animation speed must be positive and a clip must be active" });
    this.current.action.timeScale = speed;
  }

  setWeight(weight: number): void {
    if (!this.current || !Number.isFinite(weight) || weight < 0 || weight > 1) throw new AssetError({ code: "ASSET_SCHEMA_INVALID", reason: "animation weight must be between 0 and 1 and a clip must be active" });
    this.current.action.setEffectiveWeight(weight);
  }

  seek(seconds: number): void {
    if (!this.current || !Number.isFinite(seconds) || seconds < 0 || seconds > this.current.loaded.clip.duration) throw new AssetError({ code: "ASSET_SCHEMA_INVALID", reason: "seek time is outside the active clip" });
    this.current.action.time = seconds;
  }

  dispose(): void {
    this.stop();
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
  }
}

/** Simple adapter for callers that have a rig profile but no full scene instance. */
export function assertAnimationCompatible(characterId: string, rig: SkeletonProfile | null, animation: LoadedAnimation, pivots: readonly string[] = []) {
  const result = checkSkeletonCompatibility(rig, animation.requirement, pivots);
  if (!result.compatible) {
    const character = getCharacterDefinition(characterId);
    throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: `الحركة ${animation.definition.name_ar} غير متوافقة مع ${character?.name_ar ?? characterId}: ${result.reason}`, asset: animation.asset });
  }
  return result;
}
