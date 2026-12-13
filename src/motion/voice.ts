import {
  VOICE_CAST,
  type CharacterAssetId,
  type VoiceSlot,
} from "./config/characters";
export type { VoiceSlot };

export const VOICE_SLOTS: readonly {
  id: VoiceSlot;
  name: string;
  hint: string;
}[] = [
  { id: "greeting", name: "ترحيب", hint: "أول ظهور أو تحية." },
  { id: "battle", name: "قتال", hint: "أمر ميداني أو صيحة معركة." },
  { id: "sad", name: "حزن", hint: "وداع أو ذكرى." },
  { id: "explain", name: "شرح", hint: "تعليم أو توضيح." },
  { id: "warning", name: "تحذير", hint: "خطر قادم." },
  { id: "crowd", name: "جماعي", hint: "همهمة أو أصوات جماعة." },
];

/** فهرس الملفات كما يكتبه رفع الملفات: public/motion/voice/index.json */
export type VoiceIndex = Partial<
  Record<string, Partial<Record<VoiceSlot, string>>>
>;

let index: VoiceIndex = {};
let loading: Promise<void> | null = null;

export function loadVoiceIndex(): Promise<void> {
  if (loading) return loading;
  loading = fetch("/motion/voice/index.json", { cache: "no-cache" })
    .then((res) => (res.ok ? (res.json() as Promise<VoiceIndex>) : {}))
    .catch(() => ({}))
    .then((data) => {
      index = data && typeof data === "object" ? data : {};
    });
  return loading;
}

export function reloadVoiceIndex(): Promise<void> {
  loading = null;
  return loadVoiceIndex();
}

/**
 * ملف الحوار لشخصية وخانة.
 * الأولوية: index.json (رفع من الواجهة) ← replacement في characters.ts ← لا شيء.
 */
export function voiceUrl(asset: string, slot: VoiceSlot): string | null {
  const profile = VOICE_CAST[asset as CharacterAssetId];
  if (!profile || profile.muted) return null;
  return index[asset]?.[slot] ?? profile.replacement[slot] ?? null;
}

/** كل الشخصيات التي لها صوت مسجّل (لشاشة الملفات). */
export function voiceRoster() {
  return Object.entries(VOICE_CAST).map(([id, profile]) => ({
    id,
    ...profile,
    files: index[id] ?? {},
  }));
}
