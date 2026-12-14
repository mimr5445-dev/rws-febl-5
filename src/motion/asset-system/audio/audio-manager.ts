import { Vector3 } from "three";
import { AssetError } from "../asset-errors";
import type { MusicTrackId } from "../../config/audio";
import { AudioLoader } from "./audio-loader";
import { AudioMixer } from "./audio-mixer";
import { AudioPlayback } from "./audio-playback";
import type { AudioAssetSource, AudioBusId, AudioPlayOptions } from "./types";
import type { AssetLoader as CentralAssetLoader } from "../asset-loader";

const SFX_IDS = ["footstep", "footstep_run", "punch", "kick", "gunshot", "gunshot_heavy", "cannon", "missile", "explosion", "glass", "recoil", "flare"] as const;
const AUDIO_TYPES: Record<AudioBusId, "music" | "sfx" | "voice" | "ambience"> = {
  music: "music", sfx: "sfx", voice: "voice", ambience: "ambience",
};
export type SfxAssetId = (typeof SFX_IDS)[number];

export interface AudioHandle {
  readonly playback: AudioPlayback;
  readonly assetId: string;
  readonly bus: AudioBusId;
  stop(fadeSeconds?: number): void;
  pause(): void;
  resume(): void;
  setVolume(value: number, rampSeconds?: number): void;
  setPan(value: number): void;
  setPlaybackRate(value: number): void;
  updateSpatial(): void;
}

/** Strict real-file playback. It never synthesizes substitutes when lookup, decode or playback fails. */
export class AudioManager {
  private contextValue: AudioContext | null = null;
  private mixerValue: AudioMixer | null = null;
  private recordDestination: MediaStreamAudioDestinationNode | null = null;
  private active = new Set<AudioPlayback>();
  private disposed = false;
  constructor(
    private readonly assets: AudioAssetSource,
    private readonly options: { contextFactory?: () => AudioContext; maxVoices?: number; recordAudio?: boolean } = {},
  ) {}

  get context(): AudioContext { return this.ensureContext(); }
  get mixer(): AudioMixer { this.ensureContext(); return this.mixerValue!; }
  get activeVoiceCount(): number { return this.active.size; }
  get cachedAudioAssetCount(): number { return this.assets instanceof AudioLoader ? this.assets.activeAssetCount : -1; }
  getRecordStream(): MediaStream | null { this.ensureContext(); return this.recordDestination?.stream ?? null; }

  private ensureContext(): AudioContext {
    if (this.disposed) throw new AssetError({ code: "ASSET_LOAD_FAILED", reason: "AudioManager is disposed" });
    if (this.contextValue) return this.contextValue;
    let context: AudioContext;
    try {
      if (this.options.contextFactory) context = this.options.contextFactory();
      else {
        const Ctx = globalThis.AudioContext;
        if (!Ctx) throw new Error("Web Audio API is unavailable in this runtime");
        context = new Ctx();
      }
    } catch (cause) { throw new AssetError({ code: "ASSET_LOAD_FAILED", reason: "could not create Web Audio context", cause }); }
    this.contextValue = context;
    this.recordDestination = this.options.recordAudio ? context.createMediaStreamDestination() : null;
    this.mixerValue = new AudioMixer(context, this.recordDestination ?? undefined);
    return context;
  }

  async unlock(): Promise<void> {
    const context = this.ensureContext();
    if (context.state === "suspended") {
      try { await context.resume(); }
      catch (cause) { throw new AssetError({ code: "ASSET_LOAD_FAILED", reason: "audio context resume was blocked; call unlock from a user gesture", cause }); }
    }
  }

  setMasterVolume(value: number, rampSeconds = 0): void { this.mixer.setMasterVolume(value, rampSeconds); }
  setBusVolume(bus: AudioBusId, value: number, rampSeconds = 0): void { this.mixer.setBusVolume(bus, value, rampSeconds); }

  private makeRoom(priority: number): void {
    const limit = Math.max(1, this.options.maxVoices ?? 32);
    if (this.active.size < limit) return;
    const victim = [...this.active].sort((a, b) => a.priority - b.priority)[0];
    if (!victim || victim.priority >= priority) throw new AssetError({ code: "ASSET_LOAD_FAILED", reason: `audio voice limit (${limit}) reached; lower-priority sound rejected` });
    victim.stop(0);
  }

  async playAudio(id: string, bus: AudioBusId, options: AudioPlayOptions = {}): Promise<AudioHandle> {
    const lease = await this.assets.acquire(id, AUDIO_TYPES[bus]);
    try {
      const context = this.ensureContext();
      if (context.state === "suspended") await this.unlock();
      const priority = options.priority ?? ({ music: 8, sfx: 3, voice: 7, ambience: 1 } as const)[bus];
      this.makeRoom(priority);
      const playback = new AudioPlayback(context, lease, this.mixer.bus(bus), { ...options, priority }, (ended) => this.active.delete(ended));
      this.active.add(playback);
      const handle: AudioHandle = {
        playback, assetId: id, bus,
        stop: (fade) => playback.stop(fade), pause: () => playback.pause(), resume: () => playback.resume(),
        setVolume: (value, ramp) => playback.setVolume(value, ramp), setPan: (value) => playback.setPan(value),
        setPlaybackRate: (value) => playback.setPlaybackRate(value), updateSpatial: () => playback.updateSpatial(),
      };
      return handle;
    } catch (error) { lease.release(); throw error; }
  }

