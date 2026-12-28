// What makes one caricature different from another: colours and a few proportions. The default characters have fixed looks;
// a photo caricature gets its look from the photo (skin, hair, eyes, glasses, face shape), nothing else of the photo is kept.
import { clamp } from "./geometry";
import type { Rig } from "./rig";
import type { BotColor } from "./bot";

export type RGB = [number, number, number];
export type HairStyle = "short" | "long" | "curly" | "bun" | "bald";

export interface Look {
  skin: RGB;
  hair: RGB;
  eye: RGB;
  hairStyle: HairStyle;
  glasses: boolean;
  /** 1 = an average width head; wider or narrower */
  faceW: number;
  /** 0 round chin .. 1 pointed chin */
  chin: number;
  /** distance between the eyes, in drawing units (about 48) */
  eyeGap: number;
  /** 1 = an average mouth width */
  mouthW: number;
  shirt: RGB;
  accent: RGB;
  /** a small headset (the default characters wear one) */
  headset: boolean;
}

export const css = (c: RGB, a = 1): string => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
/** darker (f < 1) or lighter (f > 1), keeping the hue */
export const shade = (c: RGB, f: number): RGB => (f <= 1 ? [c[0] * f, c[1] * f, c[2] * f] : [c[0] + (255 - c[0]) * (f - 1), c[1] + (255 - c[1]) * (f - 1), c[2] + (255 - c[2]) * (f - 1)]);
export const mixRgb = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const luma = (c: RGB) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
const dist = (a: RGB, b: RGB) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const SHIRTS: Record<BotColor, { shirt: RGB; accent: RGB }> = {
  blue: { shirt: [58, 118, 232], accent: [90, 169, 255] },
  graphite: { shirt: [72, 76, 88], accent: [226, 230, 240] },
  mint: { shirt: [38, 168, 140], accent: [95, 239, 198] },
  violet: { shirt: [124, 92, 214], accent: [180, 140, 255] },
  rose: { shirt: [214, 92, 138], accent: [255, 143, 180] },
  sunset: { shirt: [226, 130, 56], accent: [255, 163, 90] },
  ocean: { shirt: [36, 150, 178], accent: [79, 216, 240] },
  gold: { shirt: [188, 150, 44], accent: [242, 207, 102] },
};

/** The default characters: friendly, different enough to tell apart, wearing a headset. */
export function defaultLook(color: BotColor = "blue"): Look {
  const c = SHIRTS[color] ?? SHIRTS.blue;
  const base = { ...c, glasses: false, headset: true, faceW: 1.04, chin: 0.25, eyeGap: 50, mouthW: 1 };
  if (color === "graphite") return { ...base, skin: [196, 140, 100], hair: [34, 28, 30], eye: [74, 46, 30], hairStyle: "curly", glasses: true };
  if (color === "mint") return { ...base, skin: [247, 214, 190], hair: [150, 72, 40], eye: [46, 110, 100], hairStyle: "long", chin: 0.4 };
  return { ...base, skin: [240, 192, 156], hair: [62, 42, 34], eye: [60, 90, 150], hairStyle: "short" };
}

export type Pixel = [number, number, number, number];

