import * as THREE from "three";
import type { AnimClipId, CharacterSpec } from "./catalog";
import type { JointPose } from "./humanoid";

interface Mats {
  jacket: THREE.Material;
  accent: THREE.Material;
  hair: THREE.Material;
}
export interface LookParts {
  spec: CharacterSpec;
  group: THREE.Group;
  head: THREE.Group;
  pelvis: THREE.Group;
  handL: THREE.Group;
  handR: THREE.Group;
  mats: Mats;
}

const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
};
const std = (color: number, roughness = 0.6, metalness = 0.2) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

/** Headgear, hair, glasses, robe and hand props added in v5. Returns the hidden stool used by the sit clip. */
export function buildExtraLooks(p: LookParts): THREE.Object3D {
  const { spec, head, pelvis, handL, handR, mats } = p;
  const bw = spec.build;
  const gold = std(0xd9ae4a, 0.3, 0.85);
  const dark = std(0x15171b, 0.6, 0.3);
  const steel = std(0xb9c0c8, 0.28, 0.85);
  const wood = std(0x5a3c24, 0.85, 0.02);

  // Head wrap that leaves the face open (phi gap centred on +Z).
  const wrap = (mat: THREE.Material, r: number) => {
    const m = mesh(new THREE.SphereGeometry(r, 18, 14, Math.PI / 2 + 0.72, Math.PI * 2 - 1.44), mat, 0, 0.078, -0.004);
    m.scale.set(1, 1.08, 1.02);
    return m;
  };

  switch (spec.headgear) {
    case "hijab":
      head.add(wrap(mats.accent, 0.146), mesh(new THREE.CylinderGeometry(0.125, 0.21, 0.2, 14, 1, true), mats.accent, 0, -0.1, -0.01));
      break;
    case "keffiyeh": {
      const agal = mesh(new THREE.TorusGeometry(0.118, 0.016, 8, 20), dark, 0, 0.165, 0);
      agal.rotation.x = Math.PI / 2;
      head.add(wrap(mats.accent, 0.148), mesh(new THREE.BoxGeometry(0.27, 0.3, 0.03), mats.accent, 0, -0.06, -0.13), agal);
      break;
    }
    case "cap":
      head.add(
        mesh(new THREE.SphereGeometry(0.14, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.accent, 0, 0.1, 0),
        mesh(new THREE.BoxGeometry(0.17, 0.016, 0.12), mats.accent, 0, 0.11, 0.17),
      );
      break;
    case "crown": {
      const turban = mesh(new THREE.SphereGeometry(0.15, 16, 12), mats.accent, 0, 0.14, 0);
      turban.scale.set(1.06, 0.72, 1.06);
      head.add(turban, mesh(new THREE.CylinderGeometry(0.13, 0.118, 0.08, 8, 1, true), gold, 0, 0.215, 0));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        head.add(mesh(new THREE.ConeGeometry(0.02, 0.06, 5), gold, Math.cos(a) * 0.125, 0.285, Math.sin(a) * 0.125));
      }
      break;
    }
    case "hat":
      head.add(
        mesh(new THREE.CylinderGeometry(0.25, 0.27, 0.02, 20), mats.accent, 0, 0.14, 0),
        mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.11, 16), mats.accent, 0, 0.2, 0),
      );
      break;
    case "pilot":
      head.add(
        mesh(new THREE.SphereGeometry(0.152, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), std(0xd9dde2, 0.4, 0.3), 0, 0.09, 0),
        mesh(new THREE.BoxGeometry(0.2, 0.06, 0.07), std(0x111820, 0.15, 0.9), 0, 0.1, 0.11),
        mesh(new THREE.BoxGeometry(0.08, 0.06, 0.06), dark, 0, 0.02, 0.12),
      );
      break;
    case "knight":
      head.add(
        mesh(new THREE.SphereGeometry(0.15, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.66), steel, 0, 0.085, 0),
        mesh(new THREE.BoxGeometry(0.025, 0.12, 0.02), steel, 0, 0.07, 0.135),
        mesh(new THREE.BoxGeometry(0.03, 0.1, 0.2), mats.accent, 0, 0.25, -0.02),
      );
      break;
    default:
      break;
  }

  if (spec.headgear === "none" || spec.headgear === "cap") {
    if (spec.hairStyle === "long") {
      const back = mesh(new THREE.SphereGeometry(0.14, 14, 12), mats.hair, 0, 0.01, -0.045);
      back.scale.set(1.02, 1.55, 0.72);
      head.add(back);
    } else if (spec.hairStyle === "bun") {
      head.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), mats.hair, 0, 0.15, -0.12));
    }
  }

  if (spec.glasses) {
    for (const s of [-1, 1]) {
      const ring = mesh(new THREE.TorusGeometry(0.026, 0.005, 6, 16), dark, 0.04 * s, 0.084, 0.118);
      ring.castShadow = false;
      head.add(ring);
    }
    head.add(mesh(new THREE.BoxGeometry(0.03, 0.005, 0.005), dark, 0, 0.086, 0.119));
  }

  if (spec.robe) {
    const robe = mesh(new THREE.CylinderGeometry(0.175 * bw, 0.31 * bw, 0.84, 16, 1, true), mats.jacket, 0, -0.44, 0);
    robe.scale.z = 0.8;
    pelvis.add(robe);
  }

  if (spec.prop === "sword") {
    const g = new THREE.Group();
    const hilt = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.13, 8), dark, 0, 0, 0.02);
    hilt.rotation.x = Math.PI / 2;
    g.add(mesh(new THREE.BoxGeometry(0.035, 0.012, 0.82), steel, 0, 0, 0.5), mesh(new THREE.BoxGeometry(0.16, 0.025, 0.03), gold, 0, 0, 0.09), hilt);
    g.position.set(0, -0.05, 0.02);
    g.rotation.x = 0.35;
    handR.add(g);
  } else if (spec.prop === "bag") {
    handL.add(mesh(new THREE.BoxGeometry(0.07, 0.24, 0.32), std(0x4a3323, 0.7, 0.05), 0, -0.2, 0));
  } else if (spec.prop === "camera") {
    const g = new THREE.Group();
    const lens = mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.12, 12), dark, 0, 0, 0.16);
    lens.rotation.x = Math.PI / 2;
    g.add(mesh(new THREE.BoxGeometry(0.14, 0.13, 0.22), dark), lens);
    g.position.set(0, -0.06, 0.06);
    handR.add(g);
  } else if (spec.prop === "medkit") {
    const red = std(0xc92f2a, 0.5, 0.05);
    handL.add(
      mesh(new THREE.BoxGeometry(0.08, 0.2, 0.28), std(0xf1efea, 0.6, 0.05), 0, -0.2, 0),
      mesh(new THREE.BoxGeometry(0.006, 0.12, 0.04), red, 0.042, -0.2, 0),
      mesh(new THREE.BoxGeometry(0.006, 0.04, 0.12), red, 0.042, -0.2, 0),
    );
  } else if (spec.prop === "cane") {
    handR.add(mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.86, 8), wood, 0, -0.42, 0.03));
  }

  const stool = new THREE.Group();
  stool.add(mesh(new THREE.BoxGeometry(0.44, 0.06, 0.42), wood, 0, 0.42, -0.03));
  for (const sx of [-0.18, 0.18]) for (const sz of [-0.19, 0.13]) stool.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 6), wood, sx, 0.2, sz));
  stool.scale.setScalar(spec.height);
  stool.visible = false;
  p.group.add(stool);
  return stool;
}

