/**
 * الفيزياء — أرقام الحركة والقوى والمؤثرات.
 *
 * هذا الملف يغيّر سلوك المشهد كله دون لمس أي شيفرة:
 * زمن الانتقال، سلاسة البداية والنهاية، سرعة الالتفات، قوة الاهتزاز،
 * جاذبية الصواريخ، قوة الانفجار، وزن الوشاح، ارتفاع الطيران…
 *
 * ما يقرأ كل رقم:
 * - `moveEase` / `moveEaseWindow` / `turnSmoothing` / `vehicleTurnSmoothing` → `engine.ts` ← `updateActiveKinematics`
 * - `walkRate` … / `gaitMin*` → `humanoid.ts` ← `update`
 * - `gravity` / `blastRadius` / `blastShake` / `cannonShake` / `missileShake` → `engine.ts` و`vfx.ts`
 * - `maxAltitude` / `defaultAltitude` → `engine.ts` ← `spawnMember`
 *
 * لتعرف التأثير الكامل لكل رقم قبل التعديل: `docs/ASSETS.md` ← «تعديل الفيزياء».
 * وللتعديل الحيّ من الهاتف: تبويب «المشهد» ← «أرقام الفيزياء» (القيم الافتراضية هنا،
 * والتعديل المؤقت في `config/overrides.ts`).
 */
export interface MotionPhysics {
  /** سلاسة بداية الحركة ونهايتها (0 = خط مستقيم متقطع، 1 = سلس جدًا). */
  moveEase: number;
  /** نسبة الزمن التي تُستهلك في التسهيل عند الطرفين (0.15 من كل جهة افتراضيًا). */
  moveEaseWindow: number;
  /** سرعة التفات الشخصية نحو اتجاه حركتها (أعلى = أسرع). */
  turnSmoothing: number;
  /** سرعة التفات الآلية. أخف من الشخصية لأنها أثقل. */
  vehicleTurnSmoothing: number;
  /** سرعة اقتراب الكاميرا من موضعها المطلوب. */
  cameraSmoothing: number;
  /** مدى كتم الاهتزاز الزائد بعد انفجار (0 = بلا اهتزاز). */
  shakeDecay: number;
  /** اهتزاز الإطلاق من المدفع الرئيسي. */
  cannonShake: number;
  /** اهتزاز إطلاق الصاروخ. */
  missileShake: number;
  /** اهتزاز الانفجار. */
  blastShake: number;
  /** نصف قطر الانفجار الذي يهشّم الأجسام القابلة للتحطم (بالمتر). */
  blastRadius: number;
  /** قوة جذب الصواريخ: أعلى = قوس أسرع. */
  gravity: number;
  /** ارتداد السلاح بعد الإطلاق (0..1). */
  recoil: number;
  /** أقصى ارتفاع للطائرات (بالمتر). */
  maxAltitude: number;
  /** الارتفاع الافتراضي عند إنزال طائرة. */
  defaultAltitude: number;
  /** حدود الأرض التي تتحرك عليها الشخصيات. */
  groundLimit: number;
  /** وزن الوشاح والعباءة: كم تتطاير مع السرعة. */
  clothWind: number;
  /** وزن الرياح في الأجواء المفتوحة. */
  ambientWind: number;
  /** إيقاع الخطوات: معاملات سرعة دورة المشي. */
  walkRate: number;
  runRate: number;
  sneakRate: number;
  crawlRate: number;
  /** أقل إيقاع خطوات حتى عند الحركة البطيئة. */
  gaitMinWalk: number;
  gaitMinRun: number;
  gaitMinSneak: number;
}

export const PHYSICS: MotionPhysics = {
  moveEase: 1,
  moveEaseWindow: 0.15,
  turnSmoothing: 8,
  vehicleTurnSmoothing: 5,
  cameraSmoothing: 4.5,
  shakeDecay: 1.15,
  cannonShake: 0.28,
  missileShake: 0.18,
  blastShake: 0.62,
  blastRadius: 3.4,
  gravity: 9.8,
  recoil: 1,
  maxAltitude: 11,
  defaultAltitude: 5.2,
  groundLimit: 14,
  clothWind: 0.22,
  ambientWind: 1,
  walkRate: 6.2,
  runRate: 9.5,
  sneakRate: 4.4,
  crawlRate: 4.4,
  gaitMinWalk: 6.2,
  gaitMinRun: 9.5,
  gaitMinSneak: 4.4,
};

/**
 * إعدادات العرض والجودة: أرقام تؤثر على الشكل والأداء لا على القصة.
 * كل رقم هنا آمن التغيير من الهاتف.
 */
export interface RenderSettings {
  /** دقة العرض: 1 = منخفضة أسرع، 2 = حادة أثقل (سقف جهاز الهاتف). */
  pixelRatio: number;
  /** ظلال ناعمة أو متوقفة عند الهواتف الضعيفة. */
  shadows: boolean;
  /** توهج الضوء (Bloom) وقوته. */
  bloom: boolean;
  bloomStrength: number;
  /** تعريض الصورة: 1 عادي، أعلى = أفتح. */
  exposure: number;
  /** زاوية رؤية الكاميرا الافتراضية. */
  fov: number;
  /** أقصى عدد جزيئات للأجواء (مطر/ثلج/غبار). */
  weatherParticles: number;
}

export const RENDER: RenderSettings = {
  pixelRatio: 2,
  shadows: true,
  bloom: true,
  bloomStrength: 0.3,
  exposure: 1.0,
  fov: 46,
  weatherParticles: 1,
};
