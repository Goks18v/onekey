// Moves the rig's points for a set of face parameters (the mesh deformation), and works out the shapes the renderer paints on
// top of the photo for closing eyelids and an open mouth. Pure: positions in, positions out.
import { clamp, lerp, smoothstep, type Pt } from "./geometry";
import type { Rig, Role, RigPoint } from "./rig";
import type { AvatarParams } from "./params";

/** How much of the head-turn parallax each part of the face gets: the nose moves most, the outline hardly at all. */
const DEPTH: Record<Role, number> = {
  ring: 0, "oval-top": 0.1, "oval-side": 0.15, "oval-jaw": 0.25, forehead: 0.3, brow: 0.55, cheek: 0.5, "eye-up": 0.65, "eye-low": 0.65,
  "eye-corner": 0.65, iris: 0.65, nose: 1, "mouth-up": 0.75, "mouth-low": 0.75, "mouth-corner": 0.75, "in-up": 0.75, "in-low": 0.75, "in-corner": 0.75,
};

/** The y of the lower eyelid contour at a given x (linear between its points). */
function lowerLidY(rig: Rig, eye: 0 | 1, x: number): number {
  const e = rig.eyes[eye];
  const pts = [e.outer, ...e.low, e.inner].map((i) => rig.points[i]).sort((a, b) => a.x - b.x);
  if (x <= pts[0].x) return pts[0].y;
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i].x) return lerp(pts[i - 1].y, pts[i].y, (x - pts[i - 1].x) / Math.max(1e-6, pts[i].x - pts[i - 1].x));
  }
  return pts[pts.length - 1].y;
}

export function warp(rig: Rig, p: AvatarParams, out: Float32Array = new Float32Array(rig.points.length * 2)): Float32Array {
  const m = rig.meta;
  const fh = m.faceH;
  const fw = m.faceW;
  const mw = m.mouthW;
  const jaw = p.mouthOpen * 0.17 * fh;
  const sm = p.smile;
  const yaw = p.yaw / 12;
  const pitch = p.pitch / 10;
  const eyeOf = new Map<number, 0 | 1>();
  rig.eyes.forEach((e, k) => [...e.up, ...e.low, e.outer, e.inner, ...e.iris].forEach((i) => eyeOf.set(i, k as 0 | 1)));
  for (let i = 0; i < rig.points.length; i++) {
    const pt: RigPoint = rig.points[i];
    let dx = 0;
    let dy = 0;
    const tx = clamp((pt.x - m.cx) / (mw / 2), -1.3, 1.3);
    const edge = tx * tx; // 0 in the middle of the mouth, ~1 at the corners
    switch (pt.role) {
      case "oval-jaw": {
        const w = clamp((pt.y - m.mouthY) / Math.max(1, m.chinY - m.mouthY), 0, 1);
        const across = Math.cos(clamp(Math.abs(pt.x - m.cx) / (fw / 2), 0, 1) * (Math.PI / 2)); // the chin drops most, the jaw hinges at the sides
        dy += jaw * 0.58 * Math.pow(w, 1.4) * Math.pow(across, 0.7);
        break;
      }
      case "cheek":
        dy += jaw * 0.12 - sm * 0.018 * fh;
        dx += pt.side * sm * 0.01 * fw;
        break;
      case "forehead":
      case "oval-top":
        dy -= p.brow * 0.008 * fh;
        break;
      case "brow":
        dy -= p.brow * 0.045 * fh;
        break;
      case "eye-up": {
        const e = eyeOf.get(i) ?? 0;
        dy += (lowerLidY(rig, e, pt.x) - pt.y) * clamp(p.blink, 0, 1) * 0.95;
        dy -= p.brow * 0.012 * fh;
        break;
      }
      case "eye-low":
        dy -= p.blink * 0.012 * fh + sm * 0.007 * fh;
        break;
      case "iris":
        dx += p.lookX * 0.24 * m.eyeW;
        dy += p.lookY * 0.1 * m.eyeW;
        break;
      case "mouth-up":
      case "in-up":
        dy += -sm * 0.022 * fh * edge - p.mouthOpen * 0.006 * fh;
        dx += Math.sign(tx) * sm * 0.02 * mw * edge;
        break;
      case "mouth-low":
      case "in-low":
        dy += jaw * (pt.role === "in-low" ? 0.95 : 0.9) * (1 - 0.6 * Math.min(1, edge)) - sm * 0.022 * fh * edge;
        dx += Math.sign(tx) * sm * 0.02 * mw * edge;
        break;
      case "mouth-corner":
      case "in-corner":
        dy += jaw * 0.26 - sm * 0.045 * fh;
        dx += pt.side * (sm * 0.035 - p.mouthOpen * 0.05) * mw;
        break;
      default:
        break;
    }
    const d = DEPTH[pt.role];
    dx += yaw * 0.045 * fw * d;
    dy += pitch * 0.035 * fh * d;
    out[i * 2] = pt.x + dx;
    out[i * 2 + 1] = pt.y + dy;
  }
  return out;
}

export interface Shapes {
  /** the open mouth: the inside outline (deformed inner lip points), or null while it is closed */
  mouth: { outline: Pt[]; alpha: number; upperY: number; lowerY: number; midX: number } | null;
  /** closing eyelids: skin-coloured area between the deformed upper lid and the lower contour, and the lash line */
  lids: { area: Pt[]; lash: Pt[]; alpha: number; skin: [number, number, number] }[];
}

const at = (pos: Float32Array, i: number): Pt => ({ x: pos[i * 2], y: pos[i * 2 + 1] });

export function shapes(rig: Rig, pos: Float32Array, p: AvatarParams): Shapes {
  const mo = smoothstep((p.mouthOpen - 0.03) / 0.1);
  let mouth: Shapes["mouth"] = null;
  if (mo > 0.01) {
    const mt = rig.mouth;
    const upper = [mt.inCornerA, ...mt.inUp, mt.inCornerB].map((i) => at(pos, i));
    const lower = [...mt.inLow].reverse().map((i) => at(pos, i));
    const outline = [...upper, ...lower];
    mouth = { outline, alpha: mo, upperY: Math.min(...upper.map((q) => q.y)), lowerY: Math.max(...lower.map((q) => q.y)), midX: at(pos, mt.inUp[1]).x };
  }
  const lids: Shapes["lids"] = [];
  const a = smoothstep((p.blink - 0.72) / 0.22);
  if (a > 0.01) {
    rig.eyes.forEach((e, k) => {
      const up = [e.outer, ...e.up, e.inner].map((i) => at(pos, i));
      const low = [e.inner, ...[...e.low].reverse(), e.outer].map((i) => at(pos, i));
      lids.push({ area: [...up, ...low], lash: up, alpha: a, skin: rig.lidSkin[k] });
    });
  }
  return { mouth, lids };
}
