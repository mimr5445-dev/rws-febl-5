import { eq } from "drizzle-orm";
import { db } from "@/db";
import { constitutionNotes } from "@/db/schema";
import { ensureConstitution } from "@/lib/ensure";

export const dynamic = "force-dynamic";

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  await ensureConstitution();
  const { id } = await context.params;
  const numeric = Number(id);
  if (!Number.isInteger(numeric)) return Response.json({ ok: false }, { status: 400 });
  await db.delete(constitutionNotes).where(eq(constitutionNotes.id, numeric));
  return Response.json({ ok: true });
}
