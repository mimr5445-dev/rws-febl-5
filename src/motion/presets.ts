import type {
  AnimClipId,
  CameraModeId,
  EmotionId,
  EnvironmentId,
  MusicTrackId,
  TimeOfDayId,
  VfxEffectId,
  WeaponId,
  WeatherId,
} from "./catalog";
import { inferAssetKind, PRESET_SCENARIOS, type CastMember, type MotionEvent, type MotionScenario } from "./schema";
import type { StudioId } from "./studios";

export interface StudioPreset {
  id: string;
  studio: StudioId;
  blurb: string;
  scenario: MotionScenario;
}

type Speed = "walk" | "run" | "sneak" | "crawl";
const who = (id: string, asset: CastMember["asset"], x: number, z: number, facing = 0, extra: Partial<CastMember> = {}): CastMember =>
  ({ id, asset, kind: inferAssetKind(asset) ?? "prop", x, z, facing, ...extra });
const cam = (t: number, mode: CameraModeId, target: string, dur: number): MotionEvent => ({ t, type: "camera", mode, target, dur });
const cap = (t: number, text: string, dur = 3): MotionEvent => ({ t, type: "caption", text, dur });
const mv = (t: number, actor: string, toX: number, toZ: number, speed: Speed, dur: number, emotion?: EmotionId): MotionEvent =>
  ({ t, type: "move", actor, toX, toZ, speed, dur, ...(emotion ? { emotion } : {}) });
const act = (t: number, actor: string, anim: AnimClipId, dur: number, emotion?: EmotionId, lookAt?: string): MotionEvent =>
  ({ t, type: "action", actor, anim, dur, ...(emotion ? { emotion } : {}), ...(lookAt ? { lookAt } : {}) });
const drive = (t: number, actor: string, toX: number, toZ: number, dur: number, toY?: number): MotionEvent =>
  ({ t, type: "vehicle_move", actor, toX, toZ, dur, ...(toY !== undefined ? { toY } : {}) });
const shoot = (t: number, actor: string, weapon: WeaponId, targetX: number, targetZ: number, dur = 1.2): MotionEvent =>
  ({ t, type: "fire", actor, weapon, targetX, targetZ, dur });
const fx = (t: number, effect: VfxEffectId, x: number, z: number): MotionEvent => ({ t, type: "vfx", effect, x, z });
const mus = (t: number, track: MusicTrackId, volume = 0.5, fade = 1.2): MotionEvent => ({ t, type: "music", track, volume, fade });

function scene(
  title: string,
  environment: EnvironmentId,
  duration: number,
  music: MusicTrackId,
  cast: CastMember[],
  events: MotionEvent[],
  opts: { timeOfDay?: TimeOfDayId; weather?: WeatherId } = {},
): MotionScenario {
  return {
    format: "rakan.motion",
    version: 4,
    title,
    environment,
    duration,
    ...(opts.timeOfDay ? { timeOfDay: opts.timeOfDay } : {}),
    ...(opts.weather ? { weather: opts.weather } : {}),
    music: { track: music, volume: 0.5, fadeIn: 1.2, fadeOut: 1.8 },
    cast,
    events: events.map((e, i) => ({ ...e, id: `p${i}` })).sort((a, b) => a.t - b.t),
  };
}
const sorted = (s: MotionScenario): MotionScenario => ({ ...s, events: [...s.events].sort((a, b) => a.t - b.t) });

