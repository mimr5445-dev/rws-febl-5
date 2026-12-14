import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { MotionAudio } from "./audio";
import { AssetLoader } from "./asset-system/asset-loader";
import { AudioTimeline } from "./asset-system/audio/audio-timeline";
import { createAudioManagers } from "./asset-system/audio/audio-manager";
import {
  ENVIRONMENTS,
  PROPS,
  VEHICLES,
  type AnimClipId,
  type CameraModeId,
  type CharacterAssetId,
  type EmotionId,
  type PropAssetId,
  type VehicleAssetId,
  type WeaponId,
} from "./catalog";
import { buildEnvironment, installEnvironmentModel, type BuiltEnvironment } from "./environments";
import { ArticulatedHumanoid } from "./humanoid";
import type { CastMember, MotionEvent, MotionScenario } from "./schema";
import { createTextureBundle, type TextureBundle } from "./textures";
import { ArticulatedVehicle, DestructibleProp } from "./vehicles";
import { VfxSystem } from "./vfx";
import { physicsNow, renderNow } from "./config/overrides";

export interface EngineSnapshot {
  time: number;
  duration: number;
  playing: boolean;
  caption: string | null;
  cameraMode: CameraModeId;
  selectedId: string | null;
  recordingVideo: boolean;
  exportProgress: number;
}

interface ActiveMove {
  id: string;
  from: THREE.Vector3;
  to: THREE.Vector3;
  start: number;
  dur: number;
  kind: "character" | "vehicle";
  speed?: "walk" | "run" | "sneak" | "crawl";
}

interface ActiveAction {
  id: string;
  anim: AnimClipId;
  until: number;
  lookAt?: string;
}

/**
 * Deterministic 3D Real-Motion Directing Engine for Rakan Motion Studio.
 * - Full 22-bone skeletal animation & crossfade
 * - Physics vehicles, ballistic missiles, multi-stage explosions & shattering glass
 * - Direct touch picking & ground-tap move recording
 * - Smooth 12-mode cinematic camera choreography + free orbit touch drag
 * - Real-time WebGL + WebAudio MediaRecorder video export
 */
export class MotionEngine {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(renderNow().fov, 16 / 9, 0.1, 180);
  private composer: EffectComposer;
  private tex: TextureBundle;
  private vfx: VfxSystem;
  readonly audio = new MotionAudio();
  private readonly assetLoader = new AssetLoader();
  private sceneAudio: ReturnType<typeof createAudioManagers> | null = null;
  private audioTimeline: AudioTimeline | null = null;
  private env: BuiltEnvironment | null = null;
  private envKey = "";
  private characters = new Map<string, ArticulatedHumanoid>();
  private vehicles = new Map<string, ArticulatedVehicle>();
  private props = new Map<string, DestructibleProp>();

  private scenario: MotionScenario | null = null;
  private time = 0;
  private duration = 16;
  private playing = false;
  private speed = 1;
  private nextEventIdx = 0;
  private moves = new Map<string, ActiveMove>();
  private actions = new Map<string, ActiveAction>();
  private captions: { text: string; until: number }[] = [];

  // Camera state
  private cameraMode: CameraModeId = "establishing";
  private cameraTargetId: string | null = null;
  private cameraStart = 0;
  private cameraDur = 4;
  private orbitYaw = 0.55;
  private orbitPitch = 0.36;
  private orbitDist = 13.5;
  private orbitCenter = new THREE.Vector3(0, 1.2, 0);
  private shake = 0;

  // Selection & Touch state
  private selectedId: string | null = null;
  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private lastRender = 0;
  private raf = 0;
  private disposed = false;
  private lastEmit = 0;
  private resizeObserver: ResizeObserver;

  // Video export state
  private recorder: MediaRecorder | null = null;
  private recordingVideo = false;
  private recordChunks: Blob[] = [];
  private recordFinish: ((blob: Blob) => void) | null = null;
  private recordAbort: ((err: Error) => void) | null = null;

