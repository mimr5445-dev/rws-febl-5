"use client";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  ArrowUpRight,
  AudioLines,
  BookOpen,
  Box,
  Check,
  CheckCheck,
  ChevronLeft,
  Clapperboard,
  CloudCheck,
  Code2,
  Download,
  Folder,
  FolderOpen,
  Layers3,
  LoaderCircle,
  Pencil,
  Save,
  Smartphone,
  X,
} from "lucide-react";
import {
  INITIAL,
  VERSION,
  duration,
  locate,
  makeShot,
  shotStart,
  validateFilm,
  type Film,
  type FrameSize,
  type Shot,
  type Stage,
  type Mark,
} from "./model";
import { useTransport } from "./use-transport";
import { Monitor } from "./monitor";
import { Timeline } from "./timeline";
import { ShotPanels } from "./panels";
import {
  Dialog,
  ShotDialog,
  ExportDialog,
  ProjectsDialog,
  type SavedFilm,
} from "./dialogs";
import { Library, ScriptEditor, Director } from "./workspaces";
const NAV = [
  { id: "studio", name: "الاستوديو", Icon: Clapperboard },
  { id: "library", name: "مكتبة الأصول", Icon: Layers3 },
  { id: "script", name: "السيناريو", Icon: Code2 },
  { id: "guide", name: "دليل المخرج", Icon: BookOpen },
] as const;
type Tab = (typeof NAV)[number]["id"];
type Modal = "add" | "edit" | "export" | "projects" | "rename" | "about" | null;
const TITLES: Record<Tab, [string, string]> = {
  studio: ["استوديو الإخراج", "DIRECTOR’S WORKSPACE"],
  library: ["مكتبة الأصول", "ASSET LIBRARY"],
  script: ["محرر السيناريو", "SCENARIO EDITOR"],
  guide: ["دليل المخرج", "DIRECTOR’S HANDBOOK"],
};
const CACHE = "rakan.workspace.v2";

type Cached = { film: Film; id: number | null; synced: boolean };

// يقرأ المسودة المحفوظة على الجهاز. يُستدعى مرة واحدة عند أول عرض في المتصفح.
function readCache(): Cached | null {
  try {
    const raw = localStorage.getItem(CACHE);
    if (!raw) return null;
    const d = JSON.parse(raw),
      v = validateFilm(JSON.stringify(d.film));
    if (!v.ok) return null;
    return {
      film: {
        ...v.film,
        aspect:
          d.film.aspect ??
          (["scope", "wide", "portrait"].includes(d.size) ? d.size : "scope"),
      },
      id: Number.isInteger(d.id) ? d.id : null,
      synced: !!d.synced,
    };
  } catch {
    return null;
  }
}

// حالة نجاح الحفظ المحلي مخزن خارجي صغير، فلا تُحدَّث React state داخل التأثير.
let localSaveOk = false;
const localSaveListeners = new Set<() => void>();
function setLocalSaveOk(ok: boolean) {
  if (localSaveOk === ok) return;
  localSaveOk = ok;
  localSaveListeners.forEach((l) => l());
}
function subscribeLocalSave(listener: () => void) {
  localSaveListeners.add(listener);
  return () => {
    localSaveListeners.delete(listener);
  };
}

const subscribeNothing = () => () => {};

// المحرر يُعرض في المتصفح فقط، بعد قراءة المسودة، حتى لا يختلف الـ HTML عن الـ hydration.
export default function Workstation() {
  const mounted = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  return mounted ? <StudioEditor /> : null;
}

