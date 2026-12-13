import { withIds } from "./shared";

/**
 * ═════════════════════════════ ملف الآليات ═════════════════════════════
 * الآليات والطائرات والأجسام السينمائية كلها هنا. الشكل نفسه مرسوم بالشفرة،
 * لكن الهوية والأداء والتسليح والسرعة تُقرأ من هذا الملف فقط.
 *
 * ── كيف أستبدل آلية أو أضيف واحدة؟
 *   1) أضف سطرًا هنا داخل VEHICLE_DEFS بمفتاح جديد (مثل: pickup).
 *   2) في src/motion/vehicles-extra.ts ← buildExtraVehicle أضف فرعًا يرسم الهيكل:
 *        case "pickup": اعمل المجموعة وأعد muzzle و turret/barrel إن وُجد.
 *   3) شغّل scripts/studios-smoke.cjs — كل آلية تُبنى وتُجرَّب في المشهد.
 *
 * ── قواعد لا تُكتب هنا:
 *   الأمام دائمًا +Z. armed:false يمنع الإطلاق. flying:true يفعّل toY
 *   والتحويم. speed هنا سرعة ملف شخصية فقط — زمن الوصول يحسبه حدث vehicle_move.
 */

/* ───────────── الآليات ───────────── */
export type WeaponId =
  "rifle" | "cannon" | "missile" | "rocket_salvo" | "autocannon";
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
  tank: veh({
    name: "دبابة الكاسر",
    en: "MBT BREAKER",
    role: "دبابة قتال رئيسية",
    cls: "armor",
    flying: false,
    armed: true,
    defaultWeapon: "cannon",
    speed: 3.4,
    sidecar:
      "هيكل مدرع بعجلات دوّارة وبرج يتتبّع الهدف وفوهة ترتد مع قذيفة وانفجار.",
  }),
  apc: veh({
    name: "مدرعة العاصفة",
    en: "STORM APC",
    role: "ناقلة جند مدرعة",
    cls: "armor",
    flying: false,
    armed: true,
    defaultWeapon: "autocannon",
    speed: 5.2,
    sidecar: "سداسية العجلات برشاش آلي دوّار يطلق رشقات مضيئة.",
  }),
  launcher: veh({
    name: "راجمة الصواريخ",
    en: "MLRS LAUNCHER",
    role: "منصة صواريخ",
    cls: "armor",
    flying: false,
    armed: true,
    defaultWeapon: "rocket_salvo",
    speed: 3.8,
    sidecar: "شاحنة ثقيلة بقاذف سداسي مرفوع يطلق رشقة بذيل دخاني.",
  }),
  artillery: veh({
    name: "مدفع ميداني",
    en: "FIELD HOWITZER",
    role: "مدفعية",
    cls: "armor",
    flying: false,
    armed: true,
    defaultWeapon: "cannon",
    speed: 1.6,
    sidecar:
      "مدفع بعجلتين وسبطانة طويلة مرفوعة ترتد عند الإطلاق. للقصف البعيد.",
  }),
  helicopter: veh({
    name: "مروحية الصقر",
    en: "FALCON GUNSHIP",
    role: "مروحية هجومية",
    cls: "air",
    flying: true,
    armed: true,
    defaultWeapon: "missile",
    speed: 7.5,
    sidecar: "مراوح دوّارة وميل عند السرعة وصواريخ جو-أرض.",
  }),
  fighter_jet: veh({
    name: "مقاتلة الرعد",
    en: "THUNDER JET",
    role: "طائرة مقاتلة",
    cls: "air",
    flying: true,
    armed: true,
    defaultWeapon: "missile",
    speed: 14,
    sidecar:
      "مقاتلة بأجنحة دلتا وشعلة محرك وصواريخ تحت الجناح. للإقلاع والضربات الجوية.",
  }),
  drone: veh({
    name: "طائرة مسيّرة",
    en: "RECON DRONE",
    role: "استطلاع وضربات",
    cls: "air",
    flying: true,
    armed: true,
    defaultWeapon: "missile",
    speed: 8.5,
    sidecar: "رباعية المراوح خفيفة وسريعة مع صاروخ دقيق.",
  }),
  jeep: veh({
    name: "سيارة تكتيكية 4×4",
    en: "TACTICAL 4X4",
    role: "مركبة مطاردة",
    cls: "support",
    flying: false,
    armed: true,
    defaultWeapon: "autocannon",
    speed: 6.4,
    sidecar: "دفع رباعي بكشافات وتعليق مرن للمطاردات.",
  }),
  truck: veh({
    name: "شاحنة الإمداد",
    en: "SUPPLY TRUCK",
    role: "نقل وإمداد",
    cls: "support",
    flying: false,
    armed: false,
    defaultWeapon: "autocannon",
    speed: 4.2,
    sidecar: "شاحنة بثلاثة محاور وغطاء قماشي. للقوافل والإمداد والنزوح.",
  }),
  ambulance: veh({
    name: "سيارة الإسعاف",
    en: "AMBULANCE",
    role: "إسعاف",
    cls: "civil",
    flying: false,
    armed: false,
    defaultWeapon: "autocannon",
    speed: 6,
    sidecar: "بيضاء بشريط أحمر وضوء طوارئ. لمشاهد الإنقاذ.",
  }),
  sedan: veh({
    name: "سيارة مدنية",
    en: "CIVIL SEDAN",
    role: "سيارة ركاب",
    cls: "civil",
    flying: false,
    armed: false,
    defaultWeapon: "autocannon",
    speed: 6.5,
    sidecar: "سيارة ركاب زرقاء بمصابيح مضيئة. للمدن والقصص اليومية.",
  }),
  motorcycle: veh({
    name: "دراجة نارية",
    en: "MOTORCYCLE",
    role: "مطاردة سريعة",
    cls: "civil",
    flying: false,
    armed: false,
    defaultWeapon: "autocannon",
    speed: 9,
    sidecar: "دراجة خفيفة وسريعة للمطاردات والهروب.",
  }),
};
export type VehicleAssetId = keyof typeof VEHICLE_DEFS;
export interface VehicleSpec extends VehicleBase {
  id: VehicleAssetId;
}
export const VEHICLES: Record<VehicleAssetId, VehicleSpec> =
  withIds(VEHICLE_DEFS);

/* ───────────── الأجسام ───────────── */
interface PropBase {
  name: string;
  sidecar: string;
  destructible: boolean;
}
const prop = (
  name: string,
  sidecar: string,
  destructible: boolean,
): PropBase => ({ name, sidecar, destructible });
const PROP_DEFS = {
  glass_wall: prop(
    "جدار زجاجي",
    "لوح زجاجي بإطار معدني يتفتت إلى شظايا عند إصابته.",
    true,
  ),
  fuel_barrel: prop("برميل وقود", "برميل أحمر ينفجر عند إصابته.", true),
  wooden_crate: prop("صناديق خشبية", "صناديق شحن تتحطم وتتناثر أخشابها.", true),
  sandbags: prop(
    "ساتر رملي",
    "صفّان من أكياس الرمل. ساتر للجنود لا ينهار.",
    false,
  ),
  barrier: prop(
    "حاجز خرساني",
    "حاجزان خرسانيان بشريط تحذير. لنقاط التفتيش والطرق.",
    false,
  ),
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
export const PROPS: Record<PropAssetId, PropBase & { id: PropAssetId }> =
  withIds(PROP_DEFS);
