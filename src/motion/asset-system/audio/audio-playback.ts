import { Vector3 } from "three";
import type { AudioAssetLease, AudioPlayOptions } from "./types";
import { AssetError } from "../asset-errors";

export type AudioPlaybackState = "scheduled" | "playing" | "paused" | "stopped" | "ended";

/** One WebAudio source. Every start creates a fresh one-shot source; buffers stay leased until ended/stopped. */
export class AudioPlayback {
  readonly id: string;
  readonly assetId: string;
  readonly priority: number;
  readonly gainNode: GainNode;
  readonly pannerNode: PannerNode | null;
  readonly stereoPanner: StereoPannerNode | null;
  private stateValue: AudioPlaybackState = "scheduled";
  get state(): AudioPlaybackState {
    if (this.stateValue === "scheduled" && this.context.currentTime >= this.scheduledAt) this.stateValue = "playing";
    return this.stateValue;
  }
  private set state(value: AudioPlaybackState) { this.stateValue = value; }
  private source: AudioBufferSourceNode | null = null;
  private offset = 0;
  private startedAt = 0;
  private scheduledAt = 0;
  private desiredVolume: number;
  private playbackRate: number;
  private isLooping: boolean;
  private stopExpected = false;
  private finalized = false;
  private stopAt: number | null;
  private optionsFadeOut: number;
  private fadeInStart = 0;
  private fadeInEnd = 0;
  private follow: import("three").Object3D | undefined;
  private staticPosition: [number, number, number] | undefined;
  private readonly onFinish: (playback: AudioPlayback) => void;

