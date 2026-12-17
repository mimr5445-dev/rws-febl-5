/**
 * تحميل الشخصيات والآليات والمباني الحقيقية (GLB / GLTF).
 *
 * كل ما هنا يعمل بلا ملفات: إن لم يضع المستخدم موديلًا، يبقى الشكل المولَّد
 * كما هو ولا يتعطل شيء. عند وجود ملف:
 *   شخصية  ← يُلبس الملف على الهيكل الموجود ويحرّكه بنفس الحركات
 *   آلية    ← يُركّب الملف ويُعاد الالتفات والارتداد والاهتزاز
 *   مبنى    ← يُركّب الملف في البيئة بدل البناء المولَّد
 *
 * دوال التحميل محمية بـ cache: نفس الملف لا يُقرأ مرتين.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";

export interface LoadedModel {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  /** اسم الملف كما حُمّل (للتشخيص). */
  url: string;
}

const cache = new Map<string, Promise<LoadedModel>>();

function loaderFor(url: string) {
  if (/\.fbx($|\?)/i.test(url)) {
    return new FBXLoader() as unknown as { loadAsync: (u: string) => Promise<THREE.Group & { animations?: THREE.AnimationClip[] }> };
  }
  return new GLTFLoader() as unknown as {
    loadAsync: (u: string) => Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }>;
  };
}

/** يحمّل موديلًا مرة واحدة ويعيد نسخة جديدة في كل استدعاء (لأن actors يتكررون). */
export async function loadModel(url: string): Promise<LoadedModel | null> {
  if (!url) return null;
  let pending = cache.get(url);
  if (!pending) {
    pending = (async () => {
      const loader = loaderFor(url);
      const result = await loader.loadAsync(url);
      if ("scene" in result) return { scene: result.scene as THREE.Group, animations: result.animations ?? [], url };
      const group = result as THREE.Group & { animations?: THREE.AnimationClip[] };
      return { scene: group, animations: group.animations ?? [], url };
    })();
    cache.set(url, pending);
  }
  try {
    const loaded = await pending;
    return { scene: cloneModel(loaded.scene), animations: loaded.animations, url: loaded.url };
  } catch {
    cache.delete(url);
    return null;
  }
}

/** نسخة مستقلة من الموديل مع الحفاظ على الهيكل العظمي (SkinnedMesh). */
export function cloneModel(source: THREE.Object3D): THREE.Group {
  const clone = source.clone(true);
  // ملفات بعض المصدّرات تحمل كاميرات وأضواءً مضمّنة: تُزال حتى لا تغيّر إضاءة المشهد.
  const embedded: THREE.Object3D[] = [];
  clone.traverse((node) => {
    if ((node as THREE.Light).isLight || (node as THREE.Camera).isCamera) embedded.push(node);
  });
  for (const node of embedded) node.removeFromParent();
  const boneMap = new Map<string, THREE.Bone>();
  source.traverse((node) => {
    if ((node as THREE.Bone).isBone) boneMap.set(node.name, node as THREE.Bone);
  });
  const clonedBones = new Map<string, THREE.Bone>();
  clone.traverse((node) => {
    if ((node as THREE.Bone).isBone) clonedBones.set(node.name, node as THREE.Bone);
  });
  const fixes: { mesh: THREE.SkinnedMesh; bones: THREE.Bone[] }[] = [];
  clone.traverse((node) => {
    const mesh = node as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    const bones = mesh.skeleton.bones.map((bone) => clonedBones.get(bone.name) ?? boneMap.get(bone.name) ?? bone);
    fixes.push({ mesh, bones });
  });
  for (const { mesh, bones } of fixes) mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
  // هندسة وخامات النسخة مشتركة مع الملف الأصلي المحفوظ في الذاكرة،
  // فلا تُحرَّر عند إزالة الجهة من المشهد (انظر `core/disposal.ts`).
  clone.traverse((node) => {
    node.userData.sharedAsset = true;
  });
  return clone as THREE.Group;
}

