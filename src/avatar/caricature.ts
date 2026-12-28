// The animated caricature: a clean cartoon head drawn with vector shapes (thick outline, flat colour, one cel-shade band) so it
// stays razor sharp at any size and on any screen density. The oversized head, big glossy eyes and expressive brows and mouth
// follow the same AvatarParams as the photo styles, so blinking, lip-sync, the wobble and every state reaction just work.
import { clamp, smoothstep } from "./geometry";
import type { AvatarParams } from "./params";
import type { AvatarExtras } from "./animator";
import type { HeadView } from "./headview";
import { css, mixRgb, shade, type Look, type RGB } from "./look";
import { orbitDots } from "./bot";

export const CARICATURE_ASPECT = 1.18;
const U = 300; // drawing units across the canvas width
const CX = 150;
const INK: RGB = [38, 28, 46]; // the outline colour: a soft near-black, kinder than pure black

// ---- shapes decided from the face parameters (pure, so they are tested) ----------------------------------------------------

export interface EyeGeom {
  /** how open the eye is, 0 (shut) .. 1 */
  open: number;
  /** happy squint: 0 round eye .. 1 a ^ arc */
  squint: number;
  /** the eye's height in units */
  ry: number;
}

export function eyeGeom(p: AvatarParams): EyeGeom {
  const squint = smoothstep((p.smile - 0.55) / 0.3);
  const open = clamp(1 - p.blink, 0, 1);
  const wide = 1 + 0.1 * clamp(p.brow, 0, 1); // raised brows widen the eyes a touch
  return { open, squint, ry: Math.max(1.5, 21 * open * wide * (1 - 0.2 * clamp(-p.brow, 0, 0.6))) };
}

export interface MouthGeom {
  /** 0 closed smile line .. 1 open */
  open: number;
  w: number;
  h: number;
  /** the corners' lift (positive smile, negative frown), in units */
  curve: number;
}

export function mouthGeom(p: AvatarParams, look: Pick<Look, "mouthW">): MouthGeom {
  const open = smoothstep((p.mouthOpen - 0.03) / 0.15);
  const base = 38 * look.mouthW;
  return {
    open,
    // opening the mouth wide narrows it a little ("oh"), a broad smile widens it
    w: base * (1 - 0.3 * p.mouthOpen + 0.22 * clamp(p.smile, 0, 1)),
    h: 4 + 36 * p.mouthOpen,
    curve: 3 + p.smile * 15,
  };
}

/** Where the brows sit: the inner end of a worried brow rises, an angry/focused one drops; the whole brow lifts when surprised. */
export function browGeom(p: AvatarParams): { lift: number; slant: number } {
  return { lift: -p.brow * 9, slant: p.brow < 0 ? p.brow * -9 : p.brow * -2 };
}

// ---- drawing --------------------------------------------------------------------------------------------------------------

type Ctx = CanvasRenderingContext2D;

function headPath(ctx: Ctx, look: Look, dx = 0, dy = 0): void {
  const hw = 98 * look.faceW;
  const top = 52 + dy;
  const chin = 276 + dy;
  const cw = 58 - 38 * look.chin; // half width of the flat part of the chin
  ctx.beginPath();
  ctx.moveTo(CX + dx, top);
  ctx.bezierCurveTo(CX + hw * 0.66 + dx, top, CX + hw + dx, top + 44, CX + hw + dx, 148 + dy);
  ctx.bezierCurveTo(CX + hw + dx, 222 + dy, CX + cw + 26 + dx, chin, CX + dx, chin);
  ctx.bezierCurveTo(CX - cw - 26 + dx, chin, CX - hw + dx, 222 + dy, CX - hw + dx, 148 + dy);
  ctx.bezierCurveTo(CX - hw + dx, top + 44, CX - hw * 0.66 + dx, top, CX + dx, top);
  ctx.closePath();
}

function ink(ctx: Ctx, w = 6): void {
  ctx.lineWidth = w;
  ctx.strokeStyle = css(INK);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
}

function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number): void {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
}

/** Fill then outline a path that is already built. */
function paint(ctx: Ctx, fill: RGB | CanvasGradient, w = 6): void {
  ctx.fillStyle = Array.isArray(fill) ? css(fill) : fill;
  ctx.fill();
  ink(ctx, w);
  ctx.stroke();
}

/** Draw several closed shapes as ONE outlined silhouette (no lines where they overlap): outlines first, then all fills. */
function union(ctx: Ctx, fill: RGB, w: number, build: () => void): void {
  ink(ctx, w * 2);
  build();
  ctx.stroke();
  ctx.fillStyle = css(fill);
  build();
  ctx.fill();
}

