import * as THREE from "three";
import { PROPS, VEHICLES, type PropAssetId, type VehicleAssetId } from "./catalog";
import { buildExtraProp, buildExtraVehicle } from "./vehicles-extra";
import { cloneModel, loadModel, measure, prepareModel } from "./assets3d";
import { userAssetUrl } from "./user-assets";
import { assetUrl, assets } from "./assets/loader";

/** الملف ثلاثي الأبعاد للآلية: الهاتف، ثم manifest.json، ثم المسار القديم. */
export function vehicleModelUrl(assetId: VehicleAssetId): string | undefined {
  const spec = VEHICLES[assetId];
  return (
    userAssetUrl(`model:vehicle:${assetId}`) ??
    assetUrl(spec.model?.asset ?? `veh_${assetId}`) ??
    spec.model?.file
  );
}

/** الملف ثلاثي الأبعاد للجسم/المبنى: الهاتف، ثم manifest.json، ثم المسار القديم. */
export function propModelUrl(assetId: PropAssetId): string | undefined {
  const spec = PROPS[assetId];
  return (
    userAssetUrl(`model:prop:${assetId}`) ??
    assetUrl(spec.model?.asset ?? `prop_${assetId}`) ??
    spec.model?.file
  );
}

function makeBadge(text: string): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "rgba(13,14,18,0.8)";
  ctx.beginPath();
  ctx.roundRect(10, 8, 236, 48, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(110, 200, 185, 0.55)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#e8f0ed";
  ctx.font = "600 24px 'IBM Plex Sans Arabic', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 128, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true, opacity: 0.88 }),
  );
  s.scale.set(0.95, 0.24, 1);
  s.renderOrder = 800;
  return s;
}

/**
 * Articulated 3D Vehicle / Aircraft with rotating wheels/rotors,
 * suspension pitch/roll, independent target-tracking turret/launcher,
 * and exact world-space muzzle coordinates.
 */
export class ArticulatedVehicle {
  readonly id: string;
  readonly assetId: VehicleAssetId;
  readonly group = new THREE.Group();
  readonly flying: boolean;

  private body = new THREE.Group();
  private turret: THREE.Group | null = null;
  private barrel: THREE.Object3D | null = null;
  private pod: THREE.Group | null = null;
  private wheels: THREE.Object3D[] = [];
  private rotors: THREE.Object3D[] = [];
  private ring: THREE.Mesh;
  private muzzleLocal = new THREE.Vector3(0, 0.1, 2.2);
  private barrelBaseZ = 0;
  private recoil = 0;
  private prevPos = new THREE.Vector3();
  private wheelSpin = 0;
  private modelReady = false;
  private modelTurret: THREE.Object3D | null = null;
  private modelBarrel: THREE.Object3D | null = null;
  private modelMuzzle: THREE.Object3D | null = null;
  private modelSpinners: THREE.Object3D[] = [];
  private modelMuzzleLocal: THREE.Vector3 | null = null;
  private turretTarget: THREE.Vector3 | null = null;

