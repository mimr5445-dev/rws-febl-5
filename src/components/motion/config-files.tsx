"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownToLine,
  Download,
  FileJson,
  RotateCcw,
  Search,
  Upload,
  Volume2,
  X,
} from "lucide-react";
import { CONFIG_FILES, PHYSICS, type ConfigFileDoc } from "@/motion/config";
import { SOUNDS, type SoundAssetId } from "@/motion/config/sounds";
import { VOICE_CAST, type CharacterAssetId } from "@/motion/config/characters";
import { VOICE_SLOTS, type VoiceSlot } from "@/motion/voice";

/**
 * شاشة «الملفات»: تقرأ جدول الإعدادات من src/motion/config/index.ts، وتعرض
 * لكل ملف دوره ووظيفته وطريقة تحسينه/استبداله، وتتيح:
 *   • الاستماع لكل صوت وتنزيله أو استبداله بمقطع من جهازك
 *   • رفع حوار شخصية لكل خانة
 *   • محرر الفيزياء مع شرح ومدى لكل رقم وحفظ/تنزيل/استعادة
 *   • نسخ محتوى أي ملف لوكيل ذكاء اصطناعي يُطوّره ثم إعادة الصق الناتج
 */

type Tab = "files" | "sounds" | "voices" | "physics";

const AUDIO_DIR = "public/motion/audio";
const clx = (...items: (string | false | undefined)[]) =>
  items.filter(Boolean).join(" ");

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.replace(/[\\/:*?"<>|]/g, "-");
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 20000);
}

function PhysicsRow({ pathKey }: { pathKey: string }) {
  return (
    <div className="cf-file">
      <span className="latin" dir="ltr">
        {pathKey}
      </span>
    </div>
  );
}

