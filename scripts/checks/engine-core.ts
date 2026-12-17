/**
 * فحص نواة المحرك: يعمل في Node بلا متصفح ولا WebGL.
 *
 * يغطي ما يمكن إثباته بالأرقام وحدها: ترتيب المهام المؤجلة وإلغاؤها، تكرار
 * العشوائية بالبذرة، منحنيات الحركة، وقرارات حاكم الأداء. أما الرسم والكاميرا
 * وثلاثة الأبعاد فتُفحص في `studios-smoke.cjs` على متصفح حقيقي.
 *
 * التشغيل: node scripts/engine-core-smoke.mjs
 */
import assert from "node:assert/strict";
import { TimeScheduler } from "../../src/motion/core/scheduler";
import { chance, hashString, rand, randInt, randRange, seedRandom } from "../../src/motion/core/random";
import { damp, moveProgress, shortAngleDelta, smoothAngle } from "../../src/motion/core/motion-math";
import { PerformanceGovernor, type QualityLevel } from "../../src/motion/core/perf";

export interface CheckResult {
  name: string;
  ok: boolean;
  detail: string;
}

function check(name: string, run: () => string): CheckResult {
  try {
    return { name, ok: true, detail: run() };
  } catch (error) {
    return { name, ok: false, detail: error instanceof Error ? error.message : String(error) };
  }
}

