/**
 * جدول مهام زمني حتمي للمحرك.
 *
 * المشكلة القديمة: `window.setTimeout` في محرك الحركة كان يعمل بساعة المتصفح،
 * لا بساعة المشهد. فإذا تقدّم المخرج في الخط الزمني أو أعاد التشغيل، بقيت
 * الانفجارات والرشقات المؤجلة تعمل وتظهر في لقطة أخرى — أو بعد إغلاق المشهد.
 *
 * الحل: كل تأجيل يُسجَّل هنا بزمن نسبي، ويُدفَع بساعة المشهد نفسها:
 * - `pause` يوقف المؤجَّل لأن المحرك لا يدفع الساعة أثناء الإيقاف،
 * - `seek` و`restart` يمسحان ما لم يُنفَّذ،
 * - `dispose` يمسح كل شيء فلا يعمل شيء على مشهد مُغلق،
 * - والتصدير يرى ما يراه المشهد تمامًا.
 *
 * ترتيب التنفيذ: الأقرب زمنًا أولًا، ثم الأقدم إضافة عند التساوي.
 */

export interface ScheduledHandle {
  cancel(): void;
  readonly cancelled: boolean;
}

interface Task {
  due: number;
  order: number;
  run: () => void;
  cancelled: boolean;
}

/** سقف أمان: لا يتراكم جدول بلا نهاية لو أضاف مؤثر مؤثرًا بلا توقف. */
const MAX_PENDING = 512;
/** سقف تنفيذ في دفعة واحدة، حماية من حلقة مهام عند نفس اللحظة. */
const MAX_BATCH = 1024;

export class TimeScheduler {
  private tasks: Task[] = [];
  private clock = 0;
  private seq = 0;
  private flushing = false;

  /** زمن الساعة النسبي الذي بلغه الجدول (ثانية). */
  get time(): number {
    return this.clock;
  }

  /** عدد المهام التي تنتظر تنفيذها. */
  get pending(): number {
    let n = 0;
    for (const task of this.tasks) if (!task.cancelled) n++;
    return n;
  }

  /** يؤجّل دالة بمقدار `delay` ثانية من ساعة المشهد الحالية. */
  schedule(delay: number, run: () => void): ScheduledHandle {
    const task: Task = {
      due: this.clock + Math.max(0, delay),
      order: this.seq++,
      run,
      cancelled: false,
    };
    this.tasks.push(task);
    if (this.tasks.length > MAX_PENDING) {
      // نُسقط الأقدم انتظارًا، لا الأقرب تنفيذًا.
      this.tasks.sort((a, b) => a.order - b.order);
      this.tasks.splice(0, this.tasks.length - MAX_PENDING);
    }
    const handle: ScheduledHandle = {
      cancel() {
        task.cancelled = true;
      },
      get cancelled() {
        return task.cancelled;
      },
    };
    return handle;
  }

  /** يدفع الساعة ويُنفّذ كل ما حان وقته. */
  tick(delta: number): void {
    if (delta > 0) this.clock += delta;
    this.flush();
  }

  /** يفرّغ الجدول ويعيد الساعة إلى الصفر (عند إعادة التشغيل أو القفز في الزمن). */
  clear(): void {
    this.tasks = [];
    this.clock = 0;
    this.seq = 0;
  }

  private flush(): void {
    if (this.flushing) return;
    this.flushing = true;
    try {
      for (let batch = 0; batch < MAX_BATCH; batch++) {
        let next: Task | null = null;
        for (const task of this.tasks) {
          if (task.cancelled || task.due > this.clock + 1e-6) continue;
          if (!next || task.due < next.due || (task.due === next.due && task.order < next.order)) {
            next = task;
          }
        }
        if (!next) break;
        next.cancelled = true; // استُهلك قبل التنفيذ حتى لو أعاد تسجيل نفسه
        next.run();
      }
    } finally {
      this.flushing = false;
      if (this.tasks.length > 0) this.tasks = this.tasks.filter((task) => !task.cancelled);
    }
  }
}
