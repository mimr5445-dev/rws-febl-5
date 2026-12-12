import { buildExport, loadChapterFiles } from "@/lib/docs";

export const dynamic = "force-dynamic";

export function GET() {
  const text = buildExport(loadChapterFiles());
  return new Response(text, {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "content-disposition": "attachment; filename=rakan-ws-constitution.md",
    },
  });
}