/** يحضّر الموديل للمشهد: ظل، حجم، موضع، واتجاه. */
export function prepareModel(
  model: THREE.Object3D,
  opts: { scale?: number; yOffset?: number; yaw?: number; castShadow?: boolean; centerXZ?: boolean } = {},
) {
  const wrap = new THREE.Group();
  const inner = new THREE.Group();
  inner.add(model);
  // التوسيط قبل التحجيم: بعض الملفات (Prisma3D) تُصدَّر بإزاحة أفقية عن المركز.
  // للهياكل العظمية نعتمد على أول عظمة (الحوض) لأن صندوق الهندسة لا يتحرك مع الهيكل.
  if (opts.centerXZ) {
    model.updateMatrixWorld(true);
    const base = new THREE.Vector3().setFromMatrixPosition(model.matrixWorld);
    let bone: THREE.Bone | null = null;
    model.traverse((node) => {
      const mesh = node as THREE.SkinnedMesh;
      if (!bone && mesh.isSkinnedMesh && mesh.skeleton?.bones.length) bone = mesh.skeleton.bones[0];
    });
    let cx: number;
    let cz: number;
    if (bone) {
      const p = (bone as THREE.Bone).getWorldPosition(new THREE.Vector3());
      cx = p.x - base.x;
      cz = p.z - base.z;
    } else {
      const c = new THREE.Box3().setFromObject(model).getCenter(new THREE.Vector3());
      cx = c.x - base.x;
      cz = c.z - base.z;
    }
    model.position.x -= cx;
    model.position.z -= cz;
  }
  if (opts.scale && opts.scale !== 1) inner.scale.setScalar(opts.scale);
  if (opts.yaw) inner.rotation.y = THREE.MathUtils.degToRad(opts.yaw);
  inner.position.y = opts.yOffset ?? 0;
  model.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = opts.castShadow !== false;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const mat = m as THREE.MeshStandardMaterial;
      if (mat && "envMapIntensity" in mat) mat.envMapIntensity = 0.6;
    }
  });
  wrap.add(inner);
  return wrap;
}

/** يحسب علو الموديل ومركزه — لضبطه تلقائيًا على الأرض حين لا يعرف المستخدم المقاس. */
export function measure(model: THREE.Object3D) {
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  box.getSize(size);
  return { height: size.y, width: size.x, depth: size.z, minY: box.min.y, center: box.getCenter(new THREE.Vector3()) };
}

/** يضبط حجم الموديل ليصل إلى طول معيّن بالمتر (1.8 لشخصية بشرية). */
export function fitHeight(model: THREE.Object3D, targetHeight: number) {
  const m = measure(model);
  if (!m.height || !Number.isFinite(m.height)) return 1;
  const k = targetHeight / m.height;
  model.scale.multiplyScalar(k);
  return k;
}

/**
 * يبني سجل حركات من ملف: اسم المقطع ← AnimationClip.
 * تُستعمل مع `AnimationMixer` في `humanoid.ts`.
 */
export function clipMap(animations: THREE.AnimationClip[]): Map<string, THREE.AnimationClip> {
  const map = new Map<string, THREE.AnimationClip>();
  for (const clip of animations) {
    map.set(clip.name, clip);
    map.set(clip.name.toLowerCase(), clip);
  }
  return map;
}

/** يبحث عن اسم مقطع بأقرب تطابق (Mixamo: "mixamo.com" أو "Armature|Idle"). */
export function findClip(map: Map<string, THREE.AnimationClip>, ...names: (string | undefined)[]): THREE.AnimationClip | null {
  for (const raw of names) {
    if (!raw) continue;
    const exact = map.get(raw) ?? map.get(raw.toLowerCase());
    if (exact) return exact;
    const key = raw.toLowerCase();
    for (const [name, clip] of map) {
      const low = name.toLowerCase();
      if (low === key || low.endsWith("|" + key) || low.includes(key)) return clip;
    }
  }
  return null;
}
