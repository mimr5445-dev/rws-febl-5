/**
 * المشاعر — كل شعور يغيّر الحواجب والفم ووقفة الجسم.
 *
 * ملف بيانات فقط: اسم ووصف ولون وسلوك. لا رسم هنا.
 * الرسم في `src/motion/humanoid.ts` ← `applyEmotion`.
 * كيف تُعدّل: أضف سطرًا جديدًا في `EMOTIONS` **و** نفس الاسم في `applyEmotion`، ثم أضفه إلى `EmotionId`.
 * الدليل الكامل: `docs/ASSETS.md`.
 */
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
