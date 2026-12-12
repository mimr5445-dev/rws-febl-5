export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const numeric = Number(id);
  if (!Number.isInteger(numeric))
    return Response.json({ ok: false }, { status: 400 });
  const { deleteSavedScript } = await import("@/lib/studio-queries");
  await deleteSavedScript(numeric);
  return Response.json({ ok: true });
}
