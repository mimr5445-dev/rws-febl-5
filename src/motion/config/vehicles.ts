/**
 * الآليات والطائرات — كل ما يسير أو يطير على الخشبة.
 *
 * ملف بيانات فقط: اسم ووصف ولون وسلوك. لا رسم هنا.
 * الرسم في `src/motion/vehicles.ts` و`src/motion/vehicles-extra.ts`.
 * كيف تُعدّل: انسخ سطرًا وغيّر `name` و`cls` و`flying` و`armed`. الشكل يُرسم في `vehicles.ts`؛ أو أضف `model: "/models/x.glb"`.
 * الدليل الكامل: `docs/ASSETS.md`.
 */
import { withIds } from "./util";

export type WeaponId = "rifle" | "cannon" | "missile" | "rocket_salvo" | "autocannon";
export type VehicleClass = "armor" | "air" | "support" | "civil";
export const VEHICLE_CLASSES: Record<VehicleClass, string> = {
  armor: "مدرعات ومدفعية",
  air: "طيران",
  support: "إسناد ونقل",
  civil: "مدنية",
};
/** كيف تُركّب آلية ثلاثية الأبعاد: ملف GLB ونقطة الفوهة والإطارات المتحركة. */
export interface VehicleModelLook {
  /** رابط الملف داخل `public/models/` مثل `/models/tank.glb` (توافق قديم). */
  file?: string;
  /** معرّف الأصل في manifest.json — يُقدَّم على `file`. */
  asset?: string;
  /** أسماء العُقد التي تدور (عجلات/مراوح) داخل الملف. */
  spinningNodes?: string[];
  /** اسم العقدة التي تدور نحو الهدف (البرج). */
  turretNode?: string;
  /** اسم العقدة التي ترتد عند الإطلاق (السبطانة). */
  barrelNode?: string;
  /** نقطة خروج النار بالنسبة لجسم الملف بالمتر [x, y, z]. */
  muzzle?: [number, number, number];
  /** ضبط الحجم إن كان الملف بمقاس مختلف. */
  scale?: number;
  /** إزاحة رأسية إن كان الموديل لا يقف على الأرض. */
  yOffset?: number;
  /** توسيط الموديل أفقيًا. */
  centerXZ?: boolean;
}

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
  /** اختياري: ملف GLB حقيقي لهذه الآلية بدل الهيكل المولَّد. */
  model?: VehicleModelLook;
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
