import { withIds } from "./shared";
import { EMOTIONS, type EmotionId } from "./emotions";
export { EMOTIONS, type EmotionId } from "./emotions";

/**
 * ═════════════════════════════ ملف الشخصيات ═════════════════════════════
 * كل ما يخص الشخصيات في مكان واحد:
 *   1) الشكل والطباع والزيّ (لا يحتاج رسمًا جديدًا — ألوان وخصائص جاهزة)
 *   2) صوت الحوار: لكل شخصية سجل أصوات (VOICE_CAST) مع طريقة استبدال ملفاته
 *
 * ── كيف أستبدل شخصية؟
 *   ● ببصمة جديدة: انسخ سطر person(...) كاملًا وغيّر المفتاح والألوان والملاحظات.
 *   ● بنفس القالب فقط: غيّر name / en / role / sidecar / الألوان [معطف، قميص، سروال، بشرة، شعر، لون مميز]
 *   ● بشكل أو غطاء رأس جديد: أضف الخيار في Headgear ثم ارسمه في humanoid-extra.ts ← buildExtraLooks
 *   ● بحركة أو تعبير جديد: هذا في ملف animations.ts لا هنا.
 *
 * ── كيف أستبدل صوت الشخصية؟
 *   ● ملفات الحوار في public/motion/voice/<id>/<slot>.mp3 (أو ogg/wav).
 *     slots: greeting، battle، sad، explain، warning، crowd
 *   ● أو من الواجهة: «الملفات» ← «الأصوات» ← «حوار الشخصيات» ← اختر وارفع.
 *   ● أو عبّئ replacement في مكانه هنا مباشرة.
 *   ● أسماء الملفات العربية (مثل راشد.mp3) تعمل أيضًا؛ كل شيء بجانب الملف يُقرأ من مجلدها.
 */

export type CharacterGroup = "military" | "civil" | "pro" | "history" | "epic";
export const CHARACTER_GROUPS: Record<CharacterGroup, string> = {
  military: "عسكريون",
  civil: "مدنيون",
  pro: "مهنيون",
  history: "تاريخيون",
  epic: "ملحميون",
};
export type Headgear =
  | "none"
  | "scarf"
  | "beret"
  | "turban"
  | "helmet"
  | "hood"
  | "keffiyeh"
  | "cap"
  | "hijab"
  | "crown"
  | "hat"
  | "pilot"
  | "knight";
export type HairStyle = "short" | "long" | "bun" | "bald";
export type CharacterProp =
  | "none"
  | "rifle"
  | "notebook"
  | "staff"
  | "tablet"
  | "sword"
  | "bag"
  | "camera"
  | "medkit"
  | "cane";

export interface CharacterBase {
  name: string;
  en: string;
  role: string;
  group: CharacterGroup;
  sidecar: string;
  height: number;
  build: number;
  jacket: number;
  shirt: number;
  pants: number;
  skin: number;
  hair: number;
  accent: number;
  headgear: Headgear;
  hairStyle: HairStyle;
  beard: boolean;
  beardWhite: boolean;
  cloak: boolean;
  scarfTail: boolean;
  robe: boolean;
  glasses: boolean;
  prop: CharacterProp;
  defaultEmotion: EmotionId;
}
type Look = Partial<
  Pick<
    CharacterBase,
    | "height"
    | "build"
    | "headgear"
    | "hairStyle"
    | "beard"
    | "beardWhite"
    | "cloak"
    | "scarfTail"
    | "robe"
    | "glasses"
    | "prop"
    | "defaultEmotion"
  >
>;
function person(
  name: string,
  en: string,
  role: string,
  group: CharacterGroup,
  sidecar: string,
  c: [number, number, number, number, number, number],
  look: Look = {},
): CharacterBase {
  return {
    name,
    en,
    role,
    group,
    sidecar,
    jacket: c[0],
    shirt: c[1],
    pants: c[2],
    skin: c[3],
    hair: c[4],
    accent: c[5],
    height: 1,
    build: 1,
    headgear: "none",
    hairStyle: "short",
    beard: false,
    beardWhite: false,
    cloak: false,
    scarfTail: false,
    robe: false,
    glasses: false,
    prop: "none",
    defaultEmotion: "neutral",
    ...look,
  };
}