export function runEngineCoreChecks(): CheckResult[] {
  return [
    check("scheduler: ترتيب حسب الزمن ثم الإضافة", () => {
      const scheduler = new TimeScheduler();
      const log: string[] = [];
      scheduler.schedule(0.3, () => log.push("ثالث"));
      scheduler.schedule(0.1, () => log.push("أول"));
      scheduler.schedule(0.1, () => log.push("ثاني"));
      scheduler.tick(0.05);
      assert.deepEqual(log, [], "لا شيء يعمل قبل موعده");
      scheduler.tick(0.25);
      assert.deepEqual(log, ["أول", "ثاني", "ثالث"]);
      assert.equal(scheduler.pending, 0);
      return "ثلاث مهام بترتيب صحيح";
    }),

    check("scheduler: الإلغاء والمسح", () => {
      const scheduler = new TimeScheduler();
      let ran = 0;
      const cancelled = scheduler.schedule(0.2, () => ran++);
      scheduler.schedule(0.2, () => ran++);
      cancelled.cancel();
      assert.equal(scheduler.pending, 1);
      scheduler.tick(0.5);
      assert.equal(ran, 1, "المهمة الملغاة لم تعمل");
      scheduler.schedule(0.1, () => ran++);
      scheduler.clear();
      scheduler.tick(1);
      assert.equal(ran, 1, "المسح منع كل ما بعده");
      assert.equal(scheduler.time, 1, "الساعة استمرت بعد المسح");
      return "إلغاء فردي ومسح كامل";
    }),

    check("scheduler: مهمة تسجّل مهمة داخل نفس الدفعة", () => {
      const scheduler = new TimeScheduler();
      let chain = 0;
      scheduler.schedule(0.1, () => {
        chain++;
        scheduler.schedule(0, () => {
          chain++;
        });
      });
      scheduler.tick(0.1);
      assert.equal(chain, 2, "المؤجَّلة الصفرية داخل الدفعة لم تعمل");
      return "سلسلة متتابعة";
    }),

    check("scheduler: لا يعمل شيء بلا دفع الساعة (الإيقاف)", () => {
      const scheduler = new TimeScheduler();
      let ran = false;
      scheduler.schedule(0.3, () => {
        ran = true;
      });
      for (let i = 0; i < 10; i++) scheduler.tick(0);
      assert.equal(ran, false, "عملت بلا زمن");
      return "المؤجَّل مربوط بساعة المشهد";
    }),

    check("random: البذرة تكرّر السلسلة", () => {
      seedRandom(hashString("مشهد المعركة"));
      const first = [rand(), rand(), rand()];
      seedRandom(hashString("مشهد المعركة"));
      const second = [rand(), rand(), rand()];
      assert.deepEqual(first, second, "السلسلة لم تتكرر بالبذرة");
      seedRandom(hashString("مشهد آخر"));
      const different = rand();
      assert.notEqual(first[0], different, "بذرتان مختلفتان أعطتا الرقم نفسه");
      return "سلسلة متكررة ومختلفة بين المشاهد";
    }),

    check("random: الحدود والأنواع", () => {
      seedRandom(42);
      for (let i = 0; i < 500; i++) {
        const r = rand();
        assert.ok(r >= 0 && r < 1, "قيمة خارج [0,1)");
        const v = randRange(-3, 7);
        assert.ok(v >= -3 && v <= 7, "قيمة خارج النطاق");
        const n = randInt(2, 5);
        assert.ok(Number.isInteger(n) && n >= 2 && n < 5, "عدد صحيح خارج النطاق");
      }
      assert.equal(chance(0), false);
      assert.equal(chance(1), true);
      return "500 قيمة داخل الحدود";
    }),

    check("random: البصمة النصية ثابتة", () => {
      assert.equal(hashString("rakan"), hashString("rakan"));
      assert.notEqual(hashString("rakan"), hashString("rakan2"));
      assert.ok(hashString("") >= 0);
      return "بصمة مستقرة";
    }),

    check("motion-math: منحنى الحركة يبدأ وينتهي بدقة", () => {
      assert.equal(moveProgress(0, 0, 0.15), 0);
      assert.equal(moveProgress(1, 0, 0.15), 1);
      assert.equal(moveProgress(-5, 1, 0.15), 0, "المدى السالب يجب أن يُقيَّد");
      assert.equal(moveProgress(9, 1, 0.15), 1, "المدى الزائد يجب أن يُقيَّد");
      let previous = -1;
      for (let i = 0; i <= 100; i++) {
        const value = moveProgress(i / 100, 1, 0.15);
        assert.ok(value >= previous - 1e-9, "المنحنى غير تصاعدي");
        previous = value;
      }
      return "تصاعدي من 0 إلى 1";
    }),

    check("motion-math: التسهيل يبطئ الطرفين ويسرّع الوسط", () => {
      const h = 0.005;
      const speed = (u: number) => (moveProgress(u + h, 1, 0.15) - moveProgress(u, 1, 0.15)) / h;
      const start = speed(0.01);
      const middle = speed(0.5);
      const end = speed(0.99);
      assert.ok(start < middle * 0.5, `الإقلاع ليس أبطأ (${start} مقابل ${middle})`);
      assert.ok(end < middle * 0.5, `الوصول ليس أبطأ (${end} مقابل ${middle})`);
      const midEased = moveProgress(0.5, 1, 0.15);
      assert.ok(Math.abs(midEased - 0.5) < 1e-9, "منتصف الحركة يجب أن يبقى في المنتصف");
      return "إقلاع ووصول ناعمان وسرعة أعلى في الوسط";
    }),

    check("motion-math: الخوانة لا تتجاوز الهدف", () => {
      let value = 0;
      for (let i = 0; i < 120; i++) value = damp(value, 10, 6, 1 / 60);
      assert.ok(value <= 10 && value > 9.9, `الخوانة استقرت عند ${value}`);
      assert.equal(damp(5, 10, 6, 0), 5, "زمن صفري يجب ألا يحرّك شيئًا");
      return "استقرار عند الهدف";
    }),

    check("motion-math: التفات عبر أقصر طريق", () => {
      assert.ok(Math.abs(shortAngleDelta(3.1, -3.1) - 0.0832) < 0.01, "لم يأخذ الطريق القصير");
      const turned = smoothAngle(3.1, -3.1, 8, 0.25);
      assert.ok(turned > 3.1 || turned < -3.0, "لم يتجاوز الحدّ");
      assert.ok(Math.abs(turned - 3.1) < Math.PI, "قفزة غير منطقية");
      const settled = smoothAngle(0, Math.PI * 2 * 3, 8, 1);
      assert.ok(Math.abs(shortAngleDelta(settled, 0)) < 1e-9, "لفة كاملة يجب أن تعود للصفر");
      return "طريق قصير ولفة كاملة محسوبة";
    }),

    check("perf: النزول عند تعثّر الجهاز", () => {
      const changes: QualityLevel[] = [];
      const governor = new PerformanceGovernor((level) => changes.push(level));
      assert.equal(governor.quality, "high");
      // عشرون إطارًا في الثانية لثماني ثوانٍ: بعد الإقلاع يحتاج كل نزول 2.5 ثانية.
      for (let t = 0; t < 8 * 20; t++) governor.frame(1 / 20);
      assert.deepEqual(changes, ["balanced", "low"], `تغيّر إلى ${changes.join(",")}`);
      return "عالية ← متوازنة ← سريعة";
    }),

    check("perf: الصعود بعد استقرار الأداء", () => {
      const changes: QualityLevel[] = [];
      const governor = new PerformanceGovernor((level) => changes.push(level), {
        downAfter: 1,
        upAfter: 2,
        warmup: 0,
      });
      for (let t = 0; t < 3 * 20; t++) governor.frame(1 / 20);
      assert.equal(governor.quality, "balanced");
      for (let t = 0; t < 8 * 60; t++) governor.frame(1 / 60);
      assert.equal(governor.quality, "high", `بقي عند ${governor.quality}`);
      assert.ok(changes.includes("balanced") && changes.includes("high"));
      return "يعود للجودة الكاملة عند التحسّن";
    }),

    check("perf: لا يحكم على إطار واحد شاذ", () => {
      const changes: QualityLevel[] = [];
      const governor = new PerformanceGovernor((level) => changes.push(level), { warmup: 0 });
      governor.frame(2);
      assert.equal(governor.quality, "high");
      assert.deepEqual(changes, []);
      return "القفزات الخارجية تُتجاهل";
    }),
  ];
}
