/**
 * رياضيات الحركة المشتركة بين المحرك والفحوص.
 *
 * كل ما هنا دالة نقية (بلا WebGL ولا وقت حائط): تأخذ أرقامًا وتعيد أرقامًا،
 * لذلك يمكن اختبارها في Node، وتُستعمل في المحرك وفي الكاميرا معًا.
 */

/** يقيّد رقمًا بين حدّين. */
export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

/**
 * تقدّم حركة من 0 إلى 1 مع تسهيل عند الطرفين.
 * `ease` = 0 يعطي خطًا مستقيمًا متقطع البداية، و1 يعطي انسيابًا كاملًا
 * خلال `window` من كل جهة (كل قيمة مُقيَّدة بين 0.02 و0.45).
 */
export function moveProgress(u: number, ease: number, window: number): number {
  const t = clamp(u, 0, 1);
  const w = clamp(window, 0.02, 0.45);
  const raw = t < w ? (t / w) * (t / w) * w : t > 1 - w ? 1 - ((1 - t) / w) ** 2 * w : t;
  return clamp(t + (raw - t) * clamp(ease, 0, 1), 0, 1);
}

/**
 * خوانة أسّية مستقلة عن معدل الإطارات.
 * `lambda` أعلى = اقتراب أسرع. النتيجة لا تتجاوز الهدف أبدًا.
 */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  if (dt <= 0) return current;
  return current + (target - current) * (1 - Math.exp(-Math.max(0, lambda) * dt));
}

/** أقصر فرق زاوي من `from` إلى `to` داخل النطاق (-π, π]. */
export function shortAngleDelta(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff <= -Math.PI) diff += Math.PI * 2;
  return diff;
}

/** يلتفت نحو زاوية هدف عبر أقصر طريق، بسرعة تتأثر بالزمن لا بمعدل الإطارات. */
export function smoothAngle(current: number, target: number, lambda: number, dt: number): number {
  return current + shortAngleDelta(current, target) * (1 - Math.exp(-Math.max(0, lambda) * dt));
}

/** انحدار خطي آمن عند تساوي الطرفين. */
export function lerpFactor(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}
