// From face landmarks (in photo pixels) to a coarse animation rig: a head cut-out outline, ~100 key points with roles,
// and a Delaunay triangulation over them. The rig lives in the cut-out's own pixel space.
import { CHEEK, EYE, FACE_OVAL, FOREHEAD, BROW, MOUTH, NOSE, REQUIRED } from "./landmarks";
import { clamp, convexHull, delaunay, pointInPolygon, polygonArea, resampleClosed, smoothstep, triangleArea, type Pt } from "./geometry";

export type Role =
  | "ring" | "oval-top" | "oval-side" | "oval-jaw" | "brow" | "eye-up" | "eye-low" | "eye-corner" | "iris" | "nose" | "cheek"
  | "mouth-up" | "mouth-low" | "mouth-corner" | "in-up" | "in-low" | "in-corner" | "forehead";

export interface RigPoint extends Pt {
  role: Role;
  /** -1 = left side of the picture, +1 = right, 0 = middle */
  side: -1 | 0 | 1;
}

export interface EyeRig {
  up: number[];
  low: number[];
  outer: number;
  inner: number;
  /** centre first, then four points around it */
  iris: number[];
}

export interface Rig {
  version: 1;
  width: number;
  height: number;
  points: RigPoint[];
  triangles: number[];
  mouth: { up: number[]; low: number[]; inUp: number[]; inLow: number[]; cornerA: number; cornerB: number; inCornerA: number; inCornerB: number };
  eyes: [EyeRig, EyeRig];
  meta: { faceW: number; faceH: number; cx: number; cy: number; topY: number; chinY: number; mouthY: number; mouthW: number; eyeW: number };
  headPolygon: Pt[];
  skin: [number, number, number];
  lip: [number, number, number];
  /** skin colour just above each eye, used to paint a closing eyelid */
  lidSkin: [[number, number, number], [number, number, number]];
}

export interface RigResult {
  rig: Rig;
  /** where the cut-out was taken from, in photo pixels, and the scale applied (cut-out px = (photo px - crop) * scale) */
  crop: { x: number; y: number; w: number; h: number };
  scale: number;
}

export type Sampler = (x: number, y: number, radius: number) => [number, number, number];

export const MAX_CUTOUT_WIDTH = 480;
const RING_POINTS = 24;

