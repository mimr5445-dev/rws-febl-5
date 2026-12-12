export const MOTION_VERSION = "5.0.0";

function withIds<K extends string, V extends object>(defs: Record<K, V>): Record<K, V & { id: K }> {
  const out = {} as Record<K, V & { id: K }>;
  for (const key of Object.keys(defs) as K[]) out[key] = { ...defs[key], id: key };
  return out;
}

/* ───────────── المشاعر ───────────── */
export type EmotionId = "neutral" | "angry" | "fear" | "focused" | "happy" | "sad" | "surprised" | "tired";
export const EMOTIONS: Record<EmotionId, { id: EmotionId; name: string; desc: string }> = {
  neutral: { id: "neutral", name: "هادئ", desc: "ملامح متزنة وحركة طبيعية." },
  angry: { id: "angry", name: "غاضب", desc: "حاجبان مقطّبان وكتفان مشدودتان ومشية حادة." },
  fear: { id: "fear", name: "خائف", desc: "حاجبان مرفوعان وتقوّس دفاعي." },
  focused: { id: "focused", name: "مركّز", desc: "نظرة ثابتة وانضباط في الوقفة." },
  happy: { id: "happy", name: "سعيد", desc: "ارتفاع الذقن وخفة الحركة." },
  sad: { id: "sad", name: "حزين", desc: "رأس منخفض وكتفان منحنيتان." },
  surprised: { id: "surprised", name: "مندهش", desc: "حاجبان عاليان وفم مفتوح وتراجع خفيف." },
  tired: { id: "tired", name: "منهك", desc: "انحناء ثقيل وحركة بطيئة." },
};

/* ───────────── الشخصيات ───────────── */
export type CharacterGroup = "military" | "civil" | "pro" | "history" | "epic";
export const CHARACTER_GROUPS: Record<CharacterGroup, string> = {
  military: "عسكريون",
  civil: "مدنيون",
  pro: "مهنيون",
  history: "تاريخيون",
  epic: "ملحميون",
};
export type Headgear =
  | "none" | "scarf" | "beret" | "turban" | "helmet" | "hood"
  | "keffiyeh" | "cap" | "hijab" | "crown" | "hat" | "pilot" | "knight";
export type HairStyle = "short" | "long" | "bun" | "bald";
export type CharacterProp =
  | "none" | "rifle" | "notebook" | "staff" | "tablet" | "sword" | "bag" | "camera" | "medkit" | "cane";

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
    | "height" | "build" | "headgear" | "hairStyle" | "beard" | "beardWhite" | "cloak"
    | "scarfTail" | "robe" | "glasses" | "prop" | "defaultEmotion"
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
    name, en, role, group, sidecar,
    jacket: c[0], shirt: c[1], pants: c[2], skin: c[3], hair: c[4], accent: c[5],
    height: 1, build: 1, headgear: "none", hairStyle: "short", beard: false, beardWhite: false,
    cloak: false, scarfTail: false, robe: false, glasses: false, prop: "none", defaultEmotion: "neutral",
    ...look,
  };
}

