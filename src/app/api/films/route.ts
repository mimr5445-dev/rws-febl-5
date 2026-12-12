import { validateFilm } from "@/studio/model";
import {
  listSavedScripts,
  saveScript,
  updateSavedScript,
} from "@/lib/studio-queries";
export const dynamic = "force-dynamic";
export async function GET() {
  const all = await listSavedScripts();
  const films = all.flatMap((row) => {
    const parsed = validateFilm(row.script);
    return parsed.ok
      ? [
          {
            id: row.id,
            title: row.title,
            film: parsed.film,
            updatedAt: row.createdAt.toISOString(),
          },
        ]
      : [];
  });
  return Response.json({ films });
}
export async function POST(request: Request) {
  if (Number(request.headers.get("content-length")) > 260000)
    return Response.json({ error: "الملف كبير جدًا" }, { status: 413 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || !body.film)
    return Response.json({ error: "ملف المشروع مفقود" }, { status: 400 });
  const checked = validateFilm(JSON.stringify(body.film));
  if (!checked.ok)
    return Response.json({ error: checked.message }, { status: 422 });
  const serialized = JSON.stringify(checked.film);
  if (body.id != null && (!Number.isInteger(body.id) || body.id <= 0))
    return Response.json({ error: "معرّف غير صالح" }, { status: 400 });
  const row = body.id
    ? await updateSavedScript(body.id, checked.film.title, serialized)
    : await saveScript(checked.film.title, serialized);
  if (!row)
    return Response.json(
      { error: "لم يعد المشروع موجودًا. احفظ نسخة جديدة." },
      { status: 404 },
    );
  return Response.json({ id: row.id, updatedAt: row.createdAt.toISOString() });
}
