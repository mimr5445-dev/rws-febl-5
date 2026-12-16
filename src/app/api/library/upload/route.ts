import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { type NextRequest, NextResponse } from "next/server";
import { denyUnlessOwner, isOwner } from "@/lib/library-auth";
import { uploadRule } from "@/lib/library-rules";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as HandleUploadBody | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  // Completion callbacks come from Vercel Blob itself and are signature-verified by handleUpload.
  if (body.type !== "blob.upload-completed") {
    const denied = denyUnlessOwner(request);
    if (denied) return denied;
  }

  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!isOwner(request)) throw new Error("Unauthorized");
        const rule = uploadRule(pathname);
        if (!rule) throw new Error("نوع الملف أو مساره غير مسموح.");
        return {
          allowedContentTypes: [rule.contentType],
          maximumSizeInBytes: rule.maxBytes,
          addRandomSuffix: true,
          allowOverwrite: false,
        };
      },
      onUploadCompleted: async () => {},
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Upload failed" }, { status: 400 });
  }
}
