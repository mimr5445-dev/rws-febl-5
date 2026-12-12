"use client";

import { useState } from "react";

export function CopyPanel({
  fullText,
  letterText,
}: {
  fullText: string;
  letterText: string;
}) {
  const [message, setMessage] = useState("على الهاتف: إن فشل الزر، اضغط مطولاً داخل المربع ثم انسخ.");

  async function copy(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMessage(done);
    } catch {
      setMessage("تعذر النسخ الآلي. المربع تحت يدك. اضغط مطولاً وانسخ.");
    }
  }

  return (
    <div className="copy-panel">
      <div className="action-row">
        <button type="button" className="btn btn-solid" onClick={() => copy(fullText, "نُسخ النص الكامل. الصقه في نموذج التخطيط.")}>
          انسخ النص الكامل
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => copy(letterText, "نُسخت رسالة التكليف وحدها. الأفضل إرسال النص الكامل.")}>
          انسخ الرسالة فقط
        </button>
        <a className="btn btn-ghost" href="/api/export">
          تنزيل
        </a>
      </div>
      <p className="copy-message">{message}</p>
      <textarea className="copy-box" readOnly value={fullText} aria-label="النص الكامل لإعادة الصياغة" />
    </div>
  );
}
