import { withIds } from "./shared";

/**
 * ═════════════════════════════ ملف المشاعر ═════════════════════════════
 * كل تعبير موجود، ومتى يستخدمه المخرج.
 * الشكل (الحواجب والفم والوقفة) في:
 *   src/motion/humanoid.ts ← applyEmotion و evaluateClip
 *
 * ── كيف أستبدل/أضيف مشاعر؟
 *   1) أضف المفتاح هنا باسمه ووصفه.
 *   2) ارسمه في humanoid.ts (دالة applyEmotion) — حدود الحواجب والفم والجذع.
 *   3) اضبط انحياز الوقفة للتعبير في نفس الملف (stance bias).
 *   4) بعدها يظهر تلقائيًا في «مشاعر» داخل لوحة الشخصية وفي دليل المخرج.
 */
export type EmotionId =
  | "neutral"
  | "angry"
  | "fear"
  | "focused"
  | "happy"
  | "sad"
  | "surprised"
  | "tired";

const EMO = (name: string, desc: string) => ({ name, desc });

export const EMOTIONS: Record<
  EmotionId,
  { id: EmotionId; name: string; desc: string }
> = withIds({
  neutral: EMO("هادئ", "ملامح متزنة وحركة طبيعية."),
  angry: EMO("غاضب", "حاجبان مقطّبان وكتفان مشدودتان ومشية حادة."),
  fear: EMO("خائف", "حاجبان مرفوعان وتقوّس دفاعي."),
  focused: EMO("مركّز", "نظرة ثابتة وانضباط في الوقفة."),
  happy: EMO("سعيد", "ارتفاع الذقن وخفة الحركة."),
  sad: EMO("حزين", "رأس منخفض وكتفان منحنيتان."),
  surprised: EMO("مندهش", "حاجبان عاليان وفم مفتوح وتراجع خفيف."),
  tired: EMO("منهك", "انحناء ثقيل وحركة بطيئة."),
});
