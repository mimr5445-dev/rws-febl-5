// الكتالوج المعتمد للعالم. أي أصل هنا موجود حقيقة في المحرك.
// ما ليس في هذا الملف لا يجوز لوكيل المخرج أن يستدعيه.

export type Vec3 = [number, number, number];

export const POSITIONS: Record<string, Vec3> = {
  left_edge: [-6.8, 0, 1.5],
  market_left: [-3.5, 0, -1.5],
  center: [0, 0, 0],
  front_center: [0, 0, 3],
  ground_center: [0, 0, 2],
  right_edge: [6.5, 0, 0.5],
  door_right: [5.5, 0, -2],
  far_left: [-4.5, 0, -4],
  far_right: [4.5, 0, -4],
  back_alley: [0, 0, -5],
};

export const STAGES = [
  {
    id: "old_city_alley",
    name: "حارة الباب — حلب",
    en: "Aleppo Old City Alley",
    status: "جاهز",
    desc: "أزقة ضيقة، بيوت بواجهات حجرية، نوافذ قليلة مضاءة، حبال توتر فوق الحارة. خشبة للمشاهد التاريخية والمواجهات القريبة. ثابتة بين كل اللقطات المصوّرة فيها.",
  },
  {
    id: "desert_ridge",
    name: "تلة الصحراء",
    en: "Desert Ridge",
    status: "جاهز",
    desc: "صخور وجرف رملي بعيد وأفق مفتوح — خشبة للآليات والحركة البعيدة والقصف من المدى.",
  },
  {
    id: "courtyard",
    name: "فناء البيت الكبير",
    en: "Grand House Courtyard",
    status: "جاهز",
    desc: "فناء محاط بالجدران مع باب خشبي وقاعدة عمود — خشبة الحوارات والمواجهات المكتومة وأخبار الليل.",
  },
] as const;

export const ACTORS = [
  {
    id: "mirza",
    name: "راشد",
    en: "Mirza",
    status: "جاهز",
    role: "بطل المواجهة — وجهه الغضب معروف ولا يتبدل",
    style: "جاكيت داكنة، وشاح أصفر محروق، بنية متوسطة",
    desc: "الوجه الغاضب. يستخدم للقرارات الحاسمة لا للمشاهد الباردة. عنيد، يضغط فكه، لا يتراجع خطوة.",
    moods: ["angry", "calm", "focused"],
  },
  {
    id: "dania",
    name: "دانيا",
    en: "Dania",
    status: "جاهز",
    role: "صحفية — شاهد العين حين لا يثق أحد",
    style: "معطف فيروزي داكن، حقيبة كتف، مشية سريعة",
    desc: "توثّق ولا تقاتل. تتحرك بخطى سريعة وتلتفت كثيراً. تدخل المشهد بنمط «وصلتُ متأخرة ولم يفتني شيء».",
    moods: ["focused", "calm", "angry"],
  },
  {
    id: "capt_fares",
    name: "كابتن فارس",
    en: "Capt. Fares",
    status: "جاهز",
    role: "ضابط — النظام في جسد واحد",
    style: "زي زيتوني، بيريه أخضر، وقفة مستقيمة",
    desc: "لا يرفع صوته لأن المكان يرفعه عنه. يظهر حين يلزم قرار نهائي. لا يُصوَّر مذعوراً.",
    moods: ["calm", "focused", "angry"],
  },
  {
    id: "selim",
    name: "سليم",
    en: "Selim",
    status: "جاهز",
    role: "شيخ الحارة — ذاكرة المكان",
    style: "عباءة رمادية فاتحة، لحية بيضاء، مشية بطيئة",
    desc: "يمثل المدنيين والحارة نفسها. كلماته قليلة وخطواتها قليلة. لا يجري — يسير أو يقف.",
    moods: ["calm", "focused"],
  },
] as const;

export const VEHICLES = [
  {
    id: "breaker",
    name: "الكاسر",
    en: "MBT «Breaker»",
    status: "جاهز",
    role: "دبابة المشهد — تخرج المقذوف من فوهتها لا من الكادر",
    desc: "هيكل زيتوني، مجنزرة، برج يدور، فوهة حقيقية. حركتها حتمية: مسار مُعطى، إطلاق مُعطى، ثم يعود الصمت.",
  },
] as const;

export const CAMERA_MOVES = [
  { id: "establishing", name: "التأسيسية", en: "Establishing", when: "افتتاح المشهد: لقطة واسعة تنجرف نحوه ببطء", params: "target، dur" },
  { id: "close_up", name: "القريبة", en: "Close-Up Push", when: "قرار صامت على الوجه: تدفع من نصف كلي إلى وجه", params: "target، dur" },
  { id: "over_shoulder", name: "من خلف الكتف", en: "Over Shoulder", when: "المواجهة بين طرفين — ترى ما يراه المواجه", params: "target، dur" },
  { id: "tracking", name: "المرافقة", en: "Side Tracking", when: "مشية أو تحرك آلي: الكاميرا تمشى بجانبه", params: "target، dur" },
  { id: "high_crane", name: "الرافعة العالية", en: "High Crane", when: "المشهد كله كموقف — تُظهر الجغرافيا والحصار", params: "target، dur" },
  { id: "handheld", name: "المحمولة", en: "Handheld", when: "فوضى وتوتر — اهتزاز إنسان لا آلة", params: "target، dur" },
  { id: "static_wide", name: "الواسعة الثابتة", en: "Locked Wide", when: "صمت المدينة — تثبتها فتسمع ما لا يُقال", params: "target، dur" },
] as const;

