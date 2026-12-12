import Link from "next/link";
import { notFound } from "next/navigation";
import { ChapterJump } from "@/components/chapter-jump";
import { DeleteNote, NoteForm } from "@/components/note-form";
import { Prose } from "@/components/prose";
import { Shell } from "@/components/shell";
import { getChapter } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function ChapterPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const room = await getChapter(slug);
  if (!room.chapter) notFound();

  const index = room.chapters.findIndex((item) => item.slug === slug);
  const previous = room.chapters[index - 1];
  const next = room.chapters[index + 1];
  const part = room.parts.find((item) => item.slug === room.chapter?.partSlug);
  const notes = room.notes.filter((item) => item.chapterSlug === slug);

  return (
    <Shell version={room.version} chapters={room.chapters}>
      <div className="paper-wrap">
        <div className="chapter-tools">
          <ChapterJump chapters={room.chapters} current={slug} />
          <p className="eyebrow">
            {index + 1} / {room.chapters.length}
          </p>
        </div>
        <article className="paper">
          <p className="part-label">{part?.title}</p>
          <p className="kicker">{room.chapter.kicker}</p>
          <h1>{room.chapter.title}</h1>
          <p className="summary">{room.chapter.summary}</p>
          <p className="meta-row">
            <span>{room.chapter.minutes} دقائق قراءة</span>
            <span>{notes.length} ملاحظة</span>
          </p>
          <Prose source={room.chapter.body} />
        </article>
        <nav className="pager" aria-label="السابق واللاحق">
          {previous ? <Link href={`/read/${previous.slug}`}>السابق: {previous.title}</Link> : <span />}
          {next ? <Link href={`/read/${next.slug}`}>التالي: {next.title}</Link> : <Link href="/brief">إلى التكليف</Link>}
        </nav>
        <section className="paper">
          <h2>ملاحظات هذا الفصل</h2>
          <NoteForm chapterSlug={slug} />
          <div className="notes">
            {notes.length === 0 ? <p>لا ملاحظة بعد. الصمت هنا يعني أن الصياغة مقبولة عندك.</p> : null}
            {notes.map((note) => (
              <article key={note.id} className="note">
                <header>
                  <time dateTime={note.createdAt.toISOString()}>
                    {note.createdAt.toLocaleString("ar")}
                  </time>
                  <DeleteNote id={note.id} />
                </header>
                <p>{note.body}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </Shell>
  );
}
