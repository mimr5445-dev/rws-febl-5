/**
 * طبقة تحميل الأصول الوحيدة.
 *
 * كل ملف في التطبيق يُطلب من هنا بمعرّفه في `public/assets/manifest.json`.
 * لا يوجد مسار مكتوب في الكود، ولا بديل مولَّد عند الفشل:
 * الأصل الناقص يعطي رسالة عربية واضحة باسم معرّفه، وتظهر في لوحة الأصول وفي سجل الأخطاء.
 *
 * الاستخدام:
 *   await assets.loadManifest();
 *   const url = assets.url("char_rashid_model"); // undefined إن لم يُضَف الملف
 *   const gltf = await assets.loadGLTF("char_rashid_model");
 */
import type {
  AssetEntry,
  AssetManifest,
  AssetStatus,
  AssetType,
  ValidationResult,
} from "./types";
import { validateManifest } from "./validate";

export const ASSET_BASE = "/assets/";
export const MANIFEST_URL = `${ASSET_BASE}manifest.json`;

export interface AssetIssue {
  id: string;
  type: AssetType | "manifest";
  status: AssetStatus | "error";
  message: string;
}

export interface AssetLoaderState {
  ready: boolean;
  loading: boolean;
  error: string | null;
  issues: AssetIssue[];
}

type JsonValidator<T> = (raw: string) => ValidationResult<T>;

class AssetLoader {
  private manifest: AssetManifest | null = null;
  private byId = new Map<string, AssetEntry>();
  private raw = new Map<string, string>();
  private parsed = new Map<string, unknown>();
  private gltf = new Map<string, unknown>();
  private loading: Promise<AssetManifest | null> | null = null;
  private issues: AssetIssue[] = [];
  private listeners = new Set<(state: AssetLoaderState) => void>();

