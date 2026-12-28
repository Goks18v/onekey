// Building blocks for the 3D figure: smooth curves, cloth surfaces, bending sleeves, blended solids (hands, shoes) and woven materials.
import * as T from 'three';
import velqora from './velqora-w.png'; import nordlyn from './nordlyn-w.png';
/* the two brand names, for the jersey, the cap and the laptop lid */
const logos = Object.fromEntries(Object.entries({ velqora, nordlyn }).map(([k, src]) => { const i = new Image(), t = new T.Texture(i); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; i.src = src; return [k, t]; })); export const pic = k => logos[k], ready = Promise.all(Object.values(logos).map(t => t.image.decode().then(() => { t.needsUpdate = true; })));
export const v3 = (x, y, z) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, ease = k => (k = clamp(k, 0, 1), k * k * (3 - 2 * k)), bump = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));

/** A smooth line through [x, y] points. */
export function curve(p) {
  const m = p.map((q, i) => i && i < p.length - 1 ? (p[i + 1][1] - p[i - 1][1]) / (p[i + 1][0] - p[i - 1][0]) : i ? (q[1] - p[i - 1][1]) / (q[0] - p[i - 1][0]) : (p[1][1] - q[1]) / (p[1][0] - q[0]));
  return x => { if (x <= p[0][0]) return p[0][1]; const n = p.length - 1; if (x >= p[n][0]) return p[n][1]; let i = 0; while (x > p[i + 1][0]) i++; const h = p[i + 1][0] - p[i][0], t = (x - p[i][0]) / h, a = t * t, b = a * t; return (2 * b - 3 * a + 1) * p[i][1] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * p[i + 1][1] + (b - a) * h * m[i + 1]; };
}
function grid(nu, nv) { const ix = []; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } const g = new T.BufferGeometry(), n = (nu + 1) * (nv + 1); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2)); g.setIndex(ix); return g; }
/** Normals of a closed ring surface: the two edges of the seam are averaged so no line shows. */
function seam(g, nu, nv) { g.computeVertexNormals(); const N = g.attributes.normal.array, w = (nu + 1) * 3; for (let j = 0; j <= nv; j++) { const a = j * w, b = a + nu * 3; let l = 0; const s = [0, 1, 2].map(k => N[a + k] + N[b + k]); l = Math.hypot(...s) || 1; for (let k = 0; k < 3; k++) N[a + k] = N[b + k] = s[k] / l; } g.attributes.normal.needsUpdate = true; }

/** A piece of cloth: f(u, v) gives the point, u and v run from 0 to 1. uv = size of the piece in metres, so the weave has the right scale. */
export function sheet(nu, nv, f, mat, { closed = false, uv = [1, 1] } = {}) {
  const g = grid(nu, nv), P = g.attributes.position, U = g.attributes.uv;
  for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) { const q = f(closed && i === nu ? 0 : i / nu, j / nv); P.setXYZ(k, q.x, q.y, q.z); U.setXY(k, i / nu * uv[0] * 10, j / nv * uv[1] * 10); }
  closed ? seam(g, nu, nv) : g.computeVertexNormals(); const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}

