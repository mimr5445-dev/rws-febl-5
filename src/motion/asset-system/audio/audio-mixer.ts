import type { AudioBusId } from "./types";

const clamp = (value: number) => Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
const BUS_IDS: AudioBusId[] = ["music", "sfx", "voice", "ambience"];

/** Four independent stem buses feed one master gain, then the context destination. */
export class AudioMixer {
  readonly master: GainNode;
  private buses: Record<AudioBusId, GainNode>;
  private busVolumes: Record<AudioBusId, number> = { music: 1, sfx: 1, voice: 1, ambience: 1 };
  private masterVolume = 1;
  constructor(readonly context: AudioContext, recordDestination?: MediaStreamAudioDestinationNode) {
    this.master = context.createGain();
    this.buses = Object.fromEntries(BUS_IDS.map((id) => {
      const gain = context.createGain();
      gain.gain.value = this.busVolumes[id];
      gain.connect(this.master);
      return [id, gain];
    })) as Record<AudioBusId, GainNode>;
    this.master.gain.value = 1;
    this.master.connect(context.destination);
    if (recordDestination) this.master.connect(recordDestination);
  }
  bus(id: AudioBusId): GainNode { return this.buses[id]; }
  setMasterVolume(value: number, rampSeconds = 0): void {
    this.masterVolume = clamp(value);
    this.setParam(this.master.gain, this.masterVolume, rampSeconds);
  }
  getMasterVolume(): number { return this.masterVolume; }
  setBusVolume(id: AudioBusId, value: number, rampSeconds = 0): void {
    this.busVolumes[id] = clamp(value);
    this.setParam(this.buses[id].gain, this.busVolumes[id], rampSeconds);
  }
  getBusVolume(id: AudioBusId): number { return this.busVolumes[id]; }
  private setParam(param: AudioParam, value: number, rampSeconds: number): void {
    const now = this.context.currentTime;
    param.cancelScheduledValues(now);
    param.setValueAtTime(param.value, now);
    if (rampSeconds > 0) param.linearRampToValueAtTime(value, now + rampSeconds);
    else param.setValueAtTime(value, now);
  }
  dispose(): void {
    for (const id of BUS_IDS) this.buses[id].disconnect();
    this.master.disconnect();
  }
}
