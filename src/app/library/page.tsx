import { cookies } from "next/headers";
import { LibraryApp } from "@/components/library/LibraryApp";
import { OWNER_COOKIE, isOwnerToken, ownerKeyConfigured } from "@/lib/library-auth";
import { listLibraryAssets, toPublicAsset } from "@/lib/library-db";
import type { LibraryAsset } from "@/lib/library-rules";
import "./library.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "مكتبة الأصول — Rakan Studios",
  description: "مكتبة سحابية للموديلات ثلاثية الأبعاد والأصوات: ارفع، عاين، واربط كل ملف بمكانه في المشهد على كل الأجهزة.",
};

export default async function LibraryPage() {
  const store = await cookies();
  const session = { configured: ownerKeyConfigured(), owner: isOwnerToken(store.get(OWNER_COOKIE)?.value) };
  let assets: LibraryAsset[] = [];
  try {
    assets = (await listLibraryAssets()).map(toPublicAsset);
  } catch (error) {
    console.error("Library page load failed:", error);
  }
  return <LibraryApp initialAssets={assets} initialSession={session} />;
}
