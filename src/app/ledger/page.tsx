import { LedgerForm } from "@/components/ledger-form";
import { Shell } from "@/components/shell";
import { kindLabel } from "@/lib/labels";
import { getRoom } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function LedgerPage() {
  const room = await getRoom();
  return (
    <Shell version={room.version} chapters={room.chapters}>
      <p className="eyebrow">السجل المقدس في صورة مصغرة</p>
      <h1>كل فعل يترك أثراً، ولو كان إنشاء هذه الغرفة</h1>
      <p className="lede">
        ما بذرته إعادة الصياغة يبقى. ما تكتبه أنت يبقى. النسخة التالية من النص لا تمسح بصمتك،
        لأنها ليست من مصدر البذرة.
      </p>
      <LedgerForm />
      <div className="ledger-list">
        {room.ledger.map((entry) => (
          <article key={entry.id} className="ledger-item">
            <header>
              <span className="badge">{kindLabel[entry.kind] ?? entry.kind}</span>
              <small>{entry.source === "seed" ? "بذرة الغرفة" : "بيدك"}</small>
            </header>
            <h2>{entry.title}</h2>
            <p>{entry.body}</p>
          </article>
        ))}
      </div>
    </Shell>
  );
}
