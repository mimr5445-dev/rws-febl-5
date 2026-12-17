import * as THREE from "three";
import { ENVIRONMENTS, type EnvironmentId, type TimeOfDayId, type WeatherId } from "./catalog";
import type { TextureBundle } from "./textures";
import { cloneModel, loadModel, measure, prepareModel } from "./assets3d";
import { renderNow } from "./config/overrides";
import { userAssetUrl } from "./user-assets";
import { assetUrl, assets } from "./assets/loader";

/** الملف ثلاثي الأبعاد للأرض أو المباني: الهاتف، ثم manifest.json، ثم المسار القديم. */
export function environmentModelUrls(env: EnvironmentId): { ground?: string; buildings: string[] } {
  const spec = ENVIRONMENTS[env];
  return {
    ground: userAssetUrl(`model:environment:${env}`) ?? assetUrl(spec.model?.asset ?? `env_${env}_ground`) ?? spec.model?.file,
    buildings: spec.model?.buildings ?? [],
  };
}

export interface BuiltEnvironment {
  group: THREE.Group;
  ground: THREE.Mesh;
  update: (dt: number, timeSec: number) => void;
  dispose: () => void;
}

interface Palette {
  sky: [number, number, number];
  fog: number;
  key: number;
  keyInt: number;
  keyPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiInt: number;
}

const TIME: Record<TimeOfDayId, Palette> = {
  dawn: { sky: [0x2a3a5c, 0xc98a6a, 0xf2c79a], fog: 0x8a7468, key: 0xffcfa0, keyInt: 1.9, keyPos: [-9, 6, 7], hemiSky: 0xa9b4d0, hemiGround: 0x3a2c22, hemiInt: 0.9 },
  day: { sky: [0x2f6fb5, 0x7fb3e0, 0xd9ecf7], fog: 0xa9bfd0, key: 0xfff4e0, keyInt: 2.5, keyPos: [6, 16, 5], hemiSky: 0xcfe2f5, hemiGround: 0x4a4032, hemiInt: 1.0 },
  sunset: { sky: [0x1b2336, 0x6a3a26, 0xdc8a45], fog: 0x4a3426, key: 0xffc88a, keyInt: 2.1, keyPos: [10, 7, 8], hemiSky: 0x8b86a4, hemiGround: 0x2a1f16, hemiInt: 0.85 },
  night: { sky: [0x05070f, 0x0d1626, 0x1c2b40], fog: 0x0e1622, key: 0x9fbcff, keyInt: 1.2, keyPos: [-6, 13, 6], hemiSky: 0x55688f, hemiGround: 0x10141c, hemiInt: 0.75 },
};
const INDOOR: Palette = { sky: [0x0b0c10, 0x16161c, 0x22201e], fog: 0x121116, key: 0xffe6c4, keyInt: 1.9, keyPos: [6, 12, 8], hemiSky: 0x9a98a8, hemiGround: 0x1c1816, hemiInt: 0.9 };

interface Ctx {
  g: THREE.Group;
  tex: TextureBundle;
  glow: number;
  owned: THREE.Texture[];
  anim: ((t: number) => void)[];
}

const std = (color: number, roughness = 0.9, metalness = 0.04, map?: THREE.Texture) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...(map ? { map } : {}) });
const flat = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true });
const lit = (c: Ctx, color = 0xffb85c, k = 1) =>
  new THREE.MeshStandardMaterial({ color: 0x18100a, emissive: color, emissiveIntensity: c.glow * k });

