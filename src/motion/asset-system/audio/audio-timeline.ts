import { AssetError } from "../asset-errors";
import { AudioManager, type AudioHandle } from "./audio-manager";
import type { AudioTimelineClip, AudioTimelineResolver } from "./types";

type ScheduledClip = { signature: string; sceneRate: number; handle: AudioHandle };

/** Scene-clock to AudioContext-clock adapter; sync it from the motion engine's timeline tick. */
export class AudioTimeline {
  private clips = new Map<string, ScheduledClip>();
  private resumeOffsets = new Map<string, number>();
  private completed = new Map<string, string>();
  private failed = new Map<string, string>();
  private pending = new Map<string, { signature: string; generation: number }>();
  private desired = new Map<string, string>();
  private generation = 0;
  constructor(private readonly audio: AudioManager, private readonly resolver: AudioTimelineResolver = {}) {}

  async sync(clips: readonly AudioTimelineClip[], sceneTimeSec: number, sceneRate = 1): Promise<{ scheduled: number; failures: { id: string; error: string }[] }> {
    if (!Number.isFinite(sceneTimeSec) || sceneTimeSec < 0 || !Number.isFinite(sceneRate) || sceneRate <= 0) throw new AssetError({ code: "ASSET_SCHEMA_INVALID", reason: "scene time and playback rate must be finite and non-negative/positive" });
    const ids = new Set<string>();
    for (const clip of clips) {
      if (!clip.id || ids.has(clip.id)) throw new AssetError({ code: "ASSET_DUPLICATE_ID", reason: `audio timeline clip id is empty or duplicated: ${clip.id}` });
      ids.add(clip.id);
      if (!clip.assetId || !Number.isFinite(clip.startTime) || !Number.isFinite(clip.endTime) || clip.startTime < 0 || clip.endTime <= clip.startTime) {
        throw new AssetError({ code: "ASSET_SCHEMA_INVALID", reason: `audio timeline clip ${clip.id} requires an asset and a positive [startTime, endTime] range` });
      }
    }
    const generation = this.generation;
    this.desired = new Map(clips.map((clip) => [clip.id, JSON.stringify(clip)]));
    for (const [id, old] of this.clips) {
      const clip = clips.find((item) => item.id === id);
      const signature = clip ? JSON.stringify(clip) : "";
      if (old.handle.playback.state === "ended" || old.handle.playback.state === "stopped") {
        this.completed.set(id, old.signature);
        this.clips.delete(id);
      } else if (!clip || old.signature !== signature) {
        old.handle.stop(clip?.fadeOut ?? 0.05);
        this.clips.delete(id);
        this.resumeOffsets.delete(id);
        this.completed.delete(id);
        this.failed.delete(id);
      } else if (old.sceneRate !== sceneRate) {
        this.resumeOffsets.set(id, old.handle.playback.currentTime);
        old.handle.stop(0);
        this.clips.delete(id);
        this.completed.delete(id);
      }
    }
    for (const id of [...this.completed.keys(), ...this.failed.keys()]) {
      const clip = clips.find((item) => item.id === id);
      const signature = clip ? JSON.stringify(clip) : "";
      if (!clip || (this.completed.has(id) && this.completed.get(id) !== signature) || (this.failed.has(id) && this.failed.get(id) !== signature)) {
        this.completed.delete(id); this.failed.delete(id);
      }
    }
    let scheduled = 0;
    const failures: { id: string; error: string }[] = [];
    for (const clip of clips) {
      const signature = JSON.stringify(clip);
      const pending = this.pending.get(clip.id);
      if (this.clips.has(clip.id) || (pending?.signature === signature && pending.generation === generation) || this.completed.get(clip.id) === signature || this.failed.get(clip.id) === signature || clip.endTime <= sceneTimeSec) continue;
      const context = this.audio.context;
      const lateBy = Math.max(0, sceneTimeSec - clip.startTime);
      const rate = clip.playbackRate ?? 1;
      const remainingFadeIn = clip.fadeIn === undefined ? undefined : Math.max(0, clip.fadeIn - lateBy) / sceneRate;
      const sourceOffset = this.resumeOffsets.get(clip.id) ?? ((clip.startOffset ?? 0) + lateBy * rate);
      const stopAt = context.currentTime + (clip.endTime - sceneTimeSec) / sceneRate;
      const characterSource = clip.characterId ? this.resolver.resolveCharacter?.(clip.characterId) : undefined;
      if (clip.characterId && !characterSource) {
        failures.push({ id: clip.id, error: `character source "${clip.characterId}" is unavailable` });
        this.failed.set(clip.id, signature);
        continue;
      }
      const spatial = characterSource
        ? { follow: characterSource, ...(clip.maxDistance !== undefined ? { maxDistance: clip.maxDistance } : {}), ...(clip.refDistance !== undefined ? { refDistance: clip.refDistance } : {}) }
        : clip.position ? { position: clip.position, ...(clip.maxDistance !== undefined ? { maxDistance: clip.maxDistance } : {}), ...(clip.refDistance !== undefined ? { refDistance: clip.refDistance } : {}) } : undefined;
      const token = { signature, generation };
      this.pending.set(clip.id, token);
      try {
        const handle = await this.audio.playAudio(clip.assetId, clip.bus, {
          volume: clip.volume,
          loop: clip.loop,
          priority: clip.priority,
          playbackRate: rate * sceneRate,
          startOffset: sourceOffset,
          startAt: context.currentTime + Math.max(0, clip.startTime - sceneTimeSec) / sceneRate,
          stopAt,
          fadeIn: remainingFadeIn,
          fadeOut: clip.fadeOut === undefined ? undefined : clip.fadeOut / sceneRate,
          ...(spatial ? { spatial } : {}),
        });
        if (generation !== this.generation || this.desired.get(clip.id) !== signature) { handle.stop(0); continue; }
        this.clips.set(clip.id, { signature, sceneRate, handle });
        this.resumeOffsets.delete(clip.id);
        this.failed.delete(clip.id);
        scheduled++;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        failures.push({ id: clip.id, error: message });
        if (generation === this.generation && this.desired.get(clip.id) === signature) this.failed.set(clip.id, signature);
      } finally {
        if (this.pending.get(clip.id) === token) this.pending.delete(clip.id);
      }
    }
    return { scheduled, failures };
  }

  async seek(clips: readonly AudioTimelineClip[], sceneTimeSec: number, sceneRate = 1): Promise<{ scheduled: number; failures: { id: string; error: string }[] }> {
    this.stopAll(0);
    return this.sync(clips, sceneTimeSec, sceneRate);
  }
  pause(): void { for (const clip of this.clips.values()) clip.handle.pause(); }
  resume(): void { for (const clip of this.clips.values()) clip.handle.resume(); }
  stopAll(fadeSeconds = 0): void {
    this.generation++;
    for (const clip of this.clips.values()) clip.handle.stop(fadeSeconds);
    this.clips.clear(); this.pending.clear(); this.desired.clear();
    this.completed.clear(); this.failed.clear();
  }
  dispose(): void { this.stopAll(0); }
  get activeClipCount(): number { return this.clips.size; }
}