const harborChase = scene("مطاردة الميناء", "harbor_docks", 18, "heartbeat",
  [
    who("shadow_1", "shadow", -8, 2, 90, { label: "الظل", emotion: "focused" }),
    who("tariq_1", "tariq", -11, 3, 90, { label: "طارق", emotion: "angry" }),
    who("sniper_1", "sniper", 10.5, -2.6, -60, { label: "صقر" }),
    who("moto_1", "motorcycle", -12, -1, 90, { label: "دراجة" }),
    who("jeep_1", "jeep", -13, -3.4, 90, { label: "مركبة 4×4" }),
    who("crate_1", "wooden_crate", 2.2, 1.4),
    who("barrel_1", "fuel_barrel", 3.6, 2.6),
    who("lamp_1", "street_lamp", 0, -2.4),
  ],
  [
    cam(0, "establishing", "shadow_1", 3.2), cap(0.2, "الميناء — منتصف الليل", 2.6),
    mv(0.3, "shadow_1", -1, 1.6, "run", 3, "focused"), mv(0.8, "tariq_1", -4, 2.4, "run", 3.2, "angry"),
    drive(1, "moto_1", 1.5, -1.2, 3), mus(3.3, "war_drums", 0.5, 0.6),
    cam(3.4, "rear_follow", "shadow_1", 2.6), act(3.5, "shadow_1", "dodge", 1),
    shoot(3.7, "tariq_1", "rifle", -0.6, 1.6, 1), act(4.8, "shadow_1", "jump", 1.1),
    cam(5.4, "handheld_action", "tariq_1", 3), mv(6, "shadow_1", 6.4, 5.4, "run", 1.8),
    act(6.1, "tariq_1", "throw", 1.3, "angry"),
    cam(7.9, "low_hero", "shadow_1", 2.4), act(8, "shadow_1", "hit", 1.2, "fear"),
    drive(8.4, "jeep_1", -2, -3.2, 3.2), act(9.2, "sniper_1", "aim", 2, "focused", "shadow_1"),
    cam(9.5, "side_profile", "sniper_1", 2), shoot(10.8, "sniper_1", "rifle", 6.4, 5.4, 0.8),
    act(11.1, "shadow_1", "fall", 6.5), cam(11.5, "crane_rise", "shadow_1", 4.5),
    mus(11.6, "silence", 0, 1), fx(12.4, "flare", 0, 0),
    cap(12.6, "انتهت المطاردة.", 3), mv(13, "tariq_1", 4.2, 4.6, "walk", 3.6, "focused"),
  ], { timeOfDay: "night", weather: "fog" });

const dawnFarewell = scene("وداع عند الفجر", "green_village", 18, "sad_strings",
  [
    who("umm_1", "umm_khaled", -1, 0.6, 80, { label: "أم خالد", emotion: "sad" }),
    who("yusuf_1", "yusuf", 0.5, 0.7, -90, { label: "يوسف", emotion: "sad" }),
    who("farmer_1", "farmer", 6.5, -2, -90, { label: "الفلاح" }),
    who("truck_1", "truck", 11, 3.6, -90, { label: "شاحنة" }),
    who("palm_1", "palm_tree", -4.2, -3),
    who("fire_1", "campfire", -3, 2.6),
  ],
  [
    cam(0, "establishing", "umm_1", 3.6), cap(0.3, "قرية صغيرة… وفجرٌ لا يشبه غيره", 3.2),
    act(0.5, "umm_1", "kneel", 3.2, "sad", "yusuf_1"), act(0.8, "yusuf_1", "talk", 2.6, "sad", "umm_1"),
    cam(3.6, "close_up", "umm_1", 3), act(3.8, "umm_1", "cry", 2.7, "sad"),
    cap(3.8, "«سأعود يا أمي… أعدكِ»", 2.8),
    cam(6.6, "two_shot", "umm_1", 3), act(6.7, "umm_1", "pray", 2.6, "sad"),
    act(7, "yusuf_1", "wave", 2, "happy", "umm_1"),
    drive(9.2, "truck_1", 4.6, 3.4, 3.4), cam(9.4, "side_profile", "yusuf_1", 3),
    mv(9.6, "yusuf_1", 3.4, 2.2, "walk", 3.2, "sad"), mv(10, "farmer_1", 2.4, -0.8, "walk", 3),
    act(13.1, "farmer_1", "wave", 2.4, "neutral", "yusuf_1"), cam(13.2, "pull_back", "umm_1", 4.6),
    act(13.4, "umm_1", "wave", 3.2, "sad", "yusuf_1"), mus(13.8, "silence", 0, 1.6),
    cap(14.2, "بعض الوداعات… بداية.", 3.4),
  ], { timeOfDay: "dawn", weather: "clear" });

