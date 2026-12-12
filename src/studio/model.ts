export const VERSION = "3.0.0";
export const FPS = 24;
export const STAGES = {
  dunes: {
    name: "وادي الكثبان",
    en: "DUNE VALLEY",
    desc: "كثبان نحاسية في ضوء الغروب، وأبراج حجرية بعيدة.",
    file: "/frames/dunes.webp",
  },
  gate: {
    name: "بوابة الحجر",
    en: "STONE PASSAGE",
    desc: "ممر حجري عتيق، تتسلل الشمس بين أقواسه.",
    file: "/frames/gate.webp",
  },
  night: {
    name: "ليل الصحراء",
    en: "DESERT NOCTURNE",
    desc: "سماء مرصعة بالنجوم فوق وادٍ ساكن بلون نيلي.",
    file: "/frames/night.webp",
  },
  ruins: {
    name: "الحارة المهدّمة",
    en: "RUINED QUARTER",
    desc: "أقواس منهارة وركام وحجر دافئ في ضوء الغروب.",
    file: "/frames/ruins.webp",
  },
  souq: {
    name: "سوق المساء",
    en: "LANTERN SOUQ",
    desc: "أقواس حجرية وفوانيس نحاسية وأرض مبللة تعكس الضوء.",
    file: "/frames/souq.webp",
  },
  oasis: {
    name: "واحة الغروب",
    en: "PALM OASIS",
    desc: "ماء ساكن يعكس النخيل وسماء برتقالية منخفضة.",
    file: "/frames/oasis.webp",
  },
  roof: {
    name: "سطح المدينة",
    en: "CITY ROOFTOP",
    desc: "سطح حجري يطل على أفق مدينة قديمة في الغسق.",
    file: "/frames/roof.webp",
  },
} as const;
export const ACTORS = {
  traveler: {
    name: "المسافر",
    en: "THE TRAVELER",
    file: "/frames/traveler.webp",
    desc: "مسافر برداء فحمي ووشاح نحاسي، منظور خلفي ثابت. حركة مشي ثقيلة.",
    stride: 0.55,
  },
  merchant: {
    name: "التاجر",
    en: "THE MERCHANT",
    file: "/frames/merchant.webp",
    desc: "رجل في ثوب رمادي طويل، يتحرك بخطوات متمهلة. يصلح للحوار والأسواق.",
    stride: 0.42,
  },
} as const;
export const CAMERAS = {
  drift: "انسياب سينمائي",
  push: "اقتراب بطيء",
  pan: "تتبّع جانبي",
  locked: "لقطة ثابتة",
  pull: "تراجع كاشف",
  crane_up: "رفع الكاميرا",
  crane_down: "إنزال الكاميرا",
  orbit_left: "دوران يسار",
  orbit_right: "دوران يمين",
  tilt_up: "ميل لأعلى",
  tilt_down: "ميل لأسفل",
  handheld: "محمولة مهتزة",
  whip_pan: "مسح سريع",
  push_left: "اقتراب من اليسار",
  push_right: "اقتراب من اليمين",
  rise: "صعود بطيء",
  fall: "هبوط بطيء",
  lateral_left: "انزلاق يسار",
  lateral_right: "انزلاق يمين",
  reveal: "كشف تدريجي",
  settle: "استقرار ووصول",
  dolly_zoom: "دوللي زوم",
  swish: "عبور سريع",
  hold: "ثبات مطوّل",
  tilt_orbit: "دوران مائل",
  creep: "زحف صامت",
  panic: "اهتزاز ذعر",
  glide: "انزلاق ناعم",
  arc: "قوس نصف دائري",
  over: "من فوق الكتف",
  under: "من مستوى منخفض",
  profile: "جانبية جانبية",
  rear: "خلف الشخصية",
  frontal: "مواجهة مباشرة",
  zoom_out: "ابتعاد مفاجئ",
  snap: "قطع كاميرا",
  drift_up: "انسياب صاعد",
  drift_down: "انسياب هابط",
  sway: "تمايل بطيء",
  scan: "مسح أفقي",
  breath: "تنفّس الكادر",
  earthquake: "اهتزاز أرضي",
} as const;
export const SOUNDS = {
  wind: "رياح الصحراء",
  score: "لحن الرحلة",
  rain: "مطر خفيف",
  crowd: "همس سوق",
  drums: "طبول حرب",
  night: "صمت الليل",
  silence: "صمت",
} as const;
export const LOOKS = {
  neutral: "محايد",
  warm: "غروب نحاسي",
  cold: "ليل أزرق",
  desert: "رمال باهتة",
  night: "نيلي عميق",
  sunset: "غسق وردي",
  sepia: "أثري مصفر",
  mono: "أبيض وأسود",
} as const;
export type Stage = keyof typeof STAGES;
export type ActorId = keyof typeof ACTORS;
export type Camera = keyof typeof CAMERAS;
export type Sound = keyof typeof SOUNDS;
export type Look = keyof typeof LOOKS;
export type Mark = { t: number; x: number; y: number };
export type Shot = {
  id: string;
  title: string;
  stage: Stage;
  duration: number;
  camera: Camera;
  lens: number;
  actor: ActorId | "none";
  size: number;
  marks: Mark[];
  sound: Sound;
  volume: number;
  look: Look;
  caption: string;
};
export type FrameSize = "scope" | "wide" | "portrait";
export type Film = {
  format: "rakan.film";
  version: 2;
  title: string;
  fps: 24;
  aspect?: FrameSize;
  shots: Shot[];
};
export const RATIOS: Record<
  FrameSize,
  { label: string; width: number; height: number }
