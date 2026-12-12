import { eq } from "drizzle-orm";
import { db } from "@/db";
import { constitutionChapters, constitutionNotes } from "@/db/schema";
import { ensureConstitution } from "@/lib/ensure";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  await ensureConstitution();
  const payload = (await request.json().catch(() => null)) as
    | { chapterSlug?: unknown; body?: unknown }
    | null;
  if (!payload || typeof payload.chapterSlug !== "string" || typeof payload.body !== "string") {
    return Response.json({ ok: false }, { status: 400 });
  }
  const body = payload.body.trim();
  if (body.length < 2 || body.length > 4000) return Response.json({ ok: false }, { status: 400 });
  const chapter = await db
    .select({ slug: constitutionChapters.slug })
    .from(constitutionChapters)
    .where(eq(constitutionChapters.slug, payload.chapterSlug));
  if (!chapter.length) return Response.json({ ok: false }, { status: 404 });
  await db.insert(constitutionNotes).values({ chapterSlug: payload.chapterSlug, body });
  return Response.json({ ok: true });
}
