import { type NextRequest, NextResponse } from "next/server";
import { isJsonRequest, isOwner, ownerCookieHeader, ownerKeyConfigured, verifyOwnerKey } from "@/lib/library-auth";

const noStore = { "Cache-Control": "private, no-store" };

export async function GET(request: NextRequest) {
  return NextResponse.json({ configured: ownerKeyConfigured(), owner: isOwner(request) }, { headers: noStore });
}

export async function POST(request: NextRequest) {
  if (!ownerKeyConfigured()) {
    return NextResponse.json({ error: "لم يُضبط مفتاح المالك LIBRARY_OWNER_KEY بعد." }, { status: 503 });
  }
  if (!isJsonRequest(request)) {
    return NextResponse.json({ error: "Unsupported content type" }, { status: 415 });
  }
  const body = (await request.json().catch(() => null)) as { key?: unknown } | null;
  if (!verifyOwnerKey(body?.key)) {
    await new Promise((resolve) => setTimeout(resolve, 600));
    return NextResponse.json({ error: "المفتاح غير صحيح." }, { status: 401, headers: noStore });
  }
  return NextResponse.json(
    { configured: true, owner: true },
    { headers: { ...noStore, "Set-Cookie": ownerCookieHeader(true) } },
  );
}

export async function DELETE(request: NextRequest) {
  if (!isJsonRequest(request)) {
    return NextResponse.json({ error: "Unsupported content type" }, { status: 415 });
  }
  return NextResponse.json(
    { configured: ownerKeyConfigured(), owner: false },
    { headers: { ...noStore, "Set-Cookie": ownerCookieHeader(false) } },
  );
}