/** The head outline: the face oval grown sideways a little, upward by about a third of the face (hair), and a bit downward. */
export function headOutline(oval: Pt[]): Pt[] {
  const xs = oval.map((p) => p.x);
  const ys = oval.map((p) => p.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const faceH = Math.max(...ys) - Math.min(...ys);
  const faceW = Math.max(...xs) - Math.min(...xs);
  const grown = oval.map((p) => {
    const up = clamp((cy - p.y) / (faceH / 2), 0, 1);
    const down = clamp((p.y - cy) / (faceH / 2), 0, 1);
    return {
      x: cx + (p.x - cx) * (1.1 + 0.05 * up),
      y: p.y - 0.3 * faceH * smoothstep(up) + 0.09 * faceH * smoothstep(down),
    };
  });
  // Extra points above the head so the hairline is rounded rather than flat.
  const top = Math.min(...grown.map((p) => p.y));
  grown.push({ x: cx - faceW * 0.3, y: top - 0.02 * faceH }, { x: cx + faceW * 0.3, y: top - 0.02 * faceH });
  return convexHull(grown);
}

function average(a: [number, number, number][]): [number, number, number] {
  const n = Math.max(1, a.length);
  return [Math.round(a.reduce((s, c) => s + c[0], 0) / n), Math.round(a.reduce((s, c) => s + c[1], 0) / n), Math.round(a.reduce((s, c) => s + c[2], 0) / n)];
}

export function deriveRig(landmarks: (Pt | undefined)[], _photoW?: number, _photoH?: number, sample?: Sampler): RigResult {
  const missing = REQUIRED.filter((i) => !landmarks[i]);
  if (missing.length) throw new Error(`The face detection is incomplete (${missing.length} points missing).`);
  const L = (i: number): Pt => landmarks[i] as Pt;
  const color = sample ?? (() => [200, 160, 140] as [number, number, number]);

  const oval = FACE_OVAL.map(L);
  const outline = headOutline(oval);
  const ring = resampleClosed(outline, RING_POINTS);
  const bx = outline.map((p) => p.x);
  const by = outline.map((p) => p.y);
  const margin = 0.04 * (Math.max(...bx) - Math.min(...bx));
  const crop = { x: Math.min(...bx) - margin, y: Math.min(...by) - margin, w: Math.max(...bx) - Math.min(...bx) + 2 * margin, h: Math.max(...by) - Math.min(...by) + 2 * margin };
  const scale = Math.min(1, MAX_CUTOUT_WIDTH / crop.w);
  const T = (p: Pt): Pt => ({ x: (p.x - crop.x) * scale, y: (p.y - crop.y) * scale });

  const points: RigPoint[] = [];
  const add = (p: Pt, role: Role, side: -1 | 0 | 1 = 0): number => {
    const q = T(p);
    points.push({ x: q.x, y: q.y, role, side });
    return points.length - 1;
  };
  const faceYs = oval.map((p) => p.y);
  const faceXs = oval.map((p) => p.x);
  const topY = Math.min(...faceYs);
  const chinY = Math.max(...faceYs);
  const cx = (Math.min(...faceXs) + Math.max(...faceXs)) / 2;
  const cy = (topY + chinY) / 2;
  const faceH = chinY - topY;
  const faceW = Math.max(...faceXs) - Math.min(...faceXs);

  FACE_OVAL.forEach((idx, k) => {
    if (k % 2) return;
    const p = L(idx);
    const role: Role = p.y < cy - faceH * 0.2 ? "oval-top" : p.y > cy + faceH * 0.15 ? "oval-jaw" : "oval-side";
    add(p, role, p.x < cx ? -1 : 1);
  });
  const eyeRig = (e: typeof EYE.A | typeof EYE.B, side: -1 | 1): EyeRig => ({
    up: e.up.map((i) => add(L(i), "eye-up", side)),
    low: e.low.map((i) => add(L(i), "eye-low", side)),
    outer: add(L(e.outer), "eye-corner", side),
    inner: add(L(e.inner), "eye-corner", side),
    iris: e.iris.map((i) => add(L(i), "iris", side)),
  });
  const eyes: [EyeRig, EyeRig] = [eyeRig(EYE.A, -1), eyeRig(EYE.B, 1)];
  BROW.A.forEach((i) => add(L(i), "brow", -1));
  BROW.B.forEach((i) => add(L(i), "brow", 1));
  const mouth = {
    up: MOUTH.up.map((i) => add(L(i), "mouth-up", 0)),
    low: MOUTH.low.map((i) => add(L(i), "mouth-low", 0)),
    inUp: MOUTH.innerUp.map((i) => add(L(i), "in-up", 0)),
    inLow: MOUTH.innerLow.map((i) => add(L(i), "in-low", 0)),
    cornerA: add(L(MOUTH.cornerA), "mouth-corner", -1),
    cornerB: add(L(MOUTH.cornerB), "mouth-corner", 1),
    inCornerA: add(L(MOUTH.innerCornerA), "in-corner", -1),
    inCornerB: add(L(MOUTH.innerCornerB), "in-corner", 1),
  };
  NOSE.forEach((i) => add(L(i), "nose", 0));
  CHEEK.A.forEach((i) => add(L(i), "cheek", -1));
  CHEEK.B.forEach((i) => add(L(i), "cheek", 1));
  FOREHEAD.forEach((i) => add(L(i), "forehead", 0));
  ring.forEach((p) => add(p, "ring", 0));

  const polygon = outline.map(T);
  const tris: number[] = [];
  const raw = delaunay(points);
  for (let i = 0; i < raw.length; i += 3) {
    const a = points[raw[i]];
    const b = points[raw[i + 1]];
    const c = points[raw[i + 2]];
    if (triangleArea(a, b, c) < 0.5) continue;
    if (!pointInPolygon({ x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 }, polygon)) continue;
    tris.push(raw[i], raw[i + 1], raw[i + 2]);
  }

  const mouthY = (L(MOUTH.innerUp[1]).y + L(MOUTH.innerLow[1]).y) / 2;
  const mouthW = Math.hypot(L(MOUTH.cornerB).x - L(MOUTH.cornerA).x, L(MOUTH.cornerB).y - L(MOUTH.cornerA).y);
  const eyeW = Math.hypot(L(EYE.A.outer).x - L(EYE.A.inner).x, L(EYE.A.outer).y - L(EYE.A.inner).y);
  const skinSpots = [CHEEK.A[0], CHEEK.B[0]].map((i) => color(L(i).x, L(i).y, Math.max(3, faceW * 0.02)));
  const lidSkin = ([EYE.A, EYE.B] as const).map((e) => {
    const up = L(e.up[2]);
    const brow = L(e === EYE.A ? BROW.A[1] : BROW.B[1]);
    return color((up.x + brow.x) / 2, (up.y + brow.y) / 2, Math.max(2, faceW * 0.012));
  }) as [[number, number, number], [number, number, number]];
  const lip = color(L(MOUTH.up[2]).x, (L(MOUTH.up[2]).y + L(MOUTH.innerUp[1]).y) / 2, Math.max(2, faceW * 0.01));

  const sc = (v: number) => v * scale;
  return {
    rig: {
      version: 1,
      width: Math.ceil(crop.w * scale),
      height: Math.ceil(crop.h * scale),
      points,
      triangles: tris,
      mouth,
      eyes,
      meta: { faceW: sc(faceW), faceH: sc(faceH), cx: T({ x: cx, y: cy }).x, cy: T({ x: cx, y: cy }).y, topY: T({ x: 0, y: topY }).y, chinY: T({ x: 0, y: chinY }).y, mouthY: T({ x: 0, y: mouthY }).y, mouthW: sc(mouthW), eyeW: sc(eyeW) },
      headPolygon: polygon,
      skin: average(skinSpots),
      lip,
      lidSkin,
    },
    crop,
    scale,
  };
}

/** Sanity numbers for tests and for rejecting a broken rig before it is saved. */
export function rigProblems(rig: Rig): string[] {
  const out: string[] = [];
  if (rig.points.length < 60) out.push("too few points");
  if (rig.triangles.length < 3 * 80) out.push("too few triangles");
  if (rig.points.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) out.push("non-finite point");
  if (rig.triangles.some((i) => i < 0 || i >= rig.points.length)) out.push("triangle index out of range");
  const hull = polygonArea(rig.headPolygon);
  let covered = 0;
  for (let i = 0; i < rig.triangles.length; i += 3) covered += triangleArea(rig.points[rig.triangles[i]], rig.points[rig.triangles[i + 1]], rig.points[rig.triangles[i + 2]]);
  if (covered < 0.85 * hull) out.push("the triangles do not cover the head");
  return out;
}
