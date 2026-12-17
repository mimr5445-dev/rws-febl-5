import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { MotionAudio } from "./audio";
import {
  ENVIRONMENTS,
  PROPS,
  VEHICLES,
  type AnimClipId,
  type CameraModeId,
  type CharacterAssetId,
  type EmotionId,
  type MusicTrackId,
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
import { assets } from "./assets/loader";
import { TimeScheduler } from "./core/scheduler";
import { hashString, rand, randRange, seedRandom } from "./core/random";
import { PerformanceGovernor, type QualityLevel } from "./core/perf";
import { disposeActor3D } from "./core/disposal";
import { damp, moveProgress, smoothAngle } from "./core/motion-math";

export interface EngineSnapshot {
  time: number;
  duration: number;
  playing: boolean;
  caption: string | null;
  cameraMode: CameraModeId;
  selectedId: string | null;
  recordingVideo: boolean;
  exportProgress: number;
  /** متوسط الإطارات المقيس (0 حتى تكتمل أول ثانية). */
  fps: number;
  /** جودة الرسوم التي اختارها حاكم الأداء تلقائيًا. */
  quality: QualityLevel;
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
  private env: BuiltEnvironment | null = null;
  private envKey = "";
  private bloomPass: UnrealBloomPass | null = null;
  /** حاكم الأداء: يُنزل الجودة تلقائيًا على الهاتف البطيء ويرفعها عند التحسّن. */
  private perf: PerformanceGovernor;
  /** ساعة المهام المؤجلة: تحل مكان setTimeout فتُلغى مع الإيقاف والقفز والإغلاق. */
  private scheduler = new TimeScheduler();
  private viewport = { width: 1, height: 1 };
  private lastSnapshot: EngineSnapshot | null = null;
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
  /** آخر مسار موسيقي فعّال (من المشهد أو من حدث على الخط الزمني). */
  private activeMusic: MusicTrackId | null = null;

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
  /** نظر الكاميرا يُنعَّم بدل القفز بين الجهات. */
  private lookTarget = new THREE.Vector3(0, 1.3, 0);
  private lookReady = false;
  /** ميل الكاميرا (Dutch) يُنعَّم حتى لا يرتجف عند تبديل الوضعية. */
  private camRoll = 0;
  /** موضع إعادة استخدام لتقليل إنشاء الكائنات في كل إطار. */
  private scratchDir = new THREE.Vector3();
  private scratchVec = new THREE.Vector3();

  // Selection & Touch state
  private selectedId: string | null = null;
  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private lastRender = 0;
  private raf = 0;
  private disposed = false;
  private lastEmit = 0;
  private resizeObserver: ResizeObserver;
  private visibilityHandler: () => void;
  private contextLostHandler: (event: Event) => void;
  private contextRestoredHandler: () => void;
  /** فقدان سياق WebGL يوقف الرسم حتى استعادته؛ بدون preventDefault لا يُستعاد أبدًا. */
  private contextLost = false;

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
    this.perf = new PerformanceGovernor((level) => this.applyQuality(level));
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

    // فهرس الأصول: قبل أي تحميل موديل أو صوت، حتى تُحل المعرّفات إلى ملفات حقيقية.
    void assets.loadManifest();

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    if (renderNow().bloom) {
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), renderNow().bloomStrength, 0.6, 0.96);
      this.composer.addPass(this.bloomPass);
    }
    this.composer.addPass(new OutputPass());

    this.resizeObserver = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      this.resize(box?.width ?? container.clientWidth, box?.height ?? container.clientHeight);
    });
    this.resizeObserver.observe(container);
    this.resize(container.clientWidth, container.clientHeight);

    // التبويب المخفي لا يرسم ولا يقيس أداءً: نوفر البطارية، ونمنع قفزة زمنية عند العودة.
    this.visibilityHandler = () => {
      this.lastRender = performance.now();
      if (!document.hidden) this.perf.reset(this.perf.quality);
    };
    document.addEventListener("visibilitychange", this.visibilityHandler);

    // الهاتف قد يفقد سياق الرسوم (تبويب آخر، ذاكرة منخفضة). نمنع الفقد النهائي
    // ونعيد القياس بعد الاستعادة بدل أن يبقى المشهد أسود.
    this.contextLostHandler = (event) => {
      event.preventDefault();
      this.contextLost = true;
    };
    this.contextRestoredHandler = () => {
      this.contextLost = false;
      this.lastRender = performance.now();
      this.perf.reset(this.perf.quality);
    };
    this.renderer.domElement.addEventListener("webglcontextlost", this.contextLostHandler);
    this.renderer.domElement.addEventListener("webglcontextrestored", this.contextRestoredHandler);

    this.lastRender = performance.now();
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - this.lastRender) / 1000);
      this.lastRender = now;
      if (document.hidden || this.contextLost) {
        this.raf = requestAnimationFrame(tick);
        return;
      }
      this.perf.frame(dt);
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

  /**
   * يضبط مقاس الرسم ويحفظه، لأن تغيير جودة الأداء يحتاج إعادة ضبط المقاس
   * بعد تغيير نسبة البكسل (وإلا بقي الرسم بدقته القديمة).
   */
  private resize(width: number, height: number) {
    const w = Math.max(240, width);
    const h = Math.max(200, height);
    this.viewport = { width: w, height: h };
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /**
   * تطبيق مستوى الجودة الذي اختاره حاكم الأداء.
   * الدقة تتبع نسبة البكسل المختارة من المخرج، والظلال والتوهج يُطفآن
   * في المستوى السريع فقط. لا يلمس شيئًا اختاره المستخدم في تبويب «المشهد».
   */
  private applyQuality(level: QualityLevel) {
    if (this.disposed) return;
    const render = renderNow();
    this.renderer.toneMappingExposure = render.exposure;
    const cap = render.pixelRatio;
    const device = window.devicePixelRatio || 1;
    const target = Math.min(cap, device) * (level === "high" ? 1 : level === "balanced" ? 0.78 : 0.58);
    const ratio = THREE.MathUtils.clamp(target, 0.75, Math.min(cap, device));
    if (Math.abs(this.renderer.getPixelRatio() - ratio) > 0.01) {
      this.renderer.setPixelRatio(ratio);
      this.resize(this.viewport.width, this.viewport.height);
    }
    const shadows = render.shadows && level !== "low";
    if (this.renderer.shadowMap.enabled !== shadows) {
      this.renderer.shadowMap.enabled = shadows;
      // تغيير الظلال يحتاج إعادة ترجمة الخامات، وإلا بقي الأثر القديم.
      this.scene.traverse((node) => {
        const mesh = node as THREE.Mesh;
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (!material) return;
        if (Array.isArray(material)) material.forEach((m) => (m.needsUpdate = true));
        else material.needsUpdate = true;
      });
    }
    if (this.bloomPass) {
      this.bloomPass.strength = render.bloomStrength;
      this.bloomPass.enabled = render.bloom && level === "high";
    }
    this.emit();
  }

  /**
   * يعيد تطبيق إعدادات الصورة (تعريض، توهج، ظلال، دقة) فورًا بعد تعديلها
   * من تبويب «المشهد»، بلا إعادة بناء المشهد وبلا تصفير الخط الزمني.
   */
  refreshRenderSettings() {
    this.applyQuality(this.perf.quality);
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

  loadScenario(scenario: MotionScenario, autoPlay = false) {
    this.scenario = scenario;
    this.duration = scenario.duration;
    this.playing = false;
    this.audio.stopMusic(0.15);
    this.activeMusic = scenario.music.track;
    this.scheduler.clear();
    this.perf.reset(this.perf.quality);
    // بذرة المشهد: شكل الانفجارات وارتجاف الكاميرا يتكرران في المعاينة والتصدير.
    seedRandom(hashString(`${scenario.title}|${scenario.environment}|${scenario.duration}`));
    this.lookReady = false;
    this.camRoll = 0;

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
    // تحرير فعلي لهندسة وخامات الجهات لا مجرد إزالتها من المشهد.
    for (const c of this.characters.values()) disposeActor3D(c.group);
    for (const v of this.vehicles.values()) disposeActor3D(v.group);
    for (const p of this.props.values()) disposeActor3D(p.group);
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
    this.scheduler.clear();
    this.camRoll = 0;
    this.activeMusic = this.scenario?.music.track ?? null;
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
    this.audio.ensure();
    // الموسيقى تعود أيضًا عند التشغيل من منتصف المشهد. كانت لا تبدأ إلا في
    // أول ربع ثانية، فمن يوقف ثم يكمل يبقى بلا موسيقى إلى نهاية اللقطة.
    const track = this.activeMusic ?? this.scenario.music.track;
    if (track !== "silence") {
      this.audio.setMusic(
        track,
        this.scenario.music.volume,
        this.time < 0.25 ? this.scenario.music.fadeIn : 0.6,
      );
    }
    this.playing = true;
    this.emit();
  }

  pause() {
    this.playing = false;
    this.audio.stopMusic(0.3);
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

  /**
   * قفز حتمي إلى أي لحظة في الخط الزمني.
   *
   * الطريقة القديمة كانت تعيد محاكاة المشهد من الصفر بثلاثين إطارًا لكل ثانية،
   * فقفزة في مشهد من دقيقتين تعني 3600 خطوة تحدّث كل شخصية وآلية. الطريقة
   * الحالية تنفّذ الأحداث حتى اللحظة المطلوبة فقط، ثم تحسب مواضع الحركات
   * بمعادلة واحدة لكل حركة. النتيجة مطابقة، والتكلفة أجزاء من الألف.
   */
  seek(targetTime: number) {
    if (!this.scenario) return;
    const wasPlaying = this.playing;
    this.playing = false;
    this.audio.stopMusic(0.15);
    this.resetTimelineState();
    const clamped = THREE.MathUtils.clamp(targetTime, 0, this.duration);

    // 1) كل حدث يبدأ من موضع جهته الصحيح عند لحظته هو.
    let cursor = 0;
    let consumed = 0;
    for (const ev of this.scenario.events) {
      if (ev.t > clamped) break;
      const step = Math.max(0.001, ev.t - cursor);
      for (const mv of this.moves.values()) this.applyMoveSample(mv, ev.t, step, false);
      cursor = ev.t;
      this.time = ev.t;
      this.executeEvent(ev, false);
      consumed++;
    }
    // مؤشر التشغيل يقف عند أول حدث لم يقع بعد، وإلا أُعيد تنفيذ الماضي عند المتابعة.
    this.nextEventIdx = consumed;

    // 2) ثم إلى اللحظة المطلوبة بالضبط.
    this.time = clamped;
    const tail = Math.max(0.001, clamped - cursor);
    for (const mv of this.moves.values()) this.applyMoveSample(mv, clamped, tail, false);

    // 3) الحركات المنتهية تُزال، والباقي يوجّه نظره إلى هدفه فورًا.
    for (const [id, act] of this.actions) {
      if (act.until <= clamped && act.anim !== "fall" && act.anim !== "crouch") {
        this.actions.delete(id);
        continue;
      }
      const ch = this.characters.get(id);
      const other = act.lookAt ? this.getActorPosition(act.lookAt) : null;
      if (ch && other) {
        ch.group.rotation.y = Math.atan2(other.x - ch.group.position.x, other.z - ch.group.position.z);
      }
    }
    for (const [id, ch] of this.characters) {
      if (!this.moves.has(id) && !this.actions.has(id)) ch.setClip("idle", false);
      ch.update(0, clamped);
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

    const canvasStream = this.renderer.domElement.captureStream(30);
    const audioStream = this.audio.getRecordStream();
    const combined = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...(audioStream ? audioStream.getAudioTracks() : []),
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
          this.scheduler.schedule(0.42, () => {
            this.vfx.spawnThrown(from, to, 0.95, (p) => this.triggerExplosionAt(p));
          });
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
            this.scheduler.schedule(b * 0.16, () => {
              this.audio.playGunshot(false);
              this.vfx.spawnTracer(
                muzzle,
                target.clone().add(new THREE.Vector3(randRange(-0.2, 0.2), 0.5, randRange(-0.2, 0.2))),
                () => this.vfx.spawnSmoke(target, 0xd8c4a4, 0.55, 0.6, new THREE.Vector3(0, 0.7, 0)),
              );
            });
          }
        }
      } else if (vh && VEHICLES[vh.assetId].armed) {
        vh.aimAtWorld(target);
        vh.triggerRecoil();
        if (withAudioAndVfx) {
          const muzzle = vh.getMuzzleWorld();
          if (weapon === "autocannon") {
            for (let b = 0; b < 5; b++) {
              this.scheduler.schedule(b * 0.14, () => {
                vh.triggerRecoil();
                this.audio.playGunshot(true);
                this.vfx.spawnTracer(
                  vh.getMuzzleWorld(),
                  target.clone().add(new THREE.Vector3(randRange(-0.4, 0.4), 0.2, randRange(-0.4, 0.4))),
                  () => {
                    this.vfx.spawnSmoke(target, 0xffaa48, 0.7, 0.5, new THREE.Vector3(0, 0.8, 0));
                  },
                );
              });
            }
          } else if (weapon === "rocket_salvo") {
            for (let r = 0; r < 4; r++) {
              this.scheduler.schedule(r * 0.26, () => {
                this.audio.playMissileLaunch(1.1);
                const spread = target
                  .clone()
                  .add(new THREE.Vector3(randRange(-1.1, 1.1), 0, randRange(-1.1, 1.1)));
                this.vfx.spawnMissile(vh.getMuzzleWorld(), spread, 1.15, 4.6, (pos) => {
                  this.triggerExplosionAt(pos);
                });
              });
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
    } else if (ev.type === "sound") {
      if (withAudioAndVfx) this.audio.playSound(ev.sound, ev.volume ?? 1);
    } else if (ev.type === "voice") {
      if (withAudioAndVfx) {
        this.audio.playVoice(ev.voice, ev.volume ?? 1);
        this.characters.get(ev.actor)?.setClip("talk", false);
      }
    } else if (ev.type === "music") {
      this.activeMusic = ev.track;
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

  /**
   * يحسب موضع حركة واحدة عند زمن معيّن ويطبّقه.
   * تستخدمه الحلقة الحيّة والقفز في الخط الزمني معًا، فالمعاينة والقفز
   * يعطيان الموضع نفسه تمامًا — وكان القفز سابقًا يعيد محاكاة كل إطار.
   * `turnDt` زمن الالتفات: إطار عادي في التشغيل، وخطوة كبيرة عند القفز.
   */
  private applyMoveSample(mv: ActiveMove, atTime: number, turnDt: number, emitVfx: boolean) {
    const u = THREE.MathUtils.clamp((atTime - mv.start) / Math.max(0.05, mv.dur), 0, 1);
    const physics = physicsNow();
    const e = moveProgress(u, physics.moveEase, physics.moveEaseWindow);
    const target = mv.kind === "character" ? this.characters.get(mv.id)?.group : this.vehicles.get(mv.id)?.group;
    if (!target) {
      this.moves.delete(mv.id);
      return;
    }
    target.position.lerpVectors(mv.from, mv.to, e);
    this.scratchDir.copy(mv.to).sub(mv.from);
    this.scratchDir.y = 0;
    if (this.scratchDir.lengthSq() > 0.001) {
      const targetYaw = Math.atan2(this.scratchDir.x, this.scratchDir.z);
      const lambda = mv.kind === "character" ? physics.turnSmoothing : physics.vehicleTurnSmoothing;
      target.rotation.y = smoothAngle(target.rotation.y, targetYaw, lambda, turnDt);
    }

    if (mv.kind === "character") {
      if (u >= 1) {
        this.moves.delete(mv.id);
        if (!this.actions.has(mv.id)) this.characters.get(mv.id)?.setClip("idle", false);
      }
      return;
    }

    const vh = this.vehicles.get(mv.id);
    if (emitVfx && vh && !vh.flying && rand() < turnDt * 9) {
      this.vfx.spawnSmoke(
        this.scratchVec.copy(vh.group.position).setY(0.28),
        0xbca98e,
        0.85,
        1.1,
        new THREE.Vector3(0, 0.5, 0),
        0.9,
      );
    }
    if (u >= 1) this.moves.delete(mv.id);
  }

  private updateActiveKinematics(dt: number, timeSec: number, emitVfx: boolean) {
    // حركة الجهات النشطة (شخصيات وآليات): تُقرأ مباشرة من ساعة المشهد.
    for (const mv of this.moves.values()) {
      this.applyMoveSample(mv, this.time, dt, emitVfx);
    }

    // نظرة الحركات النشطة نحو هدفها، والعودة التلقائية للوقوف.
    for (const [id, act] of this.actions) {
      const ch = this.characters.get(id);
      if (!ch) continue;
      if (act.lookAt) {
        const otherPos = this.getActorPosition(act.lookAt);
        if (otherPos) {
          const targetYaw = Math.atan2(otherPos.x - ch.group.position.x, otherPos.z - ch.group.position.z);
          ch.group.rotation.y = smoothAngle(ch.group.rotation.y, targetYaw, 8, dt);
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
    const desiredLook = this.scratchVec.copy(focus);
    let roll = 0;
    // الزاوية الافتراضية تأتي من إعدادات العدسة في تبويب «المشهد»، لا من رقم ثابت.
    let fov = renderNow().fov;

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
      // عشوائية مبذورة: الارتجاف نفسه في المعاينة والتصدير.
      desiredPos.x += (rand() - 0.5) * this.shake * 1.1;
      desiredPos.y += (rand() - 0.5) * this.shake * 0.9;
      desiredPos.z += (rand() - 0.5) * this.shake * 1.1;
    }

    const smoothing = physicsNow().cameraSmoothing;
    if (instant || this.cameraMode === "free_orbit") {
      this.camera.position.copy(desiredPos);
    } else {
      this.camera.position.lerp(desiredPos, 1 - Math.exp(-smoothing * dt));
    }

    // نظر الكاميرا يُنعَّم هو الآخر: كانت تقفز إلى الجهة فورًا فيلاحظ المشاهد
    // قفزة عند تبديل الهدف، بينما الموضع كان ينزلق بسلاسة.
    if (instant || !this.lookReady) {
      this.lookTarget.copy(desiredLook);
      this.lookReady = true;
    } else {
      this.lookTarget.x = damp(this.lookTarget.x, desiredLook.x, smoothing * 1.6, dt);
      this.lookTarget.y = damp(this.lookTarget.y, desiredLook.y, smoothing * 1.6, dt);
      this.lookTarget.z = damp(this.lookTarget.z, desiredLook.z, smoothing * 1.6, dt);
    }
    this.camera.lookAt(this.lookTarget);

    // الميل يُنعَّم بدل أن يظهر ويختفي فجأة عند تغيير الوضعية.
    this.camRoll = instant ? roll : damp(this.camRoll, roll, 7, dt);
    if (Math.abs(this.camRoll) > 0.0005) this.camera.rotation.z += this.camRoll;

    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov += (fov - this.camera.fov) * (instant ? 1 : Math.min(1, dt * 4));
      this.camera.updateProjectionMatrix();
    }
  }

  private step(dt: number, wallTime: number) {
    this.shake = Math.max(0, this.shake - dt * physicsNow().shakeDecay);
    this.env?.update(dt, wallTime);
    // المؤجَّلات تسير بساعة المشهد: تتوقف مع الإيقاف وتُمسح مع القفز والإغلاق.
    this.scheduler.tick(dt * (this.playing ? this.speed : 1));

    if (this.playing && this.scenario) {
      this.time += dt * this.speed;
      while (
        this.nextEventIdx < this.scenario.events.length &&
        this.scenario.events[this.nextEventIdx].t <= this.time
      ) {
        this.executeEvent(this.scenario.events[this.nextEventIdx], true);
        this.nextEventIdx++;
      }
      if (this.time >= this.duration) {
        this.time = this.duration;
        this.playing = false;
        this.audio.stopMusic(0.6);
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
    let activeCaption: string | null = null;
    for (let i = this.captions.length - 1; i >= 0; i--) {
      if (this.captions[i].until >= this.time) {
        activeCaption = this.captions[i].text;
        break;
      }
    }
    const snap: EngineSnapshot = {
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
      fps: this.perf.fps,
      quality: this.perf.quality,
    };
    // لا نُعيد رسم الواجهة إن لم يتغيّر شيء: المشهد المتوقف كان يرسل لقطة
    // كل 85 مللي ثانية فتستهلك الهاتف بلا سبب.
    const prev = this.lastSnapshot;
    if (
      prev &&
      prev.time === snap.time &&
      prev.duration === snap.duration &&
      prev.playing === snap.playing &&
      prev.caption === snap.caption &&
      prev.cameraMode === snap.cameraMode &&
      prev.selectedId === snap.selectedId &&
      prev.recordingVideo === snap.recordingVideo &&
      prev.exportProgress === snap.exportProgress &&
      prev.fps === snap.fps &&
      prev.quality === snap.quality
    ) {
      return;
    }
    this.lastSnapshot = snap;
    this.onSnapshot(snap);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.resizeObserver.disconnect();
    document.removeEventListener("visibilitychange", this.visibilityHandler);
    this.renderer.domElement.removeEventListener("webglcontextlost", this.contextLostHandler);
    this.renderer.domElement.removeEventListener("webglcontextrestored", this.contextRestoredHandler);
    this.scheduler.clear();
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
