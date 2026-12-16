"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Box, Building2, Car, Check, FolderOpen, Music, Play, RotateCcw, Upload, User } from "lucide-react";
import { assetSlots, clearUserAsset, hydrateUserAssets, saveUserAsset, userAssetMeta, type AssetSlot } from "@/motion/user-assets";

const SECTION_ICON: Record<string, typeof User> = {
  "الشخصيات ثلاثية الأبعاد": User,
  الآليات: Car,
  "الأجسام والمباني": Building2,
  البيئات: Box,
  "الموسيقى والأجواء": Music,
  "المؤثرات الصوتية": Play,
};

/**
 * وضع «أرضية»: يفتح المشهد بقعة فارغة بلون واحد كي يختار المستخدم الأرضية
 * أو المدينة الحقيقية من معرض ثلاثي الأبعاد على الهاتف ويراها فورًا.
 */
function startGroundStudio() {
  const html = `<!doctype html><html dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>تركيب الأرضية</title>
<style>
  html,body{margin:0;height:100%;background:#10141a;font-family:system-ui;color:#f3e9dc;overflow:hidden}
  #host{position:fixed;inset:0}
  .bar{position:fixed;inset-inline:14px;bottom:14px;padding:12px 14px;border-radius:14px;
    background:rgba(12,15,20,.86);font-size:12.5px;line-height:1.8;backdrop-filter:blur(10px)}
  .bar b{color:#f5924d}
  .bar code{font-size:11px;color:#9fd4c8}
</style></head><body>
<div id="host"></div>
<div class="bar" id="msg"><b>الجولة الأولى:</b> اختر «أرضية» من نافذة المتصفح (الثلاث نقاط ← أرضية)
لاختيار نموذج مباني أو أرضية من ذاكرتك. يظهر هنا فورًا، ثم اضغط زر الحفظ في الجولة الثانية.</div>
<script type="module">
  import { MotionEngine } from "/assets-preview/motion-engine.js";
  const engine = new MotionEngine(document.getElementById("host"), () => {});
  engine.loadScenario({
    format: "rakan.motion", version: 4, title: "تركيب الأرضية", environment: "desert_front",
    timeOfDay: "day", weather: "clear", duration: 30,
    music: { track: "silence", volume: 0, fadeIn: 0, fadeOut: 0 },
    cast: [{ id: "zaid_1", asset: "zaid", kind: "character", x: 0, z: 2 }],
    events: [{ t: 0, type: "camera", mode: "establishing", target: "zaid_1", dur: 8 }],
  }, true);
  window.__engine = engine;

  // يُستدعى من صفحة الاختيار في المتصفح عند إرجاع الملف.
  window.handleSelectedFile = async (blob, name) => {
    const { loadModel } = await import("/assets-preview/model-loader.js");
    const url = URL.createObjectURL(blob);
    const loaded = await loadModel(url);
    URL.revokeObjectURL(url);
    if (!loaded) {
      document.getElementById("msg").innerHTML = "تعذّر فتح الملف. تأكد أنه GLB صالح.";
      return false;
    }
    engine.attachEnvironmentModel(loaded.scene, { fitGround: /ground|floor|land|terrain|أرض/i.test(name) });
    const save = confirm("يظهر النموذج الآن. أتحفظه في المشروع أيضًا؟");
    if (save) {
      const res = await fetch("/api/assets/apply?kind=models&dir=environments&name=" + encodeURIComponent(name), { method: "POST", body: blob });
      const data = await res.json().catch(() => ({}));
      document.getElementById("msg").innerHTML = data.ok
        ? "<b>حُفظ في المشروع:</b> <code>" + data.path + "</code> — أضفه إلى <code>config/environments.ts</code> أو افتحه لاحقًا."
        : "<b>لم يُحفظ في المشروع:</b> " + (data.error || "") + " — النموذج يعمل الآن في هذه الصفحة فقط.";
    }
    return true;
  };
</script></body></html>`;
  const win = window.open("", "_blank");
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}