/** Reads the look out of a head cut-out: `px(x, y)` gives r, g, b, a in the cut-out's own pixels. Pure, so it is tested with a synthetic face. */
export function deriveLook(rig: Rig, px: (x: number, y: number) => Pixel, color: BotColor = "blue"): Look {
  const m = rig.meta;
  const dflt = defaultLook(color);
  const avg = (pts: [number, number][], need = 1): { c: RGB; n: number; sd: number } | null => {
    const got: RGB[] = [];
    for (const [x, y] of pts) {
      if (x < 0 || y < 0 || x >= rig.width || y >= rig.height) continue;
      const p = px(Math.round(x), Math.round(y));
      if (p[3] > 200) got.push([p[0], p[1], p[2]]);
    }
    if (got.length < need) return null;
    const c: RGB = [0, 1, 2].map((i) => got.reduce((s, g) => s + g[i], 0) / got.length) as RGB;
    const l = luma(c);
    const sd = Math.sqrt(got.reduce((s, g) => s + (luma(g) - l) ** 2, 0) / got.length);
    return { c, n: got.length, sd };
  };

  // skin: from the rig, kept inside a sensible brightness range
  let skin = rig.skin;
  const sl = luma(skin);
  if (sl > 238) skin = shade(skin, 238 / sl);
  if (sl < 70) skin = shade(skin, 1 + (70 - sl) / 150);

  // eyes: the iris, never so dark that the cartoon eye looks empty
  const irisPts = rig.eyes.flatMap((e) => [e.iris[0], ...e.iris.slice(1)].map((i) => [rig.points[i].x, rig.points[i].y] as [number, number]));
  const iris = avg(irisPts, 3);
  let eye = iris ? iris.c : dflt.eye;
  const el = luma(eye);
  if (el < 62) eye = [eye[0] + (62 - el) * 0.9, eye[1] + (62 - el) * 0.7, eye[2] + (62 - el) * 0.5];

  // hair: the band above the hairline, and what is beside the cheeks
  const above: [number, number][] = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) above.push([m.cx + (i - 2.5) * 0.1 * m.faceW, m.topY - (0.04 + 0.07 * j) * m.faceH]);
  const top = avg(above, 4);
  let hair = dflt.hair;
  let hairStyle: Look["hairStyle"] = "bald";
  if (top && dist(top.c, skin) > 42) {
    hair = top.c;
    hairStyle = top.sd > 38 ? "curly" : "short";
    const side: [number, number][] = [];
    for (const sx of [-1, 1]) for (let j = 0; j < 4; j++) side.push([m.cx + sx * m.faceW * 0.56, m.mouthY - m.faceH * (0.02 + 0.05 * j)]);
    const beside = avg(side, 3);
    if (beside && dist(beside.c, hair) < 55 && dist(beside.c, skin) > 60) hairStyle = "long";
    const hl = luma(hair);
    if (hl < 24) hair = [24, 22, 26]; // pure black reads as a hole; keep it a deep charcoal
  } else if (top) {
    hair = shade(skin, 0.5);
  }

  // glasses: a dark ring just under both eyes, darker than the skin there
  let glasses = false;
  const rings = rig.eyes.map((e) => {
    const cx = rig.points[e.iris[0]].x;
    const cy = rig.points[e.iris[0]].y;
    const r = m.eyeW * 0.78;
    const pts: [number, number][] = [];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      pts.push([cx + Math.cos(a) * r * 1.15, cy + Math.sin(a) * r]);
    }
    const dark = pts.filter(([x, y]) => {
      const p = px(Math.round(x), Math.round(y));
      return p[3] > 200 && luma([p[0], p[1], p[2]]) < luma(skin) - 45;
    }).length;
    return dark;
  });
  if (rings[0] >= 6 && rings[1] >= 6) glasses = true;

  // proportions, exaggerated a little: that is what makes it a caricature
  const ratio = m.faceW / m.faceH;
  const faceW = clamp(1 + (ratio - 0.78) * 2.2, 0.86, 1.18);
  const jaw = rig.points.filter((p) => p.role === "oval-jaw" || p.role === "oval-side").filter((p) => p.y > m.mouthY);
  let chin = dflt.chin;
  if (jaw.length >= 4) {
    const jw = Math.max(...jaw.map((p) => p.x)) - Math.min(...jaw.map((p) => p.x));
    chin = clamp((0.86 - jw / m.faceW) * 2.2, 0, 1);
  }
  const eyeCentres = rig.eyes.map((e) => rig.points[e.iris[0]].x);
  const gap = Math.abs(eyeCentres[0] - eyeCentres[1]) / m.faceW; // about 0.40
  const eyeGap = clamp(48 * (1 + (gap - 0.4) * 2.5), 40, 58);
  const mouthW = clamp(1 + (m.mouthW / m.faceW - 0.38) * 2.2, 0.8, 1.3);

  return { ...(SHIRTS[color] ?? SHIRTS.blue), skin, hair, eye, hairStyle, glasses, faceW, chin, eyeGap, mouthW, headset: false };
}
