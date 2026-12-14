import { ASSET_TYPES, type AssetManifest, type AssetRecord, type AssetType, type AssetValidationOptions } from "./asset-types";
import { AssetError } from "./asset-errors";
import { EMOTIONS } from "../config/emotions";

const ID_PATTERN = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/;
const HASH_PATTERN = /^[a-f0-9]{64}$/i;
const EXTENSIONS: Record<AssetType, readonly string[]> = {
  character: ["glb", "gltf"], vehicle: ["glb", "gltf"], environment: ["glb", "gltf"], prop: ["glb", "gltf"],
  animation: ["glb", "gltf"], vfx: ["glb", "gltf", "json"],
  music: ["mp3", "wav", "ogg", "m4a", "aac", "flac"], sfx: ["mp3", "wav", "ogg", "m4a", "aac", "flac"],
  voice: ["mp3", "wav", "ogg", "m4a", "aac", "flac"], ambience: ["mp3", "wav", "ogg", "m4a", "aac", "flac"],
  camera: ["json"], light: ["json"], scene: ["json"], scenario: ["json"],
};

function schemaError(reason: string, asset?: Partial<AssetRecord>): never {
  throw new AssetError({ code: "ASSET_SCHEMA_INVALID", reason, asset });
}

/** Decode/validate a manifest structurally without touching the filesystem or network. */
export function validateManifest(input: unknown): AssetManifest {
  if (!input || typeof input !== "object" || Array.isArray(input)) schemaError("manifest must be a JSON object");
  const obj = input as Record<string, unknown>;
  if (obj.schema_version !== 1) schemaError(`unsupported schema_version: ${String(obj.schema_version)}`);
  if (!Array.isArray(obj.assets)) schemaError("assets must be an array");
  const seen = new Set<string>();
  const assets: AssetRecord[] = obj.assets.map((raw, index) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) schemaError(`assets[${index}] must be an object`);
    const row = raw as Record<string, unknown>;
    const candidate = { id: row.id, type: row.type, path: row.path, name_ar: row.name_ar } as Partial<AssetRecord>;
    if (typeof row.id !== "string" || !ID_PATTERN.test(row.id)) schemaError(`assets[${index}].id must be snake_case`, candidate);
    if (seen.has(row.id)) throw new AssetError({ code: "ASSET_DUPLICATE_ID", reason: "duplicate asset identifier", asset: candidate });
    seen.add(row.id);
    if (typeof row.type !== "string" || !ASSET_TYPES.includes(row.type as AssetType)) schemaError(`unsupported asset type: ${String(row.type)}`, candidate);
    if (typeof row.path !== "string" || !isSafeAssetPath(row.path)) {
      throw new AssetError({ code: "ASSET_UNSAFE_PATH", reason: "path must be a safe relative path inside public/assets", asset: candidate });
    }
    const extension = row.path.split(".").pop()?.toLowerCase();
    if (!extension || !EXTENSIONS[row.type as AssetType].includes(extension)) {
      throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: `.${extension ?? "(missing)"} is not supported for ${row.type}`, asset: candidate });
    }
    if (typeof row.name_ar !== "string" || !row.name_ar.trim()) schemaError("name_ar is required", candidate);
    if (row.bytes !== undefined && (!Number.isSafeInteger(row.bytes) || (row.bytes as number) <= 0)) schemaError("bytes must be a positive safe integer", candidate);
    if (row.sha256 !== undefined && (typeof row.sha256 !== "string" || !HASH_PATTERN.test(row.sha256))) schemaError("sha256 must be 64 hexadecimal characters", candidate);
    if (row.source !== undefined && (typeof row.source !== "string" || !row.source.trim())) schemaError("source must be a non-empty string", candidate);
    if (row.license !== undefined && (typeof row.license !== "string" || !row.license.trim())) schemaError("license must be a non-empty string", candidate);
    if (row.scale !== undefined && (typeof row.scale !== "number" || !Number.isFinite(row.scale) || row.scale <= 0)) schemaError("scale must be a positive finite number", candidate);
    if (row.yaw_degrees !== undefined && (typeof row.yaw_degrees !== "number" || !Number.isFinite(row.yaw_degrees))) schemaError("yaw_degrees must be finite", candidate);
    if (row.origin_offset !== undefined && (!Array.isArray(row.origin_offset) || row.origin_offset.length !== 3 || !row.origin_offset.every((n) => typeof n === "number" && Number.isFinite(n)))) schemaError("origin_offset must be a finite [x, y, z] tuple", candidate);
    if (row.clip_name !== undefined && (typeof row.clip_name !== "string" || !row.clip_name.trim())) schemaError("clip_name must be a non-empty string", candidate);
    if (row.required_pivots !== undefined && (!Array.isArray(row.required_pivots) || !row.required_pivots.every((pivot) => typeof pivot === "string" && pivot.trim()))) schemaError("required_pivots must be a string array", candidate);
    if (row.emotion_map !== undefined) {
      if (!row.emotion_map || typeof row.emotion_map !== "object" || Array.isArray(row.emotion_map)) schemaError("emotion_map must be an object", candidate);
      for (const [emotion, shape] of Object.entries(row.emotion_map)) {
        if (!Object.hasOwn(EMOTIONS, emotion) || typeof shape !== "string" || !shape.trim()) schemaError(`invalid emotion_map entry: ${emotion}`, candidate);
      }
    }
    return {
      id: row.id,
      type: row.type as AssetType,
      path: row.path,
      name_ar: row.name_ar,
      ...(row.bytes !== undefined ? { bytes: row.bytes as number } : {}),
      ...(row.sha256 !== undefined ? { sha256: (row.sha256 as string).toLowerCase() } : {}),
      ...(row.source !== undefined ? { source: row.source as string } : {}),
      ...(row.license !== undefined ? { license: row.license as string } : {}),
      ...(row.scale !== undefined ? { scale: row.scale as number } : {}),
      ...(row.yaw_degrees !== undefined ? { yaw_degrees: row.yaw_degrees as number } : {}),
      ...(row.origin_offset !== undefined ? { origin_offset: row.origin_offset as [number, number, number] } : {}),
      ...(row.clip_name !== undefined ? { clip_name: row.clip_name as string } : {}),
      ...(row.required_pivots !== undefined ? { required_pivots: row.required_pivots as string[] } : {}),
      ...(row.emotion_map !== undefined ? { emotion_map: row.emotion_map as AssetRecord["emotion_map"] } : {}),
    };
  });
  return { schema_version: 1, assets };
}