  constructor(
    readonly context: AudioContext,
    private readonly lease: AudioAssetLease,
    destination: AudioNode,
    options: AudioPlayOptions,
    onFinish: (playback: AudioPlayback) => void,
  ) {
    this.id = `${lease.asset.id}:${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`}`;
    this.assetId = lease.asset.id;
    this.priority = options.priority ?? 0;
    this.desiredVolume = Math.max(0, Math.min(1, options.volume ?? 1));
    this.playbackRate = Math.max(0.01, Math.min(4, options.playbackRate ?? 1));
    this.isLooping = options.loop ?? false;
    this.stopAt = options.stopAt ?? null;
    this.optionsFadeOut = Math.max(0, options.fadeOut ?? 0);
    this.follow = options.spatial?.follow;
    this.staticPosition = options.spatial?.position;
    this.onFinish = onFinish;
    this.gainNode = context.createGain();
    this.pannerNode = options.spatial ? context.createPanner() : null;
    this.stereoPanner = options.spatial ? null : context.createStereoPanner();
    if (this.pannerNode) {
      this.pannerNode.panningModel = options.spatial?.panningModel ?? "HRTF";
      this.pannerNode.distanceModel = "inverse";
      this.pannerNode.refDistance = Math.max(0.01, options.spatial?.refDistance ?? 1);
      this.pannerNode.maxDistance = Math.max(this.pannerNode.refDistance, options.spatial?.maxDistance ?? 30);
      this.pannerNode.rolloffFactor = Math.max(0, options.spatial?.rolloffFactor ?? 1);
      this.gainNode.connect(this.pannerNode);
      this.pannerNode.connect(destination);
      this.updateSpatial();
    } else if (this.stereoPanner) {
      this.stereoPanner.pan.value = Math.max(-1, Math.min(1, options.pan ?? 0));
      this.gainNode.connect(this.stereoPanner);
      this.stereoPanner.connect(destination);
    } else this.gainNode.connect(destination);
    const startAt = Math.max(context.currentTime, options.startAt ?? context.currentTime);
    this.scheduledAt = startAt;
    this.offset = options.startOffset ?? 0;
    if (!Number.isFinite(this.offset) || this.offset < 0 || this.offset >= lease.buffer.duration) {
      this.finalize("stopped");
      throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: `startOffset ${this.offset} is outside decoded buffer duration ${lease.buffer.duration}`, asset: lease.asset });
    }
    this.startSource(startAt, options.fadeIn ?? 0);
  }

  private startSource(when: number, fadeInSeconds = 0): void {
    if (this.finalized) return;
    const source = this.context.createBufferSource();
    source.buffer = this.lease.buffer;
    source.loop = this.isLooping;
    source.playbackRate.value = this.playbackRate;
    source.connect(this.gainNode);
    source.onended = () => {
      if (this.stopExpected || this.finalized || this.source !== source) return;
      this.finalize("ended");
    };
    this.source = source;
    this.startedAt = when;
    this.state = when > this.context.currentTime ? "scheduled" : "playing";
    const now = this.context.currentTime;
    this.gainNode.gain.cancelScheduledValues(now);
    this.fadeInStart = Math.max(now, when);
    this.fadeInEnd = this.fadeInStart + Math.max(0, fadeInSeconds);
    if (fadeInSeconds > 0) {
      this.gainNode.gain.setValueAtTime(0, this.fadeInStart);
      this.gainNode.gain.linearRampToValueAtTime(this.desiredVolume, this.fadeInEnd);
    } else this.gainNode.gain.setValueAtTime(this.desiredVolume, this.fadeInStart);
    source.start(when, this.offset);
    if (this.stopAt !== null) this.scheduleStopAt(this.stopAt, this.optionsFadeOut);
  }

  get currentTime(): number {
    if (this.state === "paused" || this.state === "stopped" || this.state === "ended") return this.offset;
    if (this.state === "scheduled" && this.context.currentTime >= this.scheduledAt) this.state = "playing";
    if (this.context.currentTime <= this.startedAt) return this.offset;
    const elapsed = (this.context.currentTime - this.startedAt) * this.playbackRate;
    const value = this.offset + elapsed;
    return this.isLooping ? value % this.lease.buffer.duration : Math.min(value, this.lease.buffer.duration);
  }
  get volume(): number { return this.desiredVolume; }
  get looping(): boolean { return this.isLooping; }

  setVolume(value: number, rampSeconds = 0): void {
    this.desiredVolume = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
    const now = this.context.currentTime;
    this.gainNode.gain.cancelScheduledValues(now);
    this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, now);
    if (rampSeconds > 0) this.gainNode.gain.linearRampToValueAtTime(this.desiredVolume, now + rampSeconds);
    else this.gainNode.gain.setValueAtTime(this.desiredVolume, now);
  }
  setPan(value: number): void {
    const pan = Math.max(-1, Math.min(1, Number.isFinite(value) ? value : 0));
    if (this.stereoPanner) this.stereoPanner.pan.setValueAtTime(pan, this.context.currentTime);
  }
  setPlaybackRate(value: number): void {
    this.playbackRate = Math.max(0.01, Math.min(4, Number.isFinite(value) ? value : 1));
    if (this.source) this.source.playbackRate.setValueAtTime(this.playbackRate, this.context.currentTime);
  }
  updateSpatial(): void {
    if (!this.pannerNode) return;
    const position = this.follow ? (() => {
      this.follow!.updateWorldMatrix(true, false);
      const point = this.follow!.getWorldPosition(new Vector3());
      return [point.x, point.y, point.z] as [number, number, number];
    })() : this.staticPosition;
    if (!position) return;
    const [x, y, z] = position;
    const panner = this.pannerNode;
    if (panner.positionX) {
      panner.positionX.setValueAtTime(x, this.context.currentTime);
      panner.positionY.setValueAtTime(y, this.context.currentTime);
      panner.positionZ.setValueAtTime(z, this.context.currentTime);
    } else panner.setPosition(x, y, z);
  }
  pause(): void {
    if (this.state !== "playing" && this.state !== "scheduled") return;
    if (this.state === "playing") this.offset = this.currentTime;
    this.stopExpected = true;
    try { this.source?.stop(); } catch { /* already stopped */ }
    this.source?.disconnect();
    this.source = null;
    this.stopExpected = false;
    this.state = "paused";
  }
  resume(): void {
    if (this.state !== "paused") return;
    this.startSource(this.context.currentTime, 0);
  }
  seek(offset: number): void {
    if (!Number.isFinite(offset) || offset < 0 || offset >= this.lease.buffer.duration) throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: "seek offset is outside the audio buffer", asset: this.lease.asset });
    const resume = this.state === "playing" || this.state === "scheduled";
    this.pause();
    this.offset = offset;
    if (resume) this.startSource(this.context.currentTime, 0);
  }
  stop(fadeSeconds = 0): void {
    if (this.finalized) return;
    if (fadeSeconds <= 0 || !this.source) { this.finalize("stopped"); return; }
    this.scheduleStopAt(this.context.currentTime + fadeSeconds, fadeSeconds);
  }
  private scheduleStopAt(absoluteTime: number, fadeSeconds: number): void {
    if (!this.source) return;
    this.stopAt = absoluteTime;
    const now = this.context.currentTime;
    const actualFade = Math.min(Math.max(0, fadeSeconds), Math.max(0, absoluteTime - Math.max(now, this.startedAt)));
    if (actualFade > 0) {
      const fadeStart = Math.max(now, absoluteTime - actualFade);
      const gainAtFadeStart = fadeStart <= this.fadeInStart ? 0
        : fadeStart < this.fadeInEnd && this.fadeInEnd > this.fadeInStart
          ? this.desiredVolume * ((fadeStart - this.fadeInStart) / (this.fadeInEnd - this.fadeInStart))
          : this.desiredVolume;
      this.gainNode.gain.cancelScheduledValues(fadeStart);
      this.gainNode.gain.setValueAtTime(gainAtFadeStart, fadeStart);
      this.gainNode.gain.linearRampToValueAtTime(0, absoluteTime);
    }
    try { this.source.stop(Math.max(now, absoluteTime)); } catch { this.finalize("stopped"); }
  }
  private finalize(state: "stopped" | "ended"): void {
    if (this.finalized) return;
    this.finalized = true;
    this.state = state;
    this.stopExpected = true;
    try { this.source?.stop(); } catch { /* already stopped */ }
    this.source?.disconnect();
    this.gainNode.disconnect();
    this.pannerNode?.disconnect();
    this.stereoPanner?.disconnect();
    this.source = null;
    this.lease.release();
    this.onFinish(this);
    this.stopExpected = false;
  }
}

