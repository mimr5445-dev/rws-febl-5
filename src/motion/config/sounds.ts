/**
 * الأصوات الحقيقية — استبدل أصوات المشهد بملفاتك دون لمس أي شيفرة.
 *
 * طريقتان، وكلتاهما آمنة (ما لم تستبدله يبقى بصوته المولَّد):
 *
 * 1) من الهاتف: تبويب «الأصول» داخل الاستوديو ← اختر ملفًا لكل صوت.
 *    يُحفظ داخل المتصفح (IndexedDB) ويعمل فورًا على الجهاز نفسه.
 *
 * 2) من المستودع: ضع الملفات في
 *    public/audio/music/  ← موسيقى وأجواء (لكل مسار ملف)
 *    public/audio/sfx/    ← خطوة، طلقة، مدفع، صاروخ، انفجار، زجاج، لكمة
 *    ثم اكتب اسم الملف هنا كما هو موضّح في التعليقات.
 *
 * الصيغ المدعومة: mp3, m4a, ogg, wav, webm.
 */
import { MUSIC_TRACKS, type AudioFilesConfig } from "./audio";

export const AUDIO_FILES: AudioFilesConfig = {
  /** مستوى صوت المشهد كله (0..1). */
  master: 0.85,
  /**
   * موسيقى لكل مسار من `MUSIC_DEFS`. اكتب فقط ما لديك؛ الباقي يبقى مولَّدًا.
   * مثال: epic_tension: "/audio/music/epic-tension.mp3",
   */
  music: {},
  /**
   * مؤثرات حقيقية بدل الأصوات المولَّدة. الأسماء المتاحة في `AUDIO_SFX_SLOTS`.
   * مثال: explosion: "/audio/sfx/explosion.wav",
   */
  sfx: {},
};

/** أسماء الحركات الصوتية لملف الشخصية الصوتي (حوار مسجّل). */
export const CHARACTER_VOICES: Record<string, string> = {
  // rashid: "/audio/voice/rashid/",
};

/** كل مؤثر صوتي يمكن استبداله، وما الذي يشغّله. */
export const AUDIO_SFX_SLOTS: { id: string; label: string; usedBy: string }[] = [
  { id: "footstep", label: "خطوة مشي", usedBy: "كل خطوة أثناء المشي والتسلل" },
  { id: "footstep_run", label: "خطوة ركض", usedBy: "الخطوات السريعة أثناء الركض" },
  { id: "punch", label: "لكمة", usedBy: "حركة اللكمة" },
  { id: "kick", label: "ركلة", usedBy: "حركة الركلة" },
  { id: "gunshot", label: "طلقة بندقية", usedBy: "بندقية الشخصية وأسلحة الرشاش" },
  { id: "gunshot_heavy", label: "طلقة ثقيلة", usedBy: "الرشاش الآلي للآليات" },
  { id: "cannon", label: "مدفع", usedBy: "دبابة ومدفعية" },
  { id: "missile", label: "صاروخ", usedBy: "إطلاق الصواريخ والمروحيات" },
  { id: "explosion", label: "انفجار", usedBy: "الانفجارات وارتطام الصواريخ" },
  { id: "glass", label: "زجاج متهشّم", usedBy: "مؤثر تهشّم الزجاج والشرر" },
  { id: "recoil", label: "ارتداد السلاح", usedBy: "اختياري — يُخلط مع الطلقة" },
  { id: "flare", label: "شعلة مضيئة", usedBy: "مؤثر الشعلة الطائرة" },
];

/** مسار ملف الموسيقى لمسار معيّن: من `AUDIO_FILES` أولًا ثم من `config/audio.ts`. */
export function musicFileFor(track: string): string | undefined {
  return AUDIO_FILES.music?.[track] ?? (MUSIC_TRACKS as Record<string, { file?: string }>)[track]?.file;
}

/** مسار ملف التأثير لاسم فعل معيّن. */
export function sfxFileFor(name: string): string | undefined {
  return AUDIO_FILES.sfx?.[name];
}

/** مستوى الصوت العام. */
export function masterVolume(): number {
  return AUDIO_FILES.master ?? 0.85;
}