  updateSpatialSources(): void { for (const playback of this.active) playback.updateSpatial(); }
  setListenerTransform(position: Vector3, forward = new Vector3(0, 0, -1), up = new Vector3(0, 1, 0)): void {
    const listener = this.ensureContext().listener;
    const now = this.contextValue!.currentTime;
    const set = (param: AudioParam | undefined, value: number) => param?.setValueAtTime(value, now);
    if (listener.positionX) {
      set(listener.positionX, position.x); set(listener.positionY, position.y); set(listener.positionZ, position.z);
      set(listener.forwardX, forward.x); set(listener.forwardY, forward.y); set(listener.forwardZ, forward.z);
      set(listener.upX, up.x); set(listener.upY, up.y); set(listener.upZ, up.z);
    } else {
      listener.setPosition(position.x, position.y, position.z);
      listener.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
    }
  }

  stopAll(fadeSeconds = 0): void { for (const playback of [...this.active]) playback.stop(fadeSeconds); }
  pauseAll(): void { for (const playback of this.active) playback.pause(); }
  resumeAll(): void { for (const playback of this.active) playback.resume(); }
  async dispose(): Promise<void> {
    if (this.disposed) return;
    this.disposed = true;
    for (const playback of [...this.active]) playback.stop(0);
    this.active.clear();
    this.mixerValue?.dispose();
    if (this.contextValue && this.contextValue.state !== "closed") await this.contextValue.close();
    this.contextValue = null; this.mixerValue = null;
  }
}

export class MusicManager {
  private current: AudioHandle | null = null;
  private currentTrack: string | null = null;
  constructor(private readonly audio: AudioManager) {}
  async play(track: MusicTrackId, options: Omit<AudioPlayOptions, "loop"> & { crossfade?: number } = {}): Promise<AudioHandle | null> {
    if (track === "silence") { this.stop(options.crossfade ?? 0.25); return null; }
    if (this.currentTrack === track && this.current) { this.current.setVolume(options.volume ?? 1, options.fadeIn ?? 0.15); return this.current; }
    const next = await this.audio.playAudio(track, "music", { ...options, loop: true, fadeIn: options.fadeIn ?? options.crossfade ?? 0.5 });
    this.current?.stop(options.crossfade ?? 0.5);
    this.current = next; this.currentTrack = track;
    return next;
  }
  stop(fadeSeconds = 0.25): void { this.current?.stop(fadeSeconds); this.current = null; this.currentTrack = null; }
  pause(): void { this.current?.pause(); }
  resume(): void { this.current?.resume(); }
  setVolume(value: number, rampSeconds = 0): void { this.current?.setVolume(value, rampSeconds); }
  get activeTrack(): string | null { return this.currentTrack; }
}

export class SFXManager {
  constructor(private readonly audio: AudioManager) {}
  play(id: SfxAssetId, options: AudioPlayOptions = {}): Promise<AudioHandle> {
    if (!SFX_IDS.includes(id)) return Promise.reject(new AssetError({ code: "ASSET_NOT_FOUND", reason: "SFX id is not in the preserved project catalog", asset: { id, type: "sfx" } }));
    return this.audio.playAudio(id, "sfx", { ...options, priority: options.priority ?? 3 });
  }
  playMany(items: { id: SfxAssetId; options?: AudioPlayOptions }[]): Promise<AudioHandle[]> {
    return Promise.all(items.map((item) => this.play(item.id, item.options)));
  }
}

export class VoiceManager {
  constructor(private readonly audio: AudioManager, private readonly resolveCharacter?: (id: string) => import("three").Object3D | undefined) {}
  play(id: string, options: AudioPlayOptions & { characterId?: string } = {}): Promise<AudioHandle> {
    const { characterId, ...playOptions } = options;
    if (characterId) {
      const follow = this.resolveCharacter?.(characterId);
      if (!follow) return Promise.reject(new AssetError({ code: "ASSET_NOT_FOUND", reason: `voice character source "${characterId}" could not be resolved`, asset: { id, type: "voice" } }));
      playOptions.spatial ??= { follow };
    }
    return this.audio.playAudio(id, "voice", playOptions);
  }
}
export class AmbienceManager {
  constructor(private readonly audio: AudioManager) {}
  play(id: string, options: AudioPlayOptions = {}): Promise<AudioHandle> {
    return this.audio.playAudio(id, "ambience", { loop: true, ...options });
  }
}

export function createAudioManagers(assets: Pick<CentralAssetLoader, "load" | "release">, options?: { contextFactory?: () => AudioContext; maxVoices?: number; recordAudio?: boolean; resolveCharacter?: (id: string) => import("three").Object3D | undefined }) {
  const { resolveCharacter, ...managerOptions } = options ?? {};
  const audioLoader = new AudioLoader(assets);
  const audioManager = new AudioManager(audioLoader, managerOptions);
  return { audioLoader, audioManager, musicManager: new MusicManager(audioManager), sfxManager: new SFXManager(audioManager), voiceManager: new VoiceManager(audioManager, resolveCharacter), ambienceManager: new AmbienceManager(audioManager) };
}