const A = v3(), B = v3(), C = v3(), D = v3(), E = v3();
/** A sleeve or trouser leg that follows two bones and is recalculated as they move. radius(t) in metres, fold(t, angle, bend) added on top, hang = how far wide cloth falls. */
export class Tube {
  constructor(mat, len, radius, { fold = null, hang = 0, n = 34, s = 22 } = {}) {
    Object.assign(this, { radius, fold, hang, n, s }); this.g = grid(s, n); const U = this.g.attributes.uv; for (let j = 0, k = 0; j <= n; j++) for (let i = 0; i <= s; i++, k++) U.setXY(k, i / s * radius(.4) * 62.8, j / n * len * 10);
    this.mesh = new T.Mesh(this.g, mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.pts = Array.from({ length: n + 1 }, () => v3()); this.sin = Array.from({ length: s + 1 }, (_, i) => Math.sin(i / s * Math.PI * 2)); this.cos = Array.from({ length: s + 1 }, (_, i) => Math.cos(i / s * Math.PI * 2));
  }
  /** a → b → c with a rounded bend at b; `side` keeps the cloth from twisting. */
  set(a, b, c, side) {
    const { n, s, pts } = this, l1 = a.distanceTo(b), l2 = b.distanceTo(c), L = l1 + l2, r = Math.min(l1, l2) * .42, bend = 1 - clamp(A.subVectors(b, a).normalize().dot(B.subVectors(c, b).normalize()), -1, 1);
    for (let j = 0; j <= n; j++) { const d = j / n * L; if (d < l1 - r) pts[j].lerpVectors(a, b, d / l1); else if (d > l1 + r) pts[j].lerpVectors(b, c, (d - l1) / l2); else { const t = (d - l1 + r) / (2 * r); A.lerpVectors(a, b, (l1 - r) / l1); B.lerpVectors(b, c, r / l2); pts[j].copy(A).multiplyScalar((1 - t) ** 2).addScaledVector(b, 2 * t * (1 - t)).addScaledVector(B, t * t); } }
    const P = this.g.attributes.position.array; E.copy(side);
    for (let j = 0, k = 0; j <= n; j++) { const t = j / n; C.subVectors(pts[Math.min(n, j + 1)], pts[Math.max(0, j - 1)]).normalize(); E.addScaledVector(C, -E.dot(C)).normalize(); D.crossVectors(C, E); const R = this.radius(t), drop = this.hang ? this.hang * ease((t - .1) / .9) : 0;
      for (let i = 0; i <= s; i++) { const x = this.cos[i], y = this.sin[i], nx = E.x * x + D.x * y, ny = E.y * x + D.y * y, nz = E.z * x + D.z * y, q = R + (this.fold ? this.fold(t, i === s ? 0 : i / s * 6.2832, bend) : 0), dn = drop ? drop * Math.max(0, -ny) ** 1.5 : 0; P[k++] = pts[j].x + nx * q; P[k++] = pts[j].y + ny * q - dn; P[k++] = pts[j].z + nz * q; } }
    this.g.attributes.position.needsUpdate = true; seam(this.g, s, n);
  }
}
/** Creases where cloth bends and where it gathers at the end. */
export const creases = (amp, end = .9, mid = .5) => (t, a, bend) => amp * (bump(t, mid, .11) * (.4 + bend) * (.55 + .45 * Math.cos(a - 2)) * Math.sin(t * 56 + 2.6 * Math.sin(a + 1)) + bump(t, end, .11) * Math.sin(t * 66 + 2.2 * Math.sin(a + 2)) + .3 * Math.sin(t * 19 + a * 3 + Math.sin(t * 9)) + .4 * bump(t, .16, .1) * Math.sin(t * 60 + 3 * Math.sin(a)));
export const quilt = (amp, k) => t => amp * Math.sqrt(Math.abs(Math.sin(t * Math.PI * k)));

/** Where the elbow or knee goes: two bones of length l1 and l2 from a to c, bending towards `pole`. Moves c closer when it is out of reach. */
export function joint(a, c, l1, l2, pole, out) { A.subVectors(c, a); let d = A.length(); const max = (l1 + l2) * .999; if (d > max) { c.copy(a).addScaledVector(A, max / d); d = max; A.subVectors(c, a); } A.divideScalar(d || 1); const x = clamp((d * d + l1 * l1 - l2 * l2) / (2 * d), -l1, l1), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); B.copy(pole).addScaledVector(A, -pole.dot(A)).normalize(); return out.copy(a).addScaledVector(A, x).addScaledVector(B, h); }

