import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, normalize, sep } from "node:path";

/**
 * يحفظ الملف الذي اختاره صاحب المشروع من معرض الهاتف داخل المستودع نفسه:
 * الشخصيات والمباني في `public/models/…`، والأصوات في `public/audio/…`.
 *
 * يُستدعى من صفحة «تركيب الأرضية» التي تُفتح من تبويب «الأصول» في الاستوديو.
 * الكتابة محدودة بهذين المجلدين وبتلك الامتدادات، فلا يصل الملف إلى ملفات الشيفرة.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED = new Set([".glb", ".gltf", ".mp3", ".m4a", ".ogg", ".wav", ".webm"]);
const ROOTS = new Set(["models", "audio"]);
const MAX_BYTES = 40 * 1024 * 1024;

export async function POST(request: Request) {
  const url = new URL(request.url);
  const kind = url.searchParams.get("kind") ?? "models";
  const rawName = url.searchParams.get("name") ?? "";
  const sub = (url.searchParams.get("dir") ?? "characters").replace(/[^a-z0-9_-]/gi, "");

  if (!ROOTS.has(kind)) {
    return Response.json({ ok: false, error: "المجلد المسموح: models أو audio فقط." }, { status: 400 });
  }
  const name = rawName.replace(/[^a-zA-Z0-9._\u0600-\u06FF-]/g, "").slice(-90);
  const ext = name.slice(name.lastIndexOf(".")).toLowerCase();
  if (!name || !ALLOWED.has(ext)) {
    return Response.json({ ok: false, error: `الامتداد غير مدعوم. المسموح: ${[...ALLOWED].join(", ")}` }, { status: 400 });
  }

  const rel = normalize(join(kind, sub, name)).replaceAll(sep, "/");
  if (rel.split("/").includes("..") || !rel.startsWith(`${kind}/`)) {
    return Response.json({ ok: false, error: "مسار غير مسموح." }, { status: 400 });
  }

  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MAX_BYTES) {
    return Response.json({ ok: false, error: "الملف أكبر من 40 م.ب." }, { status: 413 });
  }
  const body = await request.arrayBuffer().catch(() => null);
  if (!body || body.byteLength === 0) {
    return Response.json({ ok: false, error: "لم يصل أي ملف." }, { status: 400 });
  }
  if (body.byteLength > MAX_BYTES) {
    return Response.json({ ok: false, error: "الملف أكبر من 40 م.ب." }, { status: 413 });
  }

  const target = join(process.cwd(), "public", rel);
  try {
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, Buffer.from(body));
  } catch {
    return Response.json(
      { ok: false, error: "الخادم لا يسمح بالكتابة هنا (نشر للقراءة فقط). استخدم المستودع أو تبويب الأصول داخل المتصفح." },
      { status: 500 },
    );
  }

  return Response.json({ ok: true, path: `/${rel}`, bytes: body.byteLength });
}