export function AssetsPanel({ onChanged }: { onChanged?: () => void }) {
  const [ready, setReady] = useState(false);
  const [slots, setSlots] = useState<AssetSlot[]>(() => assetSlots());
  const [version, setVersion] = useState(0);
  const [section, setSection] = useState<string>("الشخصيات ثلاثية الأبعاد");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const inputs = useRef(new Map<string, HTMLInputElement>());

  useEffect(() => {
    void hydrateUserAssets().then(() => setReady(true));
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(""), 3400);
    return () => window.clearTimeout(t);
  }, [toast]);

  const sections = useMemo(() => [...new Set(slots.map((s) => s.section))], [slots]);
  const shown = useMemo(() => {
    const q = query.trim();
    void version;
    return slots.filter((s) => s.section === section && (!q || s.label.includes(q) || s.key.includes(q)));
  }, [slots, section, query, version]);

  const pick = (slot: AssetSlot) => inputs.current.get(slot.key)?.click();

  const onFile = async (slot: AssetSlot, file: File | undefined) => {
    if (!file) return;
    setBusy(slot.key);
    const ok = await saveUserAsset(slot.key, file);
    setBusy(null);
    if (!ok) {
      setToast("تعذّر حفظ الملف داخل المتصفح. جرّب متصفحًا آخر.");
      return;
    }
    setVersion((v) => v + 1);
    setToast(`«${slot.label}» ← ${file.name}`);
    onChanged?.();
  };

  const reset = async (slot: AssetSlot) => {
    await clearUserAsset(slot.key);
    setVersion((v) => v + 1);
    setToast(`رجع «${slot.label}» إلى شكله الأصلي.`);
    onChanged?.();
  };

  return (
    <div className="ms-stack">
      <div className="ms-box">
        <h3>
          <Building2 size={15} /> أرضية ثلاثية الأبعاد (مبانٍ ومدن)
        </h3>
        <p className="ms-hint">
          لتركيب مبانٍ أو أرضية حقيقية في المشهد: افتح «أرضية» ثم اختر النموذج من معرض ثلاثي الأبعاد
          (ثلاث نقاط ← أرضية). ترجع للاستوديو وتفتح المشهد فتراه في مكانه.
        </p>
        <button className="ms-btn-primary" onClick={() => {
          const ok = startGroundStudio();
          setToast(ok ? "فُتحت نسخة التركيب. اختر النموذج من قائمة المتصفح ← أرضية." : "المتصفح منع فتح نافذة جديدة — اسمح بالنوافذ ثم أعد المحاولة.");
        }}>
          <Upload size={14} /> افتح تركيب الأرضية
        </button>
      </div>

      <p className="ms-hint">
        اختر ملفًا من ذاكرة الهاتف لكل اسم. يُحفظ داخل هذا المتصفح ويعمل فورًا في كل المشاهد.
        الشخصيات والمباني بصيغة <code className="latin">.glb</code>، والأصوات <code className="latin">mp3 · wav · m4a</code>.
        أي شيء تتركه فارغًا يبقى كما هو — لا يتعطل المشهد أبدًا.
      </p>
      <p className="ms-hint">
        تريد الملف على كل أجهزتك؟ ارفعه إلى{" "}
        <a href="/library" style={{ color: "#f5924d", textDecoration: "underline" }}>
          مكتبة الأصول السحابية
        </a>{" "}
        واربطه بالفتحة نفسها.
      </p>

      <div className="ms-subtabs">
        {sections.map((name) => {
          const Icon = SECTION_ICON[name] ?? FolderOpen;
          const replaced = slots.filter((s) => s.section === name && userAssetMeta(s.key)).length;
          return (
            <button key={name} className={section === name ? "active" : ""} onClick={() => setSection(name)}>
              <Icon size={13} /> {name}
              {replaced ? <b className="asset-count">{replaced}</b> : null}
            </button>
          );
        })}
      </div>

      <label className="ms-search">
        <Upload size={15} />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ابحث بالاسم…" />
      </label>

      {!ready ? <p className="ms-hint">يُقرأ المخزون المحلي…</p> : null}

      <div className="asset-list">
        {shown.map((slot) => {
          const meta = userAssetMeta(slot.key);
          return (
            <div className="asset-row" key={slot.key}>
              <div className="asset-info">
                <strong>{slot.label}</strong>
                <small className="latin">{slot.key}</small>
                <small>
                  {meta
                    ? `${meta.name} · ${(meta.size / 1048576).toFixed(2)} م.ب`
                    : slot.fallback
                      ? `الافتراضي: ${slot.fallback}`
                      : "شكل مولَّد (بلا ملف)"}
                </small>
              </div>
              <div className="asset-actions">
                <button className="ms-btn-outline" onClick={() => pick(slot)} disabled={busy === slot.key}>
                  {busy === slot.key ? <Check size={13} /> : <Upload size={13} />} استبدل
                </button>
                {meta ? (
                  <button className="ms-icon-xs danger" onClick={() => void reset(slot)} aria-label="إعادة الافتراضي" title="إعادة الافتراضي">
                    <RotateCcw size={13} />
                  </button>
                ) : null}
              </div>
              <input
                ref={(el) => {
                  if (el) inputs.current.set(slot.key, el);
                  else inputs.current.delete(slot.key);
                }}
                type="file"
                accept={slot.accept}
                hidden
                onChange={(e) => {
                  void onFile(slot, e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>
          );
        })}
        {ready && shown.length === 0 ? <p className="ms-hint">لا اسم يطابق البحث.</p> : null}
      </div>

      {toast ? (
        <div className="ms-toast" role="status">
          <Check size={14} />
          <span>{toast}</span>
        </div>
      ) : null}
    </div>
  );
}
