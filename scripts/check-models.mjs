#!/usr/bin/env node
/**
 * Structural QA for every glTF/GLB in the Rakan asset folders.
 * No dependencies, no network. Reports failures and engine-stripping warnings.
 *
 *   node scripts/check-models.mjs
 */
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCAN_DIRS = [
  "public/assets/characters",
  "public/assets/environments",
  "public/assets/props",
  "public/assets/vehicles",
  "public/models",
];
const BYTES = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

async function listModels(dir) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const found = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await listModels(full)));
    else if (/\.(gltf|glb)$/i.test(entry.name)) found.push(full);
  }
  return found;
}

// Byte size of one accessor element, including glTF's matrix column padding.
function elementSize(componentType, type) {
  const bytes = BYTES[componentType];
  const count = COMPONENTS[type];
  if (!bytes || !count) return null;
  const rows = type === "MAT2" ? 2 : type === "MAT3" ? 3 : type === "MAT4" ? 4 : 0;
  if (rows) return Math.ceil((rows * bytes) / 4) * 4 * rows;
  return bytes * count;
}

// Reads a GLB's JSON chunk or parses a .gltf document.
async function loadModel(file) {
  const bytes = await readFile(file);
  if (path.extname(file).toLowerCase() !== ".glb") {
    return { json: JSON.parse(bytes.toString("utf8")), glb: false, binLength: 0 };
  }
  if (bytes.length < 12 || bytes.toString("ascii", 0, 4) !== "glTF") {
    throw new Error("not a GLB: bad magic");
  }
  const version = bytes.readUInt32LE(4);
  if (version !== 2) throw new Error(`GLB version ${version}, expected 2`);
  const declared = bytes.readUInt32LE(8);
  let offset = 12;
  let json = null;
  let binLength = 0;
  while (offset + 8 <= bytes.length) {
    const length = bytes.readUInt32LE(offset);
    const type = bytes.toString("ascii", offset + 4, offset + 8);
    const start = offset + 8;
    if (start + length > bytes.length) throw new Error("GLB chunk overruns file");
    if (type === "JSON" && !json) {
      json = JSON.parse(bytes.toString("utf8", start, start + length));
    } else if (type === "BIN\u0000" && !binLength) {
      binLength = length;
    }
    offset = start + length;
  }
  if (!json) throw new Error("GLB has no JSON chunk");
  if (declared > bytes.length) throw new Error("GLB length header exceeds file");
  return { json, glb: true, binLength };
}

