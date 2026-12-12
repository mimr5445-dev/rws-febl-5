import * as THREE from "three";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(size = 256) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  return c;
}

export interface TextureBundle {
  stone: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  metal: THREE.CanvasTexture;
  stageFloor: THREE.CanvasTexture;
  topoMap: THREE.CanvasTexture;
  shadow: THREE.CanvasTexture;
  glow: THREE.CanvasTexture;
  smoke: THREE.CanvasTexture;
  crater: THREE.CanvasTexture;
  dispose: () => void;
}

export function createTextureBundle(): TextureBundle {
  const stone = buildStone(11);
  const sand = buildSand(23);
  const asphalt = buildAsphalt(37);
  const metal = buildMetal(53);
  const stageFloor = buildStageFloor(71);
  const topoMap = buildTopoMap(89);
  const shadow = buildSoftRadial("rgba(0,0,0,0.68)", "rgba(0,0,0,0)");
  const glow = buildSoftRadial("rgba(255,215,150,0.95)", "rgba(255,140,40,0)");
  const smoke = buildSmokeSprite();
  const crater = buildCraterSprite();

  return {
    stone,
    sand,
    asphalt,
    metal,
    stageFloor,
    topoMap,
    shadow,
    glow,
    smoke,
    crater,
    dispose: () => {
      [
        stone,
        sand,
        asphalt,
        metal,
        stageFloor,
        topoMap,
        shadow,
        glow,
        smoke,
        crater,
      ].forEach((t) => t.dispose());
    },
  };
}

function wrapRepeat(canvas: HTMLCanvasElement, rx: number, ry: number) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildStone(seed: number) {
  const c = makeCanvas(256);
  const ctx = c.getContext("2d")!;
  const rand = mulberry32(seed);
  ctx.fillStyle = "#362a20";
  ctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const off = row % 2 === 0 ? 0 : -20;
    for (let col = -1; col < 7; col++) {
      const x = off + col * 42 + rand() * 4;
      const y = row * 32 + rand() * 3;
      const w = 36 + rand() * 10;
      const h = 27 + rand() * 4;
      const v = 54 + rand() * 34;
      ctx.fillStyle = `rgb(${Math.round(v * 1.24)},${Math.round(v * 1.02)},${Math.round(v * 0.78)})`;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 4);
      ctx.fill();
    }
  }
  for (let i = 0; i < 2000; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,230,190,0.06)" : "rgba(0,0,0,0.16)";
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  return wrapRepeat(c, 3, 3);
}

function buildSand(seed: number) {
  const c = makeCanvas(256);
  const ctx = c.getContext("2d")!;
  const rand = mulberry32(seed);
  const g = ctx.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, "#75583a");
  g.addColorStop(1, "#573f28");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 24; i++) {
    ctx.strokeStyle = i % 2 === 0 ? "rgba(255,215,155,0.09)" : "rgba(20,12,6,0.12)";
    ctx.lineWidth = 3 + rand() * 5;
    ctx.beginPath();
    const y = (i / 24) * 256;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + 10, 170, y - 10, 256, y);
    ctx.stroke();
  }
  for (let i = 0; i < 3600; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,220,170,0.09)" : "rgba(18,12,6,0.14)";
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  return wrapRepeat(c, 10, 10);
}

function buildAsphalt(seed: number) {
  const c = makeCanvas(256);
  const ctx = c.getContext("2d")!;
  const rand = mulberry32(seed);
  ctx.fillStyle = "#1b1e24";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const shade = 20 + Math.round(rand() * 30);
    ctx.fillStyle = `rgb(${shade},${shade + 3},${shade + 7})`;
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  ctx.fillStyle = "rgba(225,180,95,0.22)";
  ctx.fillRect(122, 0, 12, 110);
  return wrapRepeat(c, 8, 8);
}

function buildMetal(seed: number) {
  const c = makeCanvas(256);
  const ctx = c.getContext("2d")!;
  const rand = mulberry32(seed);
  ctx.fillStyle = "#484f3d";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    ctx.strokeStyle = rand() > 0.5 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.14)";
    ctx.lineWidth = 1 + rand() * 2;
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 12 + rand() * 44, y + (rand() - 0.5) * 3);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(0,0,0,0.25)";
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, 248, 248);
  return wrapRepeat(c, 2, 2);
}

function buildStageFloor(seed: number) {
  const c = makeCanvas(256);
  const ctx = c.getContext("2d")!;
  const rand = mulberry32(seed);
  ctx.fillStyle = "#18171a";
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = "rgba(224,185,120,0.12)";
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 254, 254);
  ctx.strokeStyle = "rgba(224,185,120,0.05)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.025)" : "rgba(0,0,0,0.12)";
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  return wrapRepeat(c, 12, 12);
}

function buildTopoMap(seed: number) {
  const c = makeCanvas(512);
  const ctx = c.getContext("2d")!;
  const rand = mulberry32(seed);
  ctx.fillStyle = "#101b22";
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = "rgba(72, 196, 178, 0.14)";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 512; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  for (let r = 0; r < 14; r++) {
    const cx = rand() * 512;
    const cy = rand() * 512;
    for (let ring = 1; ring <= 4; ring++) {
      ctx.strokeStyle = `rgba(228, 168, 86, ${0.22 - ring * 0.04})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(cx, cy, ring * 26, ring * 18, rand() * Math.PI, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  return wrapRepeat(c, 4, 4);
}

function buildSoftRadial(inner: string, outer: string) {
  const c = makeCanvas(128);
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function buildSmokeSprite() {
  const c = makeCanvas(128);
  const ctx = c.getContext("2d")!;
  const rand = mulberry32(101);
  for (let i = 0; i < 24; i++) {
    const x = 64 + (rand() - 0.5) * 52;
    const y = 64 + (rand() - 0.5) * 52;
    const r = 18 + rand() * 26;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, "rgba(255,255,255,0.22)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return new THREE.CanvasTexture(c);
}

function buildCraterSprite() {
  const c = makeCanvas(128);
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  g.addColorStop(0, "rgba(8,6,4,0.92)");
  g.addColorStop(0.55, "rgba(24,16,10,0.58)");
  g.addColorStop(1, "rgba(24,16,10,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