export const SOUNDS = [
  { id: "wind_hall", name: "ريح الحارة", en: "Alley Wind", when: "طبقة المكان — توضع أول ملف في المشهد", dur: "حلقة حتى نهاية المشهد", gain: "0.2–0.5" },
  { id: "vehicle_idle", name: "خرير محرك واقفاً", en: "Idle Engine", when: "قبل انطلاق الآلية — لا ترفعه فوق الحوار", dur: "حلقة", gain: "0.3–0.5" },
  { id: "cannon_report", name: "رعد المدفع", en: "Cannon Report", when: "لحظة الإطلاق — صوت واحد، لا يُكرَّر في نفس الثانية", dur: "نبضة واحدة", gain: "0.8–1.0" },
  { id: "explosion_far", name: "انفجار بعيد", en: "Distant Boom", when: "المشهد يحدث في مكان آخر — تردد لا صورة", dur: "نبضة واحدة", gain: "0.3–0.6" },
  { id: "impact_ground", name: "ارتطام التراب", en: "Ground Impact", when: "ارتطام المقذوف — يأتي بعد الرعد بثوانٍ، لا معه", dur: "نبضة واحدة", gain: "0.7–0.9" },
] as const;

export const MUSIC = [
  { id: "tension_low", name: "توتر منخفض", en: "Low Tension", when: "قبل القرار — أوتار مكتومة تحت الحوار", gain: "0.3–0.6" },
  { id: "silence", name: "صمت مكتوب", en: "Written Silence", when: "قرار إخراجي: لا موسيقى، لا ريح، فقط المشهد", gain: "0" },
] as const;

export const IMPACTS = [
  { id: "shell_explosion", name: "انفجار قذيفة", en: "Shell Burst", when: "يُستدعى تلقائياً مع فعل «vehicle fire» — لا يُستدعى وحده" },
  { id: "dust_burst", name: "غبار ارتطام", en: "Dust Burst", when: "ارتطام بلا ضرر بشري — يسبق الانفجار الكبير" },
  { id: "smoke_column", name: "عمود دخان", en: "Smoke Column", when: "بعد الارتطام — يبقى بعد أن يسكت كل شيء" },
] as const;

export const READY_IDS = new Set([
  ...STAGES.map((s) => s.id),
  ...ACTORS.map((a) => a.id),
  ...VEHICLES.map((v) => v.id),
  ...CAMERA_MOVES.map((c) => c.id),
  ...SOUNDS.map((s) => s.id),
  ...MUSIC.map((m) => m.id),
  ...IMPACTS.map((i) => i.id),
  ...Object.keys(POSITIONS),
]);

export const EXAMPLE_SCRIPT = `{
  "title": "الباب — اللحظة الأولى",
  "stage": "old_city_alley",
  "duration": 14,
  "timeline": [
    { "t": 0.0, "do": "sound", "asset": "wind_hall", "gain": 0.38 },
    { "t": 0.0, "do": "music", "asset": "tension_low", "gain": 0.5, "fadeIn": 1.5 },
    { "t": 0.4, "do": "camera", "move": "establishing", "target": "mirza", "dur": 4.6 },
    { "t": 0.6, "do": "actor", "id": "mirza", "action": "walk", "from": "left_edge", "to": "center", "dur": 4.4, "mood": "angry" },
    { "t": 2.2, "do": "actor", "id": "selim", "action": "idle", "at": "right_edge", "mood": "calm" },
    { "t": 5.3, "do": "camera", "move": "close_up", "target": "mirza", "dur": 2.6 },
    { "t": 5.5, "do": "actor", "id": "mirza", "action": "point", "dur": 1.4 },
    { "t": 7.0, "do": "sound", "asset": "vehicle_idle", "gain": 0.42, "dur": 5.5 },
    { "t": 7.1, "do": "vehicle", "id": "breaker", "action": "drive", "from": "right_edge", "to": "far_right", "dur": 3.4 },
    { "t": 8.3, "do": "camera", "move": "handheld", "target": "breaker", "dur": 2.6 },
    { "t": 10.6, "do": "vehicle", "id": "breaker", "action": "fire", "target": "ground_center", "dur": 1.7 },
    { "t": 10.6, "do": "sound", "asset": "cannon_report", "gain": 0.95 },
    { "t": 10.9, "do": "sound", "asset": "impact_ground", "gain": 0.8 },
    { "t": 11.7, "do": "title", "text": "قبل أن يُقال أي شيء…", "dur": 2.0 },
    { "t": 12.8, "do": "music", "asset": "silence" }
  ]
}`;
