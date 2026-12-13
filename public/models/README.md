# public/models — شخصيات ومبانٍ ثلاثية الأبعاد

الصيغة المفضّلة: **GLB** (ملف واحد يضم الشكل والحركات والخامات).
GLTF المجلد/`FBX` مدعومة أيضًا.

## المجلدات
| المجلد | ماذا يوضع فيه |
|---|---|
| `characters/` | ملفات GLB للشخصيات (Mixamo أو أي مصدر تملكه) |
| `vehicles/` | دبابة، مروحية، سيارة… |
| `props/` | صناديق، خيام، أبراج، مباني صغيرة |
| `environments/` | مدينة كاملة أو أرضية أو مجموعة مبانٍ |

## خطوات الاستبدال من الهاتف (بلا حاسوب)
1. افتح أي استوديو ← تبويب «الأصول».
2. اختر القسم (الشخصيات/المباني/الأصوات) ثم «استبدل» بجانب الاسم.
3. اختر ملف GLB من ذاكرة الهاتف. يعمل فورًا ويُحفظ داخل المتصفح.

## خطوات الاستبدال من المستودع (للمطوّر)
ضع الملف هنا ثم أضف `model` في الملف المناسب:

```ts
// src/motion/config/characters.ts
rashid: person(..., { model: { file: "/models/characters/rashid.glb", scale: 1, yOffset: 0, yaw: 0 } }),

// src/motion/config/vehicles.ts
tank: veh({ ..., model: { file: "/models/vehicles/tank.glb", turretNode: "Turret", barrelNode: "Barrel", muzzle: [0, 1.2, 3.1] } }),

// src/motion/config/environments.ts
city_plaza: env(..., { model: { buildings: ["/models/environments/tower.glb", "/models/environments/shop.glb"] } }),
```

## أسماء الحركات داخل ملف الشخصية
المحرك يبحث عن أسماء إنجليزية شائعة (Idle, Walk, Run, Punch…). للتحكم الكامل:
عدّل `src/motion/config/model-clips.ts`.

## شروط مقبولة
- الحجم لكل شخصية أقل من 15 م.ب (الهاتف).
- نموذج بشري واقف على الأرض ومواجه `+Z`. إن كان معكوسًا استخدم `yaw: 180`.
- ملفات Mixamo: صدّر «with skin» وحركات منفصلة، وسمِّها بأسماء إنجليزية.
