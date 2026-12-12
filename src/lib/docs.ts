import fs from "fs";
import path from "path";

export type ChapterFile = {
  slug: string;
  part: string;
  order: number;
  kicker: string;
  title: string;
  summary: string;
  minutes: number;
  body: string;
};

export type PartFile = {
  slug: string;
  sortOrder: number;
  title: string;
  subtitle: string;
};

export type CheckFile = {
  key: string;
  sortOrder: number;
  label: string;
  detail: string;
};

export type LedgerFile = {
  kind: string;
  sortOrder: number;
  title: string;
  body: string;
};

export type Suggestion = {
  code: string;
  repo: string;
  title: string;
  duty: string;
};

const root = path.join(process.cwd(), "content", "constitution");

export function constitutionVersion() {
  return fs.readFileSync(path.join(root, "version.txt"), "utf8").trim();
}

function parseFrontmatter(raw: string) {
  const normalized = raw.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) {
    throw new Error("فصل بلا ترويسة");
  }
  const end = normalized.indexOf("\n---\n", 4);
  if (end === -1) {
    throw new Error("ترويسة فصل غير مغلقة");
  }
  const meta: Record<string, string> = {};
  for (const line of normalized.slice(4, end).split("\n")) {
    const splitAt = line.indexOf(":");
    if (splitAt === -1) continue;
    meta[line.slice(0, splitAt).trim()] = line.slice(splitAt + 1).trim();
  }
  return { meta, body: normalized.slice(end + 5).trim() };
}

export function loadChapterFiles(): ChapterFile[] {
  const dir = path.join(root, "chapters");
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".md"))
    .sort()
    .map((name) => {
      const { meta, body } = parseFrontmatter(fs.readFileSync(path.join(dir, name), "utf8"));
      const order = Number(meta.order);
      const minutes = Number(meta.minutes);
      if (!meta.slug || !meta.part || !meta.title || !Number.isFinite(order)) {
        throw new Error(`ترويسة ناقصة في ${name}`);
      }
      return {
        slug: meta.slug,
        part: meta.part,
        order,
        kicker: meta.kicker ?? "",
        title: meta.title,
        summary: meta.summary ?? "",
        minutes: Number.isFinite(minutes) ? minutes : 5,
        body,
      };
    })
    .sort((a, b) => a.order - b.order);
}

export function loadParts(): PartFile[] {
  return JSON.parse(fs.readFileSync(path.join(root, "parts.json"), "utf8")) as PartFile[];
}

export function loadChecks(): CheckFile[] {
  return JSON.parse(fs.readFileSync(path.join(root, "checks.json"), "utf8")) as CheckFile[];
}

export function loadLedgerSeed(): LedgerFile[] {
  return JSON.parse(fs.readFileSync(path.join(root, "ledger.json"), "utf8")) as LedgerFile[];
}

export function loadSuggestions(): Suggestion[] {
  return JSON.parse(fs.readFileSync(path.join(root, "suggestions.json"), "utf8")) as Suggestion[];
}

export function buildExport(chapters: ChapterFile[]) {
  const lines = [
    "Rakan WS — غرفة الدستور",
    "إعادة الصياغة والتكليف. هذه ليست شفرة المحرك، وليست إذناً ببناء لعبة.",
    `الإصدار ${constitutionVersion()}`,
    "",
    "اقرأ بالترتيب. لا تتخطَّ «ما هذا المشروع ليس إياه». اقتراح المستودعات غير ملزم. قيد الهاتف ملزم. ثبات العالم ملزم.",
    "",
  ];
  for (const chapter of chapters) {
    lines.push(`# ${chapter.kicker} — ${chapter.title}`);
    lines.push("");
    lines.push(chapter.summary);
    lines.push("");
    lines.push(chapter.body);
    lines.push("");
    lines.push("---");
    lines.push("");
  }
  return lines.join("\n").trim() + "\n";
}
