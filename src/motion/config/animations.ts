/**
 * الحركات — مفاصل الجسم لكل فعل (32 حركة).
 *
 * ملف بيانات فقط: اسم ووصف ولون وسلوك. لا رسم هنا.
 * الرسم في `src/motion/humanoid.ts` ← `evaluateTargetPose` و`src/motion/humanoid-extra.ts` ← `extraClipPose`.
 * كيف تُعدّل: لتعديل حركة: عدّل الزوايا في `humanoid-extra.ts`. لحركة ثلاثية الأبعاد: أضف `clip: "ClipName"` مع الموديل.
 * الدليل الكامل: `docs/ASSETS.md`.
 */
import { withIds } from "./util";

export type AnimCategory = "move" | "combat" | "express" | "life";
export const ANIM_CATEGORIES: Record<AnimCategory, string> = { move: "تنقّل", combat: "قتال", express: "تعبير", life: "حياة" };
const anim = (name: string, category: AnimCategory, desc: string) => ({ name, category, desc });
/** أسماء الحركات داخل ملف GLB للشخصيات الحقيقية: كل فعل ← اسم المقطع. */
export interface ClipMap {
  [anim: string]: string;
}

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