function StudioEditor() {
  const [cached] = useState(readCache);
  const [film, filmSet] = useState<Film>(cached?.film ?? INITIAL),
    [tab, setTab] = useState<Tab>("studio"),
    [modal, setModal] = useState<Modal>(null),
    [editIndex, editAt] = useState(0),
    [id, setId] = useState<number | null>(cached?.id ?? null),
    [name, rename] = useState(""),
    [synced, sync] = useState(cached?.synced ?? false),
    [saving, setSaving] = useState(false),
    [toast, setToast] = useState(""),
    [history, setHistory] = useState({ undo: 0, redo: 0 });
  const stored = useSyncExternalStore(
    subscribeLocalSave,
    () => localSaveOk,
    () => false,
  );
  const before = useRef<Film[]>([]),
    after = useRef<Film[]>([]),
    toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notify = useCallback((s: string) => {
    setToast(s);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3600);
  }, []);
  const p = useTransport(film, notify);
  const { shot, index, local } = locate(film, p.time);
  const total = duration(film);
  const size: FrameSize = film.aspect ?? "scope";
  const latest = useRef(film);
  useEffect(() => {
    latest.current = film;
  }, [film]);
  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(CACHE, JSON.stringify({ film, id, synced, size }));
      setLocalSaveOk(true);
    } catch {
      setLocalSaveOk(false);
    }
  }, [film, id, size, synced]);
  const commit = (next: Film, seekTo?: number) => {
    const v = validateFilm(JSON.stringify(next));
    if (!v.ok) {
      notify(v.message);
      return false;
    }
    p.pause();
    before.current = [...before.current.slice(-29), film];
    after.current = [];
    setHistory({ undo: before.current.length, redo: 0 });
    filmSet(v.film);
    sync(false);
    if (seekTo !== undefined) p.seek(Math.min(seekTo, total));
    else if (p.time > duration(next)) p.seek(duration(next));
    return true;
  };
  const select = (i: number) => {
    p.seek(shotStart(film, i));
  };
  const edit = (i: number) => {
    p.pause();
    editAt(i);
    setModal("edit");
  };
  const change = (part: Partial<Shot>) => {
    commit({
      ...film,
      shots: film.shots.map((s, i) => (i === index ? { ...s, ...part } : s)),
    });
  };
  const addNew = (s: Stage) => {
    if (film.shots.length >= 30) {
      notify("الحد الأقصى 30 لقطة للمشروع.");
      return;
    }
    const next = {
      ...film,
      shots: [...film.shots, makeShot(s, "s" + Date.now().toString(36))],
    };
    if (commit(next, total)) {
      setTab("studio");
      setModal(null);
      notify("أضيفت اللقطة إلى نهاية الفيلم.");
    }
  };
  const updateMark = (m: Mark) => {
    const marks = [
      ...shot.marks.filter((v) => Math.abs(m.t - v.t) > 0.015),
      m,
    ].sort((a, b) => a.t - b.t);
    if (marks.length > 100) {
      notify("وصلت اللقطة إلى حد 100 علامة حركة.");
      return;
    }
    change({ marks });
    notify("سُجّل موضع الشخصية في السيناريو.");
  };
  const undo = () => {
    const item = before.current.pop();
    if (item) {
      after.current.push(film);
      filmSet(item);
      setHistory({ undo: before.current.length, redo: after.current.length });
      p.seek(0);
      sync(false);
    }
  };
  const redo = () => {
    const item = after.current.pop();
    if (item) {
      before.current.push(film);
      filmSet(item);
      setHistory({ undo: before.current.length, redo: after.current.length });
      p.seek(0);
      sync(false);
    }
  };
  const open = (m: Modal) => {
    p.pause();
    setModal(m);
  };
  const close = () => setModal(null);
  const nav = (t: Tab) => {
    p.pause();
    setTab(t);
    setModal(null);
  };
  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const r = await fetch("/api/films", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, film }),
      });
      const data = await r.json();
      if (!r.ok) {
        if (r.status === 404) setId(null);
        throw Error(data.error || "تعذّر حفظ المشروع.");
      }
      setId(data.id);
      sync(latest.current === film);
      notify("تم حفظ المشروع في «مشاريعي».");
    } catch (e) {
      notify(
        e instanceof Error
          ? e.message
          : "تعذّر الاتصال. مسودتك باقية على الجهاز.",
      );
    } finally {
      setSaving(false);
    }
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        ["INPUT", "TEXTAREA", "SELECT"].includes(
          (e.target as HTMLElement)?.tagName,
        ) ||
        modal ||
        tab !== "studio"
      )
        return;
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        void save();
      } else if (
        e.code === "Space" &&
        (e.target as HTMLElement).tagName !== "BUTTON"
      ) {
        e.preventDefault();
        void p.play();
      } else if (e.key === "ArrowRight") p.seek(p.time + 1 / 24);
      else if (e.key === "ArrowLeft") p.seek(p.time - 1 / 24);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const loadFilm = (f: SavedFilm) => {
    p.seek(0);
    filmSet(f.film);
    setId(f.id);
    sync(true);
    before.current = [];
    after.current = [];
    setHistory({ undo: 0, redo: 0 });
    close();
    setTab("studio");
    notify("فُتح المشروع المحفوظ.");
  };
  const tabs = (mobile: boolean) => (
    <nav
      className={mobile ? "mobile-nav" : "ws-nav"}
      aria-label={mobile ? "التنقل على الهاتف" : "أقسام الاستوديو"}
    >
      {NAV.map(({ id: dest, name, Icon }) => (
        <button
          key={dest}
          className={tab === dest ? "active" : ""}
          aria-current={tab === dest ? "page" : undefined}
          onClick={() => nav(dest)}
        >
          <Icon size={mobile ? 19 : 16} />
          <span>{name}</span>
        </button>
      ))}
    </nav>
  );
  return (
    <main className="workstation" dir="rtl">
      <header className="ws-header">
        <div className="header-inner">
          <button
            className="ws-brand"
            aria-label="Rakan WS، الاستوديو"
            onClick={() => nav("studio")}
          >
            <span className="brand-symbol">
              <Clapperboard size={26} strokeWidth={2.4} />
            </span>
            <span className="brand-text" dir="ltr">
              <strong>
                RAKAN <b>WS</b>
              </strong>
              <small>CINEMATIC STUDIO</small>
            </span>
          </button>
          {tabs(false)}
          <div className="header-end">
            <a href="/motion" className="android-toggle">
              <span>استوديو الحركة 3D</span>
            </a>
            <button className="android-toggle" onClick={() => open("about")}>
              <Smartphone size={14} />
              <span>تطبيق الهاتف</span>
            </button>
            <button
              className="projects-toggle"
              onClick={() => open("projects")}
            >
              <FolderOpen size={16} />
              <span>مشاريعي</span>
            </button>
            <i className="header-sep" />
            <button
              className="avatar"
              title="حول مساحة العمل"
              aria-label="حول Rakan WS"
              onClick={() => open("about")}
            >
              ر
            </button>
          </div>
        </div>
      </header>
      <div className="studio-content">
        <div className="workspace-intro">
          <div className="intro-copy">
            <div className="intro-kicker">
              <i />
              <span>{TITLES[tab][1]}</span>
            </div>
            <div className="title-line">
              <h1>{TITLES[tab][0]}</h1>
              {tab === "studio" && (
                <button
                  title="جديد الإصدار 2.0"
                  aria-label="تفاصيل الإصدار 2.0"
                  className="version-tag"
                  onClick={() => open("about")}
                >
                  V3.0
                </button>
              )}
            </div>
            <div className="project-crumb">
              <Folder size={13} />
              <button title="فتح المشاريع" onClick={() => open("projects")}>
                مشاريعي
              </button>
              <ChevronLeft size={12} />
              <button
                className="rename-btn"
                title="تعديل اسم المشروع"
                onClick={() => {
                  rename(film.title);
                  open("rename");
                }}
              >
                {film.title}
                <Pencil size={10} />
              </button>
            </div>
          </div>
          <div className="intro-actions">
            <button
              className="button outline save-project"
              onClick={() => void save()}
              disabled={saving}
            >
              {saving ? (
                <LoaderCircle size={16} className="spin" />
              ) : synced ? (
                <CheckCheck size={16} />
              ) : (
                <Save size={16} />
              )}
              <span>
                {saving ? "جارٍ الحفظ" : synced ? "تم الحفظ" : "حفظ المشروع"}
              </span>
            </button>
            <button
              className="button orange export-project"
              onClick={() => open("export")}
            >
              <Download size={16} strokeWidth={2.3} />
              تصدير الفيلم
            </button>
          </div>
        </div>
        {tab === "studio" ? (
          <>
            <div className="workspace-grid">
              <Monitor
                film={film}
                transport={p}
                size={size}
                onWalk={() => {
                  const first = shot.marks[0];
                  change({
                    marks:
                      shot.marks.length > 1
                        ? shot.marks
                        : [
                            first,
                            {
                              ...first,
                              t: Math.min(shot.duration, 1.5),
                              x: Math.min(0.94, first.x + 0.42),
                            },
                          ],
                  });
                  notify("أُضيفت علامة وصول. غيّر موضعها من شاشة المعاينة.");
                }}
                onClearMarks={() => change({ marks: [shot.marks[0]] })}
                setSize={(next) => {
                  commit({ ...film, aspect: next });
                }}
                onMark={updateMark}
                notify={notify}
              />
              <ShotPanels
                film={film}
                index={index}
                onSelect={select}
                add={() => open("add")}
                edit={edit}
                change={change}
              />
            </div>
            <Timeline
              film={film}
              p={p}
              index={index}
              onSelect={select}
              onEdit={edit}
              undo={undo}
              redo={redo}
              canUndo={history.undo > 0}
              canRedo={history.redo > 0}
            />
          </>
        ) : tab === "library" ? (
          <Library
            change={(patch) => {
              change(patch);
              setTab("studio");
              notify("حُدّثت اللقطة المحددة.");
            }}
            add={addNew}
            notify={notify}
          />
        ) : tab === "script" ? (
          <ScriptEditor
            film={film}
            apply={(f) => {
              if (commit(f, 0)) {
                setTab("studio");
                notify("طُبّق السيناريو على الخط الزمني.");
              }
            }}
            notify={notify}
          />
        ) : (
          <Director notify={notify} />
        )}
        <footer className="workspace-foot">
          <div>
            <span className="ready-led" />
            المحرك جاهز<span className="foot-sep">|</span>
            <CloudCheck size={13} />
            <span>
              {synced
                ? "المشروع محفوظ"
                : stored
                  ? "المسودة محفوظة محليًا"
                  : "مساحة العمل"}
            </span>
          </div>
          <span dir="ltr">
            RAKAN ENGINE <b>2.0</b>
            <i /> <span className="footer-frames">FRAME SYSTEM</span>
            <AudioLines size={13} />
          </span>
        </footer>
      </div>
      {tabs(true)}
      {toast && (
        <div className="ws-toast" role="status">
          <Check size={15} />
          {toast}
          <button aria-label="إخفاء الإشعار" onClick={() => setToast("")}>
            <X size={13} />
          </button>
        </div>
      )}
      {(modal === "add" || modal === "edit") && (
        <ShotDialog
          key={modal + "-" + editIndex}
          film={film}
          index={editIndex}
          add={modal === "add"}
          close={close}
          apply={(s) => {
            const adding = modal === "add";
            const f = {
              ...film,
              shots: adding
                ? [...film.shots, s]
                : film.shots.map((v, i) => (i === editIndex ? s : v)),
            };
            if (commit(f, adding ? total : shotStart(f, editIndex))) {
              close();
              notify(adding ? "أضيفت اللقطة الجديدة." : "حُدّثت خصائص اللقطة.");
            }
          }}
          remove={() => {
            const f = {
              ...film,
              shots: film.shots.filter((_, i) => i !== editIndex),
            };
            if (
              commit(f, shotStart(f, Math.min(editIndex, f.shots.length - 1)))
            ) {
              close();
              notify("حُذفت اللقطة. يمكنك التراجع.");
            }
          }}
          duplicate={() => {
            const shots = [...film.shots];
            shots.splice(editIndex + 1, 0, {
              ...film.shots[editIndex],
              id: "s" + Date.now().toString(36),
              title: film.shots[editIndex].title + " — نسخة",
            });
            if (
              commit(
                { ...film, shots },
                shotStart(film, editIndex) + film.shots[editIndex].duration,
              )
            ) {
              close();
              notify("أضيفت نسخة من اللقطة.");
            }
          }}
          move={(dir) => {
            const shots = [...film.shots],
              newI = editIndex + dir;
            [shots[editIndex], shots[newI]] = [shots[newI], shots[editIndex]];
            const f = { ...film, shots };
            if (commit(f, shotStart(f, newI))) {
              close();
              notify("تغيّر ترتيب اللقطات.");
            }
          }}
        />
      )}
      {modal === "export" && (
        <ExportDialog
          film={film}
          size={size}
          shot={shot}
          local={local}
          close={close}
        />
      )}
      {modal === "projects" && (
        <ProjectsDialog
          openFilm={loadFilm}
          newFilm={() => {
            if (
              commit(
                {
                  ...INITIAL,
                  title: "مشروع جديد",
                  shots: [makeShot("dunes", "s01", "اللقطة الأولى")],
                },
                0,
              )
            ) {
              setId(null);
              close();
              setTab("studio");
              notify("فُتح مشروع جديد. يمكنك التراجع عن هذه الخطوة.");
            }
          }}
          close={close}
        />
      )}
      {modal === "rename" && (
        <Dialog title="اسم المشروع" kicker="PROJECT DETAILS" close={close}>
          <form
            className="dialog-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim() && commit({ ...film, title: name.trim() }))
                close();
            }}
          >
            <label className="field">
              عنوان الفيلم
              <input
                autoFocus
                value={name}
                onChange={(e) => rename(e.target.value)}
                maxLength={100}
                required
              />
            </label>
            <button className="button orange full-btn" type="submit">
              <Check size={15} />
              حفظ الاسم
            </button>
          </form>
        </Dialog>
      )}
      {modal === "about" && (
        <Dialog title="Rakan WS 3.0" kicker="RELEASE NOTES" close={close}>
          <p className="helper-text">
            مساحة إخراج سينمائي باللمس والسيناريو، بإصدار {VERSION}. كل لقطة
            مكوّنة من بيئة محفوظة وشخصية مستقلة وحركة كاميرا محددة زمنيًا.
          </p>
          <div className="about-feature">
            <Clapperboard />
            <div>
              <strong>مشروع واحد، لقطات متعددة</strong>
              <p>رتّب اللقطات وحرّك الشخصية واسحب الزمن لمراجعة كل إطار.</p>
            </div>
          </div>
          <div className="about-feature">
            <Download />
            <div>
              <strong>فيديو قابل للمشاركة</strong>
              <p>تصدير الصورة والصوت، أو إطار PNG أو ملف السيناريو.</p>
            </div>
          </div>
          <div className="android-release">
            <div>
              <Smartphone size={20} />
              <strong>إصدار أندرويد الأصلي</strong>
              <span className="release-id">APK</span>
            </div>
            <p>
              يعمل دون إنترنت، بمكتبات صور وصوت مضمّنة. يدعم تحرير السيناريو
              باللمس وتصدير MP4 محليًا. يتطلب Android 8 أو أحدث.
            </p>
            <a
              href="/releases/RakanWS-3.0.0-preview.apk"
              download
              className="button orange full-btn"
            >
              <Download size={16} />
              تنزيل Rakan WS 3.0 لأندرويد
            </a>
            <small>
              توقيع معاينة · خارج متجر Play ·{" "}
              <a href="/releases/RakanWS-3.0.0-preview.apk.sha256" download>
                بصمة التحقق SHA-256
              </a>
            </small>
          </div>
          <a
            href="/releases/RakanWS-2.0.0-source.zip"
            download
            className="subtle-btn docs-link"
          >
            <Code2 size={15} />
            تنزيل حزمة المطوّر وكامل ملفات المصدر
          </a>
          <a href="/studio/classic" className="button outline full-btn">
            <Box size={16} />
            المسرح ثلاثي الأبعاد · الإصدار السابق
          </a>
          <Link href="/read" className="subtle-btn docs-link">
            دستور المشروع <ArrowUpRight size={15} />
          </Link>
        </Dialog>
      )}
    </main>
  );
}