const CHARACTER_DEFS = {
  rashid: person(
    "راشد",
    "RASHID · COMMANDER",
    "قائد ميداني",
    "military",
    "حازم غاضب بمعطف تكتيكي فحمي ووشاح نحاسي يتطاير. للمواجهات الحاسمة والقيادة.",
    [0x25282e, 0x1a1c20, 0x191b1f, 0xc28f66, 0x161210, 0xd46a29],
    {
      height: 1.04,
      build: 1.08,
      headgear: "scarf",
      beard: true,
      scarfTail: true,
      prop: "rifle",
      defaultEmotion: "angry",
    },
  ),
  fares: person(
    "النقيب فارس",
    "CAPT. FARES",
    "ضابط عمليات",
    "military",
    "ضابط منضبط بزي زيتوني وبيريه وبندقية. للتحية العسكرية والتصويب وتنسيق الآليات.",
    [0x3b442d, 0x2c3221, 0x2f3524, 0xb8845c, 0x151310, 0x1f2618],
    {
      height: 1.05,
      build: 1.1,
      headgear: "beret",
      beard: true,
      prop: "rifle",
      defaultEmotion: "focused",
    },
  ),
  tariq: person(
    "طارق",
    "TARIQ · BREACHER",
    "مقاتل اقتحام",
    "military",
    "مقتحم بدرع ثقيل وخوذة. للقتال القريب واللكم والركل والتسلل.",
    [0x22262b, 0x181a1e, 0x1e2126, 0xb6845e, 0x141210, 0x9c3d2d],
    {
      height: 1.08,
      build: 1.16,
      headgear: "helmet",
      beard: true,
      prop: "rifle",
      defaultEmotion: "angry",
    },
  ),
  sniper: person(
    "صقر",
    "SAQR · SNIPER",
    "قنّاص",
    "military",
    "قناص صامت بغطاء رأس وعباءة تمويه خضراء. للكمائن والترقّب من بعيد.",
    [0x2e3a2a, 0x232b20, 0x29301f, 0xb98a62, 0x15120f, 0x4a5a3a],
    {
      height: 1.02,
      build: 0.98,
      headgear: "hood",
      cloak: true,
      prop: "rifle",
      defaultEmotion: "focused",
    },
  ),
  medic: person(
    "سلمى",
    "SALMA · MEDIC",
    "مسعفة ميدانية",
    "military",
    "مسعفة بسترة بيضاء وحقيبة إسعاف حمراء العلامة. لمشاهد الإنقاذ والإنسانية وسط الخطر.",
    [0xe6e2da, 0xc9c4bb, 0x2b3340, 0xd2a47c, 0x2a1b14, 0xc23b33],
    {
      height: 0.95,
      build: 0.9,
      headgear: "hijab",
      prop: "medkit",
      defaultEmotion: "focused",
    },
  ),
  pilot: person(
    "الطيار مازن",
    "PILOT MAZEN",
    "طيار مقاتل",
    "military",
    "طيار ببدلة طيران وخوذة بقناع. لمشاهد القواعد الجوية والإقلاع.",
    [0x4a5548, 0x39413a, 0x424c40, 0xc0906a, 0x1a1512, 0xd9a23c],
    { height: 1.03, build: 1.02, headgear: "pilot", defaultEmotion: "focused" },
  ),
  general: person(
    "الجنرال",
    "THE GENERAL",
    "قائد أركان",
    "military",
    "قائد مسن بقبعة عسكرية ولحية بيضاء وعصا قيادة. لغرف العمليات والخطط.",
    [0x2c3324, 0x23291c, 0x262b1f, 0xb9875f, 0xbfb8ac, 0xc9a24a],
    {
      height: 1.04,
      build: 1.12,
      headgear: "cap",
      beard: true,
      beardWhite: true,
      prop: "cane",
      defaultEmotion: "focused",
    },
  ),
  dania: person(
    "دانيا",
    "DANIA · JOURNALIST",
    "صحفية مراسلة",
    "civil",
    "مراسلة بمعطف فيروزي وشعر طويل ودفتر. للسرد والشهادة وسط الأحداث.",
    [0x1d4d54, 0x283238, 0x1a1d21, 0xd4a47e, 0x1c1410, 0xd99b52],
    {
      height: 0.94,
      build: 0.88,
      hairStyle: "long",
      scarfTail: true,
      prop: "notebook",
      defaultEmotion: "focused",
    },
  ),
  salim: person(
    "الشيخ سليم",
    "ELDER SALIM",
    "راوي الحارة",
    "civil",
    "مسنّ بعباءة رملية ولحية بيضاء وعمامة وعصا. للقصص والمشاهد الإنسانية.",
    [0x6b6052, 0x4c443a, 0x3a342c, 0xc2936c, 0xe2dcd2, 0xd9ccb7],
    {
      height: 0.97,
      build: 0.96,
      headgear: "turban",
      beard: true,
      beardWhite: true,
      cloak: true,
      robe: true,
      prop: "staff",
    },
  ),
  yusuf: person(
    "الطفل يوسف",
    "YUSUF · CHILD",
    "طفل",
    "civil",
    "طفل صغير بقميص أزرق. يضيف البراءة والأثر العاطفي لأي مشهد.",
    [0x3f6f9a, 0xe0d6c4, 0x33363d, 0xd6a680, 0x1b1410, 0xe8b23f],
    { height: 0.66, build: 0.78, defaultEmotion: "happy" },
  ),
  umm_khaled: person(
    "أم خالد",
    "UMM KHALED",
    "أمّ",
    "civil",
    "أمّ بعباءة داكنة وحجاب. لمشاهد الوداع والانتظار والدعاء.",
    [0x3a2f3a, 0x2c242c, 0x241e24, 0xcf9f7a, 0x1c1410, 0x6b4a5e],
    {
      height: 0.93,
      build: 0.95,
      headgear: "hijab",
      robe: true,
      prop: "bag",
      defaultEmotion: "sad",
    },
  ),
  merchant: person(
    "التاجر أبو سعيد",
    "THE MERCHANT",
    "تاجر السوق",
    "civil",
    "تاجر بثوب فاتح وغترة وحقيبة. للأسواق والمساومة والحياة اليومية.",
    [0xc9bda6, 0xb3a78f, 0x8f846f, 0xba8a62, 0x1a1410, 0xb23a32],
    {
      build: 1.12,
      headgear: "keffiyeh",
      robe: true,
      beard: true,
      prop: "bag",
      defaultEmotion: "happy",
    },
  ),
  farmer: person(
    "الفلاح",
    "THE FARMER",
    "مزارع",
    "civil",
    "مزارع بقبعة قش وملابس ترابية وعصا. للقرى والحقول.",
    [0x5a6b3f, 0x8b7b58, 0x4a3f2c, 0xa9754e, 0x1c1510, 0xd8bc6a],
    { build: 1.02, headgear: "hat", beard: true, prop: "staff" },
  ),
  worker: person(
    "العامل",
    "THE WORKER",
    "عامل ميداني",
    "civil",
    "عامل بسترة برتقالية وقبعة صفراء. للموانئ والقواعد والمصانع.",
    [0xd9772b, 0x394048, 0x2f3a4a, 0xb9865e, 0x17130f, 0xf0c330],
    { height: 1.02, build: 1.06, headgear: "cap" },
  ),
  layla: person(
    "ليلى",
    "LAYLA · ENGINEER",
    "مهندسة وتقنية",
    "pro",
    "مهندسة بسترة كحلية وحاسوب لوحي. للشروحات التقنية والحوارات المعاصرة.",
    [0x243652, 0xc8c3ba, 0x1a1e26, 0xd6a884, 0x211712, 0x4d92a8],
    {
      height: 0.95,
      build: 0.89,
      hairStyle: "bun",
      prop: "tablet",
      defaultEmotion: "happy",
    },
  ),
  zaid: person(
    "زيد",
    "ZAID · SPEAKER",
    "مقدّم ومفكر",
    "pro",
    "متحدث عصري بسترة داكنة وقميص دافئ. للتنمية الذاتية والكتب والوثائقيات.",
    [0x2a2420, 0xd4b68c, 0x1b1918, 0xc8956e, 0x1b1511, 0xc47b3a],
    { height: 1.02, beard: true },
  ),
  doctor: person(
    "الطبيبة هدى",
    "DR. HUDA",
    "طبيبة",
    "pro",
    "طبيبة بمعطف أبيض ونظارة وحاسوب لوحي. للصحة والعلوم والشرح.",
    [0xf1efea, 0x8fb8c4, 0x2f3b46, 0xd3a680, 0x24170f, 0x3f9aa8],
    {
      height: 0.96,
      build: 0.9,
      headgear: "hijab",
      glasses: true,
      prop: "tablet",
      defaultEmotion: "focused",
    },
  ),
  teacher: person(
    "الأستاذ كريم",
    "TEACHER KAREEM",
    "معلّم",
    "pro",
    "معلم بسترة بنية ونظارة ودفتر. للدروس والتبسيط.",
    [0x5b4632, 0xe2d9c6, 0x2e2a26, 0xc2906a, 0x2a2019, 0x8a5a2b],
    { build: 0.98, glasses: true, beard: true, prop: "notebook" },
  ),
  businessman: person(
    "رجل الأعمال",
    "THE EXECUTIVE",
    "مدير تنفيذي",
    "pro",
    "بدلة رسمية داكنة وقميص أبيض وحقيبة. للمال والإدارة والقرارات.",
    [0x1c2230, 0xf0eee9, 0x1a1e28, 0xc69470, 0x15110e, 0x9a2f2a],
    { height: 1.03, build: 1.04, prop: "bag" },
  ),
  cameraman: person(
    "المصوّر",
    "THE CAMERAMAN",
    "مصوّر ميداني",
    "pro",
    "مصوّر بقبعة وكاميرا محمولة. لمشاهد التغطية وكواليس التصوير.",
    [0x2b2f36, 0x4a4f57, 0x23262c, 0xbd8b64, 0x17120f, 0xe0a23a],
    { headgear: "cap", prop: "camera", defaultEmotion: "focused" },
  ),
  sultan: person(
    "السلطان",
    "THE SULTAN",
    "حاكم",
    "history",
    "حاكم بعباءة قرمزية وتاج ذهبي وسيف. لمجالس الحكم والقرارات المصيرية.",
    [0x7a1f24, 0xc9a24a, 0x3a1518, 0xbf8d66, 0x18120e, 0xe2b84a],
    {
      height: 1.06,
      build: 1.14,
      headgear: "crown",
      beard: true,
      cloak: true,
      robe: true,
      prop: "sword",
      defaultEmotion: "focused",
    },
  ),
  knight: person(
    "الفارس",
    "THE KNIGHT",
    "فارس مدرّع",
    "history",
    "فارس بدرع فولاذي وخوذة بريشة وعباءة حمراء وسيف. للملاحم والحراسة.",
    [0x7d848c, 0x4a4f56, 0x3a3e44, 0xb8875f, 0x14110f, 0xb3261e],
    {
      height: 1.08,
      build: 1.16,
      headgear: "knight",
      cloak: true,
      prop: "sword",
      defaultEmotion: "focused",
    },
  ),
  scholar: person(
    "العالم الحكيم",
    "THE SCHOLAR",
    "عالم وفيلسوف",
    "history",
    "عالم بعمامة بيضاء وثوب أخضر داكن وكتاب. للعلم والمشورة والحكمة.",
    [0x1f4a4a, 0xd8ccb4, 0x2a3a3a, 0xc3936b, 0xdcd5c8, 0xf0e9da],
    {
      height: 0.99,
      build: 0.98,
      headgear: "turban",
      beard: true,
      beardWhite: true,
      robe: true,
      prop: "notebook",
    },
  ),
  sage: person(
    "الزاهد",
    "THE ASCETIC",
    "حكيم زاهد",
    "history",
    "حكيم نحيل أصلع بنظارة مستديرة ورداء أبيض وعكاز. للسلم والصبر والمبادئ.",
    [0xeee8dc, 0xe2dccf, 0xd8d2c5, 0xa8744c, 0x888078, 0xb07a3a],
    {
      height: 0.92,
      build: 0.84,
      hairStyle: "bald",
      glasses: true,
      robe: true,
      prop: "cane",
    },
  ),
  caravan: person(
    "قائد القافلة",
    "CARAVAN LEADER",
    "دليل الصحراء",
    "history",
    "دليل بثوب رملي وغترة زرقاء وعصا. لطرق التجارة والرحلات.",
    [0x8a6a42, 0x6f5636, 0x4f3d28, 0xb07c52, 0x15110e, 0x2f6f8a],
    {
      height: 1.03,
      build: 1.06,
      headgear: "keffiyeh",
      beard: true,
      robe: true,
      scarfTail: true,
      prop: "staff",
    },
  ),
  guardian: person(
    "الحارس الغامض",
    "OBSIDIAN GUARDIAN",
    "شخصية ملحمية",
    "epic",
    "عباءة طويلة متطايرة وغطاء رأس وتفاصيل نحاسية. للملاحم والغموض.",
    [0x18161a, 0x29211d, 0x121114, 0xb88c6a, 0x111012, 0xd8a657],
    {
      height: 1.1,
      build: 1.06,
      headgear: "hood",
      cloak: true,
      scarfTail: true,
      prop: "staff",
      defaultEmotion: "focused",
    },
  ),
  shadow: person(
    "الظل",
    "THE SHADOW",
    "الخصم",
    "epic",
    "خصم بسواد كامل وغطاء رأس ووشاح أحمر وسيف. للكمائن والمطاردات.",
    [0x0f0f12, 0x17171b, 0x0c0c0e, 0x9c7a66, 0x0a0a0c, 0xc21f2a],
    {
      height: 1.09,
      build: 1.08,
      headgear: "hood",
      cloak: true,
      scarfTail: true,
      prop: "sword",
      defaultEmotion: "angry",
    },
  ),
  robot: person(
    "الآلي R-7",
    "UNIT R-7",
    "مساعد آلي",
    "epic",
    "هيكل معدني فضي بخوذة وواقٍ داكن وتفاصيل سماوية. لشروحات الذكاء الاصطناعي والتقنية.",
    [0xaeb6bd, 0x6f7780, 0x8a929a, 0xc9d0d6, 0x30363c, 0x38c8e0],
    { height: 1.04, build: 1.1, headgear: "helmet" },
  ),
};
export type CharacterAssetId = keyof typeof CHARACTER_DEFS;
export interface CharacterSpec extends CharacterBase {
  id: CharacterAssetId;
}
export const CHARACTERS: Record<CharacterAssetId, CharacterSpec> =
  withIds(CHARACTER_DEFS);

