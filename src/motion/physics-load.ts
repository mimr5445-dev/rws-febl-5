import {
  defaultPhysics,
  mergePhysics,
  type PhysicsSettings,
} from "./config/physics";

/**
 * إعدادات الفيزياء الفعّالة:
 *   1) أرقام physics.ts الافتراضية
 *   2) فوقها ما في public/motion/physics.json (يكتبه محرر الفيزياء في الواجهة)
 *
 * أي ملف ناقص أو رقم غير صالح أو مفتاح مجهول يُتجاهل، ولا يتعطل المحرك أبدًا.
 */
export async function loadPhysics(): Promise<PhysicsSettings> {
  const base = defaultPhysics();
  try {
    const res = await fetch("/motion/physics.json", { cache: "no-cache" });
    if (!res.ok) return base;
    const data = (await res.json()) as unknown;
    return mergePhysics(base, data);
  } catch {
    return base;
  }
}