function put<T extends THREE.Object3D>(c: Ctx, o: T, x = 0, y = 0, z = 0): T {
  o.position.set(x, y, z);
  c.g.add(o);
  return o;
}
function box(c: Ctx, w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return put(c, m, x, y, z);
}
function cyl(c: Ctx, rt: number, rb: number, h: number, mat: THREE.Material, x: number, y: number, z: number, seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return put(c, m, x, y, z);
}
function lamp(c: Ctx, color: number, intensity: number, dist: number, x: number, y: number, z: number) {
  return put(c, new THREE.PointLight(color, intensity, dist, 1.8), x, y, z);
}
function speckle(c: Ctx, base: string, a: string, b: string, repeat: number, seed: number) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const x = cv.getContext("2d")!;
  x.fillStyle = base;
  x.fillRect(0, 0, 128, 128);
  let s = seed;
  const r = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 900; i++) {
    x.fillStyle = r() > 0.5 ? a : b;
    x.globalAlpha = 0.2 + r() * 0.3;
    x.fillRect(r() * 128, r() * 128, 1 + r() * 3, 1 + r() * 3);
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  c.owned.push(t);
  return t;
}
function pine(c: Ctx, x: number, z: number, h: number, snow = false) {
  cyl(c, 0.13, 0.2, h * 0.32, std(0x4a3524), x, h * 0.16, z, 7);
  const green = flat(snow ? 0x3f5a4a : 0x2f5234);
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(h * (0.34 - i * 0.08), h * 0.36, 7), i === 2 && snow ? flat(0xe6edf2) : green);
    cone.castShadow = true;
    put(c, cone, x, h * (0.42 + i * 0.22), z);
  }
}
function palm(c: Ctx, x: number, z: number, h = 4.6) {
  const trunk = cyl(c, 0.13, 0.22, h, std(0x7a6244), x, h / 2, z, 8);
  trunk.rotation.z = 0.06;
  const leaf = std(0x4f7a3a, 0.8);
  const crown = put(c, new THREE.Group(), x + 0.14, h, z);
  for (let i = 0; i < 8; i++) {
    const arm = new THREE.Group();
    arm.rotation.y = (i / 8) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 1.9), leaf);
    frond.position.set(0, -0.28, 0.9);
    frond.rotation.x = 0.42;
    frond.castShadow = true;
    arm.add(frond);
    crown.add(arm);
  }
  c.anim.push((t) => (crown.rotation.z = Math.sin(t * 1.1 + x) * 0.05));
}
function house(c: Ctx, x: number, z: number, w: number, h: number, d: number, wall: THREE.Material, win: THREE.Material, rows = 2) {
  box(c, w, h, d, wall, x, h / 2, z);
  box(c, w + 0.3, 0.2, d + 0.3, wall, x, h + 0.1, z);
  for (let r = 0; r < rows; r++) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.86), win);
    put(c, pane, x + (r % 2 ? 0.7 : -0.7), 1.9 + r * 1.9, z + d / 2 + 0.04);
  }
  box(c, 0.9, 1.8, 0.08, std(0x3a2616, 0.85), x, 0.9, z + d / 2 + 0.03, false);
}

