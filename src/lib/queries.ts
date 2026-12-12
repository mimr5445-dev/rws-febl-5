import { asc, desc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import {
  constitutionChapters,
  constitutionChecks,
  constitutionLedger,
  constitutionMeta,
  constitutionNotes,
  constitutionParts,
} from "@/db/schema";
import { ensureConstitution } from "@/lib/ensure";

export async function getRoom() {
  await ensureConstitution();
  const [parts, chapters, checks, ledger, versionRow, notes] = await Promise.all([
    db.select().from(constitutionParts).orderBy(asc(constitutionParts.sortOrder)),
    db.select().from(constitutionChapters).orderBy(asc(constitutionChapters.sortOrder)),
    db.select().from(constitutionChecks).orderBy(asc(constitutionChecks.sortOrder)),
    db.select().from(constitutionLedger).orderBy(desc(constitutionLedger.sortOrder), desc(constitutionLedger.id)),
    db.select().from(constitutionMeta).where(eq(constitutionMeta.key, "version")),
    db.select().from(constitutionNotes).orderBy(desc(constitutionNotes.createdAt)),
  ]);

  return {
    parts,
    chapters,
    checks,
    ledger,
    notes,
    version: versionRow[0]?.value ?? "0",
  };
}

export async function getChapter(slug: string) {
  const room = await getRoom();
  const chapter = room.chapters.find((item) => item.slug === slug);
  return { ...room, chapter };
}

export async function searchRoom(rawQuery: string) {
  await ensureConstitution();
  const query = rawQuery.trim().slice(0, 80);
  if (!query) return { query, hits: [] };
  const escaped = query.replace(/[%_\\]/g, "\\$&");
  const pattern = `%${escaped}%`;
  const hits = await db
    .select()
    .from(constitutionChapters)
    .where(
      or(
        ilike(constitutionChapters.title, pattern),
        ilike(constitutionChapters.summary, pattern),
        ilike(constitutionChapters.body, pattern),
      ),
    )
    .orderBy(asc(constitutionChapters.sortOrder));
  return { query, hits };
}
