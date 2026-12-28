// Browser side of building the avatar: crop the head out of the photo with soft edges, optionally make it Illustrated, and
// derive the rig from the landmarks. The photo itself is never stored: only the head cut-out and the rig are.
import { deriveRig, type Rig, type Sampler } from "./rig";
import { illustrate } from "./illustrate";
import type { Pt } from "./geometry";
import { FACE_OVAL } from "./landmarks";
import { frameStats, type FrameStats } from "./quality";

export type AvatarStyle = "lifelike" | "illustrated";

export interface BuiltAvatar {
  canvas: HTMLCanvasElement;
  rig: Rig;
}

/** The photo (any size) drawn to a canvas at no more than maxSide pixels on its long edge. */
export function photoToCanvas(source: CanvasImageSource & { width?: number; height?: number }, w: number, h: number, maxSide = 1280): HTMLCanvasElement {
  const k = Math.min(1, maxSide / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  c.getContext("2d")!.drawImage(source, 0, 0, c.width, c.height);
  return c;
}

/** `landmarks` are normalised (0..1) as MediaPipe returns them. */
export function buildAvatar(photo: HTMLCanvasElement, normalised: ({ x: number; y: number } | undefined)[], style: AvatarStyle): BuiltAvatar {
  const W = photo.width;
  const H = photo.height;
  const px: (Pt | undefined)[] = normalised.map((p) => (p ? { x: p.x * W, y: p.y * H } : undefined));
  const ctx = photo.getContext("2d", { willReadFrequently: true })!;
  const sampler: Sampler = (x, y, r) => {
    const x0 = Math.max(0, Math.round(x - r));
    const y0 = Math.max(0, Math.round(y - r));
    const w = Math.max(1, Math.min(W - x0, Math.round(r * 2)));
    const h = Math.max(1, Math.min(H - y0, Math.round(r * 2)));
    const d = ctx.getImageData(x0, y0, w, h).data;
    let R = 0;
    let G = 0;
    let B = 0;
    const n = d.length / 4;
    for (let i = 0; i < d.length; i += 4) {
      R += d[i];
      G += d[i + 1];
      B += d[i + 2];
    }
    return [Math.round(R / n), Math.round(G / n), Math.round(B / n)];
  };
  const { rig, crop } = deriveRig(px, W, H, sampler);

  const out = document.createElement("canvas");
  out.width = rig.width;
  out.height = rig.height;
  const o = out.getContext("2d", { willReadFrequently: true })!;
  o.drawImage(photo, crop.x, crop.y, crop.w, crop.h, 0, 0, out.width, out.height);
  if (style === "illustrated") {
    const img = o.getImageData(0, 0, out.width, out.height);
    const done = illustrate({ data: img.data, width: img.width, height: img.height });
    img.data.set(done.data);
    o.putImageData(img, 0, 0);
  }
  // soft-edged head shape: the outline (slightly inside) blurred, then used as the alpha
  const mask = document.createElement("canvas");
  mask.width = out.width;
  mask.height = out.height;
  const m = mask.getContext("2d")!;
  const poly = rig.headPolygon;
  const cx = poly.reduce((s, p) => s + p.x, 0) / poly.length;
  const cy = poly.reduce((s, p) => s + p.y, 0) / poly.length;
  m.filter = `blur(${Math.max(2, Math.round(out.width * 0.014))}px)`;
  m.fillStyle = "#fff";
  m.beginPath();
  poly.forEach((p, i) => {
    const x = cx + (p.x - cx) * 0.97;
    const y = cy + (p.y - cy) * 0.97;
    if (i) m.lineTo(x, y);
    else m.moveTo(x, y);
  });
  m.closePath();
  m.fill();
  o.globalCompositeOperation = "destination-in";
  o.drawImage(mask, 0, 0);
  // the neck fades out, so the head floats instead of ending in a hard cut
  const fade = o.createLinearGradient(0, rig.meta.chinY, 0, out.height);
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop(1, "rgba(0,0,0,1)");
  o.globalCompositeOperation = "destination-out";
  o.fillStyle = fade;
  o.fillRect(0, rig.meta.chinY, out.width, out.height - rig.meta.chinY);
  o.globalCompositeOperation = "source-over";
  return { canvas: out, rig };
}

export async function canvasToPngBase64(c: HTMLCanvasElement): Promise<string> {
  const blob: Blob = await new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not encode the picture."))), "image/png"));
  const buf = new Uint8Array(await blob.arrayBuffer());
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(bin);
}


/** A photo chosen from disk, upright (the phone's rotation is applied), at no more than 1280 px on the long edge. Drawing it to a canvas
 *  also drops everything else in the file (location, camera model and the like). */
export async function loadUploadedPhoto(file: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    return photoToCanvas(bmp, bmp.width, bmp.height, 1280);
  } finally {
    bmp.close();
  }
}

/** Landmarks (normalised) to photo pixels. */
export const toPixels = (canvas: HTMLCanvasElement, lm: ({ x: number; y: number } | undefined)[]): (Pt | undefined)[] => lm.map((p) => (p ? { x: p.x * canvas.width, y: p.y * canvas.height } : undefined));

function faceBox(px: (Pt | undefined)[]): { x: number; y: number; w: number; h: number } {
  const o = FACE_OVAL.map((i) => px[i]).filter(Boolean) as Pt[];
  const xs = o.map((p) => p.x);
  const ys = o.map((p) => p.y);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}

/** Brightness and sharpness of the face itself (not the whole picture, which may be mostly background). */
export function faceRegionStats(canvas: HTMLCanvasElement, px: (Pt | undefined)[]): FrameStats {
  const b = faceBox(px);
  const x = Math.max(0, Math.floor(b.x));
  const y = Math.max(0, Math.floor(b.y));
  const w = Math.max(8, Math.min(canvas.width - x, Math.ceil(b.w)));
  const h = Math.max(8, Math.min(canvas.height - y, Math.ceil(b.h)));
  const k = Math.min(1, 200 / w);
  const c = document.createElement("canvas");
  c.width = Math.max(8, Math.round(w * k));
  c.height = Math.max(8, Math.round(h * k));
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(canvas, x, y, w, h, 0, 0, c.width, c.height);
  return frameStats(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height, 1);
}

/** The original photo around the head, as a small picture for the "before" side of before and after. */
export function beforeThumbnail(canvas: HTMLCanvasElement, px: (Pt | undefined)[], width = 220): string {
  const b = faceBox(px);
  const padX = b.w * 0.45;
  const top = b.h * 0.5;
  const bottom = b.h * 0.2;
  const x = Math.max(0, b.x - padX);
  const y = Math.max(0, b.y - top);
  const w = Math.min(canvas.width - x, b.w + padX * 2);
  const h = Math.min(canvas.height - y, b.h + top + bottom);
  const c = document.createElement("canvas");
  c.width = width;
  c.height = Math.round((width * h) / w);
  c.getContext("2d")!.drawImage(canvas, x, y, w, h, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85);
}
