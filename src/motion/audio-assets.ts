import type { SoundAssetId } from "./config/sounds";

/**
 * خريطة استبدال الأصوات في وقت التشغيل.
 * يقرأها المحرك من public/motion/audio-map.json (الذي تكتبه شاشة «الملفات»).
 * الشكل: { "explosion_large": "/motion/audio/انفجاري.mp3" }
 */
export type AudioOverrides = Partial<Record<SoundAssetId, string>>;

let cached: AudioOverrides | null = null;
let pending: Promise<AudioOverrides> | null = null;

export async function loadAudioMap(): Promise<AudioOverrides> {
  if (cached) return cached;
  if (pending) return pending;
  pending = fetch("/motion/audio-map.json", { cache: "no-cache" })
    .then((res) => (res.ok ? (res.json() as Promise<AudioOverrides>) : {}))
    .catch(() => ({}))
    .then((map) => {
      cached = map && typeof map === "object" ? map : {};
      return cached;
    });
  return pending;
}

/** إعادة القراءة بعد رفع ملف جديد (تستدعيها الشاشة بعد الحفظ). */
export function invalidateAudioMap() {
  cached = null;
  pending = null;
}
