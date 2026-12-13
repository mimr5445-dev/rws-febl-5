import {
  AUDIO_FIELDS,
  DEFAULT_AUDIO_ROUTING,
  type AudioField,
  type SoundId,
} from "./shared";
import {
  SOUNDS,
  MUSIC_SOUND_MAP,
  type SoundAssetId,
  type SoundMap,
} from "./sounds";
import { CHARACTERS, VOICE_CAST, type VoiceProfile } from "./characters";
import { VEHICLES, PROPS, VEHICLE_CLASSES, type WeaponId } from "./mechanisms";
import { ENVIRONMENTS, TIMES_OF_DAY, WEATHERS } from "./environments";
import {
  ANIMATIONS,
  ANIM_CATEGORIES,
  CAMERA_MODES,
  VFX_EFFECTS,
} from "./animations";
import { EMOTIONS } from "./emotions";
import {
  PHYSICS,
  defaultPhysics,
  mergePhysics,
  type PhysicsSettings,
} from "./physics";
import { EVENT_KINDS } from "./events";

/**
 * ═════════════════════════════ فهرس الملفات ═════════════════════════════
 * هذا الملف يجمع كل ملفات الإعدادات في مكان واحد. هو الذي يقرأ منه المحرك
 * والواجهة، منه تُبنى شاشة «الملفات» داخل الاستوديو وscript الفحص.
 *
 * ⚠ لا تكتب إعدادات هنا — اكتبها في ملفها المنفصل ثم أضف اسمه في هذا الفهرس.
 * كل ملف هنا قابل للاستبدال منفردًا دون مساس الباقي.
 */
export * from "./shared";
export * from "./sounds";
export * from "./characters";
export * from "./mechanisms";
export * from "./environments";
export * from "./animations";
export * from "./emotions";
export * from "./physics";
export * from "./events";

export interface ConfigFileDoc {
  id: string;
  title: string;
  path: string;
  role: string;
  contents: string;
  /** كيف تحسّنه أو تستبدله */
  howTo: string;
  /** ماذا يكسر لو عدّلته خطأ */
  risk: string;
  /** أين الشكل الفعلي إن كان الملف إعدادات فقط */
  codeIn: string[];
  /** كم عنصرًا يُدير */
  count: number;
  /** هل له انعكاس داخل الواجهة؟ */
  live: boolean;
}

const count = (o: object) => Object.keys(o).length;