/** Target joint angles for the sixteen clips added in v5. Mutates the neutral pose in place. */
export function extraClipPose(clip: AnimClipId, p: JointPose, t: number, time: number, gait: number): void {
  const arms = (upper: number, fore: number, spread = 0) => {
    p.armLX = upper;
    p.armRX = upper;
    p.forearmLX = fore;
    p.forearmRX = fore;
    p.armLZ = spread;
    p.armRZ = -spread;
  };
  const legs = (thigh: number, shin: number, foot = 0) => {
    p.thighLX = thigh;
    p.thighRX = thigh;
    p.shinLX = shin;
    p.shinRX = shin;
    p.footLX = foot;
    p.footRX = foot;
  };

  switch (clip) {
    case "sit":
      p.pelvisY = 0.55;
      legs(-1.5, 1.5);
      p.thighLZ = 0.1;
      p.thighRZ = -0.1;
      arms(-0.55, -0.75);
      p.spineRotX = 0.04 + Math.sin(time * 1.8) * 0.015;
      p.headRotY = Math.sin(time * 0.5) * 0.2;
      break;
    case "kneel":
      p.pelvisY = 0.5;
      legs(0, 1.57, 0.9);
      arms(-0.2, -0.35);
      p.spineRotX = 0.08;
      p.headRotX = 0.16;
      break;
    case "think":
      p.pelvisX = Math.sin(time * 0.6) * 0.02;
      p.armRX = -0.75;
      p.armRZ = 0.25;
      p.forearmRX = -2.2;
      p.armLX = -0.35;
      p.armLZ = -0.45;
      p.forearmLX = -1.45;
      p.headRotX = 0.12;
      p.headRotZ = 0.08;
      p.headRotY = Math.sin(time * 0.7) * 0.1;
      break;
    case "clap": {
      const beat = Math.sin(time * 13);
      arms(-1.05, -1.15);
      p.armLZ = -0.32 + beat * 0.12;
      p.armRZ = 0.32 - beat * 0.12;
      p.headRotX = -0.05;
      break;
    }
    case "bow": {
      const k = Math.sin(Math.min(1, t / 2) * Math.PI);
      p.pelvisRotX = k * 0.35;
      p.spineRotX = k * 0.7;
      p.headRotX = k * 0.3;
      legs(-k * 0.35, 0.04);
      p.armRX = -k * 0.9;
      p.armRZ = k * 0.5;
      p.forearmRX = -0.22 - k * 1.7;
      break;
    }
    case "shout":
      p.pelvisY = 0.9;
      p.spineRotX = 0.22;
      p.spineRotY = Math.sin(time * 22) * 0.02;
      p.headRotX = -0.3;
      arms(0.35, -0.9, 0.55);
      p.thighLX = -0.25;
      p.shinLX = 0.3;
      p.thighRX = 0.2;
      p.shinRX = 0.2;
      p.jawOpen = 1;
      break;
    case "cry":
      p.pelvisY = 0.9;
      p.spineRotX = 0.3 + Math.sin(time * 7) * 0.03;
      p.headRotX = 0.35;
      arms(-1.35, -2.25, -0.3);
      break;
    case "laugh": {
      const h = Math.abs(Math.sin(time * 9));
      p.pelvisY = 0.94 + h * 0.015;
      p.spineRotX = -0.12 + h * 0.08;
      p.headRotX = -0.28 + h * 0.1;
      arms(-0.45, -1.5, -0.2);
      p.jawOpen = 0.6 + h * 0.4;
      break;
    }
    case "jump": {
      const u = Math.min(1, t / 1.1);
      const crouch = u < 0.25 ? u / 0.25 : u > 0.7 ? Math.max(0, 1 - (u - 0.7) / 0.3) * 0.7 : 0;
      const air = u >= 0.25 && u <= 0.7 ? Math.sin(((u - 0.25) / 0.45) * Math.PI) : 0;
      const bend = crouch * 0.9 + air * 0.55;
      p.pelvisY = 0.94 - crouch * 0.26 + air * 0.72;
      legs(-bend, bend * 1.7, air * 0.5);
      p.spineRotX = crouch * 0.35 - air * 0.1;
      arms(crouch * 0.6 - air * 2.6, -0.3);
      break;
    }
    case "dodge": {
      const k = Math.sin(Math.min(1, t / 0.9) * Math.PI);
      p.pelvisX = k * 0.42;
      p.pelvisY = 0.94 - k * 0.3;
      p.pelvisRotZ = -k * 0.3;
      p.spineRotZ = -k * 0.35;
      p.spineRotX = k * 0.25;
      p.thighLX = -k * 0.6;
      p.shinLX = k * 1.1;
      p.thighRX = -k * 0.3;
      p.thighRZ = -k * 0.5;
      p.shinRX = k * 0.7;
      arms(-0.8 * k, -0.22 - 1.3 * k);
      break;
    }
    case "throw": {
      const u = Math.min(1, t / 1.2);
      const w = u < 0.35 ? u / 0.35 : 1;
      const r = u < 0.35 ? 0 : Math.min(1, (u - 0.35) / 0.22);
      const rest = 1 - (u > 0.6 ? (u - 0.6) / 0.4 : 0);
      p.chestRotY = (-0.6 * w + 1.15 * r) * rest;
      p.pelvisRotY = (-0.3 * w + 0.6 * r) * rest;
      p.spineRotX = 0.3 * r * rest;
      p.armRX = (-2.9 * w + 1.9 * r) * (0.1 + rest * 0.9);
      p.forearmRX = -1.3 * w + 1.15 * r;
      p.armLX = -0.9 * w * (1 - r);
      p.forearmLX = -0.6;
      p.thighLX = -0.3 * w;
      p.shinLX = 0.3 * w;
      p.thighRX = 0.25 * w;
      break;
    }
    case "crawl": {
      const s = Math.sin(gait);
      p.pelvisY = 0.26;
      p.pelvisRotX = 1.38;
      p.spineRotX = -0.12;
      p.headRotX = -0.85;
      p.armLX = -2.75 + s * 0.4;
      p.armRX = -2.75 - s * 0.4;
      p.armLZ = 0.35;
      p.armRZ = -0.35;
      p.forearmLX = -0.5 - Math.max(0, s) * 0.6;
      p.forearmRX = -0.5 - Math.max(0, -s) * 0.6;
      p.thighLX = 0.1 - Math.max(0, s) * 0.5;
      p.thighRX = 0.1 - Math.max(0, -s) * 0.5;
      p.thighLZ = 0.25;
      p.thighRZ = -0.25;
      p.shinLX = 0.25 + Math.max(0, s) * 0.9;
      p.shinRX = 0.25 + Math.max(0, -s) * 0.9;
      break;
    }
    case "look_around": {
      const s = Math.sin(time * 1.3);
      p.headRotY = s * 0.95;
      p.chestRotY = s * 0.32;
      p.pelvisRotY = s * 0.12;
      p.armRX = -1.55;
      p.armRZ = 0.35;
      p.forearmRX = -2;
      break;
    }
    case "handshake": {
      const s = Math.sin(time * 9) * 0.07;
      p.spineRotX = 0.1;
      p.armRX = -0.95 + s;
      p.armRZ = 0.12;
      p.forearmRX = -0.55 - s;
      p.headRotX = 0.05;
      break;
    }
    case "pray": {
      const s = Math.sin(time * 1.2) * 0.03;
      arms(-0.75 + s, -1.45, 0.12);
      p.headRotX = -0.12 + s;
      break;
    }
    case "phone":
      p.pelvisX = Math.sin(time * 0.7) * 0.02;
      p.armRX = -0.55;
      p.armRZ = -0.35;
      p.forearmRX = -2.35;
      p.headRotZ = 0.14;
      p.headRotY = Math.sin(time * 0.6) * 0.15;
      p.jawOpen = 0.2 + Math.abs(Math.sin(time * 8)) * 0.4;
      break;
    default:
      break;
  }
}