> = {
  scope: { label: "2.37:1", width: 1920, height: 810 },
  wide: { label: "16:9", width: 1920, height: 1080 },
  portrait: { label: "9:16", width: 1080, height: 1920 },
};
export const limit = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));
export const duration = (film: Film) =>
  film.shots.reduce((total, s) => total + s.duration, 0);
export const shotStart = (film: Film, index: number) =>
  film.shots.slice(0, index).reduce((total, s) => total + s.duration, 0);
export function locate(film: Film, time: number) {
  let start = 0;
  for (let i = 0; i < film.shots.length; i++) {
    const shot = film.shots[i];
    if (time < start + shot.duration || i === film.shots.length - 1)
      return {
        shot,
        index: i,
        start,
        local: limit(time - start, 0, shot.duration),
      };
    start += shot.duration;
  }
  return { shot: film.shots[0], index: 0, start: 0, local: 0 };
}
export function stamp(t: number, frames = false) {
  const n = Math.max(0, Math.round(t * FPS));
  return `${String(Math.floor(n / (FPS * 60))).padStart(2, "0")}:${String(Math.floor(n / FPS) % 60).padStart(2, "0")}${frames ? ":" + String(n % FPS).padStart(2, "0") : ""}`;
}
export function makeShot(
  stage: Stage,
  id: string,
  title = STAGES[stage].name as string,
): Shot {
  const idx = Object.keys(STAGES).indexOf(stage);
  return {
    id,
    title,
    stage,
    duration: 8,
    camera: idx % 2 ? "push" : "drift",
    lens: 35,
    actor: "traveler",
    size: [0.58, 0.39, 0.34, 0.62, 0.6, 0.55, 0.5][idx] ?? 0.5,
    marks: [{ t: 0, x: 0.55, y: 0.89 }],
    sound: stage === "night" ? "score" : stage === "souq" ? "crowd" : "wind",
    volume: 0.45,
    look:
      stage === "night" ? "night" : stage === "dunes" ? "desert" : "neutral",
    caption: "",
  };
}
/** Two-marker walk so a freshly added actor visibly crosses the frame. */
export function walkShot(
  stage: Stage,
  id: string,
  title = STAGES[stage].name as string,
): Shot {
  const shot = makeShot(stage, id, title);
  return {
    ...shot,
    marks: [
      { t: 0, x: 0.18, y: 0.9 },
      { t: 6, x: 0.78, y: 0.86 },
    ],
  };
}
export const INITIAL: Film = {
  format: "rakan.film",
  version: 2,
  title: "رحلة في الرمال",
  fps: 24,
  aspect: "scope",
  shots: [
    walkShot("dunes", "s01", "عبور الكثبان"),
    {
      ...walkShot("souq", "s02", "التاجر في السوق"),
      sound: "crowd",
      look: "sunset",
    },
    { ...walkShot("night", "s03", "تحت النجوم"), sound: "night" },
  ],
};
export function positionAt(shot: Shot, time: number): Mark {
  const marks = shot.marks;
  if (marks.length < 2) return { ...marks[0], t: time };
  let last = marks[0];
  for (const next of marks) {
    if (next.t > time) {
      const u = limit(
          (time - last.t) / Math.max(0.0001, next.t - last.t),
          0,
          1,
        ),
        v = u * u * (3 - 2 * u);
      return {
        t: time,
        x: last.x + (next.x - last.x) * v,
        y: last.y + (next.y - last.y) * v,
      };
    }
    last = next;
  }
  return { ...last, t: time };
}
/** Deterministic walk cycle parameters, used by both canvas and native renderers. */
export function walkPhase(shot: Shot, time: number) {
  const pos = positionAt(shot, time),
    prev = positionAt(shot, Math.max(0, time - 1 / FPS));
  const speed = Math.hypot(pos.x - prev.x, pos.y - prev.y) * FPS;
  return {
    pos,
    speed,
    bob: Math.sin(time * 9.5) * Math.min(0.006, speed * 0.09),
    sway: Math.sin(time * 4.75) * Math.min(0.035, speed * 0.5),
    walking: speed > 0.02,
  };
}
export function validateFilm(
  raw: string,
): { ok: true; film: Film } | { ok: false; message: string } {
  try {
    if (raw.length > 250000) throw Error("حجم الملف يتجاوز 250 كيلوبايت.");
    const f = JSON.parse(raw);
    if (!f || f.format !== "rakan.film" || f.version !== 2)
      throw Error(
        "هذه الصيغة تحتاج format: rakan.film و version: 2. سيناريو الإصدار الأول يُفتح في المسرح ثلاثي الأبعاد.",
      );
    if (typeof f.title !== "string" || !f.title.trim() || f.title.length > 100)
      throw Error("اكتب اسم مشروع بين حرف واحد و100 حرف.");
    if (
      f.aspect !== undefined &&
      !["scope", "wide", "portrait"].includes(f.aspect)
    )
      throw Error("نسبة الكادر غير معرّفة.");
    if (f.fps !== 24)
      throw Error("معدل المشروع يجب أن يكون 24 إطارًا في الثانية.");
    if (!Array.isArray(f.shots) || f.shots.length < 1 || f.shots.length > 30)
      throw Error("يحتوي الفيلم على لقطة واحدة إلى 30 لقطة.");
    const ids = new Set<string>();
    const validNumber = (x: unknown, min: number, max: number) =>
      typeof x === "number" && Number.isFinite(x) && x >= min && x <= max;
    const shots: Shot[] = f.shots.map((s: Shot, i: number) => {
      const fail = (message: string): never => {
        throw Error(`اللقطة ${i + 1}: ${message}`);
      };
      if (!s || typeof s !== "object") return fail("تعريف غير صالح.");
      if (
        typeof s.id !== "string" ||
        !s.id ||
        s.id.length > 80 ||
        ids.has(s.id)
      )
        return fail("المعرّف مفقود أو مكرر.");
      ids.add(s.id);
      if (
        typeof s.title !== "string" ||
        !s.title.trim() ||
        s.title.length > 100
      )
        return fail("اسم اللقطة غير صالح.");
      if (!Object.hasOwn(STAGES, s.stage))
        return fail("البيئة غير موجودة في المكتبة.");
      if (!Object.hasOwn(CAMERAS, s.camera))
        return fail("حركة الكاميرا غير معرّفة.");
      if (!validNumber(s.duration, 1, 120))
        return fail("المدة بين ثانية و120 ثانية.");
      if (![24, 35, 50, 85].includes(s.lens))
        return fail("العدسات المتاحة: 24، 35، 50، 85 مم.");
      if (
        !(s.actor === "none" || Object.hasOwn(ACTORS, s.actor)) ||
        !validNumber(s.size, 0.08, 0.85)
      )
        return fail("الشخصية أو حجمها غير صالح.");
      if (
        !Array.isArray(s.marks) ||
        !s.marks.length ||
        s.marks.length > 100 ||
        s.marks[0]?.t !== 0
      )
        return fail("تبدأ علامات الحركة عند t=0، وبحد أقصى 100 علامة.");
      const marks = s.marks.map((m, j) => {
        if (
          !m ||
          !validNumber(m.t, 0, s.duration) ||
          !validNumber(m.x, 0, 1) ||
          !validNumber(m.y, 0, 1) ||
          (j > 0 && m.t <= s.marks[j - 1].t)
        )
          return fail("رتّب علامات الحركة زمنيًا، واجعل المواضع بين 0 و1.");
        return { t: m.t, x: m.x, y: m.y };
      });
      if (!Object.hasOwn(SOUNDS, s.sound) || !validNumber(s.volume, 0, 1))
        return fail("تحقق من الصوت ومستواه (0 إلى 1).");
      if (!Object.hasOwn(LOOKS, s.look ?? "neutral"))
        return fail("الدرجة اللونية غير معرّفة.");
      if (typeof s.caption !== "string" || s.caption.length > 160)
        return fail("نص الشاشة بحد أقصى 160 حرفًا.");
      return {
        id: s.id,
        title: s.title.trim(),
        stage: s.stage,
        duration: s.duration,
        camera: s.camera,
        lens: s.lens,
        actor: s.actor,
        size: s.size,
        marks,
        sound: s.sound,
        volume: s.volume,
        look: s.look ?? "neutral",
        caption: s.caption,
      };
    });
    return {
      ok: true,
      film: {
        format: "rakan.film",
        version: 2,
        title: f.title.trim(),
        fps: 24,
        aspect: f.aspect ?? "scope",
        shots,
      },
    };
  } catch (e) {
    return {
      ok: false,
      message:
        e instanceof SyntaxError
          ? "تعذّر قراءة JSON. راجع الفواصل وعلامات الاقتباس."
          : e instanceof Error
            ? e.message
            : "الملف غير صالح.",
    };
  }
}
export function directorGuide() {
  return `# Rakan WS — دليل المخرج 3.0

هذا الدليل مطابق لكتالوج هذا الإصدار. الصور والأصوات مخزّنة محليًا ولا تحتاج خدمة توليد. الواجهة والنسخة الأصلية تقرآن العقد نفسه.

## العقد
اكتب JSON فقط بصيغة rakan.film، الإصدار 2، 24fps. اللقطات تُشغّل بالتعاقب حسب ترتيب shots؛ زمن كل علامة داخل لقطتها لا داخل الفيلم. المدة 1–120 ثانية لكل لقطة وبحد أقصى 30 لقطة. استخدم معرفًا فريدًا لكل لقطة.

البيئات: ${JSON.stringify(STAGES, null, 2)}

الشخصيات: ${JSON.stringify(ACTORS, null, 2)}
actor يقبل ${Object.keys(ACTORS).join(" أو ")} أو none لبيئة وحدها. size ارتفاع الشخصية نسبة إلى ارتفاع الكادر (0.08–0.85).

الكاميرات (${Object.keys(CAMERAS).length} حركة): ${JSON.stringify(CAMERAS)}
الصوت: ${JSON.stringify(SOUNDS)}
الدرجات اللونية: ${JSON.stringify(LOOKS)}
volume بين 0 و1؛ تدخل الطبقة وتخرج بتلاشٍ قصير مبرمج.

## الحركة — لماذا لا تتحرك الشخصية أحيانًا
تحتاج **علامتين على الأقل**. الأولى عند t=0، والثانية لاحقًا. علامة واحدة تعني شخصية واقفة. المسار يُستوفى بسلاسة بين العلامات، وتُرسم دورة مشي تلقائيًا عندما تكتشف سرعة حركة.

مثال شخصية تمشي من اليسار إلى اليمين خلال ست ثوانٍ:
"marks": [{ "t": 0, "x": 0.18, "y": 0.9 }, { "t": 6, "x": 0.78, "y": 0.86 }]

x من اليسار وy من الأعلى، في المجال 0–1، لنقطة القدمين. حتى 100 علامة مرتّبة تصاعديًا. علامة ثالثة تغيّر اتجاه المسار أو توقفه.
aspect: scope لـ2.37:1، wide لـ16:9، وportrait لـ9:16.
العدسات: 24، 35، 50، 85 مم؛ قص بصري فني لا محاكاة فيزيائية.
caption عبارة اختيارية أسفل الصورة (حتى 160 حرفًا).

## مثال صالح للتشغيل
${JSON.stringify(INITIAL, null, 2)}

يُفتح الملف في السيناريو ← تطبيق على الخط الزمني. لا تخترع معرفات جديدة.
`;
}
export function downloadFile(
  data: string | Blob,
  filename: string,
  type = "application/json",
) {
  const blob = typeof data === "string" ? new Blob([data], { type }) : data;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "RakanWS-" + filename.replace(/[\\/:*?"<>|]/g, "-");
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 20000);
}