export function isSafeAssetPath(path: string): boolean {
  if (!path || path.startsWith("/") || path.startsWith("\\") || path.includes("\\") || path.includes(":") || path.includes("?" ) || path.includes("#")) return false;
  let decoded = path;
  try { decoded = decodeURIComponent(path); } catch { return false; }
  if (decoded.startsWith("/") || decoded.includes("\\") || decoded.includes(":") || decoded.includes("?" ) || decoded.includes("#")) return false;
  const segments = decoded.split("/");
  return segments.every((segment) => segment.length > 0 && segment !== "." && segment !== "..") && segments[0] !== "assets";
}

/** Optional full verification for build/maintenance tools. Uses fetch so it works in browsers and Node. */
export async function verifyManifestFiles(manifestInput: unknown, options: AssetValidationOptions = {}): Promise<AssetManifest> {
  const manifest = validateManifest(manifestInput);
  const fetcher = options.fetcher ?? fetch;
  const baseUrl = options.baseUrl ?? "/assets/";
  for (const asset of manifest.assets) {
    const url = `${baseUrl.replace(/\/$/, "")}/${asset.path.split("/").map(encodeURIComponent).join("/")}`;
    let response: Response;
    try { response = await fetcher(url); } catch (cause) {
      throw new AssetError({ code: "ASSET_FILE_MISSING", reason: `unable to request ${url}`, asset, cause });
    }
    if (!response.ok) throw new AssetError({ code: "ASSET_FILE_MISSING", reason: `HTTP ${response.status} for ${url}`, asset });
    let bytes: ArrayBuffer;
    try { bytes = await response.arrayBuffer(); } catch (cause) {
      throw new AssetError({ code: "ASSET_LOAD_FAILED", reason: `unable to read response body from ${url}`, asset, cause });
    }
    if (bytes.byteLength === 0) throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: "asset file is empty", asset });
    if (asset.bytes !== undefined && bytes.byteLength !== asset.bytes) {
      throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: `size mismatch: expected ${asset.bytes}, received ${bytes.byteLength}`, asset });
    }
    if (asset.sha256) {
      if (!globalThis.crypto?.subtle) throw new AssetError({ code: "ASSET_LOAD_FAILED", reason: "Web Crypto SHA-256 is unavailable", asset });
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const actual = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
      if (actual !== asset.sha256) throw new AssetError({ code: "ASSET_HASH_MISMATCH", reason: `SHA-256 mismatch: received ${actual}`, asset });
    }
  }
  return manifest;
}