const CHARACTER_DEFS = {
  rashid: person("راشد", "RASHID · COMMANDER", "قائد ميداني", "military",
    "حازم غاضب بمعطف تكتيكي فحمي ووشاح نحاسي يتطاير. للمواجهات الحاسمة والقيادة.",
    [0x25282e, 0x1a1c20, 0x191b1f, 0xc28f66, 0x161210, 0xd46a29],
    { height: 1.04, build: 1.08, headgear: "scarf", beard: true, scarfTail: true, prop: "rifle", defaultEmotion: "angry" }),
  fares: person("النقيب فارس", "CAPT. FARES", "ضابط عمليات", "military",
    "ضابط منضبط بزي زيتوني وبيريه وبندقية. للتحية العسكرية والتصويب وتنسيق الآليات.",
    [0x3b442d, 0x2c3221, 0x2f3524, 0xb8845c, 0x151310, 0x1f2618],
    { height: 1.05, build: 1.1, headgear: "beret", beard: true, prop: "rifle", defaultEmotion: "focused" }),
  tariq: person("طارق", "TARIQ · BREACHER", "مقاتل اقتحام", "military",
    "مقتحم بدرع ثقيل وخوذة. للقتال القريب واللكم والركل والتسلل.",
    [0x22262b, 0x181a1e, 0x1e2126, 0xb6845e, 0x141210, 0x9c3d2d],
    { height: 1.08, build: 1.16, headgear: "helmet", beard: true, prop: "rifle", defaultEmotion: "angry" }),
  sniper: person("صقر", "SAQR · SNIPER", "قنّاص", "military",
    "قناص صامت بغطاء رأس وعباءة تمويه خضراء. للكمائن والترقّب من بعيد.",
    [0x2e3a2a, 0x232b20, 0x29301f, 0xb98a62, 0x15120f, 0x4a5a3a],
    { height: 1.02, build: 0.98, headgear: "hood", cloak: true, prop: "rifle", defaultEmotion: "focused" }),
  medic: person("سلمى", "SALMA · MEDIC", "مسعفة ميدانية", "military",
    "مسعفة بسترة بيضاء وحقيبة إسعاف حمراء العلامة. لمشاهد الإنقاذ والإنسانية وسط الخطر.",
    [0xe6e2da, 0xc9c4bb, 0x2b3340, 0xd2a47c, 0x2a1b14, 0xc23b33],
    { height: 0.95, build: 0.9, headgear: "hijab", prop: "medkit", defaultEmotion: "focused" }),
  pilot: person("الطيار مازن", "PILOT MAZEN", "طيار مقاتل", "military",
    "طيار ببدلة طيران وخوذة بقناع. لمشاهد القواعد الجوية والإقلاع.",
    [0x4a5548, 0x39413a, 0x424c40, 0xc0906a, 0x1a1512, 0xd9a23c],
    { height: 1.03, build: 1.02, headgear: "pilot", defaultEmotion: "focused" }),
  general: person("الجنرال", "THE GENERAL", "قائد أركان", "military",
    "قائد مسن بقبعة عسكرية ولحية بيضاء وعصا قيادة. لغرف العمليات والخطط.",
    [0x2c3324, 0x23291c, 0x262b1f, 0xb9875f, 0xbfb8ac, 0xc9a24a],
    { height: 1.04, build: 1.12, headgear: "cap", beard: true, beardWhite: true, prop: "cane", defaultEmotion: "focused" }),
  dania: person("دانيا", "DANIA · JOURNALIST", "صحفية مراسلة", "civil",
    "مراسلة بمعطف فيروزي وشعر طويل ودفتر. للسرد والشهادة وسط الأحداث.",
    [0x1d4d54, 0x283238, 0x1a1d21, 0xd4a47e, 0x1c1410, 0xd99b52],
    { height: 0.94, build: 0.88, hairStyle: "long", scarfTail: true, prop: "notebook", defaultEmotion: "focused" }),
  salim: person("الشيخ سليم", "ELDER SALIM", "راوي الحارة", "civil",
    "مسنّ بعباءة رملية ولحية بيضاء وعمامة وعصا. للقصص والمشاهد الإنسانية.",
    [0x6b6052, 0x4c443a, 0x3a342c, 0xc2936c, 0xe2dcd2, 0xd9ccb7],
    { height: 0.97, build: 0.96, headgear: "turban", beard: true, beardWhite: true, cloak: true, robe: true, prop: "staff" }),
  yusuf: person("الطفل يوسف", "YUSUF · CHILD", "طفل", "civil",
    "طفل صغير بقميص أزرق. يضيف البراءة والأثر العاطفي لأي مشهد.",
    [0x3f6f9a, 0xe0d6c4, 0x33363d, 0xd6a680, 0x1b1410, 0xe8b23f],
    { height: 0.66, build: 0.78, defaultEmotion: "happy" }),
  umm_khaled: person("أم خالد", "UMM KHALED", "أمّ", "civil",
    "أمّ بعباءة داكنة وحجاب. لمشاهد الوداع والانتظار والدعاء.",
    [0x3a2f3a, 0x2c242c, 0x241e24, 0xcf9f7a, 0x1c1410, 0x6b4a5e],
    { height: 0.93, build: 0.95, headgear: "hijab", robe: true, prop: "bag", defaultEmotion: "sad" }),
  merchant: person("التاجر أبو سعيد", "THE MERCHANT", "تاجر السوق", "civil",
    "تاجر بثوب فاتح وغترة وحقيبة. للأسواق والمساومة والحياة اليومية.",
    [0xc9bda6, 0xb3a78f, 0x8f846f, 0xba8a62, 0x1a1410, 0xb23a32],
    { build: 1.12, headgear: "keffiyeh", robe: true, beard: true, prop: "bag", defaultEmotion: "happy" }),
  farmer: person("الفلاح", "THE FARMER", "مزارع", "civil",
    "مزارع بقبعة قش وملابس ترابية وعصا. للقرى والحقول.",
    [0x5a6b3f, 0x8b7b58, 0x4a3f2c, 0xa9754e, 0x1c1510, 0xd8bc6a],
    { build: 1.02, headgear: "hat", beard: true, prop: "staff" }),
  worker: person("العامل", "THE WORKER", "عامل ميداني", "civil",
    "عامل بسترة برتقالية وقبعة صفراء. للموانئ والقواعد والمصانع.",
    [0xd9772b, 0x394048, 0x2f3a4a, 0xb9865e, 0x17130f, 0xf0c330],
    { height: 1.02, build: 1.06, headgear: "cap" }),
  layla: person("ليلى", "LAYLA · ENGINEER", "مهندسة وتقنية", "pro",
    "مهندسة بسترة كحلية وحاسوب لوحي. للشروحات التقنية والحوارات المعاصرة.",
    [0x243652, 0xc8c3ba, 0x1a1e26, 0xd6a884, 0x211712, 0x4d92a8],
    { height: 0.95, build: 0.89, hairStyle: "bun", prop: "tablet", defaultEmotion: "happy" }),
  zaid: person("زيد", "ZAID · SPEAKER", "مقدّم ومفكر", "pro",
    "متحدث عصري بسترة داكنة وقميص دافئ. للتنمية الذاتية والكتب والوثائقيات.",
    [0x2a2420, 0xd4b68c, 0x1b1918, 0xc8956e, 0x1b1511, 0xc47b3a],
    { height: 1.02, beard: true }),
  doctor: person("الطبيبة هدى", "DR. HUDA", "طبيبة", "pro",
    "طبيبة بمعطف أبيض ونظارة وحاسوب لوحي. للصحة والعلوم والشرح.",
    [0xf1efea, 0x8fb8c4, 0x2f3b46, 0xd3a680, 0x24170f, 0x3f9aa8],
    { height: 0.96, build: 0.9, headgear: "hijab", glasses: true, prop: "tablet", defaultEmotion: "focused" }),
  teacher: person("الأستاذ كريم", "TEACHER KAREEM", "معلّم", "pro",
    "معلم بسترة بنية ونظارة ودفتر. للدروس والتبسيط.",
    [0x5b4632, 0xe2d9c6, 0x2e2a26, 0xc2906a, 0x2a2019, 0x8a5a2b],
    { build: 0.98, glasses: true, beard: true, prop: "notebook" }),
  businessman: person("رجل الأعمال", "THE EXECUTIVE", "مدير تنفيذي", "pro",
    "بدلة رسمية داكنة وقميص أبيض وحقيبة. للمال والإدارة والقرارات.",
    [0x1c2230, 0xf0eee9, 0x1a1e28, 0xc69470, 0x15110e, 0x9a2f2a],
    { height: 1.03, build: 1.04, prop: "bag" }),
  cameraman: person("المصوّر", "THE CAMERAMAN", "مصوّر ميداني", "pro",
    "مصوّر بقبعة وكاميرا محمولة. لمشاهد التغطية وكواليس التصوير.",
    [0x2b2f36, 0x4a4f57, 0x23262c, 0xbd8b64, 0x17120f, 0xe0a23a],
    { headgear: "cap", prop: "camera", defaultEmotion: "focused" }),
  sultan: person("السلطان", "THE SULTAN", "حاكم", "history",
    "حاكم بعباءة قرمزية وتاج ذهبي وسيف. لمجالس الحكم والقرارات المصيرية.",
    [0x7a1f24, 0xc9a24a, 0x3a1518, 0xbf8d66, 0x18120e, 0xe2b84a],
    { height: 1.06, build: 1.14, headgear: "crown", beard: true, cloak: true, robe: true, prop: "sword", defaultEmotion: "focused" }),
  knight: person("الفارس", "THE KNIGHT", "فارس مدرّع", "history",
    "فارس بدرع فولاذي وخوذة بريشة وعباءة حمراء وسيف. للملاحم والحراسة.",
    [0x7d848c, 0x4a4f56, 0x3a3e44, 0xb8875f, 0x14110f, 0xb3261e],
    { height: 1.08, build: 1.16, headgear: "knight", cloak: true, prop: "sword", defaultEmotion: "focused" }),
  scholar: person("العالم الحكيم", "THE SCHOLAR", "عالم وفيلسوف", "history",
    "عالم بعمامة بيضاء وثوب أخضر داكن وكتاب. للعلم والمشورة والحكمة.",
    [0x1f4a4a, 0xd8ccb4, 0x2a3a3a, 0xc3936b, 0xdcd5c8, 0xf0e9da],
    { height: 0.99, build: 0.98, headgear: "turban", beard: true, beardWhite: true, robe: true, prop: "notebook" }),
  sage: person("الزاهد", "THE ASCETIC", "حكيم زاهد", "history",
    "حكيم نحيل أصلع بنظارة مستديرة ورداء أبيض وعكاز. للسلم والصبر والمبادئ.",
    [0xeee8dc, 0xe2dccf, 0xd8d2c5, 0xa8744c, 0x888078, 0xb07a3a],
    { height: 0.92, build: 0.84, hairStyle: "bald", glasses: true, robe: true, prop: "cane" }),
  caravan: person("قائد القافلة", "CARAVAN LEADER", "دليل الصحراء", "history",
    "دليل بثوب رملي وغترة زرقاء وعصا. لطرق التجارة والرحلات.",
    [0x8a6a42, 0x6f5636, 0x4f3d28, 0xb07c52, 0x15110e, 0x2f6f8a],
    { height: 1.03, build: 1.06, headgear: "keffiyeh", beard: true, robe: true, scarfTail: true, prop: "staff" }),
  guardian: person("الحارس الغامض", "OBSIDIAN GUARDIAN", "شخصية ملحمية", "epic",
    "عباءة طويلة متطايرة وغطاء رأس وتفاصيل نحاسية. للملاحم والغموض.",
    [0x18161a, 0x29211d, 0x121114, 0xb88c6a, 0x111012, 0xd8a657],
    { height: 1.1, build: 1.06, headgear: "hood", cloak: true, scarfTail: true, prop: "staff", defaultEmotion: "focused" }),
  shadow: person("الظل", "THE SHADOW", "الخصم", "epic",
    "خصم بسواد كامل وغطاء رأس ووشاح أحمر وسيف. للكمائن والمطاردات.",
    [0x0f0f12, 0x17171b, 0x0c0c0e, 0x9c7a66, 0x0a0a0c, 0xc21f2a],
    { height: 1.09, build: 1.08, headgear: "hood", cloak: true, scarfTail: true, prop: "sword", defaultEmotion: "angry" }),
  robot: person("الآلي R-7", "UNIT R-7", "مساعد آلي", "epic",
    "هيكل معدني فضي بخوذة وواقٍ داكن وتفاصيل سماوية. لشروحات الذكاء الاصطناعي والتقنية.",
    [0xaeb6bd, 0x6f7780, 0x8a929a, 0xc9d0d6, 0x30363c, 0x38c8e0],
    { height: 1.04, build: 1.1, headgear: "helmet" }),
};
export type CharacterAssetId = keyof typeof CHARACTER_DEFS;
export interface CharacterSpec extends CharacterBase {
  id: CharacterAssetId;
}
export const CHARACTERS: Record<CharacterAssetId, CharacterSpec> = withIds(CHARACTER_DEFS);