async function checkModel(file, rel, loaded) {
  const { json, glb, binLength } = loaded;
  const dir = path.dirname(file);
  const failures = [];
  const warnings = [];
  const fail = (message) => failures.push(message);

  // 2. Buffers: data URIs and the GLB BIN chunk are fine; relative URIs must exist.
  const buffers = Array.isArray(json.buffers) ? json.buffers : [];
  const bufferSizes = [];
  for (let i = 0; i < buffers.length; i += 1) {
    const buffer = buffers[i] ?? {};
    bufferSizes[i] = Number(buffer.byteLength);
    if (!Number.isFinite(bufferSizes[i]) || bufferSizes[i] < 0) {
      fail(`buffers[${i}] has no valid byteLength`);
      continue;
    }
    if (typeof buffer.uri === "string" && buffer.uri.length > 0) {
      if (/^data:/i.test(buffer.uri)) continue;
      if (/^[a-z][a-z0-9+.-]*:/i.test(buffer.uri)) {
        fail(`buffers[${i}] uses unsupported external URI "${buffer.uri.slice(0, 40)}"`);
        continue;
      }
      let target;
      try {
        target = path.resolve(dir, decodeURIComponent(buffer.uri));
      } catch {
        target = path.resolve(dir, buffer.uri);
      }
      try {
        if (!(await stat(target)).isFile()) throw new Error();
      } catch {
        fail(`buffers[${i}] missing file ${path.relative(root, target)}`);
      }
    } else if (!glb || i !== 0) {
      fail(`buffers[${i}] has no uri and is not the GLB BIN buffer`);
    } else if (binLength === 0) {
      fail("buffer 0 has no uri but the GLB has no BIN chunk");
    } else if (bufferSizes[i] > binLength) {
      fail(`buffer 0 byteLength ${bufferSizes[i]} exceeds BIN chunk ${binLength}`);
    }
  }

  // 3. Images: data and bufferView images are embedded; relative paths must exist.
  const images = Array.isArray(json.images) ? json.images : [];
  for (let i = 0; i < images.length; i += 1) {
    const uri = images[i]?.uri;
    if (typeof uri !== "string" || uri.length === 0) continue;
    if (/^data:/i.test(uri)) continue;
    if (/^[a-z][a-z0-9+.-]*:/i.test(uri)) {
      fail(`images[${i}] uses unsupported external URI "${uri.slice(0, 40)}"`);
      continue;
    }
    let target;
    try {
      target = path.resolve(dir, decodeURIComponent(uri));
    } catch {
      target = path.resolve(dir, uri);
    }
    try {
      if (!(await stat(target)).isFile()) throw new Error();
    } catch {
      fail(`images[${i}] missing file ${path.relative(root, target)}`);
    }
  }

  // 4. BufferViews and accessors must stay inside their buffer's byteLength.
  const bufferViews = Array.isArray(json.bufferViews) ? json.bufferViews : [];
  let firstBoundsError = null;
  for (let i = 0; i < bufferViews.length && !firstBoundsError; i += 1) {
    const view = bufferViews[i] ?? {};
    const buffer = bufferViews[i]?.buffer;
    const size = bufferSizes[buffer];
    if (!Number.isInteger(buffer) || size === undefined) {
      firstBoundsError = `bufferViews[${i}] references missing buffer ${buffer}`;
      break;
    }
    const start = Number(view.byteOffset ?? 0);
    const length = Number(view.byteLength ?? 0);
    if (!Number.isFinite(start) || !Number.isFinite(length) || start < 0 || length < 0) {
      firstBoundsError = `bufferViews[${i}] has invalid offset/length`;
    } else if (start + length > size) {
      firstBoundsError = `bufferViews[${i}] ends at ${start + length} > buffer ${size}`;
    }
  }
  const accessors = Array.isArray(json.accessors) ? json.accessors : [];
  for (let i = 0; i < accessors.length && !firstBoundsError; i += 1) {
    const accessor = accessors[i] ?? {};
    const viewIndex = accessor.bufferView;
    if (viewIndex === undefined) continue; // zero-filled accessor
    const view = bufferViews[viewIndex];
    if (!view) {
      firstBoundsError = `accessors[${i}] references missing bufferView ${viewIndex}`;
      break;
    }
    const size = elementSize(accessor.componentType, accessor.type);
    const count = Number(accessor.count);
    if (size === null) {
      firstBoundsError = `accessors[${i}] has unknown componentType/type`;
      break;
    }
    if (!Number.isInteger(count) || count < 0) {
      firstBoundsError = `accessors[${i}] has invalid count`;
      break;
    }
    const stride = Number(view.byteStride ?? 0) || size;
    const start = Number(accessor.byteOffset ?? 0);
    const length = Number(view.byteLength ?? 0);
    const end = start + stride * Math.max(count - 1, 0) + size;
    if (!Number.isFinite(start) || start < 0 || end > length) {
      firstBoundsError = `accessors[${i}] ends at ${end} > bufferView ${length}`;
    }
  }
  if (firstBoundsError) fail(firstBoundsError);

  // 5. Skins: joint indices must be real, unique nodes.
  const nodes = Array.isArray(json.nodes) ? json.nodes : [];
  const skins = Array.isArray(json.skins) ? json.skins : [];
  const boneNames = new Map();
  const jointCounts = [];
  for (let i = 0; i < skins.length; i += 1) {
    const joints = skins[i]?.joints;
    if (!Array.isArray(joints)) {
      fail(`skins[${i}] has no joints array`);
      jointCounts.push(0);
      continue;
    }
    jointCounts.push(joints.length);
    const seen = new Set();
    for (const joint of joints) {
      if (!Number.isInteger(joint) || joint < 0 || joint >= nodes.length) {
        fail(`skins[${i}] joint ${joint} is not a node`);
        continue;
      }
      if (seen.has(joint)) fail(`skins[${i}] repeats joint ${joint}`);
      seen.add(joint);
      const name = nodes[joint]?.name;
      if (typeof name === "string" && name.length > 0) {
        boneNames.set(name, (boneNames.get(name) ?? 0) + 1);
      }
    }
  }

  // 6. Animations: names plus duration when the input accessor carries max.
  const animations = Array.isArray(json.animations) ? json.animations : [];
  const animInfo = animations.map((animation, i) => {
    const parts = [];
    for (const sampler of animation?.samplers ?? []) {
      const input = accessors[sampler?.input];
      if (input && Array.isArray(input.max) && Number.isFinite(input.max[0])) {
        parts.push(input.max[0]);
      }
    }
    return `${animation?.name || `anim${i}`} ${parts.length ? `${Math.max(...parts).toFixed(2)}s` : "?"}`;
  });

  // 7. Approximate height from the union of POSITION min/max bounds.
  let minY = Infinity;
  let maxY = -Infinity;
  const meshes = Array.isArray(json.meshes) ? json.meshes : [];
  for (const mesh of meshes) {
    for (const primitive of mesh?.primitives ?? []) {
      const accessor = accessors[primitive?.attributes?.POSITION];
      if (!accessor || !Array.isArray(accessor.min) || !Array.isArray(accessor.max)) continue;
      if (Number.isFinite(accessor.min[1])) minY = Math.min(minY, accessor.min[1]);
      if (Number.isFinite(accessor.max[1])) maxY = Math.max(maxY, accessor.max[1]);
    }
  }
  const height = Number.isFinite(minY) && Number.isFinite(maxY) ? maxY - minY : null;
  if (/(^|\/)characters(\/|$)/.test(rel) && height !== null) {
    if (height < 1.2 || height > 2.5) {
      warnings.push(`height ${height.toFixed(2)}m outside 1.2-2.5m for a character`);
    }
  }

  // 8. Duplicate bone names only (mesh node names may legitimately repeat).
  const duplicateBones = [...boneNames.entries()].filter(([, count]) => count > 1);
  for (const [name, count] of duplicateBones) {
    warnings.push(`duplicate bone name "${name}" x${count}`);
  }

  // 9. Cameras and lights are stripped by the engine, so surface them.
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i] ?? {};
    if (node.camera !== undefined) {
      warnings.push(`node ${i} "${node.name ?? ""}" carries a camera (stripped)`);
    }
    if (node.extensions?.KHR_lights_punctual) {
      warnings.push(`node ${i} "${node.name ?? ""}" carries a light (stripped)`);
    }
  }

  return {
    failures,
    warnings,
    meshes: meshes.length,
    skins: skins.length,
    joints: jointCounts.join("/") || "0",
    animations: animations.length,
    animInfo,
    height,
    bytes: 0, // filled by caller
  };
}

