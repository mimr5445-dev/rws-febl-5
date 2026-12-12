// Original, seeded procedural audio beds. Regenerate: node scripts/build-sound.mjs
import { mkdirSync, writeFileSync } from "node:fs";
mkdirSync("public/sound", { recursive: true });
const rate = 22050;
const seconds = 12;
const len = rate * seconds;
let state = 4241;
const rand = () => {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return state / 4294967296;
};
const recipes = {
  wind: { wind: 2.4, pad: 0.25, note: 0 },
  score: { wind: 0.55, pad: 1, note: 1 },
  rain: { wind: 0.9, pad: 0, note: 0, rain: 1 },
  crowd: { wind: 0.8, pad: 0.1, note: 0, crowd: 1 },
  drums: { wind: 0.2, pad: 0.18, note: 0, drums: 1 },
  night: { wind: 0.35, pad: 0.15, note: 0, night: 1 },
};
for (const [name, r] of Object.entries(recipes)) {
  const out = Buffer.alloc(44 + len * 2);
  out.write("RIFF");
  out.writeUInt32LE(len * 2 + 36, 4);
  out.write("WAVEfmt ", 8);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(1, 22);
  out.writeUInt32LE(rate, 24);
  out.writeUInt32LE(rate * 2, 28);
  out.writeUInt16LE(2, 32);
  out.writeUInt16LE(16, 34);
  out.write("data", 36);
  out.writeUInt32LE(len * 2, 40);
  let low = 0;
  let slow = 0;
  let brown = 0;
  for (let i = 0; i < len; i += 1) {
    const t = i / rate;
    low = low * 0.955 + (rand() - 0.5) * 0.045;
    slow = slow * 0.992 + low * 0.008;
    brown = brown * 0.997 + low * 0.03;
    const wind =
      (low * 1.4 + slow * 2.5) *
      (0.64 + 0.22 * Math.sin(t * 0.74) + 0.13 * Math.cos(t * 1.5));
    const freq = [196, 246.94, 293.66, 329.63, 293.66, 246.94][
      Math.floor(t / 2) % 6
    ];
    const d = t % 2;
    const pad =
      0.14 * Math.sin(2 * Math.PI * 98 * t) +
      0.085 * Math.sin(2 * Math.PI * 146.83 * t) +
      0.05 * Math.sin(2 * Math.PI * 196.1 * t);
    const note =
      0.16 *
      Math.sin(2 * Math.PI * freq * t) *
      Math.min(1, d * 5) *
      Math.exp(-d * 1.4);
    const envelope = Math.min(1, t / 0.12, (seconds - t) / 0.15);
    let value =
      (pad + note) * (0.86 + 0.14 * Math.cos(t * 0.5)) * r.pad + wind * r.wind;
    if (r.rain)
      value +=
        Math.exp(-((t * 3.1) % 1) * 9) *
          Math.sin(t * 7200 + Math.sin(t * 13) * 9) *
          0.19 +
        wind * 0.5;
    if (r.crowd)
      value += Math.sin(t * 121 + Math.sin(t * 0.7) * 6) * 0.035 + brown * 1.2;
    if (r.drums) {
      const beat =
        Math.exp(-((t * 2) % 1) * 14) * Math.sin(2 * Math.PI * 72 * t) * 0.42;
      const second =
        Math.exp(-((t * 2 + 0.5) % 1) * 16) *
        Math.sin(2 * Math.PI * 108 * t) *
        0.2;
      value += beat + second;
    }
    if (r.night)
      value +=
        Math.sin(t * 3450) * 0.02 * (0.4 + 0.6 * Math.sin(t * 2.3)) +
        brown * 0.9;
    out.writeInt16LE(
      Math.round(Math.max(-0.98, Math.min(0.98, value * envelope)) * 32767),
      44 + i * 2,
    );
  }
  writeFileSync(`public/sound/${name}.wav`, out);
  console.log(name, "12s original mono PCM");
}
