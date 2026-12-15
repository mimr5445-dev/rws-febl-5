import * as THREE from "three";
import { CHARACTERS, MODEL_CLIPS, type AnimClipId, type CharacterAssetId, type EmotionId } from "./catalog";
import { buildExtraLooks, extraClipPose } from "./humanoid-extra";
import { cloneModel, clipMap, findClip, measure, prepareModel, type LoadedModel } from "./assets3d";
import { physicsNow, renderNow } from "./config/overrides";
import { userAssetUrl } from "./user-assets";
import { assetUrl, assets } from "./assets/loader";

/** الملف ثلاثي الأبعاد للشخصية: الهاتف، ثم manifest.json، ثم المسار القديم. */
export function characterModelUrl(assetId: CharacterAssetId): string | undefined {
  const spec = CHARACTERS[assetId];
  return (
    userAssetUrl(`model:character:${assetId}`) ??
    assetUrl(spec.model?.asset ?? `char_${assetId}_model`) ??
    spec.model?.file
  );
}

export interface JointPose {
  pelvisY: number;
  pelvisX: number;
  pelvisRotX: number;
  pelvisRotY: number;
  pelvisRotZ: number;
  spineRotX: number;
  spineRotY: number;
  spineRotZ: number;
  chestRotX: number;
  chestRotY: number;
  headRotX: number;
  headRotY: number;
  headRotZ: number;
  thighLX: number;
  thighLZ: number;
  shinLX: number;
  footLX: number;
  thighRX: number;
  thighRZ: number;
  shinRX: number;
  footRX: number;
  armLX: number;
  armLZ: number;
  armLY: number;
  forearmLX: number;
  armRX: number;
  armRZ: number;
  armRY: number;
  forearmRX: number;
  jawOpen: number;
}

const NEUTRAL_POSE: JointPose = {
  pelvisY: 0.94,
  pelvisX: 0,
  pelvisRotX: 0,
  pelvisRotY: 0,
  pelvisRotZ: 0,
  spineRotX: 0.02,
  spineRotY: 0,
  spineRotZ: 0,
  chestRotX: 0.01,
  chestRotY: 0,
  headRotX: 0,
  headRotY: 0,
  headRotZ: 0,
  thighLX: -0.02,
  thighLZ: 0.03,
  shinLX: 0.04,
  footLX: -0.02,
  thighRX: 0.02,
  thighRZ: -0.03,
  shinRX: 0.04,
  footRX: -0.02,
  armLX: 0.06,
  armLZ: 0.1,
  armLY: 0,
  forearmLX: -0.22,
  armRX: 0.06,
  armRZ: -0.1,
  armRY: 0,
  forearmRX: -0.22,
  jawOpen: 0,
};

function makeLabelSprite(text: string): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 68;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "rgba(13, 14, 18, 0.78)";
  ctx.beginPath();
  ctx.roundRect(10, 8, 236, 52, 16);
  ctx.fill();
  ctx.strokeStyle = "rgba(244, 158, 92, 0.6)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#f5ece0";
  ctx.font = "600 28px 'IBM Plex Sans Arabic', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 128, 35);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true, opacity: 0.88 }),
  );
  sprite.scale.set(0.76, 0.2, 1);
  sprite.renderOrder = 800;
  return sprite;
}

/**
 * 22-bone articulated biomechanical humanoid rig.
 * Forward = +Z, Up = +Y, Character Left = +X, Character Right = -X.
 */
export class ArticulatedHumanoid {
  readonly id: string;
  readonly assetId: CharacterAssetId;
  readonly group = new THREE.Group();

  // Skeleton joints
  private pelvis = new THREE.Group();
  private spine = new THREE.Group();
  private chest = new THREE.Group();
  private neck = new THREE.Group();
  private head = new THREE.Group();
  private browL: THREE.Mesh;
  private browR: THREE.Mesh;
  private mouth: THREE.Mesh;

  private thighL = new THREE.Group();
  private shinL = new THREE.Group();
  private footL = new THREE.Group();
  private thighR = new THREE.Group();
  private shinR = new THREE.Group();
  private footR = new THREE.Group();

  private armL = new THREE.Group();
  private forearmL = new THREE.Group();
  private handL = new THREE.Group();
  private armR = new THREE.Group();
  private forearmR = new THREE.Group();
  private handR = new THREE.Group();

  // Secondary physics cloth chains
  private scarfSegs: THREE.Group[] = [];
  private cloakSegs: THREE.Group[] = [];
  private rifleMesh: THREE.Group | null = null;
  private stool: THREE.Object3D | null = null;
  private muzzleLocal = new THREE.Vector3(0, 0.03, 0.62);

  // Selection ring & name tag
  private ring: THREE.Mesh;
  private label: THREE.Sprite;

  // Real GLB model (optional): replaces the drawn body when a file exists.
  private generatedBody: THREE.Object3D | null = null;
  private modelRoot: THREE.Group | null = null;
  private modelMixer: THREE.AnimationMixer | null = null;
  private modelActions = new Map<string, THREE.AnimationAction>();
  private modelClipNames = new Map<string, string>();
  private activeModelAction: THREE.AnimationAction | null = null;
  private modelMuzzleNode: THREE.Object3D | null = null;
  private modelReady = false;

  // تحريك الهيكل الحقيقي: عظام GLB نفسها تدور بكل فعل بلا ملف حركة لكل حركة.
  private modelBones: Record<string, THREE.Bone> = {};
  private modelRest = new Map<THREE.Bone, THREE.Quaternion>();
  private modelProcedural = false;
  private poseScratch = {
    group: new THREE.Quaternion(),
    parent: new THREE.Quaternion(),
    axis: new THREE.Vector3(),
    delta: new THREE.Quaternion(),
    target: new THREE.Quaternion(),
  };

  // Motion & blending state
  private currentPose: JointPose = { ...NEUTRAL_POSE };
  private clip: AnimClipId = "idle";
  private clipTime = 0;
  private emotion: EmotionId = "neutral";
  private gaitPhase = 0;
  private lastStepIndex = 0;
  private velocity = new THREE.Vector3();
  private prevPos = new THREE.Vector3();
  private recoil = 0;
  private scaleY = 1;

