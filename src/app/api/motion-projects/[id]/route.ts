import { deleteMotionProject } from "@/lib/motion-db";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const numeric = Number(id);
  if (!Number.isInteger(numeric) || numeric <= 0) {
    return Response.json({ ok: false }, { status: 400 });
  }
  await deleteMotionProject(numeric);
  return Response.json({ ok: true });
}
