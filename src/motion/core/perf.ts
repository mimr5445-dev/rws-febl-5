/**
 * حاكم الأداء: يقيس الإطارات ويُنزل جودة الرسوم أو يرفعها وحده.
 *
 * الهاتف الذي يهبط تحت 36 إطارًا لثانيتين متصلتين يُنزّل الدقة والظلال
 * والتوهج خطوة، فيعود سلسًا بدل أن يتقطّع. وحين يثبت فوق 52 إطارًا لعشر
 * ثوانٍ يعود تدريجيًا إلى الجودة الكاملة. لا يُنزل أكثر من خطوة كل مرة،
 * ولا يرفع بعد هبوط قبل أن يمرّ وقت كافٍ، حتى لا يتردد بين الحالتين.
 *
 * لا يقرّر كيف تُطبَّق الجودة: المحرك يعرف ذلك في `applyQuality`.
 */

export type QualityLevel = "high" | "balanced" | "low";

export const QUALITY_LEVELS: readonly QualityLevel[] = ["low", "balanced", "high"];

export const QUALITY_LABELS: Record<QualityLevel, string> = {
  high: "جودة كاملة",
  balanced: "جودة متوازنة",
  low: "جودة سريعة",
};

interface GovernorOptions {
  /** إطارات أقل من هذا الرقم لمدة `downAfter` ثانية تُنزل الجودة خطوة. */
  lowFps?: number;
  /** إطارات أعلى من هذا الرقم لمدة `upAfter` ثانية ترفع الجودة خطوة. */
  highFps?: number;
  downAfter?: number;
  upAfter?: number;
  /** زمن إقلاع لا يُحكم فيه على الأداء (تحميل الأصول والظلال الأولى). */
  warmup?: number;
}

export class PerformanceGovernor {
  private ema = 16.7;
  private lowFor = 0;
  private highFor = 0;
  private warmup: number;
  private frames = 0;
  private lowFps: number;
  private highFps: number;
  private downAfter: number;
  private upAfter: number;
  private level: QualityLevel = "high";

  constructor(
    private onChange: (level: QualityLevel) => void,
    options: GovernorOptions = {},
  ) {
    this.lowFps = options.lowFps ?? 36;
    this.highFps = options.highFps ?? 52;
    this.downAfter = options.downAfter ?? 2.5;
    this.upAfter = options.upAfter ?? 10;
    this.warmup = options.warmup ?? 2;
  }

  /** متوسط الإطارات في الثانية مقرّبًا. */
  get fps(): number {
    return Math.round(1000 / Math.max(1, this.ema));
  }

  get quality(): QualityLevel {
    return this.level;
  }

  /** يستقبل زمن الإطار بالثواني ويعيد المستوى الجديد عند تغيّره فقط. */
  frame(dt: number): QualityLevel | null {
    if (!Number.isFinite(dt) || dt <= 0) return null;
    this.frames++;
    // قفزة أكبر من نصف ثانية عطل خارجي (تبويب مخفي، تجميد) لا حكم أداء.
    if (dt > 0.5) return null;
    this.ema += (dt * 1000 - this.ema) * 0.08;

    if (this.warmup > 0) {
      this.warmup -= dt;
      return null;
    }
    if (this.frames < 30) return null;

    const fps = 1000 / this.ema;
    let next = this.level;
    if (fps < this.lowFps) {
      this.lowFor += dt;
      this.highFor = Math.max(0, this.highFor - dt * 2);
      if (this.lowFor >= this.downAfter) {
        next = this.level === "high" ? "balanced" : "low";
        this.lowFor = 0;
      }
    } else if (fps > this.highFps) {
      this.highFor += dt;
      this.lowFor = Math.max(0, this.lowFor - dt * 2);
      if (this.highFor >= this.upAfter) {
        next = this.level === "low" ? "balanced" : "high";
        this.highFor = 0;
      }
    } else {
      this.lowFor = Math.max(0, this.lowFor - dt);
      this.highFor = Math.max(0, this.highFor - dt);
    }

    if (next !== this.level) {
      this.level = next;
      this.onChange(next);
      return next;
    }
    return null;
  }

  /** يمحو القياس (بعد إخفاء التبويب أو تبديل المشهد) حتى لا يُحكم بالإطار الأول. */
  reset(level?: QualityLevel): void {
    this.ema = 16.7;
    this.lowFor = 0;
    this.highFor = 0;
    this.frames = 0;
    this.warmup = 2;
    if (level) this.level = level;
  }
}
