/**
 * المؤثرات — 7 مؤثرات بصرية مع أصواتها.
 *
 * ملف بيانات فقط: اسم ووصف ولون وسلوك. لا رسم هنا.
 * الرسم في `src/motion/vfx.ts` و`src/motion/engine.ts` ← `executeEvent`.
 * كيف تُعدّل: أضف سطرًا هنا ثم دالة `spawn…` في `vfx.ts` وسطرًا في `engine.ts` ← `executeEvent`.
 * الدليل الكامل: `docs/ASSETS.md`.
 */
import { withIds } from "./util";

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