  constructor(
    id: string,
    assetId: CharacterAssetId,
    labelText: string | undefined,
    shadowTex: THREE.Texture,
    glowTex: THREE.Texture,
  ) {
    this.id = id;
    this.assetId = assetId;
    const spec = CHARACTERS[assetId];
    this.emotion = spec.defaultEmotion;
    this.scaleY = spec.height;
    const bw = spec.build;

    const jacketMat = new THREE.MeshStandardMaterial({
      color: spec.jacket,
      roughness: 0.78,
      metalness: 0.08,
    });
    const shirtMat = new THREE.MeshStandardMaterial({
      color: spec.shirt,
      roughness: 0.85,
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      color: spec.pants,
      roughness: 0.88,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: spec.skin,
      roughness: 0.56,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: spec.accent,
      roughness: 0.62,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: spec.hair,
      roughness: 0.82,
    });
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0x151210,
      roughness: 0.65,
      metalness: 0.12,
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x262930,
      roughness: 0.35,
      metalness: 0.8,
    });

    // Pelvis
    this.pelvis.position.set(0, 0.94, 0);
    const pelvisMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.145 * bw, 0.1 * bw, 6, 12),
      pantsMat,
    );
    pelvisMesh.rotation.z = Math.PI / 2;
    pelvisMesh.scale.set(0.95, 1, 0.78);
    pelvisMesh.castShadow = true;
    const belt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165 * bw, 0.17 * bw, 0.055, 14),
      bootMat,
    );
    belt.position.y = 0.06;
    const buckle = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.048, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xc89a4d, metalness: 0.8, roughness: 0.3 }),
    );
    buckle.position.set(0, 0.06, 0.155 * bw);
    this.pelvis.add(pelvisMesh, belt, buckle);

    // Lower Spine -> Upper Chest
    this.spine.position.set(0, 0.08, 0);
    const abdomen = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155 * bw, 0.148 * bw, 0.22, 12),
      shirtMat,
    );
    abdomen.position.y = 0.11;
    abdomen.scale.set(1.06, 1, 0.78);
    abdomen.castShadow = true;
    this.spine.add(abdomen);
    this.pelvis.add(this.spine);

    this.chest.position.set(0, 0.22, 0);
    const ribcage = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.175 * bw, 0.16, 8, 14),
      jacketMat,
    );
    ribcage.position.y = 0.16;
    ribcage.scale.set(1.16, 1, 0.76);
    ribcage.castShadow = true;
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.105 * bw, 0.036, 8, 16),
      accentMat,
    );
    collar.position.set(0, 0.34, 0.01);
    collar.rotation.x = Math.PI / 2.15;
    const lapelL = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.28, 0.04), jacketMat);
    lapelL.position.set(0.08 * bw, 0.17, 0.135 * bw);
    lapelL.rotation.z = -0.14;
    const lapelR = lapelL.clone();
    lapelR.position.x = -0.08 * bw;
    lapelR.rotation.z = 0.14;
    this.chest.add(ribcage, collar, lapelL, lapelR);
    this.spine.add(this.chest);

    // Secondary physics: Flowing scarf chain (3 segments)
    if (spec.scarfTail) {
      let parent: THREE.Object3D = this.chest;
      for (let s = 0; s < 3; s++) {
        const seg = new THREE.Group();
        seg.position.set(s === 0 ? -0.12 * bw : 0, s === 0 ? 0.32 : -0.19, s === 0 ? -0.12 : 0);
        const cloth = new THREE.Mesh(
          new THREE.BoxGeometry(0.11 - s * 0.012, 0.2, 0.022),
          accentMat,
        );
        cloth.position.y = -0.1;
        cloth.castShadow = true;
        seg.add(cloth);
        parent.add(seg);
        this.scarfSegs.push(seg);
        parent = seg;
      }
    }

    // Secondary physics: Flowing cape/cloak chain (3 segments)
    if (spec.cloak) {
      let parent: THREE.Object3D = this.chest;
      for (let s = 0; s < 3; s++) {
        const seg = new THREE.Group();
        seg.position.set(0, s === 0 ? 0.32 : -0.34, s === 0 ? -0.15 : 0);
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(0.42 + s * 0.08, 0.36, 0.025),
          jacketMat,
        );
        panel.position.y = -0.18;
        panel.castShadow = true;
        seg.add(panel);
        parent.add(seg);
        this.cloakSegs.push(seg);
        parent = seg;
      }
    }

    // Neck & Head with expressive face
    this.neck.position.set(0, 0.35, 0.01);
    const neckMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.068, 0.1, 10),
      skinMat,
    );
    neckMesh.position.y = 0.04;
    this.neck.add(neckMesh);
    this.chest.add(this.neck);

    this.head.position.set(0, 0.11, 0);
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.126, 18, 14), skinMat);
    cranium.position.y = 0.07;
    cranium.scale.set(0.92, 1.08, 0.98);
    cranium.castShadow = true;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.06, 6), skinMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0.06, 0.122);

    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.2 });
    const pupilMat = new THREE.MeshStandardMaterial({ color: 0x101012, roughness: 0.2 });
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), eyeMat);
      eye.position.set(0.04 * side, 0.084, 0.098);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 8, 6), pupilMat);
      pupil.position.set(0.04 * side, 0.084, 0.109);
      this.head.add(eye, pupil);
    }

    const browMat = new THREE.MeshStandardMaterial({
      color: spec.beardWhite ? 0xd9d2c5 : spec.hair,
      roughness: 0.8,
    });
    this.browL = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.012, 0.018), browMat);
    this.browL.position.set(0.042, 0.114, 0.116);
    this.browR = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.012, 0.018), browMat);
    this.browR.position.set(-0.042, 0.114, 0.116);
    this.mouth = new THREE.Mesh(
      new THREE.BoxGeometry(0.046, 0.012, 0.016),
      new THREE.MeshStandardMaterial({ color: 0x4a2420, roughness: 0.7 }),
    );
    this.mouth.position.set(0, 0.015, 0.112);

    this.head.add(cranium, nose, this.browL, this.browR, this.mouth);

    // Hair / Beard / Headgear
    if (spec.beard) {
      const beard = new THREE.Mesh(
        new THREE.SphereGeometry(0.108, 14, 10),
        spec.beardWhite ? new THREE.MeshStandardMaterial({ color: 0xe2dcd2, roughness: 0.9 }) : hairMat,
      );
      beard.scale.set(0.92, 0.78, 0.75);
      beard.position.set(0, -0.005, 0.032);
      this.head.add(beard);
    }
    if (spec.headgear === "none" && spec.hairStyle !== "bald") {
      const hairCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.132, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
        hairMat,
      );
      hairCap.position.y = 0.082;
      hairCap.scale.set(0.95, 1.06, 1.02);
      this.head.add(hairCap);
    } else if (spec.headgear === "scarf") {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.045, 10, 18), accentMat);
      wrap.position.set(0, 0.15, -0.005);
      wrap.rotation.x = Math.PI / 2.05;
      const top = new THREE.Mesh(
        new THREE.SphereGeometry(0.132, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
        accentMat,
      );
      top.position.y = 0.09;
      this.head.add(wrap, top);
    } else if (spec.headgear === "beret") {
      const beret = new THREE.Mesh(
        new THREE.SphereGeometry(0.145, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
        accentMat,
      );
      beret.scale.set(1.16, 0.58, 1.12);
      beret.position.set(0.02, 0.145, 0);
      beret.rotation.z = -0.18;
      this.head.add(beret);
    } else if (spec.headgear === "turban") {
      const turban = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), accentMat);
      turban.scale.set(1.08, 0.78, 1.08);
      turban.position.y = 0.145;
      this.head.add(turban);
    } else if (spec.headgear === "helmet") {
      const helmet = new THREE.Mesh(
        new THREE.SphereGeometry(0.148, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
        new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.45, metalness: 0.45 }),
      );
      helmet.position.y = 0.095;
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.048, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x111820, roughness: 0.15, metalness: 0.9 }),
      );
      visor.position.set(0, 0.092, 0.1);
      this.head.add(helmet, visor);
    } else if (spec.headgear === "hood") {
      const hood = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 0.28, 12),
        jacketMat,
      );
      hood.position.set(0, 0.17, -0.02);
      hood.rotation.x = -0.18;
      this.head.add(hood);
    }
    this.stool = buildExtraLooks({
      spec,
      group: this.group,
      head: this.head,
      pelvis: this.pelvis,
      handL: this.handL,
      handR: this.handR,
      mats: { jacket: jacketMat, accent: accentMat, hair: hairMat },
    });
    this.neck.add(this.head);

    // Articulated Legs: Thigh -> Knee (Shin) -> Ankle (Foot)
    const buildLeg = (
      side: 1 | -1,
      thighGrp: THREE.Group,
      shinGrp: THREE.Group,
      footGrp: THREE.Group,
    ) => {
      thighGrp.position.set(0.115 * side * bw, -0.02, 0);
      const thighMesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.078 * bw, 0.27, 6, 12),
        pantsMat,
      );
      thighMesh.position.y = -0.21;
      thighMesh.castShadow = true;
      const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.068 * bw, 10, 8), pantsMat);
      kneeCap.position.y = -0.43;
      thighGrp.add(thighMesh, kneeCap);

      shinGrp.position.set(0, -0.43, 0);
      const shinMesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.06 * bw, 0.27, 6, 12),
        pantsMat,
      );
      shinMesh.position.y = -0.21;
      shinMesh.castShadow = true;
      shinGrp.add(shinMesh);
      thighGrp.add(shinGrp);

      footGrp.position.set(0, -0.42, 0);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.082, 0.24), bootMat);
      boot.position.set(0, -0.04, 0.055);
      boot.castShadow = true;
      footGrp.add(boot);
      shinGrp.add(footGrp);
      this.pelvis.add(thighGrp);
    };
    buildLeg(1, this.thighL, this.shinL, this.footL);
    buildLeg(-1, this.thighR, this.shinR, this.footR);

    // Articulated Arms: Shoulder (UpperArm) -> Elbow (Forearm) -> Hand
    const buildArm = (
      side: 1 | -1,
      armGrp: THREE.Group,
      foreGrp: THREE.Group,
      handGrp: THREE.Group,
    ) => {
      armGrp.position.set(0.24 * side * bw, 0.29, 0);
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.082 * bw, 12, 10), jacketMat);
      const upper = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.056 * bw, 0.19, 6, 10),
        jacketMat,
      );
      upper.position.y = -0.15;
      upper.castShadow = true;
      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.052 * bw, 10, 8), jacketMat);
      elbow.position.y = -0.29;
      armGrp.add(shoulder, upper, elbow);

      foreGrp.position.set(0, -0.29, 0);
      const fore = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.046 * bw, 0.18, 6, 10),
        jacketMat,
      );
      fore.position.y = -0.14;
      fore.castShadow = true;
      foreGrp.add(fore);
      armGrp.add(foreGrp);

      handGrp.position.set(0, -0.28, 0);
      const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.042, 6, 10), skinMat);
      palm.position.y = -0.04;
      palm.scale.set(1, 1, 0.72);
      handGrp.add(palm);
      foreGrp.add(handGrp);
      this.chest.add(armGrp);
    };
    buildArm(1, this.armL, this.forearmL, this.handL);
    buildArm(-1, this.armR, this.forearmR, this.handR);

    // Signature Character Prop attached to hand socket
    if (spec.prop === "rifle") {
      const gun = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.09, 0.56), metalMat);
      body.position.set(0, -0.02, 0.22);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.42, 8), metalMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.01, 0.56);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.14, 0.06), bootMat);
      mag.position.set(0, -0.1, 0.26);
      mag.rotation.x = 0.2;
      gun.add(body, barrel, mag);
      gun.position.set(0, -0.04, 0.02);
      gun.visible = false; // shown automatically when aiming/firing
      this.handR.add(gun);
      this.rifleMesh = gun;
    } else if (spec.prop === "staff") {
      const staff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.024, 1.55, 8),
        new THREE.MeshStandardMaterial({ color: 0x4e3520, roughness: 0.9 }),
      );
      staff.position.set(0, -0.15, 0.06);
      this.handR.add(staff);
    } else if (spec.prop === "notebook" || spec.prop === "tablet") {
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.24, 0.02),
        new THREE.MeshStandardMaterial({
          color: spec.prop === "tablet" ? 0x162432 : 0x5c3e26,
          emissive: spec.prop === "tablet" ? 0x1d4f6e : 0x000000,
          emissiveIntensity: 0.45,
          roughness: 0.4,
        }),
      );
      pad.position.set(0.04, -0.05, 0.08);
      pad.rotation.x = -0.6;
      this.handL.add(pad);
    }

    // Ground Contact Shadow & Selection Ring
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 1.45),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.016;

    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.56, 36),
      new THREE.MeshBasicMaterial({
        color: 0xff8c4a,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.03;

    const ringGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 1.3),
      new THREE.MeshBasicMaterial({
        map: glowTex,
        color: 0xff8c4a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    ringGlow.rotation.x = -Math.PI / 2;
    ringGlow.position.y = 0.025;
    this.ring.add(ringGlow);

    this.label = makeLabelSprite(labelText ?? spec.name);
    this.label.position.set(0, 2.08, 0);

    const rigRoot = new THREE.Group();
    rigRoot.scale.set(1, this.scaleY, 1);
    rigRoot.add(this.pelvis);

    this.group.add(rigRoot, shadow, this.ring, this.label);
    this.generatedBody = rigRoot;
    this.group.userData.castId = id;
    this.applyEmotion(this.emotion);
    void this.attachRealModel();
  }

  setSelected(selected: boolean) {
    (this.ring.material as THREE.MeshBasicMaterial).opacity = selected ? 0.92 : 0;
    const glow = this.ring.children[0] as THREE.Mesh | undefined;
    if (glow) {
      (glow.material as THREE.MeshBasicMaterial).opacity = selected ? 0.35 : 0;
    }
  }

  setClip(clip: AnimClipId, resetTime = false) {
    if (this.clip !== clip || resetTime) {
      this.clip = clip;
      if (resetTime) this.clipTime = 0;
      this.playModelClip(clip, resetTime);
    }
  }

  getClip(): AnimClipId {
    return this.clip;
  }

  setEmotion(emotion: EmotionId) {
    this.emotion = emotion;
    this.applyEmotion(emotion);
  }

  triggerRecoil() {
    this.recoil = 1;
  }

  getMuzzleWorld(target = new THREE.Vector3()): THREE.Vector3 {
    this.group.updateMatrixWorld(true);
    if (this.modelReady && this.modelMuzzleNode) {
      return this.modelMuzzleNode.getWorldPosition(target);
    }
    if (this.rifleMesh) {
      return this.rifleMesh.localToWorld(target.copy(this.muzzleLocal));
    }
    return this.handR.localToWorld(target.set(0, -0.05, 0.35));
  }

  /** هل هذه الشخصية تعمل بملف GLB حقيقي؟ */
  get usingModel() {
    return this.modelReady;
  }

  /** يُركّب ملف GLB اختار المستخدم نفسه بدل الجسم المولَّد. */
  async attachRealModel() {
    const spec = CHARACTERS[this.assetId];
    const url = characterModelUrl(this.assetId) ?? (await assets.resolveUrl(`char_${this.assetId}_model`));
    if (!url) return;
    const loaded = await loadCharacterFile(url);
    if (!loaded) return;
    const model = cloneModel(loaded.scene);
    const targetHeight = 1.82 * spec.height;
    const prepared = prepareModel(model, {
      scale: spec.model?.scale,
      yOffset: spec.model?.yOffset,
      yaw: spec.model?.yaw,
      centerXZ: spec.model?.centerXZ,
    });
    const size = measure(prepared);
    if (size.height > 0.05) {
      const k = targetHeight / size.height;
      prepared.scale.multiplyScalar(k);
      prepared.position.y = -(size.minY * k);
    }
    this.modelMixer = new THREE.AnimationMixer(model);
    const clips = clipMap(loaded.animations);
    for (const [anim, names] of Object.entries(MODEL_CLIPS)) {
      const explicit =
        anim === "aim" ? spec.model?.aimClip : anim === "fire" ? spec.model?.fireClip : anim === "idle" ? spec.model?.idleClip : undefined;
      const clip = findClip(clips, explicit, ...names);
      if (!clip) continue;
      const action = this.modelMixer.clipAction(clip);
      this.modelActions.set(anim, action);
      this.modelClipNames.set(anim, clip.name);
    }
    if (this.modelActions.size === 0) {
      // ملف بلا حركات: يبقى الملف ويُحرَّك الجذع فقط من وقفات الجسم.
      this.modelActions.clear();
    }
    this.modelRoot = prepared;
    // The model's muzzle may be a named node; fall back to the hand.
    this.modelMuzzleNode = model.getObjectByName("Muzzle") ?? model.getObjectByName("muzzle") ?? null;
    this.group.add(prepared);
    prepared.userData.isModel = true;
    this.collectModelBones(model);
    prepared.traverse((n) => (n.userData.castId = this.id));
    this.titleLabelHeight = targetHeight + 0.26;
    this.label.position.y = this.titleLabelHeight;
    // The drawn body is hidden only after the file is actually in the scene.
    if (this.generatedBody) this.generatedBody.visible = false;
    if (this.ring) this.ring.visible = true;
    this.modelReady = true;
    this.playModelClip(this.clip, true);
  }

  private titleLabelHeight = 2.08;

  private playModelClip(clip: AnimClipId, reset = false) {
    if (!this.modelMixer || this.modelActions.size === 0) return;
    const next = this.modelActions.get(clip) ?? this.modelActions.get("idle") ?? this.modelActions.values().next().value;
    if (!next) return;
    if (next === this.activeModelAction) {
      if (reset) next.reset().play();
      return;
    }
    next.reset();
    next.enabled = true;
    next.setEffectiveWeight(1);
    next.play();
    if (this.activeModelAction) this.activeModelAction.crossFadeTo(next, 0.25, false);
    this.activeModelAction = next;
  }

  /** يجمع عظام الهيكل الحقيقي ويحفظ وضعها الأصلي. */
  private collectModelBones(root: THREE.Object3D) {
    const wanted = new Set([
      "hip", "waist", "chest", "neck", "head",
      "rightthigh", "rightcalf", "rightfoot",
      "leftthigh", "leftcalf", "leftfoot",
      "rightshoulder", "rightupperarm", "rightforearm", "righthand",
      "leftshoulder", "leftupperarm", "leftforearm", "lefthand",
    ]);
    const bones: Record<string, THREE.Bone> = {};
    root.traverse((node) => {
      const bone = node as THREE.Bone;
      if (!bone.isBone) return;
      const key = bone.name.toLowerCase().replace(/[^a-z]/g, "");
      if (!wanted.has(key) || bones[key]) return;
      bones[key] = bone;
      this.modelRest.set(bone, bone.quaternion.clone());
    });
    this.modelBones = bones;
    const spec = CHARACTERS[this.assetId];
    this.modelProcedural = (spec.model?.procedural ?? true) && Object.keys(bones).length >= 10;
  }

  /**
   * يحرّك الهيكل الحقيقي بكل الأفعال: دوران العظام حول محاور الشخصية
   * (X جانب، Y أعلى، Z أمام) بغض النظر عن اتجاه العظمة الأصلي في الملف.
   * يعمل على أي GLB بأسماء عظام Prisma3D/Mixamo، فلا نحتاج 32 ملف حركة.
   */
  private animateModelBones(dt: number) {
    if (!this.modelProcedural || !this.modelRoot) return;
    const t = this.clipTime;
    const g = this.gaitPhase;
    const angles: Record<string, [number, number, number]> = {};
    const add = (key: string, rx: number, ry = 0, rz = 0) => {
      const cur = angles[key] ?? [0, 0, 0];
      angles[key] = [cur[0] + rx, cur[1] + ry, cur[2] + rz];
    };

    // تنفّس ووقفة حيّة دائمة تحت كل فعل
    add("chest", Math.sin(t * 1.35) * 0.025, Math.sin(t * 0.5) * 0.02);
    add("head", Math.sin(t * 1.05) * 0.03, Math.sin(t * 0.62) * 0.06);
    add("rightupperarm", Math.sin(t * 1.2) * 0.03);
    add("leftupperarm", -Math.sin(t * 1.2) * 0.03);

    if (this.clip === "walk" || this.clip === "run" || this.clip === "sneak") {
      const run = this.clip === "run";
      const sneak = this.clip === "sneak";
      const amp = run ? 0.9 : sneak ? 0.34 : 0.52;
      const s = Math.sin(g);
      add("rightthigh", -amp * s);
      add("leftthigh", amp * s);
      const knee = run ? 1.15 : sneak ? 0.6 : 0.78;
      add("rightcalf", knee * Math.max(0, Math.sin(g + 1.1)) + 0.1);
      add("leftcalf", knee * Math.max(0, Math.sin(g + Math.PI + 1.1)) + 0.1);
      add("rightfoot", (run ? 0.25 : 0.16) * s);
      add("leftfoot", -(run ? 0.25 : 0.16) * s);
      const arms = run ? 0.8 : sneak ? 0.16 : 0.42;
      add("rightupperarm", arms * s);
      add("leftupperarm", -arms * s);
      add("rightforearm", -(run ? 0.95 : 0.28) - (run ? 0.35 : 0.12) * Math.max(0, s));
      add("leftforearm", -(run ? 0.95 : 0.28) - (run ? 0.35 : 0.12) * Math.max(0, -s));
      add("waist", 0, 0.05 * s);
      add("chest", run ? 0.18 : sneak ? 0.3 : 0.05, -0.07 * s);
      add("head", run ? -0.1 : 0, 0.04 * s);
    }

    switch (this.clip) {
      case "talk":
        add("head", 0.05 * Math.sin(t * 2.2), 0.09 * Math.sin(t * 1.1));
        add("rightupperarm", -0.22);
        add("rightforearm", -0.5 - 0.2 * Math.sin(t * 1.7));
        break;
      case "wave":
        add("rightupperarm", -0.15, 0, -2.2);
        add("rightforearm", 0, 0, -0.25 + 0.35 * Math.sin(t * 7));
        add("head", 0, 0.12);
        break;
      case "point":
        add("rightupperarm", -1.45, 0, -0.15);
        add("rightforearm", -0.1);
        add("chest", 0, -0.12);
        break;
      case "salute":
        add("rightupperarm", -1.25, 0, -0.35);
        add("rightforearm", -1.65);
        add("head", -0.05);
        break;
      case "aim":
      case "fire": {
        const kick = this.clip === "fire" ? Math.max(this.recoil, 0.4) : 0;
        add("rightupperarm", -1.42 - kick * 0.12, 0, -0.12);
        add("rightforearm", -0.2 + kick * 0.2);
        add("leftupperarm", -1.3, 0, 0.35);
        add("leftforearm", -0.55);
        add("chest", 0.05 - kick * 0.08, -0.14);
        add("head", 0, 0.1);
        break;
      }
      case "hit":
        add("chest", -0.22);
        add("head", -0.25);
        add("rightupperarm", 0.3);
        add("leftupperarm", 0.3);
        break;
      case "celebrate":
        add("rightupperarm", 0, 0, -2.0);
        add("leftupperarm", 0, 0, 2.0);
        add("head", -0.15);
        break;
      case "clap":
        add("rightupperarm", -1.15, 0, -0.3);
        add("leftupperarm", -1.15, 0, 0.3);
        add("rightforearm", -0.9);
        add("leftforearm", -0.9);
        add("head", 0.03 * Math.sin(t * 6));
        break;
      case "jump":
        add("rightthigh", -0.5);
        add("leftthigh", -0.5);
        add("rightcalf", 0.9);
        add("leftcalf", 0.9);
        add("rightupperarm", 0, 0, -1.6);
        add("leftupperarm", 0, 0, 1.6);
        break;
      case "look_around":
        add("head", 0, Math.sin(t * 0.9) * 0.55);
        break;
      case "think":
        add("head", -0.12, 0.18);
        add("rightupperarm", -0.9, 0, -0.2);
        add("rightforearm", -1.3);
        break;
      default:
        break;
    }

    const scratch = this.poseScratch;
    this.modelRoot.updateMatrixWorld(true);
    this.group.getWorldQuaternion(scratch.group);
    const blend = 1 - Math.exp(-16 * Math.max(0.001, dt));
    for (const key of Object.keys(angles)) {
      const bone = this.modelBones[key];
      if (!bone || !bone.parent) continue;
      const rest = this.modelRest.get(bone);
      if (!rest) continue;
      scratch.target.copy(rest);
      const [rx, ry, rz] = angles[key];
      for (let i = 0; i < 3; i++) {
        const angle = i === 0 ? rx : i === 1 ? ry : rz;
        if (!angle) continue;
        scratch.axis.set(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0);
        bone.parent.getWorldQuaternion(scratch.parent).invert();
        scratch.axis.applyQuaternion(scratch.group).applyQuaternion(scratch.parent).normalize();
        scratch.delta.setFromAxisAngle(scratch.axis, angle);
        scratch.target.premultiply(scratch.delta);
      }
      bone.quaternion.slerp(scratch.target, blend);
    }
  }

  getFocusPoint(target = new THREE.Vector3()): THREE.Vector3 {
    return target.set(
      this.group.position.x,
      this.group.position.y + 1.48 * this.scaleY,
      this.group.position.z,
    );
  }

  private applyEmotion(emotion: EmotionId) {
    // Expressive eyebrow tilt & elevation
    if (emotion === "angry") {
      this.browL.rotation.z = -0.34;
      this.browR.rotation.z = 0.34;
      this.browL.position.y = 0.106;
      this.browR.position.y = 0.106;
    } else if (emotion === "fear") {
      this.browL.rotation.z = 0.28;
      this.browR.rotation.z = -0.28;
      this.browL.position.y = 0.122;
      this.browR.position.y = 0.122;
    } else if (emotion === "focused") {
      this.browL.rotation.z = -0.14;
      this.browR.rotation.z = 0.14;
      this.browL.position.y = 0.11;
      this.browR.position.y = 0.11;
    } else if (emotion === "sad" || emotion === "tired") {
      this.browL.rotation.z = 0.3;
      this.browR.rotation.z = -0.3;
      this.browL.position.y = 0.11;
      this.browR.position.y = 0.11;
    } else if (emotion === "surprised") {
      this.browL.rotation.z = 0.1;
      this.browR.rotation.z = -0.1;
      this.browL.position.y = 0.13;
      this.browR.position.y = 0.13;
    } else if (emotion === "happy") {
      this.browL.rotation.z = 0.08;
      this.browR.rotation.z = -0.08;
      this.browL.position.y = 0.12;
      this.browR.position.y = 0.12;
    } else {
      this.browL.rotation.z = 0;
      this.browR.rotation.z = 0;
      this.browL.position.y = 0.114;
      this.browR.position.y = 0.114;
    }
  }

  /**
   * Computes exact biomechanical target joint angles for the current animation clip & phase.
   */
  private evaluateTargetPose(t: number, timeSec: number): JointPose {
    const p: JointPose = { ...NEUTRAL_POSE };
    const angerBoost = this.emotion === "angry" ? 1.15 : this.emotion === "fear" ? 0.88 : 1;

    // Emotion posture bias
    if (this.emotion === "angry") {
      p.spineRotX += 0.06;
      p.headRotX += 0.05;
    } else if (this.emotion === "fear") {
      p.pelvisY -= 0.05;
      p.spineRotX += 0.14;
      p.armLZ += 0.15;
      p.armRZ -= 0.15;
    } else if (this.emotion === "happy") {
      p.headRotX -= 0.06;
    } else if (this.emotion === "sad") {
      p.spineRotX += 0.16;
      p.headRotX += 0.22;
    } else if (this.emotion === "tired") {
      p.pelvisY -= 0.03;
      p.spineRotX += 0.2;
      p.headRotX += 0.15;
    } else if (this.emotion === "surprised") {
      p.spineRotX -= 0.06;
      p.headRotX -= 0.08;
      p.jawOpen = 0.55;
    }

    switch (this.clip) {
      case "idle": {
        const breath = Math.sin(timeSec * 2.1);
        const shift = Math.sin(timeSec * 0.75);
        p.pelvisY = 0.94 + breath * 0.008;
        p.pelvisX = shift * 0.025;
        p.pelvisRotZ = -shift * 0.025;
        p.spineRotX += breath * 0.02;
        p.headRotY = Math.sin(timeSec * 0.55) * 0.18;
        p.headRotX += Math.sin(timeSec * 0.85) * 0.04;
        p.armLX = 0.05 + breath * 0.03;
        p.armRX = 0.05 - breath * 0.03;
        p.forearmLX = -0.24 - breath * 0.04;
        p.forearmRX = -0.24 - breath * 0.04;
        break;
      }

      case "walk": {
        const w = this.gaitPhase;
        const s = Math.sin(w);
        const c = Math.cos(w);
        // True biomechanical double-frequency vertical bounce + lateral weight shift
        p.pelvisY = 0.93 + Math.abs(c) * 0.055 - 0.025;
        p.pelvisX = -s * 0.038;
        p.pelvisRotY = s * 0.14;
        p.pelvisRotZ = s * 0.045;
        p.spineRotX = 0.08 * angerBoost;
        p.chestRotY = -s * 0.18; // spinal counter-rotation!
        p.headRotY = s * 0.04;
        // Left leg: swing forward (negative X) with bent knee (positive shin X)
        const liftL = Math.max(0, Math.cos(w));
        const liftR = Math.max(0, -Math.cos(w));
        p.thighLX = -s * 0.56 * angerBoost - liftL * 0.16;
        p.shinLX = 0.12 + liftL * 0.92 + Math.max(0, -s) * 0.25;
        p.footLX = -liftL * 0.28 + Math.max(0, -s) * 0.35;
        p.thighRX = s * 0.56 * angerBoost - liftR * 0.16;
        p.shinRX = 0.12 + liftR * 0.92 + Math.max(0, s) * 0.25;
        p.footRX = -liftR * 0.28 + Math.max(0, s) * 0.35;
        // Counter-swinging arms with real bent elbows
        p.armLX = s * 0.52 * angerBoost;
        p.forearmLX = -0.35 - Math.max(0, -s) * 0.42;
        p.armRX = -s * 0.52 * angerBoost;
        p.forearmRX = -0.35 - Math.max(0, s) * 0.42;
        break;
      }

      case "run": {
        const w = this.gaitPhase;
        const s = Math.sin(w);
        const liftL = Math.max(0, Math.cos(w));
        const liftR = Math.max(0, -Math.cos(w));
        // Forward sprint lean, airborne bounce, high knee drive, 95deg pumping elbows
        p.pelvisY = 0.87 + Math.abs(Math.sin(w)) * 0.11;
        p.pelvisRotX = 0.14;
        p.pelvisRotY = s * 0.22;
        p.spineRotX = 0.24;
        p.chestRotY = -s * 0.28;
        p.headRotX = -0.22; // head stabilizes looking forward
        p.thighLX = -s * 0.88 - liftL * 0.35;
        p.shinLX = 0.18 + liftL * 1.48 + Math.max(0, -s) * 0.38;
        p.footLX = -liftL * 0.35 + Math.max(0, -s) * 0.48;
        p.thighRX = s * 0.88 - liftR * 0.35;
        p.shinRX = 0.18 + liftR * 1.48 + Math.max(0, s) * 0.38;
        p.footRX = -liftR * 0.35 + Math.max(0, s) * 0.48;
        p.armLX = s * 0.95;
        p.forearmLX = -1.25 - Math.max(0, -s) * 0.32;
        p.armRX = -s * 0.95;
        p.forearmRX = -1.25 - Math.max(0, s) * 0.32;
        break;
      }

      case "sneak": {
        const w = this.gaitPhase;
        const s = Math.sin(w);
        const liftL = Math.max(0, Math.cos(w));
        const liftR = Math.max(0, -Math.cos(w));
        p.pelvisY = 0.72 + Math.abs(Math.cos(w)) * 0.03;
        p.spineRotX = 0.34;
        p.headRotX = -0.26;
        p.headRotY = Math.sin(timeSec * 1.7) * 0.28;
        p.thighLX = -0.52 - s * 0.42 - liftL * 0.2;
        p.shinLX = 0.85 + liftL * 0.55;
        p.footLX = -0.25;
        p.thighRX = -0.52 + s * 0.42 - liftR * 0.2;
        p.shinRX = 0.85 + liftR * 0.55;
        p.footRX = -0.25;
        p.armLX = -0.45 + s * 0.2;
        p.forearmLX = -0.95;
        p.armRX = -0.45 - s * 0.2;
        p.forearmRX = -0.95;
        break;
      }

      case "crouch": {
        const breath = Math.sin(timeSec * 2.6);
        p.pelvisY = 0.54 + breath * 0.01;
        p.pelvisRotY = -0.25;
        p.spineRotX = 0.26;
        p.headRotX = -0.22;
        p.headRotY = 0.24 + Math.sin(timeSec * 0.9) * 0.18;
        // One knee forward, one kneeling back
        p.thighLX = -1.18;
        p.shinLX = 1.42;
        p.footLX = -0.24;
        p.thighRX = 0.18;
        p.shinRX = 1.62;
        p.footRX = 0.55;
        p.armLX = -0.65;
        p.forearmLX = -0.85;
        p.armRX = -0.78;
        p.forearmRX = -0.92;
        break;
      }

      case "aim":
      case "fire": {
        const kick = this.clip === "fire" ? Math.max(this.recoil, Math.max(0, Math.sin(t * 28))) * 0.22 : 0;
        const sway = Math.sin(timeSec * 1.9) * 0.018;
        p.pelvisY = 0.88;
        p.pelvisRotY = -0.42;
        p.spineRotX = 0.12 - kick * 0.45;
        p.chestRotY = 0.36;
        p.headRotY = 0.08;
        p.headRotX = 0.06 - kick * 0.35;
        p.thighLX = -0.28;
        p.shinLX = 0.34;
        p.thighRX = 0.24;
        p.shinRX = 0.26;
        // Two-handed tactical rifle hold
        p.armRX = -1.35 - kick * 0.75 + sway;
        p.armRZ = -0.08;
        p.armRY = 0.22;
        p.forearmRX = -0.35 - kick * 0.4;
        p.armLX = -1.18 - kick * 0.6 + sway;
        p.armLZ = -0.32;
        p.armLY = -0.48;
        p.forearmLX = -0.82;
        break;
      }

      case "punch": {
        // Real martial cross-punch envelope (wind-up -> explosive snap -> retract)
        const cycle = (t % 0.95) / 0.95;
        const strike =
          cycle < 0.22
            ? -(cycle / 0.22) * 0.45
            : cycle < 0.42
              ? -0.45 + ((cycle - 0.22) / 0.2) * 1.45
              : Math.max(0, 1 - (cycle - 0.42) / 0.58);
        p.pelvisY = 0.88 - Math.max(0, strike) * 0.04;
        p.pelvisRotY = -0.35 + strike * 0.78;
        p.spineRotX = 0.14 + Math.max(0, strike) * 0.14;
        p.chestRotY = -0.3 + strike * 0.95;
        p.headRotY = -strike * 0.38;
        p.thighLX = -0.35;
        p.shinLX = 0.42;
        p.thighRX = 0.3;
        p.shinRX = 0.32;
        // Punching right arm shoots straight forward; left guards chin
        p.armRX = -0.55 - strike * 1.05;
        p.armRZ = -0.22;
        p.forearmRX = -1.45 + Math.max(0, strike) * 1.32;
        p.armLX = -0.95;
        p.armLZ = 0.18;
        p.forearmLX = -1.55;
        break;
      }

      case "kick": {
        const cycle = (t % 1.05) / 1.05;
        const chamber =
          cycle < 0.26
            ? cycle / 0.26
            : cycle < 0.52
              ? 1
              : Math.max(0, 1 - (cycle - 0.52) / 0.48);
        const snap =
          cycle >= 0.24 && cycle < 0.52
            ? Math.sin(((cycle - 0.24) / 0.28) * Math.PI)
            : 0;
        p.pelvisY = 0.92 - chamber * 0.03;
        p.pelvisRotX = -chamber * 0.22;
        p.spineRotX = -chamber * 0.18;
        p.pelvisRotZ = -chamber * 0.14;
        // Standing left leg braces; right leg chambers high & snaps forward!
        p.thighLX = -0.08;
        p.shinLX = 0.16;
        p.thighRX = -chamber * 1.48 - snap * 0.18;
        p.shinRX = chamber * 1.42 - snap * 1.36;
        p.footRX = snap * 0.45;
        // Counter-balance martial guard arms
        p.armLX = -0.75 + snap * 0.4;
        p.armLZ = 0.45;
        p.forearmLX = -1.1;
        p.armRX = 0.45 * chamber;
        p.armRZ = -0.55 * chamber;
        p.forearmRX = -0.9;
        break;
      }

      case "point": {
        const settle = Math.min(1, t / 0.35);
        const emp = Math.sin(t * 4.5) * 0.05;
        p.pelvisRotY = -0.25 * settle;
        p.chestRotY = 0.22 * settle;
        p.spineRotX = 0.08 * settle;
        p.armRX = (-1.45 + emp) * settle;
        p.armRZ = -0.1;
        p.forearmRX = -0.14;
        p.armLX = 0.12;
        p.forearmLX = -0.42;
        break;
      }

      case "talk": {
        const g1 = Math.sin(timeSec * 3.8);
        const g2 = Math.cos(timeSec * 2.7);
        p.pelvisY = 0.94 + Math.sin(timeSec * 2.0) * 0.01;
        p.spineRotY = g2 * 0.08;
        p.headRotX = Math.sin(timeSec * 4.2) * 0.08;
        p.headRotY = Math.sin(timeSec * 1.6) * 0.14;
        p.armLX = -0.58 + g1 * 0.22;
        p.armLZ = 0.22 + g2 * 0.12;
        p.forearmLX = -1.05 - g1 * 0.28;
        p.armRX = -0.62 - g2 * 0.24;
        p.armRZ = -0.22 - g1 * 0.12;
        p.forearmRX = -1.1 + g2 * 0.26;
        p.jawOpen = 0.3 + Math.abs(Math.sin(timeSec * 11.5)) * 0.7;
        break;
      }

      case "wave": {
        const w = Math.sin(timeSec * 8.2);
        p.pelvisRotZ = 0.04;
        p.headRotZ = -0.08;
        p.armRX = -2.45;
        p.armRZ = -0.45 + w * 0.18;
        p.forearmRX = -0.55 + w * 0.35;
        p.armLX = 0.1;
        p.forearmLX = -0.25;
        break;
      }

      case "salute": {
        const s = Math.min(1, t / 0.35);
        p.pelvisY = 0.95;
        p.spineRotX = -0.04 * s;
        p.armRX = -1.35 * s;
        p.armRZ = -0.62 * s;
        p.forearmRX = -1.92 * s;
        p.armLX = 0.04;
        p.forearmLX = -0.1;
        break;
      }

      case "hit": {
        // Stagger backward impact then recover
        const impact = Math.sin(Math.min(1, t / 0.95) * Math.PI);
        p.pelvisY = 0.94 - impact * 0.14;
        p.pelvisRotX = -impact * 0.26;
        p.spineRotX = -impact * 0.42;
        p.chestRotY = impact * 0.38;
        p.headRotX = -impact * 0.48;
        p.thighLX = -impact * 0.32;
        p.shinLX = impact * 0.55;
        p.thighRX = impact * 0.25;
        p.shinRX = impact * 0.45;
        p.armLX = -0.45 - impact * 0.75;
        p.armLZ = 0.55 * impact;
        p.forearmLX = -0.5;
        p.armRX = -0.45 - impact * 0.75;
        p.armRZ = -0.55 * impact;
        p.forearmRX = -0.5;
        break;
      }

      case "fall": {
        // Dramatic multi-stage collapse to the ground
        const k = Math.min(1, t / 0.85);
        const ease = 1 - Math.pow(1 - k, 3);
        p.pelvisY = THREE.MathUtils.lerp(0.94, 0.2, ease);
        p.pelvisRotX = ease * -1.42;
        p.pelvisRotZ = ease * 0.18;
        p.spineRotX = ease * 0.15;
        p.headRotX = ease * 0.25;
        p.thighLX = ease * -0.18;
        p.shinLX = ease * 0.35;
        p.thighRX = ease * 0.15;
        p.shinRX = ease * 0.28;
        p.armLX = ease * -0.55;
        p.armLZ = ease * 0.85;
        p.forearmLX = ease * -0.45;
        p.armRX = ease * -0.35;
        p.armRZ = ease * -0.95;
        p.forearmRX = ease * -0.35;
        break;
      }

      case "celebrate": {
        const bounce = Math.abs(Math.sin(timeSec * 5.2));
        p.pelvisY = 0.94 + bounce * 0.08;
        p.spineRotX = -0.08;
        p.headRotX = -0.18;
        p.armLX = -2.65 - bounce * 0.18;
        p.armLZ = 0.38;
        p.forearmLX = -0.32;
        p.armRX = -2.65 - bounce * 0.18;
        p.armRZ = -0.38;
        p.forearmRX = -0.32;
        break;
      }
      default:
        extraClipPose(this.clip, p, t, timeSec, this.gaitPhase);
        break;
    }

    return p;
  }

  update(
    dt: number,
    timeSec: number,
    onFootstep?: (pos: THREE.Vector3, running: boolean) => void,
  ) {
    this.clipTime += dt;
    if (this.modelReady) {
      // Real file: animation clips drive the skeleton; feet still report steps.
      this.modelMixer?.update(dt);
      if (this.clip === "walk" || this.clip === "run" || this.clip === "sneak" || this.clip === "crawl") {
        this.gaitPhase += dt * (this.clip === "run" ? physicsNow().runRate : this.clip === "sneak" ? physicsNow().sneakRate : physicsNow().walkRate);
        const stepIndex = Math.floor(this.gaitPhase / Math.PI);
        if (stepIndex !== this.lastStepIndex) {
          this.lastStepIndex = stepIndex;
          onFootstep?.(this.group.position, this.clip === "run");
        }
      }
      const speed = Math.hypot(this.velocity.x, this.velocity.z);
      this.label.position.y = this.titleLabelHeight;
      void speed;
      if (dt > 0.0001) this.velocity.copy(this.group.position).sub(this.prevPos).divideScalar(dt);
      this.prevPos.copy(this.group.position);
      return;
    }
    this.recoil = Math.max(0, this.recoil - dt * 6);

    // Measure actual world velocity for cloth physics & gait sync
    if (dt > 0.0001) {
      this.velocity
        .copy(this.group.position)
        .sub(this.prevPos)
        .divideScalar(dt);
    }
    this.prevPos.copy(this.group.position);

    const horizontalSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (this.clip === "walk" || this.clip === "run" || this.clip === "sneak" || this.clip === "crawl") {
      const rate =
        this.clip === "run"
          ? Math.max(9.5, horizontalSpeed * 2.5)
          : this.clip === "sneak"
            ? Math.max(4.4, horizontalSpeed * 2.6)
            : Math.max(6.2, horizontalSpeed * 3.1);
      this.gaitPhase += dt * rate;
      const stepIndex = Math.floor(this.gaitPhase / Math.PI);
      if (stepIndex !== this.lastStepIndex) {
        this.lastStepIndex = stepIndex;
        onFootstep?.(this.group.position, this.clip === "run");
      }
    }

    // Show rifle automatically during tactical clips
    if (this.rifleMesh) {
      this.rifleMesh.visible =
        this.clip === "aim" ||
        this.clip === "fire" ||
        this.clip === "crouch" ||
        this.clip === "sneak";
    }

    if (this.stool) this.stool.visible = this.clip === "sit";

    // Evaluate target pose & smoothly crossfade every bone
    const target = this.evaluateTargetPose(this.clipTime, timeSec);
    const blend = 1 - Math.exp(-13 * dt);
    const cur = this.currentPose;
    (Object.keys(cur) as (keyof JointPose)[]).forEach((k) => {
      cur[k] = THREE.MathUtils.lerp(cur[k], target[k], blend);
    });

    // Apply blended rotations to the 22-bone hierarchy
    this.pelvis.position.set(cur.pelvisX, cur.pelvisY, 0);
    this.pelvis.rotation.set(cur.pelvisRotX, cur.pelvisRotY, cur.pelvisRotZ);
    this.spine.rotation.set(cur.spineRotX, cur.spineRotY, cur.spineRotZ);
    this.chest.rotation.set(cur.chestRotX, cur.chestRotY, 0);
    this.head.rotation.set(cur.headRotX, cur.headRotY, cur.headRotZ);

    this.thighL.rotation.set(cur.thighLX, 0, cur.thighLZ);
    this.shinL.rotation.set(cur.shinLX, 0, 0);
    this.footL.rotation.set(cur.footLX, 0, 0);

    this.thighR.rotation.set(cur.thighRX, 0, cur.thighRZ);
    this.shinR.rotation.set(cur.shinRX, 0, 0);
    this.footR.rotation.set(cur.footRX, 0, 0);

    this.armL.rotation.set(cur.armLX, cur.armLY, cur.armLZ);
    this.forearmL.rotation.set(cur.forearmLX, 0, 0);

    this.armR.rotation.set(cur.armRX, cur.armRY, cur.armRZ);
    this.forearmR.rotation.set(cur.forearmRX, 0, 0);

    this.mouth.scale.y = 1 + cur.jawOpen * 2.2;

    // Secondary Cloth / Scarf spring flutter driven by speed + wind
    const wind = 0.22 + Math.min(0.9, horizontalSpeed * 0.22);
    this.scarfSegs.forEach((seg, idx) => {
      const wave = Math.sin(timeSec * (5.2 + horizontalSpeed) - idx * 1.1) * 0.16;
      seg.rotation.x = wind * (0.45 + idx * 0.25) + wave;
      seg.rotation.z = Math.cos(timeSec * 3.8 - idx) * 0.12;
    });
    this.cloakSegs.forEach((seg, idx) => {
      const wave = Math.sin(timeSec * 3.8 - idx * 0.9) * 0.08;
      seg.rotation.x = wind * (0.3 + idx * 0.18) + wave;
    });
  }
}

/**
 * تحميل الملف مرة واحدة لكل مسار والتقاط الأخطاء.
 * يعيد null إن كان الملف ناقصًا أو تالفًا، فيبقى الجسم المولَّد.
 */
async function loadCharacterFile(url: string): Promise<LoadedModel | null> {
  try {
    const { loadModel } = await import("./assets3d");
    return await loadModel(url);
  } catch {
    return null;
  }
}
