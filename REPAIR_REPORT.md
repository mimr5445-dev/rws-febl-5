# تقرير الإصلاح: أخطاء ESLint ومشكلة البناء

## ملخص النتائج

| الفحص | قبل الإصلاح | بعد الإصلاح |
| --- | --- | --- |
| `npm run typecheck` | يمر | يمر |
| `npm run lint` | 24 خطأ، 10 تحذيرات | **0 خطأ**، 10 تحذيرات |
| `npm run build` | يفشل بدون `DATABASE_URL` | **ينجح** |

ملاحظة: عدد الأخطاء الفعلي في هذا المستودع هو 24 وليس 201. الأسطر المذكورة في المهمة (`workstation.tsx` 98 و120 و450 و451 و685) مطابقة للكود، لذلك الفحص على النسخة نفسها.

## الأخطاء التي عُثر عليها وأسبابها وإصلاحاتها

### 1. `src/studio/workstation.tsx` (6 أخطاء)
- **السطر 98 و120 (`react-hooks/set-state-in-effect`)**: كان تأثير التحميل يقرأ المسودة من `localStorage` ثم يستدعي `setState` داخل التأثير، وتأثير الحفظ يستدعي `setStored` داخله.
  - *السبب الجذري*: حالة مشتقة من مخزن خارجي (المتصفح) تُنسخ إلى React state بعد الرسم.
  - *الإصلاح*: دالة `readCache()` تُستدعى كدالة تهيئة `useState`، والمكوّن يُعرض فقط بعد أول رسم في المتصفح عبر `useSyncExternalStore`، فلا يختلف HTML الخادم عن الـ hydration. حالة نجاح الحفظ أصبحت مخزنًا خارجيًا صغيرًا يُقرأ بـ `useSyncExternalStore`.
- **السطر 90 (`react-hooks/refs`)**: كانت `latest.current = film` تُكتب أثناء الرسم.
  - *الإصلاح*: نقلها إلى `useEffect`.
- **السطر 450 و451 (`react-hooks/refs`)**: كانت `canUndo` و`canRedo` تقرآن `before.current.length` و`after.current.length` أثناء الرسم.
  - *الإصلاح*: أضيف `history` كحالة (عدّادات فقط)، تُحدَّث داخل `commit` و`undo` و`redo` و`loadFilm`. مكدسات التراجع تبقى في refs كما كانت، فلم يتغير سلوك التراجع والإعادة.
- **السطر 685 (`@next/next/no-html-link-for-pages`)**: رابط `<a href="/read">`.
  - *الإصلاح*: استبدل بـ `<Link href="/read">` من `next/link`.

### 2. `src/components/stage-view.tsx` (9 أخطاء)
- **السطر 94 (`set-state-in-effect`)**: `setFatal` داخل تأثير إنشاء محرك WebGL.
  - *الإصلاح*: الرسالة تُكتب في مخزن قيمة (`createValueStore`، في `src/lib/value-store.ts`) وتُقرأ بـ `useSyncExternalStore`.
- **عنوان المشهد**: كان `sceneTitle` حالة تُكتب داخل تأثير. صار قيمة مشتقة من `run` أو من عنوان المثال الثابت المقروء مرة واحدة.
- **السطر 145 (`refs`)**: `const now = timeRef.current` أثناء الرسم.
  - *الإصلاح*: الترتيب الحالي للأحداث يستخدم `frame.progress`، وأوقات تسجيل الأحداث عند اللمس تُقرأ من `timeRef.current` داخل معالجات الأحداث فقط، فتبقى دقيقة كما كانت.
- **السطر 228 (6 مرات) و297 (`refs`)**: قراءة `worldRef.current.nearestPosition(...)` أثناء الرسم.
  - *الإصلاح*: الموضع الحالي للشخصية المحددة يُحسب داخل دالة الإطار ويُخزَّن في حالة `here` عند تغيّره فقط. الدالة `nearestPosition` دالة قراءة نقية، فالحساب في دالة الإطار آمن.

### 3. `src/components/motion/MotionStudio.tsx` (4 أخطاء)
- **السطر 212 (`set-state-in-effect`)**: `setWebglError` داخل تأثير الإنشاء. أُصلح بمخزن القيمة نفسه.
- **السطر 235 (`set-state-in-effect`)**: `refreshSaved()` استُدعيت داخل تأثير. صار الجلب داخل التأثير مع علم إلغاء (`active`)، والدالة `refreshSaved` باقية للاستخدام من الأزرار.
- **السطر 621 و907 (`refs`)**: أزرار المشاعر وبطاقات الحركات تستدعي دوال تقرأ `engineRef` عبر `appendEvent`، داخل `.map` أثناء الرسم.
  - *الإصلاح*: الأزرار تحمل قيمتها في `data-emotion` أو `data-value`، ومعالج واحد خارج `.map` يقرأها من `event.currentTarget.dataset`. أُضيفت خاصية `actionValue` اختيارية إلى `AssetCard`، وسلوك الحركات (مشي/سرعة/حركة) لم يتغير.

