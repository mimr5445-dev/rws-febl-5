import {
  createMotionProject,
  listMotionProjects,
  updateMotionProject,
} from "@/lib/motion-db";
import { validateMotionScenario } from "@/motion/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  const rows = await listMotionProjects();
  return Response.json({
    projects: rows.map((row) => ({
      id: row.id,
      title: row.title,
      environment: row.environment,
      scenario: row.scenario,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
  });
}

export async function POST(request: Request) {
  const len = Number(request.headers.get("content-length") ?? "0");
  if (len > 350000) {
    return Response.json({ ok: false, error: "حجم السيناريو كبير جدًا." }, { status: 413 });
  }
  const body = (await request.json().catch(() => null)) as {
    id?: unknown;
    scenario?: unknown;
  } | null;
  if (!body || !body.scenario) {
    return Response.json({ ok: false, error: "ملف السيناريو مفقود." }, { status: 400 });
  }
  const raw =
    typeof body.scenario === "string" ? body.scenario : JSON.stringify(body.scenario);
  const checked = validateMotionScenario(raw);
  if (!checked.ok) {
    return Response.json({ ok: false, error: checked.error }, { status: 422 });
  }
  const serialized = JSON.stringify(checked.scenario, null, 2);
  if (body.id != null) {
    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0) {
      return Response.json({ ok: false, error: "معرّف غير صالح." }, { status: 400 });
    }
    const updated = await updateMotionProject(
      id,
      checked.scenario.title,
      checked.scenario.environment,
      serialized,
    );
    if (!updated) {
      return Response.json({ ok: false, error: "المشروع غير موجود." }, { status: 404 });
    }
    return Response.json({
      ok: true,
      id: updated.id,
      updatedAt: updated.updatedAt.toISOString(),
    });
  }
  const created = await createMotionProject(
    checked.scenario.title,
    checked.scenario.environment,
    serialized,
  );
  return Response.json({
    ok: true,
    id: created.id,
    updatedAt: created.updatedAt.toISOString(),
  });
}
