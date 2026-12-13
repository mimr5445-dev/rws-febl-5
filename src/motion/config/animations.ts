import { withIds } from "./shared";

/**
 * ═════════════════════════════ ملف الحركات والكاميرات والمؤثرات ═════════════════════════════
 * ثلاثة عائلات في ملف واحد لأنها «لغة الحركة» التي يختار منها المخرج:
 *   ANIMATIONS  : 32 حركة جسمانية (مشي، قتال، تعبير، حياة)
 *   CAMERA_MODES: 22 وضعية كاميرا سينمائية
 *   VFX_EFFECTS : 7 مؤثرات بصرية
 *
 * ── كيف أضيف/أستبدل حركة؟
 *   1) سطر anim(...) هنا.
 *   2) الكود الفعلي في src/motion/humanoid-extra.ts ← extraClipPose (case بالمفتاح).
 *      أو حركة ضمن الحركات الأساسية في humanoid.ts ← evaluateClip.
 *   3) المدة الافتراضية للحركة تُكتب في MotionStudio.tsx ← actOn.
 *
 * ── كيف أعدّل الكاميرا؟
 *   ● الاسم أو الوصف هنا.
 *   ● مسار الكاميرا في src/motion/engine.ts ← updateCamera (case بالمفتاح).
 *
 * ── كيف أعدّل المؤثر؟
 *   ● الاسم هنا. الشكل في src/motion/vfx.ts (spawn…) والربط في engine.ts.
 *
 * ── لا تغيّر مفتاحًا منشورًا: المشاريع المحفوظة تعتمد عليه.
 */

/* ───────────── الحركات ───────────── */
export type AnimCategory = "move" | "combat" | "express" | "life";
export const ANIM_CATEGORIES: Record<AnimCategory, string> = {
  move: "تنقّل",
  combat: "قتال",
  express: "تعبير",
  life: "حياة",
};
const anim = (name: string, category: AnimCategory, desc: string) => ({
  name,
  category,
  desc,
});
const ANIM_DEFS = {
  idle: anim("وقوف حيّ", "move", "تنفّس ونقل وزن والتفاتة طبيعية."),
  walk: anim("مشي", "move", "دورة خطوة بثني الركبة وتأرجح الذراعين."),
  run: anim("ركض", "move", "انحناء الجذع واندفاع الركبة وضخ المرفقين."),
  sneak: anim("تسلّل", "move", "مشي منخفض حذر مع التفات متوتر."),
  crawl: anim("زحف", "move", "انبطاح كامل وتقدّم بالذراعين والركبتين."),
  jump: anim("قفز", "move", "انثناء ثم اندفاع للأعلى وهبوط."),
  dodge: anim("مراوغة", "move", "انحراف جانبي سريع وانخفاض."),
  crouch: anim("انخفاض", "move", "جثوّ على ركبة خلف ساتر."),
  look_around: anim("ترقّب", "move", "مسح الأفق باليد فوق العين والتفات واسع."),
  aim: anim("تصويب", "combat", "وقفة ثابتة بكلتا اليدين نحو الهدف."),
  fire: anim("إطلاق نار", "combat", "ارتداد في الذراعين والكتف مع وميض وصوت."),
  punch: anim("لكمة", "combat", "لفّ الورك والكتف وامتداد الذراع."),
  kick: anim("ركلة", "combat", "رفع الركبة وركلة أمامية مع توازن."),
  throw: anim(
    "رمي قنبلة",
    "combat",
    "سحب الذراع للخلف ثم قذف يدوي ينتهي بانفجار.",
  ),
  hit: anim("تأثّر بضربة", "combat", "تراجع وتعثّر ثم استعادة توازن."),
  fall: anim("سقوط", "combat", "انهيار كامل على الأرض."),
  point: anim("إشارة وأمر", "express", "مدّ الذراع بحزم نحو الهدف."),
  talk: anim("حديث", "express", "إيماءات يدين وحركة رأس وفك."),
  wave: anim("تلويح", "express", "رفع اليد والتلويح."),
  salute: anim("تحية عسكرية", "express", "استقامة ورفع الكف إلى الجبين."),
  celebrate: anim("انتصار", "express", "رفع الذراعين عاليًا."),
  clap: anim("تصفيق", "express", "تصفيق إيقاعي بكلتا اليدين."),
  bow: anim("انحناءة احترام", "express", "انحناء الجذع واليد على الصدر."),
  shout: anim("صراخ", "express", "اندفاع للأمام وفم مفتوح وقبضتان مشدودتان."),
  laugh: anim("ضحك", "express", "رأس للخلف واهتزاز الجذع."),
  cry: anim("بكاء", "express", "وجه في الكفين وارتجاف الكتفين."),
  think: anim("تفكير", "express", "يد على الذقن وميل الرأس."),
  sit: anim("جلوس", "life", "جلوس على مقعد يظهر تلقائيًا."),
  kneel: anim("جثوّ", "life", "ركبتان على الأرض. للحزن أو الاستسلام."),
  pray: anim("دعاء", "life", "رفع الكفين أمام الصدر."),
  handshake: anim("مصافحة", "life", "مدّ اليد اليمنى وهزّها."),
  phone: anim("مكالمة", "life", "يد على الأذن وحديث هادئ."),
};
export type AnimClipId = keyof typeof ANIM_DEFS;
export const ANIMATIONS: Record<
  AnimClipId,
  { id: AnimClipId; name: string; category: AnimCategory; desc: string }
> = withIds(ANIM_DEFS);

