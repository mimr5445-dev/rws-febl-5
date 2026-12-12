import { CopyPanel } from "@/components/copy-panel";
import { Shell } from "@/components/shell";
import { buildExport, loadChapterFiles } from "@/lib/docs";
import { getRoom } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function BriefPage() {
  const room = await getRoom();
  const files = loadChapterFiles();
  const fullText = buildExport(files);
  const letter = files.find((chapter) => chapter.slug === "letter");

  return (
    <Shell version={room.version} chapters={room.chapters}>
      <p className="eyebrow">للإرسال من الهاتف</p>
      <h1>النص الذي يُلصق في نموذج التخطيط</h1>
      <p className="lede">
        هذا كل إعادة الصياغة، لا ملخصها. الرسالة وحدها لا تكفي إن استطاع النموذج قراءة النص
        الكامل. إن لم يقبل إلا رسالة قصيرة، فالنقص فيه لا في الغرفة.
      </p>
      <p className="warning-strip">
        لا ترسل هذا النص إلى وكيل وتطلب منه «ابنِ اللعبة الآن». المطلوب دستور. إن عجز عن الكتاب،
        فخطة كتابة الكتاب ثم تنفيذها.
      </p>
      <CopyPanel fullText={fullText} letterText={letter ? `# ${letter.title}\n\n${letter.body}` : fullText} />
    </Shell>
  );
}
