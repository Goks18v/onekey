// The default assistant: an original, friendly bot drawn with plain canvas shapes (no photo and no files needed). A rounded
// dark-glass head with a glowing face screen: capsule eyes, a small mouth, an antenna orb and ear pods. It uses the same
// parameters as the photo styles (mouth, blink, smile, brow, look, tilt) plus a few extras (listening ring, thinking dots, bounce).
import { clamp, smoothstep } from "./geometry";
import type { AvatarParams } from "./params";
import type { AvatarExtras } from "./animator";
import type { HeadView } from "./headview";

export type BotColor = "blue" | "graphite" | "mint" | "violet" | "rose" | "sunset" | "ocean" | "gold";

export interface Palette {
  accent: string;
  accentSoft: string;
  /** r,g,b for building translucent glows */
  rgb: [number, number, number];
  bodyTop: string;
  bodyBottom: string;
  screenTop: string;
  screenBottom: string;
}

export const PALETTES: Record<BotColor, Palette> = {
  blue: { accent: "#5aa9ff", accentSoft: "#a9d2ff", rgb: [90, 169, 255], bodyTop: "#3d4863", bodyBottom: "#141926", screenTop: "#0d121d", screenBottom: "#080b12" },
  graphite: { accent: "#e6e9f0", accentSoft: "#ffffff", rgb: [230, 233, 240], bodyTop: "#4b4e57", bodyBottom: "#1b1c21", screenTop: "#101114", screenBottom: "#09090b" },
  mint: { accent: "#5fefc6", accentSoft: "#b4ffe8", rgb: [95, 239, 198], bodyTop: "#31524f", bodyBottom: "#0f1d1c", screenTop: "#0a1413", screenBottom: "#060d0c" },
  violet: { accent: "#b48cff", accentSoft: "#dccaff", rgb: [180, 140, 255], bodyTop: "#4a3d6b", bodyBottom: "#181326", screenTop: "#100c1c", screenBottom: "#09070f" },
  rose: { accent: "#ff8fb4", accentSoft: "#ffc9dc", rgb: [255, 143, 180], bodyTop: "#6b3d52", bodyBottom: "#26131c", screenTop: "#1c0c13", screenBottom: "#0f070b" },
  sunset: { accent: "#ffa35a", accentSoft: "#ffd0a3", rgb: [255, 163, 90], bodyTop: "#6b4a3a", bodyBottom: "#261812", screenTop: "#1c120c", screenBottom: "#0f0a07" },
  ocean: { accent: "#4fd8f0", accentSoft: "#a8ecf8", rgb: [79, 216, 240], bodyTop: "#2f5668", bodyBottom: "#0e1c24", screenTop: "#091419", screenBottom: "#050b0e" },
  gold: { accent: "#f2cf66", accentSoft: "#fbe7a5", rgb: [242, 207, 102], bodyTop: "#625738", bodyBottom: "#211c10", screenTop: "#181408", screenBottom: "#0d0b05" },
};

export const BOT_COLORS: BotColor[] = ["blue", "graphite", "mint", "violet", "rose", "sunset", "ocean", "gold"];
export const BOT_ASPECT = 1.18;
const U = 300; // drawing units across the canvas width

export const rgba = (rgb: [number, number, number], a: number) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;

// ---- shapes decided from the face parameters (pure, so they are tested) ----------------------------------------------

export interface EyeShape {
  /** capsule (open eye) or arc (a happy squint ^ ^) and how much of each is visible, 0..1 */
  arc: number;
  /** capsule size in units */
  w: number;
  h: number;
  /** how far the top edge is cut on a slant for a worried look, 0..1 */
  tilt: number;
  /** vertical shift of the whole eye in units */
  dy: number;
}

export function eyeShape(p: AvatarParams): EyeShape {
  const open = clamp(1 - p.blink, 0, 1);
  const arc = smoothstep((p.smile - 0.45) / 0.35) * (open > 0.3 ? 1 : 0);
  return {
    arc,
    w: 34,
    h: Math.max(3, 46 * open * (1 - 0.18 * smoothstep((p.smile - 0.3) / 0.4)) * (1 - 0.14 * (clamp(-p.brow, 0, 0.6) / 0.6))),
    tilt: clamp(-p.brow, 0, 0.6) / 0.6,
    dy: -p.brow * 3,
  };
}

export interface MouthShape {
  /** 0 = a smile line, 1 = an open pill */
  open: number;
  /** pill size in units */
  w: number;
  h: number;
  /** curve of the closed mouth: positive = smile, negative = frown */
  curve: number;
}

export function mouthShape(p: AvatarParams): MouthShape {
  const open = smoothstep((p.mouthOpen - 0.04) / 0.2);
  return { open, w: 46 - 16 * p.mouthOpen, h: 6 + 34 * p.mouthOpen, curve: 6 + p.smile * 16 };
}

