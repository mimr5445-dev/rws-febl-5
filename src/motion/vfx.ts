import * as THREE from "three";
import { physicsNow, renderNow } from "./config/overrides";
import type { TextureBundle } from "./textures";

interface Updatable {
  update(dt: number, scene: THREE.Scene): boolean;
  dispose(scene: THREE.Scene): void;
}

class SmokePuff implements Updatable {
  private sprite: THREE.Sprite;
  private mat: THREE.SpriteMaterial;
  private vel: THREE.Vector3;
  private life: number;
  private maxLife: number;
  private grow: number;

  constructor(
    scene: THREE.Scene,
    tex: THREE.Texture,
    pos: THREE.Vector3,
    color: number,
    scale: number,
    life: number,
    vel: THREE.Vector3,
    grow = 0.8,
  ) {
    this.maxLife = life;
    this.life = life;
    this.vel = vel;
    this.grow = grow;
    this.mat = new THREE.SpriteMaterial({
      map: tex,
      color,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    this.sprite = new THREE.Sprite(this.mat);
    this.sprite.position.copy(pos);
    this.sprite.scale.setScalar(scale);
    scene.add(this.sprite);
  }

  update(dt: number, scene: THREE.Scene): boolean {
    this.life -= dt;
    if (this.life <= 0) {
      this.dispose(scene);
      return false;
    }
    this.sprite.position.addScaledVector(this.vel, dt);
    this.vel.multiplyScalar(Math.pow(0.45, dt));
    this.sprite.scale.multiplyScalar(1 + dt * this.grow);
    this.mat.opacity = Math.pow(this.life / this.maxLife, 1.35) * 0.62;
    return true;
  }

  dispose(scene: THREE.Scene) {
    scene.remove(this.sprite);
    this.mat.dispose();
  }
}

class ShockwaveRing implements Updatable {
  private mesh: THREE.Mesh;
  private mat: THREE.MeshBasicMaterial;
  private life = 0.78;
  private maxLife = 0.78;

  constructor(scene: THREE.Scene, at: THREE.Vector3, color = 0xffcf88) {
    this.mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.55, 40), this.mat);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.set(at.x, 0.06, at.z);
    scene.add(this.mesh);
  }

  update(dt: number, scene: THREE.Scene): boolean {
    this.life -= dt;
    if (this.life <= 0) {
      this.dispose(scene);
      return false;
    }
    const p = 1 - this.life / this.maxLife;
    this.mesh.scale.setScalar(1 + p * 12);
    this.mat.opacity = Math.pow(this.life / this.maxLife, 1.4) * 0.88;
    return true;
  }

  dispose(scene: THREE.Scene) {
    scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}

class DynamicFlash implements Updatable {
  private light: THREE.PointLight;
  private life: number;
  private maxLife: number;
  private peak: number;

  constructor(
    scene: THREE.Scene,
    pos: THREE.Vector3,
    color: number,
    peak: number,
    distance: number,
    life = 0.35,
  ) {
    this.life = life;
    this.maxLife = life;
    this.peak = peak;
    this.light = new THREE.PointLight(color, peak, distance, 1.8);
    this.light.position.copy(pos);
    scene.add(this.light);
  }

  update(dt: number, scene: THREE.Scene): boolean {
    this.life -= dt;
    if (this.life <= 0) {
      this.dispose(scene);
      return false;
    }
    this.light.intensity = Math.pow(this.life / this.maxLife, 2) * this.peak;
    return true;
  }

  dispose(scene: THREE.Scene) {
    scene.remove(this.light);
  }
}

class PhysicsShard implements Updatable {
  private mesh: THREE.Mesh;
  private vel: THREE.Vector3;
  private spin: THREE.Vector3;
  private life: number;

