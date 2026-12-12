import { ACTORS, CAMERA_MOVES, POSITIONS, READY_IDS, STAGES, VEHICLES } from "./assets";

export type RakanScript = {
  title: string;
  stage: string;
  duration: number;
  timeline: Record<string, unknown>[];
};

const COMMANDS = new Set(["sound", "music", "actor", "vehicle", "camera", "title", "cut"]);
const STAGE_IDS: Set<string> = new Set(STAGES.map((s) => s.id));
const ACTOR_IDS: Set<string> = new Set(ACTORS.map((a) => a.id));
const VEHICLE_IDS: Set<string> = new Set(VEHICLES.map((v) => v.id));
const CAMERA_IDS: Set<string> = new Set(CAMERA_MOVES.map((c) => c.id));

export type ValidationResult =
  | { ok: true; script: RakanScript }
  | { ok: false; error: string; hint: string };

export function validateScript(raw: string): ValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const pos = message.match(/position (\d+)/);
    return {
      ok: false,
      error: `JSON غير صالح ${pos ? `عند الحرف ${pos[1]}` : ""}`.trim(),
      hint: "افحص الفواصل والاقتباسات المزدوجة. لا تستخدم فواصل عربية ولا تعليقات // داخل JSON.",
    };
  }

  if (typeof parsed !== "object" || parsed === null) {
    return { ok: false, error: "الملف ليس كائناً", hint: "المتوقع كائن يحوي title و stage و duration و timeline." };
  }
  const root = parsed as Record<string, unknown>;

  if (typeof root.title !== "string" || root.title.trim().length < 2) {
    return { ok: false, error: "العنوان مفقود", hint: "أضف title بنص مفهوم، مثل: «الباب — اللحظة الأولى»." };
  }
  if (typeof root.stage !== "string" || !STAGE_IDS.has(root.stage)) {
    return {
      ok: false,
      error: `الخشبة «${String(root.stage)}» غير موجودة`,
      hint: `الخشبات الجاهزة: ${STAGES.map((s) => s.id).join("، ")}`,
    };
  }
  const duration = Number(root.duration);
  if (!Number.isFinite(duration) || duration < 1 || duration > 120) {
    return { ok: false, error: "المدة خارج الحدود", hint: "duration رقم بين 1 و120 ثانية." };
  }
  if (!Array.isArray(root.timeline)) {
    return { ok: false, error: "لا يوجد خط زمني", hint: "المتوقع timeline: مصفوفة أوامر {\"t\": ثوانٍ, \"do\": فعل}." };
  }
  if (root.timeline.length > 200) {
    return { ok: false, error: "أكثر من 200 أمر", hint: "قسّم المشهد إلى مشهدين — الفيلم الواحد مشهد واحد." };
  }

  const timeline: Record<string, unknown>[] = [];
  for (const [index, raw] of (root.timeline as unknown[]).entries()) {
    const at = `الأمر رقم ${index + 1}`;
    if (typeof raw !== "object" || raw === null) {
      return { ok: false, error: `${at} ليس كائناً`, hint: "كل أمر بالشكل {\"t\": 0, \"do\": \"…\"}." };
    }
    const cmd = raw as Record<string, unknown>;
    const t = Number(cmd.t);
    if (!Number.isFinite(t) || t < 0 || t > duration) {
      return { ok: false, error: `${at} بلا زمن صحيح`, hint: `t رقم بين 0 و${duration}. الزمن عقد السيناريو.` };
    }
    if (typeof cmd.do !== "string" || !COMMANDS.has(cmd.do)) {
      return { ok: false, error: `${at} فعل غير معروف «${String(cmd.do)}»`, hint: `الأفعال: ${[...COMMANDS].join("، ")}` };
    }

    if (cmd.do === "actor") {
      const id = String(cmd.id);
      if (!ACTOR_IDS.has(id)) return { ok: false, error: `${at}: ممثل غير موجود «${id}»`, hint: `الممثلون: ${ACTORS.map((a) => a.id).join("، ")}` };
      const action = String(cmd.action);
      if (!["idle", "walk", "run", "point", "aim"].includes(action)) {
        return { ok: false, error: `${at}: حركة غير معرفة «${action}»`, hint: "الحركات: idle، walk، run، point، aim" };
      }
      if (action === "walk" || action === "run") {
        const from = String(cmd.from);
        const to = String(cmd.to);
        if (!POSITIONS[from] || !POSITIONS[to]) {
          return { ok: false, error: `${at}: موضع غير موجود`, hint: `المواضع: ${Object.keys(POSITIONS).join("، ")}` };
        }
        if (!Number.isFinite(Number(cmd.dur))) {
          return { ok: false, error: `${at}: المشي بلا مدة`, hint: "أضف dur لعدد ثوانٍ الحركة." };
        }
      }
    }

    if (cmd.do === "vehicle") {
      const id = String(cmd.id);
      if (!VEHICLE_IDS.has(id)) return { ok: false, error: `${at}: آلية غير موجودة «${id}»`, hint: `الآليات: ${VEHICLES.map((v) => v.id).join("، ")}` };
      const action = String(cmd.action);
      if (action === "drive") {
        const from = String(cmd.from);
        const to = String(cmd.to);
        if (!POSITIONS[from] || !POSITIONS[to]) {
          return { ok: false, error: `${at}: موضع غير موجود`, hint: `المواضع: ${Object.keys(POSITIONS).join("، ")}` };
        }
      } else if (action === "fire") {
        const target = String(cmd.target);
        if (!POSITIONS[target]) {
          return { ok: false, error: `${at}: هدف غير موجود «${target}»`, hint: `المواضع: ${Object.keys(POSITIONS).join("، ")}` };
        }
      } else {
        return { ok: false, error: `${at}: فعل آلية غير معرّف`, hint: "drive أو fire" };
      }
    }

    if (cmd.do === "camera") {
      const move = String(cmd.move);
      if (!CAMERA_IDS.has(move)) {
        return { ok: false, error: `${at}: حركة كاميرا غير مسماة «${move}»`, hint: `الحركات: ${CAMERA_MOVES.map((c) => c.id).join("، ")}` };
      }
    }

    if (cmd.do === "sound" || cmd.do === "music") {
      const asset = String(cmd.asset);
      if (!READY_IDS.has(asset)) {
        return { ok: false, error: `${at}: أصل صوتي غير معروف «${asset}»`, hint: "راجع دليل المخرج — قسم الصوت والموسيقى." };
      }
    }

    timeline.push(cmd);
  }

  timeline.sort((a, b) => Number(a.t) - Number(b.t));
  return {
    ok: true,
    script: {
      title: String(root.title),
      stage: String(root.stage),
      duration,
      timeline,
    },
  };
}
