import {
  ACTORS,
  CAMERAS,
  FPS,
  LOOKS,
  STAGES,
  limit,
  walkPhase,
  type Camera,
  type Look,
  type Shot,
} from "./model";
export type Images = Record<string, HTMLImageElement>;
let loaded: Promise<Images> | null = null;
export function loadImages(): Promise<Images> {
  if (!loaded)
    loaded = Promise.all(
      [
        ...Object.entries(STAGES).map(
          ([id, s]) => [id, s.file] as [string, string],
        ),
        ...Object.entries(ACTORS).map(
          ([id, a]) => [id, a.file] as [string, string],
        ),
      ].map(
        ([id, src]) =>
          new Promise<[string, HTMLImageElement]>((res, rej) => {
            const image = new Image();
            image.onload = () => res([id, image]);
            image.onerror = () =>
              rej(new Error("تعذّر تحميل أصل المشهد. أعد المحاولة."));
            image.src = src;
          }),
      ),
    )
      .then(Object.fromEntries)
      .catch((e) => {
        loaded = null;
        throw e;
      });
  return loaded;
}
export const LOOK_FILTERS: Record<Look, string> = {
  neutral: "none",
  warm: "sepia(.18) saturate(1.15) hue-rotate(-8deg)",
  cold: "saturate(.8) hue-rotate(200deg) brightness(.92)",
  desert: "sepia(.3) saturate(1.12) brightness(1.05)",
  night: "brightness(.62) saturate(.72) hue-rotate(190deg)",
  sunset: "sepia(.25) saturate(1.25) hue-rotate(-12deg) brightness(1.04)",
  sepia: "sepia(.75) contrast(1.05)",
  mono: "grayscale(1) contrast(1.12)",
};
/** 40 documented moves composed from five primitives, evaluated as functions of shot time. */
export function viewTransform(shot: Shot, local: number) {
  const u = limit(Math.floor(local * FPS) / FPS / shot.duration, 0, 1);
  const e = u * u * (3 - 2 * u);
  const pulse = Math.sin(u * Math.PI);
  const move = shot.camera as Camera;
  const lensScale =
    { 24: 1, 35: 1.035, 50: 1.16, 85: 1.43 }[shot.lens] ?? 1.035;
  let zoom = 1 + 0.07 * e;
  let x = 0;
  let y = 0;
  let rot = 0;
  switch (move) {
    case "drift":
      zoom = 1 + 0.06 * e;
      x = (e - 0.5) * 0.022;
      y = -e * 0.008;
      break;
    case "push":
      zoom = 1 + 0.16 * e;
      break;
    case "pan":
      zoom = 1 + 0.06 * e;
      x = (e - 0.5) * 0.073;
      break;
    case "locked":
      zoom = 1;
      break;
    case "pull":
      zoom = 1.16 - 0.16 * e;
      break;
    case "crane_up":
      zoom = 1.04;
      y = 0.07 * e;
      break;
    case "crane_down":
      zoom = 1.04;
      y = -0.07 * e;
      break;
    case "orbit_left":
      zoom = 1.05;
      x = -0.05 * e;
      y = -0.015 * e;
      break;
    case "orbit_right":
      zoom = 1.05;
      x = 0.05 * e;
      y = -0.015 * e;
      break;
    case "tilt_up":
      y = 0.06 * e;
      break;
    case "tilt_down":
      y = -0.06 * e;
      break;
    case "handheld":
      zoom = 1.07;
      x = Math.sin(local * 2.3) * 0.006;
      y = Math.cos(local * 1.9) * 0.005;
      rot = Math.sin(local * 1.3) * 0.004;
      break;
    case "whip_pan":
      x = (u < 0.5 ? -1 : 1) * (1 - Math.abs(u - 0.5) * 2) * 0.1;
      zoom = 1.06;
      break;
    case "push_left":
      zoom = 1 + 0.15 * e;
      x = -0.05 * e;
      break;
    case "push_right":
      zoom = 1 + 0.15 * e;
      x = 0.05 * e;
      break;
    case "rise":
      zoom = 1.03;
      y = 0.05 * e;
      break;
    case "fall":
      zoom = 1.03;
      y = -0.05 * e;
      break;
    case "lateral_left":
      zoom = 1.04;
      x = -0.07 * e;
      break;
    case "lateral_right":
      zoom = 1.04;
      x = 0.07 * e;
      break;
    case "reveal":
      zoom = 1.12 - 0.12 * e;
      x = -0.03 + 0.03 * e;
      break;
    case "settle":
      zoom = 1.05 - 0.05 * e;
      y = -0.02 + 0.02 * e;
      break;
    case "dolly_zoom":
      zoom = 1 + 0.2 * e;
      x = (e - 0.5) * 0.05;
      break;
    case "swish":
      x = (e - 0.5) * 0.12;
      zoom = 1.08;
      break;
    case "hold":
      zoom = 1 + 0.02 * e;
      break;
    case "tilt_orbit":
      zoom = 1.06;
      x = (e - 0.5) * 0.04;
      y = 0.03 * e;
      rot = 0.012 * e;
      break;
    case "creep":
      zoom = 1 + 0.05 * e;
      y = 0.01 * e;
      break;
    case "panic":
      zoom = 1.1;
      x = Math.sin(local * 6.1) * 0.014 + pulse * 0.01;
      y = Math.cos(local * 5.3) * 0.012;
      rot = Math.sin(local * 4.2) * 0.008;
      break;
    case "glide":
      zoom = 1.05;
      x = (e - 0.5) * 0.035;
      y = -e * 0.012;
      break;
    case "arc":
      zoom = 1.06;
      x = Math.sin(e * Math.PI) * 0.06;
      y = Math.cos(e * Math.PI) * -0.02;
      break;
    case "over":
      zoom = 1.12;
      y = 0.05 * e;
      x = -0.02 * e;
      break;
    case "under":
      zoom = 1.1;
      y = -0.06 * e;
      break;
    case "profile":
      zoom = 1.08;
      x = 0.05 * e;
      break;
    case "rear":
      zoom = 1.1 - 0.04 * e;
      y = 0.015 * e;
      break;
    case "frontal":
      zoom = 1.12 + 0.05 * e;
      break;
    case "zoom_out":
      zoom = 1.22 - 0.22 * e;
      break;
    case "snap":
      zoom = 1.06;
      x = u < 0.12 ? -0.03 : 0;
      break;
    case "drift_up":
      zoom = 1 + 0.06 * e;
      y = 0.04 * e;
      break;
    case "drift_down":
      zoom = 1 + 0.06 * e;
      y = -0.04 * e;
      break;
    case "sway":
      zoom = 1.05;
      x = Math.sin(local * 0.9) * 0.018;
      break;
    case "scan":
      zoom = 1.03;
      x = (e - 0.5) * 0.1;
      break;
    case "breath":
      zoom = 1.02 + Math.sin(local * 1.1) * 0.006;
      break;
    case "earthquake":
      zoom = 1.09;
      x = Math.sin(local * 18) * 0.01;
      y = Math.cos(local * 21) * 0.01;
      rot = Math.sin(local * 15) * 0.006;
      break;
  }
  return { z: zoom * lensScale, x, y, rot };
}
export function pointerWorld(shot: Shot, local: number, x: number, y: number) {
  const v = viewTransform(shot, local);
  return {
    x: limit((x - 0.5 - v.x) / v.z + 0.5, 0.02, 0.98),
    y: limit((y - 0.5 - v.y) / v.z + 0.5, 0.1, 0.99),
  };
}
export function renderFrame(
  canvas: HTMLCanvasElement,
  images: Images,
  shot: Shot,
  local: number,
) {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;
  const w = canvas.width,
    h = canvas.height,
    v = viewTransform(shot, local);
  const grade = LOOK_FILTERS[(shot.look ?? "neutral") as Look] ?? "none";
  ctx.save();
  ctx.fillStyle = "#151514";
  ctx.fillRect(0, 0, w, h);
  ctx.translate(w * (0.5 + v.x), h * (0.5 + v.y));
  if (v.rot) ctx.rotate(v.rot);
  ctx.scale(v.z, v.z);
  ctx.translate(-w / 2, -h / 2);
  ctx.filter = grade;
  const plate = images[shot.stage];
  const cover = Math.max(w / plate.width, h / plate.height);
  ctx.drawImage(
    plate,
    (w - plate.width * cover) / 2,
    (h - plate.height * cover) / 2,
    plate.width * cover,
    plate.height * cover,
  );
  if (shot.actor !== "none") {
    const actor = images[shot.actor];
    if (actor) {
      const cycle = walkPhase(shot, local);
      const height =
        shot.size *
        h *
        (cycle.walking ? 1 + Math.abs(Math.sin(local * 9.5)) * 0.012 : 1);
      const width = (height * actor.width) / actor.height;
      const x = cycle.pos.x * w;
      const y = (cycle.pos.y + cycle.bob) * h;
      const step = Math.sin(local * 9.5);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(width * 0.48, height * 0.052);
      const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      shadow.addColorStop(0, "rgba(12,9,8,.62)");
      shadow.addColorStop(1, "rgba(12,9,8,0)");
      ctx.fillStyle = shadow;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.translate(x, y);
      if (cycle.walking) {
        ctx.rotate(cycle.sway * 0.5);
        ctx.transform(1, 0, step * 0.012, 1, 0, 0);
      }
      if (shot.stage === "night")
        ctx.filter = `${grade === "none" ? "" : grade + " "}brightness(.5) saturate(.55)`;
      else ctx.filter = grade;
      ctx.drawImage(actor, -width / 2, -height, width, height);
      ctx.restore();
    }
  }
  ctx.filter = "none";
  ctx.restore();
  if (shot.caption) {
    ctx.save();
    ctx.font = `500 ${Math.round(h * 0.046)}px 'IBM Plex Sans Arabic',sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.direction = "rtl";
    const bw = Math.min(
      w * 0.9,
      ctx.measureText(shot.caption).width + h * 0.06,
    );
    ctx.fillStyle = "rgba(10,10,13,.65)";
    ctx.fillRect((w - bw) / 2, h * 0.87, bw, h * 0.085);
    ctx.fillStyle = "#fff";
    ctx.fillText(shot.caption, w / 2, h * 0.913, w * 0.86);
    ctx.restore();
  }
}
export const COUNTS = {
  stages: Object.keys(STAGES).length,
  actors: Object.keys(ACTORS).length,
  cameras: Object.keys(CAMERAS).length,
  looks: Object.keys(LOOKS).length,
};
