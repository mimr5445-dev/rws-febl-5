import { Shell } from "@/components/shell";
import { loadSuggestions } from "@/lib/docs";
import { getRoom } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function MapPage() {
  const room = await getRoom();
  const houses = loadSuggestions();
  return (
    <Shell version={room.version} chapters={room.chapters}>
      <p className="eyebrow">اقتراح غير ملزم</p>
      <h1>بيوت ممكنة، لا قرار محرك</h1>
      <p className="lede">
        الغرض ملزم: عمل متوازٍ بلا طرف غريب يُركَّب في القلب، ودليل مخرج لا يقرأ أحشاء الرسم.
        الشكل — مستودع لكل بيت أو حزم داخل بيت واحد — يقرره الدستور بعد بحث.
      </p>
      <p className="warning-strip">من يحوّل هذا الرسم إلى عقيدة قبل خطة الدمج فقد عصى أول سطر فيه.</p>
      <div className="house-list">
        {houses.map((house) => (
          <article key={house.code} className="house">
            <header>
              <code>{house.code}</code>
              <span className="latin">{house.repo}</span>
            </header>
            <h2>{house.title}</h2>
            <p>{house.duty}</p>
          </article>
        ))}
      </div>
    </Shell>
  );
}