const pincer = scene("خطة الكماشة", "war_map", 18, "tech_pulse",
  [
    who("general_1", "general", -9.5, 1.2, 90, { label: "الجنرال" }),
    who("tank_a", "tank", -11, 6.5, 80, { label: "الجناح الشمالي" }),
    who("tank_b", "tank", -11, -6.5, 100, { label: "الجناح الجنوبي" }),
    who("apc_1", "apc", -12, 0, 90, { label: "قوة التثبيت" }),
    who("launcher_1", "launcher", -12.5, 3.2, 80, { label: "راجمة" }),
    who("jet_1", "fighter_jet", -13, 9, 100, { label: "مقاتلة", y: 7 }),
    who("barrel_1", "fuel_barrel", 8.6, 0.4),
    who("crate_1", "wooden_crate", 9.2, 1.8),
    who("tower_1", "watchtower", 10.4, -1.6),
    who("flag_1", "flag", 9.8, 3),
  ],
  [
    cam(0, "top_tactical", "general_1", 4), cap(0.2, "المرحلة ١ — تثبيت الجبهة من الوسط", 3.2),
    act(0.5, "general_1", "point", 2.4, "focused", "tower_1"), drive(1, "apc_1", -2, 0, 4.5),
    cap(4, "المرحلة ٢ — جناحا الكماشة يتقدمان", 3.2), cam(4.2, "birds_eye", "apc_1", 5),
    drive(4.4, "tank_a", 4, 7, 5), drive(4.4, "tank_b", 4, -7, 5),
    shoot(6, "launcher_1", "rocket_salvo", 8.8, 0.6, 2),
    cap(9.6, "المرحلة ٣ — الإطباق والضربة الجوية", 3.2), cam(9.8, "crane_rise", "tank_a", 4),
    drive(10, "tank_a", 8, 4, 3), drive(10, "tank_b", 8, -4.4, 3),
    drive(10.6, "jet_1", 12, -2, 3.4, 6.5), shoot(12.2, "jet_1", "missile", 10.2, -1.4, 1.2),
    shoot(13.3, "tank_a", "cannon", 9.4, 1.8, 0.9), shoot(13.5, "tank_b", "cannon", 9.8, 2.8, 0.9),
    cam(14.6, "top_tactical", "tank_a", 3.4), mus(14.8, "heroic_brass", 0.5, 1),
    act(15, "general_1", "salute", 2.6), cap(15, "أُغلقت الكماشة.", 2.8),
  ]);

const airStrike = scene("ضربة جوية دقيقة", "airbase", 16, "epic_tension",
  [
    who("general_1", "general", -7.5, 3.4, 60, { label: "الجنرال" }),
    who("fares_1", "fares", -6, 2.4, 70, { label: "النقيب فارس" }),
    who("worker_1", "worker", -3.6, 3.2, 120, { label: "طاقم الأرض" }),
    who("jet_1", "fighter_jet", -3, 0, 90, { label: "مقاتلة الرعد", y: 0.95 }),
    who("drone_1", "drone", 4, -4, -90, { label: "مسيّرة", y: 4.5 }),
    who("truck_1", "truck", -10, -3.4, 90, { label: "شاحنة وقود" }),
    who("barrel_1", "fuel_barrel", 11, -6),
    who("crate_1", "wooden_crate", 11.8, -5),
  ],
  [
    cam(0, "establishing", "fares_1", 3.4), cap(0.2, "القاعدة الجوية — أمر الإقلاع", 2.8),
    act(0.5, "general_1", "point", 2.2, "focused", "jet_1"), act(0.8, "fares_1", "salute", 1.8, "focused", "general_1"),
    act(2.8, "worker_1", "wave", 2.4, "focused", "jet_1"), cam(3.4, "low_hero", "jet_1", 2.6),
    drive(4.6, "jet_1", 6, 0, 2.2, 1.2), mus(4.8, "war_drums", 0.5, 0.8),
    cam(6.6, "rear_follow", "jet_1", 2.6), drive(6.9, "jet_1", 13, -3, 2.4, 8),
    drive(8.6, "drone_1", 9, -6.4, 3, 4.2), cam(9.4, "birds_eye", "drone_1", 3.2),
    drive(9.6, "jet_1", 4, -9.5, 2.2, 7), shoot(11.4, "jet_1", "missile", 11, -6, 1.3),
    cam(12.8, "pull_back", "fares_1", 3), act(13, "fares_1", "celebrate", 2.6, "happy"),
    act(13.1, "worker_1", "clap", 2.6, "happy"), cap(13.2, "الهدف دُمّر بدقة.", 2.6),
  ], { timeOfDay: "day", weather: "clear" });

const howMachinesLearn = scene("كيف تتعلّم الآلة؟", "tech_lab", 17, "tech_pulse",
  [
    who("layla_1", "layla", -2.4, 1, 80, { label: "ليلى", emotion: "happy" }),
    who("robot_1", "robot", 2.2, 0.6, -80, { label: "R-7" }),
    who("screen_1", "screen", 0, -2.4),
  ],
  [
    cam(0, "establishing", "layla_1", 3.2), cap(0.2, "سؤال اليوم: كيف تتعلّم الآلة؟", 3),
    act(0.4, "layla_1", "wave", 1.8, "happy"), cam(2.4, "close_up", "layla_1", 3),
    act(2.5, "layla_1", "talk", 3, "happy", "robot_1"), cap(2.6, "١ — نعطيها أمثلة كثيرة جدًا", 2.8),
    cam(5.6, "two_shot", "layla_1", 3.4), act(5.8, "layla_1", "point", 2.2, "focused", "screen_1"),
    act(6, "robot_1", "look_around", 2.8), cap(6, "٢ — تخمّن ثم تقارن تخمينها بالجواب الصحيح", 3),
    cam(9.2, "close_up", "robot_1", 2.8), act(9.3, "robot_1", "think", 2.6),
    cap(9.4, "٣ — تعدّل نفسها قليلًا في كل مرة", 2.8), fx(10.4, "sparks", 2.9, 0.2),
    cam(12.2, "orbit_dramatic", "robot_1", 4.4), act(12.4, "robot_1", "celebrate", 2.6, "happy"),
    act(12.6, "layla_1", "clap", 2.8, "happy", "robot_1"), cap(12.8, "وهكذا آلاف المرات… حتى تُتقن.", 3.6),
  ]);

