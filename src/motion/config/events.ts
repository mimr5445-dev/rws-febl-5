/**
 * ═════════════════════════════ ملف الأحداث (لغة المخرج) ═════════════════════════════
 * كل أنواع الأحداث التي يفهمها المحرك. أي نموذج ذكاء اصطناعي يقرأ هذا مع دليل
 * المخرج فيكتب سيناريو صحيحًا من أول مرة.
 *
 * ── كيف أضيف حدثًا جديدًا؟
 *   1) النوع يُعرَّف في src/motion/schema.ts (الهيكل والتحقق).
 *   2) يُنفَّذ في src/motion/engine.ts ← executeEvent.
 *   3) يُوثَّق هنا بسطر في EVENT_KINDS.
 *   4) الخط الزمني في MotionStudio.tsx ← laneOf/eventSummary.
 *
 * ── حقول مشتركة في كل حدث:
 *   t      : الزمن بالثواني من بداية المشهد
 *   type   : نوع الحدث
 *   id     : اختياري — يُولَّد تلقائيًا عند اللمس
 */

export interface EventKindDoc {
  id: string;
  name: string;
  shape: string;
  note: string;
}

export const EVENT_KINDS: readonly EventKindDoc[] = [
  {
    id: "move",
    name: "حركة شخصية",
    shape: `{ "t": 0.5, "type": "move", "actor": "rashid_1", "toX": 0, "toZ": 1, "speed": "walk|run|sneak|crawl", "dur": 3, "emotion": "angry" }`,
    note: "تلتفت الشخصية نحو المسار وتتحرك بمزج سلس. عند نقص dur الحقيقي يصل أسرع.",
  },
  {
    id: "action",
    name: "حركة في المكان",
    shape: `{ "t": 3.6, "type": "action", "actor": "rashid_1", "anim": "punch", "dur": 1, "emotion": "angry", "lookAt": "tariq_1" }`,
    note: "lookAt يجعل الشخصية تتوجه إلى ممثل آخر طول الحركة.",
  },
  {
    id: "vehicle_move",
    name: "تحريك آلية",
    shape: `{ "t": 4, "type": "vehicle_move", "actor": "tank_1", "toX": 3.5, "toZ": -1, "toY": 6, "dur": 3.5 }`,
    note: "toY للطائرات فقط؛ الأرض تتجاهله.",
  },
  {
    id: "fire",
    name: "إطلاق نار",
    shape: `{ "t": 7.5, "type": "fire", "actor": "tank_1", "weapon": "cannon|missile|rocket_salvo|autocannon|rifle", "targetX": -3, "targetZ": -1.5, "dur": 1.3 }`,
    note: "weapon اختياري — الافتراضي سلاح الآلية. الشخصية تطلق بندقية دائمًا.",
  },
  {
    id: "vfx",
    name: "مؤثر بصري",
    shape: `{ "t": 9, "type": "vfx", "effect": "explosion", "x": -2.5, "z": 0.5 }`,
    note: "المؤثرات المولّدة صوتيًا (انفجار، زجاج، صندوق) تُصدر صوتها من تلقاء نفسها.",
  },
  {
    id: "camera",
    name: "كاميرا",
    shape: `{ "t": 0, "type": "camera", "mode": "establishing", "target": "rashid_1", "dur": 4 }`,
    note: "target اختياري — بدونه تتبع آخر هدف.",
  },
  {
    id: "music",
    name: "موسيقى أو صمت",
    shape: `{ "t": 11, "type": "music", "track": "silence", "volume": 0.5, "fade": 1.2 }`,
    note: "volume بين 0 و1، fade بالثواني. المسار «silence» يوقف الموسيقى.",
  },
  {
    id: "caption",
    name: "نص على الشاشة",
    shape: `{ "t": 1, "type": "caption", "text": "…", "dur": 3 }`,
    note: "140 حرفًا كحد أقصى. السرد والحوار المكتوب.",
  },
  {
    id: "line",
    name: "حوار شخصية بصوت",
    shape: `{ "t": 4.2, "type": "line", "actor": "rashid_1", "slot": "greeting|battle|sad|explain|warning|crowd", "text": "…", "dur": 2.8 }`,
    note: "يشغّل صوت الحوار المرفوع في public/motion/voice/<id>/<slot> ويعرض النص. ارفع الأصوات من «الملفات» ← «حوار الشخصيات».",
  },
];