  constructor(
    scene: THREE.Scene,
    origin: THREE.Vector3,
    vel: THREE.Vector3,
    size: [number, number, number],
    mat: THREE.Material,
    life = 2.4,
  ) {
    this.vel = vel;
    this.life = life;
    this.spin = new THREE.Vector3(
      (Math.random() - 0.5) * 14,
      (Math.random() - 0.5) * 14,
      (Math.random() - 0.5) * 14,
    );
    this.mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), mat);
    this.mesh.position.copy(origin);
    this.mesh.castShadow = true;
    scene.add(this.mesh);
  }

  update(dt: number, scene: THREE.Scene): boolean {
    this.life -= dt;
    if (this.life <= 0) {
      this.dispose(scene);
      return false;
    }
    this.vel.y -= physicsNow().gravity * 1.48 * dt;
    this.mesh.position.addScaledVector(this.vel, dt);
    this.mesh.rotation.x += this.spin.x * dt;
    this.mesh.rotation.y += this.spin.y * dt;
    this.mesh.rotation.z += this.spin.z * dt;
    if (this.mesh.position.y < 0.06) {
      this.mesh.position.y = 0.06;
      this.vel.y = Math.abs(this.vel.y) * 0.34;
      this.vel.x *= 0.68;
      this.vel.z *= 0.68;
      this.spin.multiplyScalar(0.65);
    }
    return true;
  }

  dispose(scene: THREE.Scene) {
    scene.remove(this.mesh);
    this.mesh.geometry.dispose();
  }
}

class TracerBolt implements Updatable {
  private mesh: THREE.Mesh;
  private from: THREE.Vector3;
  private to: THREE.Vector3;
  private elapsed = 0;
  private dur: number;
  private onHit: () => void;

  constructor(
    scene: THREE.Scene,
    from: THREE.Vector3,
    to: THREE.Vector3,
    dur: number,
    onHit: () => void,
  ) {
    this.from = from.clone();
    this.to = to.clone();
    this.dur = Math.max(0.08, dur);
    this.onHit = onHit;
    const mat = new THREE.MeshBasicMaterial({ color: 0xffdf80 });
    this.mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.15, 6), mat);
    this.mesh.position.copy(from);
    this.mesh.lookAt(to);
    this.mesh.rotateX(Math.PI / 2);
    scene.add(this.mesh);
  }

  update(dt: number, scene: THREE.Scene): boolean {
    this.elapsed += dt;
    const t = Math.min(1, this.elapsed / this.dur);
    this.mesh.position.lerpVectors(this.from, this.to, t);
    if (t >= 1) {
      this.dispose(scene);
      this.onHit();
      return false;
    }
    return true;
  }

  dispose(scene: THREE.Scene) {
    scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

class BallisticMissile implements Updatable {
  private group = new THREE.Group();
  private light: THREE.PointLight;
  private from: THREE.Vector3;
  private to: THREE.Vector3;
  private arcHeight: number;
  private elapsed = 0;
  private dur: number;
  private trailAccum = 0;
  private vfx: VfxSystem;
  private onImpact: (pos: THREE.Vector3) => void;

  constructor(
    scene: THREE.Scene,
    vfx: VfxSystem,
    from: THREE.Vector3,
    to: THREE.Vector3,
    dur: number,
    arcHeight: number,
    onImpact: (pos: THREE.Vector3) => void,
  ) {
    this.vfx = vfx;
    this.from = from.clone();
    this.to = to.clone();
    this.dur = Math.max(0.35, dur);
    this.arcHeight = arcHeight;
    this.onImpact = onImpact;

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.085, 0.92, 10),
      new THREE.MeshStandardMaterial({ color: 0xd0d4da, metalness: 0.55, roughness: 0.35 }),
    );
    body.rotation.x = Math.PI / 2;
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.08, 0.28, 10),
      new THREE.MeshStandardMaterial({ color: 0xc23828, roughness: 0.4 }),
    );
    cone.rotation.x = Math.PI / 2;
    cone.position.z = 0.58;
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.48, 8),
      new THREE.MeshBasicMaterial({ color: 0xffa640 }),
    );
    flame.rotation.x = -Math.PI / 2;
    flame.position.z = -0.68;

    this.light = new THREE.PointLight(0xff8c30, 35, 11, 2);
    this.light.position.z = -0.6;
    this.group.add(body, cone, flame, this.light);
    this.group.position.copy(from);
    scene.add(this.group);
  }

  private posAt(u: number, out = new THREE.Vector3()) {
    out.lerpVectors(this.from, this.to, u);
    out.y += Math.sin(u * Math.PI) * this.arcHeight;
    return out;
  }

  update(dt: number, scene: THREE.Scene): boolean {
    this.elapsed += dt;
    const u = Math.min(1, this.elapsed / this.dur);
    const cur = this.posAt(u);
    const next = this.posAt(Math.min(1, u + 0.02));
    this.group.position.copy(cur);
    if (next.distanceToSquared(cur) > 0.00001) {
      this.group.lookAt(next);
    }

    this.trailAccum += dt;
    while (this.trailAccum >= 0.025) {
      this.trailAccum -= 0.025;
      this.vfx.spawnSmoke(cur, 0xd8d0c4, 0.48, 1.35, new THREE.Vector3(0, 0.35, 0), 1.4);
      this.vfx.spawnSmoke(cur, 0xff9238, 0.3, 0.22, new THREE.Vector3(0, 0.1, 0), 0.6);
    }

    if (u >= 1) {
      this.dispose(scene);
      this.onImpact(this.to);
      return false;
    }
    return true;
  }

  dispose(scene: THREE.Scene) {
    scene.remove(this.group);
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material && !Array.isArray(m.material)) m.material.dispose();
    });
  }
}