const fiveSeconds = scene("قاعدة الخمس ثوانٍ", "studio_stage", 16, "emotional_piano",
  [
    who("zaid_1", "zaid", -3.6, 1, 90, { label: "زيد", emotion: "happy" }),
    who("teacher_1", "teacher", 3.4, 3.4, -140, { label: "الأستاذ كريم" }),
    who("exec_1", "businessman", 4.8, 2.4, -130, { label: "رجل الأعمال" }),
    who("podium_1", "podium", 0.9, 0.4),
  ],
  [
    cam(0, "establishing", "zaid_1", 3), act(0.1, "teacher_1", "sit", 12.4), act(0.1, "exec_1", "sit", 12.4),
    mv(0.4, "zaid_1", -0.3, 1.1, "walk", 2.6, "happy"), cam(3.2, "close_up", "zaid_1", 3),
    act(3.3, "zaid_1", "talk", 3, "focused"), cap(3.4, "حين تتردد… عُدّ: ٥، ٤، ٣، ٢، ١", 3.2),
    cam(6.6, "push_in", "zaid_1", 3), act(6.8, "zaid_1", "think", 2.4),
    cap(7, "خمس ثوانٍ تكفي ليبدأ عقلك بالتبرير", 3), cam(9.8, "low_hero", "zaid_1", 2.8),
    act(10, "zaid_1", "point", 2.2, "focused"), cap(10.2, "تحرّك قبل أن يقنعك بالبقاء.", 3),
    cam(12.6, "two_shot", "teacher_1", 3.2), act(12.8, "teacher_1", "clap", 3, "happy", "zaid_1"),
    act(12.9, "exec_1", "clap", 3, "happy", "zaid_1"), act(13, "zaid_1", "bow", 2.4, "happy"),
    mus(13.2, "heroic_brass", 0.4, 1),
  ]);

const sultanCouncil = scene("مجلس السلطان", "palace_hall", 18, "oud_melody",
  [
    who("sultan_1", "sultan", 0, -4.2, 0, { label: "السلطان" }),
    who("scholar_1", "scholar", -5, 2, 50, { label: "العالم الحكيم" }),
    who("merchant_1", "merchant", -6.6, 3, 50, { label: "التاجر" }),
    who("knight_1", "knight", 2.8, -3, -20, { label: "الفارس" }),
  ],
  [
    cam(0, "establishing", "sultan_1", 3.6), act(0, "sultan_1", "sit", 9.8), cap(0.2, "قاعة العرش — يومُ المشورة", 3),
    mv(0.5, "scholar_1", -0.9, -0.6, "walk", 3.4), mv(0.9, "merchant_1", -2.6, 0.6, "walk", 3.6),
    cam(4.2, "two_shot", "scholar_1", 2.6), act(4.3, "scholar_1", "bow", 2.2, "neutral", "sultan_1"),
    act(4.6, "merchant_1", "bow", 2.2, "neutral", "sultan_1"), cam(6.8, "close_up", "scholar_1", 3),
    act(6.9, "scholar_1", "talk", 2.8, "focused", "sultan_1"), cap(7, "«العدلُ يا مولاي أساسُ المُلك»", 3),
    cam(9.8, "low_hero", "sultan_1", 3), act(10, "sultan_1", "think", 2.4, "focused"),
    act(12.4, "sultan_1", "point", 2.4, "focused", "merchant_1"), cap(12.5, "«لتُفتح مخازن القمح للناس»", 3),
    cam(12.8, "orbit_dramatic", "sultan_1", 4.8), act(13, "merchant_1", "celebrate", 2.6, "happy"),
    act(13.2, "knight_1", "salute", 2.6), mus(14.6, "heroic_brass", 0.45, 1),
  ]);