/* ───────────── الآليات ───────────── */
export type WeaponId = "rifle" | "cannon" | "missile" | "rocket_salvo" | "autocannon";
export type VehicleClass = "armor" | "air" | "support" | "civil";
export const VEHICLE_CLASSES: Record<VehicleClass, string> = {
  armor: "مدرعات ومدفعية",
  air: "طيران",
  support: "إسناد ونقل",
  civil: "مدنية",
};
interface VehicleBase {
  name: string;
  en: string;
  role: string;
  cls: VehicleClass;
  sidecar: string;
  flying: boolean;
  armed: boolean;
  defaultWeapon: WeaponId;
  speed: number;
}
const veh = (v: VehicleBase) => v;
const VEHICLE_DEFS = {
  tank: veh({ name: "دبابة الكاسر", en: "MBT BREAKER", role: "دبابة قتال رئيسية", cls: "armor", flying: false, armed: true, defaultWeapon: "cannon", speed: 3.4,
    sidecar: "هيكل مدرع بعجلات دوّارة وبرج يتتبّع الهدف وفوهة ترتد مع قذيفة وانفجار." }),
  apc: veh({ name: "مدرعة العاصفة", en: "STORM APC", role: "ناقلة جند مدرعة", cls: "armor", flying: false, armed: true, defaultWeapon: "autocannon", speed: 5.2,
    sidecar: "سداسية العجلات برشاش آلي دوّار يطلق رشقات مضيئة." }),
  launcher: veh({ name: "راجمة الصواريخ", en: "MLRS LAUNCHER", role: "منصة صواريخ", cls: "armor", flying: false, armed: true, defaultWeapon: "rocket_salvo", speed: 3.8,
    sidecar: "شاحنة ثقيلة بقاذف سداسي مرفوع يطلق رشقة بذيل دخاني." }),
  artillery: veh({ name: "مدفع ميداني", en: "FIELD HOWITZER", role: "مدفعية", cls: "armor", flying: false, armed: true, defaultWeapon: "cannon", speed: 1.6,
    sidecar: "مدفع بعجلتين وسبطانة طويلة مرفوعة ترتد عند الإطلاق. للقصف البعيد." }),
  helicopter: veh({ name: "مروحية الصقر", en: "FALCON GUNSHIP", role: "مروحية هجومية", cls: "air", flying: true, armed: true, defaultWeapon: "missile", speed: 7.5,
    sidecar: "مراوح دوّارة وميل عند السرعة وصواريخ جو-أرض." }),
  fighter_jet: veh({ name: "مقاتلة الرعد", en: "THUNDER JET", role: "طائرة مقاتلة", cls: "air", flying: true, armed: true, defaultWeapon: "missile", speed: 14,
    sidecar: "مقاتلة بأجنحة دلتا وشعلة محرك وصواريخ تحت الجناح. للإقلاع والضربات الجوية." }),
  drone: veh({ name: "طائرة مسيّرة", en: "RECON DRONE", role: "استطلاع وضربات", cls: "air", flying: true, armed: true, defaultWeapon: "missile", speed: 8.5,
    sidecar: "رباعية المراوح خفيفة وسريعة مع صاروخ دقيق." }),
  jeep: veh({ name: "سيارة تكتيكية 4×4", en: "TACTICAL 4X4", role: "مركبة مطاردة", cls: "support", flying: false, armed: true, defaultWeapon: "autocannon", speed: 6.4,
    sidecar: "دفع رباعي بكشافات وتعليق مرن للمطاردات." }),
  truck: veh({ name: "شاحنة الإمداد", en: "SUPPLY TRUCK", role: "نقل وإمداد", cls: "support", flying: false, armed: false, defaultWeapon: "autocannon", speed: 4.2,
    sidecar: "شاحنة بثلاثة محاور وغطاء قماشي. للقوافل والإمداد والنزوح." }),
  ambulance: veh({ name: "سيارة الإسعاف", en: "AMBULANCE", role: "إسعاف", cls: "civil", flying: false, armed: false, defaultWeapon: "autocannon", speed: 6,
    sidecar: "بيضاء بشريط أحمر وضوء طوارئ. لمشاهد الإنقاذ." }),
  sedan: veh({ name: "سيارة مدنية", en: "CIVIL SEDAN", role: "سيارة ركاب", cls: "civil", flying: false, armed: false, defaultWeapon: "autocannon", speed: 6.5,
    sidecar: "سيارة ركاب زرقاء بمصابيح مضيئة. للمدن والقصص اليومية." }),
  motorcycle: veh({ name: "دراجة نارية", en: "MOTORCYCLE", role: "مطاردة سريعة", cls: "civil", flying: false, armed: false, defaultWeapon: "autocannon", speed: 9,
    sidecar: "دراجة خفيفة وسريعة للمطاردات والهروب." }),
};
export type VehicleAssetId = keyof typeof VEHICLE_DEFS;
export interface VehicleSpec extends VehicleBase {
  id: VehicleAssetId;
}
export const VEHICLES: Record<VehicleAssetId, VehicleSpec> = withIds(VEHICLE_DEFS);

