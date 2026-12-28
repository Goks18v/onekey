// From one photo to an animated drawing of the person. Everything runs on this PC: face points and cut-out in the browser (MediaPipe),
// the painting in the local server. The photo is never stored; only the finished drawing is.
import { FaceDetector, FaceLandmarker, GestureRecognizer, ImageSegmenter } from '@mediapipe/tasks-vision';
import { animePortrait, base64ToBytes, bytesToBase64 } from './avatar/anime.ts';
import { cutOutPortrait, orientMask } from './avatar/person.ts';
import { buildAvatar, toPixels } from './avatar/cutout.ts';
import { deriveRig } from './avatar/rig.ts';
import { deriveLook, defaultLook } from './avatar/look.ts';
import { Person, Painted } from './person.js';
import { apart } from './livewords.js';

const FILES = { wasmLoaderPath: '/face/vision_wasm_internal.js', wasmBinaryPath: '/face/vision_wasm_internal.wasm' };
/** Without a real graphics card the "GPU" is imitated in software and far slower than the plain processor. */
let soft; const slow = () => { if (soft === undefined) try { const g = new OffscreenCanvas(1, 1).getContext('webgl2'), x = g.getExtension('WEBGL_debug_renderer_info'); soft = /swiftshader|llvmpipe|basic render|software/i.test(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); } catch { soft = true; } return soft; };
const load = async (K, o) => { if (slow()) return K.createFromOptions(FILES, { ...o, baseOptions: { ...o.baseOptions, delegate: 'CPU' } }); try { return await K.createFromOptions(FILES, { ...o, baseOptions: { ...o.baseOptions, delegate: 'GPU' } }); } catch { return K.createFromOptions(FILES, { ...o, baseOptions: { ...o.baseOptions, delegate: 'CPU' } }); } };
export const faceFinder = (runningMode, numFaces = 1, more = {}) => load(FaceLandmarker, { ...more, baseOptions: { modelAssetPath: '/face/face_landmarker.task' }, runningMode, numFaces });

