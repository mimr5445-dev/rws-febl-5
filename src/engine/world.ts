import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { AudioKit } from "./audio";
import { POSITIONS } from "./assets";
import { decalTexture, metalTexture, sandTexture, smokeSprite, softSprite, stoneTexture } from "./textures";
import type { RakanScript } from "./validate";

export type FrameInfo = {
  progress: number;
  duration: number;
  caption: string | null;
  black: number;
  ended: boolean;
  running: boolean;
};

type Vec3 = [number, number, number];
type Mood = "calm" | "angry" | "focused";

const mulberry32 = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const posVec = (id: string): THREE.Vector3 => {
  const p: Vec3 = POSITIONS[id] ?? [0, 0, 0];
  return new THREE.Vector3(p[0], p[1], p[2]);
};

const nearestNamed = (point: THREE.Vector3): string => {
  let best = "center";
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const [id, value] of Object.entries(POSITIONS)) {
    const distance = Math.hypot(value[0] - point.x, value[2] - point.z);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = id;
    }
  }
  return best;
};

const disposeObject = (root: THREE.Object3D) => {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(material)) material.forEach((m) => m.dispose());
    else if (material) material.dispose();
  });
};

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    vignette: { value: 0.62 },
    grain: { value: 0.055 },
  },
  vertexShader: `varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `uniform sampler2D tDiffuse;
    uniform float time;
    uniform float vignette;
    uniform float grain;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      float luma = dot(color.rgb, vec3(0.299, 0.587, 0.114));
      color.rgb = mix(vec3(luma), color.rgb, 1.12);
      color.rgb = (color.rgb - 0.5) * 1.05 + 0.5;
      color.r *= 1.025;
      color.b *= 0.985;
      vec2 centered = vUv - 0.5;
      float falloff = 1.0 - dot(centered, centered) * vignette * 1.9;
      color.rgb *= clamp(falloff, 0.35, 1.0);
      float noise = hash(vUv * 1024.0 + fract(time)) - 0.5;
      color.rgb += noise * grain * (1.0 - luma * 0.55);
      gl_FragColor = color;
    }`,
};

type ActorStyle = {
  jacket: number;
  pants: number;
  skin: number;
  accent: number;
  hat: "scarf" | "beret" | "cap" | "turban";
  beard: boolean;
};

const ACTOR_STYLE: Record<string, ActorStyle> = {
  mirza: { jacket: 0x26282c, pants: 0x181a1e, skin: 0xb9885f, accent: 0xc06c2c, hat: "scarf", beard: true },
  dania: { jacket: 0x1c4347, pants: 0x14181a, skin: 0xcaa06f, accent: 0x2f7d7d, hat: "cap", beard: false },
  capt_fares: { jacket: 0x353d29, pants: 0x2a2f21, skin: 0xa8785a, accent: 0x1d2318, hat: "beret", beard: true },
  selim: { jacket: 0x58544d, pants: 0x3b3934, skin: 0xbb9168, accent: 0xd6d0c1, hat: "turban", beard: true },
};

const ACTOR_LABELS: Record<string, string> = {
  mirza: "راشد",
  dania: "دانيا",
  capt_fares: "كابتن فارس",
  selim: "سليم",
  breaker: "الكاسر",
};

class Humanoid {
  readonly group = new THREE.Group();
  private legL: THREE.Group;
  private legR: THREE.Group;
  private armL: THREE.Group;
  private armR: THREE.Group;
  private torso: THREE.Mesh;
  private headGroup: THREE.Group;
  private nameSprite: THREE.Sprite;
  private shadow: THREE.Mesh;
  private walkPhase = 0;
  private mood: Mood = "calm";
  private move: { from: THREE.Vector3; to: THREE.Vector3; start: number; dur: number } | null = null;
  private action: "idle" | "walk" | "run" | "point" | "aim" = "idle";
  private actionUntil = 0;

  constructor(id: string, name: string, shadowTexture: THREE.Texture, glowTexture: THREE.Texture) {
    const style = ACTOR_STYLE[id] ?? ACTOR_STYLE.mirza;

    const jacket = new THREE.MeshStandardMaterial({ color: style.jacket, roughness: 0.86 });
    const pants = new THREE.MeshStandardMaterial({ color: style.pants, roughness: 0.92 });
    const skin = new THREE.MeshStandardMaterial({ color: style.skin, roughness: 0.58 });
    const accent = new THREE.MeshStandardMaterial({ color: style.accent, roughness: 0.62 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x100c08, roughness: 0.72 });

    const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.1, 4, 10), pants);
    pelvis.rotation.x = Math.PI / 2;
    pelvis.position.y = 0.99;

    this.torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.185, 0.32, 6, 12), jacket);
    this.torso.position.y = 1.32;
    this.torso.scale.set(1.06, 1, 0.82);
    this.torso.castShadow = true;

    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.52, 0.2), accent);
    strap.position.set(0.1, 1.3, 0.01);
    strap.rotation.z = 0.12;
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.055, 12), dark);
    belt.position.y = 1.06;

    this.headGroup = new THREE.Group();
    this.headGroup.position.y = 1.72;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.132, 18, 14), skin);
    head.scale.set(0.94, 1.08, 1);
    head.castShadow = true;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.075, 6), skin);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, -0.012, 0.128);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.022, 0.05), skin);
    brow.position.set(0, 0.052, 0.112);
    this.headGroup.add(head, nose, brow);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 6), dark);
      eye.position.set(0.046 * side, 0.018, 0.118);
      this.headGroup.add(eye);
    }
    if (style.beard) {
      const beard = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), style.hat === "turban" ? new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.9 }) : dark);
      beard.scale.set(0.92, 0.78, 0.72);
      beard.position.set(0, -0.075, 0.028);
      this.headGroup.add(beard);
    }
    if (style.hat === "scarf") {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.124, 0.052, 10, 20), accent);
      wrap.position.y = 0.026;
      wrap.rotation.x = Math.PI / 2.12;
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.03), accent);
      tail.position.set(-0.11, -0.06, -0.07);
      tail.rotation.set(0.16, 0, 0.35);
      this.headGroup.add(wrap, tail);
    } else if (style.hat === "beret") {
      const beret = new THREE.Mesh(new THREE.SphereGeometry(0.148, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2.25), accent);
      beret.scale.set(1.18, 0.6, 1.18);
      beret.position.y = 0.072;
      const peak = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.05), accent);
      peak.position.set(0.07, 0.13, 0.03);
      this.headGroup.add(beret, peak);
    } else if (style.hat === "cap") {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.142, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2.55), accent);
      cap.position.y = 0.058;
      cap.scale.set(1.05, 0.72, 1.05);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.018, 14, 1, false, 0, Math.PI), accent);
      brim.position.set(0, 0.036, 0.125);
      this.headGroup.add(cap, brim);
    } else if (style.hat === "turban") {
      const turban = new THREE.Mesh(new THREE.SphereGeometry(0.152, 16, 12), accent);
      turban.scale.set(1.1, 0.8, 1.1);
      turban.position.y = 0.042;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.026, 8, 18), accent);
      band.position.y = 0.012;
      band.rotation.x = Math.PI / 2;
      this.headGroup.add(turban, band);
    }

    const buildLeg = (side: 1 | -1) => {
      const hip = new THREE.Group();
      hip.position.set(0.115 * side, 0.94, 0);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.24, 4, 10), pants);
      thigh.position.y = -0.24;
      thigh.castShadow = true;
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.066, 0.22, 4, 10), pants);
      shin.position.y = -0.62;
      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), pants);
      knee.position.y = -0.45;
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.075, 0.23), dark);
      shoe.position.set(0, -0.855, 0.038);
      hip.add(thigh, shin, knee, shoe);
      return hip;
    };
    this.legL = buildLeg(-1);
    this.legR = buildLeg(1);

    const buildArm = (side: 1 | -1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(0.262 * side, 1.51, 0);
      const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), jacket);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.2, 4, 10), jacket);
      upper.position.y = -0.21;
      upper.castShadow = true;
      const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.18, 4, 10), jacket);
      fore.position.y = -0.53;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), skin);
      hand.position.y = -0.72;
      hand.scale.set(0.9, 1.15, 0.72);
      shoulder.add(deltoid, upper, fore, hand);
      return shoulder;
    };
    this.armL = buildArm(-1);
    this.armR = buildArm(1);

    const labelCanvas = document.createElement("canvas");
    labelCanvas.width = 256;
    labelCanvas.height = 80;
    const labelCtx = labelCanvas.getContext("2d")!;
    labelCtx.fillStyle = "rgba(10, 9, 7, 0.82)";
    labelCtx.beginPath();
    labelCtx.roundRect(8, 6, 240, 68, 20);
    labelCtx.fill();
    labelCtx.strokeStyle = "rgba(224, 193, 122, 0.55)";
    labelCtx.lineWidth = 2;
    labelCtx.stroke();
    labelCtx.fillStyle = "#e9d9a8";
    labelCtx.font = "600 34px 'IBM Plex Sans Arabic', sans-serif";
    labelCtx.textAlign = "center";
    labelCtx.textBaseline = "middle";
    labelCtx.fillText(name, 128, 42);
    const labelTexture = new THREE.CanvasTexture(labelCanvas);
    this.nameSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture, depthTest: false, transparent: true }));
    this.nameSprite.scale.set(1.42, 0.44, 1);
    this.nameSprite.position.y = 2.06;
    this.nameSprite.renderOrder = 900;

    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 1.6),
      new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, opacity: 0.85 }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.018;

    const rimGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.05, 1.05),
      new THREE.MeshBasicMaterial({ map: glowTexture, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending }),
    );
    rimGlow.rotation.x = -Math.PI / 2;
    rimGlow.position.y = 0.024;
    this.rimGlow = rimGlow;

    this.group.add(pelvis, this.torso, strap, belt, this.headGroup, this.legL, this.legR, this.armL, this.armR, this.nameSprite, this.shadow, rimGlow);
    this.group.visible = false;
    this.group.userData.entityId = id;
  }

  private rimGlow: THREE.Mesh;

  setHighlight(on: boolean) {
    const material = this.rimGlow.material as THREE.MeshBasicMaterial;
    material.opacity = on ? 0.55 : 0;
    material.color.set(on ? 0xe0c17a : 0xffffff);
  }

  revealAt(position: THREE.Vector3, mood: Mood) {
    this.group.position.copy(position);
    this.mood = mood;
    this.group.visible = true;
  }

  startMove(from: THREE.Vector3, to: THREE.Vector3, start: number, dur: number, mood: Mood, run: boolean) {
    this.move = { from: from.clone(), to: to.clone(), start, dur: Math.max(0.2, dur) };
    this.action = run ? "run" : "walk";
    this.mood = mood;
    this.group.position.copy(from);
    this.group.visible = true;
  }

  setAction(action: "idle" | "point" | "aim", until: number) {
    this.action = action;
    this.actionUntil = until;
  }

  getChestPosition(target = new THREE.Vector3()) {
    return target.set(this.group.position.x, this.group.position.y + 1.35, this.group.position.z);
  }

  update(now: number, dt: number) {
    if (!this.group.visible) return;
    let moving = false;
    if (this.move) {
      const t = THREE.MathUtils.clamp((now - this.move.start) / this.move.dur, 0, 1);
      if (t < 1) {
        moving = true;
        this.group.position.lerpVectors(this.move.from, this.move.to, t);
        const direction = this.move.to.clone().sub(this.move.from);
        direction.y = 0;
        if (direction.lengthSq() > 0.001) {
          const yaw = Math.atan2(direction.x, direction.z);
          this.group.rotation.y = THREE.MathUtils.lerp(this.group.rotation.y, yaw, Math.min(1, dt * 6));
        }
      } else {
        this.move = null;
        this.action = "idle";
      }
    }
    if (this.action !== "walk" && this.action !== "run" && now > this.actionUntil) this.action = "idle";

    const speed = this.action === "run" ? 9.6 : 6.1;
    if (moving) this.walkPhase += dt * speed;
    const anger = this.mood === "angry" ? 1.32 : this.mood === "focused" ? 1.08 : 0.82;
    const swing = moving ? Math.sin(this.walkPhase) * 0.6 * anger : 0;
    const kneeL = moving ? Math.max(0, Math.sin(this.walkPhase + Math.PI / 2)) * 0.55 : 0;
    const kneeR = moving ? Math.max(0, Math.sin(this.walkPhase + Math.PI * 1.5)) * 0.55 : 0;
    this.legL.rotation.x = swing;
    this.legR.rotation.x = -swing;
    this.legL.rotation.z = 0;
    this.legR.rotation.z = 0;
    this.armL.rotation.x = -swing * 0.82;
    this.armR.rotation.x = swing * 0.82;
    this.torso.rotation.x = moving ? 0.055 + (this.mood === "angry" ? 0.075 : 0) : 0.015;
    this.torso.rotation.y = moving ? Math.sin(this.walkPhase * 0.5) * 0.075 : 0;
    this.group.position.y = moving ? Math.abs(Math.cos(this.walkPhase)) * 0.045 : 0;

    if (this.action === "point" || this.action === "aim") {
      this.armR.rotation.x = -Math.PI / 2.15;
      this.armR.rotation.z = this.action === "aim" ? -0.26 : -0.1;
      this.armL.rotation.x = -Math.PI / 3.4;
      this.torso.rotation.y = -0.2;
    } else {
      this.armR.rotation.z = 0;
    }
    void kneeL;
    void kneeR;
    this.headGroup.rotation.y = this.action === "idle" ? Math.sin(now * 0.55) * 0.1 : 0;
  }
}

class Breaker {
  readonly group = new THREE.Group();
  private turret: THREE.Group;
  private barrel: THREE.Mesh;
  private wheels: THREE.Mesh[] = [];
  private recoil = 0;
  private move: { from: THREE.Vector3; to: THREE.Vector3; start: number; dur: number } | null = null;
  private bob = 0;

  constructor(shadowTexture: THREE.Texture, glowTexture: THREE.Texture, metalTextureMap: THREE.Texture) {
    const hullMat = new THREE.MeshStandardMaterial({ map: metalTextureMap, color: 0x4b5438, roughness: 0.58, metalness: 0.32 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x181b13, roughness: 0.82, metalness: 0.28 });
    const trackMat = new THREE.MeshStandardMaterial({ color: 0x191b15, roughness: 0.95, metalness: 0.18 });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.52, 1.38), hullMat);
    hull.position.y = 0.82;
    hull.castShadow = true;
    hull.receiveShadow = true;
    const glacis = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.36, 1.3), hullMat);
    glacis.position.set(1.42, 0.72, 0);
    glacis.rotation.z = -0.44;
    glacis.castShadow = true;
    const fenderL = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.055, 0.22), darkMat);
    fenderL.position.set(0, 1.02, 0.78);
    const fenderR = fenderL.clone();
    fenderR.position.z = -0.78;

    for (const side of [0.72, -0.72]) {
      const track = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.46, 0.36), trackMat);
      track.position.set(0, 0.44, side);
      track.castShadow = true;
      this.group.add(track);
      for (let i = -2; i <= 2; i += 1) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.12, 14), darkMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(i * 0.52, 0.44, side);
        wheel.castShadow = true;
        this.wheels.push(wheel);
        this.group.add(wheel);
      }
    }

    this.turret = new THREE.Group();
    this.turret.position.set(-0.18, 1.2, 0);
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.64, 0.38, 18), hullMat);
    dome.castShadow = true;
    const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.09, 12), darkMat);
    hatch.position.set(-0.12, 0.23, 0);
    const commander = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.16, 10), darkMat);
    commander.position.set(-0.32, 0.32, 0.02);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.05, 6), darkMat);
    antenna.position.set(-0.3, 0.85, -0.16);
    antenna.rotation.z = -0.12;
    this.barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.084, 1.85, 14), darkMat);
    this.barrel.rotation.z = Math.PI / 2;
    this.barrel.position.set(1.22, 0.02, 0);
    const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.108, 0.2, 12), darkMat);
    brake.rotation.z = Math.PI / 2;
    brake.position.set(2.12, 0.02, 0);
    const mantlet = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), darkMat);
    mantlet.position.set(0.46, 0.02, 0);
    this.turret.add(dome, hatch, commander, antenna, this.barrel, brake, mantlet);

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.42, 8), darkMat);
    exhaust.position.set(-1.16, 1.12, -0.52);
    exhaust.rotation.x = 0.22;

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 2.4),
      new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, opacity: 0.9 }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.026;

    const rimGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 2.2),
      new THREE.MeshBasicMaterial({ map: glowTexture, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending }),
    );
    rimGlow.rotation.x = -Math.PI / 2;
    rimGlow.position.y = 0.032;
    this.rimGlow = rimGlow;

    this.group.add(hull, glacis, fenderL, fenderR, this.turret, exhaust, shadow, rimGlow);
    this.group.visible = false;
    this.group.userData.entityId = "breaker";
  }

  private rimGlow: THREE.Mesh;

  setHighlight(on: boolean) {
    const material = this.rimGlow.material as THREE.MeshBasicMaterial;
    material.opacity = on ? 0.5 : 0;
    material.color.set(on ? 0xe0c17a : 0xffffff);
  }

  revealAt(position: THREE.Vector3) {
    this.group.position.copy(position);
    this.group.visible = true;
  }

  startDrive(from: THREE.Vector3, to: THREE.Vector3, start: number, dur: number) {
    this.move = { from: from.clone(), to: to.clone(), start, dur: Math.max(0.4, dur) };
    this.group.position.copy(from);
    this.group.visible = true;
  }

  fire() {
    this.recoil = 1;
  }

  muzzleWorld(target = new THREE.Vector3()) {
    return this.turret.localToWorld(target.set(2.22, 0.02, 0));
  }

  aimAt(point: THREE.Vector3) {
    const dir = point.clone().sub(this.group.position);
    this.turret.rotation.y = -Math.atan2(dir.z, dir.x);
    this.group.rotation.y = 0;
  }

  isMoving(now: number) {
    return Boolean(this.move && (now - this.move.start) / this.move.dur < 1);
  }

  update(now: number, dt: number) {
    if (!this.group.visible) return;
    if (this.move) {
      const t = THREE.MathUtils.clamp((now - this.move.start) / this.move.dur, 0, 1);
      this.group.position.lerpVectors(this.move.from, this.move.to, t);
      const direction = this.move.to.clone().sub(this.move.from);
      direction.y = 0;
      if (direction.lengthSq() > 0.001) this.group.rotation.y = -Math.atan2(direction.z, direction.x);
      this.bob += dt * 8.5;
      this.group.position.y = Math.abs(Math.sin(this.bob)) * 0.032;
      for (const wheel of this.wheels) wheel.rotation.y += dt * 3.2;
      if (t >= 1) this.move = null;
    }
    if (this.recoil > 0) {
      this.recoil = Math.max(0, this.recoil - dt * 2.3);
      this.barrel.position.x = 1.22 - Math.sin(this.recoil * Math.PI * 0.5) * 0.34;
    }
  }
}

class Burst {
  private points: THREE.Points;
  private velocities: Float32Array;
  private life: number;
  private maxLife: number;
  private gravity: number;
  private material: THREE.PointsMaterial;
  private geometry: THREE.BufferGeometry;

  constructor(scene: THREE.Scene, origin: THREE.Vector3, options: { count: number; color: number; speed: number; up: number; gravity: number; life: number; size: number; opacity?: number }, seed: number) {
    const rand = mulberry32(seed);
    const positions = new Float32Array(options.count * 3);
    this.velocities = new Float32Array(options.count * 3);
    for (let i = 0; i < options.count; i += 1) {
      positions[i * 3] = origin.x;
      positions[i * 3 + 1] = origin.y;
      positions[i * 3 + 2] = origin.z;
      const angle = rand() * Math.PI * 2;
      const elevation = rand() * Math.PI * 0.52;
      const speed = options.speed * (0.35 + rand() * 0.8);
      this.velocities[i * 3] = Math.cos(angle) * Math.cos(elevation) * speed;
      this.velocities[i * 3 + 1] = Math.sin(elevation) * speed + options.up;
      this.velocities[i * 3 + 2] = Math.sin(angle) * Math.cos(elevation) * speed;
    }
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    this.material = new THREE.PointsMaterial({
      color: options.color,
      size: options.size,
      transparent: true,
      opacity: options.opacity ?? 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(this.geometry, this.material);
    this.life = options.life;
    this.maxLife = options.life;
    this.gravity = options.gravity;
    scene.add(this.points);
  }

  update(dt: number, scene: THREE.Scene): boolean {
    this.life -= dt;
    if (this.life <= 0) {
      scene.remove(this.points);
      this.geometry.dispose();
      this.material.dispose();
      return false;
    }
    const positions = this.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < positions.count; i += 1) {
      this.velocities[i * 3 + 1] -= this.gravity * dt;
      positions.setXYZ(
        i,
        positions.getX(i) + this.velocities[i * 3] * dt,
        Math.max(0.02, positions.getY(i) + this.velocities[i * 3 + 1] * dt),
        positions.getZ(i) + this.velocities[i * 3 + 2] * dt,
      );
    }
    positions.needsUpdate = true;
    this.material.opacity = (this.life / this.maxLife) ** 1.4 * 0.95;
    return true;
  }
}

class SmokePuff {
  private sprite: THREE.Sprite;
  private material: THREE.SpriteMaterial;
  private life: number;
  private maxLife: number;
  private velocity: THREE.Vector3;

  constructor(scene: THREE.Scene, texture: THREE.Texture, at: THREE.Vector3, seed: number, scale = 1) {
    const rand = mulberry32(seed);
    this.maxLife = 2.6 + rand() * 1.8;
    this.life = this.maxLife;
    this.material = new THREE.SpriteMaterial({ map: texture, transparent: true, opacity: 0.5, depthWrite: false, color: 0x6a6459 });
    this.sprite = new THREE.Sprite(this.material);
    this.sprite.position.copy(at);
    this.sprite.scale.setScalar((1.1 + rand() * 0.8) * scale);
    this.velocity = new THREE.Vector3((rand() - 0.5) * 0.5, 0.55 + rand() * 0.55, (rand() - 0.5) * 0.5);
    scene.add(this.sprite);
  }

  update(dt: number, scene: THREE.Scene): boolean {
    this.life -= dt;
    if (this.life <= 0) {
      scene.remove(this.sprite);
      this.material.dispose();
      return false;
    }
    this.sprite.position.addScaledVector(this.velocity, dt);
    this.velocity.multiplyScalar(0.985);
    const age = 1 - this.life / this.maxLife;
    this.sprite.scale.multiplyScalar(1 + dt * 0.55);
    this.material.opacity = (1 - age) ** 1.6 * 0.5;
    return true;
  }
}

class Ring {
  private mesh: THREE.Mesh;
  private material: THREE.MeshBasicMaterial;
  private life = 0.85;
  private maxLife = 0.85;

  constructor(scene: THREE.Scene, at: THREE.Vector3) {
    this.material = new THREE.MeshBasicMaterial({ color: 0xd8b273, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
    this.mesh = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.5, 40), this.material);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.set(at.x, 0.05, at.z);
    scene.add(this.mesh);
  }

  update(dt: number, scene: THREE.Scene): boolean {
    this.life -= dt;
    if (this.life <= 0) {
      scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.material.dispose();
      return false;
    }
    this.mesh.scale.setScalar(1 + (1 - this.life / this.maxLife) * 10);
    this.material.opacity = (this.life / this.maxLife) * 0.85;
    return true;
  }
}

class Decal {
  private mesh: THREE.Mesh;

  constructor(scene: THREE.Scene, texture: THREE.Texture, at: THREE.Vector3) {
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: 0.9, depthWrite: false }),
    );
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.set(at.x, 0.035, at.z);
    scene.add(this.mesh);
  }

  dispose(scene: THREE.Scene) {
    scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

class FlashLight {
  private light: THREE.PointLight;
  private life = 0.24;
  private max = 0.24;
  private base: number;

  constructor(scene: THREE.Scene, at: THREE.Vector3, color: number, intensity: number, distance: number) {
    this.light = new THREE.PointLight(color, intensity, distance, 2);
    this.light.position.copy(at);
    this.base = intensity;
    scene.add(this.light);
  }

  update(dt: number, scene: THREE.Scene): boolean {
    this.life -= dt;
    if (this.life <= 0) {
      scene.remove(this.light);
      return false;
    }
    this.light.intensity = (this.life / this.max) ** 2 * this.base;
    return true;
  }
}

type Scheduled = { time: number; cmd: Record<string, unknown> };

export class StudioWorld {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(48, 1, 0.1, 140);
  private composer: EffectComposer;
  private gradePass: ShaderPass;
  private stageGroup: THREE.Group | null = null;
  private actors = new Map<string, Humanoid>();
  private vehicles = new Map<string, Breaker>();
  private effects: { update: (dt: number, scene: THREE.Scene) => boolean }[] = [];
  private decals: Decal[] = [];
  private shells: { mesh: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; start: number; dur: number; height: number }[] = [];
  private scheduled: Scheduled[] = [];
  private pointer = 0;
  private time = 0;
  private duration = 0;
  private script: RakanScript | null = null;
  private playing = false;
  private ended = false;
  private audio = new AudioKit();
  private shadowTexture: THREE.Texture;
  private glowTexture: THREE.Texture;
  private smokeTexture: THREE.Texture;
  private decalMap: THREE.Texture;
  private cameraMove: { move: string; targetId: string; start: number; dur: number } | null = null;
  private captions: { text: string; until: number }[] = [];
  private blackUntil = -1;
  private blackStart = -1;
  private shake = 0;
  private raf: number | null = null;
  private last = 0;
  private rngSeed = 20250601;
  private onFrame?: (info: FrameInfo) => void;
  private disposed = false;
  private dust: THREE.Points;
  private dustField: Float32Array;
  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private highlightId: string | null = null;

  constructor(container: HTMLElement, onFrame?: (info: FrameInfo) => void) {
    this.onFrame = onFrame;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.renderer.domElement.style.display = "block";
    container.appendChild(this.renderer.domElement);

    this.shadowTexture = softSprite(1, 128);
    this.glowTexture = softSprite(0.9, 128);
    this.smokeTexture = smokeSprite();
    this.decalMap = decalTexture();

    const hemi = new THREE.HemisphereLight(0x4a4666, 0x0b0906, 0.72);
    const key = new THREE.DirectionalLight(0xffd7a4, 1.85);
    key.position.set(7, 10, 5);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -11;
    key.shadow.camera.right = 11;
    key.shadow.camera.top = 11;
    key.shadow.camera.bottom = -11;
    key.shadow.bias = -0.0012;
    const rim = new THREE.DirectionalLight(0x7c93c9, 0.85);
    rim.position.set(-8, 6, -7);
    const fill = new THREE.DirectionalLight(0xd9a45c, 0.32);
    fill.position.set(-2, 2.5, 8);
    this.scene.add(hemi, key, rim, fill);

    this.scene.fog = new THREE.FogExp2(0x16110c, 0.016);

    // سماء الغسق
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(70, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          top: { value: new THREE.Color(0x120f1c) },
          mid: { value: new THREE.Color(0x3a2418) },
          bottom: { value: new THREE.Color(0xb06a2c) },
        },
        vertexShader: `varying vec3 vPos;
          void main() {
            vPos = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `uniform vec3 top;
          uniform vec3 mid;
          uniform vec3 bottom;
          varying vec3 vPos;
          void main() {
            float h = normalize(vPos).y;
            vec3 color = mix(mid, top, smoothstep(0.02, 0.55, h));
            color = mix(bottom, color, smoothstep(-0.12, 0.16, h));
            gl_FragColor = vec4(color, 1.0);
          }`,
      }),
    );
    this.scene.add(sky);

    // غبار جوي حيّ
    const dustCount = 260;
    this.dustField = new Float32Array(dustCount * 3);
    const dustRand = mulberry32(4242);
    for (let i = 0; i < dustCount; i += 1) {
      this.dustField[i * 3] = (dustRand() - 0.5) * 18;
      this.dustField[i * 3 + 1] = dustRand() * 5.5;
      this.dustField[i * 3 + 2] = (dustRand() - 0.5) * 16;
    }
    const dustGeometry = new THREE.BufferGeometry();
    dustGeometry.setAttribute("position", new THREE.BufferAttribute(this.dustField, 3));
    this.dust = new THREE.Points(
      dustGeometry,
      new THREE.PointsMaterial({
        color: 0xe4c894,
        size: 0.035,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.scene.add(this.dust);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.62, 0.72, 0.82);
    this.composer.addPass(bloom);
    this.gradePass = new ShaderPass(GradeShader);
    this.gradePass.renderToScreen = true;
    this.composer.addPass(this.gradePass);

    const resize = () => {
      const width = container.clientWidth || 320;
      const height = container.clientHeight || 320;
      this.renderer.setSize(width, height, false);
      this.composer.setSize(width, height);
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();

    this.last = performance.now();
    const loop = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      if (this.playing) this.tick(dt);
      this.updateVisuals(dt);
      this.gradePass.uniforms.time.value = now / 1000;
      this.composer.render();
      this.emitFrame();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  load(script: RakanScript) {
    this.audio.stopAll();
    this.clearEntities();
    this.time = 0;
    this.ended = false;
    this.playing = false;
    this.pointer = 0;
    this.captions = [];
    this.blackUntil = -1;
    this.blackStart = -1;
    this.shake = 0;
    this.cameraMove = null;
    this.script = script;
    this.duration = script.duration;
    this.rngSeed = 20250601;

    this.buildStage(script.stage);
    this.scheduled = [...script.timeline]
      .sort((a, b) => Number(a.t) - Number(b.t))
      .map((cmd) => ({ time: Number(cmd.t), cmd }));

    for (const cmd of script.timeline) {
      if (cmd.do === "actor" && !this.actors.has(String(cmd.id))) {
        const id = String(cmd.id);
        const human = new Humanoid(id, ACTOR_LABELS[id] ?? id, this.shadowTexture, this.glowTexture);
        this.actors.set(id, human);
        this.scene.add(human.group);
      }
      if (cmd.do === "vehicle" && !this.vehicles.has(String(cmd.id))) {
        const vehicle = new Breaker(this.shadowTexture, this.glowTexture, metalTexture(33, [3, 3]));
        this.vehicles.set(String(cmd.id), vehicle);
        this.scene.add(vehicle.group);
      }
    }

    this.updateCamera(0);
    this.emitFrame();
  }

  play() {
    if (this.ended) this.restart();
    this.playing = true;
    this.last = performance.now();
  }

  pause() {
    this.playing = false;
    this.audio.stopAll();
  }

  restart() {
    if (!this.script) return;
    const script = this.script;
    this.audio.stopAll();
    this.load(script);
    this.playing = true;
  }

  setMuted(_muted: boolean) {}

  entities(): { id: string; label: string; kind: "actor" | "vehicle" }[] {
    const out: { id: string; label: string; kind: "actor" | "vehicle" }[] = [];
    for (const [id, human] of this.actors) {
      if (human.group.visible) out.push({ id, label: ACTOR_LABELS[id] ?? id, kind: "actor" });
    }
    for (const [id] of this.vehicles) out.push({ id, label: ACTOR_LABELS[id] ?? id, kind: "vehicle" });
    return out;
  }

  nearestPosition(id: string): string {
    const actor = this.actors.get(id);
    if (actor) return nearestNamed(actor.group.position);
    const vehicle = this.vehicles.get(id);
    if (vehicle) return nearestNamed(vehicle.group.position);
    return "center";
  }

  select(id: string | null) {
    this.highlightId = id;
    for (const [actorId, actor] of this.actors) actor.setHighlight(actorId === id);
    for (const [vehicleId, vehicle] of this.vehicles) vehicle.setHighlight(vehicleId === id);
  }

  pick(clientX: number, clientY: number): string | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(
      [...this.actors.values()].map((a) => a.group).concat([...this.vehicles.values()].map((v) => v.group)),
      true,
    );
    for (const hit of hits) {
      let node: THREE.Object3D | null = hit.object;
      while (node) {
        const id = node.userData.entityId as string | undefined;
        if (id) return id;
        node = node.parent;
      }
    }
    return null;
  }

  dispose() {
    this.disposed = true;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.audio.stopAll();
    this.clearEntities();
    this.shadowTexture.dispose();
    this.glowTexture.dispose();
    this.smokeTexture.dispose();
    this.decalMap.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private clearEntities() {
    for (const actor of this.actors.values()) {
      this.scene.remove(actor.group);
      disposeObject(actor.group);
    }
    for (const vehicle of this.vehicles.values()) {
      this.scene.remove(vehicle.group);
      disposeObject(vehicle.group);
    }
    this.actors.clear();
    this.vehicles.clear();
    this.effects = [];
    for (const decal of this.decals) decal.dispose(this.scene);
    this.decals = [];
    for (const shell of this.shells) {
      this.scene.remove(shell.mesh);
      shell.mesh.geometry.dispose();
      (shell.mesh.material as THREE.Material).dispose();
    }
    this.shells = [];
    if (this.stageGroup) {
      this.scene.remove(this.stageGroup);
      disposeObject(this.stageGroup);
      this.stageGroup = null;
    }
  }

  private buildStage(stage: string) {
    const group = new THREE.Group();
    const rand = mulberry32(99173);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(42, 36, 24, 24),
      new THREE.MeshStandardMaterial({ map: sandTexture(stage === "courtyard" ? 11 : 21, [9, 9]), roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    group.add(ground);

    const stoneMap = stoneTexture(7, [3, 3]);
    const stoneMapWide = stoneTexture(19, [5, 2]);

    const box = (w: number, h: number, d: number, x: number, z: number, map: THREE.Texture, windows: boolean) => {
      const building = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({ map, roughness: 0.94 }),
      );
      building.position.set(x, h / 2, z);
      building.castShadow = true;
      building.receiveShadow = true;
      group.add(building);
      if (!windows) return;
      const rows = Math.floor(h / 1.7);
      const cols = Math.max(1, Math.floor(w / 1.5));
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
          if (rand() < 0.44) {
            const lit = rand() < 0.52;
            const windowMesh = new THREE.Mesh(
              new THREE.PlaneGeometry(0.34, 0.48),
              new THREE.MeshStandardMaterial({
                color: 0x0a0806,
                emissive: lit ? 0xd9a45c : 0x0a0806,
                emissiveIntensity: lit ? 2.1 : 0.2,
              }),
            );
            windowMesh.position.set(
              x + (col - (cols - 1) / 2) * 1.45,
              1.12 + row * 1.72,
              z + d / 2 + 0.02,
            );
            group.add(windowMesh);
          }
        }
      }
    };

    if (stage === "old_city_alley") {
      box(3.6, 6.6, 3, -5.6, -1.2, stoneMap, true);
      box(2.8, 4.8, 2.4, -3.1, -3.2, stoneMapWide, true);
      box(3.2, 5.6, 2.8, 4.7, -1.9, stoneMap, true);
      box(2.6, 4.1, 2.2, 6.8, 1.5, stoneMapWide, false);
      box(3, 5.2, 2.6, -6.5, 2.5, stoneMap, true);
      box(1.7, 2.5, 1.5, 1.9, -5.3, stoneMapWide, false);

      const door = new THREE.Mesh(
        new THREE.PlaneGeometry(1.2, 2.15),
        new THREE.MeshStandardMaterial({ color: 0x120d08, emissive: 0xe4a75c, emissiveIntensity: 2.6 }),
      );
      door.position.set(0, 1.08, -6.45);
      group.add(door);
      const doorLight = new THREE.PointLight(0xe4a75c, 26, 8, 2);
      doorLight.position.set(0, 1.7, -5.9);
      group.add(doorLight);

      const wireMat = new THREE.LineBasicMaterial({ color: 0x060505 });
      for (const wire of [
        { y: 3.35, from: new THREE.Vector3(-6, 0, -0.9), to: new THREE.Vector3(6.5, 0, -0.5) },
        { y: 2.72, from: new THREE.Vector3(-6.2, 0, 1.4), to: new THREE.Vector3(6.7, 0, 2) },
      ]) {
        const mid = wire.from.clone().add(wire.to).multiplyScalar(0.5).setY(-0.5);
        const curve = new THREE.CatmullRomCurve3([
          wire.from.clone().setY(wire.y),
          new THREE.Vector3(mid.x, wire.y + mid.y, mid.z),
          wire.to.clone().setY(wire.y - 0.14),
        ]);
        group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(24)), wireMat));
      }

      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.72), new THREE.MeshStandardMaterial({ map: stoneMapWide, color: 0x4a3722, roughness: 1 }));
      crate.position.set(-2.25, 0.36, 2.85);
      crate.rotation.y = 0.42;
      crate.castShadow = true;
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.135, 12, 22), new THREE.MeshStandardMaterial({ color: 0x0e0c0a, roughness: 0.95 }));
      tire.rotation.x = Math.PI / 2;
      tire.position.set(2.65, 0.135, 3.2);
      const barrelWood = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.62, 12), new THREE.MeshStandardMaterial({ color: 0x3b2a17, roughness: 1 }));
      barrelWood.position.set(-3.4, 0.31, 3.4);
      barrelWood.castShadow = true;
      group.add(crate, tire, barrelWood);
    } else if (stage === "desert_ridge") {
      const rockMat = new THREE.MeshStandardMaterial({ map: sandTexture(21, [2, 2]), color: 0x6b533a, roughness: 1, flatShading: true });
      for (let i = 0; i < 11; i += 1) {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5 + rand() * 1, 0), rockMat);
        rock.position.set((rand() - 0.5) * 15, 0.28 + rand() * 0.4, -1.5 - rand() * 7);
        rock.scale.y = 0.6 + rand() * 0.55;
        rock.rotation.set(rand() * 3, rand() * 3, rand() * 3);
        rock.castShadow = true;
        group.add(rock);
      }
      for (const mesa of [
        { x: -8.5, z: -11, h: 3.4 },
        { x: 0, z: -13, h: 4.6 },
        { x: 8.5, z: -11, h: 2.9 },
      ]) {
        const shape = new THREE.Mesh(
          new THREE.CylinderGeometry(1.6 + mesa.h * 0.36, 2.1 + mesa.h * 0.42, mesa.h, 7),
          rockMat,
        );
        shape.position.set(mesa.x, mesa.h / 2, mesa.z);
        shape.castShadow = true;
        group.add(shape);
      }
      const sun = new THREE.DirectionalLight(0xffc284, 1.35);
      sun.position.set(-6, 3.4, -9);
      group.add(sun);
    } else {
      const wallMat = new THREE.MeshStandardMaterial({ map: stoneMapWide, roughness: 0.93 });
      const back = new THREE.Mesh(new THREE.BoxGeometry(15, 3.6, 0.55), wallMat);
      back.position.set(0, 1.8, -6.1);
      back.castShadow = true;
      back.receiveShadow = true;
      const left = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.6, 11), wallMat);
      left.position.set(-7.1, 1.8, -1.1);
      left.castShadow = true;
      const right = left.clone();
      right.position.x = 7.1;
      group.add(back, left, right);

      const door = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.6, 0.24), new THREE.MeshStandardMaterial({ color: 0x2c1d10, roughness: 0.82 }));
      door.position.set(3.5, 1.3, -5.75);
      door.castShadow = true;
      group.add(door);
      for (const plank of [-0.52, 0, 0.52]) {
        const seam = new THREE.Mesh(new THREE.BoxGeometry(0.045, 2.5, 0.02), new THREE.MeshStandardMaterial({ color: 0x170e06 }));
        seam.position.set(3.5 + plank, 1.3, -5.6);
        group.add(seam);
      }
      const column = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 3.25, 16), new THREE.MeshStandardMaterial({ map: stoneMap, roughness: 0.9 }));
      column.position.set(-3.5, 1.62, -1.3);
      column.castShadow = true;
      const capital = new THREE.Mesh(new THREE.BoxGeometry(1, 0.22, 1), new THREE.MeshStandardMaterial({ map: stoneMap, roughness: 0.9 }));
      capital.position.set(-3.5, 3.22, -1.3);
      group.add(column, capital);

      const lamp = new THREE.PointLight(0xe8b46a, 22, 11, 2);
      lamp.position.set(0, 3, 0.4);
      group.add(lamp);
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.62, 14), new THREE.MeshStandardMaterial({ color: 0x6b4426, roughness: 0.75 }));
      jar.position.set(4.7, 0.31, -4.4);
      jar.castShadow = true;
      group.add(jar);
    }

    this.stageGroup = group;
    this.scene.add(group);
  }

  private exec(cmd: Record<string, unknown>, at: number) {
    const action = String(cmd.action ?? "idle");
    if (cmd.do === "actor") {
      const actor = this.actors.get(String(cmd.id));
      if (!actor) return;
      const mood = (cmd.mood as Mood) ?? "calm";
      if (action === "walk" || action === "run") {
        actor.startMove(posVec(String(cmd.from)), posVec(String(cmd.to)), at, Number(cmd.dur ?? 3), mood, action === "run");
      } else if (action === "idle") {
        actor.revealAt(posVec(String(cmd.at ?? "center")), mood);
      } else if (action === "point" || action === "aim") {
        actor.setAction(action, at + Number(cmd.dur ?? 1.4));
      }
    } else if (cmd.do === "vehicle") {
      const vehicle = this.vehicles.get(String(cmd.id)) ?? this.vehicles.values().next().value;
      if (!vehicle) return;
      if (action === "drive") {
        vehicle.startDrive(posVec(String(cmd.from)), posVec(String(cmd.to)), at, Number(cmd.dur ?? 3));
      } else if (action === "fire") {
        const target = posVec(String(cmd.target ?? "ground_center"));
        vehicle.aimAt(target);
        vehicle.fire();
        this.shake = Math.max(this.shake, 0.24);
        const muzzle = vehicle.muzzleWorld(new THREE.Vector3());
        this.effects.push(new Burst(this.scene, muzzle, { count: 12, color: 0xffd9a0, speed: 2.6, up: 0.6, gravity: 2, life: 0.38, size: 0.16 }, this.rngSeed++));
        this.effects.push(new Burst(this.scene, muzzle, { count: 9, color: 0x9a9288, speed: 1.3, up: 1.3, gravity: -0.55, life: 1.35, size: 0.34, opacity: 0.5 }, this.rngSeed++));
        this.effects.push(new FlashLight(this.scene, muzzle, 0xffc46a, 90, 10));
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffb469 }));
        mesh.position.copy(muzzle);
        this.scene.add(mesh);
        const dur = Number(cmd.dur ?? 1.6);
        this.shells.push({ mesh, from: muzzle.clone(), to: target, start: at, dur, height: 2.7 });
      }
    } else if (cmd.do === "camera") {
      this.cameraMove = { move: String(cmd.move), targetId: String(cmd.target ?? "center"), start: at, dur: Number(cmd.dur ?? 4) };
    } else if (cmd.do === "sound") {
      const asset = String(cmd.asset);
      const gain = Number(cmd.gain ?? 0.6);
      if (asset === "wind_hall") this.audio.startWind(gain);
      else if (asset === "vehicle_idle") this.audio.startEngine(gain);
      else if (asset === "cannon_report") this.audio.cannon(gain);
      else if (asset === "impact_ground" || asset === "explosion_far") this.audio.impact(gain);
    } else if (cmd.do === "music") {
      const asset = String(cmd.asset);
      if (asset === "silence") this.audio.stopTension(Number(cmd.fadeIn ?? 0.8));
      else this.audio.startTension(Number(cmd.gain ?? 0.5), Number(cmd.fadeIn ?? 1.5));
    } else if (cmd.do === "title") {
      this.captions.push({ text: String(cmd.text ?? ""), until: at + Number(cmd.dur ?? 2) });
    } else if (cmd.do === "cut") {
      this.blackStart = at;
      this.blackUntil = at + Number(cmd.dur ?? 0.45);
    }
  }

  private tick(dt: number) {
    this.time += dt;
    while (this.pointer < this.scheduled.length && this.scheduled[this.pointer].time <= this.time) {
      this.exec(this.scheduled[this.pointer].cmd, this.scheduled[this.pointer].time);
      this.pointer += 1;
    }
    if (this.time >= this.duration) {
      this.time = this.duration;
      this.playing = false;
      this.ended = true;
      this.audio.stopAll();
    }
  }

  private updateVisuals(dt: number) {
    this.shake = Math.max(0, this.shake - dt * 0.32);
    for (const actor of this.actors.values()) actor.update(this.time, dt);
    for (const vehicle of this.vehicles.values()) {
      vehicle.update(this.time, dt);
      if (vehicle.isMoving(this.time) && this.playing && Math.random() < dt * 7) {
        this.effects.push(new SmokePuff(this.scene, this.smokeTexture, vehicle.group.position.clone().setY(0.25), this.rngSeed++, 0.55));
      }
    }
    this.effects = this.effects.filter((effect) => effect.update(dt, this.scene));

    const dustPositions = this.dust.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < dustPositions.count; i += 1) {
      let y = dustPositions.getY(i) + dt * 0.12;
      if (y > 5.6) y = 0.05;
      dustPositions.setY(i, y);
      dustPositions.setX(i, dustPositions.getX(i) + Math.sin((this.time + i) * 0.2) * dt * 0.06);
    }
    dustPositions.needsUpdate = true;

    for (const shell of [...this.shells]) {
      const t = THREE.MathUtils.clamp((this.time - shell.start) / shell.dur, 0, 1);
      shell.mesh.position.lerpVectors(shell.from, shell.to, t);
      shell.mesh.position.y += Math.sin(Math.PI * t) * shell.height;
      if (t >= 1) {
        this.scene.remove(shell.mesh);
        shell.mesh.geometry.dispose();
        (shell.mesh.material as THREE.Material).dispose();
        this.shells.splice(this.shells.indexOf(shell), 1);
        this.detonate(shell.to);
      }
    }

    this.updateCamera(dt);
  }

  private detonate(at: THREE.Vector3) {
    this.shake = Math.max(this.shake, 0.5);
    const seed = this.rngSeed++ * 7 + 13;
    this.effects.push(new Burst(this.scene, at.clone().setY(0.4), { count: 46, color: 0xffb050, speed: 4.8, up: 3.3, gravity: 5.2, life: 0.85, size: 0.24 }, seed));
    this.effects.push(new Burst(this.scene, at.clone().setY(0.6), { count: 26, color: 0xff5c33, speed: 2.8, up: 2.5, gravity: 4.2, life: 0.72, size: 0.32 }, seed + 1));
    this.effects.push(new Burst(this.scene, at.clone().setY(0.55), { count: 16, color: 0x8c8478, speed: 1.9, up: 1.9, gravity: -0.7, life: 2.2, size: 0.55, opacity: 0.45 }, seed + 2));
    for (let i = 0; i < 7; i += 1) {
      this.effects.push(new SmokePuff(this.scene, this.smokeTexture, at.clone().setY(0.5 + i * 0.32), seed + 30 + i, 1.25));
    }
    this.effects.push(new Ring(this.scene, at));
    this.effects.push(new FlashLight(this.scene, at.clone().setY(1.5), 0xffb066, 110, 13));
    this.decals.push(new Decal(this.scene, this.decalMap, at));
  }

  private noise(t: number, salt: number) {
    return Math.sin(t * 31.7 + salt) * 0.55 + Math.sin(t * 17.3 + salt * 1.7 + 1.3) * 0.3 + Math.sin(t * 47.1 + salt * 2.3) * 0.15;
  }

  private targetPoint(id: string): THREE.Vector3 {
    const actor = this.actors.get(id);
    if (actor) return actor.getChestPosition(new THREE.Vector3());
    const vehicle = this.vehicles.get(id);
    if (vehicle) return vehicle.group.position.clone().setY(1.1);
    return new THREE.Vector3(0, 1.1, 0);
  }

  private updateCamera(dt: number) {
    void dt;
    const move = this.cameraMove;
    const target = this.targetPoint(move?.targetId ?? "center");
    const ease = (x: number) => 1 - Math.pow(1 - x, 3);

    let position: THREE.Vector3;
    let look: THREE.Vector3;

    if (!move) {
      position = new THREE.Vector3(8.8, 3.2, 9.1);
      look = new THREE.Vector3(0, 1.1, 0);
    } else {
      const t = THREE.MathUtils.clamp((this.time - move.start) / Math.max(0.2, move.dur), 0, 1);
      const e = ease(t);
      look = target.clone();
      switch (move.move) {
        case "establishing":
          position = target.clone().add(new THREE.Vector3(0, THREE.MathUtils.lerp(2.8, 1.95, e), THREE.MathUtils.lerp(11.8, 6.2, e)));
          break;
        case "close_up":
          position = target.clone().add(new THREE.Vector3(THREE.MathUtils.lerp(1.18, 0.56, e), 0.26, THREE.MathUtils.lerp(2.4, 1.32, e)));
          look = target.clone().add(new THREE.Vector3(0, 0.02, 0));
          break;
        case "over_shoulder":
          position = target.clone().add(new THREE.Vector3(-1.5, 0.64, 1.8));
          look = target.clone().add(new THREE.Vector3(0.5, 0.02, -2.3));
          break;
        case "tracking":
          position = target.clone().add(new THREE.Vector3(4.9 + Math.sin(this.time * 0.35) * 0.42, 1.05, 3.75));
          break;
        case "high_crane":
          position = target.clone().add(new THREE.Vector3(0.7, THREE.MathUtils.lerp(7.9, 4.4, e), THREE.MathUtils.lerp(5, 3.2, e)));
          break;
        case "handheld":
          position = target.clone().add(new THREE.Vector3(1.72, 0.34, 2.72));
          position.x += this.noise(this.time * 1.6, 3.1) * 0.17;
          position.y += this.noise(this.time * 1.6, 7.7) * 0.13;
          position.z += this.noise(this.time * 1.6, 11.3) * 0.15;
          break;
        case "static_wide":
          position = new THREE.Vector3(8.8, 3.2, 9.1);
          look = new THREE.Vector3(0, 1.1, 0);
          break;
        default:
          position = target.clone().add(new THREE.Vector3(0, 2, 6));
      }
    }

    if (this.shake > 0) {
      position = position.clone();
      position.x += this.noise(this.time * 2.6, 1.1) * this.shake;
      position.y += this.noise(this.time * 2.6, 5.9) * this.shake * 0.75;
      position.z += this.noise(this.time * 2.6, 9.4) * this.shake;
    }

    this.camera.position.lerp(position, move ? 0.13 : 1);
    this.camera.lookAt(look);
    void this.highlightId;
  }

  private emitFrame() {
    const caption = this.captions.find((c) => c.until >= this.time)?.text ?? null;
    let black = 0;
    if (this.blackUntil >= 0 && this.time <= this.blackUntil) {
      const fade = 0.12;
      black = Math.min(
        THREE.MathUtils.clamp((this.time - this.blackStart) / fade, 0, 1),
        THREE.MathUtils.clamp((this.blackUntil - this.time) / fade, 0, 1),
      );
    }
    this.onFrame?.({ progress: this.time, duration: this.duration, caption, black, ended: this.ended, running: this.playing });
  }
}
