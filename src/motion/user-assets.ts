/**
 * مكتبة أصول المستخدم — استبدال الموديلات والأصوات من الهاتف نفسه.
 *
 * لا يحتاج صاحب المشروع إلى حاسوب ولا إلى أوامر طرفية:
 * يفتح تبويب «الأصول» في الاستوديو ويختار ملفًا من ذاكرة الهاتف،
 * فيُحفظ الملف في IndexedDB داخل المتصفح ويُستعمل فورًا في المشهد
 * بدل الشكل أو الصوت المولَّد.
 *
 * الأولوية عند التشغيل:
 *   1) ملف اختاره المستخدم من الهاتف (IndexedDB)
 *   1ب) ملف من المكتبة السحابية `/library` مرتبط بالفتحة (يظهر على كل الأجهزة)
 *   2) ملف مكتوب في `public/models` أو `public/audio` ومذكور في `config/`
 *   3) الشكل/الصوت المولَّد داخل المتصفح (لا يتعطل شيء أبدًا)
 *
 * المفاتيح المعتمدة:
 *   model:character:<id> · model:vehicle:<id> · model:prop:<id> · model:environment:<id>
 *   sound:music:<trackId> · sound:sfx:<sfxName> · sound:voice:<characterId>
 */
import { CHARACTERS, ENVIRONMENTS, MUSIC_TRACKS, PROPS, VEHICLES } from "./catalog";
import { AUDIO_SFX_SLOTS } from "./config/sounds";

export type AssetKind = "model" | "sound";

export interface AssetSlot {
  /** مفتاح التخزين الثابت، مثل `model:character:rashid`. */
  key: string;
  kind: AssetKind;
  /** القسم الظاهر في التبويب. */
  section: string;
  /** الاسم الظاهر. */
  label: string;
  /** اسم الملف الافتراضي من `config/` إن وُجد. */
  fallback?: string;
  /** امتدادات مقبولة. */
  accept: string;
}

const modelAccept = ".glb,.gltf";
const soundAccept = "audio/*,.mp3,.m4a,.ogg,.wav";

/** كل فتحة يمكن استبدالها من الهاتف — تُبنى من ملفات الإعداد تلقائيًا. */
export function assetSlots(): AssetSlot[] {
  const slots: AssetSlot[] = [];
  for (const c of Object.values(CHARACTERS)) {
    slots.push({ key: `model:character:${c.id}`, kind: "model", section: "الشخصيات ثلاثية الأبعاد", label: c.name, fallback: c.model?.file, accept: modelAccept });
  }
  for (const v of Object.values(VEHICLES)) {
    slots.push({ key: `model:vehicle:${v.id}`, kind: "model", section: "الآليات", label: v.name, fallback: v.model?.file, accept: modelAccept });
  }
  for (const p of Object.values(PROPS)) {
    slots.push({ key: `model:prop:${p.id}`, kind: "model", section: "الأجسام والمباني", label: p.name, fallback: p.model?.file, accept: modelAccept });
  }
  for (const e of Object.values(ENVIRONMENTS)) {
    slots.push({ key: `model:environment:${e.id}`, kind: "model", section: "البيئات", label: e.name, fallback: e.model?.file ?? e.model?.buildings?.[0], accept: modelAccept });
  }
  for (const m of Object.values(MUSIC_TRACKS)) {
    slots.push({ key: `sound:music:${m.id}`, kind: "sound", section: "الموسيقى والأجواء", label: m.name, fallback: m.file, accept: soundAccept });
  }
  for (const s of AUDIO_SFX_SLOTS) {
    slots.push({ key: `sound:sfx:${s.id}`, kind: "sound", section: "المؤثرات الصوتية", label: s.label, accept: soundAccept });
  }
  return slots;
}

/* ───────────── IndexedDB ───────────── */
const DB_NAME = "rakan-assets";
const STORE = "files";
let dbPromise: Promise<IDBDatabase | null> | null = null;
const urlCache = new Map<string, string>();
const metaCache = new Map<string, { name: string; size: number; type: string; updated: number }>();

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
  return dbPromise;
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, mode);
    const req = run(tx.objectStore(STORE));
    req.onsuccess = () => resolve(req.result as T);
    req.onerror = () => resolve(null);
  });
}

interface StoredAsset {
  blob: Blob;
  name: string;
  type: string;
  updated: number;
}

/* ───────────── المكتبة السحابية (Vercel Blob + PostgreSQL) ───────────── */
const cloudCache = new Map<string, { url: string; name: string; bytes: number }>();
let cloudPromise: Promise<number> | null = null;