/* ───────────── builders: each returns the ground material ───────────── */
const BUILD: Record<EnvironmentId, (c: Ctx) => THREE.Material> = {
  aleppo_street(c) {
    const stone = std(0xffffff, 0.92, 0.02, c.tex.stone);
    const win = lit(c);
    const lots: [number, number, number, number, number][] = [[4.5, 7.2, 4, -9.5, -5.5], [4.2, 5.6, 3.8, -5, -7.8], [4.8, 6.4, 4, 6.2, -6.5], [3.8, 5, 3.6, 10.5, -2], [4.2, 6, 3.8, -10.2, 1.5], [4, 4.8, 3.6, 9.8, 4.2]];
    lots.forEach(([w, h, d, x, z], i) => {
      house(c, x, z, w, h, d, stone, win);
      if (i % 2 === 0) box(c, 2.3, 0.06, 1.1, std([0x8a3a2a, 0x2f5a6a, 0x9a7a3a][i / 2], 0.9), x, 2.6, z + d / 2 + 0.55).rotation.x = 0.3;
    });
    box(c, 1.1, 4.8, 1.1, stone, -2.2, 2.4, -10.5);
    box(c, 1.1, 4.8, 1.1, stone, 2.2, 2.4, -10.5);
    box(c, 5.6, 1.2, 1.2, stone, 0, 5.2, -10.5);
    lamp(c, 0xffb45c, 26 * Math.min(1.4, c.glow), 12, 0, 3.8, -9.8);
    const wire = new THREE.LineBasicMaterial({ color: 0x0a0908 });
    for (const [y, z] of [[4.2, -3], [3.6, 1.2]]) {
      const pts = new THREE.CatmullRomCurve3([new THREE.Vector3(-8, y, z), new THREE.Vector3(0, y - 0.6, z + 0.2), new THREE.Vector3(8, y - 0.1, z)]).getPoints(20);
      c.g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wire));
    }
    return std(0xffffff, 0.95, 0.02, c.tex.sand);
  },
  desert_front(c) {
    const rock = flat(0x9a7650);
    for (const [x, z, h] of [[-12, -12, 5.2], [-3, -15, 6.8], [9, -13, 5.8], [14, -5, 3.8], [-13, -3, 3.4]]) cyl(c, h * 0.45, h * 0.72, h, rock, x, h / 2, z, 7);
    const dune = std(0xb08a5c, 1);
    for (const [x, z, r] of [[-9, 10, 6], [11, 11, 7], [14, -11, 5], [-15, 6, 5]]) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 10), dune);
      m.scale.y = 0.16;
      m.receiveShadow = true;
      put(c, m, x, 0, z);
    }
    box(c, 3.2, 1.6, 0.5, rock, 4.5, 0.8, -6.5).rotation.y = 0.3;
    box(c, 1.4, 0.9, 0.5, rock, 6.6, 0.45, -5.9).rotation.y = 0.3;
    return std(0xffffff, 1, 0, c.tex.sand);
  },
  city_plaza(c) {
    const facade = std(0x2a3140, 0.7, 0.2);
    const warm = lit(c);
    const cool = lit(c, 0x4ca6d8, 0.8);
    [[-10, -8, 5, 9, 4], [-3, -11, 6, 11, 4], [5, -10, 6, 8, 4], [11, -4, 4, 10, 5]].forEach(([x, z, w, h, d]) => {
      box(c, w, h, d, facade, x, h / 2, z);
      for (let i = 0; i < 3; i++) put(c, new THREE.Mesh(new THREE.PlaneGeometry(w * 0.72, 0.55), i % 2 ? cool : warm), x, 2.2 + i * 2.2, z + d / 2 + 0.04);
    });
    const steel = std(0x1e222a, 0.4, 0.65);
    for (const sx of [-6, 6]) {
      cyl(c, 0.08, 0.1, 5.2, steel, sx, 2.6, -5.2, 8);
      put(c, new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), lit(c, 0xffc980, 1.2)), sx, 5.2, -5.2);
      lamp(c, 0xffc980, 14 + 8 * c.glow, 14, sx, 5, -5.2);
    }
    box(c, 26, 0.16, 0.5, std(0x3a3f48, 0.8), 0, 0.08, -6.2);
    put(c, new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.7), lit(c, 0xff5a4a, 1)), -3, 6.4, -8.96);
    return std(0xffffff, 0.36, 0.25, c.tex.asphalt);
  },
  harbor_docks(c) {
    const colors = [0x8c2e24, 0x264c6b, 0x3b6346, 0xb06c28, 0x5a5f66];
    [[-9, -6, 0, 0], [-9, -2.5, 1, 0], [-9, -4.2, 3, 2.62], [8.5, -7, 2, 0], [8.5, -3.5, 3, 0], [-2, -10, 1, 0], [3, -10.4, 4, 0], [3, -10.4, 0, 2.62]].forEach(([x, z, ci, y]) => {
      box(c, 2.6, 2.6, 6.2, std(colors[ci], 0.72, 0.25), x, 1.3 + y, z);
    });
    const steel = std(0xb8862c, 0.55, 0.5);
    box(c, 0.5, 9, 0.5, steel, 12.5, 4.5, -9);
    box(c, 0.5, 9, 0.5, steel, 12.5, 4.5, -4);
    box(c, 9, 0.6, 0.6, steel, 9, 9, -6.5);
    box(c, 1.4, 1.2, 1.4, std(0x2a2f36, 0.5, 0.4), 6, 8.2, -6.5);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(58, 15), std(0x0e2a3a, 0.18, 0.7));
    water.rotation.x = -Math.PI / 2;
    put(c, water, 0, 0.03, -21.5);
    for (let i = -3; i <= 3; i++) cyl(c, 0.16, 0.2, 0.5, std(0x22262c, 0.5, 0.5), i * 3.2, 0.25, -13.4, 8);
    lamp(c, 0xffb45c, 18 + 8 * c.glow, 18, 0, 6.5, -8);
    return std(0xffffff, 0.6, 0.15, c.tex.asphalt);
  },
  studio_stage(c) {
    const steel = std(0x1e222a, 0.4, 0.65);
    box(c, 16, 0.28, 0.28, steel, 0, 6.8, -2, false);
    for (const sx of [-4.5, 0, 4.5]) {
      cyl(c, 0.22, 0.34, 0.55, steel, sx, 6.3, -2).rotation.x = 0.35;
      const spot = new THREE.SpotLight(0xffe1b8, 48, 18, Math.PI / 4, 0.55, 1.6);
      put(c, spot, sx, 6.2, -2);
      spot.target.position.set(sx * 0.5, 0, 0.5);
      c.g.add(spot.target);
    }
    box(c, 24, 9, 0.4, std(0x1c1d24, 0.95), 0, 4.5, -7.5);
    for (const sx of [-7.5, 7.5]) {
      cyl(c, 0.04, 0.05, 3.2, steel, sx, 1.6, 2.5, 6);
      put(c, new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1), lit(c, 0xfff0d8, 0.9)), sx, 3.4, 2.5).rotation.y = sx > 0 ? -1.1 : 1.1;
    }
    box(c, 14, 0.06, 0.1, steel, 0, 0.03, 5.6, false);
    box(c, 14, 0.06, 0.1, steel, 0, 0.03, 6.4, false);
    return std(0xffffff, 0.8, 0.1, c.tex.stageFloor);
  },
  war_map(c) {
    const holo = new THREE.MeshBasicMaterial({ color: 0x45d4c0, transparent: true, opacity: 0.45, side: THREE.DoubleSide });
    for (const r of [4, 8, 12]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.04, r + 0.04, 64), holo);
      ring.rotation.x = -Math.PI / 2;
      put(c, ring, 0, 0.025, 0);
    }
    const ridge = new THREE.MeshStandardMaterial({ color: 0x1b3440, emissive: 0x185866, emissiveIntensity: 0.5, roughness: 0.6 });
    for (const [x, z, h] of [[-7, -9, 1.6], [3, -10, 2.2], [12, 6, 1.4], [-10, 10, 1.8], [0, 11, 1.2]]) put(c, new THREE.Mesh(new THREE.ConeGeometry(2.4, h, 6), ridge), x, h / 2, z);
    const river = new THREE.CatmullRomCurve3([new THREE.Vector3(-14, 0.05, -4), new THREE.Vector3(-5, 0.05, -2.6), new THREE.Vector3(2, 0.05, -4.4), new THREE.Vector3(14, 0.05, -3)]);
    c.g.add(new THREE.Mesh(new THREE.TubeGeometry(river, 40, 0.14, 6), new THREE.MeshBasicMaterial({ color: 0x3aa0e0 })));
    return std(0xffffff, 0.8, 0.1, c.tex.topoMap);
  },
  mountain_pass(c) {
    const rock = flat(0x6b6f76);
    const snow = flat(0xf0f4f7);
    for (const [x, z, h] of [[-12, -13, 9], [-4, -16, 12], [6, -15, 10], [14, -9, 8], [-15, -4, 7], [15, 2, 6]]) {
      put(c, new THREE.Mesh(new THREE.ConeGeometry(h * 0.62, h, 6), rock), x, h / 2, z).castShadow = true;
      put(c, new THREE.Mesh(new THREE.ConeGeometry(h * 0.27, h * 0.42, 6), snow), x, h * 0.8, z);
    }
    for (const [x, z, h] of [[-9, -7, 3.6], [-6, -9, 4.4], [8, -8, 4], [11, -4, 3.4], [-12, 2, 3.8], [12, 6, 3.2], [-7, 7, 3], [9, 9, 3.6], [-3, -11, 3.8], [3, -12, 4.2]]) pine(c, x, z, h, true);
    for (const [x, z, s] of [[-4, -5, 0.8], [5, -4.5, 1.1], [-8, 4, 0.7]]) put(c, new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rock), x, s * 0.5, z).castShadow = true;
    return std(0xffffff, 0.9, 0, speckle(c, "#e6ebf1", "#ffffff", "#c9d3df", 12, 5));
  },
  green_village(c) {
    const mud = std(0xb08e68, 0.95);
    const win = lit(c, 0xffc070, 0.8);
    for (const [x, z, w, h, d] of [[-9, -6, 4.2, 3.2, 3.6], [-3.4, -8.4, 3.6, 3.6, 3.4], [5, -7.4, 4.4, 3, 3.6], [10.4, -3, 3.6, 3.4, 3.4], [-10.6, 1.6, 3.4, 2.8, 3.2]]) house(c, x, z, w, h, d, mud, win, 1);
    for (const [x, z] of [[-6.4, -3.6], [8, -4.4], [12, 4], [-12.6, 6], [1.6, -10.6]]) palm(c, x, z, 4.2 + (x % 2) * 0.6);
    cyl(c, 0.8, 0.8, 0.7, std(0x8a7a66, 0.95), 4.6, 0.35, 3.6, 14);
    cyl(c, 0.06, 0.06, 1.8, std(0x4a3524), 3.9, 0.9, 3.6, 6);
    cyl(c, 0.06, 0.06, 1.8, std(0x4a3524), 5.3, 0.9, 3.6, 6);
    box(c, 1.9, 0.08, 1.1, std(0x6a4a2c), 4.6, 1.85, 3.6);
    const crop = std(0x7fa04a, 0.95);
    for (let i = 0; i < 6; i++) box(c, 7, 0.22, 0.5, crop, -8.5, 0.11, 6.4 + i * 1.1, false);
    box(c, 9, 0.9, 0.4, mud, 8, 0.45, 8.6);
    return std(0xffffff, 0.95, 0, speckle(c, "#55723e", "#6d8c4c", "#3f5a30", 14, 9));
  },
  palace_hall(c) {
    const marble = std(0xd9cdb8, 0.45, 0.1);
    const gold = std(0xd0a548, 0.3, 0.85);
    for (const sx of [-5.5, 5.5]) {
      for (let i = 0; i < 5; i++) {
        const z = 6 - i * 3.4;
        cyl(c, 0.42, 0.46, 6.4, marble, sx, 3.2, z, 16);
        box(c, 1.1, 0.3, 1.1, gold, sx, 6.5, z);
        box(c, 1.2, 0.3, 1.2, marble, sx, 0.15, z);
      }
    }
    box(c, 3, 0.04, 18, std(0x7a1c22, 0.9), 0, 0.02, 1.4, false);
    box(c, 22, 9, 0.5, std(0x6b5a48, 0.8), 0, 4.5, -9.6);
    for (const x of [-5.5, 0, 5.5]) put(c, new THREE.Mesh(new THREE.PlaneGeometry(2, 4.2), lit(c, 0xffc878, 0.7)), x, 4.4, -9.32);
    box(c, 1.5, 2.6, 0.26, gold, 0, 1.3, -4.82);
    box(c, 1.3, 2.2, 0.1, std(0x7a1c22, 0.8), 0, 1.3, -4.66, false);
    for (const sx of [-0.66, 0.66]) box(c, 0.16, 0.2, 0.7, gold, sx, 0.62, -4.4);
    for (const [x, z] of [[-3, 2], [3, 2], [-3, -4], [3, -4]]) {
      put(c, new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), lit(c, 0xffcf8a, 1.4)), x, 5.6, z);
      cyl(c, 0.012, 0.012, 1.4, gold, x, 6.4, z, 5);
    }
    lamp(c, 0xffcf8a, 34, 16, 0, 5.4, 0);
    lamp(c, 0xffcf8a, 22, 12, 0, 4.4, -5.4);
    return std(0xffffff, 0.4, 0.12, speckle(c, "#cfc4b0", "#e4dccd", "#b3a68e", 10, 13));
  },
  airbase(c) {
    const white = std(0xe8e8e2, 0.7);
    for (let i = -6; i <= 6; i++) box(c, 2.4, 0.02, 0.26, white, i * 4.2, 0.012, 0, false);
    box(c, 56, 0.02, 0.18, white, 0, 0.012, 4.6, false);
    box(c, 56, 0.02, 0.18, white, 0, 0.012, -4.6, false);
    const metal = std(0x7d848c, 0.55, 0.5);
    for (const x of [-4, 8]) {
      const hangar = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 9, 18, 1, false, 0, Math.PI), metal);
      hangar.rotation.set(0, Math.PI / 2, Math.PI / 2);
      hangar.castShadow = true;
      put(c, hangar, x, 0, -11.5);
      box(c, 5.4, 3.4, 0.2, std(0x2a2f36, 0.6, 0.3), x, 1.7, -6.9);
    }
    box(c, 2.4, 8, 2.4, std(0x9aa0a6, 0.7), -13, 4, -9);
    box(c, 3.4, 1.4, 3.4, std(0x1e3545, 0.15, 0.85), -13, 8.7, -9);
    const dish = put(c, new THREE.Group(), -13, 10, -9);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 0.08), metal);
    plate.position.y = 0.6;
    dish.add(plate);
    c.anim.push((t) => (dish.rotation.y = t * 1.4));
    for (const z of [5.4, -5.4]) for (let i = -5; i <= 5; i++) put(c, new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), lit(c, 0x6ad0ff, 1.3)), i * 5, 0.09, z);
    return std(0xc9ccd0, 0.85, 0.05, c.tex.asphalt);
  },
  forest_dawn(c) {
    let s = 77;
    const r = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 30; i++) {
      const a = r() * Math.PI * 2;
      const d = 7 + r() * 9;
      pine(c, Math.cos(a) * d, Math.sin(a) * d - 2, 3.6 + r() * 3.2);
    }
    const rock = flat(0x5a5f58);
    for (const [x, z, q] of [[-3.6, -4, 0.9], [4.4, -3, 0.7], [-5.5, 3.4, 0.6], [6, 4.4, 1]]) put(c, new THREE.Mesh(new THREE.DodecahedronGeometry(q, 0), rock), x, q * 0.45, z).castShadow = true;
    cyl(c, 0.3, 0.34, 4.4, std(0x4a3524), 1.6, 0.32, -5.4, 9).rotation.z = Math.PI / 2;
    return std(0xffffff, 1, 0, speckle(c, "#3f4a2e", "#556238", "#2c331f", 14, 21));
  },
  tech_lab(c) {
    const panel = std(0x1a2029, 0.35, 0.6);
    const cyan = lit(c, 0x38c8e0, 1);
    box(c, 26, 8, 0.4, panel, 0, 4, -8.4);
    for (let i = -4; i <= 4; i++) put(c, new THREE.Mesh(new THREE.PlaneGeometry(0.12, 6.4), cyan), i * 2.8, 4, -8.18);
    for (const sx of [-10, -8.2, 8.2, 10]) {
      box(c, 1.2, 3.4, 1, panel, sx, 1.7, -5.6);
      for (let r = 0; r < 6; r++) put(c, new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.06), r % 2 ? cyan : lit(c, 0x7dff9a, 0.8)), sx, 0.7 + r * 0.45, -5.09);
    }
    cyl(c, 1.5, 1.7, 0.9, panel, 0, 0.45, -5.4, 24);
    const ring = put(c, new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.03, 8, 40), new THREE.MeshBasicMaterial({ color: 0x5fe0f5 })), 0, 1.5, -5.4);
    ring.rotation.x = Math.PI / 2;
    const globe = put(c, new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), new THREE.MeshBasicMaterial({ color: 0x5fe0f5, wireframe: true })), 0, 1.7, -5.4);
    c.anim.push((t) => {
      ring.rotation.z = t * 0.8;
      globe.rotation.y = t * 0.6;
    });
    for (const z of [-2, 2, 6]) put(c, new THREE.Mesh(new THREE.PlaneGeometry(24, 0.05), cyan), 0, 0.02, z).rotation.x = -Math.PI / 2;
    lamp(c, 0x5fe0f5, 20, 12, 0, 2.6, -4.6);
    return std(0xffffff, 0.25, 0.5, speckle(c, "#161b23", "#1f2732", "#10141a", 10, 31));
  },
};

