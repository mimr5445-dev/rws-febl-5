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

/**
 * القيم الفعلية تُبنى مرة واحدة وتُخزَّن حتى يتغيّر تعديل.
 * المحرك يقرأها عشرات المرات في الإطار الواحد (لكل شخصية وكل خطوة)،
 * وكان بناء كائن جديد في كل قراءة يرمي آلاف الكائنات في الثانية على الهاتف.
 */
let physicsCache: MotionPhysics | null = null;
let renderCache: RenderSettings | null = null;

function invalidate() {
  physicsCache = null;
  renderCache = null;
}

/** يكتب رقمًا واحدًا من تبويب «المشهد» ويُعلم المستمعين (المحرك) فورًا. */
export function setPhysicsValue(key: string, value: number) {
  physicsValues[key] = value;
  invalidate();
  listeners.forEach((run) => run());
}
export function setRenderValue(key: string, value: number) {
  renderValues[key] = value;
  invalidate();
  listeners.forEach((run) => run());
}
export function clearOverrides() {
  for (const key of Object.keys(physicsValues)) delete physicsValues[key];
  for (const key of Object.keys(renderValues)) delete renderValues[key];
  invalidate();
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

/** القيم الفعلية: الافتراضي + تعديل الهاتف (كائن واحد يُعاد استخدامه حتى يتغيّر تعديل). */
export const physicsNow = (): MotionPhysics => {
  if (!physicsCache) physicsCache = { ...PHYSICS, ...physicsValues } as MotionPhysics;
  return physicsCache;
};
export const renderNow = (): RenderSettings => {
  if (!renderCache) renderCache = { ...RENDER, ...renderValues } as RenderSettings;
  return renderCache;
};
