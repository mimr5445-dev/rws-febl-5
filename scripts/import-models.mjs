/**
 * يستورد نماذج الشخصيات الحقيقية إلى `public/assets/characters/`.
 *
 *   node scripts/import-models.mjs
 *
 * المصادر (للقراءة فقط، لا تُعدَّل):
 *   /storage/emulated/0/Download/New Project 5 (2).gltf   كوزمو: 8 شبكات + 8 جلود + 8 صور مدمجة
 *   public/models/new-project.gltf                        الإنسان: شبكة واحدة + جلد + حركة 19.87 ث
 *
 * الناتج:
 *   characters/_shared/cozmo/geometry.bin + 8 صور PNG
 *   characters/<id>/model.gltf                                   9 نسخ من كوزمو
 *   characters/_shared/human/geometry.bin
 *   characters/prisma_human/model.gltf                           الإنسان بعد حذف الكاميرا والضوء
 *
 * السكربت عديم الاعتماديات، قابل لإعادة التشغيل، ويتحقق من كل ملف يكتبه.
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const COZMO_SRC = "/storage/emulated/0/Download/New Project 5 (2).gltf";
const HUMAN_SRC = path.join(ROOT, "public/models/new-project.gltf");
const CHARACTERS = path.join(ROOT, "public/assets/characters");
const SHARED_COZMO = path.join(CHARACTERS, "_shared/cozmo");
const SHARED_HUMAN = path.join(CHARACTERS, "_shared/human");

const COZMO_REL_BIN = "../../_shared/cozmo/geometry.bin";
const COZMO_REL_IMG = "../../_shared/cozmo/";
const HUMAN_REL_BIN = "../../_shared/human/geometry.bin";

/** ترتيب مواد كوزمو: بنطال، قميص، حذاء/جوارب، هودي، شعر، عيون، شعر (مكرر)، جسم، ثم معامل البناء. */
const PALETTE_KEYS = ["trousers", "shirt", "sneakers", "hoodie", "hair", "eyes", "hair", "body"];

const VARIANTS = [
  { id: "rashid", colors: "4a5138 5c6346 3a2f24 525a3c 241d17 2b2b2b c9a07a", build: 1.0 },
  { id: "fares", colors: "2e3a4f 8f9aa8 23262b 34425a 1c1a19 20242a b98a63", build: 1.03 },
  { id: "tariq", colors: "2a2a2e 6e2f2f 161618 333338 121212 1c1c1c a97754", build: 0.98 },
  { id: "sniper", colors: "33452f 46523a 2b241c 3c4f37 2b2119 25301f b0805a", build: 0.97 },
  { id: "medic", colors: "dfe6e8 d8e4e4 cfd6d8 e8eef0 3a2a1e 2a6f6f c99a74", build: 0.94 },
  { id: "pilot", colors: "b9a37c d8c9a8 4a3a2a 8a744f 241a12 33291f b9825a", build: 1.01 },
  { id: "general", colors: "26314a b9a06a 1b1d22 2f3b55 6b6b6b 1f232b a97b55", build: 0.96 },
  { id: "dania", colors: "6a2f3a e3d6c8 3a2a2e 7a3a46 2a1a16 2e2024 cf9f78", build: 0.93 },
  { id: "salim", colors: "c9b48f efe7d6 6a5a44 b69f78 d8d2c8 3a3026 b98a62", build: 0.95 },
];

const COMPONENT_BYTES = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const TYPE_PARTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

const failures = [];
const rows = [];

function fail(message) {
  failures.push(message);
  console.error(`FAIL ${message}`);
}

