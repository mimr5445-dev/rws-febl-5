/**
 * Shared rules for the cloud asset library (used by both browser and server).
 * The server re-validates everything; the browser uses these only for early feedback.
 */
export type LibraryKind = "model" | "sound";

export interface LibraryAsset {
  id: number;
  kind: LibraryKind;
  name: string;
  fileName: string;
  contentType: string;
  bytes: number;
  slotKey: string | null;
  createdAt: string;
  url: string;
}

export const CONTENT_TYPES: Record<string, string> = {
  glb: "model/gltf-binary",
  gltf: "model/gltf+json",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  ogg: "audio/ogg",
  wav: "audio/wav",
};

export const KIND_EXTENSIONS: Record<LibraryKind, string[]> = {
  model: ["glb", "gltf"],
  sound: ["mp3", "m4a", "ogg", "wav"],
};

export const MAX_BYTES: Record<LibraryKind, number> = {
  model: 60 * 1024 * 1024,
  sound: 25 * 1024 * 1024,
};

export const KIND_FOLDER: Record<LibraryKind, string> = { model: "models", sound: "sounds" };

export function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  return dot === -1 ? "" : fileName.slice(dot + 1).toLowerCase();
}

export function kindForExtension(ext: string): LibraryKind | null {
  if (KIND_EXTENSIONS.model.includes(ext)) return "model";
  if (KIND_EXTENSIONS.sound.includes(ext)) return "sound";
  return null;
}

const PATHNAME = /^library\/(models|sounds)\/[A-Za-z0-9_-]{1,140}\.([a-z0-9]{2,4})$/;

/** Validates a storage pathname and returns the rule that applies to it, or null. */
export function uploadRule(pathname: unknown) {
  if (typeof pathname !== "string") return null;
  const match = PATHNAME.exec(pathname);
  if (!match) return null;
  const [, folder, ext] = match;
  const kind = kindForExtension(ext);
  if (!kind || KIND_FOLDER[kind] !== folder) return null;
  return { kind, ext, contentType: CONTENT_TYPES[ext], maxBytes: MAX_BYTES[kind] };
}

/** Builds a safe storage pathname from a user file name. */
export function storagePathname(kind: LibraryKind, fileName: string): string {
  const ext = extensionOf(fileName);
  const base = fileName
    .slice(0, fileName.length - ext.length - 1)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `library/${KIND_FOLDER[kind]}/${base || "asset"}.${ext}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
