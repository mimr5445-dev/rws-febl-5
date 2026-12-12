import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { motionProjects } from "@/db/schema";

let ready: Promise<void> | null = null;

export function ensureMotionTable() {
  if (!ready) {
    ready = db
      .transaction(async (tx) => {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(842204)`);
        await tx.execute(sql`
          CREATE TABLE IF NOT EXISTS motion_projects (
            id serial PRIMARY KEY,
            title text NOT NULL,
            environment text NOT NULL,
            scenario text NOT NULL,
            created_at timestamptz NOT NULL DEFAULT now(),
            updated_at timestamptz NOT NULL DEFAULT now()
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

export async function listMotionProjects() {
  await ensureMotionTable();
  return db
    .select()
    .from(motionProjects)
    .orderBy(desc(motionProjects.updatedAt))
    .limit(60);
}

export async function createMotionProject(
  title: string,
  environment: string,
  scenario: string,
) {
  await ensureMotionTable();
  const rows = await db
    .insert(motionProjects)
    .values({ title, environment, scenario })
    .returning();
  return rows[0];
}

export async function updateMotionProject(
  id: number,
  title: string,
  environment: string,
  scenario: string,
) {
  await ensureMotionTable();
  const rows = await db
    .update(motionProjects)
    .set({ title, environment, scenario, updatedAt: new Date() })
    .where(eq(motionProjects.id, id))
    .returning();
  return rows[0] ?? null;
}

export async function deleteMotionProject(id: number) {
  await ensureMotionTable();
  return db
    .delete(motionProjects)
    .where(eq(motionProjects.id, id))
    .returning({ id: motionProjects.id });
}
