import type { Film, Sound } from "./model";
export class SoundBed {
  ctx: AudioContext;
  master: GainNode;
  capture: MediaStreamAudioDestinationNode;
  private sources: AudioBufferSourceNode[] = [];
  private buffers = new Map<Sound, AudioBuffer>();
  private task: Promise<void> | null = null;
  constructor(monitor = true) {
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.75;
    this.capture = this.ctx.createMediaStreamDestination();
    this.master.connect(this.capture);
    if (monitor) this.master.connect(this.ctx.destination);
  }
  async prepare() {
    await this.ctx.resume();
    if (!this.task)
      this.task = Promise.all(
        (["wind", "score"] as const).map(async (key) => {
          const r = await fetch("/sound/" + key + ".wav");
          if (!r.ok) throw Error("تعذّر تحميل الصوت");
          this.buffers.set(
            key,
            await this.ctx.decodeAudioData(await r.arrayBuffer()),
          );
        }),
      )
        .then(() => {})
        .catch((e) => {
          this.task = null;
          throw e;
        });
    await this.task;
  }
  play(film: Film, offset: number) {
    this.stop();
    const base = this.ctx.currentTime;
    let start = 0;
    for (const shot of film.shots) {
      const end = start + shot.duration;
      if (end > offset && shot.sound !== "silence") {
        const buffer = this.buffers.get(shot.sound);
        if (buffer) {
          const when = base + Math.max(0, start - offset),
            local = Math.max(0, offset - start),
            remain = shot.duration - local,
            level = shot.volume;
          const g = this.ctx.createGain(),
            src = this.ctx.createBufferSource();
          src.buffer = buffer;
          src.loop = true;
          g.gain.setValueAtTime(0, when);
          g.gain.linearRampToValueAtTime(
            level,
            when + Math.min(0.25, remain * 0.18),
          );
          g.gain.setValueAtTime(
            level,
            when + remain - Math.min(0.5, remain * 0.25),
          );
          g.gain.linearRampToValueAtTime(0, when + remain);
          src.connect(g);
          g.connect(this.master);
          src.start(when, local % buffer.duration);
          src.stop(when + remain);
          src.onended = () => {
            src.disconnect();
            g.disconnect();
          };
          this.sources.push(src);
        }
      }
      start = end;
    }
  }
  mute(on: boolean) {
    this.master.gain.setTargetAtTime(
      on ? 0 : 0.75,
      this.ctx.currentTime,
      0.012,
    );
  }
  stop() {
    this.sources.forEach((s) => {
      try {
        s.stop();
      } catch {}
    });
    this.sources = [];
  }
  dispose() {
    this.stop();
    this.master.disconnect();
    this.capture.stream.getTracks().forEach((t) => t.stop());
    if (this.ctx.state !== "closed") void this.ctx.close();
  }
}
