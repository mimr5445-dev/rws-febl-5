import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { studioScripts } from "@/db/schema";
import { ensureStudio } from "@/lib/studio-db";
export async function listSavedScripts() {
  await ensureStudio();
  return db
    .select()
    .from(studioScripts)
    .orderBy(desc(studioScripts.createdAt))
    .limit(100);
}
export async function saveScript(title: string, script: string) {
  await ensureStudio();
  return (
    await db.insert(studioScripts).values({ title, script }).returning()
  )[0];
}
export async function updateSavedScript(
  id: number,
  title: string,
  script: string,
) {
  await ensureStudio();
  return (
    await db
      .update(studioScripts)
      .set({ title, script, createdAt: new Date() })
      .where(eq(studioScripts.id, id))
      .returning()
  )[0];
}
export async function deleteSavedScript(id: number) {
  await ensureStudio();
  return db
    .delete(studioScripts)
    .where(eq(studioScripts.id, id))
    .returning({ id: studioScripts.id });
}