// Formats bytes for the table.
function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)}KB`;
  return `${bytes}B`;
}

function pad(text, width) {
  return String(text).padEnd(width);
}

const files = [];
for (const dir of SCAN_DIRS) files.push(...(await listModels(path.join(root, dir))));
files.sort();

const results = [];
for (const file of files) {
  const rel = path.relative(root, file);
  const kind = path.extname(file).slice(1).toLowerCase();
  const size = (await stat(file)).size;
  let result;
  try {
    result = await checkModel(file, rel, await loadModel(file));
  } catch (error) {
    result = { failures: [error.message], warnings: [], meshes: 0, skins: 0, joints: "0", animations: 0, animInfo: [], height: null };
  }
  result.bytes = size;
  result.rel = rel;
  result.kind = kind;
  results.push(result);
}

const headers = ["file", "kind", "meshes/skins/anim", "joints", "height", "bytes", "status"];
const rows = results.map((r) => [
  r.rel,
  r.kind,
  `${r.meshes}/${r.skins}/${r.animations}`,
  r.joints,
  r.height === null ? "?" : `${r.height.toFixed(2)}m`,
  formatBytes(r.bytes),
  r.failures.length ? "FAIL" : r.warnings.length ? `warn(${r.warnings.length})` : "ok",
]);
const widths = headers.map((header, i) => Math.max(header.length, ...rows.map((row) => row[i].length)));
const formatRow = (row) => row.map((cell, i) => pad(cell, widths[i])).join("  ");
console.log(formatRow(headers));
console.log(widths.map((width) => "-".repeat(width)).join("  "));
for (const row of rows) console.log(formatRow(row));

const failureCount = results.reduce((sum, r) => sum + r.failures.length, 0);
const warningCount = results.reduce((sum, r) => sum + r.warnings.length, 0);
if (failureCount || warningCount) console.log("");
for (const r of results) {
  for (const failure of r.failures) console.log(`FAIL  ${r.rel}: ${failure}`);
  for (const warning of r.warnings) console.log(`WARN  ${r.rel}: ${warning}`);
  if (r.animInfo.length) {
    const shown = r.animInfo.slice(0, 4).join(", ") + (r.animInfo.length > 4 ? ` +${r.animInfo.length - 4}` : "");
    console.log(`INFO  ${r.rel}: animations ${shown}`);
  }
}

console.log("");
console.log(
  `${failureCount === 0 ? "PASS" : "FAIL"}  ${results.length} model(s), ` +
    `${failureCount} failure(s), ${warningCount} warning(s)`,
);
process.exit(failureCount === 0 ? 0 : 1);