/** Only where faces are, for the desk guard. `look(picture, wide)` gives the widths of all faces, 0 to 1. With `wide` it also zooms into one part of the picture after another, so people about two metres away are found too. */
export async function peopleFinder() {
  const f = await load(FaceDetector, { baseOptions: { modelAssetPath: '/face/face_detector.tflite' }, runningMode: 'IMAGE', minDetectionConfidence: .5 }), c = new OffscreenCanvas(384, 384), g = c.getContext('2d', { willReadFrequently: true }), far = [[], [], []]; let n = 0;
  const see = (pic, w, h, x, y, s) => { g.fillStyle = '#777'; g.fillRect(0, 0, 384, 384); g.drawImage(pic, x * w, y, s * w, s * w, 0, 0, 384, 384); return f.detect(c).detections.map(d => { const b = d.boundingBox, k = s / 384; return { x: x + (b.originX + b.width / 2) * k, y: y / w + (b.originY + b.height / 2) * k, w: b.width * k }; }); };
  return { close: () => f.close(), /** The nearest face: middle (0 to 1) and width, or null. */ nearest(pic) { const w = pic.videoWidth, h = pic.videoHeight, a = see(pic, w, h, 0, (h - w) / 2, 1).sort((p, q) => q.w - p.w)[0]; return a ? { x: a.x, y: a.y * w / h, w: a.w } : null; }, look(pic, wide) { const w = pic.displayWidth || pic.videoWidth || pic.width, h = pic.displayHeight || pic.videoHeight || pic.height, all = see(pic, w, h, 0, (h - w) / 2, 1); if (wide && all.length) { const i = n++ % 3; far[i] = see(pic, w, h, i * .29, 0, .42); } else far.forEach(a => { a.length = 0; }); return apart([...all, ...far.flat()]).map(p => p.w); } };
}
export const handFinder = () => load(GestureRecognizer, { baseOptions: { modelAssetPath: '/face/gesture_recognizer.task' }, runningMode: 'VIDEO', numHands: 1 });
async function personMask(photo, lm) {
  const s = await load(ImageSegmenter, { baseOptions: { modelAssetPath: '/face/selfie_segmenter.tflite' }, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false });
  try { const r = s.segment(photo), m = r.confidenceMasks[0], out = { w: m.width, h: m.height, data: new Float32Array(m.getAsFloat32Array()) }; r.close(); return orientMask(out, [1, 33, 263, 61, 291].map(i => lm[i]).filter(Boolean)); } finally { s.close(); }
}
const stylize = async rgb => { const r = await fetch('/paint', { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: base64ToBytes(rgb) }); if (!r.ok) throw new Error('paint ' + r.status); return bytesToBase64(new Uint8Array(await r.arrayBuffer())); };
const pixels = c => { const w = c.width, h = c.height, d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data; return (x, y) => { const i = (Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; }; };

/** The painted portrait with hair and shoulders, and a rig that covers the whole picture so eyes and mouth move. */
export async function paintedPerson(photo, lm) {
  const mask = await personMask(photo, lm), p = await animePortrait(photo, lm, { stylize }), cut = cutOutPortrait(p.canvas, mask, photo.width, photo.height, p.box), read = pixels(cut.canvas);
  const mean = (x, y, r) => { const a = [0, 0, 0]; let n = 0; for (let j = -r; j <= r; j += Math.max(1, r / 2)) for (let i = -r; i <= r; i += Math.max(1, r / 2)) { const q = read(Math.round(x + i), Math.round(y + j)); if (q[3] > 128) { n++; for (let k = 0; k < 3; k++) a[k] += q[k]; } } return a.map(v => Math.round(v / Math.max(1, n))); };
  const { rig, crop, scale } = deriveRig(p.landmarks.map(q => q && cut.toCanvas(q)), 0, 0, mean), ox = crop.x * scale, oy = crop.y * scale, move = q => ({ ...q, x: q.x + ox, y: q.y + oy }), m = rig.meta;
  const out = document.createElement('canvas'); out.width = Math.round(cut.canvas.width * scale); out.height = Math.round(cut.canvas.height * scale); const g = out.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cut.canvas, 0, 0, out.width, out.height);
  return { kind: 'anime', image: out, rig: { ...rig, width: out.width, height: out.height, points: rig.points.map(move), headPolygon: rig.headPolygon.map(move), meta: { ...m, cx: m.cx + ox, cy: m.cy + oy, topY: m.topY + oy, chinY: m.chinY + oy, mouthY: m.mouthY + oy } } };
}
/** The drawn cartoon: only colours and proportions are taken from the photo. */
export function drawnPerson(photo, lm) { const b = buildAvatar(photo, lm, 'lifelike'); return { kind: 'drawn', look: deriveLook(b.rig, pixels(b.canvas), 'blue') }; }
export const standIn = () => ({ kind: 'drawn', look: defaultLook('blue') });

/** Something that draws the person on a canvas; `aspect` is height / width. */
export function makeHead(canvas, who) {
  if (who.kind === 'drawn') return new Person(canvas, who.look);
  const r = new Painted(canvas, who.image, who.rig); return { aspect: who.rig.height / who.rig.width, resize: (w, d) => r.resize(w, d), draw: (p, ex) => r.draw(p, ex) };
}

/* ---- the finished drawing is remembered in this browser ---- */
const KEY = 'onekey.assistant';
export function save(who) { const o = who.kind === 'drawn' ? who : { ...who, image: who.image.toDataURL('image/webp', .92) }; try { localStorage.setItem(KEY, JSON.stringify(o)); return true; } catch { return false; } }
export const forget = () => { try { localStorage.removeItem(KEY); } catch { /* private window */ } };
export async function recall() {
  try { const o = JSON.parse(localStorage.getItem(KEY)); if (!o) return null; if (o.kind === 'drawn') return o; const i = new Image(); i.src = o.image; await i.decode(); return { ...o, image: i }; } catch { return null; }
}
export { toPixels };
