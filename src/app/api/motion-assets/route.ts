import { mkdir, readFile, writeFile } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ROOT = process.cwd();
const PUBLIC = join(ROOT, "public", "motion");
const AUDIO_DIR = join(PUBLIC, "audio");
const VOICE_DIR = join(PUBLIC, "voice");
const AUDIO_MAP = join(PUBLIC, "audio-map.json");
const VOICE_INDEX = join(PUBLIC, "voice", "index.json");
const PHYSICS = join(PUBLIC, "physics.json");

const AUDIO_EXT: Record<string, string> = {
  "audio/mpeg": ".mp3",
  "audio/mp3": ".mp3",
  "audio/ogg": ".ogg",
  "audio/wav": ".wav",
  "audio/x-wav": ".wav",
  "audio/mp4": ".m4a",
  "audio/aac": ".aac",
  "audio/webm": ".webm",
};
const MAX_AUDIO_BYTES = 25 * 1024 * 1024;

async function readJson(path: string): Promise<Record<string, unknown>> {
  try {
    const raw = await readFile(path, "utf8");
    const data = JSON.parse(raw) as unknown;
    return data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

async function writeJson(path: string, data: unknown) {
  await mkdir(resolve(path, ".."), { recursive: true });
  await writeFile(path, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

/** اسم ملف آمن: يحفظ العربية والإنجليزية والأرقام والشرطات فقط. */
function safeName(name: string, fallback: string) {
  const base = name
    .normalize("NFC")
    .replace(/\.[^.]+$/, "")
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[.-]+|[.-]+$/g, "")
    .slice(0, 64);
  return base || fallback;
}

function inside(dir: string, path: string) {
  const root = dir.endsWith(sep) ? dir : `${dir}${sep}`;
  return path.startsWith(root);
}

export async function GET() {
  return NextResponse.json({
    audioDir: "public/motion/audio",
    voiceDir: "public/motion/voice",
    audioMap: await readJson(AUDIO_MAP),
    voiceIndex: await readJson(VOICE_INDEX),
    physics: await readJson(PHYSICS),
  });
}

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  if (!form) {
    return NextResponse.json({ ok: false, error: "تعذّر قراءة الطلب." }, { status: 400 });
  }
  const kind = String(form.get("kind") ?? "");

  try {
    if (kind === "sfx" || kind === "music" || kind === "voice") {
      const file = form.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json({ ok: false, error: "لم يصل ملف صوتي." }, { status: 400 });
      }
      if (file.size > MAX_AUDIO_BYTES) {
        return NextResponse.json(
          { ok: false, error: "حجم الملف أكبر من 25 م.ب. اختصر المقطع أو صدّره mp3." },
          { status: 413 },
        );
      }
      const ext = AUDIO_EXT[file.type] ?? extname(file.name).toLowerCase();
      if (![".mp3", ".ogg", ".wav", ".m4a", ".aac", ".webm"].includes(ext)) {
        return NextResponse.json(
          { ok: false, error: "الصيغة غير مدعومة. استخدم mp3 أو ogg أو wav أو m4a." },
          { status: 415 },
        );
      }
      const bytes = Buffer.from(await file.arrayBuffer());

      if (kind === "voice") {
        const character = safeName(String(form.get("character") ?? ""), "voice");
        const slot = safeName(String(form.get("slot") ?? ""), "greeting");
        const dir = join(VOICE_DIR, character);
        await mkdir(dir, { recursive: true });
        const name = `${slot}${ext}`;
        await writeFile(join(dir, name), bytes);
        const index = (await readJson(VOICE_INDEX)) as Record<string, Record<string, string>>;
        index[character] = { ...(index[character] ?? {}), [slot]: `/motion/voice/${character}/${name}` };
        await writeJson(VOICE_INDEX, index);
        return NextResponse.json({ ok: true, url: index[character][slot], bytes: file.size });
      }

      const key = safeName(String(form.get("key") ?? ""), "sound");
      await mkdir(AUDIO_DIR, { recursive: true });
      const name = `${key}${ext}`;
      await writeFile(join(AUDIO_DIR, name), bytes);
      const map = (await readJson(AUDIO_MAP)) as Record<string, string>;
      map[key] = `/motion/audio/${name}`;
      await writeJson(AUDIO_MAP, map);
      return NextResponse.json({ ok: true, url: map[key], bytes: file.size });
    }

    if (kind === "physics") {
      const file = form.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json({ ok: false, error: "لم يصل ملف فيزياء." }, { status: 400 });
      }
      const raw = await file.text();
      const parsed = JSON.parse(raw) as unknown;
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return NextResponse.json({ ok: false, error: "ملف الفيزياء يجب أن يكون كائن JSON." }, { status: 400 });
      }
      await writeJson(PHYSICS, parsed);
      return NextResponse.json({ ok: true, physics: parsed });
    }

    if (kind === "reset-sound") {
      const key = String(form.get("key") ?? "");
      const map = (await readJson(AUDIO_MAP)) as Record<string, string>;
      const url = map[key];
      delete map[key];
      await writeJson(AUDIO_MAP, map);
      // حذف الملف المرفوع إن كان داخل مجلد الأصوات
      if (url) {
        const path = join(ROOT, "public", url.replace(/^\//, ""));
        if (inside(AUDIO_DIR, path)) {
          await writeFile(path, "").catch(() => {});
        }
      }
      return NextResponse.json({ ok: true });
    }

    if (kind === "reset-voice") {
      const character = safeName(String(form.get("character") ?? ""), "");
      const slot = safeName(String(form.get("slot") ?? ""), "");
      const index = (await readJson(VOICE_INDEX)) as Record<string, Record<string, string>>;
      if (index[character]) {
        delete index[character][slot];
        if (Object.keys(index[character]).length === 0) delete index[character];
      }
      await writeJson(VOICE_INDEX, index);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: false, error: "نوع العملية غير معروف." }, { status: 400 });
  } catch {
    return NextResponse.json(
      { ok: false, error: "تعذّر الحفظ على القرص. الملف كبير أو النظام للقراءة فقط." },
      { status: 500 },
    );
  }
}