const silkRoad = scene("كمين طريق الحرير", "desert_front", 18, "desert_wind",
  [
    who("caravan_1", "caravan", -9, 1, 90, { label: "قائد القافلة" }),
    who("merchant_1", "merchant", -10.6, 2.2, 90, { label: "التاجر" }),
    who("guardian_1", "guardian", -8, -1.2, 90, { label: "الحارس" }),
    who("shadow_1", "shadow", 7, -3, -90, { label: "الظل", emotion: "angry" }),
    who("tent_1", "tent", 8.4, 3.4),
    who("fire_1", "campfire", 6.2, 2),
    who("palm_1", "palm_tree", -2, -4.6),
  ],
  [
    cam(0, "establishing", "caravan_1", 3.6), cap(0.2, "طريق الحرير — قبيل الغروب", 3),
    mv(0.4, "caravan_1", -3, 0.8, "walk", 4.5), mv(0.6, "merchant_1", -4.6, 2, "walk", 4.5),
    mv(0.8, "guardian_1", -2.2, -1, "walk", 4.4, "focused"), cam(5, "ground_level", "guardian_1", 2.4),
    act(5.3, "guardian_1", "look_around", 2, "focused"), act(5.5, "caravan_1", "point", 1.8, "fear", "shadow_1"),
    mus(7, "war_drums", 0.5, 0.6), cam(7.2, "whip_pan", "shadow_1", 1.8),
    mv(7.3, "shadow_1", -0.5, -1.2, "run", 2.2, "angry"), act(7.6, "merchant_1", "crouch", 6, "fear"),
    cam(9.6, "handheld_action", "guardian_1", 4.2), act(9.7, "shadow_1", "kick", 1.1, "angry", "guardian_1"),
    act(9.9, "guardian_1", "dodge", 1, "focused", "shadow_1"), act(11, "guardian_1", "punch", 1, "angry", "shadow_1"),
    act(11.3, "shadow_1", "hit", 1, "fear", "guardian_1"), act(12.3, "guardian_1", "kick", 1.1, "angry", "shadow_1"),
    act(12.8, "shadow_1", "fall", 5), cam(13.6, "orbit_dramatic", "guardian_1", 4.2),
    mus(13.8, "desert_wind", 0.5, 1.2), act(14, "caravan_1", "celebrate", 2.6, "happy"),
    cap(14.2, "مرّت القافلة بسلام.", 3.2),
  ], { timeOfDay: "sunset", weather: "dust" });

export const STUDIO_PRESETS: StudioPreset[] = [
  { id: "bab-clash", studio: "battle", blurb: "جنود ودبابة ومروحية وزجاج يتهشّم", scenario: sorted(PRESET_SCENARIOS[0]) },
  { id: "mlrs-storm", studio: "battle", blurb: "راجمة ومدرعة ومسيّرة على الجبهة", scenario: sorted(PRESET_SCENARIOS[2]) },
  { id: "rain-duel", studio: "action", blurb: "لكم وركل وسقوط تحت المطر", scenario: sorted(PRESET_SCENARIOS[1]) },
  { id: "harbor-chase", studio: "action", blurb: "مطاردة ليلية وقنبلة يدوية وقنّاص", scenario: harborChase },
  { id: "dawn-farewell", studio: "story", blurb: "أمّ وطفل ووداع عند شاحنة الرحيل", scenario: dawnFarewell },
  { id: "idea-stage", studio: "story", blurb: "حوار ثلاثي على خشبة التصوير", scenario: sorted(PRESET_SCENARIOS[3]) },
  { id: "pincer", studio: "strategy", blurb: "شرح كماشة من ثلاث مراحل على الخريطة", scenario: pincer },
  { id: "air-strike", studio: "strategy", blurb: "إقلاع مقاتلة وضربة دقيقة", scenario: airStrike },
  { id: "machine-learning", studio: "explainer", blurb: "مهندسة وآلي يشرحان تعلّم الآلة", scenario: howMachinesLearn },
  { id: "five-seconds", studio: "explainer", blurb: "مقدّم وجمهور وقاعدة للتنمية الذاتية", scenario: fiveSeconds },
  { id: "sultan-council", studio: "history", blurb: "عالم يشير على السلطان في قاعة العرش", scenario: sultanCouncil },
  { id: "silk-road", studio: "history", blurb: "قافلة وكمين وحارس في عاصفة غبار", scenario: silkRoad },
];

export function presetsFor(studio: StudioId): StudioPreset[] {
  if (studio === "free") return STUDIO_PRESETS;
  const own = STUDIO_PRESETS.filter((p) => p.studio === studio);
  return [...own, ...STUDIO_PRESETS.filter((p) => p.studio !== studio)];
}
