// "Illustrated" style: the same photo turned into a clean portrait on this PC with no model: edge-preserving smoothing, a few
// tone bands for a flat painted look, and a soft outline. Works on plain RGBA pixel data, so it is testable without a browser.

export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

const luma = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;
const smooth = (t: number) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

/** Bilateral smoothing: averages neighbours that look alike, so skin gets smooth but edges stay sharp. */
export function bilateral(src: Pixels, radius = 2, sigmaS = 2, sigmaR = 28): Pixels {
  const { width: w, height: h } = src;
  const out = new Uint8ClampedArray(src.data.length);
  const spatial: number[] = [];
  for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) spatial.push(Math.exp(-(dx * dx + dy * dy) / (2 * sigmaS * sigmaS)));
  const inv = 1 / (2 * sigmaR * sigmaR);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const a = src.data[i + 3];
      if (a === 0) continue;
      const r0 = src.data[i];
      const g0 = src.data[i + 1];
      const b0 = src.data[i + 2];
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let sw = 0;
      let k = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        const yy = y + dy;
        for (let dx = -radius; dx <= radius; dx++, k++) {
          const xx = x + dx;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const j = (yy * w + xx) * 4;
          if (src.data[j + 3] === 0) continue;
          const dr = src.data[j] - r0;
          const dg = src.data[j + 1] - g0;
          const db = src.data[j + 2] - b0;
          const wgt = spatial[k] * Math.exp(-(dr * dr + dg * dg + db * db) * inv);
          sr += src.data[j] * wgt;
          sg += src.data[j + 1] * wgt;
          sb += src.data[j + 2] * wgt;
          sw += wgt;
        }
      }
      out[i] = sr / sw;
      out[i + 1] = sg / sw;
      out[i + 2] = sb / sw;
      out[i + 3] = a;
    }
  }
  return { data: out, width: w, height: h };
}

export interface IllustrateOptions {
  passes?: number;
  bands?: number;
  outline?: number;
}

export function illustrate(src: Pixels, opts: IllustrateOptions = {}): Pixels {
  const { passes = 2, bands = 6, outline = 0.5 } = opts;
  let img = src;
  for (let p = 0; p < passes; p++) img = bilateral(img);
  const { width: w, height: h } = img;
  const out = new Uint8ClampedArray(img.data);
  // tone bands: snap brightness to a few levels, keeping the colour
  for (let i = 0; i < out.length; i += 4) {
    if (out[i + 3] === 0) continue;
    const l = luma(out[i], out[i + 1], out[i + 2]);
    const q = (Math.round((l / 255) * bands) / bands) * 255;
    const ratio = Math.max(0.6, Math.min(1.5, q / Math.max(l, 8)));
    const mix = 0.65;
    for (let c = 0; c < 3; c++) {
      const v = out[i + c] * (1 - mix) + out[i + c] * ratio * mix;
      const g = luma(out[i], out[i + 1], out[i + 2]);
      out[i + c] = g + (v - g) * 1.12; // a touch more colour
    }
  }
  // soft outline from the smoothed picture's edges
  const lum = new Float32Array(w * h);
  for (let i = 0, j = 0; i < img.data.length; i += 4, j++) lum[j] = luma(img.data[i], img.data[i + 1], img.data[i + 2]);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const j = y * w + x;
      const gx = -lum[j - w - 1] - 2 * lum[j - 1] - lum[j + w - 1] + lum[j - w + 1] + 2 * lum[j + 1] + lum[j + w + 1];
      const gy = -lum[j - w - 1] - 2 * lum[j - w] - lum[j - w + 1] + lum[j + w - 1] + 2 * lum[j + w] + lum[j + w + 1];
      const edge = smooth((Math.hypot(gx, gy) - 40) / 120) * outline;
      if (edge <= 0) continue;
      const i = j * 4;
      if (out[i + 3] === 0) continue;
      const f = 1 - 0.7 * edge;
      out[i] *= f;
      out[i + 1] *= f;
      out[i + 2] *= f;
    }
  }
  return { data: out, width: w, height: h };
}