/* ───────────── الكاميرات ───────────── */
const cam = (name: string, desc: string) => ({ name, desc });
const CAMERA_DEFS = {
  free_orbit: cam("حرة (لمس)", "تدوير وتقريب باليد."),
  establishing: cam("تأسيسية", "انجراف بطيء يكشف المكان."),
  follow_smooth: cam("تتبّع", "تتبع الهدف بنعومة."),
  close_up: cam("قريبة", "تقترب من الوجه."),
  over_shoulder: cam("خلف الكتف", "للحوار والمواجهة."),
  low_hero: cam("بطولية منخفضة", "من الأسفل لتضخيم الهيبة."),
  crane_rise: cam("رافعة صاعدة", "ترتفع لتكشف الاتساع."),
  orbit_dramatic: cam("دوران درامي", "تدور حول الهدف في الذروة."),
  handheld_action: cam("محمولة", "اهتزاز مصوّر للأكشن."),
  top_tactical: cam("علوية تكتيكية", "منظور خريطة العمليات."),
  dolly_track: cam("سكة جانبية", "انزلاق جانبي بمحاذاة الهدف."),
  dutch_tension: cam("مائلة", "إمالة تعكس الخطر."),
  pull_back: cam("تراجع كاشف", "تبدأ قريبة ثم تبتعد لتكشف المشهد."),
  push_in: cam("اقتراب بطيء", "تبدأ واسعة وتنتهي قريبة."),
  whip_pan: cam("مسح خاطف", "التفاتة سريعة نحو الهدف."),
  birds_eye: cam("عين الطائر", "عمودية من الأعلى مع دوران بطيء."),
  ground_level: cam("مستوى الأرض", "ملاصقة للأرض تتابع الأقدام والعجلات."),
  pov: cam("منظور الشخصية", "ترى ما تراه الشخصية."),
  two_shot: cam("لقطة ثنائية", "تجمع الهدف وأقرب شخصية إليه."),
  vertigo: cam("دوخة (دولي زوم)", "اقتراب مع اتساع العدسة لإحساس الصدمة."),
  rear_follow: cam("ملاحقة خلفية", "خلف الهدف في اتجاه حركته."),
  side_profile: cam("جانبية", "بروفايل جانبي ثابت."),
};
export type CameraModeId = keyof typeof CAMERA_DEFS;
export const CAMERA_MODES: Record<
  CameraModeId,
  { id: CameraModeId; name: string; desc: string }
> = withIds(CAMERA_DEFS);

/* ───────────── الصوت ───────────── */
const track = (name: string, sidecar: string) => ({ name, sidecar });
const MUSIC_DEFS = {
  epic_tension: track(
    "توتر ملحمي",
    "أوتار جهيرة عميقة. قبل القرار أو الانفجار.",
  ),
  war_drums: track("طبول المعركة", "إيقاع طبول ثقيل. للتقدّم والاقتحام."),
  heroic_brass: track(
    "نصر بطولي",
    "نحاسيات عريضة وطبل وقور. للانتصار والختام.",
  ),
  heartbeat: track("نبض القلب", "نبض مزدوج منخفض. للترقّب والخطر القريب."),
  mystery_drone: track(
    "غموض",
    "طنين منخفض ونغمات عالية متباعدة. للأسرار والليل.",
  ),
  emotional_piano: track(
    "بيانو دافئ",
    "نغمات متباعدة ناعمة. للسرد والنهايات الإنسانية.",
  ),
  sad_strings: track("أوتار حزينة", "وتريات بطيئة مرتجفة. للوداع والفقد."),
  oud_melody: track(
    "نغمة شرقية",
    "نقر وتري على سلّم شرقي. للتاريخ والأسواق والقوافل.",
  ),
  tech_pulse: track("نبض تقني", "تتابع إلكتروني سريع. للشروحات والخرائط."),
  desert_wind: track("رياح الصحراء", "هسيس هواء مفتوح بلا لحن."),
  city_rain: track("مطر المدينة", "مطر متواصل. لليل والغموض."),
  market_ambience: track(
    "ضجيج السوق",
    "همهمة وأصوات متقطعة. للأسواق والساحات.",
  ),
  night_crickets: track("ليل هادئ", "صرير ليلي متقطع. للمخيمات والقرى."),
  silence: track("صمت مكتوب", "توقف مقصود للموسيقى يرفع وقع اللحظة."),
};
export type MusicTrackId = keyof typeof MUSIC_DEFS;
export const MUSIC_TRACKS: Record<
  MusicTrackId,
  { id: MusicTrackId; name: string; sidecar: string }
> = withIds(MUSIC_DEFS);

/* ───────────── المؤثرات ───────────── */
const VFX_DEFS = {
  explosion: {
    name: "انفجار",
    desc: "وميض وكرة نار ودخان وحلقة صدمة وشظايا وأثر حرق.",
  },
  glass_shatter: {
    name: "تهشّم زجاج",
    desc: "شظايا زجاجية فيزيائية وصوت تحطم.",
  },
  crate_smash: { name: "تحطّم صناديق", desc: "أخشاب متطايرة وغبار." },
  smoke_screen: {
    name: "ستار دخاني",
    desc: "سحابة رمادية واسعة تبقى ثوانيَ طويلة.",
  },
  fire: { name: "حريق", desc: "لهب مستمر ودخان وضوء متراقص لسبع ثوانٍ." },
  flare: {
    name: "شعلة مضيئة",
    desc: "شعلة حمراء تصعد وتنير المشهد ثم تهبط ببطء.",
  },
  sparks: { name: "شرر", desc: "شرر متطاير ووميض قصير." },
};
export type VfxEffectId = keyof typeof VFX_DEFS;
export const VFX_EFFECTS: Record<
  VfxEffectId,
  { id: VfxEffectId; name: string; desc: string }
> = withIds(VFX_DEFS);
