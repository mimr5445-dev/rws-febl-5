/**
 * الصوت — 14 مسارًا موسيقيًا وأجواءً.
 *
 * ملف بيانات فقط: اسم ووصف ولون وسلوك. لا رسم هنا.
 * الرسم في `src/motion/audio.ts` ← `setMusic` و`buildExtraTrack`.
 * كيف تُعدّل: أضف سطرًا هنا ثم ملفًا في `public/audio/music/<id>.*` — يُشغَّل تلقائيًا بدل الصوت المولَّد.
 * الدليل الكامل: `docs/ASSETS.md`.
 */
import { withIds } from "./util";

export interface TrackBase {
  name: string;
  sidecar: string;
  /** ملف موسيقى حقيقي داخل `public/audio/music/`. إن وُجد يُشغَّل بدل الصوت المولَّد. */
  file?: string;
  volume?: number;
  loop?: boolean;
}

const track = (name: string, sidecar: string, extra: Partial<TrackBase> = {}): TrackBase => ({ name, sidecar, ...extra });
const MUSIC_DEFS = {
  epic_tension: track("توتر ملحمي", "أوتار جهيرة عميقة. قبل القرار أو الانفجار."),
  war_drums: track("طبول المعركة", "إيقاع طبول ثقيل. للتقدّم والاقتحام."),
  heroic_brass: track("نصر بطولي", "نحاسيات عريضة وطبل وقور. للانتصار والختام."),
  heartbeat: track("نبض القلب", "نبض مزدوج منخفض. للترقّب والخطر القريب."),
  mystery_drone: track("غموض", "طنين منخفض ونغمات عالية متباعدة. للأسرار والليل."),
  emotional_piano: track("بيانو دافئ", "نغمات متباعدة ناعمة. للسرد والنهايات الإنسانية."),
  sad_strings: track("أوتار حزينة", "وتريات بطيئة مرتجفة. للوداع والفقد."),
  oud_melody: track("نغمة شرقية", "نقر وتري على سلّم شرقي. للتاريخ والأسواق والقوافل."),
  tech_pulse: track("نبض تقني", "تتابع إلكتروني سريع. للشروحات والخرائط."),
  desert_wind: track("رياح الصحراء", "هسيس هواء مفتوح بلا لحن."),
  city_rain: track("مطر المدينة", "مطر متواصل. لليل والغموض."),
  market_ambience: track("ضجيج السوق", "همهمة وأصوات متقطعة. للأسواق والساحات."),
  night_crickets: track("ليل هادئ", "صرير ليلي متقطع. للمخيمات والقرى."),
  silence: track("صمت مكتوب", "توقف مقصود للموسيقى يرفع وقع اللحظة."),
};
export type MusicTrackId = keyof typeof MUSIC_DEFS;
/** أسماء الملفات الصوتية الحقيقية للأفعال (خطوات، طلقات، انفجار…). */
export interface SfxMap {
  [name: string]: string;
}

export type AudioFilesConfig = {
  /** موسيقى وأجواء لكل مسار: المفتاح = معرّف المسار. */
  music?: Record<string, string>;
  /** ملفات تأثيرات حقيقية بدل الأصوات المولَّدة. */
  sfx?: SfxMap;
  /** صوت المشهد كله 0..1. */
  master?: number;
};

export const MUSIC_TRACKS: Record<MusicTrackId, TrackBase & { id: MusicTrackId }> = withIds(MUSIC_DEFS);

/**
 * هل لهذا المسار ملف صوتي حقيقي في `public/audio/music/`؟
 * إن لم يوجد فالمحرك يولّد الصوت داخل المتصفح كما كان.
 */
