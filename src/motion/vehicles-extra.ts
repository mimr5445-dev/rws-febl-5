import * as THREE from "three";
import type { PropAssetId, VehicleAssetId } from "./catalog";

export interface VehicleCtx {
  body: THREE.Group;
  wheels: THREE.Object3D[];
  rotors: THREE.Object3D[];
  darkMat: THREE.Material;
  glassMat: THREE.Material;
  lightMat: THREE.Material;
}
export interface VehicleParts {
  turret?: THREE.Group;
  pod?: THREE.Group;
  barrel?: THREE.Object3D;
  barrelBaseZ?: number;
  muzzle: THREE.Vector3;
}

const std = (color: number, roughness = 0.55, metalness = 0.3) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const glow = (color: number, k = 2) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k });
function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
function cyl(rt: number, rb: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
function wheelsAt(c: VehicleCtx, half: number, zs: number[], r: number, w = 0.24) {
  for (const sx of half === 0 ? [0] : [-half, half]) {
    for (const z of zs) {
      const wh = cyl(r, r, w, c.darkMat, sx, r, z, 14);
      wh.rotation.z = Math.PI / 2;
      c.wheels.push(wh);
      c.body.add(wh);
    }
  }
}
function road(
  c: VehicleCtx,
  o: { len: number; wid: number; h: number; color: number; cabLen: number; cabH: number; cabZ: number; r: number; axles: number[]; stripe?: number; cargo?: number; beacon?: number },
) {
  const paint = std(o.color, 0.45, 0.35);
  const top = o.r + o.h + 0.05;
  const ws = box(o.wid * 0.84, o.cabH * 0.62, 0.06, c.glassMat, 0, top + o.cabH * 0.55, o.cabZ + o.cabLen / 2 + 0.01);
  ws.castShadow = false;
  c.body.add(box(o.wid, o.h, o.len, paint, 0, o.r + o.h / 2 + 0.05, 0), box(o.wid * 0.94, o.cabH, o.cabLen, paint, 0, top + o.cabH / 2, o.cabZ), ws);
  for (const sx of [-1, 1]) {
    c.body.add(box(0.22, 0.12, 0.06, c.lightMat, sx * o.wid * 0.34, o.r + o.h * 0.6, o.len / 2 + 0.02));
    c.body.add(box(0.2, 0.1, 0.05, glow(0xd0302a, 1.4), sx * o.wid * 0.34, o.r + o.h * 0.6, -o.len / 2 - 0.02));
  }
  if (o.stripe !== undefined) c.body.add(box(o.wid + 0.02, 0.14, o.len * 0.9, std(o.stripe, 0.5, 0.1), 0, o.r + o.h * 0.75, 0));
  if (o.cargo !== undefined) c.body.add(box(o.wid * 0.96, 1.05, o.len * 0.56, std(o.cargo, 0.9, 0.02), 0, top + 0.52, -o.len * 0.2));
  if (o.beacon !== undefined) c.body.add(box(0.5, 0.12, 0.2, glow(o.beacon, 2.4), 0, top + o.cabH + 0.07, o.cabZ + o.cabLen * 0.25));
  wheelsAt(c, o.wid / 2 + 0.02, o.axles, o.r);
}

/** Vehicles added in v5. Forward is +Z; wheels spin around local X. */
export function buildExtraVehicle(id: VehicleAssetId, c: VehicleCtx): VehicleParts {
  if (id === "sedan") {
    road(c, { len: 2.7, wid: 1.4, h: 0.42, color: 0x2f4a66, cabLen: 1.35, cabH: 0.46, cabZ: -0.15, r: 0.3, axles: [-0.85, 0.85] });
    return { muzzle: new THREE.Vector3(0, 1, 1.4) };
  }
  if (id === "truck") {
    road(c, { len: 4.6, wid: 1.75, h: 0.5, color: 0x4b5340, cabLen: 1.25, cabH: 1, cabZ: 1.55, r: 0.42, axles: [-1.6, -0.7, 1.5], cargo: 0x5d6a4c });
    return { muzzle: new THREE.Vector3(0, 1.4, 2.3) };
  }
  if (id === "ambulance") {
    road(c, { len: 3.5, wid: 1.6, h: 0.55, color: 0xeeeae2, cabLen: 3.2, cabH: 0.95, cabZ: -0.1, r: 0.34, axles: [-1.1, 1.1], stripe: 0xc92f2a, beacon: 0x3d8bff });
    return { muzzle: new THREE.Vector3(0, 1.2, 1.8) };
  }
  if (id === "motorcycle") {
    const paint = std(0x8a1f1f, 0.4, 0.5);
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.3, 6, 10), paint);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(0, 0.82, 0.1);
    tank.castShadow = true;
    const fork = cyl(0.03, 0.03, 0.7, c.darkMat, 0, 0.62, 0.62, 6);
    fork.rotation.x = -0.4;
    c.body.add(
      box(0.16, 0.26, 1.2, c.darkMat, 0, 0.56, 0),
      tank,
      box(0.24, 0.07, 0.5, std(0x1a1a1c, 0.8, 0.05), 0, 0.84, -0.32),
      box(0.62, 0.035, 0.035, c.darkMat, 0, 0.98, 0.5),
      box(0.12, 0.12, 0.06, c.lightMat, 0, 0.86, 0.72),
      fork,
    );
    wheelsAt(c, 0, [-0.7, 0.72], 0.32, 0.12);
    return { muzzle: new THREE.Vector3(0, 0.9, 0.8) };
  }
  if (id === "artillery") {
    const olive = std(0x4a5238, 0.6, 0.35);
    wheelsAt(c, 0.85, [0], 0.5, 0.22);
    c.body.add(box(1.4, 0.3, 1, olive, 0, 0.6, 0));
    for (const s of [-1, 1]) {
      const trail = box(0.16, 0.16, 2.8, olive, s * 0.55, 0.32, -1.5);
      trail.rotation.y = s * 0.2;
      trail.rotation.x = 0.1;
      c.body.add(trail);
    }
    const turret = new THREE.Group();
    turret.position.set(0, 0.9, 0);
    const pod = new THREE.Group();
    pod.rotation.x = -0.32;
    const barrel = cyl(0.075, 0.095, 3, c.darkMat, 0, 0, 1.4, 12);
    barrel.rotation.x = Math.PI / 2;
    pod.add(barrel, box(0.36, 0.36, 0.7, olive, 0, 0, -0.2));
    turret.add(pod, box(1.5, 0.9, 0.06, olive, 0, 0.25, 0.45));
    c.body.add(turret);
    return { turret, pod, barrel, barrelBaseZ: 1.4, muzzle: new THREE.Vector3(0, 0, 2.95) };
  }
  // fighter_jet
  const jet = std(0x5b6670, 0.4, 0.6);
  const fus = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 3.6, 8, 14), jet);
  fus.rotation.x = Math.PI / 2;
  fus.castShadow = true;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.5, 14), jet);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 2.9;
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), c.glassMat);
  canopy.scale.set(0.8, 0.7, 1.9);
  canopy.position.set(0, 0.32, 1.2);
  const burner = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.1, 10), new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: 0.85 }));
  burner.rotation.x = -Math.PI / 2;
  burner.position.z = -2.7;
  for (const s of [-1, 1]) {
    const wing = box(2.3, 0.07, 1.7, jet, s * 1.35, -0.05, -0.5);
    wing.rotation.y = s * -0.42;
    const stab = box(1.1, 0.06, 0.8, jet, s * 0.75, 0, -2.1);
    stab.rotation.y = s * -0.35;
    const fin = box(0.07, 0.95, 0.9, jet, s * 0.32, 0.55, -1.95);
    fin.rotation.z = s * -0.22;
    const missile = cyl(0.07, 0.07, 1.2, c.darkMat, s * 1.5, -0.2, -0.3, 8);
    missile.rotation.x = Math.PI / 2;
    c.body.add(wing, stab, fin, missile);
  }
  c.body.add(fus, nose, canopy, burner);
  return { muzzle: new THREE.Vector3(0, -0.3, 1.2) };
}