  constructor(
    id: string,
    assetId: VehicleAssetId,
    labelText: string | undefined,
    metalTex: THREE.Texture,
    shadowTex: THREE.Texture,
  ) {
    this.id = id;
    this.assetId = assetId;
    const spec = VEHICLES[assetId];
    this.flying = spec.flying;

    const armorMat = new THREE.MeshStandardMaterial({
      map: metalTex,
      color:
        assetId === "helicopter"
          ? 0xa9b4be
          : assetId === "drone"
            ? 0xb4bcc8
            : assetId === "jeep"
              ? 0xf2dcae
              : 0xe2ecc4,
      roughness: 0.52,
      metalness: 0.38,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x16181c,
      roughness: 0.78,
      metalness: 0.35,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x1e3545,
      roughness: 0.14,
      metalness: 0.85,
    });
    const lightMat = new THREE.MeshStandardMaterial({
      color: 0xffe4b2,
      emissive: 0xffc66e,
      emissiveIntensity: 2.2,
    });

    if (assetId === "tank") {
      // Forward = +Z
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.62, 3.0), armorMat);
      hull.position.set(0, 0.84, 0);
      hull.castShadow = true;
      hull.receiveShadow = true;
      const glacis = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.42, 0.95), armorMat);
      glacis.position.set(0, 0.78, 1.65);
      glacis.rotation.x = 0.42;
      glacis.castShadow = true;

      for (const side of [-0.94, 0.94]) {
        const track = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 3.25), darkMat);
        track.position.set(side, 0.46, 0);
        track.castShadow = true;
        this.body.add(track);
        for (let i = -2; i <= 2; i++) {
          const wheel = new THREE.Mesh(
            new THREE.CylinderGeometry(0.22, 0.22, 0.14, 14),
            darkMat,
          );
          wheel.rotation.z = Math.PI / 2;
          wheel.position.set(side, 0.42, i * 0.64);
          this.wheels.push(wheel);
          this.body.add(wheel);
        }
      }

      this.turret = new THREE.Group();
      this.turret.position.set(0, 1.32, -0.1);
      const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.84, 0.46, 10), armorMat);
      dome.castShadow = true;
      const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 10), darkMat);
      hatch.position.set(-0.2, 0.27, -0.1);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 2.3, 12), darkMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.04, 1.45);
      this.barrelBaseZ = 1.45;
      const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.24, 12), darkMat);
      brake.rotation.x = Math.PI / 2;
      brake.position.set(0, 0.04, 2.55);
      const barrelGrp = new THREE.Group();
      barrelGrp.add(barrel, brake);
      this.barrel = barrelGrp;
      this.muzzleLocal.set(0, 0.04, 2.75);
      this.turret.add(dome, hatch, barrelGrp);
      this.body.add(hull, glacis, this.turret);
    } else if (assetId === "apc") {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.95, 3.2), armorMat);
      hull.position.set(0, 1.05, 0);
      hull.castShadow = true;
      const nose = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.65, 0.8), armorMat);
      nose.position.set(0, 0.95, 1.78);
      nose.rotation.x = 0.35;
      const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.24, 0.12), glassMat);
      windshield.position.set(0, 1.32, 1.56);
      for (const side of [-0.96, 0.96]) {
        for (const z of [-1.1, 0, 1.1]) {
          const wheel = new THREE.Mesh(
            new THREE.CylinderGeometry(0.42, 0.42, 0.28, 16),
            darkMat,
          );
          wheel.rotation.z = Math.PI / 2;
          wheel.position.set(side, 0.44, z);
          wheel.castShadow = true;
          this.wheels.push(wheel);
          this.body.add(wheel);
        }
      }
      this.turret = new THREE.Group();
      this.turret.position.set(0, 1.65, 0.3);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.26, 10), armorMat);
      const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.45, 8), darkMat);
      gun.rotation.x = Math.PI / 2;
      gun.position.set(0, 0.06, 0.85);
      this.barrelBaseZ = 0.85;
      this.barrel = gun;
      this.muzzleLocal.set(0, 0.06, 1.68);
      this.turret.add(base, gun);
      this.body.add(hull, nose, windshield, this.turret);
    } else if (assetId === "launcher") {
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.55, 4.1), darkMat);
      chassis.position.set(0, 0.86, 0);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.15, 1.35), armorMat);
      cab.position.set(0, 1.52, 1.35);
      cab.castShadow = true;
      const glass = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.44, 0.08), glassMat);
      glass.position.set(0, 1.68, 2.02);
      for (const side of [-1.0, 1.0]) {
        for (const z of [-1.45, -0.35, 1.25]) {
          const w = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 16), darkMat);
          w.rotation.z = Math.PI / 2;
          w.position.set(side, 0.46, z);
          w.castShadow = true;
          this.wheels.push(w);
          this.body.add(w);
        }
      }
      this.turret = new THREE.Group();
      this.turret.position.set(0, 1.25, -0.85);
      this.pod = new THREE.Group();
      this.pod.rotation.x = -0.38; // elevated ballistic launch angle!
      const podBox = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.72, 2.05), armorMat);
      podBox.position.set(0, 0.4, 0);
      podBox.castShadow = true;
      for (let r = 0; r < 2; r++) {
        for (let c = -1; c <= 1; c++) {
          const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.15, 10), darkMat);
          tube.rotation.x = Math.PI / 2;
          tube.position.set(c * 0.38, 0.24 + r * 0.32, 0.04);
          this.pod.add(tube);
        }
      }
      this.pod.add(podBox);
      this.turret.add(this.pod);
      this.muzzleLocal.set(0, 0.65, 1.2);
      this.body.add(chassis, cab, glass, this.turret);
    } else if (assetId === "helicopter") {
      const fuselage = new THREE.Mesh(new THREE.CapsuleGeometry(0.68, 2.1, 8, 14), armorMat);
      fuselage.rotation.x = Math.PI / 2;
      fuselage.scale.set(0.88, 1, 0.85);
      fuselage.castShadow = true;
      const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.64, 14, 10), glassMat);
      cockpit.position.set(0, 0.08, 1.15);
      cockpit.scale.set(0.82, 0.65, 1.15);
      const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.34, 3.2, 10), armorMat);
      tailBoom.rotation.x = Math.PI / 2;
      tailBoom.position.set(0, 0.18, -2.5);
      const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.1, 0.65), armorMat);
      tailFin.position.set(0, 0.55, -3.95);
      const wings = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.68), armorMat);
      wings.position.set(0, -0.06, 0.25);
      for (const side of [-1.15, 1.15]) {
        const rocketPod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.9, 10), darkMat);
        rocketPod.rotation.x = Math.PI / 2;
        rocketPod.position.set(side, -0.26, 0.35);
        this.body.add(rocketPod);
      }
      // Main spinning rotor
      const mainRotor = new THREE.Group();
      mainRotor.position.set(0, 0.82, 0);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.35, 8), darkMat);
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.04, 0.22), darkMat);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 5.6), darkMat);
      const blurDisc = new THREE.Mesh(
        new THREE.CircleGeometry(2.8, 28),
        new THREE.MeshBasicMaterial({
          color: 0x1a1e24,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      blurDisc.rotation.x = -Math.PI / 2;
      mainRotor.add(mast, b1, b2, blurDisc);
      this.rotors.push(mainRotor);
      // Tail rotor
      const tailRotor = new THREE.Group();
      tailRotor.position.set(0.16, 0.62, -4.0);
      const tb = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.1, 0.12), darkMat);
      tailRotor.add(tb);
      this.rotors.push(tailRotor);
      this.muzzleLocal.set(0, -0.28, 0.95);
      this.body.add(fuselage, cockpit, tailBoom, tailFin, wings, mainRotor, tailRotor);
    } else if (assetId === "drone") {
      const core = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.88), armorMat);
      const cam = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), glassMat);
      cam.position.set(0, -0.12, 0.22);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), lightMat);
      beacon.position.set(0, 0.12, -0.3);
      for (const sx of [-0.65, 0.65]) {
        for (const sz of [-0.65, 0.65]) {
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.85), darkMat);
          arm.position.set(sx * 0.5, 0.02, sz * 0.5);
          arm.rotation.y = Math.atan2(sx, sz);
          const prop = new THREE.Group();
          prop.position.set(sx, 0.08, sz);
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.02, 0.07), darkMat);
          prop.add(blade);
          this.rotors.push(prop);
          this.body.add(arm, prop);
        }
      }
      this.muzzleLocal.set(0, -0.18, 0.35);
      this.body.add(core, cam, beacon);
    } else if (assetId !== "jeep") {
      const extra = buildExtraVehicle(assetId, {
        body: this.body,
        wheels: this.wheels,
        rotors: this.rotors,
        darkMat,
        glassMat,
        lightMat,
      });
      this.turret = extra.turret ?? null;
      this.pod = extra.pod ?? null;
      this.barrel = extra.barrel ?? null;
      this.barrelBaseZ = extra.barrelBaseZ ?? 0;
      this.muzzleLocal.copy(extra.muzzle);
    } else {
      // Tactical 4x4 Jeep
      const lower = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.58, 2.85), armorMat);
      lower.position.set(0, 0.78, 0);
      lower.castShadow = true;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.62, 1.55), armorMat);
      cabin.position.set(0, 1.32, -0.18);
      cabin.castShadow = true;
      const ws = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.45, 0.08), glassMat);
      ws.position.set(0, 1.34, 0.62);
      ws.rotation.x = -0.22;
      for (const sx of [-0.55, 0.55]) {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.08), lightMat);
        hl.position.set(sx, 0.84, 1.44);
        this.body.add(hl);
      }
      for (const sx of [-0.84, 0.84]) {
        for (const sz of [-0.95, 0.95]) {
          const w = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.24, 14), darkMat);
          w.rotation.z = Math.PI / 2;
          w.position.set(sx, 0.39, sz);
          w.castShadow = true;
          this.wheels.push(w);
          this.body.add(w);
        }
      }
      this.muzzleLocal.set(0, 1.75, 0.3);
      this.body.add(lower, cabin, ws);
    }

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(this.flying ? 3.2 : 3.8, this.flying ? 3.2 : 4.4),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: this.flying ? 0.35 : 0.82,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;

    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(1.35, 1.52, 42),
      new THREE.MeshBasicMaterial({
        color: 0x62d6c2,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.04;

    const badge = makeBadge(labelText ?? spec.name);
    badge.position.set(0, this.flying ? 1.5 : 2.35, 0);

    this.group.add(this.body, shadow, this.ring, badge);
    this.group.userData.castId = id;
    void this.attachRealModel();
  }

  setSelected(selected: boolean) {
    (this.ring.material as THREE.MeshBasicMaterial).opacity = selected ? 0.9 : 0;
  }

  aimAtWorld(point: THREE.Vector3) {
    this.turretTarget = point.clone();
    if (!this.turret) return;
    const localTarget = this.group.worldToLocal(point.clone());
    const yaw = Math.atan2(localTarget.x, localTarget.z);
    this.turret.rotation.y = yaw;
  }

  triggerRecoil() {
    this.recoil = 1;
  }

  getMuzzleWorld(target = new THREE.Vector3()): THREE.Vector3 {
    this.group.updateMatrixWorld(true);
    if (this.modelReady && this.modelMuzzle) return this.modelMuzzle.getWorldPosition(target);
    if (this.modelReady && this.modelMuzzleLocal) {
      return (this.modelBarrel ?? this.body).localToWorld(target.copy(this.modelMuzzleLocal));
    }
    const source = this.pod ?? this.turret ?? this.body;
    return source.localToWorld(target.copy(this.muzzleLocal));
  }

  getFocusPoint(target = new THREE.Vector3()): THREE.Vector3 {
    return target.set(
      this.group.position.x,
      this.group.position.y + (this.flying ? 0.4 : 1.3),
      this.group.position.z,
    );
  }


  /** يُركّب ملف GLB للآلية بدل الهيكل المولَّد ويحافظ على السلوك. */
  async attachRealModel() {
    const spec = VEHICLES[this.assetId];
    const url = vehicleModelUrl(this.assetId) ?? (await assets.resolveUrl(spec.model?.asset ?? `veh_${this.assetId}`));
    if (!url) return;
    const loaded = await loadModel(url).catch(() => null);
    if (!loaded) return;
    const model = cloneModel(loaded.scene);
    const prepared = prepareModel(model, {
      scale: spec.model?.scale,
      yOffset: spec.model?.yOffset,
      yaw: 0,
    });
    const size = measure(prepared);
    if (size.minY < -0.01) prepared.position.y = -size.minY;
    this.modelTurret = spec.model?.turretNode ? model.getObjectByName(spec.model.turretNode) ?? null : null;
    this.modelBarrel = spec.model?.barrelNode ? model.getObjectByName(spec.model.barrelNode) ?? null : null;
    this.modelMuzzle = model.getObjectByName("Muzzle") ?? model.getObjectByName("muzzle") ?? null;
    if (spec.model?.muzzle) this.modelMuzzleLocal = new THREE.Vector3(...spec.model.muzzle);
    this.modelSpinners = (spec.model?.spinningNodes ?? [])
      .map((name) => model.getObjectByName(name))
      .filter((n): n is THREE.Object3D => Boolean(n));
    prepared.traverse((n) => (n.userData.castId = this.id));
    this.body.add(prepared);
    for (const child of [...this.body.children]) {
      if (child !== prepared) child.visible = false;
    }
    this.modelReady = true;
  }

  private applyModelMotion(speed: number, dt: number) {
    if (!this.modelReady) return;
    this.wheelSpin += speed * dt * 2.4;
    for (const node of this.modelSpinners) node.rotation.x = this.wheelSpin;
    const target = this.turretTarget;
    if (target && this.modelTurret) {
      const local = this.group.worldToLocal(target.clone());
      this.modelTurret.rotation.y = Math.atan2(local.x, local.z);
    }
    if (this.modelBarrel && this.recoil > 0) {
      this.modelBarrel.position.z = this.barrelBaseZ - Math.sin(this.recoil * Math.PI * 0.5) * 0.42;
    }
  }
  update(dt: number, timeSec: number) {
    const dist = this.group.position.distanceTo(this.prevPos);
    const speed = dt > 0.0001 ? dist / dt : 0;
    this.prevPos.copy(this.group.position);

    // Wheel spin + terrain suspension pitch/bob
    if (speed > 0.05) {
      this.wheelSpin += speed * dt * 2.4;
      for (const w of this.wheels) w.rotation.x = this.wheelSpin;
    }

    if (this.flying) {
      // Hover bob & forward flight pitch
      this.body.position.y = Math.sin(timeSec * 3.2) * 0.14;
      const targetPitch = Math.min(0.24, speed * 0.045);
      this.body.rotation.x = THREE.MathUtils.lerp(this.body.rotation.x, targetPitch, Math.min(1, dt * 5));
      for (let i = 0; i < this.rotors.length; i++) {
        if (this.assetId === "helicopter" && i === 1) {
          this.rotors[i].rotation.x += dt * 32;
        } else {
          this.rotors[i].rotation.y += dt * 28;
        }
      }
    } else {
      // Diesel idle rumble + driving suspension bounce
      const bump = speed > 0.1 ? Math.sin(timeSec * 14) * 0.032 : Math.sin(timeSec * 24) * 0.004;
      this.body.position.y = bump;
      this.body.rotation.x = THREE.MathUtils.lerp(
        this.body.rotation.x,
        this.recoil > 0 ? -this.recoil * 0.065 : speed > 0.1 ? -0.02 : 0,
        Math.min(1, dt * 9),
      );
    }

    if (this.recoil > 0) {
      this.recoil = Math.max(0, this.recoil - dt * 2.8);
      if (this.barrel) {
        this.barrel.position.z =
          this.barrelBaseZ - Math.sin(this.recoil * Math.PI * 0.5) * 0.42;
      }
    }
    this.applyModelMotion(speed, dt);
  }
}