/* ---- blended solids: rounded shapes that melt into each other ---- */
export const capsule = (p, a, b, r, r2 = r) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2], h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1), 0, 1); return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - mix(r, r2, h); };
export const egg = (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k = Math.hypot(x, y, z); return (k - 1) * Math.min(...r); };
export const melt = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k, 0, 1); return mix(b, a, h) - k * h * (1 - h); };
export function solid(f, lo, hi, cell) {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / cell) + 1), at = (i, j, k) => i + n[0] * (j + n[1] * k), F = new Float32Array(n[0] * n[1] * n[2]), id = new Int32Array(F.length).fill(-1), pos = [], ix = [];
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) F[at(i, j, k)] = f([lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell]);
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) { let c = 0, s = [0, 0, 0], neg = 0; const w = []; for (let q = 0; q < 8; q++) { const v = F[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; w.push(v); if (v < 0) neg++; } if (!neg || neg === 8) continue;
    for (const [a, b] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]) if (w[a] < 0 !== w[b] < 0) { const t = w[a] / (w[a] - w[b]); c++; for (let d = 0; d < 3; d++) s[d] += (a >> d & 1) + ((b >> d & 1) - (a >> d & 1)) * t; } id[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + s[0] / c) * cell, lo[1] + (j + s[1] / c) * cell, lo[2] + (k + s[2] / c) * cell); }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? ix.push(a, c, b, b, c, d) : ix.push(a, b, c, b, d, c); };
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) { const s = F[at(i, j, k)] < 0; if (s !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j - 1, k)], id[at(i, j, k)], !s); if (s !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], s); if (s !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i - 1, j, k)], id[at(i, j, k)], !s); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(Array.from({ length: pos.length / 3 }, (_, i) => [pos[i * 3] * 10 + pos[i * 3 + 2] * 5, pos[i * 3 + 1] * 10 + pos[i * 3 + 2] * 5]).flat(), 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

/* ---- materials: the weave is drawn as a height map and turned into a normal map ---- */
const N = 256, made = new Map(), hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const WEAVE = { // height at a pixel, repeating every N
  twill: (x, y) => .5 + .5 * Math.sin((x + y) * Math.PI * 2 / 8) + hash(x, y) * .35, denim: (x, y) => .5 + .5 * Math.sin((x * 2 + y) * Math.PI * 2 / 8) + hash(x >> 1, y) * .7, plain: (x, y) => (((x >> 2) + (y >> 2)) & 1 ? Math.sin((x & 3) / 4 * Math.PI) : Math.sin((y & 3) / 4 * Math.PI)) * .8 + hash(x, y) * .25,
  knit: (x, y) => { const c = (x % 32) / 16 - 1, r = ((y + Math.abs(c) * 14) % 21.333) / 21.333; return 1.9 * Math.sin(r * Math.PI) * Math.sqrt(Math.max(0, 1 - (Math.abs(c) * 2 - 1) ** 2)); }, rib: (x, y) => 1.6 * Math.sin((x % 32) / 32 * Math.PI) + .2 * Math.sin(y * .8),
  leather: (x, y) => { let a = 9, b = 9; const G = 16, cx = Math.floor(x / G), cy = Math.floor(y / G), m = N / G; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const gx = (cx + i + m) % m, gy = (cy + j + m) % m, d = Math.hypot(cx + i + hash(gx, gy) - x / G, cy + j + hash(gy + 9, gx) - y / G); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return Math.min(1, (b - a) * 3.4) * .9; }, fine: (x, y) => hash(x, y) * .5,
};
function normal(kind, power) { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N), H = new Float32Array(N * N), f = WEAVE[kind]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) H[y * N + x] = f(x, y); for (let y = 0, k = 0; y < N; y++) for (let x = 0; x < N; x++, k += 4) { const dx = (H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N]) * power, dy = (H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x]) * power, l = Math.hypot(dx, dy, 1); im.data[k] = (-dx / l * .5 + .5) * 255; im.data[k + 1] = (dy / l * .5 + .5) * 255; im.data[k + 2] = (1 / l * .5 + .5) * 255; im.data[k + 3] = 255; } g.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; }
const PRINT = { // colour patterns: [ground, second colour] on a 256 square
  pin(g, a, b) { g.fillStyle = a; g.fillRect(0, 0, 256, 256); g.fillStyle = b; g.globalAlpha = .5; for (let i = 0; i < 4; i++) g.fillRect(i * 64 + 30, 0, 2, 256); }, check(g, a, b) { g.fillStyle = a; g.fillRect(0, 0, 256, 256); g.fillStyle = b; g.globalAlpha = .28; for (const p of [0, 128]) { g.fillRect(p, 0, 58, 256); g.fillRect(0, p, 256, 58); } g.globalAlpha = .7; for (const p of [92, 220]) { g.fillRect(p, 0, 4, 256); g.fillRect(0, p, 256, 4); } },
  wave(g, a, b) { g.fillStyle = a; g.fillRect(0, 0, 256, 256); g.strokeStyle = b; g.lineWidth = 3; g.globalAlpha = .75; for (let j = 0; j < 9; j++) for (let i = -1; i < 5; i++) for (const r of [30, 20, 10]) { g.save(); g.beginPath(); g.rect(0, j * 32 - 32, 256, 32); g.clip(); g.beginPath(); g.arc(i * 64 + (j % 2) * 32, j * 32, r, Math.PI, 0); g.stroke(); g.restore(); } },
  gold(g, a, b) { g.fillStyle = a; g.fillRect(0, 0, 256, 256); g.strokeStyle = g.fillStyle = b; g.lineWidth = 3; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * 64 + (j % 2) * 32, y = j * 64 + 32; for (const X of [x, x - 256, x + 256]) { g.save(); g.translate(X, y); for (let k = 0; k < 6; k++) { g.rotate(Math.PI / 3); g.beginPath(); g.ellipse(0, -13, 5, 11, 0, 0, 7); g.stroke(); } g.beginPath(); g.arc(0, 0, 4, 0, 7); g.fill(); g.restore(); } } }, dots(g, a, b) { g.fillStyle = a; g.fillRect(0, 0, 256, 256); g.fillStyle = b; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(i * 64 + (j % 2) * 32 + 16, j * 64 + 32, 7, 0, 7); g.fill(); } },
  flower(g, a, b) { g.fillStyle = a; g.fillRect(0, 0, 256, 256); for (const [x, y, r, k] of [[58, 60, 30, 0], [186, 104, 38, .4], [84, 188, 24, .8], [210, 220, 20, .2]]) { g.save(); g.translate(x, y); g.rotate(k); g.fillStyle = b; g.globalAlpha = .92; for (let i = 0; i < 5; i++) { g.rotate(Math.PI * .4); g.beginPath(); g.ellipse(0, -r * .55, r * .33, r * .5, 0, 0, 7); g.fill(); } g.fillStyle = a; g.globalAlpha = 1; g.beginPath(); g.arc(0, 0, r * .16, 0, 7); g.fill(); g.restore(); } },
};
const TYPE = { wool: ['twill', .8, .92, .3], cotton: ['plain', .7, .95, .12], denim: ['denim', .9, .95, .15], knit: ['knit', 1.7, 1, .3], rib: ['rib', 1.3, 1, .2], leather: ['leather', .75, .42, 0], silk: ['fine', .1, .5, .5], shell: ['fine', .12, .42, .1], skin: ['fine', .06, .58, .35], metal: null, rubber: ['fine', .1, .7, 0] };
/** Cloth by name. print = [pattern, second colour], scale = size of the pattern. Kept, so the same cloth is made once. */
export function cloth(type, color, { print = null, scale = 1, rough, side = T.DoubleSide } = {}) {
  const key = [type, color, print, scale, rough, side].join(); if (made.has(key)) return made.get(key); let m;
  if (type === 'metal') m = new T.MeshStandardMaterial({ color, metalness: 1, roughness: rough ?? .24, envMapIntensity: 2.4 }); else { const [w, p, r, sheen] = TYPE[type], nk = 'n' + w; if (!made.has(nk)) made.set(nk, normal(w, p)); m = new T.MeshPhysicalMaterial({ color, roughness: rough ?? r, normalMap: made.get(nk), side, sheen, sheenRoughness: .55, sheenColor: new T.Color(color).lerp(new T.Color('#ffffff'), .2), clearcoat: type === 'leather' ? .35 : 0, clearcoatRoughness: .4, envMapIntensity: type === 'silk' ? .9 : .85 }); }
  if (print) { const c = document.createElement('canvas'); c.width = c.height = 256; PRINT[print[0]](c.getContext('2d'), color, print[1]); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / scale, 1 / scale); t.anisotropy = 8; m.map = t; m.color.set('#ffffff'); }
  made.set(key, m); return m;
}
