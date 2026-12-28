// Turns a picture on a flat green background into a cut-out with soft edges. Pure pixel maths on RGBA arrays, so it is tested
// without a browser. Only background that touches the picture's border is removed, so a green eye or shirt inside the character stays.

export type Rgb = [number, number, number];

const smooth = (t: number): number => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

const dist = (r: number, g: number, b: number, k: Rgb): number => {
  const dr = r - k[0];
  const dg = g - k[1];
  const db = b - k[2];
  return Math.sqrt(dr * dr * 0.9 + dg * dg * 1.2 + db * db * 0.9);
};

/** The background colour, taken as the middle value of the pixels along the border (the model's green is never exactly #00FF00). */
export function estimateKey(data: Uint8ClampedArray, w: number, h: number): Rgb {
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];
  const take = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    rs.push(data[i]);
    gs.push(data[i + 1]);
    bs.push(data[i + 2]);
  };
  const ring = Math.max(1, Math.min(4, Math.floor(Math.min(w, h) / 20)));
  for (let x = 0; x < w; x += 3) for (let k = 0; k < ring; k++) (take(x, k), take(x, h - 1 - k));
  for (let y = 0; y < h; y += 3) for (let k = 0; k < ring; k++) (take(k, y), take(w - 1 - k, y));
  const mid = (a: number[]) => a.sort((p, q) => p - q)[Math.floor(a.length / 2)];
  return [mid(rs), mid(gs), mid(bs)];
}

/** How green-screen-like the picture is: the share of border pixels close to the key colour. Below about 0.6 the background was not flat. */
export function borderMatch(data: Uint8ClampedArray, w: number, h: number, key: Rgb, tolerance = 70): number {
  let hit = 0;
  let all = 0;
  const look = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    all++;
    if (dist(data[i], data[i + 1], data[i + 2], key) < tolerance) hit++;
  };
  for (let x = 0; x < w; x += 2) (look(x, 0), look(x, h - 1));
  for (let y = 0; y < h; y += 2) (look(0, y), look(w - 1, y));
  return all ? hit / all : 0;
}

export interface KeyOptions {
  /** colour distance that is certainly background */
  tolerance?: number;
  /** extra distance over which the edge fades from background to character */
  soft?: number;
}

/**
 * Makes the background transparent, in place. Background = pixels near the key colour that connect to the border. Pixels at the
 * edge fade out smoothly and lose their green tint. Returns how many pixels were made see-through.
 */
export function keyOut(data: Uint8ClampedArray, w: number, h: number, key: Rgb, opts: KeyOptions = {}): number {
  const tol = opts.tolerance ?? 62;
  const soft = opts.soft ?? 38;
  const n = w * h;
  const d = new Float32Array(n);
  for (let i = 0; i < n; i++) d[i] = dist(data[i * 4], data[i * 4 + 1], data[i * 4 + 2], key);
  const isBg = new Uint8Array(n);
  const stack: number[] = [];
  const seed = (i: number) => {
    if (!isBg[i] && d[i] < tol + soft * 0.5) {
      isBg[i] = 1;
      stack.push(i);
    }
  };
  for (let x = 0; x < w; x++) (seed(x), seed((h - 1) * w + x));
  for (let y = 0; y < h; y++) (seed(y * w), seed(y * w + w - 1));
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % w;
    const y = (i - x) / w;
    if (x > 0) seed(i - 1);
    if (x < w - 1) seed(i + 1);
    if (y > 0) seed(i - w);
    if (y < h - 1) seed(i + w);
  }
  // the key's strongest channel, for removing the tint it leaves on edge pixels
  const dom = key[1] >= key[0] && key[1] >= key[2] ? 1 : key[0] >= key[2] ? 0 : 2;
  let cleared = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    if (isBg[i]) {
      data[o + 3] = 0;
      cleared++;
      continue;
    }
    const x = i % w;
    const y = (i - x) / w;
    const near = (x > 0 && isBg[i - 1]) || (x < w - 1 && isBg[i + 1]) || (y > 0 && isBg[i - w]) || (y < h - 1 && isBg[i + w]);
    const nearer =
      near || (x > 1 && isBg[i - 2]) || (x < w - 2 && isBg[i + 2]) || (y > 1 && isBg[i - 2 * w]) || (y < h - 2 && isBg[i + 2 * w]);
    if (!nearer) continue;
    // edge ring: fade by closeness to the key, and take the green out of what remains
    const a = near ? smooth((d[i] - tol * 0.55) / (soft + tol * 0.45)) : smooth((d[i] - tol * 0.3) / (soft + tol * 0.7));
    data[o + 3] = Math.round(data[o + 3] * a);
    const others = dom === 0 ? Math.max(data[o + 1], data[o + 2]) : dom === 1 ? Math.max(data[o], data[o + 2]) : Math.max(data[o], data[o + 1]);
    if (data[o + dom] > others) data[o + dom] = others;
  }
  return cleared;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The smallest box holding every pixel that is at least `alpha` opaque, or null when nothing is. */
export function contentBox(data: Uint8ClampedArray, w: number, h: number, alpha = 24): Box | null {
  let x0 = w;
  let y0 = h;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] >= alpha) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** One box for the whole set of frames (so they stay lined up), grown by a margin and kept inside the picture. */
export function unionBox(boxes: (Box | null)[], w: number, h: number, margin = 0.04): Box | null {
  const real = boxes.filter((b): b is Box => Boolean(b));
  if (!real.length) return null;
  const x0 = Math.min(...real.map((b) => b.x));
  const y0 = Math.min(...real.map((b) => b.y));
  const x1 = Math.max(...real.map((b) => b.x + b.w));
  const y1 = Math.max(...real.map((b) => b.y + b.h));
  const mx = Math.round((x1 - x0) * margin);
  const my = Math.round((y1 - y0) * margin);
  const bx = Math.max(0, x0 - mx);
  const by = Math.max(0, y0 - my);
  return { x: bx, y: by, w: Math.min(w, x1 + mx) - bx, h: Math.min(h, y1 + my) - by };
}

/** Size to scale a box to so its width is at most `maxW` (never enlarged). */
export function fitWidth(box: Box, maxW: number): { w: number; h: number } {
  const k = Math.min(1, maxW / box.w);
  return { w: Math.max(1, Math.round(box.w * k)), h: Math.max(1, Math.round(box.h * k)) };
}
