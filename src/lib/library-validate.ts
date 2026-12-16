import { assetSlots } from "@/motion/user-assets";
import type { LibraryKind } from "@/lib/library-rules";

let slotKinds: Map<string, LibraryKind> | null = null;

function slotKindMap() {
  slotKinds ??= new Map(assetSlots().map((slot) => [slot.key, slot.kind]));
  return slotKinds;
}

export function validateName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.replace(/\s+/g, " ").trim();
  return name.length >= 1 && name.length <= 80 ? name : null;
}

/** null = no slot, undefined = invalid, string = a known slot matching the kind. */
export function validateSlotKey(value: unknown, kind: LibraryKind): string | null | undefined {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") return undefined;
  return slotKindMap().get(value) === kind ? value : undefined;
}