/** Props added in v5. Returns per-frame animators (flag wave, fire flicker, chart bars). */
export function buildExtraProp(id: PropAssetId, g: THREE.Group): ((t: number) => void)[] {
  const anim: ((t: number) => void)[] = [];
  const wood = std(0x6b4b2b, 0.9, 0.02);
  const steel = std(0x22262e, 0.4, 0.7);

  if (id === "sandbags") {
    const sack = std(0xa58d68, 1, 0);
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 4 - row; i++) {
        const bag = box(0.9, 0.34, 0.52, sack, (i - (3 - row) / 2) * 0.92, 0.17 + row * 0.33, 0);
        bag.rotation.y = ((i + row) % 3) * 0.06 - 0.06;
        g.add(bag);
      }
    }
  } else if (id === "barrier") {
    const concrete = std(0x9a9a94, 0.95, 0);
    for (const x of [-1.05, 1.05]) {
      g.add(box(2, 0.85, 0.42, concrete, x, 0.43, 0), box(2, 0.12, 0.44, std(x < 0 ? 0xc92f2a : 0xf0ede6, 0.7, 0), x, 0.78, 0));
    }
  } else if (id === "street_lamp") {
    const bulb = new THREE.PointLight(0xffd9a0, 16, 12, 1.8);
    bulb.position.set(0.6, 4.1, 0);
    g.add(cyl(0.07, 0.1, 4.4, steel, 0, 2.2, 0, 8), box(0.8, 0.07, 0.07, steel, 0.36, 4.36, 0), box(0.3, 0.1, 0.18, glow(0xffd9a0, 2.2), 0.62, 4.28, 0), bulb);
  } else if (id === "palm_tree") {
    const trunk = cyl(0.13, 0.22, 4.4, std(0x7a6244, 0.9, 0), 0, 2.2, 0, 8);
    trunk.rotation.z = 0.06;
    const crown = new THREE.Group();
    crown.position.set(0.13, 4.4, 0);
    const leaf = std(0x4f7a3a, 0.8, 0);
    for (let i = 0; i < 8; i++) {
      const arm = new THREE.Group();
      arm.rotation.y = (i / 8) * Math.PI * 2;
      const frond = box(0.28, 0.04, 1.9, leaf, 0, -0.28, 0.9);
      frond.rotation.x = 0.42;
      arm.add(frond);
      crown.add(arm);
    }
    g.add(trunk, crown);
    anim.push((t) => (crown.rotation.z = Math.sin(t * 1.1) * 0.05));
  } else if (id === "tent") {
    const canvas = std(0x5d6a4c, 0.95, 0);
    const body = new THREE.Mesh(new THREE.ConeGeometry(1.9, 2, 4), canvas);
    body.rotation.y = Math.PI / 4;
    body.position.y = 1;
    body.castShadow = true;
    const door = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.2, 3), std(0x1a1d16, 1, 0));
    door.position.set(0, 0.6, 1.02);
    door.rotation.x = -0.34;
    g.add(body, door, cyl(0.03, 0.03, 2.3, wood, 0, 1.15, 0, 6));
  } else if (id === "campfire") {
    for (let i = 0; i < 4; i++) {
      const log = cyl(0.07, 0.07, 0.9, wood, 0, 0.12, 0, 7);
      log.rotation.order = "YXZ";
      log.rotation.set(Math.PI / 2, (i / 4) * Math.PI, 0);
      g.add(log);
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      g.add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), std(0x5a5a56, 1, 0)).translateX(Math.cos(a) * 0.62).translateZ(Math.sin(a) * 0.62).translateY(0.08));
    }
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.9, 8), new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: 0.9 }));
    flame.position.y = 0.6;
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.55, 8), new THREE.MeshBasicMaterial({ color: 0xffe08a }));
    core.position.y = 0.45;
    const light = new THREE.PointLight(0xff9a4a, 16, 10, 1.8);
    light.position.y = 0.9;
    g.add(flame, core, light);
    anim.push((t) => {
      flame.scale.set(1 + Math.sin(t * 13) * 0.12, 1 + Math.sin(t * 9) * 0.22, 1 + Math.cos(t * 11) * 0.12);
      light.intensity = 14 + Math.sin(t * 17) * 3 + Math.sin(t * 31) * 2;
    });
  } else if (id === "flag") {
    g.add(cyl(0.04, 0.05, 4.4, steel, 0, 2.2, 0, 8));
    const cloth = std(0x1f6f6a, 0.8, 0);
    const segs: THREE.Group[] = [];
    let parent: THREE.Object3D = g;
    for (let i = 0; i < 5; i++) {
      const seg = new THREE.Group();
      seg.position.set(i === 0 ? 0.04 : 0.36, i === 0 ? 3.85 : 0, 0);
      const piece = box(0.36, 0.95, 0.025, i === 2 ? std(0xe0b84a, 0.7, 0) : cloth, 0.18, 0, 0);
      seg.add(piece);
      parent.add(seg);
      segs.push(seg);
      parent = seg;
    }
    anim.push((t) => segs.forEach((seg, i) => (seg.rotation.y = Math.sin(t * 3.2 - i * 0.7) * 0.26)));
  } else if (id === "podium") {
    const top = box(0.9, 0.06, 0.6, wood, 0, 1.14, 0.04);
    top.rotation.x = -0.25;
    const mic = cyl(0.012, 0.012, 0.36, steel, 0.2, 1.32, 0, 6);
    g.add(box(0.8, 1.1, 0.5, wood, 0, 0.55, 0), top, mic, new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), steel).translateX(0.2).translateY(1.52));
  } else if (id === "screen") {
    g.add(cyl(0.04, 0.05, 1.3, steel, -1, 0.65, 0, 6), cyl(0.04, 0.05, 1.3, steel, 1, 0.65, 0, 6), box(2.8, 1.7, 0.08, steel, 0, 2.05, 0));
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.5), glow(0x1d5f8a, 1.1));
    panel.position.set(0, 2.05, 0.05);
    g.add(panel);
    const bars: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 1), glow(i % 2 ? 0x7fe0ff : 0xffc46a, 1.8));
      bar.position.set(-0.95 + i * 0.38, 1.5, 0.06);
      bars.push(bar);
      g.add(bar);
    }
    anim.push((t) =>
      bars.forEach((bar, i) => {
        const h = 0.3 + (Math.sin(t * 1.4 + i * 0.9) * 0.5 + 0.5) * 0.85;
        bar.scale.y = h;
        bar.position.y = 1.42 + h / 2;
      }),
    );
  } else if (id === "market_stall") {
    g.add(box(2.4, 0.08, 1.1, wood, 0, 0.9, 0));
    for (const sx of [-1.15, 1.15]) for (const sz of [-0.5, 0.5]) g.add(cyl(0.035, 0.035, 2.3, wood, sx, 1.15, sz, 6));
    const awning = box(2.7, 0.05, 1.5, std(0xb23a32, 0.9, 0), 0, 2.32, 0.1);
    awning.rotation.x = 0.16;
    g.add(awning, box(0.6, 0.05, 1.52, std(0xf0e2c4, 0.9, 0), 0, 2.35, 0.1).rotateX(0.16));
    const goods = [0xd98a2b, 0x8a2f2a, 0x4f7a3a, 0xe0c060, 0x6a4a8a, 0xc9a070];
    goods.forEach((color, i) => {
      const item = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), std(color, 0.7, 0));
      item.position.set(-0.9 + i * 0.36, 1.06, (i % 2) * 0.3 - 0.15);
      item.castShadow = true;
      g.add(item);
    });
  } else if (id === "watchtower") {
    for (const sx of [-0.9, 0.9]) {
      for (const sz of [-0.9, 0.9]) {
        const leg = cyl(0.07, 0.09, 4.4, wood, sx, 2.2, sz, 6);
        leg.rotation.set(sz * -0.06, 0, sx * 0.06);
        g.add(leg);
      }
    }
    g.add(box(2.3, 0.12, 2.3, wood, 0, 4.3, 0));
    for (const s of [-1, 1]) g.add(box(2.3, 0.7, 0.06, wood, 0, 4.75, s * 1.12), box(0.06, 0.7, 2.3, wood, s * 1.12, 4.75, 0));
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 0.9, 4), std(0x4a3524, 0.9, 0));
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 6.3;
    roof.castShadow = true;
    g.add(roof);
    for (const sx of [-0.9, 0.9]) for (const sz of [-0.9, 0.9]) g.add(cyl(0.04, 0.04, 1.5, wood, sx, 5.1, sz, 5));
    for (let i = 0; i < 9; i++) g.add(box(0.5, 0.04, 0.04, wood, 0, 0.4 + i * 0.44, 1.02));
  }
  return anim;
}