export function ConfigFiles({ onToast }: { onToast: (msg: string) => void }) {
  const [tab, setTab] = useState<Tab>("files");
  const [query, setQuery] = useState("");
  const [audioMap, setAudioMap] = useState<Record<string, string>>({});
  const [voiceIndex, setVoiceIndex] = useState<
    Record<string, Record<string, string>>
  >({});
  const [physicsDoc, setPhysicsDoc] = useState<Record<string, unknown>>({});
  const [physics, setPhysics] = useState<Record<string, unknown>>(
    () => structuredClone(PHYSICS) as unknown as Record<string, unknown>,
  );
  const [physicsDirty, setPhysicsDirty] = useState(false);
  const [voiceCharacter, setVoiceCharacter] =
    useState<CharacterAssetId>("rashid");
  const [busy, setBusy] = useState("");
  const [expanded, setExpanded] = useState<string | null>("characters");
  const soundInput = useRef<HTMLInputElement>(null);
  const voiceInput = useRef<HTMLInputElement>(null);
  const physicsInput = useRef<HTMLInputElement>(null);
  const pendingSound = useRef<SoundAssetId | null>(null);
  const pendingSlot = useRef<VoiceSlot>("greeting");
  const [playing, setPlaying] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/motion-assets", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        audioMap: Record<string, string>;
        voiceIndex: Record<string, Record<string, string>>;
        physics: Record<string, unknown>;
      };
      setAudioMap(data.audioMap ?? {});
      setVoiceIndex(data.voiceIndex ?? {});
      setPhysicsDoc(data.physics ?? {});
      setPhysics((prev) => {
        if (physicsDirty) return prev;
        return {
          ...(structuredClone(PHYSICS) as unknown as Record<string, unknown>),
          ...(data.physics ?? {}),
        };
      });
    } catch {
      // بدون خادم: تعمل الشاشة للقراءة فقط
    }
  }, [physicsDirty]);

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const upload = async (kind: string, form: FormData, label: string) => {
    setBusy(label);
    try {
      const res = await fetch("/api/motion-assets", {
        method: "POST",
        body: form,
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) onToast(data.error ?? "تعذّر الحفظ.");
      else {
        onToast(`${label}: تم.`);
        await refresh();
      }
    } catch {
      onToast("تعذّر الاتصال بالخادم.");
    } finally {
      setBusy("");
    }
  };

  const resetSound = async (key: string) => {
    const form = new FormData();
    form.set("kind", "reset-sound");
    form.set("key", key);
    await upload(
      "reset-sound",
      form,
      `حذف استبدال «${SOUNDS[key as SoundAssetId]?.name ?? key}»`,
    );
  };

  const resetVoice = async (slot: VoiceSlot) => {
    const form = new FormData();
    form.set("kind", "reset-voice");
    form.set("character", voiceCharacter);
    form.set("slot", slot);
    await upload("reset-voice", form, "حذف صوت الشخصية");
  };

  const preview = (url: string) => {
    setPlaying(url);
    const audio = new Audio(url);
    audio.play().catch(() => {
      onToast("تعذّر تشغيل الملف — قد لا يكون مسموعًا في المتصفح.");
      setPlaying(null);
    });
    audio.onended = () => setPlaying(null);
    audio.onerror = () => {
      onToast("الملف غير موجود أو صيغته غير مدعومة.");
      setPlaying(null);
    };
  };

  const savePhysics = async () => {
    const blob = new Blob([JSON.stringify(physics, null, 2)], {
      type: "application/json",
    });
    const form = new FormData();
    form.set("kind", "physics");
    form.set(
      "file",
      new File([blob], "physics.json", { type: "application/json" }),
    );
    await upload("physics", form, "حفظ إعدادات الفيزياء");
    setPhysicsDirty(false);
  };

  const physicsNumbers = useMemo(() => {
    const rows: { path: string; key: string; value: number }[] = [];
    const walk = (obj: Record<string, unknown>, prefix = "") => {
      for (const [key, value] of Object.entries(obj)) {
        const path = prefix ? `${prefix}.${key}` : key;
        if (typeof value === "number") rows.push({ path, key, value });
        else if (value && typeof value === "object")
          walk(value as Record<string, unknown>, path);
      }
    };
    walk(physics);
    return rows;
  }, [physics]);

  const setPhysicsValue = (path: string, value: number) => {
    setPhysicsDirty(true);
    setPhysics((prev) => {
      const next = structuredClone(prev);
      const parts = path.split(".");
      let node: Record<string, unknown> = next;
      for (const part of parts.slice(0, -1))
        node = node[part] as Record<string, unknown>;
      node[parts.at(-1)!] = value;
      return next;
    });
  };

  const filterFile = (doc: ConfigFileDoc) => {
    const q = query.trim();
    if (!q) return true;
    return [doc.title, doc.path, doc.role, doc.howTo, doc.contents].some(
      (text) => text.includes(q),
    );
  };

  const voiceList = Object.entries(VOICE_CAST) as [
    CharacterAssetId,
    (typeof VOICE_CAST)[CharacterAssetId],
  ][];
  const voiceFiles = voiceIndex[voiceCharacter] ?? {};

  return (
    <div className="cf-root">
      <div className="cf-explainer">
        <p>
          كل ما يحرّك المشهد أو يصوّته في ملف مستقل. عدّل الملف، أو ارفع بديله من
          هنا — الخادم يحفظه في <code className="latin">{AUDIO_DIR}</code> ويُقرأ
          فورًا. الملفات الشفرة تحتاج{" "}
          <code className="latin">npm run build</code> بعد التعديل، أما الأصوات
          والفيزياء فلا.
        </p>
      </div>

      <div className="ms-subtabs cf-tabs">
        {(
          [
            ["files", "الفهرس"],
            ["sounds", "الأصوات"],
            ["voices", "حوار الشخصيات"],
            ["physics", "الفيزياء"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            className={tab === id ? "active" : ""}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "files" ? (
        <>
          <label className="ms-search">
            <Search size={15} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث في الملفات مثلاً: فيزياء، شخصيات، صوت…"
            />
            {query ? (
              <button onClick={() => setQuery("")} aria-label="مسح البحث">
                <X size={14} />
              </button>
            ) : null}
          </label>
          {CONFIG_FILES.filter(filterFile).map((doc) => (
            <article key={doc.id} className="cf-file">
              <button
                className="cf-file-head"
                onClick={() => setExpanded(expanded === doc.id ? null : doc.id)}
              >
                <span className="cf-file-title">
                  <strong>{doc.title}</strong>
                  <code className="latin">{doc.path}</code>
                </span>
                <span className="cf-file-meta">
                  {doc.live ? (
                    <i className="cf-live">يعمل بلا بناء</i>
                  ) : (
                    <i className="cf-live cf-static">يحتاج بناء</i>
                  )}
                  {doc.count} عنصرًا
                </span>
              </button>
              <p className="cf-file-role">{doc.role}</p>
              {expanded === doc.id ? (
                <div className="cf-file-body">
                  <div>
                    <h4>ماذا يحتوي</h4>
                    <code className="latin">{doc.contents}</code>
                  </div>
                  <div>
                    <h4>كيف تحسّنه أو تستبدله</h4>
                    <p style={{ whiteSpace: "pre-line" }}>{doc.howTo}</p>
                  </div>
                  <div>
                    <h4>احترس</h4>
                    <p>{doc.risk}</p>
                  </div>
                  {doc.codeIn.length ? (
                    <div>
                      <h4>الشكل يُرسم في</h4>
                      {doc.codeIn.map((file) => (
                        <PhysicsRow key={file} pathKey={file} />
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </article>
          ))}
        </>
      ) : null}

      {tab === "sounds" ? (
        <>
          <p className="ms-hint">
            اضغط «استمع» لتسمع الصوت الحالي (مولّد أو ملفك). «استبدل بملف» يحفظ
            المقطع في <code className="latin">{AUDIO_DIR}</code> ويسجّله في{" "}
            <code className="latin">audio-map.json</code>، ويُقرأ في العرض التالي
            مباشرة. استخدم mp3 أو ogg أو wav وحد أقصى 25 م.ب.
          </p>
          <input
            ref={soundInput}
            type="file"
            accept="audio/*"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              const key = pendingSound.current;
              if (!file || !key) return;
              const form = new FormData();
              form.set("kind", SOUNDS[key].kind === "music" ? "music" : "sfx");
              form.set("key", key);
              form.set("file", file);
              void upload("sfx", form, `استبدال «${SOUNDS[key].name}»`);
              e.target.value = "";
            }}
          />
          {(
            Object.entries(SOUNDS) as [
              SoundAssetId,
              (typeof SOUNDS)[SoundAssetId],
            ][]
          ).map(([id, sound]) => (
            <article key={id} className="cf-sound">
              <div className="cf-sound-line">
                <strong>{sound.name}</strong>
                <code className="latin">{id}</code>
                {sound.kind === "music" ? (
                  <i className="cf-chip">موسيقى</i>
                ) : null}
              </div>
              <p>{sound.use}</p>
              <div className="cf-sound-tools">
                {audioMap[id] ? (
                  <>
                    <button
                      className="ms-btn-outline"
                      onClick={() => preview(audioMap[id])}
                      disabled={playing === audioMap[id]}
                    >
                      <Volume2 size={13} />{" "}
                      {playing === audioMap[id] ? "يعمل…" : "استمع لملفك"}
                    </button>
                    <button
                      className="ms-btn-outline"
                      onClick={() => void resetSound(id)}
                    >
                      <RotateCcw size={13} /> حذف الاستبدال
                    </button>
                  </>
                ) : (
                  <span className="cf-muted">
                    مولّد داخلي · {sound.length.toFixed(2)}ث · {sound.fn}
                  </span>
                )}
                <button
                  className="ms-btn-primary"
                  onClick={() => {
                    pendingSound.current = id;
                    soundInput.current?.click();
                  }}
                >
                  <Upload size={13} /> استبدل بملف
                </button>
              </div>
            </article>
          ))}
        </>
      ) : null}

      {tab === "voices" ? (
        <>
          <p className="ms-hint">
            كل شخصية لها ست خانات حوار. ارفع لكل خانة مقطعًا بصوت الشخصية؛ يُشغَّل
            عند حدث <code className="latin">line</code> في السيناريو. الملفات
            تُحفظ في{" "}
            <code className="latin">
              public/motion/voice/&lt;اسم الشخصية&gt;/
            </code>
            . النبرة المطلوبة مكتوبة بجانب كل شخصية.
          </p>
          <div className="cf-voice-grid">
            {voiceList.map(([id, profile]) => (
              <button
                key={id}
                className={clx("cf-voice", voiceCharacter === id && "active")}
                onClick={() => setVoiceCharacter(id)}
              >
                <strong>{profile.name}</strong>
                <small>{profile.tone}</small>
                <small className="cf-muted">
                  {Object.keys(voiceIndex[id] ?? {}).length}/
                  {VOICE_SLOTS.length} مسجّل
                </small>
              </button>
            ))}
          </div>
          <input
            ref={voiceInput}
            type="file"
            accept="audio/*"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const form = new FormData();
              form.set("kind", "voice");
              form.set("character", VOICE_CAST[voiceCharacter].folder);
              form.set("slot", pendingSlot.current);
              void upload(
                "voice",
                form,
                `حوار ${VOICE_CAST[voiceCharacter].name}`,
              );
              e.target.value = "";
            }}
          />
          <article className="cf-sound">
            <div className="cf-sound-line">
              <strong>{VOICE_CAST[voiceCharacter].name}</strong>
              <code className="latin">{VOICE_CAST[voiceCharacter].folder}</code>
            </div>
            <p>
              {VOICE_CAST[voiceCharacter].tone} · لغة:{" "}
              {VOICE_CAST[voiceCharacter].language}
            </p>
            {VOICE_SLOTS.map((slot) => (
              <div key={slot.id} className="cf-voice-slot">
                <span>
                  <strong>{slot.name}</strong>
                  <small>{slot.hint}</small>
                </span>
                <span className="cf-sound-tools">
                  {voiceFiles[slot.id] ? (
                    <>
                      <button
                        className="ms-btn-outline"
                        onClick={() => preview(voiceFiles[slot.id])}
                      >
                        <Volume2 size={13} /> استمع
                      </button>
                      <button
                        className="ms-btn-outline"
                        onClick={() => void resetVoice(slot.id)}
                      >
                        <RotateCcw size={13} /> حذف
                      </button>
                    </>
                  ) : (
                    <small className="cf-muted">لا ملف</small>
                  )}
                  <button
                    className="ms-btn-primary"
                    onClick={() => {
                      pendingSlot.current = slot.id;
                      voiceInput.current?.click();
                    }}
                  >
                    <Upload size={13} /> ارفع
                  </button>
                </span>
              </div>
            ))}
          </article>
        </>
      ) : null}

      {tab === "physics" ? (
        <>
          <p className="ms-hint">
            لكل رقم شرح ومدى. تعديلك يُحفظ في{" "}
            <code className="latin">public/motion/physics.json</code> ويُطبَّق على
            العرض التالي بلا بناء. القيم الأصلية في{" "}
            <code className="latin">src/motion/config/physics.ts</code>.
          </p>
          <div className="cf-physics-actions">
            <button
              className="ms-btn-primary"
              onClick={() => void savePhysics()}
              disabled={!!busy}
            >
              <ArrowDownToLine size={14} /> {busy || "احفظ الإعدادات"}
            </button>
            <button
              className="ms-btn-outline"
              onClick={() =>
                downloadBlob(
                  new Blob([JSON.stringify(physics, null, 2)], {
                    type: "application/json",
                  }),
                  "physics.json",
                )
              }
            >
              <Download size={14} /> نزّل الملف
            </button>
            <button
              className="ms-btn-outline"
              onClick={() => physicsInput.current?.click()}
            >
              <Upload size={14} /> ارفع ملف فيزياء
            </button>
            <button
              className="ms-btn-outline"
              onClick={() => {
                setPhysics(
                  structuredClone(PHYSICS) as unknown as Record<
                    string,
                    unknown
                  >,
                );
                setPhysicsDirty(true);
              }}
            >
              <RotateCcw size={14} /> استعد الافتراضي
            </button>
          </div>
          {physicsDoc && Object.keys(physicsDoc).length ? (
            <p className="ms-hint">
              يوجد ملف مخصص على القرص ({Object.keys(physicsDoc).length} مفتاحًا).
              «احفظ» يجعل الشاشة هي المصدر.
            </p>
          ) : null}
          <input
            ref={physicsInput}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const form = new FormData();
              form.set("kind", "physics");
              form.set("file", file);
              void upload("physics", form, "رفع ملف الفيزياء");
              e.target.value = "";
            }}
          />
          <div className="cf-physics">
            {physicsNumbers.map((row) => (
              <label key={row.path} className="cf-physics-row">
                <span>
                  <code className="latin" dir="ltr">
                    {row.path}
                  </code>
                  <small>{physicsHint(row.path)}</small>
                </span>
                <input
                  type="number"
                  step="any"
                  className="latin"
                  dir="ltr"
                  value={Number(row.value.toFixed(6))}
                  onChange={(e) =>
                    setPhysicsValue(row.path, Number(e.target.value))
                  }
                />
              </label>
            ))}
          </div>
          <p className="ms-hint">
            <FileJson size={12} /> نصيحة: عند الشك احفظ نسخة قبل التعديل بالزر
            «نزّل الملف»، ثم أعد رفعها.
          </p>
        </>
      ) : null}
    </div>
  );
}

/** الشرح العربي لكل مفتاح فيزياء — يُكرر ما في physics.ts لكن هنا للمحرر. */
function physicsHint(path: string): string {
  const HINTS: Record<string, string> = {
    gravity: "جذب الشظايا والأجسام المقذوفة (م/ث²). 14.5 طبيعي، 4 قمر.",
    restitution: "ارتداد الشظية عند الأرض. 0.34 خفيف.",
    seekStep: "دقة الانتقال الزمني. 1/30 متوازن، 1/60 أدق وأبطأ.",
    maxFrameDt: "أقصى قفزة إطار. 0.05 مقاوم للتقطيع.",
    characterTurnRate: "سرعة التفات الشخصية. 8 متوازن.",
    vehicleTurnRate: "سرعة التفات الآلية.",
    blendingRate: "سرعة مزج الحركات. 13 ناعم سينمائي.",
    pelvisRestY: "ارتفاع حوض الوقوف.",
    clothWindBase: "أساس تحرك الوشاح.",
    clothWindSpeedFactor: "أثر السرعة على الوشاح.",
    clothWindMax: "سقف تحرك الوشاح.",
    hoverBob: "فقاعة تحويم الطائرة.",
    hoverFrequency: "تردد التحويم.",
    maxFlightPitch: "أقصى ميل الطائرة.",
    rotorMainRate: "دوران المروحة الرئيسية.",
    rotorTailRate: "دوران مروحة الذيل.",
    idleRumble: "اهتزاز المحرك واقفًا.",
    idleRumbleRate: "تردد الاهتزاز الواقف.",
    drivingRumble: "اهتزاز القيادة.",
    drivingRumbleRate: "تردد اهتزاز القيادة.",
    drivingPitch: "ميل الهيكل عند الطريق.",
    recoilDecay: "تلاشي ارتداد الماسورة.",
    recoilTravel: "مسافة رجوع الماسورة.",
    terrainDustCadence: "كثافة غبار الطريق.",
    terrainDustLift: "علو الغبار.",
    cameraLerp: "نعومة اتباع الكاميرا.",
    explosionShake: "اهتزاز الانفجار.",
    missileShake: "اهتزاز الصاروخ.",
    cannonShake: "اهتزاز المدفع.",
    shakeDecay: "عمر الاهتزاز.",
    orbitDragYaw: "سرعة الدوران الأفقي باللمس.",
    orbitDragPitch: "سرعة الدوران العمودي.",
    orbitMinPitch: "أدنى زاوية كاميرا حرة.",
    orbitMaxPitch: "أعلى زاوية كاميرا حرة.",
    orbitMinDistance: "أقرب مسافة كاميرا.",
    orbitMaxDistance: "أبعد مسافة كاميرا.",
    characterScale: "مقياس طول الشخصيات.",
    flyingDefaultY: "ارتفاع الطائرة الافتراضي.",
    exhaustHeight: "علو دخان العادم.",
    groundHalfSize: "نصف مساحة الأرض التي يقبلها النقر.",
    scenarioRange: "حد التحقق في السيناريو.",
    maxZoom: "حد التقريب.",
  };
  if (HINTS[path]) return HINTS[path];
  const [head] = path.split(".");
  if (head === "footstepCadence") return "إيقاع الخطوة حسب السرعة (دورة/ث).";
  if (head === "footstepMinRate") return "أدنى إيقاع خطوة لكل حالة.";
  return "معامل حركة — يظهر في المحرك بهذا المسار.";
}
