"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, FileCode2, Loader2, Play, Save, Trash2, TriangleAlert } from "lucide-react";
import { EXAMPLE_SCRIPT } from "@/engine/assets";
import { validateScript, type RakanScript, type ValidationResult } from "@/engine/validate";

type Saved = { id: number; title: string; script: string; createdAt: string };

export function ScriptPanel({
  value,
  onChange,
  onRun,
}: {
  value: string;
  onChange: (text: string) => void;
  onRun: (script: RakanScript) => void;
}) {
  const text = value;
  const setText = onChange;
  const [result, setResult] = useState<ValidationResult | null>(null);
  const [saved, setSaved] = useState<Saved[]>([]);
  const [busy, setBusy] = useState<"save" | "load" | null>(null);
  const [message, setMessage] = useState("");

  const refresh = async () => {
    const response = await fetch("/api/scripts", { cache: "no-store" });
    if (response.ok) {
      const data = (await response.json()) as { scripts: Saved[] };
      setSaved(data.scripts);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/scripts", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { scripts: Saved[] } | null) => {
        if (active && data) setSaved(data.scripts);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const validateNow = () => setResult(validateScript(text));

  const run = () => {
    const checked = validateScript(text);
    setResult(checked);
    if (checked.ok) onRun(checked.script);
  };

  const save = async () => {
    const checked = validateScript(text);
    setResult(checked);
    if (!checked.ok) return;
    setBusy("save");
    setMessage("");
    const response = await fetch("/api/scripts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: checked.script.title, script: JSON.stringify(checked.script, null, 2) }),
    });
    setBusy(null);
    if (!response.ok) {
      setMessage("تعذر الحفظ في القاعدة.");
      return;
    }
    setMessage("حُفظ السيناريو في PostgreSQL.");
    void refresh();
  };

  const loadInto = (item: Saved) => {
    setText(item.script);
    setResult(null);
    setMessage(`حُمِّل: ${item.title}`);
    window.scrollTo(0, 0);
  };

  const remove = async (id: number) => {
    setBusy("load");
    await fetch(`/api/scripts/${id}`, { method: "DELETE" });
    setBusy(null);
    void refresh();
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-[#090807] px-4 pb-6 pt-3 text-[#efe6d6]">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#e0c17a]">RAKAN SCRIPT</p>
          <h2 className="text-lg font-semibold leading-tight">محرر السيناريو</h2>
        </div>
        <FileCode2 size={26} strokeWidth={1.5} className="text-[#6f665a]" />
      </div>

      <div className="mt-3 flex gap-2">
        <button onClick={validateNow} className="min-h-11 flex-1 rounded-xl border border-white/12 text-sm text-[#d8cdbb] active:scale-[0.98]">
          تحقق
        </button>
        <button onClick={save} className="min-h-11 flex-1 rounded-xl border border-white/12 text-sm text-[#d8cdbb] active:scale-[0.98]" disabled={busy === "save"}>
          {busy === "save" ? <Loader2 size={16} className="mx-auto animate-spin" /> : <span className="flex items-center justify-center gap-1.5"><Save size={15} />احفظ</span>}
        </button>
        <button onClick={run} className="min-h-11 flex-[1.3] rounded-xl bg-[#e0c17a] font-semibold text-[#171207] active:scale-[0.98]">
          <span className="flex items-center justify-center gap-1.5"><Play size={16} strokeWidth={2.4} />شغّل</span>
        </button>
      </div>

      {result ? (
        result.ok ? (
          <p className="mt-2 flex items-start gap-2 rounded-xl border border-[#6d8b6a]/40 bg-[#6d8b6a]/10 px-3 py-2 text-[12px] leading-relaxed text-[#b9d4b4]">
            <CheckCircle2 size={15} className="mt-0.5 shrink-0" />
            مقبول: {result.script.timeline.length} أمراً — {result.script.duration} ثانية على خشبة «{result.script.stage}». الزمن مرتب، والأصول كلها موجودة في المكتبة.
          </p>
        ) : (
          <div className="mt-2 rounded-xl border border-[#9d3d34]/50 bg-[#9d3d34]/12 px-3 py-2 text-[12px] leading-relaxed text-[#f0c4bd]">
            <p className="flex items-center gap-2 font-semibold"><TriangleAlert size={15} />{result.error}</p>
            <p className="mt-1 text-[#dcb7b0]">{result.hint}</p>
          </div>
        )
      ) : null}
      {message ? <p className="mt-2 text-[12px] text-[#a89a86]">{message}</p> : null}

      <textarea
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setResult(null);
        }}
        spellCheck={false}
        dir="ltr"
        aria-label="محتوى السيناريو JSON"
        className="mt-3 min-h-64 w-full flex-1 resize-none rounded-2xl border border-white/10 bg-[#12100d] p-3 font-mono text-[11px] leading-relaxed text-[#efe6d6] outline-none focus:border-[#e0c17a]/50"
      />

      <div className="mt-4">
        <div className="flex items-baseline justify-between">
          <h3 className="text-sm font-semibold text-[#d8cdbb]">السيناريوهات المحفوظة</h3>
          <span className="text-[10px] text-[#6f665a]">{saved.length} في PostgreSQL</span>
        </div>
        <div className="mt-2 grid gap-2">
          {saved.length === 0 ? <p className="text-[12px] text-[#6f665a]">لا شيء بعد. احفظ أول مشهد كتبه وكيل أو كتبته يدك.</p> : null}
          {saved.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2">
              <button onClick={() => loadInto(item)} className="min-w-0 flex-1 text-start">
                <span className="block truncate text-[13px] text-[#efe6d6]">{item.title}</span>
                <span className="block text-[10px] text-[#6f665a]">{new Date(item.createdAt).toLocaleString("ar")}</span>
              </button>
              <button onClick={() => remove(item.id)} className="grid h-9 w-9 place-items-center rounded-lg border border-white/8 text-[#a8785f] active:scale-95" disabled={busy === "load"} aria-label="حذف">
                <Trash2 size={15} strokeWidth={1.8} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
