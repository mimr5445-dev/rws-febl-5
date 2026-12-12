import { parseBlocks } from "@/lib/markdown";
import { toneLabel } from "@/lib/labels";

function inline(text: string) {
  const pieces = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean);
  return pieces.map((piece, index) => {
    if (piece.startsWith("**") && piece.endsWith("**")) {
      return <strong key={index}>{piece.slice(2, -2)}</strong>;
    }
    if (piece.startsWith("`") && piece.endsWith("`")) {
      return <code key={index}>{piece.slice(1, -1)}</code>;
    }
    return <span key={index}>{piece}</span>;
  });
}

export function Prose({ source }: { source: string }) {
  const blocks = parseBlocks(source);
  return (
    <div className="prose-body">
      {blocks.map((block, index) => {
        if (block.type === "h2") return <h2 key={index}>{inline(block.text)}</h2>;
        if (block.type === "h3") return <h3 key={index}>{inline(block.text)}</h3>;
        if (block.type === "quote") {
          return <blockquote key={index}>{inline(block.text)}</blockquote>;
        }
        if (block.type === "ul") {
          return (
            <ul key={index}>
              {block.items.map((item) => (
                <li key={item}>{inline(item)}</li>
              ))}
            </ul>
          );
        }
        if (block.type === "ol") {
          return (
            <ol key={index}>
              {block.items.map((item) => (
                <li key={item}>{inline(item)}</li>
              ))}
            </ol>
          );
        }
        if (block.type === "callout") {
          const tone = ["law", "wound", "freedom", "add", "reject", "note"].includes(block.tone)
            ? block.tone
            : "note";
          return (
            <aside key={index} className={`callout tone-${tone}`}>
              <p className="callout-kicker">{toneLabel[tone] ?? "تنبيه"}</p>
              {block.title ? <p className="callout-title">{block.title}</p> : null}
              {block.text.split(/\n\s*\n/).map((paragraph) => (
                <p key={paragraph}>{inline(paragraph.replace(/\n/g, " "))}</p>
              ))}
            </aside>
          );
        }
        return <p key={index}>{inline(block.text)}</p>;
      })}
    </div>
  );
}
