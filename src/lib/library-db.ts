import { and, desc, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { libraryAssets } from "@/db/schema";
import type { LibraryAsset, LibraryKind } from "@/lib/library-rules";

let ready: Promise<void> | null = null;

export function ensureLibraryTable() {
  if (!ready) {
    ready = db
      .transaction(async (tx) => {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(842205)`);
        await tx.execute(sql`
          CREATE TABLE IF NOT EXISTS library_assets (
            id serial PRIMARY KEY,
            kind text NOT NULL,
            name text NOT NULL,
            file_name text NOT NULL,
            content_type text NOT NULL,
            bytes integer NOT NULL,
            pathname text NOT NULL UNIQUE,
            slot_key text UNIQUE,
            created_at timestamptz NOT NULL DEFAULT now()
          )
        `);
      })
      .catch((error) => {
        ready = null;
        throw error;
      });
  }
  return ready;
}

type Row = typeof libraryAssets.$inferSelect;

export function toPublicAsset(row: Row): LibraryAsset {
  return {
    id: row.id,
    kind: row.kind as LibraryKind,
    name: row.name,
    fileName: row.fileName,
    contentType: row.contentType,
    bytes: row.bytes,
    slotKey: row.slotKey,
    createdAt: row.createdAt.toISOString(),
    url: `/api/library/file/${row.id}`,
  };
}

export async function listLibraryAssets() {
  await ensureLibraryTable();
  return db.select().from(libraryAssets).orderBy(desc(libraryAssets.createdAt)).limit(500);
}

export async function getLibraryAsset(id: number) {
  await ensureLibraryTable();
  const rows = await db.select().from(libraryAssets).where(eq(libraryAssets.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function createLibraryAsset(values: {
  kind: LibraryKind;
  name: string;
  fileName: string;
  contentType: string;
  bytes: number;
  pathname: string;
  slotKey: string | null;
}) {
  await ensureLibraryTable();
  return db.transaction(async (tx) => {
    if (values.slotKey) {
      await tx.update(libraryAssets).set({ slotKey: null }).where(eq(libraryAssets.slotKey, values.slotKey));
    }
    const rows = await tx.insert(libraryAssets).values(values).returning();
    return rows[0];
  });
}

export async function updateLibraryAsset(id: number, changes: { name?: string; slotKey?: string | null }) {
  await ensureLibraryTable();
  return db.transaction(async (tx) => {
    if (changes.slotKey) {
      await tx
        .update(libraryAssets)
        .set({ slotKey: null })
        .where(and(eq(libraryAssets.slotKey, changes.slotKey), ne(libraryAssets.id, id)));
    }
    const rows = await tx.update(libraryAssets).set(changes).where(eq(libraryAssets.id, id)).returning();
    return rows[0] ?? null;
  });
}

export async function deleteLibraryAssetRow(id: number) {
  await ensureLibraryTable();
  await db.delete(libraryAssets).where(eq(libraryAssets.id, id));
}
