"use client";

import { useRouter } from "next/navigation";

export function ChapterJump({
  chapters,
  current,
}: {
  chapters: { slug: string; kicker: string; title: string }[];
  current: string;
}) {
  const router = useRouter();
  return (
    <label className="jump">
      <span>انتقل</span>
      <select value={current} onChange={(event) => router.push(`/read/${event.target.value}`)}>
        {chapters.map((chapter) => (
          <option key={chapter.slug} value={chapter.slug}>
            {chapter.kicker} — {chapter.title}
          </option>
        ))}
      </select>
    </label>
  );
}