/** يجلب الملفات المرتبطة بفتحات من المكتبة السحابية — تعمل على أي جهاز. */
export function hydrateCloudAssets(force = false): Promise<number> {
  if (typeof window === "undefined") return Promise.resolve(0);
  if (cloudPromise && !force) return cloudPromise;
  cloudPromise = fetch("/api/library/assets", { cache: "no-store" })
    .then((res) => (res.ok ? res.json() : []))
    .then((items: { slotKey: string | null; url: string; name: string; bytes: number }[]) => {
      cloudCache.clear();
      for (const item of Array.isArray(items) ? items : []) {
        if (item.slotKey) cloudCache.set(item.slotKey, { url: item.url, name: item.name, bytes: item.bytes });
      }
      return cloudCache.size;
    })
    .catch(() => {
      cloudPromise = null;
      return 0;
    });
  return cloudPromise;
}

/** الملف السحابي المرتبط بهذه الفتحة إن وُجد. */
export function cloudAssetMeta(key: string) {
  return cloudCache.get(key);
}

/** يُشغَّل مرة عند فتح الاستوديو: يجعل كل ملفات المستخدم متاحة فورًا. */
export async function hydrateUserAssets(): Promise<number> {
  const [local] = await Promise.all([hydrateLocalAssets(), hydrateCloudAssets()]);
  return local + cloudCache.size;
}

async function hydrateLocalAssets(): Promise<number> {
  const db = await openDb();
  if (!db) return 0;
  const entries = await new Promise<[string, StoredAsset][]>((resolve) => {
    const tx = db.transaction(STORE, "readonly");
    const store = tx.objectStore(STORE);
    const keysReq = store.getAllKeys();
    const valsReq = store.getAll();
    tx.oncomplete = () => {
      const keys = (keysReq.result ?? []) as string[];
      const vals = (valsReq.result ?? []) as StoredAsset[];
      resolve(keys.map((k, i) => [k, vals[i]] as [string, StoredAsset]));
    };
    tx.onerror = () => resolve([]);
  });
  for (const [key, value] of entries) {
    if (!value?.blob) continue;
    const old = urlCache.get(key);
    if (old) URL.revokeObjectURL(old);
    urlCache.set(key, URL.createObjectURL(value.blob));
    metaCache.set(key, { name: value.name, size: value.blob.size, type: value.type, updated: value.updated });
  }
  return entries.length;
}

/**
 * رابط الملف البديل لهذه الفتحة، أو undefined ليبقى الافتراضي.
 * ملف الهاتف المحلي أولًا (تجربة خاصة بهذا الجهاز)، ثم المكتبة السحابية.
 */
export function userAssetUrl(key: string): string | undefined {
  return urlCache.get(key) ?? cloudCache.get(key)?.url;
}

/** بيانات الملف المحفوظ (للعرض في الواجهة). */
export function userAssetMeta(key: string) {
  return metaCache.get(key);
}

export async function saveUserAsset(key: string, file: File): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  const record: StoredAsset = { blob: file, name: file.name, type: file.type, updated: Date.now() };
  const ok = await withStore<IDBValidKey>("readwrite", (store) => store.put(record, key));
  if (ok === null) return false;
  const old = urlCache.get(key);
  if (old) URL.revokeObjectURL(old);
  urlCache.set(key, URL.createObjectURL(file));
  metaCache.set(key, { name: file.name, size: file.size, type: file.type, updated: record.updated });
  return true;
}

export async function clearUserAsset(key: string): Promise<void> {
  await withStore("readwrite", (store) => store.delete(key));
  const old = urlCache.get(key);
  if (old) URL.revokeObjectURL(old);
  urlCache.delete(key);
  metaCache.delete(key);
}

/** عنوان الملف الفعلي: من الهاتف أولًا، ثم من مجلد `public`. */
/**
 * كل ما اختاره المستخدم: المفاتيح ومساراتها الظاهرة.
 * تُستعمل عند تصدير المشروع ليُعاد فتحه على أي جهاز بنفس الملفات.
 */
export function exportUserAssets(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of urlCache.keys()) out[key] = userAssetUrl(key) ?? "";
  return out;
}

export function resolveModelUrl(slotKey: string, fallback?: string): string | undefined {
  return userAssetUrl(slotKey) ?? fallback?.trim() ?? undefined;
}

export function resolveSoundUrl(slotKey: string, fallback?: string): string | undefined {
  return userAssetUrl(slotKey) ?? fallback?.trim() ?? undefined;
}
