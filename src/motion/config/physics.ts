/**
 * ═════════════════════════════ ملف الفيزياء والحركة ═════════════════════════════
 * هنا وحدها تُضبط قوانين الحركة. كل رقم مكتوب بنقاط تحكم حقيقية في المحرك:
 *
 *   gravity             : جذب الشظايا والأجسام المقذوفة (م/ث²)
 *   footstepCadence     : كم مرة تسمع الخطوة حسب السرعة
 *   rotationFollow*     : كم يلحق الالتفات بالاتجاه المطلوب بسرعة
 *   blendingRate        : سرعة مزج الحركات (الأعلى = خشونة)
 *   characterScale      : مقياس طول الشخصية ورفعة الخطوة
 *   vehicleTail*        : غبار وميل الطائرة واهتزاز الدبابة
 *   shakeDecay          : كم تعيش هزة الكاميرا بعد الانفجار
 *   seekStep            : دقة الانتقال الزمني (أصغر = أدق وأبطأ)
 *   cameraLerp          : نعومة اتباع الكاميرا للهدف
 *   range               : حدود الأرض والمسافة المسموحة للممثلين
 *   terrain             : حدود الأرض المسموح للمخرج أن يأمر شخصية بالمشي إليها
 *
 * ── كيف أعدّل؟
 *   ● من هنا مباشرة: اكتب الرقم المطلوب ثم احفظ — يعمل فورًا في العرض التالي.
 *   ● من الواجهة: «الملفات» ← «الفيزياء» ← «تحميل الإعدادات»، عدّل، أعد الرفع.
 *     (تُحفظ الإعدادات في public/motion/physics.json وتتقدّم على هذا الملف)
 *   ● كل رقم أعلى = أسرع/أقوى، إلا ما هو مشروح عكسه.
 *
 * ⚠ لا تحذف مفتاحًا؛ المحرك يقبل ملفًا ناقصًا ويستكمل هنا. الحقل غير المعروف يُتجاهل.
 */

