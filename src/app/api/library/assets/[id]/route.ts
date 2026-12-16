import { del } from "@vercel/blob";
import { type NextRequest, NextResponse } from "next/server";
import { denyUnlessOwner } from "@/lib/library-auth";
import { deleteLibraryAssetRow, getLibraryAsset, toPublicAsset, updateLibraryAsset } from "@/lib/library-db";
import type { LibraryKind } from "@/lib/library-rules";
import { validateName, validateSlotKey } from "@/lib/library-validate";

type Context = { params: Promise<{ id: string }> };

function parseId(raw: string) {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function PATCH(request: NextRequest, { params }: Context) {
  const denied = denyUnlessOwner(request);
  if (denied) return denied;
  const id = parseId((await params).id);
  const asset = id ? await getLibraryAsset(id) : null;
  if (!id || !asset) return NextResponse.json({ error: "غير موجود" }, { status: 404 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const changes: { name?: string; slotKey?: string | null } = {};
  if ("name" in body) {
    const name = validateName(body.name);
    if (!name) return NextResponse.json({ error: "الاسم غير صالح." }, { status: 400 });
    changes.name = name;
  }
  if ("slotKey" in body) {
    const slotKey = validateSlotKey(body.slotKey, asset.kind as LibraryKind);
    if (slotKey === undefined) return NextResponse.json({ error: "الفتحة لا تناسب نوع الملف." }, { status: 400 });
    changes.slotKey = slotKey;
  }
  if (Object.keys(changes).length === 0) return NextResponse.json(toPublicAsset(asset));

  const row = await updateLibraryAsset(id, changes);
  return row ? NextResponse.json(toPublicAsset(row)) : NextResponse.json({ error: "غير موجود" }, { status: 404 });
}

export async function DELETE(request: NextRequest, { params }: Context) {
  const denied = denyUnlessOwner(request);
  if (denied) return denied;
  const id = parseId((await params).id);
  const asset = id ? await getLibraryAsset(id) : null;
  if (!id || !asset) return NextResponse.json({ error: "غير موجود" }, { status: 404 });
  try {
    await del(asset.pathname);
    await deleteLibraryAssetRow(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Library delete failed:", error);
    return NextResponse.json({ error: "تعذّر حذف الملف." }, { status: 500 });
  }
}
