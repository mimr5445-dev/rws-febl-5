// صوت حي يُولَّد داخل المحرك — لا ملفات خارجية متأخرة عن الصورة.
// كل حدث صوتي يبدأ مع علامته الزمنية.

export class AudioKit {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private windGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private tensionGain: GainNode | null = null;
  private tensionTimer: number | null = null;

  private ensure(): AudioContext {
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  private out(): GainNode {
    this.ensure();
    return this.master!;
  }

  private noiseBuffer(length = 2): AudioBuffer {
    const ctx = this.ensure();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 1234567;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < data.length; i += 1) data[i] = rand() * 2 - 1;
    return buffer;
  }

  cannon(gain = 0.95) {
    const ctx = this.ensure();
    const t = ctx.currentTime;
    const out = this.out();

    const thump = ctx.createOscillator();
    thump.type = "sine";
    thump.frequency.setValueAtTime(72, t);
    thump.frequency.exponentialRampToValueAtTime(38, t + 0.5);
    const thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(0.0001, t);
    thumpGain.gain.exponentialRampToValueAtTime(gain, t + 0.015);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
    thump.connect(thumpGain).connect(out);
    thump.start(t);
    thump.stop(t + 0.7);

    const crack = ctx.createBufferSource();
    crack.buffer = this.noiseBuffer(0.6);
    const crackFilter = ctx.createBiquadFilter();
    crackFilter.type = "bandpass";
    crackFilter.frequency.setValueAtTime(900, t);
    crackFilter.frequency.exponentialRampToValueAtTime(120, t + 0.5);
    crackFilter.Q.value = 0.8;
    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(gain * 0.9, t);
    crackGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    crack.connect(crackFilter).connect(crackGain).connect(out);
    crack.start(t);
    crack.stop(t + 0.6);
  }

  impact(gain = 0.8) {
    const ctx = this.ensure();
    const t = ctx.currentTime;
    const out = this.out();

    const boom = ctx.createOscillator();
    boom.type = "sine";
    boom.frequency.setValueAtTime(46, t);
    boom.frequency.exponentialRampToValueAtTime(28, t + 1.1);
    const boomGain = ctx.createGain();
    boomGain.gain.setValueAtTime(0.0001, t);
    boomGain.gain.exponentialRampToValueAtTime(gain, t + 0.03);
    boomGain.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
    boom.connect(boomGain).connect(out);
    boom.start(t);
    boom.stop(t + 1.35);

    const debris = ctx.createBufferSource();
    debris.buffer = this.noiseBuffer(1.4);
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.setValueAtTime(420, t);
    lowpass.frequency.exponentialRampToValueAtTime(70, t + 1.3);
    const debrisGain = ctx.createGain();
    debrisGain.gain.setValueAtTime(gain * 0.75, t + 0.05);
    debrisGain.gain.exponentialRampToValueAtTime(0.0001, t + 1.35);
    debris.connect(lowpass).connect(debrisGain).connect(out);
    debris.start(t);
    debris.stop(t + 1.4);
  }

  distantBoom(gain = 0.45) {
    const ctx = this.ensure();
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(36, t);
    osc.frequency.exponentialRampToValueAtTime(24, t + 2);
    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(0.0001, t);
    gainNode.gain.exponentialRampToValueAtTime(gain, t + 0.4);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    osc.connect(gainNode).connect(this.out());
    osc.start(t);
    osc.stop(t + 2.5);
  }

  startWind(gain = 0.38) {
    const ctx = this.ensure();
    if (this.windGain) return;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer(3);
    source.loop = true;
    const bandpass = ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.value = 480;
    bandpass.Q.value = 0.45;
    const gainNode = ctx.createGain();
    gainNode.gain.value = 0.0001;
    gainNode.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + 1.2);
    source.connect(bandpass).connect(gainNode).connect(this.out());
    source.start();
    this.windGain = gainNode;
  }

  startEngine(gain = 0.42) {
    const ctx = this.ensure();
    if (this.engineGain) return;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = 58;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 13;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 8;
    lfo.connect(lfoGain).connect(osc.frequency);
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.value = 220;
    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(0.0001, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + 0.8);
    osc.connect(lowpass).connect(gainNode).connect(this.out());
    osc.start();
    lfo.start();
    this.engineGain = gainNode;
  }

  startTension(gain = 0.5, fadeIn = 1.5) {
    const ctx = this.ensure();
    if (this.tensionGain) return;
    const t = ctx.currentTime;
    const out = this.out();
    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(0.0001, t);
    gainNode.gain.exponentialRampToValueAtTime(gain, t + Math.max(0.2, fadeIn));

    const low = ctx.createOscillator();
    low.type = "sine";
    low.frequency.value = 55;
    const fifth = ctx.createOscillator();
    fifth.type = "triangle";
    fifth.frequency.value = 82.4;
    const detune = ctx.createOscillator();
    detune.type = "sine";
    detune.frequency.value = 55.6;
    const fifthGain = ctx.createGain();
    fifthGain.gain.value = 0.35;
    const detuneGain = ctx.createGain();
    detuneGain.gain.value = 0.6;

    low.connect(gainNode);
    fifth.connect(fifthGain).connect(gainNode);
    detune.connect(detuneGain).connect(gainNode);
    gainNode.connect(out);
    low.start();
    fifth.start();
    detune.start();
    this.tensionGain = gainNode;
  }

  stopTension(fadeOut = 1.2) {
    if (!this.ctx || !this.tensionGain) return;
    const t = this.ctx.currentTime;
    this.tensionGain.gain.cancelScheduledValues(t);
    this.tensionGain.gain.setValueAtTime(Math.max(0.0001, this.tensionGain.gain.value), t);
    this.tensionGain.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.2, fadeOut));
    if (this.tensionTimer) window.clearTimeout(this.tensionTimer);
    this.tensionTimer = window.setTimeout(() => {
      this.tensionGain = null;
      this.tensionTimer = null;
    }, (fadeOut + 0.3) * 1000);
  }

  stopAll() {
    this.stopTension(0.4);
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const key of ["windGain", "engineGain"] as const) {
      const gainNode = this[key];
      if (!gainNode) continue;
      gainNode.gain.cancelScheduledValues(t);
      gainNode.gain.setValueAtTime(Math.max(0.0001, gainNode.gain.value), t);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      this[key] = null;
    }
  }
}
