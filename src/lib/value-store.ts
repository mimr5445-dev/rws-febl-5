// مخزن قيمة صغير يُقرأ من React عبر useSyncExternalStore.
// يُستخدم لحالات تُكتب من تأثيرات أو من استجابات غير متزامنة دون تحديث React state داخل التأثير.
export function createValueStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (next: T) => {
      if (Object.is(value, next)) return;
      value = next;
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