/* ───────────── الأجسام ───────────── */
interface PropBase {
  name: string;
  sidecar: string;
  destructible: boolean;
}
const prop = (name: string, sidecar: string, destructible: boolean): PropBase => ({ name, sidecar, destructible });
const PROP_DEFS = {
  glass_wall: prop("جدار زجاجي", "لوح زجاجي بإطار معدني يتفتت إلى شظايا عند إصابته.", true),
  fuel_barrel: prop("برميل وقود", "برميل أحمر ينفجر عند إصابته.", true),
  wooden_crate: prop("صناديق خشبية", "صناديق شحن تتحطم وتتناثر أخشابها.", true),
  sandbags: prop("ساتر رملي", "صفّان من أكياس الرمل. ساتر للجنود لا ينهار.", false),
  barrier: prop("حاجز خرساني", "حاجزان خرسانيان بشريط تحذير. لنقاط التفتيش والطرق.", false),
  street_lamp: prop("عمود إنارة", "عمود يضيء ما حوله ضوءًا دافئًا حقيقيًا.", true),
  palm_tree: prop("نخلة", "نخلة بسعف يتمايل مع الهواء.", false),
  tent: prop("خيمة", "خيمة هرمية زيتونية. للمخيمات والنزوح والقوافل.", true),
  campfire: prop("نار مخيم", "حطب ولهب يتراقص ويضيء الوجوه ليلًا.", false),
  flag: prop("راية", "راية ترفرف على سارية. لتحديد المواقع والأهداف.", false),
  podium: prop("منصة خطاب", "منصة خشبية بميكروفون. للخطب والعروض.", true),
  screen: prop("شاشة عرض", "شاشة مضيئة برسوم بيانية متحركة. للشروحات.", true),
  market_stall: prop("بسطة سوق", "طاولة بمظلة ملوّنة وبضائع. للأسواق.", true),
  watchtower: prop("برج مراقبة", "برج خشبي بمنصة وسقف. للحدود والقواعد.", true),
};
export type PropAssetId = keyof typeof PROP_DEFS;
export const PROPS: Record<PropAssetId, PropBase & { id: PropAssetId }> = withIds(PROP_DEFS);

