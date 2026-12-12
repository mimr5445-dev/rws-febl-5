import { validateScript } from "@/engine/validate";
import { listSavedScripts, saveScript } from "@/lib/studio-queries";
export const dynamic = "force-dynamic";
export async function GET() {
  const all = await listSavedScripts();
  const scripts = all.filter((s) => {
    try {
      return JSON.parse(s.script).format !== "rakan.film";
    } catch {
      return false;
    }
  });
  return Response.json({
    scripts: scripts.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
    })),
  });
}
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (
    !body ||
    typeof body.title !== "string" ||
    typeof body.script !== "string" ||
    body.title.trim().length < 2 ||
    body.title.length > 140 ||
    body.script.length > 30000
  )
    return Response.json({ ok: false }, { status: 400 });
  const valid = validateScript(body.script);
  if (!valid.ok)
    return Response.json({ ok: false, error: valid.error }, { status: 422 });
  const saved = await saveScript(
    body.title.trim(),
    JSON.stringify(valid.script),
  );
  return Response.json({ ok: true, id: saved.id });
}
