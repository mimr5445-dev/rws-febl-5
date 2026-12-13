/**
 * التعديل الحي من الهاتف — يبدأ فارغًا.
 *
 * تبويب «المشهد» في الاستوديو يكتب هنا: سرعة الحركة، سلاسة الكاميرا، قوة
 * الاهتزاز، جاذبية الصواريخ، جودة الرسوم… فيتغيّر السلوك فورًا في هذا الجهاز
 * بلا إعادة بناء التطبيق وبلا لمس أي شيفرة.
 *
 * لتثبيت تعديل لجميع الأجهزة: انقله يدويًا إلى القيم الافتراضية في
 * `config/physics.ts` (نفس الأسماء).
 */
import { PHYSICS, RENDER, type MotionPhysics, type RenderSettings } from "./physics";

const physicsValues: Record<string, number> = {};
const renderValues: Record<string, number> = {};
const listeners = new Set<() => void>();

/** يكتب رقمًا واحدًا من تبويب «المشهد» ويُعلم المستمعين (المحرك) فورًا. */
export function setPhysicsValue(key: string, value: number) {
  physicsValues[key] = value;
  listeners.forEach((run) => run());
}
export function setRenderValue(key: string, value: number) {
  renderValues[key] = value;
  listeners.forEach((run) => run());
}
export function clearOverrides() {
  for (const key of Object.keys(physicsValues)) delete physicsValues[key];
  for (const key of Object.keys(renderValues)) delete renderValues[key];
  listeners.forEach((run) => run());
}
export function hasOverride(key: string): boolean {
  return key in physicsValues || key in renderValues;
}
export function onOverridesChange(run: () => void): () => void {
  listeners.add(run);
  return () => listeners.delete(run);
}

export const PHYSICS_OVERRIDES: Readonly<Record<string, number>> = physicsValues;
export const RENDER_OVERRIDES: Readonly<Record<string, number>> = renderValues;

/** القيم الفعلية: الافتراضي + تعديل الهاتف. */
export const physicsNow = (): MotionPhysics => ({ ...PHYSICS, ...physicsValues }) as MotionPhysics;
export const renderNow = (): RenderSettings => ({ ...RENDER, ...renderValues }) as RenderSettings;
