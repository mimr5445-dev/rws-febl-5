import { desc } from "drizzle-orm";
import { db } from "@/db";
import { constitutionLedger } from "@/db/schema";
import { ensureConstitution } from "@/lib/ensure";

export const dynamic = "force-dynamic";

const kinds = new Set(["note", "wound", "question", "fingerprint"]);

export async function POST(request: Request) {
  await ensureConstitution();
  const payload = (await request.json().catch(() => null)) as
    | { title?: unknown; body?: unknown; kind?: unknown }
    | null;
  if (!payload || typeof payload.title !== "string" || typeof payload.body !== "string") {
    return Response.json({ ok: false }, { status: 400 });
  }
  const title = payload.title.trim();
  const body = payload.body.trim();
  const kind = typeof payload.kind === "string" && kinds.has(payload.kind) ? payload.kind : "note";
  if (title.length < 2 || title.length > 140 || body.length < 2 || body.length > 4000) {
    return Response.json({ ok: false }, { status: 400 });
  }
  const last = await db
    .select({ sortOrder: constitutionLedger.sortOrder })
    .from(constitutionLedger)
    .orderBy(desc(constitutionLedger.sortOrder))
    .limit(1);
  await db.insert(constitutionLedger).values({
    title,
    body,
    kind,
    sortOrder: (last[0]?.sortOrder ?? 0) + 1,
    source: "human",
  });
  return Response.json({ ok: true });
}