class FireLoop implements Updatable {
  private light: THREE.PointLight;
  private life: number;
  private acc = 0;

  constructor(
    scene: THREE.Scene,
    private vfx: VfxSystem,
    private at: THREE.Vector3,
    dur: number,
  ) {
    this.life = dur;
    this.light = new THREE.PointLight(0xff8a3a, 26, 11, 1.8);
    this.light.position.set(at.x, 0.9, at.z);
    scene.add(this.light);
  }

  update(dt: number, scene: THREE.Scene): boolean {
    this.life -= dt;
    if (this.life <= 0) {
      this.dispose(scene);
      return false;
    }
    this.acc += dt;
    while (this.acc >= 0.07) {
      this.acc -= 0.07;
      const p = new THREE.Vector3(this.at.x + (Math.random() - 0.5) * 0.7, 0.25, this.at.z + (Math.random() - 0.5) * 0.7);
      this.vfx.spawnSmoke(p, Math.random() > 0.4 ? 0xff9a3a : 0xffd070, 0.7, 0.55, new THREE.Vector3(0, 2.1, 0), 0.5);
      if (Math.random() > 0.6) this.vfx.spawnSmoke(p.clone().setY(1.3), 0x2c2a28, 0.9, 2.2, new THREE.Vector3(0.2, 1.3, 0), 0.7);
    }
    this.light.intensity = (20 + Math.random() * 12) * Math.min(1, this.life / 1.2);
    return true;
  }

  dispose(scene: THREE.Scene) {
    scene.remove(this.light);
  }
}

class Flare implements Updatable {
  private light: THREE.PointLight;
  private orb: THREE.Mesh;
  private age = 0;

  constructor(scene: THREE.Scene, at: THREE.Vector3) {
    this.light = new THREE.PointLight(0xff5a4a, 60, 34, 1.4);
    this.orb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd9d0 }));
    this.orb.position.set(at.x, 0.5, at.z);
    scene.add(this.light, this.orb);
  }

  update(dt: number, scene: THREE.Scene): boolean {
    this.age += dt;
    if (this.age > 7.5) {
      this.dispose(scene);
      return false;
    }
    this.orb.position.y = this.age < 1.3 ? 0.5 + (this.age / 1.3) * 9.5 : 10 - (this.age - 1.3) * 0.9;
    this.light.position.copy(this.orb.position);
    this.light.intensity = 60 * Math.min(1, (7.5 - this.age) / 1.5) * (0.85 + Math.random() * 0.3);
    return true;
  }

  dispose(scene: THREE.Scene) {
    scene.remove(this.light, this.orb);
    this.orb.geometry.dispose();
    (this.orb.material as THREE.Material).dispose();
  }
}

class ThrownObject implements Updatable {
  private mesh: THREE.Mesh;
  private elapsed = 0;