/** The three orbiting dots: positions around (cx, cy) for the "thinking" state. */
export function orbitDots(cx: number, cy: number, r: number, clock: number): { x: number; y: number }[] {
  return [0, 1, 2].map((i) => {
    const a = clock * 2.6 + (i * Math.PI * 2) / 3;
    return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.55 };
  });
}

// ---- drawing --------------------------------------------------------------------------------------------------------

function capsule(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number): void {
  const r = Math.min(w, h) / 2;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2 + r, cy - h / 2);
  ctx.arcTo(cx + w / 2, cy - h / 2, cx + w / 2, cy + h / 2, r);
  ctx.arcTo(cx + w / 2, cy + h / 2, cx - w / 2, cy + h / 2, r);
  ctx.arcTo(cx - w / 2, cy + h / 2, cx - w / 2, cy - h / 2, r);
  ctx.arcTo(cx - w / 2, cy - h / 2, cx + w / 2, cy - h / 2, r);
  ctx.closePath();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class BotRenderer implements HeadView {
  readonly aspect = BOT_ASPECT;
  private ctx: CanvasRenderingContext2D;
  private k = 1;
  private dpr = 1;
  private body: HTMLCanvasElement | null = null;
  private palette: Palette;

  constructor(private canvas: HTMLCanvasElement, color: BotColor = "blue") {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No 2D canvas available.");
    this.ctx = ctx;
    this.palette = PALETTES[color] ?? PALETTES.blue;
  }

  setColor(color: BotColor): void {
    this.palette = PALETTES[color] ?? PALETTES.blue;
    this.body = null;
  }

  resize(widthCss: number, dpr = 1): void {
    this.dpr = dpr;
    this.k = widthCss / U;
    const h = Math.round(widthCss * BOT_ASPECT);
    this.canvas.width = Math.round(widthCss * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${widthCss}px`;
    this.canvas.style.height = `${h}px`;
    this.body = null;
  }

  /** The head and the face screen never change shape, so they are drawn once and reused every frame. */
  private makeBody(): HTMLCanvasElement {
    const c = document.createElement("canvas");
    const s = this.k * this.dpr;
    c.width = Math.max(1, Math.round(U * s));
    c.height = Math.max(1, Math.round(U * BOT_ASPECT * s));
    const g = c.getContext("2d")!;
    const P = this.palette;
    g.setTransform(s, 0, 0, s, 0, 0);
    // head
    const body = g.createLinearGradient(0, 96, 0, 292);
    body.addColorStop(0, P.bodyTop);
    body.addColorStop(1, P.bodyBottom);
    roundRect(g, 32, 96, 236, 196, 70);
    g.fillStyle = body;
    g.fill();
    // thin bezel and a soft highlight along the top edge
    g.lineWidth = 2;
    g.strokeStyle = "rgba(255,255,255,0.14)";
    g.stroke();
    const hi = g.createLinearGradient(0, 96, 0, 150);
    hi.addColorStop(0, "rgba(255,255,255,0.22)");
    hi.addColorStop(1, "rgba(255,255,255,0)");
    g.save();
    roundRect(g, 32, 96, 236, 196, 70);
    g.clip();
    g.fillStyle = hi;
    g.fillRect(32, 96, 236, 60);
    g.restore();
    // face screen
    const scr = g.createLinearGradient(0, 112, 0, 276);
    scr.addColorStop(0, P.screenTop);
    scr.addColorStop(1, P.screenBottom);
    roundRect(g, 48, 112, 204, 164, 52);
    g.fillStyle = scr;
    g.fill();
    g.lineWidth = 1.5;
    g.strokeStyle = rgba(P.rgb, 0.22);
    g.stroke();
    // a faint reflection on the glass
    g.save();
    roundRect(g, 48, 112, 204, 164, 52);
    g.clip();
    const glare = g.createLinearGradient(48, 112, 150, 200);
    glare.addColorStop(0, "rgba(255,255,255,0.07)");
    glare.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = glare;
    g.fillRect(48, 112, 204, 90);
    g.restore();
    return c;
  }

  draw(p: AvatarParams, ex: AvatarExtras): void {
    const { ctx } = this;
    const P = this.palette;
    const s = this.k * this.dpr;
    if (!this.body) this.body = this.makeBody();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(s, 0, 0, s, 0, 0);

    // soft shadow on the "floor", smaller when the bot floats up
    const bob = ex.float * U - ex.bounce * 14; // the float is a fraction of the width; U units span it
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.beginPath();
    ctx.ellipse(150, 330, 74 - bob * 0.8, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(150, 300 + bob);
    ctx.rotate((p.roll * Math.PI) / 180);
    const lean = 1 + p.lean * 0.04;
    ctx.scale(lean, lean * (1 + p.breath * 0.006));
    ctx.translate(-150, -300);

    // listening ring and ears glow with the microphone level
    const lvl = ex.level;
    if (lvl > 0.01 || ex.state === "listening") {
      const ring = 0.12 + 0.7 * lvl;
      ctx.lineWidth = 2 + 4 * lvl;
      ctx.strokeStyle = rgba(P.rgb, ring * 0.5);
      roundRect(ctx, 32 - 10 - lvl * 10, 96 - 10 - lvl * 10, 236 + 20 + lvl * 20, 196 + 20 + lvl * 20, 80 + lvl * 10);
      ctx.stroke();
    }
    for (const x of [26, 274]) {
      ctx.fillStyle = rgba(P.rgb, 0.22 + 0.7 * lvl);
      capsule(ctx, x, 194, 14, 46);
      ctx.fill();
    }
    // antenna
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(150, 98);
    ctx.lineTo(150 + p.roll * -0.6, 64);
    ctx.stroke();
    const orbX = 150 + p.roll * -0.6;
    const pulse = 0.55 + 0.25 * Math.sin(ex.t * 2.2) + 0.6 * p.mouthOpen + 0.5 * lvl;
    const glow = ctx.createRadialGradient(orbX, 54, 1, orbX, 54, 26);
    glow.addColorStop(0, rgba(P.rgb, clamp(pulse, 0, 1) * 0.7));
    glow.addColorStop(1, rgba(P.rgb, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(orbX, 54, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P.accentSoft;
    ctx.beginPath();
    ctx.arc(orbX, 54, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(0,0,0,0.3)"; // a thin rim so the orb shows on light backgrounds too
    ctx.stroke();
    ctx.fillStyle = P.accent;
    ctx.beginPath();
    ctx.arc(orbX, 55, 6.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.drawImage(this.body, 0, 0, U, U * BOT_ASPECT);

    // the face, a little parallax from the head turn and nod
    ctx.save();
    roundRect(ctx, 48, 112, 204, 164, 52);
    ctx.clip();
    ctx.translate(p.yaw * 1.3, p.pitch * 1.1);
    const eye = eyeShape(p);
    for (const sx of [-1, 1]) {
      const cx = 150 + sx * 50 + p.lookX * 8;
      const cy = 176 + p.lookY * 7 + eye.dy;
      // glow
      ctx.fillStyle = rgba(P.rgb, 0.16 * (1 - eye.arc));
      capsule(ctx, cx, cy, eye.w + 12, eye.h + 12);
      ctx.fill();
      if (eye.arc < 1) {
        ctx.globalAlpha = 1 - eye.arc;
        const g = ctx.createLinearGradient(0, cy - eye.h / 2, 0, cy + eye.h / 2);
        g.addColorStop(0, P.accentSoft);
        g.addColorStop(1, P.accent);
        ctx.fillStyle = g;
        capsule(ctx, cx, cy, eye.w, eye.h);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      if (eye.arc > 0) {
        ctx.globalAlpha = eye.arc;
        ctx.strokeStyle = P.accent;
        ctx.lineWidth = 9;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(cx, cy + 12, 17, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      // brows, only when they say something
      if (Math.abs(p.brow) > 0.12) {
        ctx.strokeStyle = rgba(P.rgb, 0.85);
        ctx.lineWidth = 5;
        ctx.lineCap = "round";
        const by = cy - 38 - p.brow * 8;
        const slant = p.brow < 0 ? -p.brow * 7 : 0; // worried: the inner end goes up
        ctx.beginPath();
        ctx.moveTo(cx - sx * 15, by - slant);
        ctx.lineTo(cx + sx * 15, by + slant * 0.4);
        ctx.stroke();
      }
    }
    // mouth
    const m = mouthShape(p);
    const my = 238;
    if (m.open < 1) {
      ctx.globalAlpha = 1 - m.open;
      ctx.strokeStyle = P.accent;
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(150 - 22, my);
      ctx.quadraticCurveTo(150, my + m.curve * 1.6, 150 + 22, my);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (m.open > 0) {
      ctx.globalAlpha = m.open;
      const g = ctx.createLinearGradient(0, my - m.h / 2, 0, my + m.h / 2);
      g.addColorStop(0, P.accentSoft);
      g.addColorStop(1, P.accent);
      ctx.fillStyle = g;
      capsule(ctx, 150, my + m.h * 0.08, m.w, m.h);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // thinking: three small dots orbit the antenna
    if (ex.dots > 0.02) {
      ctx.fillStyle = rgba(P.rgb, ex.dots * 0.9);
      for (const d of orbitDots(orbX + 42, 40, 22, ex.dotsT)) {
        ctx.beginPath();
        ctx.arc(d.x, d.y, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
