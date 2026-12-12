import { eq } from "drizzle-orm";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import {
  constitutionChapters,
  constitutionChecks,
  constitutionLedger,
  constitutionMeta,
  constitutionParts,
} from "@/db/schema";
import {
  constitutionVersion,
  loadChapterFiles,
  loadChecks,
  loadLedgerSeed,
  loadParts,
} from "@/lib/docs";

let pending: Promise<void> | null = null;

async function createTables() {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS constitution_meta (
      key text PRIMARY KEY,
      value text NOT NULL
    )
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS constitution_parts (
      slug text PRIMARY KEY,
      sort_order integer NOT NULL,
      title text NOT NULL,
      subtitle text NOT NULL
    )
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS constitution_chapters (
      slug text PRIMARY KEY,
      part_slug text NOT NULL,
      sort_order integer NOT NULL,
      kicker text NOT NULL,
      title text NOT NULL,
      summary text NOT NULL,
      minutes integer NOT NULL,
      body text NOT NULL
    )
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS constitution_notes (
      id serial PRIMARY KEY,
      chapter_slug text NOT NULL,
      body text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS constitution_checks (
      key text PRIMARY KEY,
      label text NOT NULL,
      detail text NOT NULL,
      done boolean NOT NULL DEFAULT false,
      sort_order integer NOT NULL
    )
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS constitution_ledger (
      id serial PRIMARY KEY,
      kind text NOT NULL,
      title text NOT NULL,
      body text NOT NULL,
      sort_order integer NOT NULL,
      seed_key text UNIQUE,
      source text NOT NULL DEFAULT 'human'
    )
  `);
}

async function seed() {
  await createTables();
  await db.execute(sql`SELECT pg_advisory_lock(842110)`);
  try {
    const version = constitutionVersion();
    const current = await db
      .select()
      .from(constitutionMeta)
      .where(eq(constitutionMeta.key, "version"));
    if (current[0]?.value === version) {
      return;
    }

    const parts = loadParts();
    const chapters = loadChapterFiles();
    const checks = loadChecks();
    const ledger = loadLedgerSeed();

    await db.transaction(async (tx) => {
      await tx.delete(constitutionChapters);
      await tx.delete(constitutionParts);
      await tx.delete(constitutionLedger).where(eq(constitutionLedger.source, "seed"));

      await tx.insert(constitutionParts).values(
        parts.map((part) => ({
          slug: part.slug,
          sortOrder: part.sortOrder,
          title: part.title,
          subtitle: part.subtitle,
        })),
      );

      await tx.insert(constitutionChapters).values(
        chapters.map((chapter) => ({
          slug: chapter.slug,
          partSlug: chapter.part,
          sortOrder: chapter.order,
          kicker: chapter.kicker,
          title: chapter.title,
          summary: chapter.summary,
          minutes: chapter.minutes,
          body: chapter.body,
        })),
      );

      if (ledger.length) {
        await tx.insert(constitutionLedger).values(
          ledger.map((entry, index) => ({
            kind: entry.kind,
            title: entry.title,
            body: entry.body,
            sortOrder: entry.sortOrder,
            seedKey: `seed-${index + 1}`,
            source: "seed",
          })),
        );
      }

      const existingChecks = await tx.select().from(constitutionChecks);
      const byKey = new Map(existingChecks.map((item) => [item.key, item]));
      for (const item of checks) {
        const found = byKey.get(item.key);
        if (!found) {
          await tx.insert(constitutionChecks).values({
            key: item.key,
            label: item.label,
            detail: item.detail,
            done: false,
            sortOrder: item.sortOrder,
          });
        } else {
          await tx
            .update(constitutionChecks)
            .set({ label: item.label, detail: item.detail, sortOrder: item.sortOrder })
            .where(eq(constitutionChecks.key, item.key));
        }
      }

      await tx
        .insert(constitutionMeta)
        .values({ key: "version", value: version })
        .onConflictDoUpdate({
          target: constitutionMeta.key,
          set: { value: version },
        });
    });
  } finally {
    await db.execute(sql`SELECT pg_advisory_unlock(842110)`);
  }
}

export function ensureConstitution() {
  if (!pending) {
    pending = seed().catch((error) => {
      pending = null;
      throw error;
    });
  }
  return pending;
}