/* ───────────── البيئات والوقت والطقس ───────────── */
export type TimeOfDayId = "dawn" | "day" | "sunset" | "night";
export const TIMES_OF_DAY: Record<TimeOfDayId, string> = { dawn: "فجر", day: "نهار", sunset: "غروب", night: "ليل" };
export type WeatherId = "clear" | "rain" | "dust" | "snow" | "fog";
export const WEATHERS: Record<WeatherId, string> = { clear: "صافٍ", rain: "مطر", dust: "غبار", snow: "ثلج", fog: "ضباب" };
interface EnvBase {
  name: string;
  en: string;
  desc: string;
  mood: string;
  time: TimeOfDayId;
  weather: WeatherId;
  indoor: boolean;
  swatch: [string, string];
}
const env = (name: string, en: string, mood: string, desc: string, time: TimeOfDayId, weather: WeatherId, indoor: boolean, swatch: [string, string]): EnvBase =>
  ({ name, en, mood, desc, time, weather, indoor, swatch });
const ENV_DEFS = {
  aleppo_street: env("حارة الباب القديمة", "HISTORIC ALLEY", "درامي", "مبانٍ حجرية وقوس ونوافذ مضاءة ومظلات.", "sunset", "clear", false, ["#d48342", "#6b5137"]),
  desert_front: env("الجبهة الصحراوية", "DESERT FRONT", "ملحمي", "هضاب صخرية وكثبان وأفق مفتوح للمعارك.", "sunset", "clear", false, ["#e8a85c", "#8a6a44"]),
  city_plaza: env("ساحة المدينة", "CITY PLAZA", "غامض", "واجهات زجاجية وأعمدة إنارة وأسفلت.", "night", "rain", false, ["#2a3b52", "#1b1e24"]),
  harbor_docks: env("ميناء الحاويات", "HARBOR DOCKS", "أكشن", "حاويات ورافعة ومياه. للمطاردات والاقتحام.", "night", "fog", false, ["#3b5868", "#20262c"]),
  studio_stage: env("استوديو التصوير", "SOUNDSTAGE", "سردي", "خشبة مظلمة بأضواء كاشفة وسكك كاميرا.", "night", "clear", true, ["#1f1c1a", "#18171a"]),
  war_map: env("خريطة العمليات", "TACTICAL MAP", "استراتيجي", "تضاريس مضيئة وشبكة إحداثيات ونهر.", "night", "clear", true, ["#183844", "#101b22"]),
  mountain_pass: env("الممر الجبلي", "MOUNTAIN PASS", "قاسٍ", "قمم مثلجة وأشجار صنوبر وأرض بيضاء.", "day", "snow", false, ["#d9ecf7", "#e6ebf1"]),
  green_village: env("القرية الخضراء", "GREEN VILLAGE", "دافئ", "بيوت طينية ونخيل وبئر وحقول.", "dawn", "clear", false, ["#f2c79a", "#55723e"]),
  palace_hall: env("قاعة العرش", "THRONE HALL", "مهيب", "أعمدة رخامية وسجادة قرمزية وعرش وفوانيس.", "night", "clear", true, ["#3a2a1e", "#cfc4b0"]),
  airbase: env("القاعدة الجوية", "AIR BASE", "عملياتي", "مدرج وحظائر طائرات وبرج مراقبة ورادار.", "day", "clear", false, ["#7fb3e0", "#3a3d42"]),
  forest_dawn: env("الغابة", "DEEP FOREST", "غامض", "أشجار كثيفة وصخور وجذع ساقط.", "dawn", "fog", false, ["#c98a6a", "#3f4a2e"]),
  tech_lab: env("المختبر التقني", "TECH LAB", "مستقبلي", "أرضية لامعة وخوادم مضيئة وطاولة هولوغرام.", "night", "clear", true, ["#12303a", "#14181f"]),
};
export type EnvironmentId = keyof typeof ENV_DEFS;
export const ENVIRONMENTS: Record<EnvironmentId, EnvBase & { id: EnvironmentId }> = withIds(ENV_DEFS);

