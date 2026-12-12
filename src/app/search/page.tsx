import Link from "next/link";
import { Shell } from "@/components/shell";
import { getRoom, searchRoom } from "@/lib/queries";

export const dynamic = "force-dynamic";

function snippet(body: string, query: string) {
  const at = body.toLowerCase().indexOf(query.toLowerCase());
  if (at < 0) return body.slice(0, 160);
  const start = Math.max(0, at - 50);
  return `${start > 0 ? "…" : ""}${body.slice(start, at + query.length + 90).replace(/\s+/g, " ")}…`;
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const room = await getRoom();
  const { query, hits } = await searchRoom(q);

  return (
    <Shell version={room.version} chapters={room.chapters}>
      <p className="eyebrow">بحث في النص المحفوظ</p>
      <h1>لا تثق بذاكرة المحادثة</h1>
      <form className="search-form" action="/search">
        <label htmlFor="q">كلمة من الوجع أو من العقد</label>
        <input id="q" name="q" defaultValue={query} placeholder="مثلاً: مزامنة، هاتف، مهارة، خشبة" />
        <button className="btn btn-solid" type="submit">
          ابحث
        </button>
      </form>
      {query ? <p className="lede">{hits.length} نتيجة لـ «{query}».</p> : null}
      <div>
        {hits.map((hit) => (
          <Link key={hit.slug} href={`/read/${hit.slug}`} className="search-hit">
            <small className="kicker">{hit.kicker}</small>
            <strong>{hit.title}</strong>
            <p>{snippet(hit.body, query)}</p>
          </Link>
        ))}
      </div>
    </Shell>
  );
}
