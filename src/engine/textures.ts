import * as THREE from "three";

const makeCanvas = (size = 256) => {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  return canvas;
};

const rng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export function stoneTexture(seed = 7, repeat: [number, number] = [3, 3]) {
  const canvas = makeCanvas(256);
  const ctx = canvas.getContext("2d")!;
  const rand = rng(seed);
  ctx.fillStyle = "#2a2119";
  ctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row += 1) {
    const offset = row % 2 === 0 ? 0 : -18;
    for (let col = -1; col < 7; col += 1) {
      const x = offset + col * 38 + rand() * 5;
      const y = row * 32 + rand() * 4;
      const w = 32 + rand() * 12;
      const h = 26 + rand() * 6;
      const tone = 30 + rand() * 26;
      ctx.fillStyle = `rgb(${Math.round(tone * 1.22)}, ${Math.round(tone * 0.95)}, ${Math.round(tone * 0.72)})`;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 4);
      ctx.fill();
    }
  }
  for (let i = 0; i < 2600; i += 1) {
    const v = rand() * 42;
    ctx.fillStyle = `rgba(${18 + v},${14 + v * 0.8},${10 + v * 0.6},0.28)`;
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function sandTexture(seed = 21, repeat: [number, number] = [8, 8]) {
  const canvas = makeCanvas(256);
  const ctx = canvas.getContext("2d")!;
  const rand = rng(seed);
  const gradient = ctx.createLinearGradient(0, 0, 256, 256);
  gradient.addColorStop(0, "#2c2218");
  gradient.addColorStop(1, "#1b150f");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i += 1) {
    const v = rand();
    ctx.fillStyle = v > 0.82 ? "rgba(120,96,66,0.16)" : "rgba(8,6,4,0.22)";
    ctx.fillRect(rand() * 256, rand() * 256, 1.6, 1.6);
  }
  for (let i = 0; i < 26; i += 1) {
    ctx.strokeStyle = "rgba(0,0,0,0.12)";
    ctx.lineWidth = 2 + rand() * 6;
    ctx.beginPath();
    const y = rand() * 256;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(70, y + rand() * 22, 170, y - rand() * 22, 256, y + rand() * 12);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function metalTexture(seed = 33, repeat: [number, number] = [2, 2]) {
  const canvas = makeCanvas(256);
  const ctx = canvas.getContext("2d")!;
  const rand = rng(seed);
  ctx.fillStyle = "#3c422e";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i += 1) {
    const x = rand() * 256;
    const y = rand() * 256;
    const l = 6 + rand() * 46;
    ctx.strokeStyle = rand() > 0.5 ? "rgba(255,255,255,0.045)" : "rgba(0,0,0,0.12)";
    ctx.lineWidth = 1 + rand() * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + l, y + (rand() - 0.5) * 5);
    ctx.stroke();
  }
  for (let i = 0; i < 42; i += 1) {
    ctx.fillStyle = "rgba(72,44,26,0.22)";
    ctx.beginPath();
    ctx.arc(rand() * 256, rand() * 256, 3 + rand() * 12, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function softSprite(strength = 1, size = 128) {
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, `rgba(255,255,255,${0.9 * strength})`);
  gradient.addColorStop(0.35, `rgba(255,255,255,${0.32 * strength})`);
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

export function smokeSprite(size = 128) {
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext("2d")!;
  const rand = rng(88);
  for (let i = 0; i < 26; i += 1) {
    const x = size / 2 + (rand() - 0.5) * size * 0.55;
    const y = size / 2 + (rand() - 0.5) * size * 0.55;
    const r = size * (0.12 + rand() * 0.22);
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, "rgba(255,255,255,0.16)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return new THREE.CanvasTexture(canvas);
}

export function decalTexture(size = 128) {
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(size / 2, size / 2, size * 0.06, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(8,5,3,0.82)");
  gradient.addColorStop(0.55, "rgba(12,8,5,0.42)");
  gradient.addColorStop(1, "rgba(12,8,5,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}