/* ───────────── الحركات ───────────── */
export type AnimCategory = "move" | "combat" | "express" | "life";
export const ANIM_CATEGORIES: Record<AnimCategory, string> = { move: "تنقّل", combat: "قتال", express: "تعبير", life: "حياة" };
const anim = (name: string, category: AnimCategory, desc: string) => ({ name, category, desc });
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
  throw: anim("رمي قنبلة", "combat", "سحب الذراع للخلف ثم قذف يدوي ينتهي بانفجار."),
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
export const ANIMATIONS: Record<AnimClipId, { id: AnimClipId; name: string; category: AnimCategory; desc: string }> = withIds(ANIM_DEFS);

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
export const CAMERA_MODES: Record<CameraModeId, { id: CameraModeId; name: string; desc: string }> = withIds(CAMERA_DEFS);

/* ───────────── الصوت ───────────── */
const track = (name: string, sidecar: string) => ({ name, sidecar });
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
export const MUSIC_TRACKS: Record<MusicTrackId, { id: MusicTrackId; name: string; sidecar: string }> = withIds(MUSIC_DEFS);

/* ───────────── المؤثرات ───────────── */
const VFX_DEFS = {
  explosion: { name: "انفجار", desc: "وميض وكرة نار ودخان وحلقة صدمة وشظايا وأثر حرق." },
  glass_shatter: { name: "تهشّم زجاج", desc: "شظايا زجاجية فيزيائية وصوت تحطم." },
  crate_smash: { name: "تحطّم صناديق", desc: "أخشاب متطايرة وغبار." },
  smoke_screen: { name: "ستار دخاني", desc: "سحابة رمادية واسعة تبقى ثوانيَ طويلة." },
  fire: { name: "حريق", desc: "لهب مستمر ودخان وضوء متراقص لسبع ثوانٍ." },
  flare: { name: "شعلة مضيئة", desc: "شعلة حمراء تصعد وتنير المشهد ثم تهبط ببطء." },
  sparks: { name: "شرر", desc: "شرر متطاير ووميض قصير." },
};
export type VfxEffectId = keyof typeof VFX_DEFS;
export const VFX_EFFECTS: Record<VfxEffectId, { id: VfxEffectId; name: string; desc: string }> = withIds(VFX_DEFS);

