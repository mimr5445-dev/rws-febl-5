import { redirect } from "next/navigation";
import { getRoom } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function ReadIndexPage() {
  const room = await getRoom();
  redirect(`/read/${room.chapters[0]?.slug ?? "how-to-read"}`);
}
