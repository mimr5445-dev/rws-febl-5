import { withIds } from "./shared";

/**
 * ═════════════════════════════ أرشيف الأصوات ═════════════════════════════
 * هذا الملف هو "مكتبة الأصوات" الافتراضية. كل صوت له هوية ثابتة (المفتاح)
 * ووظيفة مكتوبة، ومصدره: إما مولّد داخل المتصفح (es) أو ملف خارجي (file).
 *
 * ─ كيف أستبدل صوتًا بملف من جهازي؟
 *   1. افتح «الملفات» ← «الأصوات» ← اختر الصوت ← «استبدل بملف» وارفع المقطع.
 *      (يُحفظ الملف في public/motion/audio ويسجَّل في public/motion/audio-map.json)
 *   2. أو ضع الملف بنفسك في public/motion/audio ثم أضف اسمه في audio-map.json:
 *        { "explosion_large": "/motion/audio/explosion-big.mp3" }
 *   3. أو اكتب في هذا الملف داخل الصوت:  file: "/motion/audio/explosion-big.mp3"
 *      (الحقل file يتقدّم دائمًا على المولّد).
 *
 * ─ كيف أستبدل موسيقى المشهد بملف؟
 *   لكل مقطع موسيقي مفتاح music_<اسم>، ضعه في audio-map.json أو أضف حقل file هنا.
 *
 * ─ كيف أستبدل «صوت الشخصية» (الحوار)؟
 *   لكل شخصية صوت مسجّل في characters.ts، وملفات الحوار في public/motion/voice/
 *   باسم <character-id>/<slot>.mp3 — أو ارفعها من «الملفات» ← «الأصوات» ← «حوار الشخصيات».
 *
 * ─ قواعد الفحص (scripts/check-config.mjs) والواجهة:
 *   - لا تغيّر المفتاح؛ اكتب في أي حقل نصي أو رقمي أو file.
 *   - أي صوت بلا ملف ولا مولّد سيُسقط المحرك إلى الصمت مع تحذير في console.
 */

export type SoundKind = "sfx" | "music" | "voice" | "ambience";

export interface SoundDef {
  /** الاسم الظاهر في الواجهة والدليل */
  name: string;
  kind: SoundKind;
  /** الوظيفة بالضبط: متى يُشغَّل */
  use: string;
  /** من يشغّله في الشفرة */
  file: string;
  /** اسم الدالة (نقطة الدخول للاستبدال البرمجي) */
  fn: string;
  /** es: مولّد داخل المتصفح، file: من /public */
  source: "es" | "file";
  /**
   * مسار الملف. اتركه فارغًا لاستخدام المولّد. عند تعبئته يتقدّم على المولّد.
   * يبدأ بـ "/" يعني داخل public/motion/audio، أو رابط https كامل.
   */
  asset?: string;
  /** بطاقة بديلة (جملة واحدة) — تُقرأ في «الملفات» إن أردت استبداله */
  alt?: string;
  /** مدة تقريبية بالثواني (للمولّد) حتى تعرف ما يحتاجه ملفك البديل */
  length: number;
  /** تنبيه حقوق عند استخدام ملف خارجي */
  rights: string;
  /** شدة المستوى في المزيج إن وُجد */
  gain?: number;
}

const build = (
  name: string,
  source: "es" | "file",
  file: string,
  fn: string,
  length: number,
  use: string,
  alt = "",
): SoundDef => ({
  name,
  kind: "sfx",
  use,
  file,
  fn,
  source,
  length,
  alt,
  rights:
    "مولّد داخلي: حرّ الاستخدام. الملف البديل: استخدم مقاطع بلا حقوق تمنع التوزيع.",
});

const music = (name: string, use: string, length = 0): SoundDef => ({
  name,
  kind: "music",
  use,
  file: "src/motion/audio.ts",
  fn: "setMusic",
  // الموسيقى المولدة تعمل حتى يتوقف المشهد؛ 0 = لانهائية حتى التبديل
  source: "es",
  length,
  alt: "ضع ملف mp3/ogg بنفس المفتاح في audio-map.json. سيتكرر تلقائيًا حتى يبدّل حدث music المسار.",
  rights:
    "المولّد حر الاستخدام. الملف البديل يجب أن تكون حقوقه تسمح بالاستخدام في فيديوك.",
});

