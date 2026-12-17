/**
 * عشوائية مبذورة للمحرك.
 *
 * سبب وجودها: شكل الانفجار أو ارتجاف الكاميرا يجب أن يكون هو نفسه في المعاينة
 * وفي الفيديو المصدَّر، وعند إعادة المشهد من البداية. `Math.random` لا يضمن ذلك.
 *
 * البذرة تُشتق من عنوان المشهد وبيئته، فالمشهد نفسه يعطي النتيجة نفسها على
 * أي جهاز، والمشاهد المختلفة تختلف. وتبقى العشوائية كافية لتنويع الجزيئات.
 */

let state = 0x9e3779b9;

/** بصمة نصية ثابتة (FNV-1a 32-bit) لاشتقاق بذرة من عنوان أو معرّف. */
export function hashString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** يضبط البذرة. أي بذرة صفرية تُستبدل بقيمة غير صفرية. */
export function seedRandom(seed: number): void {
  const s = (seed >>> 0) || 0x9e3779b9;
  // خلط أولي حتى لا تعطي بذور متقاربة سلاسل متقاربة.
  state = (s ^ 0x6d2b79f5) >>> 0;
  for (let i = 0; i < 4; i++) rand();
}

/** عدد عشوائي في [0, 1). سريع وقابل للتكرار مع البذرة نفسها. */
export function rand(): number {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** عدد عشوائي بين حدّين. */
export function randRange(min: number, max: number): number {
  return min + rand() * (max - min);
}

/** عدد صحيح في [min, max). */
export function randInt(min: number, max: number): number {
  return Math.floor(randRange(min, max));
}

/** احتمال بنسبة `p` (0..1). */
export function chance(p: number): boolean {
  return rand() < p;
}

/** اتجاه عشوائي منتظم حول الصفر: -1 أو +1. */
export function randSign(): number {
  return rand() < 0.5 ? -1 : 1;
}