export class DestructibleProp {
  readonly id: string;
  readonly assetId: PropAssetId;
  readonly group = new THREE.Group();
  intact = true;
  private intactMesh: THREE.Group;
  private animators: ((t: number) => void)[] = [];
  private modelHolder!: THREE.Group;
  private usingModel = false;

  constructor(id: string, assetId: PropAssetId) {
    this.id = id;
    this.assetId = assetId;
    this.intactMesh = new THREE.Group();

    if (assetId === "glass_wall") {
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x22262e, metalness: 0.7, roughness: 0.35 });
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0x9ad8f0,
        transparent: true,
        opacity: 0.45,
        roughness: 0.08,
        metalness: 0.1,
      });
      const pane = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 0.08), glassMat);
      pane.position.y = 1.15;
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.3, 0.14), frameMat);
      postL.position.set(-1.32, 1.15, 0);
      const postR = postL.clone();
      postR.position.x = 1.32;
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(2.76, 0.12, 0.14), frameMat);
      topBar.position.y = 2.28;
      this.intactMesh.add(pane, postL, postR, topBar);
    } else if (assetId === "fuel_barrel") {
      const red = new THREE.MeshStandardMaterial({ color: 0xa82820, roughness: 0.48, metalness: 0.35 });
      const stripe = new THREE.MeshStandardMaterial({ color: 0xe6b84c, roughness: 0.5 });
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.05, 16), red);
      cyl.position.y = 0.53;
      cyl.castShadow = true;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.18, 16), stripe);
      band.position.y = 0.55;
      this.intactMesh.add(cyl, band);
    } else if (assetId === "wooden_crate") {
      const wood = new THREE.MeshStandardMaterial({ color: 0x6b4b2b, roughness: 0.9 });
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), wood);
      c1.position.set(0, 0.48, 0);
      c1.castShadow = true;
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.72), wood);
      c2.position.set(0.35, 0.36, 0.75);
      c2.rotation.y = 0.45;
      c2.castShadow = true;
      this.intactMesh.add(c1, c2);
    } else {
      this.animators = buildExtraProp(assetId, this.intactMesh);
    }

    this.group.add(this.intactMesh);
    this.group.userData.castId = id;
    this.modelHolder = new THREE.Group();
    this.group.add(this.modelHolder);
    void this.attachRealModelFile();
  }

  /** مبنى أو جسم حقيقي من ملف GLB بدل الشكل المولَّد. */
  private async attachRealModelFile() {
    const spec = PROPS[this.assetId];
    const url = propModelUrl(this.assetId) ?? (await assets.resolveUrl(spec.model?.asset ?? `prop_${this.assetId}`));
    if (!url) return;
    const loaded = await loadModel(url).catch(() => null);
    if (!loaded) return;
    const prepared = prepareModel(cloneModel(loaded.scene), {
      scale: spec.model?.scale,
      yOffset: spec.model?.yOffset,
      yaw: spec.model?.yaw,
    });
    const size = measure(prepared);
    if (size.minY < -0.01) prepared.position.y = -size.minY;
    prepared.traverse((n) => (n.userData.castId = this.id));
    this.modelHolder.add(prepared);
    this.intactMesh.visible = false;
    this.usingModel = true;
  }

  update(timeSec: number) {
    if (this.intact) for (const run of this.animators) run(timeSec);
  }

  setIntact(intact: boolean) {
    this.intact = intact;
    if (this.usingModel) this.modelHolder.visible = intact;
    else this.intactMesh.visible = intact;
  }
}
