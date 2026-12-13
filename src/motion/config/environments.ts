import { withIds } from "./shared";

/**
 * ═════════════════════════════ ملف البيئات ═════════════════════════════
 * كل بيئة سينمائية: الاسم والمزاج والوقت والطقس الافتراضيان، والوصف الذي
 * يقرأه دليل المخرج. الشكل يُبنى في src/motion/environments.ts ← BUILD.
 *
 * ── كيف أعدّل بيئة؟
 *   ● الوقت أو الطقس الافتراضي: عدّل الحرفين time/weather هنا.
 *   ● الأجواء العامة (السماء والضباب والضوء): environments.ts ← TIME و INDOOR.
 *   ● شكل الأرض والمباني: environments.ts ← BUILD[البيئة].
 *   ● أضف بيئة: سطر env(...) هنا + دالة في BUILD بنفس المفتاح.
 *
 * ── الوقت والطقس أثناء المشهد:
 *   في الملف المستقل environments-overrides.ts يمكنك فرض وقت/طقس لبيئة
 *   بغض النظر عن الملف المحفوظ، أو تعطيل الطقس عالميًا.
 */

/* ───────────── البيئات والوقت والطقس ───────────── */
export type TimeOfDayId = "dawn" | "day" | "sunset" | "night";
export const TIMES_OF_DAY: Record<TimeOfDayId, string> = {
  dawn: "فجر",
  day: "نهار",
  sunset: "غروب",
  night: "ليل",
};
export type WeatherId = "clear" | "rain" | "dust" | "snow" | "fog";
export const WEATHERS: Record<WeatherId, string> = {
  clear: "صافٍ",
  rain: "مطر",
  dust: "غبار",
  snow: "ثلج",
  fog: "ضباب",
};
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
const env = (
  name: string,
  en: string,
  mood: string,
  desc: string,
  time: TimeOfDayId,
  weather: WeatherId,
  indoor: boolean,
  swatch: [string, string],
): EnvBase => ({ name, en, mood, desc, time, weather, indoor, swatch });
const ENV_DEFS = {
  aleppo_street: env(
    "حارة الباب القديمة",
    "HISTORIC ALLEY",
    "درامي",
    "مبانٍ حجرية وقوس ونوافذ مضاءة ومظلات.",
    "sunset",
    "clear",
    false,
    ["#d48342", "#6b5137"],
  ),
  desert_front: env(
    "الجبهة الصحراوية",
    "DESERT FRONT",
    "ملحمي",
    "هضاب صخرية وكثبان وأفق مفتوح للمعارك.",
    "sunset",
    "clear",
    false,
    ["#e8a85c", "#8a6a44"],
  ),
  city_plaza: env(
    "ساحة المدينة",
    "CITY PLAZA",
    "غامض",
    "واجهات زجاجية وأعمدة إنارة وأسفلت.",
    "night",
    "rain",
    false,
    ["#2a3b52", "#1b1e24"],
  ),
  harbor_docks: env(
    "ميناء الحاويات",
    "HARBOR DOCKS",
    "أكشن",
    "حاويات ورافعة ومياه. للمطاردات والاقتحام.",
    "night",
    "fog",
    false,
    ["#3b5868", "#20262c"],
  ),
  studio_stage: env(
    "استوديو التصوير",
    "SOUNDSTAGE",
    "سردي",
    "خشبة مظلمة بأضواء كاشفة وسكك كاميرا.",
    "night",
    "clear",
    true,
    ["#1f1c1a", "#18171a"],
  ),
  war_map: env(
    "خريطة العمليات",
    "TACTICAL MAP",
    "استراتيجي",
    "تضاريس مضيئة وشبكة إحداثيات ونهر.",
    "night",
    "clear",
    true,
    ["#183844", "#101b22"],
  ),
  mountain_pass: env(
    "الممر الجبلي",
    "MOUNTAIN PASS",
    "قاسٍ",
    "قمم مثلجة وأشجار صنوبر وأرض بيضاء.",
    "day",
    "snow",
    false,
    ["#d9ecf7", "#e6ebf1"],
  ),
  green_village: env(
    "القرية الخضراء",
    "GREEN VILLAGE",
    "دافئ",
    "بيوت طينية ونخيل وبئر وحقول.",
    "dawn",
    "clear",
    false,
    ["#f2c79a", "#55723e"],
  ),
  palace_hall: env(
    "قاعة العرش",
    "THRONE HALL",
    "مهيب",
    "أعمدة رخامية وسجادة قرمزية وعرش وفوانيس.",
    "night",
    "clear",
    true,
    ["#3a2a1e", "#cfc4b0"],
  ),
  airbase: env(
    "القاعدة الجوية",
    "AIR BASE",
    "عملياتي",
    "مدرج وحظائر طائرات وبرج مراقبة ورادار.",
    "day",
    "clear",
    false,
    ["#7fb3e0", "#3a3d42"],
  ),
  forest_dawn: env(
    "الغابة",
    "DEEP FOREST",
    "غامض",
    "أشجار كثيفة وصخور وجذع ساقط.",
    "dawn",
    "fog",
    false,
    ["#c98a6a", "#3f4a2e"],
  ),
  tech_lab: env(
    "المختبر التقني",
    "TECH LAB",
    "مستقبلي",
    "أرضية لامعة وخوادم مضيئة وطاولة هولوغرام.",
    "night",
    "clear",
    true,
    ["#12303a", "#14181f"],
  ),
};
export type EnvironmentId = keyof typeof ENV_DEFS;
export const ENVIRONMENTS: Record<
  EnvironmentId,
  EnvBase & { id: EnvironmentId }
> = withIds(ENV_DEFS);