export class CaricatureRenderer implements HeadView {
  readonly aspect = CARICATURE_ASPECT;
  private ctx: Ctx;
  private k = 1;
  private dpr = 1;

  constructor(private canvas: HTMLCanvasElement, private look: Look) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No 2D canvas available.");
    this.ctx = ctx;
  }

  setLook(look: Look): void {
    this.look = look;
  }

  resize(widthCss: number, dpr = 1): void {
    this.dpr = dpr;
    this.k = widthCss / U;
    const h = Math.round(widthCss * CARICATURE_ASPECT);
    this.canvas.width = Math.round(widthCss * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${widthCss}px`;
    this.canvas.style.height = `${h}px`;
  }

  draw(p: AvatarParams, ex: AvatarExtras): void {
    const { ctx, look } = this;
    const s = this.k * this.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(s, 0, 0, s, 0, 0);
    ctx.imageSmoothingEnabled = true;

    const bob = ex.float * U - ex.bounce * 14;
    // soft floor shadow, smaller when the head floats up
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ellipse(ctx, CX, 340, 82 - bob * 0.8, 8);
    ctx.fill();

    ctx.save();
    ctx.translate(CX, 318 + bob);
    ctx.rotate((p.roll * Math.PI) / 180);
    const lean = 1 + p.lean * 0.04;
    ctx.scale(lean, lean * (1 + p.breath * 0.006));
    ctx.translate(-CX, -318);

    const fx = p.yaw * 1.5; // the face features slide a little more than the head: a sense of turning
    const fy = p.pitch * 1.1;
    const lvl = ex.level;

    this.drawBack(ctx, look, ex);
    this.drawBody(ctx, look, p, lvl);
    this.drawHead(ctx, look, p);
    ctx.save();
    ctx.translate(fx, fy);
    this.drawFace(ctx, look, p);
    ctx.restore();
    ctx.save();
    ctx.translate(fx * 0.45, fy * 0.45);
    this.drawHairFront(ctx, look);
    ctx.restore();
    ctx.save();
    ctx.translate(fx, fy);
    if (look.glasses) this.drawGlasses(ctx, look, p);
    ctx.restore();
    if (look.headset) this.drawHeadset(ctx, look, p, lvl);
    this.drawReactions(ctx, look, p, ex);
    ctx.restore();
  }

  // ---- pieces, back to front ----

  private drawBack(ctx: Ctx, look: Look, ex: AvatarExtras): void {
    const hw = 98 * look.faceW;
    if (ex.level > 0.01 || ex.state === "listening") {
      const r = 0.2 + 0.75 * ex.level;
      ctx.strokeStyle = css(look.accent, r * 0.55);
      ctx.lineWidth = 3 + 5 * ex.level;
      headPath(ctx, look, 0, 0);
      ctx.save();
      ctx.translate(CX, 165);
      const sc = 1.09 + ex.level * 0.08;
      ctx.scale(sc, sc);
      ctx.translate(-CX, -165);
      ctx.stroke();
      ctx.restore();
    }
    if (look.hairStyle === "long") {
      const hair = look.hair;
      ctx.beginPath();
      ctx.moveTo(CX - hw - 6, 130);
      ctx.bezierCurveTo(CX - hw - 24, 60, CX + hw + 24, 60, CX + hw + 6, 130);
      ctx.bezierCurveTo(CX + hw + 22, 210, CX + hw + 16, 280, CX + hw - 14, 308);
      ctx.lineTo(CX - hw + 14, 308);
      ctx.bezierCurveTo(CX - hw - 16, 280, CX - hw - 22, 210, CX - hw - 6, 130);
      ctx.closePath();
      paint(ctx, hair, 6);
    }
    if (look.hairStyle === "bun") {
      union(ctx, look.hair, 3, () => {
        ctx.beginPath();
        ctx.arc(CX, 34, 30, 0, Math.PI * 2);
      });
    }
  }

  private drawBody(ctx: Ctx, look: Look, p: AvatarParams, lvl: number): void {
    // neck
    ctx.beginPath();
    ctx.moveTo(CX - 34, 250);
    ctx.lineTo(CX - 34, 312);
    ctx.lineTo(CX + 34, 312);
    ctx.lineTo(CX + 34, 250);
    ctx.closePath();
    paint(ctx, shade(look.skin, 0.9), 6);
    // shoulders and shirt
    const b = 1 + p.breath * 0.01;
    ctx.beginPath();
    ctx.moveTo(CX - 138, 354);
    ctx.bezierCurveTo(CX - 136, 318 * b, CX - 70, 296, CX - 36, 300);
    ctx.lineTo(CX + 36, 300);
    ctx.bezierCurveTo(CX + 70, 296, CX + 136, 318 * b, CX + 138, 354);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, 296, 0, 354);
    g.addColorStop(0, css(shade(look.shirt, 1.12)));
    g.addColorStop(1, css(shade(look.shirt, 0.9)));
    paint(ctx, g, 6);
    // collar (a V)
    ctx.beginPath();
    ctx.moveTo(CX - 36, 300);
    ctx.lineTo(CX, 330);
    ctx.lineTo(CX + 36, 300);
    ctx.closePath();
    paint(ctx, shade(look.skin, 0.92), 5);
    void lvl;
  }

  private drawHead(ctx: Ctx, look: Look, p: AvatarParams): void {
    const hw = 98 * look.faceW;
    // ears
    for (const sx of [-1, 1]) {
      ellipse(ctx, CX + sx * (hw - 2), 176, 17, 24);
      paint(ctx, look.skin, 6);
      ellipse(ctx, CX + sx * (hw + 1), 178, 7, 12);
      ctx.fillStyle = css(shade(look.skin, 0.85));
      ctx.fill();
    }
    // the face, with one flat shade band along the lower right (cel shading)
    headPath(ctx, look);
    ctx.fillStyle = css(look.skin);
    ctx.fill();
    ctx.save();
    headPath(ctx, look);
    ctx.clip();
    ctx.fillStyle = css(shade(look.skin, 0.88));
    ctx.fillRect(0, 0, U, 360);
    headPath(ctx, look, -13, -9);
    ctx.fillStyle = css(look.skin);
    ctx.fill();
    // a small shine on the forehead
    ctx.fillStyle = css(shade(look.skin, 1.22), 0.55);
    ctx.beginPath();
    ctx.ellipse(CX - hw * 0.42, 104, 22, 10, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    headPath(ctx, look);
    ink(ctx, 6.5);
    ctx.stroke();
    void p;
  }

  private drawFace(ctx: Ctx, look: Look, p: AvatarParams): void {
    const cheek = clamp(0.28 + p.smile * 0.35, 0, 0.7);
    for (const sx of [-1, 1]) {
      ctx.fillStyle = css(mixRgb(look.skin, [255, 110, 120], 0.55), cheek);
      ellipse(ctx, CX + sx * (look.eyeGap + 16), 214, 17, 10);
      ctx.fill();
    }
    this.drawBrows(ctx, look, p);
    for (const sx of [-1, 1]) this.drawEye(ctx, look, p, sx);
    // nose: a soft little curve with a highlight
    ink(ctx, 4);
    ctx.strokeStyle = css(shade(look.skin, 0.6));
    ctx.beginPath();
    ctx.moveTo(CX - 5, 196);
    ctx.quadraticCurveTo(CX + 8, 203, CX + 2, 210);
    ctx.stroke();
    this.drawMouth(ctx, look, p);
  }

  private drawBrows(ctx: Ctx, look: Look, p: AvatarParams): void {
    const { lift, slant } = browGeom(p);
    ink(ctx, 12);
    ctx.strokeStyle = css(shade(look.hair, 0.9));
    for (const sx of [-1, 1]) {
      const ex = CX + sx * look.eyeGap;
      const by = 117 + lift;
      ctx.beginPath();
      ctx.moveTo(ex + sx * 25, by + 3 + slant * 0.2);
      ctx.quadraticCurveTo(ex + sx * 2, by - 3 - slant * 0.2, ex - sx * 24, by + 1 - slant);
      ctx.stroke();
    }
  }

  private drawEye(ctx: Ctx, look: Look, p: AvatarParams, sx: number): void {
    const g = eyeGeom(p);
    const ex = CX + sx * look.eyeGap;
    const ey = 150;
    const rx = 24;
    if (g.squint > 0.5) {
      // happy ^ ^ eye
      ink(ctx, 8);
      ctx.beginPath();
      ctx.arc(ex, ey + 14, 21, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      return;
    }
    // white of the eye
    ellipse(ctx, ex, ey, rx, g.ry);
    ctx.fillStyle = "#fff";
    ctx.fill();
    if (g.ry > 6) {
      ctx.save();
      ellipse(ctx, ex, ey, rx, g.ry);
      ctx.clip();
      const ix = ex + p.lookX * 9;
      const iy = ey + p.lookY * 8 + 1;
      const ir = 13.5;
      const grad = ctx.createRadialGradient(ix, iy + 4, 2, ix, iy, ir);
      grad.addColorStop(0, css(shade(look.eye, 1.25)));
      grad.addColorStop(0.7, css(look.eye));
      grad.addColorStop(1, css(shade(look.eye, 0.65)));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ix, iy, ir, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = css(INK);
      ctx.beginPath();
      ctx.arc(ix, iy, 6.8, 0, Math.PI * 2);
      ctx.fill();
      // one small glint: enough life, without the glossy doll-eye look
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(ix - 4, iy - 4.5, 2.8, 0, Math.PI * 2);
      ctx.fill();
      // upper lid shadow
      ctx.fillStyle = "rgba(38,28,46,0.16)";
      ctx.fillRect(ex - rx, ey - g.ry, rx * 2, g.ry * 0.3);
      ctx.restore();
    }
    // eyelid line: firm on top, thin below, no lash flick
    ink(ctx, 5);
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, g.ry, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ink(ctx, 2.2);
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, g.ry, 0, 0, Math.PI);
    ctx.stroke();
  }

  private drawMouth(ctx: Ctx, look: Look, p: AvatarParams): void {
    const m = mouthGeom(p, look);
    const y = 238;
    const half = m.w / 2;
    if (m.open < 0.35) {
      ink(ctx, 6);
      ctx.beginPath();
      ctx.moveTo(CX - half, y - m.curve * 0.15);
      ctx.quadraticCurveTo(CX, y + m.curve * 1.5, CX + half, y - m.curve * 0.15);
      ctx.stroke();
      return;
    }
    // open mouth: a D-shaped dark cavity with teeth on top and a tongue below
    const top = y - 4;
    const bottom = y + m.h;
    const build = () => {
      ctx.beginPath();
      ctx.moveTo(CX - half, top);
      ctx.quadraticCurveTo(CX, top - 6 + m.curve * 0.2, CX + half, top);
      ctx.bezierCurveTo(CX + half, bottom * 0.5 + top * 0.5 + 10, CX + half * 0.55, bottom + 4, CX, bottom + 4);
      ctx.bezierCurveTo(CX - half * 0.55, bottom + 4, CX - half, bottom * 0.5 + top * 0.5 + 10, CX - half, top);
      ctx.closePath();
    };
    build();
    ctx.fillStyle = "#4a1522";
    ctx.fill();
    ctx.save();
    build();
    ctx.clip();
    ctx.fillStyle = "#fff"; // teeth
    ctx.fillRect(CX - half, top - 8, half * 2, Math.min(13, m.h * 0.45) + 8);
    ctx.fillStyle = "#ee6f86"; // tongue
    ellipse(ctx, CX, bottom + 2, half * 0.6, Math.max(4, m.h * 0.34));
    ctx.fill();
    ctx.restore();
    build();
    ink(ctx, 6);
    ctx.stroke();
  }

  private drawHairFront(ctx: Ctx, look: Look): void {
    const hw = 98 * look.faceW;
    const hair = look.hair;
    const hi = shade(hair, 1.45);
    if (look.hairStyle === "bald") return;
    if (look.hairStyle === "curly") {
      const pts: [number, number, number][] = [];
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (1.02 + (i / 8) * 0.96);
        pts.push([CX + Math.cos(a) * (hw * 0.98), 118 + Math.sin(a) * 96, 25]);
      }
      pts.push([CX - 36, 66, 25], [CX + 6, 58, 27], [CX + 46, 68, 24]);
      union(ctx, hair, 3.5, () => {
        ctx.beginPath();
        for (const [x, y, r] of pts) {
          ctx.moveTo(x + r, y);
          ctx.arc(x, y, r, 0, Math.PI * 2);
        }
      });
      ctx.fillStyle = css(hi, 0.35);
      ellipse(ctx, CX - 44, 66, 22, 7);
      ctx.fill();
      return;
    }
    // short, long and bun share a fringe swept across the forehead
    ctx.beginPath();
    ctx.moveTo(CX - hw - 2, 150);
    ctx.bezierCurveTo(CX - hw - 14, 64, CX - hw * 0.5, 28, CX + 2, 30);
    ctx.bezierCurveTo(CX + hw * 0.55, 28, CX + hw + 14, 64, CX + hw + 2, 150);
    ctx.bezierCurveTo(CX + hw - 6, 118, CX + hw * 0.7, 96, CX + 34, 90);
    ctx.bezierCurveTo(CX + 8, 100, CX - 24, 96, CX - hw * 0.45, 76);
    ctx.bezierCurveTo(CX - hw * 0.75, 96, CX - hw + 6, 118, CX - hw - 2, 150);
    ctx.closePath();
    paint(ctx, hair, 6.5);
    ctx.save();
    ctx.clip();
    ctx.fillStyle = css(hi, 0.38);
    ctx.beginPath();
    ctx.ellipse(CX - hw * 0.26, 52, hw * 0.46, 10, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = css(shade(hair, 0.75), 0.45);
    ctx.fillRect(CX + hw * 0.1, 28, hw * 1.1, 28);
    ctx.restore();
  }

  private drawGlasses(ctx: Ctx, look: Look, p: AvatarParams): void {
    const frame: RGB = [34, 36, 52];
    for (const sx of [-1, 1]) {
      const ex = CX + sx * look.eyeGap;
      ctx.beginPath();
      ctx.arc(ex, 152, 38, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(200,225,255,0.2)";
      ctx.fill();
      ctx.lineWidth = 6.5;
      ctx.strokeStyle = css(frame);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.55)"; // glare
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(ex, 152, 29, Math.PI * 1.15, Math.PI * 1.4);
      ctx.stroke();
    }
    ctx.strokeStyle = css(frame);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(CX - look.eyeGap + 38, 148);
    ctx.quadraticCurveTo(CX, 138, CX + look.eyeGap - 38, 148);
    ctx.stroke();
    void p;
  }

  private drawHeadset(ctx: Ctx, look: Look, p: AvatarParams, lvl: number): void {
    const hw = 98 * look.faceW;
    // band over the top, ear cups, and a boom mic to the mouth
    ink(ctx, 6);
    ctx.strokeStyle = css(shade(look.accent, 0.55));
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(CX - hw - 4, 170);
    ctx.bezierCurveTo(CX - hw - 20, 14, CX + hw + 20, 14, CX + hw + 4, 170);
    ctx.stroke();
    ink(ctx, 3);
    ctx.strokeStyle = css(INK);
    ctx.lineWidth = 3;
    for (const sx of [-1, 1]) {
      const x = CX + sx * (hw + 4);
      ctx.beginPath();
      ctx.roundRect(x - 13, 150, 26, 50, 12);
      paint(ctx, look.accent, 5);
      ctx.fillStyle = css(shade(look.accent, 1.5), 0.35 + 0.6 * lvl);
      ctx.beginPath();
      ctx.roundRect(x - 5, 160, 10, 30, 5);
      ctx.fill();
    }
    ctx.strokeStyle = css(INK);
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(CX + hw + 4, 198);
    ctx.bezierCurveTo(CX + hw - 10, 262, CX + 60, 262, CX + 34, 250);
    ctx.stroke();
    ctx.strokeStyle = css(shade(look.accent, 0.8));
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = css(look.accent);
    ctx.beginPath();
    ctx.arc(CX + 34, 250, 7, 0, Math.PI * 2);
    ctx.fill();
    ink(ctx, 2.5);
    ctx.stroke();
    void p;
  }

  private drawReactions(ctx: Ctx, look: Look, p: AvatarParams, ex: AvatarExtras): void {
    if (ex.dots > 0.02) {
      ctx.fillStyle = css(look.accent, ex.dots * 0.95);
      for (const d of orbitDots(CX + 78, 40, 22, ex.dotsT)) {
        ctx.beginPath();
        ctx.arc(d.x, d.y, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ink(ctx, 2);
        ctx.globalAlpha = ex.dots;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    if (ex.state === "error" || (p.brow < -0.35 && p.smile < 0)) {
      // a sweat drop at the temple
      ctx.beginPath();
      ctx.moveTo(CX + 96, 96);
      ctx.bezierCurveTo(CX + 108, 112, CX + 112, 124, CX + 96, 128);
      ctx.bezierCurveTo(CX + 80, 124, CX + 84, 112, CX + 96, 96);
      paint(ctx, [140, 205, 255], 4);
    }
    if (ex.state === "success" && ex.bounce > 0.02) {
      ctx.fillStyle = css([255, 214, 70]);
      for (const [x, y, r] of [[CX - 118, 70, 11], [CX + 122, 54, 9], [CX + 104, 110, 7]]) {
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          const rr = i % 2 ? r * 0.36 : r;
          ctx[i ? "lineTo" : "moveTo"](x + Math.cos(a - Math.PI / 2) * rr, y + Math.sin(a - Math.PI / 2) * rr);
        }
        ctx.closePath();
        ctx.fill();
      }
    }
  }
}
