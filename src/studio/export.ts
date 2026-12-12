import {
  RATIOS,
  FPS,
  duration,
  locate,
  type Film,
  type FrameSize,
} from "./model";
import { loadImages, renderFrame } from "./render";
import { SoundBed } from "./sound";
export async function exportMovie(
  film: Film,
  format: FrameSize,
  hd: boolean,
  progress: (pct: number) => void,
  signal: AbortSignal,
): Promise<Blob> {
  if (
    typeof MediaRecorder === "undefined" ||
    !HTMLCanvasElement.prototype.captureStream
  )
    throw Error(
      "هذا المتصفح لا يدعم تسجيل الفيديو. افتح المشروع في Chrome على أندرويد، أو نزّل ملف السيناريو.",
    );
  const type = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
    "video/mp4",
  ].find((t) => MediaRecorder.isTypeSupported(t));
  if (!type) throw Error("لا يوجد مُرمّز فيديو متوافق على هذا الجهاز.");
  const audio = new SoundBed(false);
  let stream: MediaStream | undefined;
  let raf = 0;
  try {
    const [images] = await Promise.all([loadImages(), audio.prepare()]);
    if (signal.aborted) throw new DOMException("أُلغي التصدير", "AbortError");
    const canvas = document.createElement("canvas"),
      r = RATIOS[format],
      scale = hd ? 1 : 2 / 3;
    canvas.width = Math.round((r.width * scale) / 2) * 2;
    canvas.height = Math.round((r.height * scale) / 2) * 2;
    const total = duration(film);
    renderFrame(canvas, images, film.shots[0], 0);
    stream = canvas.captureStream(FPS);
    audio.capture.stream.getAudioTracks().forEach((t) => stream!.addTrack(t));
    const rec = new MediaRecorder(stream, {
      mimeType: type,
      videoBitsPerSecond: hd ? 9000000 : 4500000,
    });
    return await new Promise<Blob>((resolve, reject) => {
      const chunks: Blob[] = [];
      let cancelled = false;
      const abort = () => {
        cancelled = true;
        cancelAnimationFrame(raf);
        if (rec.state !== "inactive") rec.stop();
      };
      const visibility = () => {
        if (document.hidden) abort();
      };
      const clean = () => {
        signal.removeEventListener("abort", abort);
        document.removeEventListener("visibilitychange", visibility);
        cancelAnimationFrame(raf);
      };
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      rec.onerror = () => {
        clean();
        reject(Error("تعذّر إكمال تسجيل الفيديو على الجهاز."));
      };
      rec.onstop = () => {
        clean();
        if (cancelled)
          reject(
            new DOMException(
              "أُلغي التصدير أو غادرت نافذة التطبيق.",
              "AbortError",
            ),
          );
        else {
          progress(100);
          resolve(new Blob(chunks, { type: rec.mimeType }));
        }
      };
      signal.addEventListener("abort", abort, { once: true });
      document.addEventListener("visibilitychange", visibility);
      rec.start(300);
      audio.play(film, 0);
      const start = audio.ctx.currentTime;
      let lastFrame = -1;
      const tick = () => {
        const time = Math.min(total, audio.ctx.currentTime - start),
          n = Math.floor(time * FPS);
        if (n !== lastFrame) {
          const s = locate(film, time);
          renderFrame(canvas, images, s.shot, s.local);
          lastFrame = n;
          progress(Math.floor((time / total) * 100));
        }
        if (time >= total) {
          if (rec.state === "recording") rec.stop();
        } else raf = requestAnimationFrame(tick);
      };
      tick();
    });
  } finally {
    cancelAnimationFrame(raf);
    stream?.getTracks().forEach((t) => t.stop());
    audio.dispose();
  }
}
