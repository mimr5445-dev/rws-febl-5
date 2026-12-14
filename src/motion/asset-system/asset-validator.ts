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
    const nodeGroups = ["wheels", "tracks", "rotors", "steering", "doors", "pivots", "turret", "barrels", "interactive"] as const;
    if (row.parts !== undefined) {
      if (!row.parts || typeof row.parts !== "object" || Array.isArray(row.parts)) schemaError("parts must be an object", candidate);
      for (const key of nodeGroups) {
        const value = (row.parts as Record<string, unknown>)[key];
        if (value !== undefined && (!Array.isArray(value) || !value.every((item) => typeof item === "string" && item.trim()))) schemaError(`parts.${key} must be a string array`, candidate);
      }
    }
    if (row.required_textures !== undefined && (!Array.isArray(row.required_textures) || !row.required_textures.every((slot) => typeof slot === "string" && slot.trim()))) schemaError("required_textures must be a string array", candidate);
    if (row.controls !== undefined) {
      if (!row.controls || typeof row.controls !== "object" || Array.isArray(row.controls)) schemaError("controls must be an object", candidate);
      const controls = row.controls as Record<string, unknown>;
      const validAxis = (value: unknown) => Array.isArray(value) && value.length === 3 && value.every((n) => typeof n === "number" && Number.isFinite(n)) && (value as number[]).some((n) => n !== 0);
      for (const key of ["forward_axis", "turn_axis", "wheel_axis", "track_axis", "rotor_axis", "steering_axis", "door_axis"] as const) if (controls[key] !== undefined && !validAxis(controls[key])) schemaError(`controls.${key} must be a non-zero finite axis`, candidate);
      for (const key of ["wheel_radius", "door_open_radians"] as const) if (controls[key] !== undefined && (typeof controls[key] !== "number" || !Number.isFinite(controls[key]) || (key === "wheel_radius" && controls[key] <= 0))) schemaError(`controls.${key} must be finite${key === "wheel_radius" ? " and positive" : ""}`, candidate);
    }
    if (row.composition !== undefined) {
      if (!row.composition || typeof row.composition !== "object" || Array.isArray(row.composition)) schemaError("composition must be an object", candidate);
      const comp = row.composition as Record<string, unknown>;
      for (const key of ["building_asset_ids", "prop_asset_ids", "collision_asset_ids"] as const) {
        const value = comp[key];
        if (value !== undefined && (!Array.isArray(value) || !value.every((item) => typeof item === "string" && ID_PATTERN.test(item)))) schemaError(`composition.${key} must contain asset identifiers`, candidate);
      }
      for (const key of ["ground_asset_id"] as const) if (comp[key] !== undefined && (typeof comp[key] !== "string" || !ID_PATTERN.test(comp[key] as string))) schemaError(`composition.${key} must be an asset identifier`, candidate);
      if (comp.placements !== undefined) {
        const tuple = (value: unknown) => Array.isArray(value) && value.length === 3 && value.every((n) => typeof n === "number" && Number.isFinite(n));
        if (!Array.isArray(comp.placements) || !comp.placements.every((placement) => {
          if (!placement || typeof placement !== "object") return false;
          const item = placement as Record<string, unknown>;
          return typeof item.asset_id === "string" && ID_PATTERN.test(item.asset_id) && tuple(item.position) && (item.rotation === undefined || tuple(item.rotation)) && (item.scale === undefined || (typeof item.scale === "number" && Number.isFinite(item.scale) && item.scale > 0) || (Array.isArray(item.scale) && item.scale.length === 3 && item.scale.every((n) => typeof n === "number" && Number.isFinite(n) && n > 0)));
        })) schemaError("composition.placements contains an invalid asset transform", candidate);
      }
      for (const key of ["character_spawn_points", "vehicle_spawn_points"] as const) {
        const points = comp[key];
        if (points !== undefined && (!Array.isArray(points) || !points.every((point) => {
          if (!point || typeof point !== "object") return false;
          const item = point as Record<string, unknown>;
          return typeof item.name === "string" && Boolean(item.name.trim()) && Array.isArray(item.position) && item.position.length === 3 && item.position.every((n) => typeof n === "number" && Number.isFinite(n)) && (item.yaw_degrees === undefined || (typeof item.yaw_degrees === "number" && Number.isFinite(item.yaw_degrees)));
        }))) schemaError(`composition.${key} contains an invalid spawn point`, candidate);
      }
      if (comp.lighting !== undefined) {
        if (!comp.lighting || typeof comp.lighting !== "object" || Array.isArray(comp.lighting)) schemaError("composition.lighting must be an object", candidate);
        const lighting = comp.lighting as Record<string, unknown>;
        for (const key of ["key_color", "ambient_color"] as const) if (lighting[key] !== undefined && (typeof lighting[key] !== "string" || !/^#[0-9a-f]{6}$/i.test(lighting[key] as string))) schemaError(`composition.lighting.${key} must be a #RRGGBB color`, candidate);
        if (lighting.key_intensity !== undefined && (typeof lighting.key_intensity !== "number" || !Number.isFinite(lighting.key_intensity) || lighting.key_intensity < 0)) schemaError("composition.lighting.key_intensity must be a non-negative finite number", candidate);
      }
      if (comp.bounds !== undefined) {
        const bounds = comp.bounds as Record<string, unknown>;
        const validTuple = (v: unknown) => Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === "number" && Number.isFinite(n));
        if (!bounds || typeof bounds !== "object" || !validTuple(bounds.min) || !validTuple(bounds.max)) schemaError("composition.bounds requires finite min/max tuples", candidate);
        for (let i = 0; i < 3; i++) if ((bounds.min as number[])[i] >= (bounds.max as number[])[i]) schemaError("composition.bounds min must be lower than max", candidate);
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
      ...(row.parts !== undefined ? { parts: row.parts as AssetRecord["parts"] } : {}),
      ...(row.required_textures !== undefined ? { required_textures: row.required_textures as string[] } : {}),
      ...(row.controls !== undefined ? { controls: row.controls as AssetRecord["controls"] } : {}),
      ...(row.composition !== undefined ? { composition: row.composition as AssetRecord["composition"] } : {}),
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
