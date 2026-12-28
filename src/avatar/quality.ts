// Is this a good photo to build an assistant from? A calm checklist for the setup screen. Pure: landmarks and a few image numbers in.
import { EYE, FACE_OVAL, NOSE } from "./landmarks";
import type { Pt } from "./geometry";

export interface FrameStats {
  width: number;
  height: number;
  /** average brightness of the picture, 0..255 */
  luma: number;
  /** variance of the Laplacian: higher is sharper */
  sharpness: number;
}

export interface Check {
  id: "face" | "centred" | "size" | "frontal" | "level" | "light" | "sharp";
  ok: boolean;
  /** what the user sees: the instruction when it is not ok, what is good when it is */
  hint: string;
}

export interface Assessment {
  checks: Check[];
  ok: boolean;
}

export const LABELS: Record<Check["id"], { good: string; bad: string }> = {
  face: { good: "Your face is visible", bad: "I can't see a face. Move into view." },
  centred: { good: "Centred", bad: "Move to the middle of the picture." },
  size: { good: "Good distance", bad: "Move a little closer or further back." },
  frontal: { good: "Looking at the camera", bad: "Look straight at the camera." },
  level: { good: "Head level", bad: "Keep your head upright." },
  light: { good: "Good light", bad: "Face a window or a lamp so your face is evenly lit." },
  sharp: { good: "Sharp", bad: "Hold still so the picture is sharp." },
};

export function assessFace(landmarks: (Pt | undefined)[] | null, stats: FrameStats): Assessment {
  const checks: Check[] = [];
  const push = (id: Check["id"], ok: boolean) => checks.push({ id, ok, hint: ok ? LABELS[id].good : LABELS[id].bad });
  const oval = landmarks ? FACE_OVAL.map((i) => landmarks[i]) : [];
  const found = Boolean(landmarks) && oval.every(Boolean) && Boolean(landmarks?.[NOSE[2]]) && Boolean(landmarks?.[EYE.A.iris[0]]) && Boolean(landmarks?.[EYE.B.iris[0]]);
  push("face", found);
  if (found && landmarks) {
    const o = oval as Pt[];
    const xs = o.map((p) => p.x);
    const ys = o.map((p) => p.y);
    const left = Math.min(...xs);
    const right = Math.max(...xs);
    const top = Math.min(...ys);
    const bottom = Math.max(...ys);
    const cx = (left + right) / 2;
    const cy = (top + bottom) / 2;
    push("centred", Math.abs(cx - stats.width / 2) < stats.width * 0.14 && Math.abs(cy - stats.height / 2) < stats.height * 0.16);
    const fh = (bottom - top) / stats.height;
    push("size", fh >= 0.38 && fh <= 0.78);
    const nose = landmarks[NOSE[2]] as Pt;
    const ratio = (nose.x - left) / Math.max(1e-6, right - nose.x);
    push("frontal", ratio >= 0.75 && ratio <= 1.33);
    const a = landmarks[EYE.A.iris[0]] as Pt;
    const b = landmarks[EYE.B.iris[0]] as Pt;
    push("level", Math.abs((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI) < 10);
  } else {
    for (const id of ["centred", "size", "frontal", "level"] as const) push(id, false);
  }
  push("light", stats.luma >= 70 && stats.luma <= 205);
  push("sharp", stats.sharpness >= 40);
  return { checks, ok: checks.every((c) => c.ok) };
}

/** Brightness and sharpness from RGBA pixels (sampled on a coarse grid, so it is cheap enough to run on every preview frame). */
export function frameStats(data: Uint8ClampedArray | number[], width: number, height: number, step = 2): FrameStats {
  const gray = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    return 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  };
  let sum = 0;
  let n = 0;
  let lapSum = 0;
  let lapSq = 0;
  let ln = 0;
  for (let y = 1; y < height - 1; y += step) {
    for (let x = 1; x < width - 1; x += step) {
      const g = gray(x, y);
      sum += g;
      n++;
      const lap = 4 * g - gray(x - 1, y) - gray(x + 1, y) - gray(x, y - 1) - gray(x, y + 1);
      lapSum += lap;
      lapSq += lap * lap;
      ln++;
    }
  }
  const mean = lapSum / Math.max(1, ln);
  return { width, height, luma: sum / Math.max(1, n), sharpness: lapSq / Math.max(1, ln) - mean * mean };
}