/**
 * ── سجل أصوات الشخصيات ──
 * وظيفة كل خانة:
 *   greeting : أول ظهور أو تحية
 *   battle   : قتال أو أمر ميداني
 *   sad      : حزن ووداع وذكرى
 *   explain  : شرح وتعليم
 *   warning  : تحذير وخطر
 *   crowd    : أصوات جماعية (إن استخدمتها في مشاهد السوق أو المعركة)
 * الاسم الظاهر «tone» يوضح النبرة المطلوبة عند التسجيل.
 */
export type VoiceSlot =
  "greeting" | "battle" | "sad" | "explain" | "warning" | "crowd";

export interface VoiceProfile {
  /** الاسم كما سيظهر في مخزن الأصوات */
  name: string;
  /** وصف النبرة — اتبعه عند التسجيل أو في محرك تحويل النص إلى كلام */
  tone: string;
  /** لغة الأفضلية للتسجيل */
  language: "ar" | "ar-SA" | "ar-EG" | "ar-SY" | "ar-YE";
  /** مجلد الملفات: public/motion/voice/<folder>/ */
  folder: string;
  /** خانة الحوار ← ملف الاستبدال (يملأه رفع الملفات، ويمكن تعديله يدويًا) */
  replacement: Partial<Record<VoiceSlot, string>>;
  /** تعطيل حوار هذه الشخصية عند العرض */
  muted?: boolean;
}