function readJson(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function decodeDataUri(uri) {
  if (typeof uri !== "string") throw new Error("missing data URI");
  const match = /^data:([^;,]*)(;base64)?,(.*)$/s.exec(uri);
  if (!match) throw new Error(`not a data URI: ${uri.slice(0, 40)}`);
  return match[2] ? Buffer.from(match[3], "base64") : Buffer.from(decodeURIComponent(match[3]), "binary");
}

function sanitizeName(name) {
  const safe = String(name)
    .toLowerCase()
    .replace(/[^a-z0-9_.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+/, "");
  if (!safe || safe === "." || safe === "..") throw new Error(`bad image name: ${name}`);
  return safe.endsWith(".png") ? safe : `${safe}.png`;
}

/**
 * يدمج كل المخازن التي تشير إليها bufferViews في ملف واحد، ويحوّل كل
 * bufferView إلى buffer: 0 مع byteOffset مصحّح، ويُبقي المخازن غير
 * المستخدمة خارج الملف.
 */
function mergeGeometry(doc, binUri) {
  const used = new Set(doc.bufferViews.map((view) => view.buffer));
  const chunks = [];
  const bases = new Map();
  let length = 0;

  for (let index = 0; index < doc.buffers.length; index += 1) {
    if (!used.has(index)) continue;
    const source = doc.buffers[index];
    const bytes = decodeDataUri(source.uri);
    if (bytes.length !== source.byteLength) {
      throw new Error(`buffer ${index}: ${bytes.length} bytes decoded, byteLength says ${source.byteLength}`);
    }
    const pad = (4 - (length % 4)) % 4;
    if (pad) {
      chunks.push(Buffer.alloc(pad));
      length += pad;
    }
    bases.set(index, length);
    chunks.push(bytes);
    length += bytes.length;
  }

  for (const view of doc.bufferViews) {
    if (!bases.has(view.buffer)) throw new Error(`bufferView references missing buffer ${view.buffer}`);
    view.byteOffset = bases.get(view.buffer) + (view.byteOffset ?? 0);
    view.buffer = 0;
  }

  doc.buffers = [{ uri: binUri, byteLength: length }];
  return Buffer.concat(chunks, length);
}

/** يحوّل data URIs إلى ملفات PNG حقيقية بجانب geometry.bin. */
function extractImages(doc, dir, relPrefix) {
  const seen = new Map();
  doc.images.forEach((image, index) => {
    if (typeof image.uri !== "string" || !image.uri.startsWith("data:")) {
      throw new Error(`image ${index} is not an embedded data URI`);
    }
    const bytes = decodeDataUri(image.uri);
    if (bytes.length < 8 || bytes.subarray(0, 8).toString("binary") !== "\x89PNG\r\n\x1a\n") {
      throw new Error(`image ${index} is not a PNG`);
    }
    const file = sanitizeName(image.name ?? `image-${index}`);
    const previous = seen.get(file);
    if (previous && !previous.equals(bytes)) throw new Error(`image name collision: ${file}`);
    seen.set(file, bytes);
    writeFileSync(path.join(dir, file), bytes);
    delete image.bufferView;
    image.uri = `${relPrefix}${file}`;
  });
  return [...seen.keys()];
}

/* ------------------------------------------------------------------ */
/* كوزمو: ملف مشترك واحد + تسع نسخ ملوّنة                                 */
/* ------------------------------------------------------------------ */

function buildCozmo() {
  const sourceFile = COZMO_SRC;
  if (!existsSync(sourceFile)) throw new Error(`missing source: ${sourceFile}`);
  const source = readJson(sourceFile);

  if (source.buffers.length !== 136) fail(`cozmo: expected 136 buffers, found ${source.buffers.length}`);
  if (source.images.length !== 8) fail(`cozmo: expected 8 images, found ${source.images.length}`);
  if (source.materials.length !== 8) fail(`cozmo: expected 8 materials, found ${source.materials.length}`);

  mkdirSync(SHARED_COZMO, { recursive: true });
  const shared = cloneJson(source);
  const bin = mergeGeometry(shared, "../../_shared/cozmo/geometry.bin");
  writeFileSync(path.join(SHARED_COZMO, "geometry.bin"), bin);
  const imageFiles = extractImages(shared, SHARED_COZMO, COZMO_REL_IMG);

  for (const variant of VARIANTS) {
    const colors = variant.colors.split(/\s+/);
    if (colors.length !== PALETTE_KEYS.length) throw new Error(`${variant.id}: need 7 colors`);
    const doc = cloneJson(shared);
    doc.buffers = [{ uri: COZMO_REL_BIN, byteLength: bin.length }];

    const tints = colors.map((hex) => {
      if (!/^[0-9a-f]{6}$/i.test(hex)) throw new Error(`${variant.id}: bad hex ${hex}`);
      return [
        parseInt(hex.slice(0, 2), 16) / 255,
        parseInt(hex.slice(2, 4), 16) / 255,
        parseInt(hex.slice(4, 6), 16) / 255,
        1,
      ];
    });

    doc.materials.forEach((material, index) => {
      material.pbrMetallicRoughness ??= {};
      material.pbrMetallicRoughness.baseColorFactor = tints[index];
      material.alphaMode = material.alphaMode ?? undefined;
    });

    const root = doc.nodes.find((node) => node.name === "Cozmo");
    if (!root) throw new Error("cozmo root node missing");
    root.scale = [variant.build, 1, variant.build];

    const dir = path.join(CHARACTERS, variant.id);
    mkdirSync(dir, { recursive: true });
    const file = path.join(dir, "model.gltf");
    writeFileSync(file, `${JSON.stringify(doc)}\n`);

    const stats = verifyGltf(file, {
      label: variant.id,
      meshes: 8,
      skins: 8,
      joints: 31,
      channels: 40,
      images: 8,
      heightRange: [1.7, 2.0],
      tinted: true,
      root: "Cozmo",
    });
    if (stats) {
      rows.push({
        id: variant.id,
        bytes: statSync(file).size,
        meshes: stats.meshes,
        skins: stats.skins,
        animation: `${stats.animation} ${stats.duration.toFixed(2)}s`,
        height: stats.height,
        ok: stats.ok,
      });
    }
  }

  return { bin, imageFiles };
}

/* ------------------------------------------------------------------ */
/* الإنسان: حذف الكاميرا والضوء وبقايا Default الفارغة                    */
/* ------------------------------------------------------------------ */

function stripCamerasAndLights(doc) {
  const doomed = new Set();
  doc.nodes.forEach((node, index) => {
    if (node.camera !== undefined) doomed.add(index);
    else if (node.extensions?.KHR_lights_punctual) doomed.add(index);
    else if (/^(camera|directional|default)$/i.test(node.name ?? "") && node.mesh === undefined && node.skin === undefined) {
      doomed.add(index);
    }
  });
  if (!doomed.size) return;

  const remap = new Map();
  const nodes = [];
  doc.nodes.forEach((node, index) => {
    if (doomed.has(index)) return;
    remap.set(index, nodes.length);
    nodes.push(node);
  });

  for (const node of nodes) {
    if (Array.isArray(node.children)) {
      node.children = node.children.filter((child) => !doomed.has(child)).map((child) => remap.get(child));
    }
  }
  for (const skin of doc.skins ?? []) {
    skin.joints = skin.joints.map((joint) => remap.get(joint));
    if (skin.skeleton !== undefined) skin.skeleton = remap.get(skin.skeleton);
  }
  for (const animation of doc.animations ?? []) {
    animation.channels = animation.channels.filter((channel) => !doomed.has(channel.target.node));
    for (const channel of animation.channels) channel.target.node = remap.get(channel.target.node);
  }
  for (const scene of doc.scenes ?? []) {
    scene.nodes = scene.nodes.filter((index) => !doomed.has(index)).map((index) => remap.get(index));
  }
  doc.nodes = nodes;

  const lightsLeft = nodes.some((node) => node.extensions?.KHR_lights_punctual);
  if (!lightsLeft && doc.extensions?.KHR_lights_punctual) {
    delete doc.extensions.KHR_lights_punctual;
    if (!Object.keys(doc.extensions).length) delete doc.extensions;
  }
  if (!lightsLeft && Array.isArray(doc.extensionsUsed)) {
    doc.extensionsUsed = doc.extensionsUsed.filter((name) => name !== "KHR_lights_punctual");
    if (!doc.extensionsUsed.length) delete doc.extensionsUsed;
  }
  return [...doomed];
}

function buildHuman() {
  if (!existsSync(HUMAN_SRC)) throw new Error(`missing source: ${HUMAN_SRC}`);
  const doc = readJson(HUMAN_SRC);
  const removed = stripCamerasAndLights(doc);
  const keptNodes = doc.nodes.length;

  mkdirSync(SHARED_HUMAN, { recursive: true });
  const bin = mergeGeometry(doc, "../../_shared/human/geometry.bin");
  writeFileSync(path.join(SHARED_HUMAN, "geometry.bin"), bin);

  const dir = path.join(CHARACTERS, "prisma_human");
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, "model.gltf");
  writeFileSync(file, `${JSON.stringify(doc)}\n`);

  const stats = verifyGltf(file, {
    label: "prisma_human",
    meshes: 1,
    skins: 1,
    joints: 31,
    channels: 40,
    heightRange: [1.7, 2.0],
    root: "Human",
    forbiddenNodes: ["Camera", "Directional"],
  });
  if (stats) {
    rows.push({
      id: "prisma_human",
      bytes: statSync(file).size,
      meshes: stats.meshes,
      skins: stats.skins,
      animation: `${stats.animation} ${stats.duration.toFixed(2)}s`,
      height: stats.height,
      ok: stats.ok,
    });
  }
  return { bin, removed, keptNodes };
}

/* ------------------------------------------------------------------ */
/* التحقق الذاتي                                                        */
/* ------------------------------------------------------------------ */

function verifyGltf(file, expected) {
  const problems = [];
  const check = (condition, message) => {
    if (!condition) problems.push(message);
  };

  let doc;
  try {
    doc = readJson(file);
  } catch (error) {
    fail(`${expected.label}: unreadable JSON (${error.message})`);
    return null;
  }

  const baseDir = path.dirname(file);
  const buffers = doc.buffers ?? [];
  check(buffers.length >= 1, "no buffers");
  buffers.forEach((buffer, index) => {
    if (typeof buffer.uri === "string" && !buffer.uri.startsWith("data:")) {
      const target = path.resolve(baseDir, decodeURIComponent(buffer.uri));
      check(existsSync(target), `buffer ${index} uri missing: ${buffer.uri}`);
      if (existsSync(target) && buffer.byteLength !== undefined) {
        check(statSync(target).size >= buffer.byteLength, `buffer ${index} file shorter than byteLength`);
      }
    }
  });

  (doc.images ?? []).forEach((image, index) => {
    if (typeof image.uri === "string" && !image.uri.startsWith("data:")) {
      const target = path.resolve(baseDir, decodeURIComponent(image.uri));
      check(existsSync(target), `image ${index} uri missing: ${image.uri}`);
    }
  });

  (doc.bufferViews ?? []).forEach((view, index) => {
    const buffer = buffers[view.buffer];
    check(Boolean(buffer), `bufferView ${index} has no buffer`);
    if (!buffer) return;
    const offset = view.byteOffset ?? 0;
    check(offset >= 0 && view.byteLength > 0, `bufferView ${index} bad length`);
    check(offset + view.byteLength <= buffer.byteLength, `bufferView ${index} overruns buffer`);
    check(offset % 4 === 0, `bufferView ${index} offset not 4-byte aligned`);
  });

  (doc.accessors ?? []).forEach((accessor, index) => {
    if (accessor.bufferView === undefined) return;
    const view = doc.bufferViews[accessor.bufferView];
    check(Boolean(view), `accessor ${index} missing bufferView`);
    if (!view) return;
    const componentBytes = COMPONENT_BYTES[accessor.componentType];
    const parts = TYPE_PARTS[accessor.type];
    check(Boolean(componentBytes && parts), `accessor ${index} unknown type`);
    if (!componentBytes || !parts) return;
    const elementBytes = componentBytes * parts;
    const stride = view.byteStride ?? elementBytes;
    const start = accessor.byteOffset ?? 0;
    const end = start + stride * (accessor.count - 1) + elementBytes;
    check(end <= view.byteLength, `accessor ${index} overruns bufferView (${end} > ${view.byteLength})`);
    check(start % componentBytes === 0, `accessor ${index} misaligned`);
  });

  const meshes = doc.meshes ?? [];
  check(meshes.length === expected.meshes, `meshes ${meshes.length} != ${expected.meshes}`);
  const skins = doc.skins ?? [];
  check(skins.length === expected.skins, `skins ${skins.length} != ${expected.skins}`);
  skins.forEach((skin, index) => {
    check(skin.joints.length === expected.joints, `skin ${index} joints ${skin.joints.length} != ${expected.joints}`);
    skin.joints.forEach((joint) => check(joint < doc.nodes.length, `skin ${index} joint ${joint} out of range`));
  });

  const animations = doc.animations ?? [];
  const animation = animations[0];
  check(animations.length === 1, `animations ${animations.length} != 1`);
  let duration = 0;
  if (animation) {
    check(animation.channels.length === expected.channels, `channels ${animation.channels.length} != ${expected.channels}`);
    for (const sampler of animation.samplers) {
      const input = doc.accessors[sampler.input];
      const value = input?.max?.[0] ?? 0;
      if (value > duration) duration = value;
    }
    animation.channels.forEach((channel) => {
      check(channel.target.node < doc.nodes.length, "animation targets missing node");
    });
  }

  (doc.skins ?? []).forEach((skin, index) => {
    if (skin.inverseBindMatrices !== undefined) {
      check(Boolean(doc.accessors[skin.inverseBindMatrices]), `skin ${index} inverseBindMatrices missing`);
    }
  });

  // الارتفاع من صناديق POSITION في وضع الربط، مضروبًا في مقياس الجذر على المحور y.
  let low = Infinity;
  let high = -Infinity;
  for (const mesh of meshes) {
    for (const primitive of mesh.primitives) {
      const accessor = doc.accessors[primitive.attributes?.POSITION];
      if (!accessor?.min || !accessor?.max) continue;
      low = Math.min(low, accessor.min[1]);
      high = Math.max(high, accessor.max[1]);
    }
  }
  const root = (doc.nodes ?? []).find((node) => node.name === expected.root);
  check(Boolean(root), `root node ${expected.root} missing`);
  const scaleY = root?.scale?.[1] ?? 1;
  const height = Number.isFinite(low) && Number.isFinite(high) ? (high - low) * scaleY : 0;
  check(height >= expected.heightRange[0] && height <= expected.heightRange[1], `height ${height.toFixed(3)} outside ${expected.heightRange.join("..")}`);

  for (const name of expected.forbiddenNodes ?? []) {
    check(!doc.nodes.some((node) => node.name === name), `node ${name} still present`);
  }

  if (expected.tinted) {
    (doc.materials ?? []).forEach((material, index) => {
      const factor = material.pbrMetallicRoughness?.baseColorFactor;
      check(Array.isArray(factor) && factor.length === 4 && factor[3] === 1, `material ${index} tint/alpha wrong`);
      check(Boolean(material.pbrMetallicRoughness?.baseColorTexture), `material ${index} lost baseColorTexture`);
    });
    const images = doc.images ?? [];
    check(images.length === expected.images, `images ${images.length} != ${expected.images}`);
    images.forEach((image, index) => check(!("bufferView" in image), `image ${index} still has bufferView`));
  }

  for (const scene of doc.scenes ?? []) {
    scene.nodes.forEach((index) => check(index < doc.nodes.length, `scene node ${index} out of range`));
  }

  const ok = problems.length === 0;
  for (const problem of problems) fail(`${expected.label}: ${problem}`);

  return {
    ok,
    meshes: meshes.length,
    skins: skins.length,
    animation: animation?.name ?? "(none)",
    duration,
    height: Number.isFinite(height) ? Number(height.toFixed(3)) : NaN,
  };
}

/* ------------------------------------------------------------------ */
/* التنفيذ                                                              */
/* ------------------------------------------------------------------ */

function printTable() {
  const headers = ["id", "bytes", "meshes", "skins", "animation", "height", "result"];
  const body = rows.map((row) => [
    row.id,
    String(row.bytes),
    String(row.meshes),
    String(row.skins),
    row.animation,
    Number.isFinite(row.height) ? row.height.toFixed(3) : "?",
    row.ok ? "OK" : "FAIL",
  ]);
  const widths = headers.map((header, index) =>
    Math.max(header.length, ...body.map((cells) => cells[index].length)),
  );
  const line = (cells) => cells.map((cell, index) => (index === cells.length - 1 ? cell : cell.padEnd(widths[index]))).join("  ");
  console.log(line(headers));
  console.log(widths.map((width) => "-".repeat(width)).join("  "));
  for (const cells of body) console.log(line(cells));
}

try {
  const cozmo = buildCozmo();
  const human = buildHuman();

  printTable();

  const variantBytes = rows.reduce((sum, row) => sum + row.bytes, 0);
  console.log("");
  console.log(`cozmo shared: geometry.bin ${statSync(path.join(SHARED_COZMO, "geometry.bin")).size} bytes + ${cozmo.imageFiles.length} png`);
  console.log(`human shared: geometry.bin ${statSync(path.join(SHARED_HUMAN, "geometry.bin")).size} bytes`);
  console.log(`variants: ${VARIANTS.length} x model.gltf, ${variantBytes} bytes total`);
  console.log(`human: removed ${human.removed?.length ?? 0} camera/light nodes, ${human.keptNodes} nodes kept`);
  console.log(failures.length ? `FAILED (${failures.length})` : "ALL OK");
} catch (error) {
  console.error(`FAIL ${error.stack ?? error.message}`);
  process.exitCode = 1;
}

if (failures.length) process.exitCode = 1;
