"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function NoteForm({ chapterSlug }: { chapterSlug: string }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    const response = await fetch("/api/notes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chapterSlug, body }),
    });
    setPending(false);
    if (!response.ok) {
      setMessage("لم تُحفظ الملاحظة. اكتب جملتين على الأقل.");
      return;
    }
    setBody("");
    setMessage("حُفظت في السجل الخاص بالفصل.");
    router.refresh();
  }

  return (
    <form className="stack-form" onSubmit={submit}>
      <label htmlFor="note-body">ملاحظة على هذا الفصل</label>
      <textarea
        id="note-body"
        value={body}
        onChange={(event) => setBody(event.target.value)}
        placeholder="إن خانت جملة قصدك، اكتب التصحيح هنا قبل أن ترسل التكليف."
        rows={5}
      />
      <button className="btn btn-solid" type="submit" disabled={pending}>
        {pending ? "يُحفظ" : "حفظ الملاحظة"}
      </button>
      {message ? <p className="copy-message">{message}</p> : null}
    </form>
  );
}

export function DeleteNote({ id }: { id: number }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function remove() {
    setPending(true);
    await fetch(`/api/notes/${id}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <button type="button" className="text-button" onClick={remove} disabled={pending}>
      {pending ? "..." : "حذف"}
    </button>
  );
}