const SOUND_DEFS = {
  /* ─────────── وقع الأقدام ─────────── */
  footstep: build(
    "خطوة مشي",
    "es",
    "src/motion/audio.ts",
    "playFootstep(false)",
    0.11,
    "كل وقع قدم أثناء المشي والتسلل والزحف. من humanoid.update عبر onFootstep.",
  ),
  footstep_run: build(
    "خطوة ركض",
    "es",
    "src/motion/audio.ts",
    "playFootstep(true)",
    0.11,
    "وقع القدم أثناء الركض، أعلى وأسرع، مع غبار خلف الكاحل.",
  ),

  /* ─────────── سلاح شخصي ─────────── */
  gunshot_rifle: build(
    "طلقة بندقية",
    "es",
    "src/motion/audio.ts",
    "playGunshot(false)",
    0.32,
    "إطلاق نار بشري: حركة fire أو تلقائي عند تحريك شخصية مسلحة.",
  ),
  gunshot_heavy: build(
    "رشقة رشاش ثقيل",
    "es",
    "src/motion/audio.ts",
    "playGunshot(true)",
    0.34,
    "رشقة مدفع آلي من مدرعة أو سيارة تكتيكية (autocannon).",
  ),
  cannon_blast: build(
    "قذيفة مدفع",
    "es",
    "src/motion/audio.ts",
    "playCannon()",
    0.75,
    "دبابة ومدفع ميداني عند سلاح cannon. يهزّ الكاميرا أيضًا.",
  ),
  missile_launch: build(
    "إطلاق صاروخ",
    "es",
    "src/motion/audio.ts",
    "playMissileLaunch(dur)",
    1.2,
    "صاروخ أو راجمة صواريخ أو إطلاق شعلة. تتبعه ذيول دخانية.",
  ),

  /* ─────────── قتال قريب ─────────── */
  punch_light: build(
    "لكمة",
    "es",
    "src/motion/audio.ts",
    "playPunchOrKick(false)",
    0.2,
    "حركة punch أو ضربة يد سريعة.",
  ),
  punch_heavy: build(
    "ركلة / ضربة ثقيلة",
    "es",
    "src/motion/audio.ts",
    "playPunchOrKick(true)",
    0.22,
    "حركة kick أو تحطّم صندوق خشبي (crate_smash).",
  ),

  /* ─────────── دمّر وتهشّم ─────────── */
  explosion_large: build(
    "انفجار كبير",
    "es",
    "src/motion/audio.ts",
    "playExplosion()",
    1.6,
    "مؤثر explosion وأي إصابة صاروخ. أهم صوت في المعارك.",
  ),
  glass_shatter: build(
    "تهشّم زجاج",
    "es",
    "src/motion/audio.ts",
    "playGlassShatter()",
    0.4,
    "جدار زجاجي (glass_shatter) وشرر معدني (sparks).",
  ),
  wood_crack: build(
    "تحطّم خشب",
    "es",
    "src/motion/audio.ts",
    "playPunchOrKick(true)",
    0.22,
    "صناديق خشبية (crate_smash). يستخدم صوت اللكمة الثقيلة افتراضيًا.",
  ),
  flare_pop: build(
    "إطلاق شعلة",
    "es",
    "src/motion/audio.ts",
    "playMissileLaunch(0.8)",
    0.8,
    "مؤثر flare المضيء.",
  ),

  /* ─────────── موسيقى المشهد (14 مسارًا) ─────────── */
  music_epic_tension: music(
    "توتر ملحمي",
    "أوتار جهيرة عميقة. قبل القرار أو الانفجار.",
  ),
  music_war_drums: music("طبول المعركة", "إيقاع طبول ثقيل. للتقدّم والاقتحام."),
  music_heroic_brass: music(
    "نصر بطولي",
    "نحاسيات عريضة وطبل وقور. للانتصار والختام.",
  ),
  music_heartbeat: music("نبض القلب", "نبض مزدوج منخفض. للترقّب والخطر القريب."),
  music_mystery_drone: music(
    "غموض",
    "طنين منخفض ونغمات عالية متباعدة. للأسرار والليل.",
  ),
  music_emotional_piano: music(
    "بيانو دافئ",
    "نغمات متباعدة ناعمة. للسرد والنهايات الإنسانية.",
  ),
  music_sad_strings: music(
    "أوتار حزينة",
    "وتريات بطيئة مرتجفة. للوداع والفقد.",
  ),
  music_oud_melody: music(
    "نغمة شرقية",
    "نقر وتري على سلّم شرقي. للتاريخ والأسواق والقوافل.",
  ),
  music_tech_pulse: music(
    "نبض تقني",
    "تتابع إلكتروني سريع. للشروحات والخرائط.",
  ),
  music_desert_wind: music("رياح الصحراء", "هسيس هواء مفتوح بلا لحن."),
  music_city_rain: music("مطر المدينة", "مطر متواصل. لليل والغموض."),
  music_market_ambience: music(
    "ضجيج السوق",
    "همهمة وأصوات متقطعة. للأسواق والساحات.",
  ),
  music_night_crickets: music("ليل هادئ", "صرير ليلي متقطع. للمخيمات والقرى."),
  music_silence: music("صمت مكتوب", "لا صوت. يوقف الموسيقى الحالية بسلاسة."),
};

export type SoundAssetId = keyof typeof SOUND_DEFS;
export const SOUNDS: Record<SoundAssetId, SoundDef & { id: SoundAssetId }> =
  withIds(SOUND_DEFS);

/** كل أصوات المؤثرات (بدون موسيقى) — للتحقق السريع. */
export const SFX_IDS = (Object.keys(SOUNDS) as SoundAssetId[]).filter(
  (id) => SOUNDS[id].kind === "sfx",
);
export const MUSIC_SOUND_IDS = (Object.keys(SOUNDS) as SoundAssetId[]).filter(
  (id) => SOUNDS[id].kind === "music",
);

/** خريطة مسار الموسيقى في المشهد ← مفتاح الصوت. */
export const MUSIC_SOUND_MAP: Record<string, SoundAssetId> = {
  epic_tension: "music_epic_tension",
  war_drums: "music_war_drums",
  heroic_brass: "music_heroic_brass",
  heartbeat: "music_heartbeat",
  mystery_drone: "music_mystery_drone",
  emotional_piano: "music_emotional_piano",
  sad_strings: "music_sad_strings",
  oud_melody: "music_oud_melody",
  tech_pulse: "music_tech_pulse",
  desert_wind: "music_desert_wind",
  city_rain: "music_city_rain",
  market_ambience: "music_market_ambience",
  night_crickets: "music_night_crickets",
  silence: "music_silence",
};

/** أسماء صوتية إضافية يمكن استخدامها في خريطة التجاوز (audio-map.json). */
export type SoundMap = Partial<Record<SoundAssetId, string>>;
