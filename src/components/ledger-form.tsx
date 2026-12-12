"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function LedgerForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [kind, setKind] = useState("note");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    const response = await fetch("/api/ledger", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title, body, kind }),
    });
    setPending(false);
    if (!response.ok) {
      setMessage("لم تُحفظ البصمة. العنوان والجسم لازمان.");
      return;
    }
    setTitle("");
    setBody("");
    setMessage("سُجّلت البصمة. هذا هو الشكل الذي سيُطلب من كل وكيل لاحقاً.");
    router.refresh();
  }

  return (
    <form className="stack-form" onSubmit={submit}>
      <p className="eyebrow">بصمة بيدك</p>
      <label htmlFor="ledger-kind">النوع</label>
      <select id="ledger-kind" value={kind} onChange={(event) => setKind(event.target.value)}>
        <option value="note">ملاحظة</option>
        <option value="wound">جرح مفتوح</option>
        <option value="question">سؤال للنموذج التالي</option>
        <option value="fingerprint">بصمة قرار</option>
      </select>
      <label htmlFor="ledger-title">العنوان</label>
      <input id="ledger-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={140} />
      <label htmlFor="ledger-body">ماذا ولماذا</label>
      <textarea id="ledger-body" value={body} onChange={(event) => setBody(event.target.value)} rows={5} />
      <button className="btn btn-solid" type="submit" disabled={pending}>
        {pending ? "يُحفظ" : "تسجيل البصمة"}
      </button>
      {message ? <p className="copy-message">{message}</p> : null}
    </form>
  );
}
