import { sql } from "drizzle-orm";
import { db } from "@/db";
let pending: Promise<void> | null = null;
export function ensureStudio() {
  if (!pending)
    pending = db
      .transaction(async (tx) => {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(842111)`);
        await tx.execute(
          sql`CREATE TABLE IF NOT EXISTS studio_scripts (id serial PRIMARY KEY, title text NOT NULL, script text NOT NULL, created_at timestamptz NOT NULL DEFAULT now())`,
        );
      })
      .catch((e) => {
        pending = null;
        throw e;
      });
  return pending;
}
