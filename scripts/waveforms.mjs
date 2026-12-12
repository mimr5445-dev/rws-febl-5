import fs from "node:fs";
const waves = {};
for (const id of ["wind", "score", "rain", "crowd", "drums", "night"]) {
  const b = fs.readFileSync("public/sound/" + id + ".wav"),
    n = (b.length - 44) / 2,
    peaks = [];
  for (let p = 0; p < 216; p++) {
    let energy = 0,
      count = 0;
    for (
      let i = Math.floor((p * n) / 216);
      i < Math.floor(((p + 1) * n) / 216);
      i++
    ) {
      const f = b.readInt16LE(44 + 2 * i) / 32768;
      energy += f * f;
      count++;
    }
    peaks.push(Math.sqrt(energy / count));
  }
  const high = Math.max(...peaks);
  waves[id] = peaks.map((v) => Math.round((1000 * v) / high) / 1000);
}
fs.writeFileSync("src/studio/waveforms.json", JSON.stringify(waves));
console.log("Waveforms generated from the original PCM assets.");