### 4. `src/studio/dialogs.tsx` (2 خطأ)
- **السطر 57 (`refs`)**: `closeRef.current = close` أثناء الرسم. صار داخل `useEffect`.
- **السطر 601 (`set-state-in-effect`)**: `ProjectsDialog` كانت تستدعي `refresh()` داخل التأثير. صارت الدالة `loadSavedFilms()` مع علم إلغاء داخل التأثير، وزر «إعادة المحاولة» يستخدم `refresh()` كما كان.

### 5. `src/studio/workspaces.tsx` (2 خطأ)
- **السطر 371 (`react/no-unescaped-entities`)**: `'` في نص JSX، صارت `&apos;`.
- **السطر 448 (`@next/next/no-html-link-for-pages`)**: `<a href="/read">` صارت `<Link>`.

### 6. `src/components/script-panel.tsx` (1 خطأ)
- **السطر 35 (`set-state-in-effect`)**: جلب قائمة السكربتات كان عبر `refresh()` داخل التأثير. صار الجلب داخل التأثير مع علم إلغاء. دوال الحفظ والتحميل ما زالت تستخدم `refresh()`.

### 7. `src/db/index.ts` (ليس خطأ ESLint، بل يمنع البناء)
- كان الملف يرمي خطأ عند عدم وجود `DATABASE_URL` أثناء `next build`، لأن Next.js يحمّل ملفات الـ API أثناء البناء.
- *الإصلاح*: الفحص يحدث وقت التشغيل فقط (`NEXT_PHASE !== "phase-production-build"`). وفي مرحلة البناء فقط يُستخدم رابط افتراضي للمجمّع لا يتصل بأي قاعدة.

## الملفات المعدّلة
- `src/db/index.ts`
- `src/studio/workstation.tsx`
- `src/components/stage-view.tsx`
- `src/components/motion/MotionStudio.tsx`
- `src/studio/dialogs.tsx`
- `src/studio/workspaces.tsx`
- `src/components/script-panel.tsx`
- `src/lib/value-store.ts` (ملف جديد: مخزن قيمة صغير مشترك)

لم تُضَف أي `eslint-disable` جديدة. التعليقان الموجودان مسبقًا في `stage-view.tsx` و`MotionStudio.tsx` بقيا كما هما.

## تغييرات في السلوك يجب معرفتها
- **صفحة `/studio`**: صار المحرر يُعرض فقط في المتصفح بعد قراءة المسودة المحفوظة. HTML الذي يعيده الخادم أصبح هيكل الصفحة والسكربتات بدون واجهة المحرر، ويظهر المحرر بعد تحميل الجافاسكربت. كان سابقًا يُعرض جزئيًا من الخادم.
- **الرقم المعروض لوقت الشخصية** في لوحة اليد يتحدّث بالتقريب كل ~120ms بدل كل إطار. الأوقات المسجلة عند اللمس دقيقة كما كانت.
- **تحميل قائمة السكربتات** في `script-panel.tsx`: صار الخطأ يُتجاهل بصمت. سابقًا كان يُترك كرفض غير معالج في الكونسول. لا يظهر أي فرق للمستخدم.

## التحذيرات المتبقية (10، لم تُعالج عمدًا)
- 9 تحذيرات `@next/next/no-img-element`: استبدال `<img>` بـ `<Image>` قد يكسر صور `blob:` و`data:` المستخدمة في المعاينة والمكتبة. تحتاج مراجعة لكل موضع.
- 1 تحذير `react-hooks/exhaustive-deps` في `src/studio/use-transport.ts` السطر 93: مرجع `nonce.current` في دالة التنظيف. يحتاج مراجعة منطق التشغيل قبل تغييره.

## نتائج الاختبارات النهائية
- `npm run typecheck`: نجح (خروج 0).
- `npm run lint`: 0 أخطاء، 10 تحذيرات (المذكورة أعلاه).
- `npm run build` (بدون `DATABASE_URL`): نجح، 30 مسارًا مُولَّدًا.
- تشغيل حقيقي مع PostgreSQL 16 محلي وتطبيق مخطط Drizzle: `drizzle-kit push` نجح، وكل المسارات الرئيسية أعطت 200 بما فيها `/studio` و`/studios/battle` و`/motion` و`/read` (تحويل 307 مقصود) و`/api/health` و`/api/films` و`/api/motion-projects` و`/api/scripts`. سجل الخادم بلا أخطاء.

## ما لم يُختبر
- اختبار المتصفح `scripts/studios-smoke.cjs` لم يُشغَّل: تحميل Chromium محجوب في بيئة التنفيذ.
- تدفق الاستعادة من `localStorage` وأزرار الحفظ والتراجع والمحرك ثلاثي الأبعاد (WebGL) لم تُجرَّب يدويًا في متصفح. التحقق الحالي يقتصر على الفحص الثابت والبناء وتشغيل الخادم.
