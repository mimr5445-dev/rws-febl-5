/**
 * أدوات مشتركة لملفات الإعداد.
 * تُضيف `id` لكل تعريف من مفتاحه، حتى لا يتكرر المعرّف مرتين في الملف.
 */
export function withIds<K extends string, V extends object>(defs: Record<K, V>): Record<K, V & { id: K }> {
  const out = {} as Record<K, V & { id: K }>;
  for (const key of Object.keys(defs) as K[]) out[key] = { ...defs[key], id: key };
  return out;
}