export function buildEnvironment(
  env: EnvironmentId,
  tex: TextureBundle,
  scene: THREE.Scene,
  time: TimeOfDayId,
  weather: WeatherId,
): BuiltEnvironment {
  const def = ENVIRONMENTS[env];
  const pal = def.indoor ? INDOOR : TIME[time];
  const wx: WeatherId = def.indoor ? "clear" : weather;
  const group = new THREE.Group();
  const c: Ctx = { g: group, tex, glow: def.indoor ? 1.5 : time === "day" ? 0.4 : time === "dawn" ? 1 : 2, owned: [], anim: [] };

  const haze = { clear: 0, rain: 0.45, dust: 0.65, snow: 0.45, fog: 0.72 }[wx];
  const hazeTint = wx === "dust" ? 0x9a7a4e : time === "night" ? 0x2a3442 : 0xb8c2cc;
  const fogColor = new THREE.Color(pal.fog).lerp(new THREE.Color(hazeTint), haze * 0.8);
  scene.fog = new THREE.FogExp2(fogColor.getHex(), { clear: 0.011, rain: 0.018, dust: 0.032, snow: 0.021, fog: 0.046 }[wx]);
  const skyColor = (hex: number) => new THREE.Color(hex).lerp(fogColor, haze);
  group.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(85, 28, 18),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { top: { value: skyColor(pal.sky[0]) }, mid: { value: skyColor(pal.sky[1]) }, bottom: { value: skyColor(pal.sky[2]) } },
        vertexShader: `varying vec3 vPos; void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; varying vec3 vPos;
          void main() { float h = normalize(vPos).y; vec3 col = mix(mid, top, smoothstep(0.02, 0.55, h)); col = mix(bottom, col, smoothstep(-0.14, 0.16, h)); gl_FragColor = vec4(col, 1.0); }`,
      }),
    ),
  );

  const dim = { clear: 1, rain: 0.7, dust: 0.78, snow: 0.88, fog: 0.62 }[wx];
  const key = new THREE.DirectionalLight(pal.key, pal.keyInt * dim);
  key.position.set(...pal.keyPos);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -18;
  key.shadow.camera.right = 18;
  key.shadow.camera.top = 18;
  key.shadow.camera.bottom = -18;
  key.shadow.bias = -0.0008;
  const rim = new THREE.DirectionalLight(0x88a8e0, 0.6);
  rim.position.set(-10, 8, -9);
  const fill = new THREE.DirectionalLight(0xffb470, 0.3);
  fill.position.set(0, 4, 12);
  group.add(new THREE.HemisphereLight(pal.hemiSky, pal.hemiGround, pal.hemiInt), key, rim, fill);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(58, 58), BUILD[env](c));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.userData.isGround = true;
  group.add(ground);

  const count = Math.round({ clear: 150, rain: 460, dust: 340, snow: 400, fog: 0 }[wx] * renderNow().weatherParticles);
  let particles: THREE.Points | null = null;
  if (count > 0) {
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 30;
      positions[i * 3 + 1] = Math.random() * 9;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 30;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    particles = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: { clear: 0xffd79e, rain: 0x9ec8e8, dust: 0xd9b888, snow: 0xffffff, fog: 0xffffff }[wx],
        size: { clear: 0.045, rain: 0.06, dust: 0.07, snow: 0.085, fog: 0.05 }[wx],
        transparent: true,
        opacity: wx === "clear" ? 0.38 : 0.62,
        depthWrite: false,
        blending: wx === "snow" || wx === "dust" ? THREE.NormalBlending : THREE.AdditiveBlending,
      }),
    );
    group.add(particles);
  }

  scene.add(group);

  // Real 3D buildings / ground (GLB): replaces the drawn building set when a file exists.
  void (async () => {
    let files = environmentModelUrls(env);
    // قد يكون الفهرس لم يُقرأ بعد لحظة بناء البيئة: ننتظره ثم نعيد المحاولة.
    if (!files.ground && files.buildings.length === 0) {
      const groundUrl = await assets.resolveUrl(`env_${env}_ground`);
      if (groundUrl) files = { ...files, ground: groundUrl };
    }
    if (files.ground || files.buildings.length > 0) await attachRealEnvironment(group, files, ground);
  })();

  return {
    group,
    ground,
    update: (dt, timeSec) => {
      for (const a of c.anim) a(timeSec);
      if (!particles) return;
      const attr = particles.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let x = attr.getX(i);
        let y = attr.getY(i);
        if (wx === "rain") {
          y -= dt * 13;
          if (y < 0.05) y = 9;
        } else if (wx === "snow") {
          y -= dt * 1.1;
          x += Math.sin(timeSec * 0.9 + i) * dt * 0.35;
          if (y < 0.05) y = 9;
        } else if (wx === "dust") {
          x += dt * (3 + (i % 5) * 0.5);
          y += Math.sin(timeSec * 1.3 + i) * dt * 0.3;
          if (x > 15) x = -15;
        } else {
          y += dt * 0.16;
          x += Math.sin(timeSec * 0.4 + i) * dt * 0.08;
          if (y > 8) y = 0.2;
        }
        attr.setXY(i, x, y);
      }
      attr.needsUpdate = true;
    },
    dispose: () => {
      scene.remove(group);
      c.owned.forEach((t) => t.dispose());
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
          else m.material.dispose();
        }
      });
    },
  };
}

