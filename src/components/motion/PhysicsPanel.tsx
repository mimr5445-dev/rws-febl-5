"use client";

import { useState } from "react";
import { Gauge, RotateCcw } from "lucide-react";
import { PHYSICS, RENDER, type MotionPhysics, type RenderSettings } from "@/motion/config/physics";
import { clearOverrides, physicsNow, renderNow, setPhysicsValue, setRenderValue } from "@/motion/config/overrides";

/** أرقام الفيزياء التي تهمّ المخرج: كل سطر يغيّر سلوك المشهد فورًا. */
const PHYSICS_ROWS: { key: keyof MotionPhysics; label: string; hint: string; min: number; max: number; step: number }[] = [
  { key: "moveEase", label: "سلاسة بداية الحركة", hint: "0 = توقف مفاجئ، 1 = انسياب كامل", min: 0, max: 1, step: 0.05 },
  { key: "turnSmoothing", label: "سرعة التفات الشخصية", hint: "أعلى = تدور فورًا نحو وجهتها", min: 1, max: 20, step: 0.5 },
  { key: "vehicleTurnSmoothing", label: "سرعة التفات الآلية", hint: "أقل من الشخصية لأنها أثقل", min: 1, max: 20, step: 0.5 },
  { key: "cameraSmoothing", label: "نعومة الكاميرا", hint: "أقل = كاميرا أهدأ وأبطأ", min: 1, max: 12, step: 0.5 },
  { key: "shakeDecay", label: "سرعة خفوت الاهتزاز", hint: "أعلى = يرتجف المشهد لحظة أقصر", min: 0.2, max: 4, step: 0.05 },
  { key: "blastShake", label: "قوة اهتزاز الانفجار", hint: "0 = بلا اهتزاز", min: 0, max: 2, step: 0.05 },
  { key: "cannonShake", label: "قوة اهتزاز المدفع", hint: "اهتزاز لحظة إطلاق الدبابة", min: 0, max: 2, step: 0.02 },
  { key: "gravity", label: "جاذبية الصواريخ", hint: "أعلى = قوس سريع السقوط", min: 1, max: 30, step: 0.5 },
  { key: "blastRadius", label: "مدى الانفجار (متر)", hint: "المسافة التي تهشّم الأجسام", min: 1, max: 10, step: 0.2 },
  { key: "maxAltitude", label: "أقصى ارتفاع للطائرات", hint: "بالأمتار", min: 4, max: 24, step: 0.5 },
  { key: "defaultAltitude", label: "ارتفاع الطائرة عند إنزالها", hint: "بالأمتار", min: 1, max: 20, step: 0.2 },
  { key: "recoil", label: "ارتداد السلاح", hint: "0 = بلا ارتداد، 1 = طبيعي", min: 0, max: 2, step: 0.05 },
  { key: "clothWind", label: "تطاير الوشاح والعباءة", hint: "أعلى = يرفرف أسرع مع الجري", min: 0, max: 1, step: 0.02 },
  { key: "walkRate", label: "إيقاع خطوات المشي", hint: "أعلى = خطوات أسرع", min: 2, max: 14, step: 0.2 },
];

const RENDER_ROWS: { key: keyof RenderSettings; label: string; hint: string; min: number; max: number; step: number }[] = [
  { key: "exposure", label: "إضاءة الصورة", hint: "1 عادي، أعلى = أفتح", min: 0.5, max: 2, step: 0.05 },
  { key: "bloomStrength", label: "قوة التوهج", hint: "0 = بلا توهج", min: 0, max: 1.2, step: 0.05 },
  { key: "fov", label: "زاوية عدسة الكاميرا", hint: "أصغر = أقرب وأضغط", min: 24, max: 80, step: 1 },
  { key: "pixelRatio", label: "حدة الصورة (أثقل على الجهاز)", hint: "1 أسرع، 2 أحَدّ", min: 1, max: 2, step: 0.5 },
  { key: "weatherParticles", label: "كثافة المطر والغبار", hint: "1 عادي، 0.4 أخف على الهاتف الضعيف", min: 0.2, max: 1.5, step: 0.1 },
];

/**
 * تبويب الفيزياء داخل «المشهد»: يعدّل الأرقام ويُطبّقها فورًا على المحرك.
 * الأرقام الافتراضية في `config/physics.ts`، وتعديلك هنا يُحفظ لهذا الجهاز فقط.
 */
export function PhysicsPanel({ onApplied }: { onApplied: (needsRebuild: boolean) => void }) {
  const [physics, setPhysics] = useState<MotionPhysics>(physicsNow);
  const [render, setRender] = useState<RenderSettings>(renderNow);

  const applyPhysics = (key: keyof MotionPhysics, value: number) => {
    setPhysics((p) => ({ ...p, [key]: value }));
    setPhysicsValue(key, value);
    // الحركة والفيزياء تُقرأ من المحرك في كل إطار: لا حاجة لإعادة بناء المشهد.
    onApplied(false);
  };
  const applyRender = (key: keyof RenderSettings, value: number) => {
    setRender((p) => ({ ...p, [key]: value }));
    setRenderValue(key, value);
    // كثافة المطر والغبار تُبنى مع البيئة، فتحتاج إعادة تركيب المشهد.
    onApplied(key === "weatherParticles");
  };
  const resetAll = () => {
    clearOverrides();
    setPhysics({ ...PHYSICS });
    setRender({ ...RENDER });
    onApplied(true);
  };

  return (
    <div className="ms-stack">
      <p className="ms-hint">
        كل رقم هنا يغيّر سلوك المشهد فورًا: الحركة، الالتفات، الكاميرا، الاهتزاز، الانفجارات، الطيران، وجودة الصورة.
        الأرقام الافتراضية محفوظة في <code className="latin">src/motion/config/physics.ts</code>.
      </p>
      <div className="ms-box">
        <h3>
          <Gauge size={15} /> الحركة والفيزياء
        </h3>
        {PHYSICS_ROWS.map((row) => (
          <label className="phys-row" key={row.key}>
            <span>
              <b>{row.label}</b>
              <small>{row.hint}</small>
            </span>
            <input
              type="range"
              dir="ltr"
              min={row.min}
              max={row.max}
              step={row.step}
              value={physics[row.key]}
              onChange={(e) => applyPhysics(row.key, Number(e.target.value))}
            />
            <i className="latin">{Number(physics[row.key]).toFixed(2)}</i>
          </label>
        ))}
      </div>
      <div className="ms-box">
        <h3>الرسوم والجودة</h3>
        <p className="ms-hint">
          المحرك يقيس الإطارات ويُنزل الجودة تلقائيًا إن تعثّر الهاتف، ثم يعيدها عند التحسّن.
          الشريحة أعلى المسرح تُظهر <span className="latin">FPS</span> والمستوى الحالي. الأرقام هنا سقف لا يُتجاوز.
        </p>
        {RENDER_ROWS.map((row) => (
          <label className="phys-row" key={row.key}>
            <span>
              <b>{row.label}</b>
              <small>{row.hint}</small>
            </span>
            <input
              type="range"
              dir="ltr"
              min={row.min}
              max={row.max}
              step={row.step}
              value={render[row.key] as number}
              onChange={(e) => applyRender(row.key, Number(e.target.value))}
            />
            <i className="latin">{Number(render[row.key]).toFixed(2)}</i>
          </label>
        ))}
      </div>
      <button className="ms-btn-outline" onClick={resetAll}>
        <RotateCcw size={14} /> أعد كل الأرقام إلى الافتراضي
      </button>
    </div>
  );
}
