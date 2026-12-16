import { get } from "@vercel/blob";
import { type NextRequest, NextResponse } from "next/server";
import { getLibraryAsset } from "@/lib/library-db";

// Stored pathnames carry a random suffix and are never overwritten, so a file id always maps to the same bytes.
const CACHE = "public, max-age=31536000, immutable";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return new NextResponse("Not found", { status: 404 });
  try {
    const asset = await getLibraryAsset(id);
    if (!asset) return new NextResponse("Not found", { status: 404 });

    const result = await get(asset.pathname, {
      access: "private",
      ifNoneMatch: request.headers.get("if-none-match") ?? undefined,
    });
    if (!result) return new NextResponse("Not found", { status: 404 });
    if (result.statusCode === 304) {
      return new NextResponse(null, { status: 304, headers: { ETag: result.blob.etag, "Cache-Control": CACHE } });
    }
    return new NextResponse(result.stream, {
      headers: {
        "Content-Type": asset.contentType,
        "Content-Length": String(asset.bytes),
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": `inline; filename="${asset.fileName}"`,
        ETag: result.blob.etag,
        "Cache-Control": CACHE,
      },
    });
  } catch (error) {
    console.error("Library file failed:", error);
    return new NextResponse("Failed to load file", { status: 500 });
  }
}
