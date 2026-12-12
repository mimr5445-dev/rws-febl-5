"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Check = { key: string; label: string; detail: string; done: boolean };

export function CheckList({ checks }: { checks: Check[] }) {
  const router = useRouter();
  const [pending, setPending] = useState("");
  const doneCount = checks.filter((item) => item.done).length;

  async function toggle(item: Check) {
    setPending(item.key);
    await fetch("/api/checks", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key: item.key, done: !item.done }),
    });
    setPending("");
    router.refresh();
  }

  return (
    <section className="check-block">
      <div className="section-head">
        <p className="eyebrow">قبل الإرسال</p>
        <h2>علامات فهم، لا تصفيق</h2>
        <p>
          {doneCount} من {checks.length}. علامتك تبقى في قاعدة البيانات، لا في المحادثة.
        </p>
      </div>
      <ul className="check-list">
        {checks.map((item) => (
          <li key={item.key}>
            <button
              type="button"
              className={item.done ? "check done" : "check"}
              onClick={() => toggle(item)}
              disabled={pending === item.key}
            >
              <span className="check-mark" aria-hidden="true">
                {item.done ? "●" : "○"}
              </span>
              <span>
                <strong>{item.label}</strong>
                <small>{item.detail}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
