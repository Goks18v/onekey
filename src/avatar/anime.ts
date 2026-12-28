// "AI anime (offline, free)": the face crop is painted by AnimeGANv2 on this PC (the backend runs the model; nothing leaves the
// computer). The painted face keeps the photo's geometry, so the photo's landmarks (or, when the detector finds a face in the painted
// picture, those) drive the same animated rig as every other photo style.
import type { Pt } from "./geometry";
import { FACE_OVAL } from "./landmarks";

export const ANIME_SIDE = 512;

export interface CropBox {
  x: number;
  y: number;
  side: number;
}

/**
 * The square part of the photo that is painted: the face with room for hair above and a little neck below, the way the model's training
 * faces were framed. It may reach beyond the photo's edge; the part outside is filled with the picture's own background colour.
 */
export function animeCropBox(px: (Pt | undefined)[]): CropBox {
  const oval = FACE_OVAL.map((i) => px[i]).filter(Boolean) as Pt[];
  if (oval.length < 12) throw new Error("No face to paint.");
  const x0 = Math.min(...oval.map((p) => p.x));
  const x1 = Math.max(...oval.map((p) => p.x));
  const y0 = Math.min(...oval.map((p) => p.y));
  const y1 = Math.max(...oval.map((p) => p.y));
  const fw = x1 - x0;
  const fh = y1 - y0;
  // the face oval starts at the hairline: leave room above it for the whole head of hair, and a little neck and collar below
  const side = Math.max(fw * 2.1, fh * 2.0);
  return { x: (x0 + x1) / 2 - side / 2, y: (y0 + y1) / 2 - side / 2 - side * 0.07, side };
}

/** Landmarks of the photo (0..1 of the photo) to landmarks of the cropped picture (0..1 of the crop). */
export function mapToCrop(norm: ({ x: number; y: number } | undefined)[], photoW: number, photoH: number, box: CropBox): ({ x: number; y: number } | undefined)[] {
  return norm.map((p) => (p ? { x: (p.x * photoW - box.x) / box.side, y: (p.y * photoH - box.y) / box.side } : undefined));
}

/** Mean distance between two landmark sets (both 0..1), over the points both have. Infinity when they share none. */
export function meanShift(a: ({ x: number; y: number } | undefined)[], b: ({ x: number; y: number } | undefined)[]): number {
  let sum = 0;
  let n = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const p = a[i];
    const q = b[i];
    if (!p || !q) continue;
    sum += Math.hypot(p.x - q.x, p.y - q.y);
    n++;
  }
  return n ? sum / n : Infinity;
}

/** Landmarks found in the painted picture are used only when they agree with the photo's (the model keeps the geometry); a wild detection is ignored. */
export const DETECTION_TOLERANCE = 0.045;
export function chooseLandmarks(mapped: ({ x: number; y: number } | undefined)[], detected: ({ x: number; y: number } | undefined)[] | null): { landmarks: ({ x: number; y: number } | undefined)[]; fromPainting: boolean } {
  if (detected && meanShift(mapped, detected) <= DETECTION_TOLERANCE) return { landmarks: detected, fromPainting: true };
  return { landmarks: mapped, fromPainting: false };
}

// ---- pixels <-> the backend's raw RGB ----

/** RGBA pixels to RGB bytes, alpha dropped. */
export function rgbaToRgb(rgba: Uint8ClampedArray | Uint8Array): Uint8Array {
  const out = new Uint8Array((rgba.length / 4) * 3);
  for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
    out[j] = rgba[i];
    out[j + 1] = rgba[i + 1];
    out[j + 2] = rgba[i + 2];
  }
  return out;
}

