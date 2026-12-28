// Draws the animated head on a 2D canvas: the photo cut-out is warped triangle by triangle to follow the deformed rig, then the
// eyelids and the inside of the mouth are painted over it. The undeformed cut-out is drawn first, so the thin seams between
// warped triangles never show through. Canvas 2D is GPU-accelerated in Chromium and fast enough on an integrated graphics chip.
import { shapes, warp } from "./warp";
import type { Rig } from "./rig";
import type { AvatarParams } from "./params";
import type { AvatarExtras } from "./animator";
import type { Pt } from "./geometry";

export type Source = CanvasImageSource;

/** Affine matrix that maps the source triangle onto the destination triangle (canvas transform order a..f), or null if degenerate. */
export function triangleMatrix(s: number[], d: number[]): [number, number, number, number, number, number] | null {
  const [x0, y0, x1, y1, x2, y2] = s;
  const [u0, v0, u1, v1, u2, v2] = d;
  const det = x0 * (y1 - y2) + x1 * (y2 - y0) + x2 * (y0 - y1);
  if (Math.abs(det) < 1e-6) return null;
  const a = (u0 * (y1 - y2) + u1 * (y2 - y0) + u2 * (y0 - y1)) / det;
  const b = (v0 * (y1 - y2) + v1 * (y2 - y0) + v2 * (y0 - y1)) / det;
  const c = (u0 * (x2 - x1) + u1 * (x0 - x2) + u2 * (x1 - x0)) / det;
  const dd = (v0 * (x2 - x1) + v1 * (x0 - x2) + v2 * (x1 - x0)) / det;
  const e = (u0 * (x1 * y2 - x2 * y1) + u1 * (x2 * y0 - x0 * y2) + u2 * (x0 * y1 - x1 * y0)) / det;
  const f = (v0 * (x1 * y2 - x2 * y1) + v1 * (x2 * y0 - x0 * y2) + v2 * (x0 * y1 - x1 * y0)) / det;
  return [a, b, c, dd, e, f];
}

export class AvatarRenderer {
  private ctx: CanvasRenderingContext2D;
  private pos: Float32Array;
  private k = 1;
  private dpr = 1;

