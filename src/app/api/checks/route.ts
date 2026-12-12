import { eq } from "drizzle-orm";
import { db } from "@/db";
import { constitutionChecks } from "@/db/schema";
import { ensureConstitution } from "@/lib/ensure";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  await ensureConstitution();
  const payload = (await request.json().catch(() => null)) as { key?: unknown; done?: unknown } | null;
  if (!payload || typeof payload.key !== "string" || typeof payload.done !== "boolean") {
    return Response.json({ ok: false }, { status: 400 });
  }
  const updated = await db
    .update(constitutionChecks)
    .set({ done: payload.done })
    .where(eq(constitutionChecks.key, payload.key))
    .returning({ key: constitutionChecks.key });
  if (!updated.length) return Response.json({ ok: false }, { status: 404 });
  return Response.json({ ok: true });
}
