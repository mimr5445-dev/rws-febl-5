/**
 * الكاميرات — 22 وضعية تصوير.
 *
 * ملف بيانات فقط: اسم ووصف ولون وسلوك. لا رسم هنا.
 * الرسم في `src/motion/engine.ts` ← `updateCamera`.
 * كيف تُعدّل: أضف سطرًا هنا ثم `case` بنفس المعرّف في `engine.ts` ← `updateCamera`.
 * الدليل الكامل: `docs/ASSETS.md`.
 */
import { withIds } from "./util";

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