export const PHYSICS = {
  /* ───────────── الجذب والزمن ───────────── */
  /** جذب الشظايا المتطايرة (م/ث²). 14.5 هي القيمة الطبيعية. طائرات ورقية: 4. القمر: 2.5 */
  gravity: 14.5,
  /** معامل ارتداد الشظية عند الأرض (0-1). 0.34 = ترتد خفيف مرة أو مرتين */
  restitution: 0.34,
  /** دقة shader المحاكاة عند الانتقال الزمني (1/30). أدق = 1/60 لكن أبطأ */
  seekStep: 1 / 30,
  /** أقصى قفزة زمنية في إطار العرض. أدنى = مقاومة للتقطيع */
  maxFrameDt: 0.05,

  /* ───────────── حركة الشخصيات ───────────── */
  /** سرعة تحول الالتفات (humanoid). الأعلى = لقافة حادة */
  characterTurnRate: 8,
  /** سرعة تحول الآلية. الأخف = أرجح وأثقل */
  vehicleTurnRate: 5,
  /** مزج الهيكل العظمي (١/ث). 13 = ناعم سينمائي. 20 = سريع حاد */
  blendingRate: 13,
  /** إيقاع ضربات القدم دورة/ث حسب السرعة [مشي، ركض، تسلل، زحف]. الأصغر أهدأ */
  footstepCadence: { walk: 3.1, run: 2.5, sneak: 2.6, crawl: 3.1 },
  /** أدنى سرعة إيقاع لكل حالة (تتقدم مع سرعة الممثل) */
  footstepMinRate: { walk: 6.2, run: 9.5, sneak: 4.4, crawl: 6.2 },
  /** ارتفاع/انخفاض حوض الشخصية في الاهتزاز المشي */
  pelvisRestY: 0.94,
  /** ليونة الوشاح والقبعة: كلما زادت طارت بعيدًا */
  clothWindBase: 0.22,
  clothWindSpeedFactor: 0.22,
  clothWindMax: 0.9,

  /* ───────────── حركة الآليات ───────────── */
  /** مقياس شعاع فقاعة التحويم للطائرة */
  hoverBob: 0.14,
  /** تردد فقاعة التحويم */
  hoverFrequency: 3.2,
  /** أقصى ميل أمامي للطائرة أثناء الطيران */
  maxFlightPitch: 0.24,
  /** دوران المراوح الأساسية والخلفية (راديان/ث) */
  rotorMainRate: 28,
  rotorTailRate: 32,
  /** اهتزاز محرك الدبابة/الشاحنة أثناء الوقوف */
  idleRumble: 0.004,
  idleRumbleRate: 24,
  /** اهتزاز الأرض أثناء القيادة */
  drivingRumble: 0.032,
  drivingRumbleRate: 14,
  /** زاوية غطس الهيكل عند السرعة */
  drivingPitch: -0.02,
  /** ارتداد الماسورة: سرعة التلاشي وسعة الإزاحة */
  recoilDecay: 2.8,
  recoilTravel: 0.42,
  /** غبار الإطارات خلف الآلية */
  terrainDustCadence: 9,
  terrainDustLift: 0.5,

  /* ───────────── الكاميرا والاهتزاز ───────────── */
  /** نعومة اتباع الكاميرا (الأعلى = أسرع) */
  cameraLerp: 4.5,
  /** سعة اهتزاز الكاميرا عند الانفجار */
  explosionShake: 0.62,
  /** سعة اهتزاز الكاميرا عند إطلاق الصاروخ */
  missileShake: 0.18,
  /** سعة اهتزاز الكاميرا عند قذيفة المدفع */
  cannonShake: 0.28,
  /** كم تعيش الهزة (تنقص/ث) */
  shakeDecay: 1.15,
  /** مدى تدوير اليد للكاميرا الحرة */
  orbitDragYaw: 0.008,
  orbitDragPitch: 0.006,
  orbitMinPitch: 0.1,
  orbitMaxPitch: 1.38,
  orbitMinDistance: 4.5,
  orbitMaxDistance: 28,

  /* ───────────── الممثلون ───────────── */
  /** مقياس طول الشخصية الافتراضي (يضرب في طول كل بطاقة) */
  characterScale: 1,
  /** ارتفاع المركبة الطائرة الافتراضي */
  flyingDefaultY: 5.2,
  /** ارتفاع دخان العادم خلف المركبة */
  exhaustHeight: 0.28,

  /* ───────────── أرض المشهد ───────────── */
  /** نص الأرضية: أقصى إحداثي يقبل فيه المحرك النقر */
  groundHalfSize: 14,
  /** مدى التحقق في السيناريو */
  scenarioRange: 25,
  /** مدى الكاميرا/التقريب */
  maxZoom: 1e9,
};

export type PhysicsSettings = typeof PHYSICS;

/** نسخة عميقة — يحوّل الإعدادات الافتراضية إلى كائن قابل للتعديل دون مساس الأصل. */
export function defaultPhysics(): PhysicsSettings {
  return structuredClone(PHYSICS);
}

/** دمج ملف فيزياء خارجي مع الافتراضي، والتحقق من كل رقم. */
export function mergePhysics(
  base: PhysicsSettings,
  patch: unknown,
): PhysicsSettings {
  if (!patch || typeof patch !== "object") return base;
  const out = structuredClone(base) as unknown as Record<string, unknown>;
  const walk = (dst: Record<string, unknown>, src: Record<string, unknown>) => {
    for (const [key, value] of Object.entries(src)) {
      const current = dst[key];
      if (
        typeof current === "object" &&
        current !== null &&
        typeof value === "object" &&
        value !== null
      ) {
        walk(
          current as Record<string, unknown>,
          value as Record<string, unknown>,
        );
      } else if (
        typeof value === "number" &&
        Number.isFinite(value) &&
        typeof current === "number"
      ) {
        dst[key] = value;
      }
      // الحقول غير المعروفة تُتجاهل عمدًا حتى لا تفسد المحرك
    }
  };
  walk(out, patch as Record<string, unknown>);
  return out as unknown as PhysicsSettings;
}