  constructor(
    container: HTMLElement,
    private onSnapshot: (snap: EngineSnapshot) => void,
  ) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(renderNow().pixelRatio, window.devicePixelRatio || 1));
    this.renderer.shadowMap.enabled = renderNow().shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = renderNow().exposure;
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.renderer.domElement.style.display = "block";
    container.appendChild(this.renderer.domElement);

    this.tex = createTextureBundle();
    this.vfx = new VfxSystem(this.scene, this.tex);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    if (renderNow().bloom) {
      const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), renderNow().bloomStrength, 0.6, 0.96);
      this.composer.addPass(bloom);
    }
    this.composer.addPass(new OutputPass());

    const handleResize = () => {
      const w = Math.max(240, container.clientWidth);
      const h = Math.max(200, container.clientHeight);
      this.renderer.setSize(w, h, false);
      this.composer.setSize(w, h);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    };
    this.resizeObserver = new ResizeObserver(handleResize);
    this.resizeObserver.observe(container);
    handleResize();

    this.lastRender = performance.now();
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - this.lastRender) / 1000);
      this.lastRender = now;
      this.step(dt, now / 1000);
      this.composer.render();
      if (now - this.lastEmit > 85) {
        this.lastEmit = now;
        this.emit();
      }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  getCanvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  /**
   * يُركّب أرضية أو مبانٍ حقيقية (GLB) في المشهد المفتوح الآن.
   * تُستدعى من صفحة «تركيب الأرضية» ومن تبويب الأصول.
   */
  attachEnvironmentModel(scene: THREE.Object3D, opts: { fitGround?: boolean } = {}) {
    if (!this.env) return null;
    const model = installEnvironmentModel(this.env.group, scene, opts);
    if (opts.fitGround) this.env.ground.visible = false;
    return model;
  }

  private ensureSceneAudio() {
    if (!this.sceneAudio) {
      this.sceneAudio = createAudioManagers(this.assetLoader, {
        recordAudio: true,
        resolveCharacter: (id) => this.characters.get(id)?.group ?? this.vehicles.get(id)?.group,
      });
      this.audioTimeline = new AudioTimeline(this.sceneAudio.audioManager, {
        resolveCharacter: (id) => this.characters.get(id)?.group ?? this.vehicles.get(id)?.group,
      });
    }
    return this.sceneAudio;
  }

  private syncAudioTimeline() {
    const clips = this.scenario?.audioTimeline;
    if (!this.audioTimeline || !clips?.length || !this.playing) return;
    void this.audioTimeline.sync(clips, this.time, this.speed).then(({ failures }) => {
      for (const failure of failures) console.warn(`[audio timeline] ${failure.id}: ${failure.error}`);
    }).catch((error: unknown) => {
      console.warn("[audio timeline] synchronization failed", error);
    });
  }

  loadScenario(scenario: MotionScenario, autoPlay = false) {
    this.audioTimeline?.stopAll(0);
    this.audio.setEnabled(!scenario.audioTimeline?.length);
    this.scenario = scenario;
    this.duration = scenario.duration;
    this.playing = false;
    this.audio.stopMusic(0.15);

    this.clearStage();
    const envDef = ENVIRONMENTS[scenario.environment];
    const time = scenario.timeOfDay ?? envDef.time;
    const weather = scenario.weather ?? envDef.weather;
    const envKey = `${scenario.environment}|${time}|${weather}`;
    if (!this.env || this.envKey !== envKey) {
      this.env?.dispose();
      this.env = buildEnvironment(scenario.environment, this.tex, this.scene, time, weather);
      this.envKey = envKey;
    }

    for (const member of scenario.cast) {
      this.spawnMember(member);
    }

    this.selectCast(this.selectedId && scenario.cast.some((m) => m.id === this.selectedId) ? this.selectedId : null);
    this.resetTimelineState();
    this.cameraMode = "establishing";
    this.cameraTargetId = scenario.cast[0]?.id ?? null;
    this.updateCamera(0.1, 0, true);
    if (autoPlay) {
      this.play();
    } else {
      this.emit();
    }
  }

  private spawnMember(member: CastMember) {
    const yawRad = THREE.MathUtils.degToRad(member.facing ?? 0);
    if (member.kind === "character") {
      const human = new ArticulatedHumanoid(
        member.id,
        member.asset as CharacterAssetId,
        member.label,
        this.tex.shadow,
        this.tex.glow,
      );
      human.group.position.set(member.x, 0, member.z);
      human.group.rotation.y = yawRad;
      if (member.emotion) human.setEmotion(member.emotion);
      this.characters.set(member.id, human);
      this.scene.add(human.group);
    } else if (member.kind === "vehicle") {
      const asset = member.asset as VehicleAssetId;
      const veh = new ArticulatedVehicle(
        member.id,
        asset,
        member.label,
        this.tex.metal,
        this.tex.shadow,
      );
      const y = member.y ?? (VEHICLES[asset].flying ? physicsNow().defaultAltitude : 0);
      veh.group.position.set(member.x, y, member.z);
      veh.group.rotation.y = yawRad;
      this.vehicles.set(member.id, veh);
      this.scene.add(veh.group);
    } else {
      const prop = new DestructibleProp(member.id, member.asset as PropAssetId);
      prop.group.position.set(member.x, 0, member.z);
      prop.group.rotation.y = yawRad;
      this.props.set(member.id, prop);
      this.scene.add(prop.group);
    }
  }

  private clearStage() {
    this.vfx.clear();
    for (const c of this.characters.values()) this.scene.remove(c.group);
    for (const v of this.vehicles.values()) this.scene.remove(v.group);
    for (const p of this.props.values()) this.scene.remove(p.group);
    this.characters.clear();
    this.vehicles.clear();
    this.props.clear();
  }

  private resetTimelineState() {
    this.time = 0;
    this.nextEventIdx = 0;
    this.moves.clear();
    this.actions.clear();
    this.captions = [];
    this.shake = 0;
    this.vfx.clear();

    if (!this.scenario) return;
    for (const m of this.scenario.cast) {
      const yaw = THREE.MathUtils.degToRad(m.facing ?? 0);
      const ch = this.characters.get(m.id);
      if (ch) {
        ch.group.position.set(m.x, 0, m.z);
        ch.group.rotation.y = yaw;
        ch.setClip("idle", true);
        if (m.emotion) ch.setEmotion(m.emotion);
      }
      const vh = this.vehicles.get(m.id);
      if (vh) {
        const y = m.y ?? (vh.flying ? physicsNow().defaultAltitude : 0);
        vh.group.position.set(m.x, y, m.z);
        vh.group.rotation.y = yaw;
      }
      const pr = this.props.get(m.id);
      if (pr) {
        pr.setIntact(true);
      }
    }
  }

  play() {
    if (!this.scenario) return;
    if (this.time >= this.duration - 0.05) {
      this.resetTimelineState();
    }
    const hasRealTimeline = Boolean(this.scenario.audioTimeline?.length);
    if (hasRealTimeline) {
      const { audioManager } = this.ensureSceneAudio();
      this.playing = true;
      void audioManager.unlock().then(() => this.syncAudioTimeline()).catch((error: unknown) => {
        console.warn("[audio timeline] audio unlock failed", error);
      });
    } else {
      this.audio.ensure();
      if (this.time < 0.25) {
        this.audio.setMusic(
          this.scenario.music.track,
          this.scenario.music.volume,
          this.scenario.music.fadeIn,
        );
      }
      this.playing = true;
    }
    this.emit();
  }

  pause() {
    this.playing = false;
    this.audio.stopMusic(0.3);
    this.audioTimeline?.stopAll(0.05);
    this.emit();
  }

  restart() {
    if (!this.scenario) return;
    this.resetTimelineState();
    this.play();
  }

  setSpeed(rate: number) {
    this.speed = rate;
  }

  /** Scrub deterministically to any timestamp by simulating fast-forward from 0. */
  seek(targetTime: number) {
    if (!this.scenario) return;
    const wasPlaying = this.playing;
    this.playing = false;
    this.audio.stopMusic(0.15);
    this.audioTimeline?.stopAll(0);
    this.resetTimelineState();
    const clamped = THREE.MathUtils.clamp(targetTime, 0, this.duration);
    const dt = 1 / 30;
    let sim = 0;
    while (sim < clamped) {
      const stepDt = Math.min(dt, clamped - sim);
      sim += stepDt;
      this.time = sim;
      this.dispatchEventsSilent();
      this.updateActiveKinematics(stepDt, sim, false);
    }
    this.updateCamera(0.05, clamped, true);
    if (wasPlaying && clamped < this.duration - 0.05) {
      this.play();
    } else {
      this.emit();
    }
  }

  setCameraMode(mode: CameraModeId, targetId?: string | null) {
    if (targetId !== undefined) this.cameraTargetId = targetId;
    if (mode === "free_orbit" && this.cameraMode !== "free_orbit") this.enterFreeOrbit();
    this.cameraMode = mode;
    this.cameraStart = this.time;
    this.cameraDur = 3.5;
    this.emit();
  }

  orbitDrag(dx: number, dy: number) {
    if (this.cameraMode !== "free_orbit") {
      this.enterFreeOrbit();
      this.cameraMode = "free_orbit";
    }
    this.orbitYaw -= dx * 0.008;
    this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + dy * 0.006, 0.1, 1.38);
  }

  /** Free orbit continues from the current cinematic view instead of jumping to a fixed angle. */
  private enterFreeOrbit() {
    this.orbitCenter.copy(this.getTargetFocus());
    const off = this.camera.position.clone().sub(this.orbitCenter);
    const len = Math.max(0.01, off.length());
    this.orbitDist = THREE.MathUtils.clamp(len, 4.5, 28);
    this.orbitYaw = Math.atan2(off.x, off.z);
    this.orbitPitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(off.y / len, -1, 1)), 0.1, 1.38);
  }

  orbitZoom(delta: number) {
    this.orbitDist = THREE.MathUtils.clamp(this.orbitDist + delta * 0.012, 4.5, 28);
  }

  selectCast(id: string | null) {
    this.selectedId = id;
    for (const [cid, c] of this.characters) c.setSelected(cid === id);
    for (const [vid, v] of this.vehicles) v.setSelected(vid === id);
    this.emit();
  }

  /** Raycasts screen tap to either select a character/vehicle or return a 3D ground coordinate. */
  pickAt(clientX: number, clientY: number): { castId: string | null; groundPoint: { x: number; z: number } | null } {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);

    const targets: THREE.Object3D[] = [
      ...[...this.characters.values()].map((c) => c.group),
      ...[...this.vehicles.values()].map((v) => v.group),
    ];
    const castHits = this.raycaster.intersectObjects(targets, true);
    for (const hit of castHits) {
      let node: THREE.Object3D | null = hit.object;
      while (node) {
        if (typeof node.userData.castId === "string") {
          return { castId: node.userData.castId, groundPoint: null };
        }
        node = node.parent;
      }
    }

    if (this.env) {
      const groundHits = this.raycaster.intersectObject(this.env.ground, false);
      if (groundHits.length > 0) {
        const pt = groundHits[0].point;
        return {
          castId: null,
          groundPoint: {
            x: Number(THREE.MathUtils.clamp(pt.x, -physicsNow().groundLimit, physicsNow().groundLimit).toFixed(2)),
            z: Number(THREE.MathUtils.clamp(pt.z, -physicsNow().groundLimit, physicsNow().groundLimit).toFixed(2)),
          },
        };
      }
    }
    return { castId: null, groundPoint: null };
  }

  /** Performs a live preview action immediately when the user taps a button on screen. */
  previewLiveEvent(ev: MotionEvent) {
    this.audio.ensure();
    this.executeEvent(ev, true);
  }

  getActorPosition(id: string): { x: number; y: number; z: number } | null {
    const ch = this.characters.get(id);
    if (ch) return { x: ch.group.position.x, y: ch.group.position.y, z: ch.group.position.z };
    const vh = this.vehicles.get(id);
    if (vh) return { x: vh.group.position.x, y: vh.group.position.y, z: vh.group.position.z };
    const pr = this.props.get(id);
    if (pr) return { x: pr.group.position.x, y: 0, z: pr.group.position.z };
    return null;
  }

  /** Captures the live 3D canvas + WebAudio into a downloadable video file. */
  async recordScenarioVideo(): Promise<Blob> {
    if (!this.scenario) throw new Error("لا يوجد سيناريو للتصدير.");
    if (typeof MediaRecorder === "undefined" || !this.renderer.domElement.captureStream) {
      throw new Error("المتصفح لا يدعم تسجيل الفيديو المباشر. استخدم Chrome.");
    }
    const mime =
      ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"].find(
        (m) => MediaRecorder.isTypeSupported(m),
      ) ?? "";
    if (!mime) throw new Error("لا يوجد مرمّز فيديو مدعوم على هذا الجهاز.");

    let timelineAudioStream: MediaStream | null = null;
    if (this.scenario.audioTimeline?.length) {
      const { audioManager } = this.ensureSceneAudio();
      await audioManager.unlock();
      timelineAudioStream = audioManager.getRecordStream();
    }
    const canvasStream = this.renderer.domElement.captureStream(30);
    const legacyAudioStream = this.audio.getRecordStream();
    const combined = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...(legacyAudioStream ? legacyAudioStream.getAudioTracks() : []),
      ...(timelineAudioStream ? timelineAudioStream.getAudioTracks() : []),
    ]);

    this.recordChunks = [];
    this.recordingVideo = true;
    const rec = new MediaRecorder(combined, {
      mimeType: mime,
      videoBitsPerSecond: 6500000,
    });
    this.recorder = rec;

    return new Promise<Blob>((resolve, reject) => {
      this.recordFinish = resolve;
      this.recordAbort = reject;

      rec.ondataavailable = (e) => {
        if (e.data.size > 0) this.recordChunks.push(e.data);
      };
      rec.onerror = () => {
        this.recordingVideo = false;
        this.recorder = null;
        this.emit();
        reject(new Error("تعذّر إكمال تسجيل الفيديو."));
      };
      rec.onstop = () => {
        this.recordingVideo = false;
        this.recorder = null;
        canvasStream.getTracks().forEach((t) => t.stop());
        this.emit();
        const blob = new Blob(this.recordChunks, { type: rec.mimeType || mime });
        resolve(blob);
      };

      this.resetTimelineState();
      this.speed = 1;
      rec.start(250);
      this.play();
    });
  }

  cancelVideoExport() {
    if (this.recorder && this.recorder.state !== "inactive") {
      this.recorder.stop();
    }
    this.recordingVideo = false;
    this.recordAbort?.(new Error("أُلغي التصدير."));
    this.recordFinish = null;
    this.recordAbort = null;
    this.emit();
  }

  private dispatchEventsSilent() {
    if (!this.scenario) return;
    while (
      this.nextEventIdx < this.scenario.events.length &&
      this.scenario.events[this.nextEventIdx].t <= this.time
    ) {
      this.executeEvent(this.scenario.events[this.nextEventIdx], false);
      this.nextEventIdx++;
    }
  }

  private executeEvent(ev: MotionEvent, withAudioAndVfx: boolean) {
    if (ev.type === "move") {
      const ch = this.characters.get(ev.actor);
      if (!ch) return;
      if (ev.emotion) ch.setEmotion(ev.emotion);
      const speed = ev.speed ?? "walk";
      ch.setClip(speed, false);
      this.moves.set(ev.actor, {
        id: ev.actor,
        from: ch.group.position.clone(),
        to: new THREE.Vector3(ev.toX, 0, ev.toZ),
        start: this.time,
        dur: ev.dur,
        kind: "character",
        speed,
      });
    } else if (ev.type === "action") {
      const ch = this.characters.get(ev.actor);
      if (!ch) return;
      if (ev.emotion) ch.setEmotion(ev.emotion);
      this.moves.delete(ev.actor);
      ch.setClip(ev.anim, true);
      this.actions.set(ev.actor, {
        id: ev.actor,
        anim: ev.anim,
        until: this.time + ev.dur,
        lookAt: ev.lookAt,
      });
      if (withAudioAndVfx) {
        if (ev.anim === "punch" || ev.anim === "kick") {
          this.audio.playPunchOrKick(ev.anim === "kick");
        } else if (ev.anim === "fire") {
          ch.triggerRecoil();
          this.audio.playGunshot(false);
          const m = ch.getMuzzleWorld();
          this.vfx.spawnMuzzleBlast(m);
        } else if (ev.anim === "fall") {
          this.vfx.spawnFootstepDust(ch.group.position, true);
        } else if (ev.anim === "throw") {
          const aim = ev.lookAt ? this.getActorPosition(ev.lookAt) : null;
          const yaw = ch.group.rotation.y;
          const from = ch.getFocusPoint().add(new THREE.Vector3(0, 0.3, 0));
          const to = aim
            ? new THREE.Vector3(aim.x, 0.2, aim.z)
            : new THREE.Vector3(ch.group.position.x + Math.sin(yaw) * 6.5, 0.2, ch.group.position.z + Math.cos(yaw) * 6.5);
          window.setTimeout(() => {
            if (this.disposed) return;
            this.vfx.spawnThrown(from, to, 0.95, (p) => this.triggerExplosionAt(p));
          }, 420);
        }
      }
    } else if (ev.type === "vehicle_move") {
      const vh = this.vehicles.get(ev.actor);
      if (!vh) return;
      const targetY = ev.toY ?? vh.group.position.y;
      this.moves.set(ev.actor, {
        id: ev.actor,
        from: vh.group.position.clone(),
        to: new THREE.Vector3(ev.toX, targetY, ev.toZ),
        start: this.time,
        dur: ev.dur,
        kind: "vehicle",
      });
    } else if (ev.type === "fire") {
      const target = new THREE.Vector3(ev.targetX, 0.35, ev.targetZ);
      const ch = this.characters.get(ev.actor);
      const vh = this.vehicles.get(ev.actor);
      const weapon: WeaponId =
        ev.weapon ?? (vh ? VEHICLES[vh.assetId].defaultWeapon : "rifle");

      if (ch) {
        // Turn character toward target & fire rifle
        const dir = target.clone().sub(ch.group.position);
        ch.group.rotation.y = Math.atan2(dir.x, dir.z);
        ch.setClip("fire", true);
        ch.triggerRecoil();
        this.actions.set(ev.actor, { id: ev.actor, anim: "fire", until: this.time + (ev.dur ?? 1.0) });
        if (withAudioAndVfx) {
          const muzzle = ch.getMuzzleWorld();
          for (let b = 0; b < 3; b++) {
            window.setTimeout(() => {
              if (this.disposed) return;
              this.audio.playGunshot(false);
              this.vfx.spawnTracer(
                muzzle,
                target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.5, (Math.random() - 0.5) * 0.4)),
                () => this.vfx.spawnSmoke(target, 0xd8c4a4, 0.55, 0.6, new THREE.Vector3(0, 0.7, 0)),
              );
            }, b * 160);
          }
        }
      } else if (vh && VEHICLES[vh.assetId].armed) {
        vh.aimAtWorld(target);
        vh.triggerRecoil();
        if (withAudioAndVfx) {
          const muzzle = vh.getMuzzleWorld();
          if (weapon === "autocannon") {
            for (let b = 0; b < 5; b++) {
              window.setTimeout(() => {
                if (this.disposed) return;
                vh.triggerRecoil();
                this.audio.playGunshot(true);
                this.vfx.spawnTracer(
                  vh.getMuzzleWorld(),
                  target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.2, (Math.random() - 0.5) * 0.8)),
                  () => {
                    this.vfx.spawnSmoke(target, 0xffaa48, 0.7, 0.5, new THREE.Vector3(0, 0.8, 0));
                  },
                );
              }, b * 140);
            }
          } else if (weapon === "rocket_salvo") {
            const count = 4;
            for (let r = 0; r < count; r++) {
              window.setTimeout(() => {
                if (this.disposed) return;
                this.audio.playMissileLaunch(1.1);
                const spread = target.clone().add(
                  new THREE.Vector3((Math.random() - 0.5) * 2.2, 0, (Math.random() - 0.5) * 2.2),
                );
                this.vfx.spawnMissile(vh.getMuzzleWorld(), spread, 1.15, 4.6, (pos) => {
                  this.triggerExplosionAt(pos);
                });
              }, r * 260);
            }
          } else if (weapon === "missile") {
            this.audio.playMissileLaunch(ev.dur ?? 1.25);
            this.shake = Math.max(this.shake, physicsNow().missileShake);
            this.vfx.spawnMissile(muzzle, target, ev.dur ?? 1.25, vh.flying ? 0.6 : 3.2, (pos) => {
              this.triggerExplosionAt(pos);
            });
          } else {
            // Tank cannon shell
            this.audio.playCannon();
            this.shake = Math.max(this.shake, physicsNow().cannonShake);
            this.vfx.spawnMissile(muzzle, target, ev.dur ?? 0.9, 1.4, (pos) => {
              this.triggerExplosionAt(pos);
            });
          }
        }
      }
    } else if (ev.type === "vfx") {
      const pos = new THREE.Vector3(ev.x, 0, ev.z);
      if (withAudioAndVfx) {
        if (ev.effect === "explosion") {
          this.triggerExplosionAt(pos);
        } else if (ev.effect === "glass_shatter") {
          this.audio.playGlassShatter();
          this.vfx.spawnGlassShatter(pos);
          this.destroyNearbyProps(pos, "glass_wall", 2.8);
        } else if (ev.effect === "crate_smash") {
          this.audio.playPunchOrKick(true);
          this.vfx.spawnCrateSmash(pos);
          this.destroyNearbyProps(pos, "wooden_crate", 2.8);
        } else if (ev.effect === "smoke_screen") {
          this.vfx.spawnSmokeScreen(pos);
        } else if (ev.effect === "fire") {
          this.vfx.spawnFire(pos, 7);
        } else if (ev.effect === "flare") {
          this.audio.playMissileLaunch(0.8);
          this.vfx.spawnFlare(pos);
        } else if (ev.effect === "sparks") {
          this.audio.playGlassShatter();
          this.vfx.spawnSparks(pos);
        }
      } else {
        if (ev.effect === "glass_shatter") this.destroyNearbyProps(pos, "glass_wall", 2.8);
        if (ev.effect === "crate_smash") this.destroyNearbyProps(pos, "wooden_crate", 2.8);
      }
    } else if (ev.type === "camera") {
      this.cameraMode = ev.mode;
      this.cameraTargetId = ev.target ?? this.cameraTargetId;
      this.cameraStart = this.time;
      this.cameraDur = ev.dur;
    } else if (ev.type === "music") {
      if (withAudioAndVfx) {
        this.audio.setMusic(ev.track, ev.volume ?? 0.45, ev.fade ?? 1.2);
      }
    } else if (ev.type === "caption") {
      this.captions.push({ text: ev.text, until: this.time + ev.dur });
    }
  }

  private triggerExplosionAt(pos: THREE.Vector3) {
    this.audio.playExplosion();
    this.vfx.spawnExplosion(pos);
    this.shake = Math.max(this.shake, physicsNow().blastShake);
    // Destroy any fuel barrel / glass / crate near blast radius!
    for (const p of this.props.values()) {
      if (p.intact && PROPS[p.assetId].destructible && p.group.position.distanceTo(pos) < physicsNow().blastRadius) {
        p.setIntact(false);
        if (p.assetId === "glass_wall") {
          this.audio.playGlassShatter();
          this.vfx.spawnGlassShatter(p.group.position);
        } else if (p.assetId !== "fuel_barrel") {
          this.vfx.spawnCrateSmash(p.group.position);
        }
      }
    }
  }

  private destroyNearbyProps(pos: THREE.Vector3, asset: PropAssetId, radius: number) {
    for (const p of this.props.values()) {
      if (p.intact && p.assetId === asset && p.group.position.distanceTo(pos) <= radius) {
        p.setIntact(false);
      }
    }
  }

  private updateActiveKinematics(dt: number, timeSec: number, emitVfx: boolean) {
    // Active locomotion moves (characters & vehicles)
    for (const [id, mv] of [...this.moves.entries()]) {
      const u = THREE.MathUtils.clamp((this.time - mv.start) / Math.max(0.05, mv.dur), 0, 1);
      // Smooth ease-in-out
      const w = Math.max(0.02, Math.min(0.45, physicsNow().moveEaseWindow));
      const raw = u < w ? (u / w) * (u / w) * w : u > 1 - w ? 1 - ((1 - u) / w) ** 2 * w : u;
      const e = THREE.MathUtils.lerp(u, raw, THREE.MathUtils.clamp(physicsNow().moveEase, 0, 1));
      if (mv.kind === "character") {
        const ch = this.characters.get(id);
        if (ch) {
          ch.group.position.lerpVectors(mv.from, mv.to, e);
          const dir = mv.to.clone().sub(mv.from);
          dir.y = 0;
          if (dir.lengthSq() > 0.001) {
            const targetYaw = Math.atan2(dir.x, dir.z);
            let diff = targetYaw - ch.group.rotation.y;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            ch.group.rotation.y += diff * Math.min(1, dt * physicsNow().turnSmoothing);
          }
          if (u >= 1) {
            this.moves.delete(id);
            if (!this.actions.has(id)) ch.setClip("idle", false);
          }
        }
      } else {
        const vh = this.vehicles.get(id);
        if (vh) {
          vh.group.position.lerpVectors(mv.from, mv.to, e);
          const dir = mv.to.clone().sub(mv.from);
          dir.y = 0;
          if (dir.lengthSq() > 0.001) {
            const targetYaw = Math.atan2(dir.x, dir.z);
            let diff = targetYaw - vh.group.rotation.y;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            vh.group.rotation.y += diff * Math.min(1, dt * physicsNow().vehicleTurnSmoothing);
          }
          if (emitVfx && !vh.flying && Math.random() < dt * 9) {
            this.vfx.spawnSmoke(
              vh.group.position.clone().setY(0.28),
              0xbca98e,
              0.85,
              1.1,
              new THREE.Vector3(0, 0.5, 0),
              0.9,
            );
          }
          if (u >= 1) this.moves.delete(id);
        }
      }
    }

    // Active character actions (lookAt tracking & auto-return to idle)
    for (const [id, act] of [...this.actions.entries()]) {
      const ch = this.characters.get(id);
      if (!ch) continue;
      if (act.lookAt) {
        const otherPos = this.getActorPosition(act.lookAt);
        if (otherPos) {
          const dirX = otherPos.x - ch.group.position.x;
          const dirZ = otherPos.z - ch.group.position.z;
          const targetYaw = Math.atan2(dirX, dirZ);
          let diff = targetYaw - ch.group.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          ch.group.rotation.y += diff * Math.min(1, dt * 8);
        }
      }
      if (this.time >= act.until && act.anim !== "fall" && act.anim !== "crouch") {
        this.actions.delete(id);
        if (!this.moves.has(id)) ch.setClip("idle", false);
      }
    }

    for (const ch of this.characters.values()) {
      ch.update(
        dt,
        timeSec,
        emitVfx
          ? (pos, running) => {
              this.vfx.spawnFootstepDust(pos, running);
              if (this.playing) this.audio.playFootstep(running);
            }
          : undefined,
      );
    }
    for (const vh of this.vehicles.values()) vh.update(dt, timeSec);
    for (const pr of this.props.values()) pr.update(timeSec);
  }

  private getTargetFocus(): THREE.Vector3 {
    if (this.cameraTargetId) {
      const ch = this.characters.get(this.cameraTargetId);
      if (ch) return ch.getFocusPoint();
      const vh = this.vehicles.get(this.cameraTargetId);
      if (vh) return vh.getFocusPoint();
      const pr = this.props.get(this.cameraTargetId);
      if (pr) return pr.group.position.clone().setY(1.2);
    }
    return new THREE.Vector3(0, 1.3, 0);
  }

  private getTargetYaw(): number {
    if (this.cameraTargetId) {
      const ch = this.characters.get(this.cameraTargetId);
      if (ch) return ch.group.rotation.y;
      const vh = this.vehicles.get(this.cameraTargetId);
      if (vh) return vh.group.rotation.y;
    }
    return 0;
  }

  private getPartnerFocus(focus: THREE.Vector3): THREE.Vector3 {
    let best: THREE.Vector3 | null = null;
    let bestDist = Infinity;
    for (const [id, ch] of this.characters) {
      if (id === this.cameraTargetId) continue;
      const p = ch.getFocusPoint();
      const d = p.distanceTo(focus);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best ?? focus.clone().add(new THREE.Vector3(2.4, 0, 0));
  }

  private updateCamera(dt: number, timeSec: number, instant = false) {
    const focus = this.getTargetFocus();
    const u = THREE.MathUtils.clamp(
      (this.time - this.cameraStart) / Math.max(0.25, this.cameraDur),
      0,
      1,
    );
    const e = u * u * (3 - 2 * u);
    const desiredPos = new THREE.Vector3();
    const desiredLook = focus.clone();
    let roll = 0;
    let fov = 46;

    switch (this.cameraMode) {
      case "free_orbit": {
        desiredLook.copy(this.orbitCenter);
        const horiz = Math.cos(this.orbitPitch) * this.orbitDist;
        desiredPos.set(
          desiredLook.x + Math.sin(this.orbitYaw) * horiz,
          desiredLook.y + Math.sin(this.orbitPitch) * this.orbitDist,
          desiredLook.z + Math.cos(this.orbitYaw) * horiz,
        );
        break;
      }
      case "establishing":
        desiredPos.set(
          focus.x + THREE.MathUtils.lerp(-5.5, 2.8, e),
          THREE.MathUtils.lerp(5.8, 3.6, e),
          focus.z + THREE.MathUtils.lerp(13.5, 9.2, e),
        );
        break;
      case "follow_smooth":
        desiredPos.set(focus.x - 2.6, focus.y + 1.6, focus.z + 5.8);
        break;
      case "close_up":
        desiredPos.set(
          focus.x + THREE.MathUtils.lerp(1.4, 0.7, e),
          focus.y + 0.15,
          focus.z + THREE.MathUtils.lerp(2.7, 1.75, e),
        );
        break;
      case "over_shoulder":
        desiredPos.set(focus.x - 1.5, focus.y + 0.35, focus.z + 2.1);
        desiredLook.set(focus.x + 1.6, focus.y - 0.05, focus.z - 1.5);
        break;
      case "low_hero":
        desiredPos.set(focus.x + 2.2, 0.75, focus.z + 4.4);
        desiredLook.y = focus.y + 0.4;
        break;
      case "crane_rise":
        desiredPos.set(
          focus.x + THREE.MathUtils.lerp(1.5, -2.5, e),
          THREE.MathUtils.lerp(2.4, 11.5, e),
          focus.z + THREE.MathUtils.lerp(6.5, 13.5, e),
        );
        break;
      case "orbit_dramatic": {
        const ang = 0.6 + e * Math.PI * 1.15;
        desiredPos.set(focus.x + Math.sin(ang) * 6.2, focus.y + 1.5, focus.z + Math.cos(ang) * 6.2);
        break;
      }
      case "handheld_action":
        desiredPos.set(
          focus.x + 2.6 + Math.sin(timeSec * 3.1) * 0.24,
          focus.y + 0.65 + Math.cos(timeSec * 2.7) * 0.18,
          focus.z + 5.4 + Math.sin(timeSec * 2.2) * 0.2,
        );
        roll = Math.sin(timeSec * 2.4) * 0.035;
        break;
      case "top_tactical":
        desiredPos.set(focus.x + THREE.MathUtils.lerp(-2, 2, e), 15.5, focus.z + 8.5);
        break;
      case "dolly_track":
        desiredPos.set(focus.x + THREE.MathUtils.lerp(-4.5, 4.5, e), focus.y + 1.4, focus.z + 6.4);
        break;
      case "pull_back":
        desiredPos.set(focus.x + 0.6, focus.y + THREE.MathUtils.lerp(0.3, 3.2, e), focus.z + THREE.MathUtils.lerp(2.2, 12.5, e));
        break;
      case "push_in":
        desiredPos.set(focus.x + 0.4, focus.y + THREE.MathUtils.lerp(1.8, 0.2, e), focus.z + THREE.MathUtils.lerp(10.5, 2.4, e));
        break;
      case "whip_pan":
        desiredPos.set(focus.x + 1.2, focus.y + 0.6, focus.z + 5.2);
        desiredLook.x += Math.sin((1 - e) * 2.2) * 9 * (1 - e);
        break;
      case "birds_eye": {
        const ang = e * Math.PI * 0.9;
        desiredPos.set(focus.x + Math.sin(ang) * 1.5, 19, focus.z + Math.cos(ang) * 1.5);
        break;
      }
      case "ground_level":
        desiredPos.set(focus.x + THREE.MathUtils.lerp(-2.6, 1.2, e), 0.22, focus.z + 3.4);
        desiredLook.y = Math.max(0.5, focus.y - 0.5);
        break;
      case "pov": {
        const yaw = this.getTargetYaw();
        desiredPos.set(focus.x + Math.sin(yaw) * 0.24, focus.y + 0.2, focus.z + Math.cos(yaw) * 0.24);
        desiredLook.set(focus.x + Math.sin(yaw) * 8, focus.y - 0.1, focus.z + Math.cos(yaw) * 8);
        fov = 62;
        break;
      }
      case "two_shot": {
        const partner = this.getPartnerFocus(focus);
        const mid = focus.clone().add(partner).multiplyScalar(0.5);
        const dx = partner.x - focus.x;
        const dz = partner.z - focus.z;
        const len = Math.hypot(dx, dz) || 1;
        const side = dx >= 0 ? 1 : -1;
        const reach = Math.max(2.4, len) * 1.25 + 1.6;
        desiredPos.set(mid.x - (dz / len) * reach * side, mid.y + 0.35, mid.z + (dx / len) * reach * side);
        desiredLook.copy(mid);
        break;
      }
      case "vertigo":
        desiredPos.set(focus.x + 0.5, focus.y + 0.2, focus.z + THREE.MathUtils.lerp(9, 2.6, e));
        fov = THREE.MathUtils.lerp(24, 74, e);
        break;
      case "rear_follow": {
        const yaw = this.getTargetYaw();
        desiredPos.set(focus.x - Math.sin(yaw) * 4.6, focus.y + 1.3, focus.z - Math.cos(yaw) * 4.6);
        break;
      }
      case "side_profile":
        desiredPos.set(focus.x + 5.4, focus.y + 0.1, focus.z + 0.2);
        break;
      case "dutch_tension":
        desiredPos.set(focus.x + 2.8, focus.y + 0.9, focus.z + 4.6);
        roll = 0.21;
        break;
    }

    if (this.shake > 0.005) {
      desiredPos.x += (Math.random() - 0.5) * this.shake * 1.1;
      desiredPos.y += (Math.random() - 0.5) * this.shake * 0.9;
      desiredPos.z += (Math.random() - 0.5) * this.shake * 1.1;
    }

    if (instant || this.cameraMode === "free_orbit") {
      this.camera.position.copy(desiredPos);
    } else {
      this.camera.position.lerp(desiredPos, 1 - Math.exp(-physicsNow().cameraSmoothing * dt));
    }
    this.camera.lookAt(desiredLook);
    if (roll !== 0) this.camera.rotation.z += roll;
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov += (fov - this.camera.fov) * (instant ? 1 : Math.min(1, dt * 4));
      this.camera.updateProjectionMatrix();
    }
  }

  private step(dt: number, wallTime: number) {
    this.shake = Math.max(0, this.shake - dt * physicsNow().shakeDecay);
    this.env?.update(dt, wallTime);

    if (this.playing && this.scenario) {
      this.time += dt * this.speed;
      while (
        this.nextEventIdx < this.scenario.events.length &&
        this.scenario.events[this.nextEventIdx].t <= this.time
      ) {
        this.executeEvent(this.scenario.events[this.nextEventIdx], true);
        this.nextEventIdx++;
      }
      this.syncAudioTimeline();
      if (this.time >= this.duration) {
        this.time = this.duration;
        this.playing = false;
        this.audio.stopMusic(0.6);
        this.audioTimeline?.stopAll(0.15);
        if (this.recordingVideo && this.recorder && this.recorder.state === "recording") {
          this.recorder.stop();
        }
        this.emit();
      }
    }

    this.updateActiveKinematics(dt, wallTime, true);
    this.vfx.update(dt);
    this.updateCamera(dt, wallTime, false);
  }

  private emit() {
    const activeCaption =
      this.captions.filter((c) => c.until >= this.time).at(-1)?.text ?? null;
    this.onSnapshot({
      time: this.time,
      duration: this.duration,
      playing: this.playing,
      caption: activeCaption,
      cameraMode: this.cameraMode,
      selectedId: this.selectedId,
      recordingVideo: this.recordingVideo,
      exportProgress:
        this.recordingVideo && this.duration > 0
          ? Math.min(99, Math.round((this.time / this.duration) * 100))
          : 0,
    });
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.resizeObserver.disconnect();
    this.audioTimeline?.dispose();
    if (this.sceneAudio) void this.sceneAudio.audioManager.dispose();
    this.assetLoader.clear();
    this.audio.dispose();
    this.clearStage();
    this.env?.dispose();
    this.vfx.dispose();
    this.tex.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