export const LIBRARY_COUNTS = {
  characters: Object.keys(CHARACTERS).length,
  vehicles: Object.keys(VEHICLES).length,
  environments: Object.keys(ENVIRONMENTS).length,
  props: Object.keys(PROPS).length,
  animations: Object.keys(ANIMATIONS).length,
  emotions: Object.keys(EMOTIONS).length,
  cameras: Object.keys(CAMERA_MODES).length,
  music: Object.keys(MUSIC_TRACKS).length,
  effects: Object.keys(VFX_EFFECTS).length,
};

export function buildMotionDirectorGuide(sampleJson: string): string {
  const list = <T,>(rows: T[], line: (r: T) => string) => rows.map(line).join("\n");
  return `# دليل المخرج الموازي — Rakan Studios v${MOTION_VERSION}

## تعليمات للنموذج المخرج
أنت لا تبرمج محركًا ولا ترسم شيئًا. كل الشخصيات والآليات والحركات والكاميرات والأصوات مثبّتة مسبقًا في التطبيق.
مهمتك الوحيدة: تحويل القصة إلى ملف JSON بصيغة \`rakan.motion\` (version 4) بتوقيت متسلسل. يُلصق في تبويب «السيناريو» فيتحرك المشهد كاملًا.

## قواعد لا تُكسر
1. أعد JSON صالحًا فقط. لا تخترع معرّفًا غير موجود في هذا الدليل.
2. الأرض: \`x\` و\`z\` بين -14 و14. \`facing\` بالدرجات (0 = نحو الكاميرا، 90 = يمين الشاشة).
3. لا تضع كل الأحداث عند \`t: 0\`. رتّبها: دخول ← وصول ← فعل ← ردّ فعل ← صمت.
4. الشخصية لا تنفّذ حركتين في اللحظة نفسها. اترك للحركة مدتها \`dur\` قبل التالية.
5. الأصوات (خطوات، طلقات، انفجارات، زجاج) تُزامَن تلقائيًا. أنت تختار الموسيقى ولحظات الصمت فقط.
6. \`timeOfDay\` و\`weather\` اختياريان على مستوى المشهد. البيئات الداخلية تتجاهل الطقس.

## البيئات (\`environment\`)
${list(Object.values(ENVIRONMENTS), (e) => `- \`${e.id}\` — ${e.name} (${e.mood}${e.indoor ? "، داخلية" : ""}): ${e.desc}`)}