/**
 * يركّب أرضية أو مدينة ثلاثية الأبعاد بدل المباني المولَّدة.
 * لا يُخفى شيء قبل نجاح التحميل، فالمشهد لا يفرغ أبدًا.
 */
async function attachRealEnvironment(
  group: THREE.Group,
  files: { ground?: string; buildings: string[] },
  ground: THREE.Mesh,
) {
  if (files.ground) {
    const loaded = await loadModel(files.ground).catch(() => null);
    if (loaded) {
      installEnvironmentModel(group, loaded.scene, { fitGround: true });
      ground.visible = false;
    }
  }
  for (let i = 0; i < files.buildings.length; i++) {
    const loaded = await loadModel(files.buildings[i]).catch(() => null);
    if (!loaded) continue;
    const building = prepareModel(cloneModel(loaded.scene), { yOffset: 0 });
    const size = measure(building);
    if (size.minY < -0.01) building.position.y = -size.minY;
    const angle = (i / Math.max(1, files.buildings.length)) * Math.PI * 2;
    const radius = 12 + (i % 3) * 4;
    building.position.x = Math.cos(angle) * radius;
    building.position.z = Math.sin(angle) * radius;
    building.rotation.y = -angle + Math.PI;
    group.add(building);
  }
}

/**
 * يركّب أرضية/مدينة حقيقية ويضبط مقاسها تلقائيًا على مساحة اللعب (58×58 م).
 * يقرأ المستخدم المقاس من الهاتف فيبدو المبنى بمقياس صحيح دون ضبط يدوي.
 */
export function installEnvironmentModel(
  group: THREE.Group,
  scene: THREE.Object3D,
  opts: { fitGround?: boolean } = {},
): THREE.Group {
  const model = prepareModel(cloneModel(scene as THREE.Group), { yOffset: 0 });
  const size = measure(model);
  if (opts.fitGround && size.width > 0.5) {
    const k = 58 / Math.max(size.width, size.depth);
    model.scale.multiplyScalar(THREE.MathUtils.clamp(k, 0.2, 6));
  } else if (size.height > 0.2) {
    const k = THREE.MathUtils.clamp(9 / size.height, 0.25, 4);
    model.scale.multiplyScalar(k);
  }
  model.position.y -= measure(model).minY;
  group.add(model);
  return model;
}
