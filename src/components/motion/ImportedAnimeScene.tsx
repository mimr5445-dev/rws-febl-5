"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Camera, Pause, Play, RotateCcw, Sparkles } from "lucide-react";

export function ImportedAnimeScene() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [clipName, setClipName] = useState("جارٍ تحميل الحركة");
  const [error, setError] = useState("");
  const playingRef = useRef(playing);
  const resetRef = useRef<(() => void) | null>(null);
  useEffect(() => { playingRef.current = playing; }, [playing]);

  useEffect(() => {
    const host = mountRef.current;
    if (!host) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#090a18");
    scene.fog = new THREE.FogExp2("#101229", 0.038);
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 1000);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    host.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xb8caff, 0x191226, 2.2));
    const key = new THREE.DirectionalLight(0xffd5ae, 3.2); key.position.set(4, 8, 5); scene.add(key);
    const rim = new THREE.PointLight(0x7468ff, 90, 35); rim.position.set(-5, 3, -3); scene.add(rim);
    const fill = new THREE.PointLight(0x37d7e8, 35, 25); fill.position.set(4, 1, 4); scene.add(fill);

    const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 96), new THREE.MeshStandardMaterial({ color: 0x101326, roughness: .72, metalness: .18 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -0.025; scene.add(floor);
    const grid = new THREE.GridHelper(60, 60, 0x514b9a, 0x252947); grid.position.y = 0; (grid.material as THREE.Material).transparent = true; (grid.material as THREE.Material).opacity = .32; scene.add(grid);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(3.4, .025, 8, 128), new THREE.MeshBasicMaterial({ color: 0x8e7cff, transparent: true, opacity: .55 }));
    halo.rotation.x = Math.PI / 2; halo.position.y = .02; halo.scale.set(1, .56, 1); scene.add(halo);

    const starsGeo = new THREE.BufferGeometry(); const stars = new Float32Array(420 * 3);
    for (let i = 0; i < 420; i++) { stars[i*3] = (Math.random()-.5)*50; stars[i*3+1] = Math.random()*18; stars[i*3+2] = -Math.random()*34-4; }
    starsGeo.setAttribute("position", new THREE.BufferAttribute(stars, 3));
    const starField = new THREE.Points(starsGeo, new THREE.PointsMaterial({ color: 0xb6c7ff, size: .055, transparent: true, opacity: .75 })); scene.add(starField);

    const clock = new THREE.Clock(); let mixer: THREE.AnimationMixer | null = null; let model: THREE.Group | null = null; let action: THREE.AnimationAction | null = null;
    let yaw = 0; let dragging = false; let lastX = 0; let frame = 0;
    let target = new THREE.Vector3(0, 1, 0); let baseRadius = 5.5;
    resetRef.current = () => { yaw = 0; if (action) { action.reset(); action.play(); } };
    new GLTFLoader().load("/models/new-project.gltf", (gltf) => {
      model = gltf.scene;
      model.traverse((obj) => { if (obj instanceof THREE.Mesh) { obj.castShadow = true; obj.receiveShadow = true; if (obj.material instanceof THREE.MeshStandardMaterial) { obj.material.roughness = Math.min(obj.material.roughness, .72); } } });
      const bounds = new THREE.Box3().setFromObject(model); const size = bounds.getSize(new THREE.Vector3()); const center = bounds.getCenter(new THREE.Vector3());
      model.position.sub(center); model.position.y += size.y / 2;
      const maxDim = Math.max(size.x, size.y, size.z, 1); const scale = 3.2 / maxDim; model.scale.setScalar(scale);
      target.set(0, 1.55, 0); baseRadius = 5.6;
      scene.add(model);
      if (gltf.animations.length) { mixer = new THREE.AnimationMixer(model); action = mixer.clipAction(gltf.animations[0]); action.play(); setClipName(gltf.animations[0].name || "الحركة الأصلية"); }
      else setClipName("لا توجد حركة مضمّنة");
      setLoaded(true);
    }, undefined, () => setError("تعذّر تحميل النموذج. تحقق من ملف glTF."));

    const resize = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w/h; camera.updateProjectionMatrix(); };
    const observer = new ResizeObserver(resize); observer.observe(host); resize();
    const down = (e: PointerEvent) => { dragging = true; lastX = e.clientX; host.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => { if (dragging) { yaw += (e.clientX-lastX)*.006; lastX=e.clientX; } };
    const up = () => { dragging = false; };
    host.addEventListener("pointerdown", down); host.addEventListener("pointermove", move); host.addEventListener("pointerup", up); host.addEventListener("pointercancel", up);
    const animate = () => { frame = requestAnimationFrame(animate); const dt = Math.min(clock.getDelta(), .05); if (mixer && playingRef.current) mixer.update(dt); halo.rotation.z += dt*.18; starField.rotation.y += dt*.004; const t = clock.elapsedTime; const radius = baseRadius + Math.sin(t*.22)*.28; camera.position.set(Math.sin(yaw)*radius + Math.sin(t*.18)*.16, 2.45 + Math.sin(t*.32)*.15, Math.cos(yaw)*radius); camera.lookAt(target); renderer.render(scene, camera); };
    animate();
    return () => { cancelAnimationFrame(frame); observer.disconnect(); host.removeEventListener("pointerdown",down); host.removeEventListener("pointermove",move); host.removeEventListener("pointerup",up); host.removeEventListener("pointercancel",up); renderer.dispose(); renderer.domElement.remove(); scene.traverse(o => { if (o instanceof THREE.Mesh || o instanceof THREE.Points) { o.geometry.dispose(); const mats = Array.isArray(o.material) ? o.material : [o.material]; mats.forEach(m => m.dispose()); } }); };
  }, []);

  return <main className="anime-page" dir="rtl">
    <header className="anime-top"><a href="/motion" className="anime-back">← الاستوديو</a><div><span className="anime-eyebrow"><Sparkles size={14}/> استيراد ثلاثي الأبعاد · مشهد سينمائي</span><h1>حكاية <em>تبدأ بالحركة</em></h1><p>تم تحميل ملفك الأصلي مع الحركة المضمّنة — اسحب داخل المشهد لتدوير الكاميرا.</p></div><span className={`anime-status ${loaded ? "ready" : ""}`}><i/>{loaded ? "جاهز للعرض" : "يُحمّل النموذج"}</span></header>
    <section className="anime-stage"><div className="anime-canvas" ref={mountRef}/><div className="anime-vignette"/><div className="anime-caption"><small>المشهد 01 · افتتاحية</small><strong>حين يستيقظ العالم</strong><span>{clipName}</span></div><div className="anime-controls"><button onClick={() => setPlaying(v=>!v)} aria-label={playing ? "إيقاف مؤقت" : "تشغيل"}>{playing ? <Pause size={17}/> : <Play size={17}/>}</button><button onClick={() => resetRef.current?.()} aria-label="إعادة الحركة"><RotateCcw size={17}/></button><span><Camera size={15}/> كاميرا سينمائية متحركة</span></div>{!loaded&&!error&&<div className="anime-loading"><i className="anime-spinner"/> جارٍ تجهيز الشخصية والعالم</div>}{error&&<div className="anime-error">{error}</div>}</section>
    <section className="anime-info"><article><span>01 / النموذج</span><b>New Project.gltf</b><p>ملف glTF · 1.8 MB · هيكل عظمي متحرك</p></article><article><span>02 / الحركة</span><b>{clipName}</b><p>قنوات الحركة الأصلية محفوظة وتعمل عبر Three.js AnimationMixer.</p></article><article><span>03 / الإخراج</span><b>مشهد حي تفاعلي</b><p>إضاءة محيطية، أجواء ليلية، خلفية نجوم وكاميرا قابلة للدوران.</p></article></section>
  </main>;
}
