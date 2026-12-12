export type Block =
  | { type: "h2"; text: string }
  | { type: "h3"; text: string }
  | { type: "p"; text: string }
  | { type: "quote"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "callout"; tone: string; title: string; text: string };

function isSpecial(line: string) {
  return (
    line.startsWith("#") ||
    line.startsWith(":::") ||
    line.startsWith("- ") ||
    line.startsWith("> ") ||
    /^\d+\.\s/.test(line)
  );
}

export function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (line.trim() === "") {
      index += 1;
      continue;
    }

    if (line.startsWith(":::")) {
      const head = line.slice(3).trim();
      const space = head.indexOf(" ");
      const tone = (space === -1 ? head : head.slice(0, space)).trim() || "note";
      const title = space === -1 ? "" : head.slice(space + 1).trim();
      index += 1;
      const body: string[] = [];
      while (index < lines.length && !lines[index].startsWith(":::")) {
        body.push(lines[index]);
        index += 1;
      }
      if (index < lines.length && lines[index].startsWith(":::")) index += 1;
      blocks.push({ type: "callout", tone, title, text: body.join("\n").trim() });
      continue;
    }

    if (line.startsWith("### ")) {
      blocks.push({ type: "h3", text: line.slice(4).trim() });
      index += 1;
      continue;
    }
    if (line.startsWith("## ")) {
      blocks.push({ type: "h2", text: line.slice(3).trim() });
      index += 1;
      continue;
    }
    if (line.startsWith("# ")) {
      blocks.push({ type: "h2", text: line.slice(2).trim() });
      index += 1;
      continue;
    }

    if (line.startsWith("> ")) {
      const quote = [line.slice(2).trim()];
      index += 1;
      while (index < lines.length && lines[index].startsWith("> ")) {
        quote.push(lines[index].slice(2).trim());
        index += 1;
      }
      blocks.push({ type: "quote", text: quote.join(" ") });
      continue;
    }

    if (line.startsWith("- ")) {
      const items: string[] = [];
      while (index < lines.length && lines[index].startsWith("- ")) {
        items.push(lines[index].slice(2).trim());
        index += 1;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    if (/^\d+\.\s/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\d+\.\s/.test(lines[index])) {
        items.push(lines[index].replace(/^\d+\.\s/, "").trim());
        index += 1;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    const paragraph = [line.trim()];
    index += 1;
    while (index < lines.length && lines[index].trim() !== "" && !isSpecial(lines[index])) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    blocks.push({ type: "p", text: paragraph.join(" ") });
  }

  return blocks;
}