export const CONFIG_FILES: ConfigFileDoc[] = [
  {
    id: "characters",
    title: "ملف الشخصيات وأصواتها",
    path: "src/motion/config/characters.ts",
    role: "28 شخصية: الألوان والزيّ والطول والدور، ولكل شخصية نبرة صوت وخانات حوار (ترحيب، قتال، حزن، شرح، تحذير، جماعة).",
    contents:
      "CHARACTER_DEFS · CHARACTER_GROUPS · Headgear · HairStyle · CharacterProp · VOICE_CAST",
    howTo:
      "● لاستبدال شخصية بنفس الهيئة: غيّر الاسم والدور والألوان الست (معطف، قميص، سروال، بشرة، شعر، لون مميز).\n● لشخصية جديدة: انسخ سطر person(...) كاملًا، غيّر المفتاح والسطور، وأضف صوتها في VOICE_CAST.\n● لصوت جديد: ارفع ملفات mp3 في public/motion/voice/<منطقتك>/ أو من «الملفات» ← «الأصوات» ← «حوار الشخصيات».",
    risk: "لا تحذف مفتاحًا منشورًا — السيناريوهات المحفوظة تشير إليه بالاسم. الاسم بالعربية مسموح للأصوات فقط، أما المفتاح فبالإنجليزية.",
    codeIn: [
      "src/motion/humanoid.ts",
      "src/motion/humanoid-extra.ts",
      "src/motion/engine.ts",
    ],
    count: count(CHARACTERS),
    live: true,
  },
  {
    id: "mechanisms",
    title: "ملف الآليات والأجسام",
    path: "src/motion/config/mechanisms.ts",
    role: "12 آلية وطائرة + 14 جسمًا سينمائيًا: التسليح والسرعة والتحليق وقابلية التحطم.",
    contents: "VEHICLE_DEFS · VEHICLE_CLASSES · WeaponId · PROP_DEFS",
    howTo:
      "● لاستبدال آلية بنفس الهيكل: عدّل الاسم أو السلاح أو السرعة أو armed.\n● لآلية جديدة: سطر هنا + فرع في vehicles-extra.ts ← buildExtraVehicle + تشغيل الفحص.\n● لجسم جديد: سطر في PROP_DEFS + فرع buildExtraProp.",
    risk: "الأمام +Z دائمًا. speed رقم عرضي لا يدخل الفيزياء وقت الحركة.",
    codeIn: ["src/motion/vehicles.ts", "src/motion/vehicles-extra.ts"],
    count: count(VEHICLES) + count(PROPS),
    live: true,
  },
  {
    id: "environments",
    title: "ملف البيئات",
    path: "src/motion/config/environments.ts",
    role: "12 بيئة (داخلية وخارجية) مع مزاج ووقت وطقس افتراضيين ولوحة ألوان.",
    contents: "ENV_DEFS · TIMES_OF_DAY · WEATHERS",
    howTo:
      "● لتغيير الأجواء: عدّل time/weather هنا.\n● لتغيير السماء والضباب والإضاءة: environments.ts ← TIME و INDOOR.\n● لبيئة جديدة: سطر env(...) + دالة في environments.ts ← BUILD.",
    risk: "indoor:true يلغي الوقت والطقس كليًا — لا تعدّل وقتًا في بيئة داخلية منتظرًا أن يظهر.",
    codeIn: ["src/motion/environments.ts"],
    count: count(ENVIRONMENTS),
    live: true,
  },
  {
    id: "animations",
    title: "ملف الحركات والكاميرات والمؤثرات",
    path: "src/motion/config/animations.ts",
    role: "32 حركة جسمانية + 22 كاميرا + 7 مؤثرات. هو «قاموس المخرج» في ملف واحد.",
    contents: "ANIM_DEFS · ANIM_CATEGORIES · CAMERA_DEFS · VFX_DEFS",
    howTo:
      "● لتغيير اسم أو وصف: حرّر النص فقط وستتغير المكتبة والدليل فورًا.\n● لحركة جديدة: سطر + case في humanoid-extra.ts ← extraClipPose.\n● لكاميرا جديدة: سطر + case في engine.ts ← updateCamera.\n● لمؤثر جديد: سطر + دالة spawn في vfx.ts وربط في engine.ts.",
    risk: "الكاميرا دالة في الزمن من 0 إلى 1 — لا اعتماد على سرعة الجهاز. الحركات زوايا مفاصل فقط.",
    codeIn: [
      "src/motion/humanoid.ts",
      "src/motion/humanoid-extra.ts",
      "src/motion/engine.ts",
      "src/motion/vfx.ts",
    ],
    count: count(ANIMATIONS) + count(CAMERA_MODES) + count(VFX_EFFECTS),
    live: true,
  },
  {
    id: "emotions",
    title: "ملف المشاعر",
    path: "src/motion/config/emotions.ts",
    role: "8 تعبيرات وصفًا ووظيفة. الشكل (الحواجب والفم والجذع) في humanoid.ts.",
    contents: "EmotionId · EMOTIONS",
    howTo:
      "● لشعور جديد: أضف المفتاح هنا ثم applyEmotion في humanoid.ts.\n● لتغيير ملامح: humanoid.ts ← applyEmotion (حدود الحواجب والفم) والبوز.",
    risk: "المشاعر تُكتب في السيناريو بالاسم المفتاح — لا تغيّره.",
    codeIn: ["src/motion/humanoid.ts"],
    count: count(EMOTIONS),
    live: true,
  },
  {
    id: "sounds",
    title: "ملف الأصوات والموسيقى",
    path: "src/motion/config/sounds.ts",
    role: "19 صوتًا مؤثرًا + 14 مسار موسيقى، مع اسم الدالة ومدة المقطع وكيفية استبداله بملفك.",
    contents: "SOUND_DEFS · MUSIC_SOUND_MAP · AUDIO_FIELDS (shared)",
    howTo:
      '● استبدال كامل: ارفع mp3 من «الملفات» ← «الأصوات» (يُحفظ في public/motion/audio ويسجَّل في audio-map.json).\n● يدويًا: ضع الملف في public/motion/audio ثم أضف "/motion/audio/اسم.mp3" في audio-map.json.\n● الموسيقى: مفتاح music_<اسم>، يتكرر تلقائيًا حتى تغيير المسار.\n● الأساليب: اضبط gain أو asset هنا.',
    risk: "الملفات البديلة يجب أن تكون بلا حقوق تمنع الاستخدام. الحجم الكبير يبطئ أول تشغيل — استخدم mp3 128-192kbps.",
    codeIn: ["src/motion/audio.ts", "src/motion/engine.ts"],
    count: count(SOUNDS),
    live: true,
  },
  {
    id: "physics",
    title: "ملف الفيزياء والحركة",
    path: "src/motion/config/physics.ts",
    role: "الجذب، سرعات الالتفات والمزج، إيقاع الخطوات، تحويم الطائرات، اهتزاز الكاميرا وحدود الأرض.",
    contents: "PHYSICS · PhysicsSettings · mergePhysics · defaultPhysics",
    howTo:
      "● اكتب الرقم واحفظ: كل قيمة تظهر في العرض التالي.\n● من الواجهة: «الملفات» ← «الفيزياء» ← نزّل الإعدادات، عدّل، أعد الرفع (public/motion/physics.json).\n● كل رقم مشروح في مكانه: ما الذي يزيد وماذا يلمس بالضبط.",
    risk: "قيم متطرفة تفسد الإحساس: مثلًا blendingRate فوق 30 يصير الهيكل مهتزًا. gravity كبير جدًا يقصّر العمر البصري للشظايا.",
    codeIn: [
      "src/motion/engine.ts",
      "src/motion/humanoid.ts",
      "src/motion/vehicles.ts",
      "src/motion/vfx.ts",
    ],
    count: Object.keys(PHYSICS).length,
    live: true,
  },
  {
    id: "events",
    title: "ملف الأحداث (قواعد السيناريو)",
    path: "src/motion/config/events.ts",
    role: "كل أنواع أحداث سيناريو rakan.motion وشكل كل حدث بالضبط.",
    contents: "EVENT_KINDS",
    howTo:
      "● لتوثيق حدث جديد: أضف سطرًا هنا بعد تنفيذه في schema.ts و engine.ts.\n● لأي نموذج: أرسل له هذا الملف + الدليل — فيكتب سيناريو صالحًا.",
    risk: "هذا ملف توثيق فقط؛ التنفيذ في schema.ts وengine.ts. لا تظن أن سطرًا هنا يضيف سلوكًا.",
    codeIn: ["src/motion/schema.ts", "src/motion/engine.ts"],
    count: EVENT_KINDS.length,
    live: false,
  },
  {
    id: "studios",
    title: "ملف الاستوديوهات",
    path: "src/motion/studios.ts",
    role: "7 استوديوهات، ولكل واحد أصوله المقترحة ولونه ووصفه.",
    contents: "STUDIOS · STUDIO_ORDER · StudioProfile",
    howTo:
      "● لتغيير أصول استوديو: عدّل مصفوفات characters/vehicles/props داخل ملفه هنا.\n● أضف اسمًا غير موجود؟ سيفشل الفحص — تحقق أولًا من مكتبته.",
    risk: "STUDIO_ORDER يحدد الصفحات المولّدة، لا تحذف استوديو يستخدمه رابط منشور.",
    codeIn: ["src/motion/presets.ts"],
    count: 7,
    live: true,
  },
  {
    id: "presets",
    title: "الملف المستقل: السيناريوهات الجاهزة",
    path: "src/motion/presets.ts",
    role: "مشاهد جاهزة جاهزة للاستوديوهات السبعة — تُحمَّل مباشرة بلا كتابة JSON.",
    contents: "presetsFor · StudioPreset",
    howTo:
      "أضف مشهدًا بإحدى الدوال المختصرة (who/mv/act/cam/fx/mus) والأحداث تُرتَّب تلقائيًا.",
    risk: "دفع الأحداث عند t=0 لممثلين في نفس اللحظة يجعل الحركة مزدحمة؛ رتّبها.",
    codeIn: [],
    count: 15,
    live: true,
  },
  {
    id: "audio-map",
    title: "ملف خريطة الأصوات (للتبديل بملف)",
    path: "public/motion/audio-map.json",
    role: "يقول للمحرك: صوت <المفتاح> = هذا الملف. يتقدم على المولّد.",
    contents: '{ "مفتاح الصوت": "/motion/audio/ملف.mp3" }',
    howTo:
      "تكتبه الواجهة تلقائيًا عند رفع ملف. يمكن أن تكتبه بيدك وتضع الملف في public/motion/audio.",
    risk: "مسار مكسور = يسقط المحرك إلى الصوت المولّد مع تحذير في console عند أول تشغيل.",
    codeIn: [],
    count: 33,
    live: true,
  },
  {
    id: "physics-json",
    title: "ملف تعديل الفيزياء (اختياري)",
    path: "public/motion/physics.json",
    role: "تعديلات على الأرقام دون لمس الشفرة. يملأه محرر الفيزياء في الواجهة.",
    contents: '{ "gravity": 14.5, "blendingRate": 13, "cameraLerp": 4.5 }',
    howTo: "نزّله من محرر الفيزياء، عدّل، أعد رفعه — أو اكتبه بيدك بنفس الأرقام.",
    risk: "أي مفتاح غير معروف يُتجاهل. الرقم غير الصالح يُتجاهل ويُلوّن في المحرر.",
    codeIn: ["src/motion/config/physics.ts"],
    count: 40,
    live: true,
  },
];

/** الصوت ← المفتاح التلقائي لكل حقل في الشفرة. */
export function soundForField(field: AudioField): SoundId {
  return DEFAULT_AUDIO_ROUTING[field];
}

/** خريطة حقل الصوت ← اسم الأصل (بمعرّف الصوت) */
export const AUDIO_FIELD_INDEX: Record<AudioField, string> = Object.fromEntries(
  AUDIO_FIELDS.map((f) => [f.id, f.name]),
) as Record<AudioField, string>;

export type { SoundId, SoundAssetId, SoundMap, VoiceProfile, WeaponId };
export {
  MUSIC_SOUND_MAP,
  defaultPhysics,
  mergePhysics,
  PHYSICS,
  AUDIO_FIELDS,
  VOICE_CAST,
};
