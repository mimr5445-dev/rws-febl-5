/**
 * أدوات مشتركة لكل ملفات الإعدادات في هذا المجلد.
 * لا شيء هنا يحتاج تعديلًا لمجرد تغيير شخصية أو صوت أو فيزياء.
 */
export function withIds<K extends string, V extends object>(
  defs: Record<K, V>,
): Record<K, V & { id: K }> {
  const out = {} as Record<K, V & { id: K }>;
  for (const key of Object.keys(defs) as K[])
    out[key] = { ...defs[key], id: key };
  return out;
}

/** نوع معرّفات الأصوات… مفصول عن catalog.ts حتى لا تدور بين الملفات استيرادات دائرية. */
export type SoundId = string;

/** أسماء الحقول الصوتية كما تستخدمها الشفرة: صوت الخطوة، صوت الانفجار… */
export type AudioField =
  | "footstep"
  | "footstepRun"
  | "gunshot"
  | "cannon"
  | "punch"
  | "kick"
  | "missile"
  | "explosion"
  | "glass"
  | "crate"
  | "flare"
  | "sparks";

export interface AudioFieldSpec {
  id: AudioField;
  name: string;
  hint: string;
}

export const AUDIO_FIELDS: readonly AudioFieldSpec[] = [
  {
    id: "footstep",
    name: "خطوة مشي",
    hint: "وقعت القدم أثناء المشي أو التسلل.",
  },
  {
    id: "footstepRun",
    name: "خطوة ركض",
    hint: "وقعت القدم أثناء الركض، أعلى وأسرع.",
  },
  { id: "gunshot", name: "طلقة بندقية", hint: "إطلاق نار شخصي أو رشاش آلي." },
  { id: "cannon", name: "قذيفة مدفع", hint: "دبابة أو مدفع ميداني." },
  { id: "punch", name: "لكمة", hint: "اصطدام يدوي في القتال القريب." },
  { id: "kick", name: "ركلة", hint: "اصطدام رجل أثقل من اللكمة." },
  {
    id: "missile",
    name: "إطلاق صاروخ",
    hint: "انطلاق صاروخ أو راجمة أو شعلة.",
  },
  { id: "explosion", name: "انفجار", hint: "انفجار كبير في أي مكان." },
  { id: "glass", name: "تهشّم زجاج", hint: "جدار زجاجي يتحطم أو شرر معدني." },
  { id: "crate", name: "تحطّم خشب", hint: "صناديق خشبية تتهشم." },
  { id: "flare", name: "إطلاق شعلة", hint: "صوت انطلاق الشعلة المضيئة." },
  { id: "sparks", name: "شرر معدني", hint: "شرر يتطاير من اصطدام معدني." },
];

/** الصوت الافتراضي لكل حقل، ويُستخدم عندما لا يحدد الملف صوتًا خاصًا. */
export const DEFAULT_AUDIO_ROUTING: Record<AudioField, SoundId> = {
  footstep: "footstep",
  footstepRun: "footstep_run",
  gunshot: "gunshot_rifle",
  cannon: "cannon_blast",
  punch: "punch_light",
  kick: "punch_heavy",
  missile: "missile_launch",
  explosion: "explosion_large",
  glass: "glass_shatter",
  crate: "wood_crack",
  flare: "flare_pop",
  sparks: "glass_shatter",
};
