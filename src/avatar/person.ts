// "Clean cut-out": MediaPipe's selfie segmenter (Apache-2.0, 250 KB, runs on this PC) finds the person in the photo, and everything
// that is not the person (hair and shoulders stay) becomes transparent, like the default characters.
import { contentBox, fitWidth } from "./chroma";
import type { CropBox } from "./anime";

export interface PersonMask {
  w: number;
  h: number;
  /** 0..1 per pixel: how sure it is that the pixel belongs to the person */
  data: Float32Array;
}

/** The models differ in which way round the single mask is. The face is surely the person: if the mask is low there, flip it. */
export function orientMask(mask: PersonMask, probes: { x: number; y: number }[]): PersonMask {
  if (!probes.length) return mask;
  let sum = 0;
  for (const p of probes) {
    const x = Math.max(0, Math.min(mask.w - 1, Math.round(p.x * mask.w)));
    const y = Math.max(0, Math.min(mask.h - 1, Math.round(p.y * mask.h)));
    sum += mask.data[y * mask.w + x];
  }
  if (sum / probes.length >= 0.5) return mask;
  return { ...mask, data: mask.data.map((v) => 1 - v) };
}

/** Edge of the cut-out: below `lo` is gone, above `hi` is solid, in between fades (a soft, clean outline instead of a jagged one). */
export function refine(alpha: number, lo = 0.4, hi = 0.7): number {
  const t = Math.max(0, Math.min(1, (alpha - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

/** The cut-out ends at the bottom of the crop: fade the last part out so it does not stop in a hard line. */
export function bottomFade(y: number, h: number, from = 0.84): number {
  const t = (y / h - from) / (1 - from);
  return t <= 0 ? 1 : Math.max(0, 1 - t);
}

/** Runs the segmenter on the photo. */
export async function segmentPerson(photo: HTMLCanvasElement): Promise<PersonMask> {
  const { FilesetResolver, ImageSegmenter } = await import("@mediapipe/tasks-vision");
  const files = await FilesetResolver.forVisionTasks("./mediapipe/wasm");
  const make = (delegate: "GPU" | "CPU") => ImageSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: "./models/selfie_segmenter.tflite", delegate }, runningMode: "IMAGE", outputConfidenceMasks: true, outputCategoryMask: false });
  let seg;
  try {
    seg = await make("GPU");
  } catch {
    seg = await make("CPU");
  }
  try {
    const r = seg.segment(photo);
    const m = r.confidenceMasks?.[0];
    if (!m) throw new Error("The cut-out model gave no result.");
    const out: PersonMask = { w: m.width, h: m.height, data: new Float32Array(m.getAsFloat32Array()) };
    r.close();
    return out;
  } finally {
    seg.close();
  }
}

/**
 * The painted square with everything but the person made transparent, trimmed to the character with a small margin.
 * `box` is the part of the photo that was painted; the mask is of the whole photo.
 */
export function cutOutPortrait(painted: HTMLCanvasElement, mask: PersonMask, photoW: number, photoH: number, box: CropBox, maxWidth = 640): { canvas: HTMLCanvasElement; /** a point of the painted picture (0..1) -> pixels of the cut-out */ toCanvas: (p: { x: number; y: number }) => { x: number; y: number } } {
  const S = painted.width;
  // the mask as a picture the size of the photo, so the browser maps it into the crop smoothly
  const mc = document.createElement("canvas");
  mc.width = mask.w;
  mc.height = mask.h;
  const mg = mc.getContext("2d")!;
  const img = mg.createImageData(mask.w, mask.h);
  for (let i = 0; i < mask.data.length; i++) img.data[i * 4 + 3] = Math.round(mask.data[i] * 255);
  mg.putImageData(img, 0, 0);
  const cm = document.createElement("canvas");
  cm.width = cm.height = S;
  const cg = cm.getContext("2d", { willReadFrequently: true })!;
  cg.imageSmoothingQuality = "high";
  const kx = mask.w / photoW;
  const ky = mask.h / photoH;
  const sx = Math.max(0, box.x);
  const sy = Math.max(0, box.y);
  const ex = Math.min(photoW, box.x + box.side);
  const ey = Math.min(photoH, box.y + box.side);
  if (ex > sx && ey > sy) {
    const k = S / box.side;
    cg.drawImage(mc, sx * kx, sy * ky, (ex - sx) * kx, (ey - sy) * ky, (sx - box.x) * k, (sy - box.y) * k, (ex - sx) * k, (ey - sy) * k);
  }
  const a = cg.getImageData(0, 0, S, S);
  const og = painted.getContext("2d", { willReadFrequently: true })!;
  const p = og.getImageData(0, 0, S, S);
  for (let y = 0; y < S; y++) {
    const fade = bottomFade(y, S);
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4;
      p.data[i + 3] = Math.round(refine(a.data[i + 3] / 255) * fade * 255);
    }
  }
  const full = document.createElement("canvas");
  full.width = full.height = S;
  full.getContext("2d")!.putImageData(p, 0, 0);
  const found = contentBox(p.data, S, S);
  if (!found) throw new Error("I could not find you in the photo. Try a photo where your head and shoulders are clear.");
  const m = Math.round(S * 0.02);
  const bx = Math.max(0, found.x - m);
  const by = Math.max(0, found.y - m);
  const bw = Math.min(S, found.x + found.w + m) - bx;
  const bh = Math.min(S, found.y + found.h + m) - by;
  const size = fitWidth({ x: bx, y: by, w: bw, h: bh }, maxWidth);
  const out = document.createElement("canvas");
  out.width = size.w;
  out.height = size.h;
  const o = out.getContext("2d")!;
  o.imageSmoothingQuality = "high";
  o.drawImage(full, bx, by, bw, bh, 0, 0, size.w, size.h);
  const sx2 = size.w / bw;
  const sy2 = size.h / bh;
  return { canvas: out, toCanvas: (p) => ({ x: (p.x * S - bx) * sx2, y: (p.y * S - by) * sy2 }) };
}