  /** يُقرأ الفهرس مرة واحدة ويُخزَّن. */
  loadManifest(force = false): Promise<AssetManifest | null> {
    if (!force && this.manifest) return Promise.resolve(this.manifest);
    if (!force && this.loading) return this.loading;
    this.loading = (async () => {
      this.emit({ loading: true });
      try {
        const res = await fetch(MANIFEST_URL, { cache: "no-cache" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        const checked = validateManifest(text);
        if (!checked.ok) throw new Error(checked.error);
        this.manifest = checked.value;
        this.byId.clear();
        for (const entry of checked.value.assets) this.byId.set(entry.id, entry);
        this.issues = checked.value.assets
          .filter((a) => a.status !== "ready")
          .map((a) => ({
            id: a.id,
            type: a.type,
            status: "missing" as const,
            message: missingMessage(a),
          }));
        this.emit({ loading: false, error: null });
        return this.manifest;
      } catch (err) {
        const message = `تعذّر تحميل فهرس الأصول (manifest.json): ${
          err instanceof Error ? err.message : "خطأ غير معروف"
        }`;
        this.issues = [{ id: "manifest", type: "manifest", status: "error", message }];
        this.emit({ loading: false, error: message });
        return null;
      } finally {
        this.loading = null;
      }
    })();
    return this.loading;
  }

  get isReady() {
    return this.manifest !== null;
  }

  get all(): AssetEntry[] {
    return this.manifest?.assets ?? [];
  }

  entry(id: string): AssetEntry | undefined {
    return this.byId.get(id);
  }

  /** مسار الأصل إن كان ملفه موجودًا. المسار النسبي إلى `/assets/`. */
  relativePath(id: string): string | undefined {
    const e = this.byId.get(id);
    return e && e.status === "ready" ? e.path : undefined;
  }

  /** رابط الأصل الكامل إن كان موجودًا. */
  url(id: string): string | undefined {
    const path = this.relativePath(id);
    return path ? `${ASSET_BASE}${path}` : undefined;
  }

  /** يرمي خطأ واضحًا إذا كان الأصل ناقصًا. */
  requireUrl(id: string): string {
    const url = this.url(id);
    if (url) return url;
    throw new Error(this.missingMessage(id));
  }

  has(id: string): boolean {
    return this.url(id) !== undefined;
  }

  /** ينتظر فهرس الأصول إن لم يكن قد حُمّل ثم يعيد رابط الأصل. */
  async resolveUrl(id: string): Promise<string | undefined> {
    if (!this.manifest) await this.loadManifest();
    return this.url(id);
  }

  /** رسالة الخطأ الموحّدة: «أصل مفقود: `id` …» */
  missingMessage(id: string): string {
    const e = this.byId.get(id);
    if (!e) return `أصل مفقود: \`${id}\` — المعرّف غير مسجّل في manifest.json.`;
    return missingMessage(e);
  }

  findByMeta(type: AssetType, key: string, value: string | number | boolean): AssetEntry | undefined {
    return this.all.find((e) => e.type === type && e.meta?.[key] === value);
  }

  /** يقرأ JSON من الفهرس ويفحصه. يعيد null ويسجّل الخطأ بدل أن يرمي. */
  async loadJson<T>(id: string, validate: JsonValidator<T>): Promise<T | null> {
    if (this.parsed.has(id)) return this.parsed.get(id) as T;
    if (!this.manifest) await this.loadManifest();
    const entry = this.byId.get(id);
    if (!entry || entry.status !== "ready") {
      this.recordIssue(id, entry?.type ?? "manifest", "missing", this.missingMessage(id));
      return null;
    }
    try {
      let text = this.raw.get(id);
      if (text === undefined) {
        const res = await fetch(`${ASSET_BASE}${entry.path}`, { cache: "no-cache" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        text = await res.text();
        this.raw.set(id, text);
      }
      const checked = validate(text);
      if (!checked.ok) {
        this.recordIssue(id, entry.type, "error", checked.error);
        return null;
      }
      this.parsed.set(id, checked.value);
      this.clearIssue(id);
      return checked.value;
    } catch (err) {
      this.recordIssue(
        id,
        entry.type,
        "error",
        `تعذّر تحميل \`${id}\`: ${err instanceof Error ? err.message : "خطأ شبكة"}`,
      );
      return null;
    }
  }

  /** يحمّل ملف GLB/GLTF من الفهرس. يعيد null ويسجّل الخطأ عند غياب الملف. */
  async loadGLTF<T = { scene: unknown; animations: unknown[] }>(id: string): Promise<T | null> {
    if (this.gltf.has(id)) return this.gltf.get(id) as T;
    if (!this.manifest) await this.loadManifest();
    const url = this.url(id);
    if (!url) {
      this.recordIssue(id, this.byId.get(id)?.type ?? "character", "missing", this.missingMessage(id));
      return null;
    }
    try {
      const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
      const result = await new GLTFLoader().loadAsync(url);
      this.gltf.set(id, result);
      this.clearIssue(id);
      return result as T;
    } catch (err) {
      this.recordIssue(
        id,
        this.byId.get(id)?.type ?? "character",
        "error",
        `تعذّر فك ملف \`${id}\`: ${err instanceof Error ? err.message : "ملف تالف"}`,
      );
      return null;
    }
  }

  /** يتحقق من كل ملفات الفهرس بحسب حجمها الفعلي. مناسب لزر «افحص الأصول». */
  async verify(): Promise<AssetIssue[]> {
    if (!this.manifest) await this.loadManifest();
    const results: AssetIssue[] = [];
    for (const entry of this.all) {
      if (entry.status !== "ready") {
        results.push({ id: entry.id, type: entry.type, status: "missing", message: missingMessage(entry) });
        continue;
      }
      try {
        const res = await fetch(`${ASSET_BASE}${entry.path}`, { method: "HEAD", cache: "no-cache" });
        if (!res.ok) {
          results.push({
            id: entry.id,
            type: entry.type,
            status: "error",
            message: `أصل تالف: \`${entry.id}\` — الملف موجود في الفهرس لكن الخادم أعاد ${res.status}.`,
          });
        }
      } catch {
        results.push({
          id: entry.id,
          type: entry.type,
          status: "error",
          message: `تعذّر الوصول إلى \`${entry.id}\` (${entry.path}).`,
        });
      }
    }
    this.issues = results;
    this.emit();
    return results;
  }

  getIssues(): AssetIssue[] {
    return [...this.issues];
  }

  subscribe(listener: (state: AssetLoaderState) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private recordIssue(id: string, type: AssetType | "manifest", status: AssetIssue["status"], message: string) {
    this.issues = this.issues.filter((i) => i.id !== id);
    this.issues.push({ id, type, status, message });
    this.emit();
  }

  private clearIssue(id: string) {
    const before = this.issues.length;
    this.issues = this.issues.filter((i) => i.id !== id);
    if (this.issues.length !== before) this.emit();
  }

  private emit(extra: Partial<AssetLoaderState> = {}) {
    const state: AssetLoaderState = {
      ready: this.manifest !== null,
      loading: false,
      error: null,
      issues: [...this.issues],
      ...extra,
    };
    for (const listener of this.listeners) listener(state);
  }
}

function missingMessage(entry: AssetEntry): string {
  return `أصل مفقود: \`${entry.id}\` — لم يُضَف ملفه بعد (${ASSET_BASE}${entry.path}).`;
}

/** نسخة واحدة يستخدمها المحرك والواجهة. */
export const assets = new AssetLoader();

/** مسار متزامن للأصول التي حُمّل فهرسها مسبقًا (المحرك). */
export function assetUrl(id: string): string | undefined {
  return assets.url(id);
}