وقت اليوم \`timeOfDay\`: ${Object.entries(TIMES_OF_DAY).map(([k, v]) => `\`${k}\` ${v}`).join(" · ")}
الطقس \`weather\`: ${Object.entries(WEATHERS).map(([k, v]) => `\`${k}\` ${v}`).join(" · ")}

## الشخصيات (\`asset\` داخل \`cast\`)
${list(Object.values(CHARACTERS), (c) => `- \`${c.id}\` — ${c.name}، ${c.role} [${CHARACTER_GROUPS[c.group]}]: ${c.sidecar}`)}

## الآليات والطائرات
${list(Object.values(VEHICLES), (v) => `- \`${v.id}\` — ${v.name}، ${v.role}${v.flying ? " (تطير: استخدم y و toY)" : ""}${v.armed ? ` (سلاح: ${v.defaultWeapon})` : " (غير مسلحة)"}: ${v.sidecar}`)}

## الأجسام
${list(Object.values(PROPS), (p) => `- \`${p.id}\` — ${p.name}${p.destructible ? " (يتحطم بالانفجار)" : ""}: ${p.sidecar}`)}

## الحركات (\`anim\`)
${list(Object.values(ANIMATIONS), (a) => `- \`${a.id}\` — ${a.name} [${ANIM_CATEGORIES[a.category]}]: ${a.desc}`)}

## المشاعر (\`emotion\`)
${list(Object.values(EMOTIONS), (e) => `- \`${e.id}\` — ${e.name}: ${e.desc}`)}

## الكاميرات (\`mode\`)
${list(Object.values(CAMERA_MODES), (c) => `- \`${c.id}\` — ${c.name}: ${c.desc}`)}

## الموسيقى والأجواء (\`track\`)
${list(Object.values(MUSIC_TRACKS), (m) => `- \`${m.id}\` — ${m.name}: ${m.sidecar}`)}

## المؤثرات (\`effect\`)
${list(Object.values(VFX_EFFECTS), (f) => `- \`${f.id}\` — ${f.name}: ${f.desc}`)}

## أنواع الأحداث في \`events\`
- مشي/ركض/تسلل/زحف: \`{ "t": 0.5, "type": "move", "actor": "rashid_1", "toX": 0, "toZ": 1, "speed": "walk|run|sneak|crawl", "dur": 3, "emotion": "angry" }\`
- حركة في المكان: \`{ "t": 3.6, "type": "action", "actor": "rashid_1", "anim": "punch", "dur": 1, "emotion": "angry", "lookAt": "tariq_1" }\`
- تحريك آلية: \`{ "t": 4, "type": "vehicle_move", "actor": "tank_1", "toX": 3.5, "toZ": -1, "toY": 6, "dur": 3.5 }\` (\`toY\` للطائرات)
- إطلاق: \`{ "t": 7.5, "type": "fire", "actor": "tank_1", "weapon": "cannon|missile|rocket_salvo|autocannon|rifle", "targetX": -3, "targetZ": -1.5, "dur": 1.3 }\`
- مؤثر: \`{ "t": 9, "type": "vfx", "effect": "explosion", "x": -2.5, "z": 0.5 }\`
- كاميرا: \`{ "t": 0, "type": "camera", "mode": "establishing", "target": "rashid_1", "dur": 4 }\`
- موسيقى أو صمت: \`{ "t": 11, "type": "music", "track": "silence", "volume": 0.5, "fade": 1.2 }\`
- نص على الشاشة: \`{ "t": 1, "type": "caption", "text": "…", "dur": 3 }\`

## مثال كامل يعمل
\`\`\`json
${sampleJson}
\`\`\`
`;
}
