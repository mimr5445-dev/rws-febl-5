"use client";

import { useMemo, useState } from "react";
import { Clapperboard, FileCode2, LibraryBig, ScrollText, Settings2 } from "lucide-react";
import { AboutView } from "@/components/about-view";
import { GuideView } from "@/components/guide-view";
import { LibraryView } from "@/components/library-view";
import { ScriptPanel } from "@/components/script-panel";
import { StageView, type TimelineEvent } from "@/components/stage-view";
import { EXAMPLE_SCRIPT } from "@/engine/assets";
import type { RakanScript } from "@/engine/validate";

type Tab = "stage" | "script" | "library" | "guide" | "about";

const tabs: { id: Tab; label: string; icon: typeof Clapperboard }[] = [
  { id: "stage", label: "المسرح", icon: Clapperboard },
  { id: "script", label: "السيناريو", icon: FileCode2 },
  { id: "library", label: "المكتبة", icon: LibraryBig },
  { id: "guide", label: "الدليل", icon: ScrollText },
  { id: "about", label: "عن", icon: Settings2 },
];

const labelOf = (cmd: Record<string, unknown>): string => {
  const kind = String(cmd.do);
  if (kind === "camera") return `كاميرا: ${String(cmd.move)}`;
  if (kind === "sound") return `صوت: ${String(cmd.asset)}`;
  if (kind === "music") return `موسيقى: ${String(cmd.asset)}`;
  if (kind === "title") return `عنوان: ${String(cmd.text)}`;
  if (kind === "cut") return "قطع";
  if (kind === "vehicle") return `الكاسر: ${String(cmd.action)}`;
  return `${String(cmd.id)}: ${String(cmd.action)}`;
};

export function StudioShell() {
  const [tab, setTab] = useState<Tab>("stage");
  const [run, setRun] = useState<{ script: RakanScript; nonce: number } | null>(null);
  const [text, setText] = useState(EXAMPLE_SCRIPT);

  const events = useMemo<TimelineEvent[]>(() => {
    try {
      const parsed = JSON.parse(text) as { timeline?: Record<string, unknown>[] };
      return (parsed.timeline ?? []).map((cmd, index) => ({
        t: Number(cmd.t ?? 0),
        label: labelOf(cmd),
        key: `${index}-${String(cmd.t)}`,
      }));
    } catch {
      return [];
    }
  }, [text]);

  const fire = (script: RakanScript) => {
    setRun({ script, nonce: Date.now() });
    setTab("stage");
  };

  const insertCommands = (commands: Record<string, unknown>[], _label: string): boolean => {
    try {
      const parsed = JSON.parse(text) as { timeline?: Record<string, unknown>[] } & Record<string, unknown>;
      const timeline = [...(parsed.timeline ?? []), ...commands].sort((a, b) => Number(a.t) - Number(b.t));
      setText(JSON.stringify({ ...parsed, timeline }, null, 2));
      return true;
    } catch {
      return false;
    }
  };

  return (
    <main
      dir="rtl"
      className="mx-auto flex h-[100dvh] w-full max-w-[480px] flex-col overflow-hidden border-x border-white/5 bg-[#050505] text-[#efe6d6] shadow-[0_0_80px_rgba(0,0,0,0.8)]"
    >
      <header className="flex items-center justify-between border-b border-white/6 bg-[#0b0a08] px-4 py-2">
        <div className="flex items-center gap-2">
          <img src="/images/emblem.png" alt="شعار Rakan WS" className="h-8 w-8 rounded-full border border-[#e0c17a]/30 object-cover" />
          <div className="leading-tight">
            <p className="latin text-[12px] font-semibold text-[#e9dcc3]">RAKAN WS</p>
            <p className="text-[9px] tracking-[0.18em] text-[#6f665a]">استوديو الإخراج الحتمي</p>
          </div>
        </div>
        <p className="text-[9px] uppercase tracking-[0.22em] text-[#57503f]">DETERMINISTIC</p>
      </header>

      <div className="min-h-0 flex-1">
        {tab === "stage" ? <StageView run={run} events={events} onInsert={insertCommands} /> : null}
        {tab === "script" ? <ScriptPanel value={text} onChange={setText} onRun={fire} /> : null}
        {tab === "library" ? <LibraryView /> : null}
        {tab === "guide" ? <GuideView onRunExample={fire} /> : null}
        {tab === "about" ? <AboutView /> : null}
      </div>

      <nav className="grid grid-cols-5 border-t border-white/8 bg-[#0b0a08] pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1.5" aria-label="أقسام الاستوديو">
        {tabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className="flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl mx-0.5 active:scale-[0.96]"
              aria-current={active ? "page" : undefined}
            >
              <item.icon size={20} strokeWidth={active ? 2.1 : 1.6} className={active ? "text-[#e0c17a]" : "text-[#6f665a]"} />
              <span className={`text-[10px] ${active ? "text-[#e0c17a]" : "text-[#6f665a]"}`}>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </main>
  );
}
