/**
 * الأجسام والمنشآت — كل ما يوضع على الأرض ولا يمشي.
 *
 * ملف بيانات فقط: اسم ووصف ولون وسلوك. لا رسم هنا.
 * الرسم في `src/motion/vehicles.ts` ← `DestructibleProp` و`src/motion/vehicles-extra.ts` ← `buildExtraProp`.
 * كيف تُعدّل: انسخ سطرًا وغيّر الاسم و`destructible`. الشكل في `vehicles-extra.ts` أو أضف `model: "/models/x.glb"`.
 * الدليل الكامل: `docs/ASSETS.md`.
 */
import { withIds } from "./util";

/** كيف يُركَّب جسم أو مبنى ثلاثي الأبعاد بدل الشكل المولَّد. */
export interface PropModelLook {
  /** رابط الملف داخل `public/models/` مثل `/models/crate.glb` (توافق قديم). */
  file?: string;
  /** معرّف الأصل في manifest.json — يُقدَّم على `file`. */
  asset?: string;
  /** ضبط الحجم إن كان الملف بمقاس مختلف. */
  scale?: number;
  /** إزاحة رأسية إن كان الموديل لا يقف على الأرض. */
  yOffset?: number;
  /** دوران إضافي بالدرجات إن كان الموديل متجهًا للخلف. */
  yaw?: number;
}

interface PropBase {
  name: string;
  sidecar: string;
  destructible: boolean;
  /** اختياري: ملف GLB حقيقي لهذا الجسم/المبنى. */
  model?: PropModelLook;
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