const v = (
  name: string,
  tone: string,
  language: VoiceProfile["language"] = "ar",
): Omit<VoiceProfile, "folder"> => ({ name, tone, language, replacement: {} });

export const VOICE_CAST: Record<CharacterAssetId, VoiceProfile> = {
  rashid: { ...v("راشد", "جهير بطيء، حزم قائد"), folder: "rashid" },
  fares: { ...v("فارس", "شاب منضبط رسمي"), folder: "fares" },
  tariq: { ...v("طارق", "خشن سريع مندفع"), folder: "tariq" },
  sniper: { ...v("صقر", "هامس بارد محسوب"), folder: "sniper" },
  medic: { ...v("سلمى", "دافئ واضح مطمئن"), folder: "medic" },
  pilot: { ...v("مازن", "هادئ احترافي"), folder: "pilot" },
  general: { ...v("الجنرال", "مسنّ جليل ثقيل"), folder: "general" },
  dania: { ...v("دانيا", "صحفية سريعة واثقة"), folder: "dania" },
  salim: { ...v("الشيخ سليم", "حكيم بطيء دافئ"), folder: "salim" },
  yusuf: { ...v("يوسف", "طفولي حيّ"), folder: "yusuf" },
  umm_khaled: { ...v("أم خالد", "أمّ حنون متعب"), folder: "umm_khaled" },
  merchant: { ...v("أبو سعيد", "تاجر مرح صاخب"), folder: "merchant" },
  farmer: { ...v("الفلاح", "ريفي بسيط"), folder: "farmer" },
  worker: { ...v("العامل", "عملي مشغول"), folder: "worker" },
  layla: { ...v("ليلى", "مثقفة حديثة"), folder: "layla" },
  zaid: { ...v("زيد", "متحدّث واثق واضح"), folder: "zaid" },
  doctor: { ...v("هدى", "طبيبة رصينة"), folder: "doctor" },
  teacher: { ...v("كريم", "ودود تعليمي"), folder: "teacher" },
  businessman: { ...v("رجل الأعمال", "رسمي مختصر"), folder: "businessman" },
  cameraman: { ...v("المصوّر", "حيوي مشغول"), folder: "cameraman" },
  sultan: { ...v("السلطان", "ملكي آمر"), folder: "sultan" },
  knight: { ...v("الفارس", "معدني محميّ"), folder: "knight" },
  scholar: { ...v("العالم", "هادئ فكري"), folder: "scholar" },
  sage: { ...v("الزاهد", "نفس عميق بطيء"), folder: "sage" },
  caravan: { ...v("قائد القافلة", "صحراوي مجرّب"), folder: "caravan" },
  guardian: { ...v("الحارس", "غامض صدى منخفض"), folder: "guardian" },
  shadow: { ...v("الظل", "عدائي متحكّم"), folder: "shadow" },
  robot: { ...v("R-7", "إلكتروني مباشر"), folder: "robot" },
};
