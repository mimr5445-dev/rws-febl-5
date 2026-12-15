# هندسة الأصول الحقيقية — الجرد والمخططات والخطة

> مرجع واحد لكل ما يُرى ويُسمع في Rakan Studios.
> الحالة: **البنية جاهزة، والملفات تُضاف تدريجيًا.** لا ملف يُرسم بالكود ولا صوت يُولَّد في المسار الجديد.
> آخر تحديث: 2026-12-14 — بعد تشغيل `node scripts/build-assets.mjs`.

---

## 0) القاعدة الحاكمة

| القاعدة | التنفيذ |
|---|---|
| لا رسم برمجي في المسار الجديد | الشخصية/المبنى/الجسم/الآلية تُحمَّل من GLB. الرسم القديم يبقى مؤقتًا كبديل موثَّق حتى تُضاف الملفات (المرحلة 8 مؤجلة بقرار صريح). |
| لا صوت مولَّد | كل صوت `wav/mp3/ogg`. المولَّد الحالي يبقى للخطوات والطلقات حتى تُسجَّل ملفاتها. |
| معرّف واحد ثابت | `snake_case` إنجليزي + `name_ar` عربي. لا يُعاد تسمية معرّف منشور أبدًا. |
| مصدر واحد للمسارات | `public/assets/manifest.json`. الكود لا يعرف مسارًا خارجه. |
| ملف ناقص = رسالة واضحة | «أصل مفقود: \`char_rashid_model\`» في تبويب الأصول، بلا بديل صامت في المسار الجديد. |

---

## 1) الجرد الكامل (قبل وبعد)

### 1.1 الشخصيات — 29 معرّفًا، ملف واحد حقيقي + الملف المرفق

| المجموعة | العدد | لها ملف GLB |
|---|---|---|
| military | 7 | `rashid` |
| civil | 7 | — |
| pro | 6 | — |
| history | 5 | — |
| epic | 4 | — |
| **مستوردة** | 1 (`prisma_human`) | **نعم** — `New Project.gltf` (هيكل 31 عظمة، حركة واحدة 19.87ث) |
| **المجموع** | **29** | **2** |

- المعرّفات المنشورة لا تتغيّر: `rashid, fares, tariq, sniper, medic, pilot, general, dania, salim, yusuf, umm_khaled, merchant, farmer, worker, layla, zaid, doctor, teacher, businessman, cameraman, sultan, knight, scholar, sage, caravan, guardian, shadow, robot`.
- الجديد `prisma_human` إضافة لا تُغيّر قديمًا. تُستبدل ملفاته من تبويب الأصول.
- 27 شخصية ما زالت مرسومة برمجيًا (`humanoid.ts` + `humanoid-extra.ts`): هذا الدين التقني المتبقي.

### 1.2 الحركات — 32 معرّفًا، 0 ملفات مستقلة

| التصنيف | العدد | التنفيذ الحالي |
|---|---|---|
| move | 10 | `evaluateTargetPose` + `extraClipPose` |
| combat | 7 | `evaluateTargetPose` |
| express | 9 | `extraClipPose` |
| life | 6 | `extraClipPose` |

- المعرّفات: `idle, walk, run, sneak, crawl, jump, dodge, crouch, look_around, aim, fire, punch, kick, throw, hit, fall, point, talk, wave, salute, celebrate, clap, bow, shout, laugh, cry, think, sit, kneel, pray, handshake, phone`.
- أسماء المقاطع المتوقعة في أي ملف GLB موجودة في `src/motion/config/model-clips.ts` (32 مدخلًا، كلها مغطاة — يفحصها `check-assets-config.mjs`).

### 1.3 الأماكن (البيئات) — 12، لا ملف لأي منها

| المعرّف | الاسم | وقت/طقس | داخلي |
|---|---|---|---|
| `aleppo_street` | حارة الباب القديمة | sunset/clear | ✗ |
| `desert_front` | الجبهة الصحراوية | sunset/clear | ✗ |
| `city_plaza` | ساحة المدينة | night/rain | ✗ |
| `harbor_docks` | ميناء الحاويات | night/fog | ✗ |
| `studio_stage` | استوديو التصوير | night/clear | ✓ |
| `war_map` | خريطة العمليات | night/clear | ✓ |
| `mountain_pass` | الممر الجبلي | day/snow | ✗ |
| `green_village` | القرية الخضراء | dawn/clear | ✗ |
| `palace_hall` | قاعة العرش | night/clear | ✓ |
| `airbase` | القاعدة الجوية | day/clear | ✗ |
| `forest_dawn` | الغابة | dawn/fog | ✗ |
| `tech_lab` | المختبر التقني | night/clear | ✓ |

ما يُبنى اليوم بالكود: سماء، ضباب، إضاءة، جزيئات طقس، أرضية، ومبانٍ (`BUILD` في `environments.ts`).
المطلوب: `ground.glb` + `buildings/*.glb` + `sky.json` + `place.json` لكل مكان.

### 1.4 الأجسام والآليات والمؤثرات

| النوع | العدد | ملفات | ملاحظة |
|---|---|---|---|
| أجسام | 14 | 0 | `glass_wall, fuel_barrel, wooden_crate, sandbags, barrier, street_lamp, palm_tree, tent, campfire, flag, podium, screen, market_stall, watchtower` |
| آليات | 12 | 0 | `tank, apc, launcher, artillery, helicopter, fighter_jet, drone, jeep, truck, ambulance, sedan, motorcycle` — أسماء العقد المطلوبة: `turretNode`, `barrelNode`, `spinningNodes`, `Muzzle` |
| مؤثرات | 7 | 0 | `explosion, glass_shatter, crate_smash, smoke_screen, fire, flare, sparks` |

### 1.5 الصوت — 14 مسارًا + 12 فتحة مؤثرات، 10 ملفات حقيقية فقط

| المجموعة | العدد | ملفات |
|---|---|---|
| موسيقى | 9 | 6 مؤقتة (ملفات `public/sound` القديمة) |
| أجواء | 4 | 4 مؤقتة |
| silence | 1 | لا ملف (منطقي) |
| مؤثرات (slots) | 12 | 0 — كلها مولَّدة |
| أصوات شخصيات | 29 | 0 — لا دعم حاليًا (أُضيف حدث `voice`) |

الملفات الحقيقية المتاحة الآن: `wind, rain, crowd, night, drums, score` (6 ملفات، 12 ثانية لكل منها)، وقد نُسخت إلى `public/assets/audio/` بأسماء معرّفات صريحة.

### 1.6 الكاميرات والإضاءة

| البند | العدد | الحالة |
|---|---|---|
| أوضاع كاميرا | 22 | مولَّدة في `updateCamera` (fov 46، smoothstep) — صُدِّر كل وضع إلى `cameras/<mode>.json` |
| أضواء | 4 في المشهد | key/rim/fill + hemi — صُدِّرت 5 مجموعات (dawn/day/sunset/night/indoor) في `lights/*.json` |
| مسارات كاميرا حقيقية | 0 | حدث `camera_cut` جديد يقبل `cam_<mode>`، والوضع القديم يبقى متوافقًا |

### 1.7 المشاهد والسيناريوهات

| البند | العدد | المصدر |
|---|---|---|
| مشاهد جاهزة | 12 | `STUDIO_PRESETS` (4 من `schema.ts` + 8 من `presets.ts`) |
| مشهد أصول حقيقية | 1 | `scene_real_assets` — راشد + الإنسان المستورد في استوديو التصوير |
| سيناريوهات | 7 | واحد لكل استوديو (`battle, action, story, strategy, explainer, history, free`) |
| مستخدمون محفوظون | — | `motion_projects.scenario` بنص `rakan.motion` v4 (يبقى كما هو) |

---

## 2) شجرة المجلدات النهائية

```
public/assets/
├── manifest.json                     ← الفهرس الوحيد: id → path/type/bytes/sha256/status
├── README.md                         ← تعليمات لصاحب المشروع (لا تُستبدل)
├── characters/
│   └── <library_id>/
│       ├── character.json            ← بطاقة الشخصية (اسم، دور، طول، صوت، خريطة حركات)
│       ├── model.glb | model.gltf    ← الملف الحقيقي
│       └── voices/*.ogg              ← حوار مسجّل (اختياري)
├── animations/
│   ├── animations.json               ← فهرس الحركات الـ32
│   └── <anim>.glb                    ← حركة مستقلة (اختياري)
├── environments/
│   └── <env_id>/
│       ├── place.json                ← هوية المكان: وقت، طقس، إضاءة، موسيقى، أجواء
│       ├── sky.json                  ← تدرّج السماء والضباب والتعريض
│       ├── ground.glb                ← الأرضية
│       ├── buildings/*.glb
│       └── props/*.glb
├── props/<id>.glb
├── vehicles/<id>.glb
├── cameras/<mode>.json               ← 22 لقطة
├── lights/<time>.json                ← 5 مجموعات إضاءة
├── scenes/<id>.json                  ← 13 مشهدًا
├── scenarios/<studio>.json           ← 7 سيناريوهات
├── audio/
│   ├── audio.json                    ← فهرس الصوت الكامل
│   ├── music/<track>.mp3
│   ├── ambience/<place>.ogg
│   ├── sfx/<slot>.wav
│   └── voice/<character>/<line>.ogg
└── vfx/<effect>.json                 ← بطاقة المؤثر (الشكل والسلوك في الكود)
```

المولّد: `node scripts/build-assets.mjs` (يقرأ `src/motion/config/*.ts` و`presets.ts` — لا نسخ يدوي).
الناتج الحالي: **268 أصلًا: 114 جاهز، 154 ناقص** (الناقص ملفات ثلاثية الأبعاد ومؤثرات وأصوات حوار).

---

## 3) المخططات الخمسة مع أمثلة

كل الملفات JSON خالصة، تُفحص بـ`src/motion/assets/validate.ts` قبل الاستخدام، ورسائل الخطأ عربية تذكر الملف والحقل.
قاعدة عامة: `format` + `version` إلزاميان، وكل معرّف داخل الملف يجب أن يوجد في الفهرس.

### 3.1 `manifest.json` — الفهرس

```jsonc
{
  "format": "rakan.assets",
  "version": 1,
  "generated": "2026-12-14T08:40:00.000Z",
  "assets": [
    {
      "id": "char_rashid_model",
      "type": "character",              // character | character_doc | animation | animation_index | environment | building | place | sky | prop | vehicle | music | sfx | voice | ambience | audio_index | camera | lights | scene | scenario | vfx | texture
      "path": "characters/rashid/model.glb",
      "bytes": 812344,
      "sha256": "…",
      "name_ar": "راشد",
      "status": "ready",                // ready | missing
      "meta": { "library_id": "rashid", "kind": "model" }
    }
  ]
}
```

- المسار **نسبي** إلى `public/assets/`، ولا يبدأ بـ`/` ولا يحتوي `..`.
- `status: "missing"` = البطاقة موجودة والملف لم يُضف. الواجهة تعرضه في قائمة النقص.
- عند إضافة ملف: أعد التوليد ليُحدَّث `bytes` و`sha256` والحالة. `check-assets-config.mjs` يفشل إن اختلف الحجم أو بقي ملف غير مذكور.

### 3.2 `character.json` (+ `animations.json`)

```jsonc
{
  "format": "rakan.character",
  "version": 1,
  "id": "char_rashid",
  "library_id": "rashid",               // لا يتغيّر أبدًا: المشاريع المحفوظة تعتمد عليه
  "name_ar": "راشد",
  "name_en": "RASHID",
  "role": "قائد ميداني",
  "group": "military",
  "height": 1.82,                       // بالمتر — يضبط حجم الملف تلقائيًا
  "model": "char_rashid_model",         // معرّف في manifest أو null
  "voice": "voice_rashid",              // معرّف صوت أو null
  "animations": { "idle": "Idle", "walk": "Walk", "aim": "Aim" },  // فعل → اسم مقطع داخل GLB
  "tags": ["military", "قائد ميداني"]
}
```

```jsonc
{
  "format": "rakan.animations",
  "version": 1,
  "skeleton": "Humanoid (Hips/Spine/Head/Arms/Legs) — Mixamo-compatible",
  "clips": [
    { "id": "anim_idle", "clip": "Idle", "name_ar": "وقوف حيّ", "category": "move",
      "duration": 2, "loop": true, "file": null, "aliases": ["idle", "Armature|Idle", "mixamo.com"] }
  ]
}
```

### 3.3 `place.json` + `sky.json` — المكان والسماء

```jsonc
{
  "format": "rakan.place",
  "version": 1,
  "id": "env_desert_front",
  "asset_id": "env_desert_front",
  "name_ar": "الجبهة الصحراوية",
  "name_en": "DESERT FRONT",
  "mood": "مواجهة مفتوحة على مد النظر",
  "desc": "كثبان…",
  "indoor": false,
  "time_of_day": "sunset",              // dawn | day | sunset | night
  "weather": "clear",                   // clear | rain | dust | snow | fog
  "swatch": ["#c8a06a", "#4a3426"],
  "lights": "rig_sunset",               // معرّف مجموعة إضاءة
  "ground": "env_desert_front_ground",  // معرّف GLB أو null
  "buildings": [],
  "props": ["prop_fuel_barrel"],
  "ambience": "ambience_wind"           // معرّف صوت أو null
}
```

```jsonc
{
  "format": "rakan.sky",
  "version": 1,
  "id": "env_desert_front_sky",
  "place": "desert_front",
  "gradient": ["#1b2336", "#6a3a26", "#dc8a45"],
  "fog_color": "#4a3426",
  "fog_density": { "clear": 0.011, "rain": 0.018, "dust": 0.032, "snow": 0.021, "fog": 0.046 },
  "exposure": 1
}
```

### 3.4 `cameras/<mode>.json` + `lights/<time>.json`

```jsonc
{
  "format": "rakan.camera",
  "version": 1,
  "id": "cam_establishing",
  "mode": "establishing",
  "name_ar": "لقطة تأسيسية",
  "description": "…",
  "duration": 3.5,
  "loop": false,
  "space": "actor",                     // actor | world
  "anchor": "target_position",          // target_position | actor_forward | pair_toward
  "keys": [
    { "t": 0,   "position": { "x": -5.5, "y": 4.5, "z": 13.5 }, "target": { "x": 0, "y": 0, "z": 0 }, "fov": 46, "ease": "smooth" },
    { "t": 1,   "position": { "x": 2.8,  "y": 2.3, "z": 9.2  }, "target": { "x": 0, "y": 0, "z": 0 }, "fov": 46, "ease": "smooth" }
  ],
  "handheld": false,
  "roll": 0
}
```

```jsonc
{
  "format": "rakan.lights",
  "version": 1,
  "id": "rig_sunset",
  "name_ar": "إضاءة الغروب",
  "time_of_day": "sunset",              // dawn | day | sunset | night | indoor
  "weather_dim": { "clear": 1, "rain": 0.7, "dust": 0.78, "snow": 0.88, "fog": 0.62 },
  "lights": [
    { "type": "directional", "color": "#ffc88a", "intensity": 2.1, "position": [10, 7, 8], "target": [0, 0, 0], "cast_shadow": true },
    { "type": "hemisphere", "color": "#8b86a4", "ground_color": "#2a1f16", "intensity": 0.85 }
  ]
}
```

### 3.5 `scenes/<id>.json` + `scenarios/<studio>.json`

```jsonc
{
  "format": "rakan.scene",
  "version": 1,
  "id": "scene_harbor_chase",
  "name_ar": "مطاردة الميناء",
  "studio": "action",                   // battle | action | story | strategy | explainer | history | free
  "blurb": "مطاردة ليلية بين الحاويات…",
  "environment": "harbor_docks",
  "lights": "rig_night",
  "camera": "cam_establishing",
  "time_of_day": "night",
  "weather": "fog",
  "duration": 18,
  "music": { "track": "heartbeat", "volume": 0.5, "fade_in": 1.2, "fade_out": 1.8 },
  "actors": [
    { "id": "shadow_1", "asset": "char_shadow", "kind": "character", "label": "الظل",
      "start_position": { "x": -8, "y": 0, "z": 2 }, "start_facing": 90,
      "initial_animation": "anim_idle", "emotion": "focused" }
  ],
  "timeline": [
    { "t": 0,    "type": "camera_cut", "shot": "cam_establishing", "target": "shadow_1", "dur": 3.2 },
    { "t": 3.4,  "type": "move", "actor": "shadow_1", "to": { "x": 4, "z": -3 }, "speed": "run", "dur": 2.4 },
    { "t": 6,    "type": "animation", "actor": "shadow_1", "animation": "aim", "dur": 1.2 },
    { "t": 7.2,  "type": "fire", "actor": "shadow_1", "weapon": "rifle", "target": { "x": 6, "z": -4 }, "dur": 1 },
    { "t": 8.4,  "type": "sound", "sound": "explosion", "volume": 0.9 },
    { "t": 9,    "type": "voice", "actor": "shadow_1", "voice": "voice_shadow", "volume": 1 },
    { "t": 10,   "type": "caption", "text": "لا أحد يخرج من هنا", "dur": 2.5 }
  ]
}
```

```jsonc
{
  "format": "rakan.scenario",
  "version": 1,
  "id": "scenario_action",
  "name_ar": "استوديو الأكشن",
  "studio": "action",
  "stages": [
    { "id": "stage_harbor_chase", "name_ar": "مطاردة الميناء", "scene": "scene_harbor_chase",
      "duration": 18, "transition_in": { "type": "cut", "duration": 0 }, "transition_out": { "type": "fade", "duration": 0.6 } }
  ]
}
```

أنواع أحداث المشهد المدعومة: `animation, move, vehicle_move, fire, camera_cut, sound, voice, music, vfx, caption`.
كل حدث يُفحص مقابل مدة المشهد، وكل معرّف مقابل المكتبة. أي معرّف مجهول = خطأ صريح لا حدث صامت.

### 3.6 `audio/audio.json`

```jsonc
{
  "format": "rakan.audio",
  "version": 1,
  "master": 0.85,
  "music":    [{ "id": "music_epic_tension", "name_ar": "توتر ملحمي", "path": "audio/music/epic_tension.wav", "volume": 0.5, "loop": true, "duration": 12, "status": "ready" }],
  "sfx":      [{ "id": "sfx_explosion", "name_ar": "انفجار", "path": "audio/sfx/explosion.wav", "volume": 0.8, "loop": false, "duration": 1, "status": "missing" }],
  "ambience": [{ "id": "ambience_wind", "name_ar": "ريح الصحراء", "path": "audio/ambience/wind.wav", "volume": 0.35, "loop": true, "duration": 12, "status": "ready" }],
  "voice":    [{ "id": "voice_rashid", "name_ar": "صوت راشد", "path": "audio/voice/rashid/greeting.ogg", "volume": 1, "loop": false, "duration": null, "role": "voice", "character": "char_rashid", "status": "missing" }]
}
```

---

## 4) قائمة المخاطر وما يمنع كلًّا منها

| # | الخطر | الأثر | المنع المطبَّق / المطلوب |
|---|---|---|---|
| 1 | تغيير معرّف منشور | مشاريع محفوظة لا تُفتح | قاعدة «أضف ولا تُعِد التسمية»، وكل الجداول الجديدة تشير إلى المعرّف القديم عبر `library_id` |
| 2 | رفض الإصدار الصارم في `schema.ts` | أي تغيير في الصيغة يرفض كل الصفوف | لم تُغيَّر صيغة المحرّك (`rakan.motion` v4). الجديد ملفات منفصلة تُحوَّل عند الفتح |
| 3 | فقدان الحقول الصامت في `validateMotionScenario` | حقل جديد يُحذف عند الحفظ | لا نضيف حقولًا إلى `rakan.motion`؛ `scene.json` هو مكان الجديد. الحفظ القديم كما هو |
| 4 | سباق تحميل الفهرس | أول مشهد يفتح قبل `manifest.json` | المحرّك يحمّل الفهرس فور إنشائه، وكل مسار موديل/صوت ينتظر `assets.resolveUrl` قبل الاستسلام |
| 5 | أصول مكرّرة بمسار واحد | فهرس متناقض | المولّد يرفض تكرار المعرّف أو المسار، والفحص يفشل عند اختلاف الحجم |
| 6 | ملفات مصدَّرة بأضوء/كاميرا مضمّنة | إضاءة المشهد تتغيّر فجأة | `cloneModel` يزيل كل `Light`/`Camera` مضمّن عند التحميل |
| 7 | موديل بمقاس مختلف | شخصية عملاقة أو قزمة | `measure` + `height` في `character.json` + `centerXZ` للملفات المصدَّرة بإزاحة |
| 8 | ضغط المدة في الواجهة (5..180) مقابل الفحص (2..180) | مشهد قصير يفقد أحداثه | مذكور للإصلاح في المرحلة التالية (توحيد الحدود في ثابت واحد) |
| 9 | حدود حجم الطلب (350 ك.ب) | مشروع كبير يُرفض | لا تتغيّر بنية الحفظ؛ أطول مشهد حاليًا ~9 ك.ب |
| 10 | أندرويد لا يعرف الأصول الجديدة | تطبيق اللوحات يعمل بصيغة `rakan.film` فقط | لا تغيير في `android/`؛ الاستوديوهات تعمل من المتصفح |
| 11 | ملفات قديمة في `public/sound` تُنسخ كلها | تكرار 3 م.ب | نُسخت 10 ملفات فقط، والباقي يبقى لاستوديو اللوحات |
| 12 | نسيان إعادة التوليد بعد إضافة ملف | الأصل موجود ولا يُرى | `check-assets-config.mjs` يفشل ويذكر الأمر المطلوب |
| 13 | دعم المتصفح لصيغ الصوت | ogg لا يعمل على iOS | `audio.json` يقبل mp3/wav؛ المولّد يكتب الامتداد المتوقع، والاستبدال من تبويب الأصول يتحقق من النوع |
| 14 | ملف تالف | شاشة سوداء | التحميل داخل `try/catch`، وفشل الموديل يعيد الجسم المولَّد (مؤقتًا) ويُسجَّل الخطأ |
| 15 | لا اختبار متصفح في هذه البيئة | لا دليل بصري | مذكور صراحة في التقرير؛ يُشغَّل `studios-smoke.cjs` على جهاز فيه Chromium |

---

## 5) خطة الاختبار لكل مرحلة

| المرحلة | ما يُختبر | الأمر/الأداة | معيار النجاح |
|---|---|---|---|
| 0 — الأساس | الأنواع والمخططات | `node node_modules/typescript/bin/tsc --noEmit` | 0 خطأ |
| 1 — الفهرس | توليد + تطابق الأحجام | `node scripts/build-assets.mjs && node scripts/check-assets-config.mjs` | PASS، وكل صف `ready` له ملف بحجمه |
| 1ب — المخططات | كل ملف بيانات + تحويل المشاهد | `node scripts/validate-assets.mjs` | 102 ملفًا صالحًا، و13 مشهدًا يقبلها `validateMotionScenario` |
| 2 — الشخصيات | تحميل GLB حقيقي + حركة | `/motion` ← مشهد «الأصول الحقيقية» ← راشد والإنسان المستورد | الملف يظهر ويُحرَّك، بلا جسم مولَّد فوقه |
| 3 — الأماكن | `place.json` و`sky.json` | تبديل البيئة داخل الاستوديو | الوقت والطقس والإضاءة تتبع الملف، والنقص يعطي رسالة |
| 4 — الصوت | تشغيل ملف حقيقي | زر صوت في تبويب الأصول + حدث `sound` في السيناريو | يُسمع الملف نفسه؛ الناقص لا يُشغّل صوتًا مولَّدًا في المسار الجديد |
| 5 — الكاميرا | لقطات JSON | حدث `camera_cut` → `cam_close_up` | الانتقال يطابق المفاتيح، والمدة تُحترم |
| 6 — الإضاءة | `lights/<time>.json` | مشهد ليلي وآخر نهاري | الفروق ظاهرة، والطقس يخفّض الشدة |
| 7 — المشاهد | 13 مشهدًا + 7 سيناريوهات | `node scripts/studios-smoke.cjs` | كل مشهد يبني بيئته ويشغّل أحداثه بلا خطأ تشغيل |
| 8 — إزالة البديل | لا رسم/توليد عند غياب الملف | فحص بصري + سجل الأخطاء | رسالة «أصل مفقود» فقط — **مؤجلة حتى تكتمل الملفات** |
| التوافق | مشروع محفوظ قديم | فتح مشروع من قاعدة البيانات + لصق `rakan.motion` v4 | يُفتح كما كان، والملف غير الصالح يعطي رسالة عربية |
| البناء | الحزمة الكاملة | `npm run build` | نجاح |

---

## 6) الحالة الحقيقية الآن (بلا تجميل)

**يعمل:**
- `manifest.json` مولَّد بـ268 صفًا (114 جاهز) وفحص آلي يمنع الانحراف.
- تحميل الشخصيات/الآليات/الأجسام/الأرضيات من الفهرس قبل المسار القديم.
- إزالة الأضواء والكاميرات المضمّنة من أي GLB.
- مخططات + مدقّقات لكل ملفات الأصول، ومحوّل `scene.json` → `rakan.motion` v4.
- حدثان جديدان في المحرّك: `voice` (صوت شخصية من ملف) و`sound` (مؤثر بالاسم).
- الشخصية المرفقة دخلت المكتبة كـ`prisma_human` مع ملفها.

**لم يكتمل:**
- 154 أصلًا ناقصًا: 27 موديل شخصية، 32 حركة، 12 أرضية، 14 جسمًا، 12 آلية، 9 موسيقى، 12 مؤثرًا، 29 صوت شخصية.
- المشاهد في الاستوديو ما زالت تُبنى من `presets.ts` في الذاكرة؛ ملفات `scenes/*.json` جاهزة ومفحوصة لكن لم تُوصَّل بعد بصفحات الاستوديو (الخطوة التالية بعد موافقتك).
- البديل المولَّد للجسم والصوت ما زال قائمًا (المرحلة 8 مؤجلة بقرار).
- اختبار المتصفح لم يُشغَّل هنا لعدم توفر Chromium.