// ---- an uploaded photo ------------------------------------------------------------------------------------------------
// For a photo the user chooses, the face may be anywhere in the picture (it is cut out anyway), so "centred" and the relative size
// do not matter. What matters is: exactly one face, enough pixels on it, decent light, looking at the camera.

export interface UploadCheck {
  id: "face" | "single" | "resolution" | "frontal" | "level" | "light" | "sharp";
  ok: boolean;
  /** a bad result stops the upload (advice only when false) */
  blocking: boolean;
  /** kind, specific words for the user */
  message: string;
}

export interface UploadAssessment {
  checks: UploadCheck[];
  /** no blocking problem */
  ok: boolean;
  /** the blocking problems, worded for the user */
  problems: string[];
  /** advice that does not stop the upload */
  advice: string[];
}

export const MIN_FACE_PX = 200;

/** `faces`: every face found, landmarks in photo pixels. `stats` is the brightness and sharpness of the face region. */
export function assessUpload(faces: (Pt | undefined)[][], stats: FrameStats): UploadAssessment {
  const checks: UploadCheck[] = [];
  const add = (id: UploadCheck["id"], ok: boolean, blocking: boolean, message: string) => checks.push({ id, ok, blocking, message });
  const complete = (f: (Pt | undefined)[]) => FACE_OVAL.every((i) => f[i]) && Boolean(f[NOSE[2]]) && Boolean(f[EYE.A.iris[0]]) && Boolean(f[EYE.B.iris[0]]);
  const found = faces.filter(complete);
  add("face", found.length > 0, true, "I could not find a face in this photo. Try one where your face is clearly visible, without sunglasses or a mask.");
  add("single", found.length <= 1, true, "I can see more than one face in this photo. Please choose a photo with just you in it.");
  if (found.length >= 1) {
    const f = found[0] as Pt[];
    const oval = FACE_OVAL.map((i) => f[i]);
    const xs = oval.map((p) => p.x);
    const ys = oval.map((p) => p.y);
    const left = Math.min(...xs);
    const right = Math.max(...xs);
    const faceH = Math.max(...ys) - Math.min(...ys);
    add("resolution", faceH >= MIN_FACE_PX, true, "Your face is small in this picture, so it would look blurry. Choose a closer or larger photo.");
    const nose = f[NOSE[2]] as Pt;
    const ratio = (nose.x - left) / Math.max(1e-6, right - nose.x);
    add("frontal", ratio >= 0.7 && ratio <= 1.43, true, "In this photo you are looking to the side. Please choose one where you look straight at the camera.");
    const a = f[EYE.A.iris[0]] as Pt;
    const b = f[EYE.B.iris[0]] as Pt;
    add("level", Math.abs((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI) < 18, true, "Your head is tilted a lot in this photo. A more upright one will look much better.");
    add("light", stats.luma >= 55 && stats.luma <= 215, true, stats.luma < 55 ? "This photo is too dark. Try one taken in better light." : "This photo is too bright. Try one with softer light on your face.");
    add("sharp", stats.sharpness >= 25, false, "This photo is a little blurry. A sharper one will look better, but you can still use it.");
  }
  const bad = checks.filter((c) => !c.ok);
  return { checks, ok: bad.every((c) => !c.blocking), problems: bad.filter((c) => c.blocking).map((c) => c.message), advice: bad.filter((c) => !c.blocking).map((c) => c.message) };
}
