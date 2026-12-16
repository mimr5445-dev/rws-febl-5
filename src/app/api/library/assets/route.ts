import { head } from "@vercel/blob";
import { type NextRequest, NextResponse } from "next/server";
import { denyUnlessOwner } from "@/lib/library-auth";
import { createLibraryAsset, listLibraryAssets, toPublicAsset } from "@/lib/library-db";
import { uploadRule } from "@/lib/library-rules";
import { validateName, validateSlotKey } from "@/lib/library-validate";

export async function GET() {
  try {
    const rows = await listLibraryAssets();
    return NextResponse.json(rows.map(toPublicAsset), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Library list failed:", error);
    return NextResponse.json({ error: "تعذّر تحميل المكتبة." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const denied = denyUnlessOwner(request);
  if (denied) return denied;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const rule = uploadRule(body?.pathname);
  if (!body || !rule) return NextResponse.json({ error: "مسار الملف غير صالح." }, { status: 400 });

  const name = validateName(body.name);
  if (!name) return NextResponse.json({ error: "الاسم مطلوب (حتى 80 حرفًا)." }, { status: 400 });

  const slotKey = validateSlotKey(body.slotKey, rule.kind);
  if (slotKey === undefined) return NextResponse.json({ error: "الفتحة لا تناسب نوع الملف." }, { status: 400 });

  const pathname = body.pathname as string;
  try {
    const blob = await head(pathname);
    if (blob.size > rule.maxBytes) return NextResponse.json({ error: "الملف أكبر من المسموح." }, { status: 400 });
    const row = await createLibraryAsset({
      kind: rule.kind,
      name,
      fileName: pathname.split("/").pop() ?? pathname,
      contentType: rule.contentType,
      bytes: blob.size,
      pathname,
      slotKey,
    });
    return NextResponse.json(toPublicAsset(row), { status: 201 });
  } catch (error) {
    console.error("Library register failed:", error);
    return NextResponse.json({ error: "لم يُعثر على الملف المرفوع أو تعذّر حفظه." }, { status: 400 });
  }
}