  constructor(private canvas: HTMLCanvasElement, private image: Source, private rig: Rig) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No 2D canvas available.");
    this.ctx = ctx;
    this.pos = new Float32Array(rig.points.length * 2);
  }

  /** Canvas height for a given width, keeping the cut-out's proportions. */
  static heightFor(rig: Rig, width: number): number {
    return Math.round((width * rig.height) / rig.width);
  }

  resize(widthCss: number, dpr = 1): void {
    this.dpr = dpr;
    this.k = widthCss / this.rig.width;
    this.canvas.width = Math.round(widthCss * dpr);
    this.canvas.height = Math.round(AvatarRenderer.heightFor(this.rig, widthCss) * dpr);
    this.canvas.style.width = `${widthCss}px`;
    this.canvas.style.height = `${AvatarRenderer.heightFor(this.rig, widthCss)}px`;
  }

  draw(p: AvatarParams, ex?: Pick<AvatarExtras, "float">): void {
    const { ctx, rig } = this;
    const pos = warp(rig, p, this.pos);
    const sh = shapes(rig, pos, p);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const s = this.k * this.dpr;
    const lean = 1 + p.lean * 0.035;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    // pivot at the base of the head: roll, lean and breathing all happen around the neck
    const px = rig.meta.cx;
    const py = rig.meta.chinY;
    // a little room is left at the top (the head is drawn 3.5% smaller from the bottom edge) so the float never cuts it off
    ctx.translate(0, (ex?.float ?? 0) * rig.width);
    ctx.translate(px, rig.height);
    ctx.scale(0.965, 0.965);
    ctx.translate(-px, -rig.height);
    ctx.translate(px, py);
    ctx.rotate((p.roll * Math.PI) / 180);
    ctx.scale(lean, lean * (1 + p.breath * 0.004));
    ctx.translate(-px, -py);

    ctx.drawImage(this.image, 0, 0, rig.width, rig.height);

    const T = rig.triangles;
    const P = rig.points;
    const sx = new Array<number>(6);
    const dxy = new Array<number>(6);
    for (let t = 0; t < T.length; t += 3) {
      const ia = T[t];
      const ib = T[t + 1];
      const ic = T[t + 2];
      let moved = 0;
      for (const i of [ia, ib, ic]) moved = Math.max(moved, Math.abs(pos[i * 2] - P[i].x), Math.abs(pos[i * 2 + 1] - P[i].y));
      if (moved < 0.2) continue;
      sx[0] = P[ia].x; sx[1] = P[ia].y; sx[2] = P[ib].x; sx[3] = P[ib].y; sx[4] = P[ic].x; sx[5] = P[ic].y;
      dxy[0] = pos[ia * 2]; dxy[1] = pos[ia * 2 + 1]; dxy[2] = pos[ib * 2]; dxy[3] = pos[ib * 2 + 1]; dxy[4] = pos[ic * 2]; dxy[5] = pos[ic * 2 + 1];
      const m = triangleMatrix(sx, dxy);
      if (!m) continue;
      // grow the clip a little so neighbouring triangles overlap instead of leaving hairline gaps
      const cx = (dxy[0] + dxy[2] + dxy[4]) / 3;
      const cy = (dxy[1] + dxy[3] + dxy[5]) / 3;
      ctx.save();
      ctx.beginPath();
      for (let v = 0; v < 3; v++) {
        const x = dxy[v * 2];
        const y = dxy[v * 2 + 1];
        const len = Math.hypot(x - cx, y - cy) || 1;
        const gx = x + ((x - cx) / len) * 0.9;
        const gy = y + ((y - cy) / len) * 0.9;
        if (v === 0) ctx.moveTo(gx, gy);
        else ctx.lineTo(gx, gy);
      }
      ctx.closePath();
      ctx.clip();
      ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
      ctx.drawImage(this.image, 0, 0, rig.width, rig.height);
      ctx.restore();
    }

    this.paintShapes(sh, rig, p);
  }

  private path(pts: Pt[]): void {
    const ctx = this.ctx;
    ctx.beginPath();
    pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
    ctx.closePath();
  }

  private paintShapes(sh: ReturnType<typeof shapes>, rig: Rig, _p: AvatarParams): void {
    const ctx = this.ctx;
    for (const lid of sh.lids) {
      ctx.save();
      ctx.globalAlpha = lid.alpha;
      ctx.fillStyle = `rgb(${lid.skin[0]},${lid.skin[1]},${lid.skin[2]})`;
      this.path(lid.area);
      ctx.fill();
      ctx.strokeStyle = "rgba(38,24,20,0.8)";
      ctx.lineWidth = Math.max(1, rig.meta.eyeW * 0.045);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      lid.lash.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
      ctx.stroke();
      ctx.restore();
    }
    const m = sh.mouth;
    if (m) {
      ctx.save();
      ctx.globalAlpha = m.alpha;
      this.path(m.outline);
      ctx.clip();
      const g = ctx.createLinearGradient(0, m.upperY, 0, m.lowerY);
      g.addColorStop(0, "#3a1218");
      g.addColorStop(1, "#1b0709");
      ctx.fillStyle = g;
      ctx.fillRect(m.midX - rig.meta.mouthW, m.upperY - 2, rig.meta.mouthW * 2, m.lowerY - m.upperY + 4);
      const gap = m.lowerY - m.upperY;
      if (gap > rig.meta.faceH * 0.02) {
        ctx.fillStyle = "rgba(244,238,230,0.96)"; // upper teeth
        ctx.fillRect(m.midX - rig.meta.mouthW, m.upperY - 1, rig.meta.mouthW * 2, Math.min(gap * 0.4, rig.meta.faceH * 0.035));
        const lip = rig.lip;
        ctx.fillStyle = `rgb(${Math.round(lip[0] * 0.85)},${Math.round(lip[1] * 0.55)},${Math.round(lip[2] * 0.6)})`; // tongue, tinted from the lips
        ctx.beginPath();
        ctx.ellipse(m.midX, m.lowerY - gap * 0.18, rig.meta.mouthW * 0.17, gap * 0.26, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