/** RGB bytes to opaque RGBA pixels. */
export function rgbToRgba(rgb: Uint8Array): Uint8ClampedArray {
  const out = new Uint8ClampedArray((rgb.length / 3) * 4);
  for (let i = 0, j = 0; i < rgb.length; i += 3, j += 4) {
    out[j] = rgb[i];
    out[j + 1] = rgb[i + 1];
    out[j + 2] = rgb[i + 2];
    out[j + 3] = 255;
  }
  return out;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function base64ToBytes(text: string): Uint8Array {
  const bin = atob(text);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** The colour along the photo's border (the middle value), used to fill any part of the crop that is outside the photo. */
export function borderColor(data: Uint8ClampedArray, w: number, h: number): [number, number, number] {
  const r: number[] = [];
  const g: number[] = [];
  const b: number[] = [];
  const take = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    r.push(data[i]);
    g.push(data[i + 1]);
    b.push(data[i + 2]);
  };
  for (let x = 0; x < w; x += 4) (take(x, 0), take(x, h - 1));
  for (let y = 0; y < h; y += 4) (take(0, y), take(w - 1, y));
  const mid = (a: number[]) => a.sort((p, q) => p - q)[Math.floor(a.length / 2)];
  return [mid(r), mid(g), mid(b)];
}

// ---- the browser side ----

/** The crop, 512 by 512, as a canvas. */
export function cropForModel(photo: HTMLCanvasElement, box: CropBox): HTMLCanvasElement {
  const out = document.createElement("canvas");
  out.width = out.height = ANIME_SIDE;
  const g = out.getContext("2d", { willReadFrequently: true })!;
  const [r, gr, b] = borderColor(photo.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, photo.width, photo.height).data, photo.width, photo.height);
  g.fillStyle = `rgb(${r}, ${gr}, ${b})`;
  g.fillRect(0, 0, ANIME_SIDE, ANIME_SIDE);
  // draw only the part of the crop that is inside the photo, so every browser treats the edges the same way
  const sx = Math.max(0, box.x);
  const sy = Math.max(0, box.y);
  const ex = Math.min(photo.width, box.x + box.side);
  const ey = Math.min(photo.height, box.y + box.side);
  if (ex > sx && ey > sy) {
    const k = ANIME_SIDE / box.side;
    g.imageSmoothingQuality = "high";
    g.drawImage(photo, sx, sy, ex - sx, ey - sy, (sx - box.x) * k, (sy - box.y) * k, (ex - sx) * k, (ey - sy) * k);
  }
  return out;
}

export const canvasToRgbBase64 = (c: HTMLCanvasElement): string => bytesToBase64(rgbaToRgb(c.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height).data));

export function canvasFromRgbBase64(text: string): HTMLCanvasElement {
  const rgb = base64ToBytes(text);
  if (rgb.length !== ANIME_SIDE * ANIME_SIDE * 3) throw new Error("The painted picture came back the wrong size.");
  const c = document.createElement("canvas");
  c.width = c.height = ANIME_SIDE;
  c.getContext("2d")!.putImageData(new ImageData(rgbToRgba(rgb) as Uint8ClampedArray<ArrayBuffer>, ANIME_SIDE, ANIME_SIDE), 0, 0);
  return c;
}

export interface AnimeDeps {
  /** raw 512x512 RGB (base64) in, painted RGB (base64) out: the backend's /avatar/anime */
  stylize(rgbBase64: string): Promise<string>;
  /** face landmarks (0..1) in the painted picture, or null */
  detect?(canvas: HTMLCanvasElement): Promise<({ x: number; y: number } | undefined)[] | null> | ({ x: number; y: number } | undefined)[] | null;
}

export interface AnimePortrait {
  canvas: HTMLCanvasElement;
  landmarks: ({ x: number; y: number } | undefined)[];
  /** true when the landmarks were found in the painted picture itself */
  fromPainting: boolean;
  /** the part of the photo that was painted */
  box: CropBox;
  ms: number;
}

/** Paint the face. `norm` are the photo's landmarks (0..1 of `photo`). */
export async function animePortrait(photo: HTMLCanvasElement, norm: ({ x: number; y: number } | undefined)[], deps: AnimeDeps): Promise<AnimePortrait> {
  const started = performance.now();
  const box = animeCropBox(norm.map((p) => (p ? { x: p.x * photo.width, y: p.y * photo.height } : undefined)));
  const crop = cropForModel(photo, box);
  const painted = canvasFromRgbBase64(await deps.stylize(canvasToRgbBase64(crop)));
  const mapped = mapToCrop(norm, photo.width, photo.height, box);
  let detected: ({ x: number; y: number } | undefined)[] | null = null;
  try {
    detected = (await deps.detect?.(painted)) ?? null;
  } catch {
    detected = null; // the photo's own landmarks are still good
  }
  const chosen = chooseLandmarks(mapped, detected);
  return { canvas: painted, landmarks: chosen.landmarks, fromPainting: chosen.fromPainting, box, ms: Math.round(performance.now() - started) };
}