  constructor(
    scene: THREE.Scene,
    private from: THREE.Vector3,
    private to: THREE.Vector3,
    private dur: number,
    private onLand: (pos: THREE.Vector3) => void,
  ) {
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0x2a2f26, roughness: 0.6, metalness: 0.4 }),
    );
    this.mesh.position.copy(from);
    scene.add(this.mesh);
  }

  update(dt: number, scene: THREE.Scene): boolean {
    this.elapsed += dt;
    const u = Math.min(1, this.elapsed / this.dur);
    this.mesh.position.lerpVectors(this.from, this.to, u);
    this.mesh.position.y += Math.sin(u * Math.PI) * 2.4;
    this.mesh.rotation.x += dt * 9;
    if (u >= 1) {
      this.dispose(scene);
      this.onLand(this.to);
      return false;
    }
    return true;
  }

  dispose(scene: THREE.Scene) {
    scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

export class VfxSystem {
  private items: Updatable[] = [];
  private craters: THREE.Mesh[] = [];
  private glassMat: THREE.MeshPhysicalMaterial;
  private woodMat: THREE.MeshStandardMaterial;
  private emberMat: THREE.MeshStandardMaterial;

  constructor(
    private scene: THREE.Scene,
    private tex: TextureBundle,
  ) {
    this.glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xbce8ff,
      transparent: true,
      opacity: 0.72,
      roughness: 0.06,
      metalness: 0.15,
    });
    this.woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4b2b, roughness: 0.85 });
    this.emberMat = new THREE.MeshStandardMaterial({
      color: 0x261d18,
      emissive: 0xff621a,
      emissiveIntensity: 1.9,
      roughness: 0.7,
    });
  }

  spawnSmoke(
    pos: THREE.Vector3,
    color: number,
    scale: number,
    life: number,
    vel: THREE.Vector3,
    grow = 0.8,
  ) {
    this.items.push(
      new SmokePuff(this.scene, this.tex.smoke, pos, color, scale, life, vel, grow),
    );
  }

  spawnFootstepDust(pos: THREE.Vector3, running: boolean) {
    this.spawnSmoke(
      new THREE.Vector3(pos.x, 0.12, pos.z),
      0xbba688,
      running ? 0.55 : 0.32,
      running ? 0.65 : 0.42,
      new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.35, (Math.random() - 0.5) * 0.4),
      0.9,
    );
  }

  spawnMuzzleBlast(pos: THREE.Vector3) {
    this.items.push(new DynamicFlash(this.scene, pos, 0xffc66e, 65, 9, 0.14));
    this.spawnSmoke(pos, 0xffe4a0, 0.65, 0.16, new THREE.Vector3(0, 0.2, 0), 1.4);
    this.spawnSmoke(pos, 0x9c968c, 0.55, 0.9, new THREE.Vector3(0, 0.6, 0), 1.2);
  }

  spawnTracer(from: THREE.Vector3, to: THREE.Vector3, onHit: () => void) {
    this.spawnMuzzleBlast(from);
    this.items.push(new TracerBolt(this.scene, from, to, 0.18, onHit));
  }

  spawnMissile(
    from: THREE.Vector3,
    to: THREE.Vector3,
    dur: number,
    arcHeight: number,
    onImpact: (pos: THREE.Vector3) => void,
  ) {
    this.spawnMuzzleBlast(from);
    this.items.push(new BallisticMissile(this.scene, this, from, to, dur, arcHeight, onImpact));
  }

  spawnExplosion(at: THREE.Vector3) {
    // 1. Blinding flash
    this.items.push(new DynamicFlash(this.scene, at.clone().setY(1.6), 0xffa042, 160, 18, 0.45));
    // 2. Fiery core + fireball puffs
    for (let i = 0; i < 8; i++) {
      this.spawnSmoke(
        at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.9, 0.5 + i * 0.25, (Math.random() - 0.5) * 0.9)),
        i < 4 ? 0xffc864 : 0xff5a1f,
        1.5 + Math.random() * 0.8,
        0.55 + Math.random() * 0.45,
        new THREE.Vector3((Math.random() - 0.5) * 2.4, 2.2 + Math.random() * 2.6, (Math.random() - 0.5) * 2.4),
        1.4,
      );
    }
    // 3. Lingering dark smoke plume
    for (let i = 0; i < 9; i++) {
      this.spawnSmoke(
        at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.1, 0.6 + i * 0.35, (Math.random() - 0.5) * 1.1)),
        0x36322e,
        1.4 + Math.random() * 1.1,
        2.6 + Math.random() * 1.8,
        new THREE.Vector3((Math.random() - 0.5) * 0.9, 1.3 + Math.random() * 1.1, (Math.random() - 0.5) * 0.9),
        0.75,
      );
    }
    // 4. Shockwave ring
    this.items.push(new ShockwaveRing(this.scene, at));
    // 5. Flying burning debris chunks
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 2.8 + Math.random() * 5.2;
      this.items.push(
        new PhysicsShard(
          this.scene,
          at.clone().setY(0.5),
          new THREE.Vector3(Math.cos(angle) * spd, 4.5 + Math.random() * 5.5, Math.sin(angle) * spd),
          [0.14 + Math.random() * 0.16, 0.12 + Math.random() * 0.14, 0.18 + Math.random() * 0.16],
          this.emberMat,
          2.6,
        ),
      );
    }
    // 6. Scorch crater on ground
    const crater = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 3.4),
      new THREE.MeshBasicMaterial({
        map: this.tex.crater,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      }),
    );
    crater.rotation.x = -Math.PI / 2;
    crater.position.set(at.x, 0.032, at.z);
    this.scene.add(crater);
    this.craters.push(crater);
  }

  spawnGlassShatter(at: THREE.Vector3) {
    this.items.push(new DynamicFlash(this.scene, at.clone().setY(1.2), 0xd4f2ff, 22, 6, 0.16));
    for (let i = 0; i < 24; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 4.4;
      this.items.push(
        new PhysicsShard(
          this.scene,
          at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.4, 0.5 + Math.random() * 1.6, (Math.random() - 0.5) * 0.3)),
          new THREE.Vector3(Math.cos(ang) * spd, 2.2 + Math.random() * 3.8, Math.sin(ang) * spd),
          [0.14 + Math.random() * 0.2, 0.16 + Math.random() * 0.22, 0.03],
          this.glassMat,
          2.8,
        ),
      );
    }
  }

  spawnCrateSmash(at: THREE.Vector3) {
    this.spawnSmoke(at.clone().setY(0.6), 0xaa9272, 1.4, 1.4, new THREE.Vector3(0, 0.8, 0), 1.0);
    for (let i = 0; i < 14; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.8 + Math.random() * 3.8;
      this.items.push(
        new PhysicsShard(
          this.scene,
          at.clone().setY(0.55),
          new THREE.Vector3(Math.cos(ang) * spd, 3.0 + Math.random() * 3.8, Math.sin(ang) * spd),
          [0.42, 0.1, 0.14],
          this.woodMat,
          2.6,
        ),
      );
    }
  }

  spawnSmokeScreen(at: THREE.Vector3) {
    for (let i = 0; i < 16; i++) {
      this.spawnSmoke(
        at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4.4, 0.4 + Math.random(), (Math.random() - 0.5) * 4.4)),
        0xb9b4aa,
        2.2 + Math.random(),
        6 + Math.random() * 3,
        new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.25, (Math.random() - 0.5) * 0.5),
        0.28,
      );
    }
  }

  spawnFire(at: THREE.Vector3, dur = 7) {
    this.items.push(new FireLoop(this.scene, this, at.clone(), dur));
  }

  spawnFlare(at: THREE.Vector3) {
    this.items.push(new Flare(this.scene, at));
  }

  spawnSparks(at: THREE.Vector3) {
    this.items.push(new DynamicFlash(this.scene, at.clone().setY(1), 0xffe2a0, 40, 7, 0.18));
    for (let i = 0; i < 20; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.5 + Math.random() * 3.5;
      this.items.push(
        new PhysicsShard(
          this.scene,
          at.clone().setY(0.9),
          new THREE.Vector3(Math.cos(ang) * spd, 3 + Math.random() * 3, Math.sin(ang) * spd),
          [0.04, 0.04, 0.1],
          this.emberMat,
          1.1,
        ),
      );
    }
  }

  spawnThrown(from: THREE.Vector3, to: THREE.Vector3, dur: number, onLand: (pos: THREE.Vector3) => void) {
    this.items.push(new ThrownObject(this.scene, from, to, dur, onLand));
  }

  /**
   * Effects spawn other effects while updating (missile trails, impacts). Collect those in a fresh
   * list and merge afterwards; pushing into the array being filtered silently dropped them.
   */
  update(dt: number) {
    const current = this.items;
    this.items = [];
    const kept = current.filter((item) => item.update(dt, this.scene));
    this.items = kept.concat(this.items);
  }

  clear() {
    this.items.forEach((i) => i.dispose(this.scene));
    this.items = [];
    this.craters.forEach((c) => {
      this.scene.remove(c);
      c.geometry.dispose();
      (c.material as THREE.Material).dispose();
    });
    this.craters = [];
  }

  dispose() {
    this.clear();
    this.glassMat.dispose();
    this.woodMat.dispose();
    this.emberMat.dispose();
  }
}
