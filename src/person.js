// Our own finish on the drawn characters: natural eyes, shaped brows and sunglasses. avatar/ itself stays unchanged.
import { CaricatureRenderer, eyeGeom, browGeom } from './avatar/caricature.ts';
import { AvatarRenderer } from './avatar/render.ts';
import { css, shade, mixRgb } from './avatar/look.ts';

const HW = 88, CX = 150, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Which sunglasses the assistant wears; shared by every picture of it and remembered in this browser. */
const KEY = 'onekey.shades'; export const STYLES = ['none', 'aviator', 'round', 'square'];
export const shades = { style: (() => { try { const v = localStorage.getItem(KEY); return STYLES.includes(v) ? v : 'none'; } catch { return 'none'; } })(), set(v) { this.style = STYLES.includes(v) ? v : 'none'; try { localStorage.setItem(KEY, this.style); } catch { /* private window */ } } };

function lens(g, style, s, r) { // one lens around 0,0; s = side (outwards), r = half width
  g.beginPath();
  if (style === 'round') g.ellipse(0, 0, r * .9, r * .9, 0, 0, 7);
  else if (style === 'square') { g.moveTo(-s * r * .86, -r * .6); g.quadraticCurveTo(0, -r * .72, s * r * 1.06, -r * .7); g.quadraticCurveTo(s * r * 1.1, r * .1, s * r * .82, r * .56); g.quadraticCurveTo(0, r * .78, -s * r * .68, r * .54); g.quadraticCurveTo(-s * r * .9, r * .1, -s * r * .86, -r * .6); }
  else { g.moveTo(-s * r * .8, -r * .56); g.quadraticCurveTo(0, -r * .72, s * r * .92, -r * .56); g.bezierCurveTo(s * r * 1.16, r * .1, s * r * .72, r * .98, s * r * .12, r * .96); g.bezierCurveTo(-s * r * .5, r * .92, -s * r * .84, r * .2, -s * r * .8, -r * .56); }
  g.closePath();
}
/** Sunglasses on the two eye points; `half` = half the width of the face, for the arms. */
export function drawShades(g, a, b, style, half) {
  const d = Math.hypot(b.x - a.x, b.y - a.y), r = d * .44, metal = style !== 'square', line = d * (metal ? .032 : .062), frame = metal ? '#cfd9ee' : '#0d1222';
  g.save(); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2); g.rotate(Math.atan2(b.y - a.y, b.x - a.x)); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = frame; g.lineWidth = line;
  for (const s of [-1, 1]) { const x0 = s * (d / 2 + r * .92), x1 = s * Math.max(half, d / 2 + r); g.beginPath(); g.moveTo(x0, -r * .42); g.lineTo(x1, -r * .3); g.stroke(); }
  g.beginPath(); g.moveTo(-d / 2 + r * .84, -r * .3); g.quadraticCurveTo(0, -r * .56, d / 2 - r * .84, -r * .3); g.stroke(); if (style === 'aviator') { g.beginPath(); g.moveTo(-d / 2 + r * .6, -r * .62); g.lineTo(d / 2 - r * .6, -r * .62); g.stroke(); }
  for (const s of [-1, 1]) {
    g.save(); g.translate(s * d / 2, r * .1); lens(g, style, s, r); g.save(); g.shadowColor = 'rgba(20,14,30,.35)'; g.shadowBlur = r * .25; g.shadowOffsetY = r * .1; g.fillStyle = '#0a1228'; g.fill(); g.restore();
    g.save(); g.clip(); const t = g.createLinearGradient(0, -r * .7, 0, r); t.addColorStop(0, '#070c1c'); t.addColorStop(.55, '#12275c'); t.addColorStop(1, '#3f6fd0'); g.fillStyle = t; g.fillRect(-r * 1.3, -r, r * 2.6, r * 2.2);
    g.fillStyle = 'rgba(225,238,255,.2)'; g.beginPath(); g.moveTo(-r * .55, -r); g.lineTo(-r * .05, -r); g.lineTo(-r * .75, r); g.lineTo(-r * 1.25, r); g.fill(); g.fillStyle = 'rgba(225,238,255,.12)'; g.beginPath(); g.moveTo(r * .14, -r); g.lineTo(r * .3, -r); g.lineTo(-r * .4, r); g.lineTo(-r * .56, r); g.fill(); g.restore();
    lens(g, style, s, r); g.stroke(); g.restore();
  }
  g.restore();
}

/** An iris with depth: dark rim, fine fibres, pupil and the reflection of a window. */
function iris(g, x, y, r, c, seed) {
  const G = g.createRadialGradient(x, y + r * .35, r * .1, x, y, r); G.addColorStop(0, css(shade(c, 1.45))); G.addColorStop(.6, css(c)); G.addColorStop(.86, css(shade(c, .62))); G.addColorStop(1, css(shade(c, .28)));
  g.fillStyle = G; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.lineWidth = r * .045; for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283 + Math.sin(i * 7.3 + seed) * .07, q = .56 + .3 * Math.abs(Math.sin(i * 3.7 + seed)); g.strokeStyle = css(shade(c, i % 3 ? 1.6 : .6), .34); g.beginPath(); g.moveTo(x + Math.cos(a) * r * .42, y + Math.sin(a) * r * .42); g.lineTo(x + Math.cos(a) * r * q, y + Math.sin(a) * r * q); g.stroke(); }
  g.fillStyle = '#0a070b'; g.beginPath(); g.arc(x, y, r * .4, 0, 7); g.fill();
}
const glint = (g, x, y, r) => { g.fillStyle = 'rgba(255,255,255,.94)'; g.beginPath(); g.ellipse(x - r * .32, y - r * .36, r * .2, r * .25, -.3, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.38)'; g.beginPath(); g.arc(x + r * .36, y + r * .4, r * .12, 0, 7); g.fill(); };

export class Person extends CaricatureRenderer {
  constructor(canvas, look) { const own = { ...look, eyeGap: look.eyeGap * .86 }; super(canvas, own); this.own = own; this.reads = !!look.glasses; }
  draw(p, ex) { this.own.glasses = this.reads || (!this.plain && shades.style !== 'none'); super.draw(p, ex); if (this.plain) this.ctx.clearRect(0, 296, 300, 80); }
  /* ---- a clean, softly lit look: no ink outlines, light from the upper left ---- */
  drawBack(g, look, ex) {
    const w = HW * look.faceW, h = look.hair;
    if (ex.level > .01 || ex.state === 'listening') { g.strokeStyle = css(look.accent, .2 + .4 * ex.level); g.lineWidth = 2 + 4 * ex.level; g.beginPath(); g.ellipse(CX, 160, w * (1.24 + ex.level * .08), 142 * (1 + ex.level * .06), 0, 0, 7); g.stroke(); }
    const G = g.createLinearGradient(0, 40, 0, 310); G.addColorStop(0, css(shade(h, .9))); G.addColorStop(1, css(shade(h, .5))); g.fillStyle = G;
    if (look.hairStyle === 'long') { g.beginPath(); g.moveTo(CX, 26); g.bezierCurveTo(CX + w * 1.2, 24, CX + w * 1.26, 130, CX + w * 1.2, 210); g.bezierCurveTo(CX + w * 1.18, 262, CX + w * 1.22, 296, CX + w * .98, 326); g.lineTo(CX - w * .98, 326); g.bezierCurveTo(CX - w * 1.22, 296, CX - w * 1.18, 262, CX - w * 1.2, 210); g.bezierCurveTo(CX - w * 1.26, 130, CX - w * 1.2, 24, CX, 26); g.fill(); }
    if (look.hairStyle === 'bun') { g.beginPath(); g.ellipse(CX + 6, 26, 30, 26, 0, 0, 7); g.fill(); }
  }
  drawBody(g, look, p) {
    if (this.plain) return; // the 3D figure has its own body
    const s = look.skin, navy = mixRgb(shade(look.shirt, .3), [16, 24, 52], .55), b = p.breath * 1.5;
    let G = g.createLinearGradient(0, 246, 0, 312); G.addColorStop(0, css(shade(s, .6))); G.addColorStop(.55, css(shade(s, .82))); G.addColorStop(1, css(shade(s, .92))); g.fillStyle = G; g.beginPath(); g.moveTo(CX - 31, 236); g.bezierCurveTo(CX - 31, 280, CX - 33, 292, CX - 48, 304); g.lineTo(CX, 350); g.lineTo(CX + 48, 304); g.bezierCurveTo(CX + 33, 292, CX + 31, 280, CX + 31, 236); g.fill();
    // white shirt, then the jacket with its lapels
    G = g.createLinearGradient(0, 296, 0, 356); G.addColorStop(0, '#ffffff'); G.addColorStop(1, '#cfdcf5'); g.fillStyle = G; g.beginPath(); g.moveTo(CX - 46, 298 - b); g.lineTo(CX, 340); g.lineTo(CX + 46, 298 - b); g.lineTo(CX + 62, 360); g.lineTo(CX - 62, 360); g.fill();
    G = g.createLinearGradient(CX - 130, 300, CX + 130, 360); G.addColorStop(0, css(shade(navy, 1.28))); G.addColorStop(.5, css(navy)); G.addColorStop(1, css(shade(navy, .7)));
    for (const k of [-1, 1]) { g.fillStyle = G; g.beginPath(); g.moveTo(CX + k * 45, 294 - b); g.bezierCurveTo(CX + k * 78, 304 - b, CX + k * 132, 306 - b, CX + k * 142, 360); g.lineTo(CX + k * 6, 360); g.closePath(); g.fill(); g.fillStyle = css(shade(navy, k < 0 ? 1.4 : 1.18)); g.beginPath(); g.moveTo(CX + k * 45, 294 - b); g.lineTo(CX + k * 74, 322); g.lineTo(CX + k * 57, 328); g.lineTo(CX + k * 58, 340); g.lineTo(CX + k * 6, 362); g.closePath(); g.fill(); }
  }
  head(g, look) { const w = HW * look.faceW, j = 40 - 14 * look.chin; g.beginPath(); g.moveTo(CX, 46); g.bezierCurveTo(CX + w * .72, 46, CX + w, 92, CX + w, 146); g.bezierCurveTo(CX + w, 206, CX + w * .74, 240, CX + j, 266); g.quadraticCurveTo(CX, 286, CX - j, 266); g.bezierCurveTo(CX - w * .74, 240, CX - w, 206, CX - w, 146); g.bezierCurveTo(CX - w, 92, CX - w * .72, 46, CX, 46); g.closePath(); }
  drawHead(g, look) {
    const w = HW * look.faceW, s = look.skin, warm = mixRgb(s, [214, 92, 70], .3);
    for (const k of [-1, 1]) { const x = CX + k * (w + 2), G = g.createRadialGradient(x, 168, 2, x, 172, 24); G.addColorStop(0, css(shade(warm, .82))); G.addColorStop(1, css(shade(s, k < 0 ? .98 : .86))); g.fillStyle = G; g.beginPath(); g.ellipse(x, 170, 12, 22, k * .12, 0, 7); g.fill(); }
    let G = g.createRadialGradient(CX - 34, 118, 20, CX, 160, 158); G.addColorStop(0, css(shade(s, 1.22))); G.addColorStop(.45, css(s)); G.addColorStop(.8, css(shade(mixRgb(s, warm, .35), .86))); G.addColorStop(1, css(shade(warm, .66))); this.head(g, look); g.fillStyle = G; g.fill();
    g.save(); this.head(g, look); g.clip(); // side of the face in shade, a cool rim light on the far edge
    G = g.createLinearGradient(CX + w * .35, 0, CX + w, 0); G.addColorStop(0, css(shade(warm, .6), 0)); G.addColorStop(1, css(shade(warm, .6), .42)); g.fillStyle = G; g.fillRect(CX, 40, w + 4, 250); this.head(g, look); g.strokeStyle = 'rgba(150,190,255,.4)'; g.lineWidth = 3; g.shadowColor = 'rgba(120,170,255,.8)'; g.shadowBlur = 8; g.beginPath(); g.moveTo(CX + w, 120); g.bezierCurveTo(CX + w + 1, 206, CX + w * .74, 240, CX + 36, 270); g.stroke(); g.restore();
  }
  drawFace(g, look, p) {
    const s = look.skin, blush = mixRgb(s, [236, 96, 96], .5);
    for (const k of [-1, 1]) { const x = CX + k * (look.eyeGap + 13), G = g.createRadialGradient(x, 200, 1, x, 200, 25); G.addColorStop(0, css(blush, .3 + p.smile * .15)); G.addColorStop(1, css(blush, 0)); g.fillStyle = G; g.fillRect(x - 26, 174, 52, 52); }
    this.drawBrows(g, look, p); for (const k of [-1, 1]) this.drawEye(g, look, p, k);
    const d = shade(mixRgb(s, [150, 60, 50], .35), .66); // nose: a shaded side, the tip lit, two soft nostrils
    let G = g.createLinearGradient(CX, 0, CX + 15, 0); G.addColorStop(0, css(d, .3)); G.addColorStop(1, css(d, 0)); g.fillStyle = G; g.beginPath(); g.moveTo(CX + 4, 160); g.quadraticCurveTo(CX + 7, 186, CX + 14, 201); g.quadraticCurveTo(CX + 8, 208, CX + 2, 206); g.closePath(); g.fill();
    G = g.createRadialGradient(CX - 2, 194, 0, CX - 2, 194, 10); G.addColorStop(0, css(shade(s, 1.55), .7)); G.addColorStop(1, css(shade(s, 1.55), 0)); g.fillStyle = G; g.fillRect(CX - 13, 183, 24, 24);
    g.lineCap = 'round'; g.strokeStyle = css(d, .75); g.lineWidth = 2.2; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(CX + k * 4, 208); g.quadraticCurveTo(CX + k * 9, 204.500, CX + k * 12.500, 205.500); g.stroke(); }
    this.drawMouth(g, look, p);
  }
  drawMouth(g, look, p) {
    const o = clamp(p.mouthOpen, 0, 1), w = 25 * look.mouthW * (1 - .22 * o + .2 * clamp(p.smile, 0, 1)), y = 233, h = 30 * o, c = 2 + p.smile * 7, lip = mixRgb(look.skin, [190, 62, 74], .5), dark = shade(lip, .52);
    const up = () => { g.moveTo(CX - w, y - c * .5); g.bezierCurveTo(CX - w * .5, y - 6 - o * 3, CX - 6, y - 7 - o * 3, CX, y - 4.500 - o * 3); g.bezierCurveTo(CX + 6, y - 7 - o * 3, CX + w * .5, y - 6 - o * 3, CX + w, y - c * .5); };
    g.fillStyle = css(shade(lip, .9), .9); g.beginPath(); up(); g.bezierCurveTo(CX + w * .55, y + c * 1.1 + h * 1.15 + 8, CX - w * .55, y + c * 1.1 + h * 1.15 + 8, CX - w, y - c * .5); g.fill();
    const inner = () => { g.beginPath(); g.moveTo(CX - w * .9, y - c * .42); g.quadraticCurveTo(CX, y + c * .75 - o * 5, CX + w * .9, y - c * .42); g.bezierCurveTo(CX + w * .5, y + c * .9 + h, CX - w * .5, y + c * .9 + h, CX - w * .9, y - c * .42); g.closePath(); };
    if (o > .06) { g.save(); inner(); g.fillStyle = '#3a0f1a'; g.fill(); g.clip(); g.fillStyle = '#fbf8f5'; g.beginPath(); g.ellipse(CX, y - 1 + c * .3, w * .78, 3 + h * .17, 0, 0, 7); g.fill(); g.fillStyle = '#c95a6c'; g.beginPath(); g.ellipse(CX, y + c * .7 + h * .82, w * .5, h * .28, 0, 0, 7); g.fill(); g.restore(); }
    else { g.strokeStyle = css(dark, .9); g.lineWidth = 2; g.beginPath(); g.moveTo(CX - w, y - c * .5); g.quadraticCurveTo(CX, y + c * 1.05, CX + w, y - c * .5); g.stroke(); }
    g.strokeStyle = css(shade(lip, 1.5), .55); g.lineWidth = 2; g.beginPath(); g.moveTo(CX - w * .3, y + c * .95 + h * .86 + 4); g.quadraticCurveTo(CX, y + c * 1.1 + h * .86 + 5.500, CX + w * .3, y + c * .95 + h * .86 + 4); g.stroke();
  }
  drawHairFront(g, look) {
    const w = HW * look.faceW, h = look.hair, st = look.hairStyle; if (st === 'bald') return;
    const G = g.createLinearGradient(CX - w, 20, CX + w, 130); G.addColorStop(0, css(shade(h, 1.12))); G.addColorStop(.35, css(shade(h, 1.02))); G.addColorStop(1, css(shade(h, .55)));
    const shape = () => { g.beginPath(); if (st === 'curly') { for (let i = 0; i < 13; i++) { const a = Math.PI * (.97 + i / 12 * 1.06), x = CX + Math.cos(a) * w * .98, y = 122 + Math.sin(a) * 90; g.moveTo(x + 23, y); g.arc(x, y, 23, 0, 7); } for (const [x, y] of [[-44, 70], [-14, 58], [18, 58], [48, 72]]) { g.moveTo(CX + x + 27, y); g.arc(CX + x, y, 27, 0, 7); } return; }
      // side parting on the left, swept over to the right
      g.moveTo(CX - w - 3, 158); g.bezierCurveTo(CX - w - 12, 92, CX - w * .86, 26, CX - 8, 20); g.bezierCurveTo(CX + w * .72, 14, CX + w + 14, 74, CX + w + 3, 158); g.bezierCurveTo(CX + w - 3, 134, CX + w - 5, 118, CX + w * .8, 100); g.bezierCurveTo(CX + w * .45, 92, CX + 6, 92, CX - w * .42, 62); g.bezierCurveTo(CX - w * .6, 92, CX - w * .84, 104, CX - w * .9, 122); g.bezierCurveTo(CX - w * .95, 134, CX - w * .97, 146, CX - w - 3, 158); g.closePath(); };
    g.save(); g.shadowColor = 'rgba(40,14,10,.38)'; g.shadowBlur = 9 * this.k * this.dpr; g.shadowOffsetY = 4 * this.k * this.dpr; shape(); g.fillStyle = G; g.fill(); g.restore();
    g.save(); shape(); g.clip(); g.lineCap = 'round';
    if (st !== 'curly') for (let i = 0; i < 26; i++) { const k = i / 25, light = i % 3 === 0; g.strokeStyle = css(shade(h, light ? 1.5 : .5), light ? .2 : .26); g.lineWidth = light ? 1.5 : 1.1; g.beginPath(); g.moveTo(CX - w * .42 + k * 6, 58 - k * 34); g.bezierCurveTo(CX - 6 + k * 34, 82 - k * 66, CX + w * (.5 + k * .3), 88 - k * 58, CX + w * (.86 + k * .16), 112 + k * 40); g.stroke(); if (i < 13) { g.beginPath(); g.moveTo(CX - w * .44, 56 - k * 30); g.bezierCurveTo(CX - w * (.62 + k * .3), 70 - k * 24, CX - w * (.86 + k * .2), 100 - k * 10, CX - w * (.9 + k * .24), 150); g.stroke(); } }
    const H = g.createRadialGradient(CX + 6, 50, 2, CX + 6, 50, w * .62); H.addColorStop(0, css(shade(h, 1.75), .38)); H.addColorStop(1, css(shade(h, 1.75), 0)); g.fillStyle = H; g.save(); g.translate(CX + 6, 50); g.scale(1, .3); g.translate(-CX - 6, -50); g.fillRect(0, -200, 300, 500); g.restore(); g.restore();
  }
  drawHeadset(g, look, p, lvl) {
    if (this.plain) return; // the 3D figure wears a real one
    const w = HW * look.faceW, a = look.accent, band = g.createLinearGradient(CX - w, 0, CX + w, 0); band.addColorStop(0, '#f6f9ff'); band.addColorStop(.45, '#c3d0ea'); band.addColorStop(1, '#7f8fb4'); g.lineCap = 'round';
    g.strokeStyle = band; g.lineWidth = 7; g.beginPath(); g.moveTo(CX - w - 8, 150); g.bezierCurveTo(CX - w - 16, -12, CX + w + 16, -12, CX + w + 8, 150); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(CX - w - 9.500, 140); g.bezierCurveTo(CX - w - 15, 40, CX - 50, 12, CX, 27); g.stroke();
    g.strokeStyle = '#a9b8d8'; g.lineWidth = 3; g.beginPath(); g.moveTo(CX + w + 9, 194); g.bezierCurveTo(CX + w + 2, 246, CX + 62, 254, CX + 42, 246); g.stroke(); g.fillStyle = '#17213f'; g.beginPath(); g.ellipse(CX + 41, 245.500, 7, 4.600, .3, 0, 7); g.fill();
    for (const k of [-1, 1]) { const x = CX + k * (w + 9), G = g.createLinearGradient(x - 12, 0, x + 12, 0); G.addColorStop(0, k < 0 ? '#ffffff' : '#b8c6e4'); G.addColorStop(1, k < 0 ? '#aebddd' : '#7686ac'); g.fillStyle = '#141c36'; g.beginPath(); g.roundRect(x - k * 7 - 7, 144, 14, 54, 7); g.fill(); g.fillStyle = G; g.beginPath(); g.roundRect(x - 9, 140, 19, 62, 9.500); g.fill(); g.save(); g.shadowColor = css(a); g.shadowBlur = (6 + 16 * lvl) * this.k * this.dpr; g.fillStyle = css(shade(a, 1.25 + .4 * lvl)); g.beginPath(); g.roundRect(x - 1.500, 157, 4, 28, 2); g.fill(); g.restore(); }
  }
  drawGlasses(g, look, p) { if (this.plain || shades.style === 'none') return super.drawGlasses(g, look, p); drawShades(g, { x: CX - look.eyeGap, y: 153 }, { x: CX + look.eyeGap, y: 153 }, shades.style, (HW + 2) * look.faceW); }
  drawBrows(g, look, p) {
    const { lift, slant } = browGeom(p), c = shade(look.hair, .95);
    for (const s of [-1, 1]) { const x = CX + s * look.eyeGap, y = 122 + lift * .8; g.fillStyle = css(c, .92); g.beginPath(); g.moveTo(x - s * 25, y + 4 - slant); g.quadraticCurveTo(x - s * 2, y - 8 - slant * .4, x + s * 13, y - 7); g.quadraticCurveTo(x + s * 23, y - 4, x + s * 30, y + 5 + slant * .2); g.quadraticCurveTo(x + s * 18, y + 1, x + s * 8, y); g.quadraticCurveTo(x - s * 8, y + 1, x - s * 24, y + 11 - slant); g.closePath(); g.fill(); }
  }
  drawEye(g, look, p, s) {
    const e = eyeGeom(p), x = CX + s * look.eyeGap, y = 154, W = 23, open = clamp(e.ry / 21, .02, 1.15) * (1 - .3 * e.squint), up = 17.5 * open, low = 10 * Math.min(1, open * 1.15) * (1 - .55 * e.squint), skin = look.skin, dark = shade(mixRgb(look.hair, [30, 18, 20], .6), .7);
    // inner corner a little lower than the outer one, highest point of the lid towards the nose: an almond, not a ball
    const ix = x - s * W, ox = x + s * W, iy = y + 3.5, oy = y - 1.5, rest = 4 * (1 - open), top = k => { g.bezierCurveTo(x - s * W * .55, y - up * 1.22 * k + rest, x + s * W * .4, y - up * 1.3 * k + rest, ox, oy); }, bottom = () => { g.bezierCurveTo(x + s * W * .5, y + low * 1.25 + rest * .5, x - s * W * .45, y + low * 1.35 + rest * .5, ix, iy); };
    const soft = g.createRadialGradient(x, y, 8, x, y, 38); soft.addColorStop(0, css(shade(skin, .62), .34)); soft.addColorStop(1, css(shade(skin, .62), 0)); g.fillStyle = soft; g.beginPath(); g.ellipse(x, y - 2, 38, 27, 0, 0, 7); g.fill();
    if (open > .12) {
      g.save(); g.beginPath(); g.moveTo(ix, iy); top(1); bottom(); g.closePath(); g.clip();
      const w = g.createRadialGradient(x, y, 4, x, y, W * 1.1); w.addColorStop(0, '#fbfaf8'); w.addColorStop(.65, '#efebe8'); w.addColorStop(1, '#c9bcba'); g.fillStyle = w; g.fillRect(x - 40, y - 40, 80, 80);
      g.fillStyle = 'rgba(214,132,124,.75)'; g.beginPath(); g.ellipse(ix + s * 2, iy, 4.2, 3, 0, 0, 7); g.fill();
      const px = x + p.lookX * 7.5, py = y - 1.5 + p.lookY * 5, r = 12.2; iris(g, px, py, r, look.eye, s);
      const sh = g.createLinearGradient(0, y - up, 0, y - up + 15); sh.addColorStop(0, 'rgba(24,12,20,.62)'); sh.addColorStop(1, 'rgba(24,12,20,0)'); g.fillStyle = sh; g.fillRect(x - 40, y - 40, 80, 80); glint(g, px, py, r); g.restore();
      g.strokeStyle = css(shade(skin, .55), .75); g.lineWidth = 1.6; g.beginPath(); g.moveTo(ox, oy); bottom(); g.stroke();
      g.strokeStyle = 'rgba(255,240,235,.35)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(x, y + low * .98, W * .6, 2.2, 0, .3, 2.84); g.stroke();
    }
    // upper lid: thicker towards the outside, a few short lashes, and the fold above it
    g.fillStyle = css(dark); g.beginPath(); g.moveTo(ix, iy); top(1); g.lineTo(ox + s * 2.5, oy - 1.5); g.bezierCurveTo(x + s * W * .42, y - up * 1.3 + rest - 4.6, x - s * W * .55, y - up * 1.22 + rest - 2.6, ix, iy); g.closePath(); g.fill();
    g.strokeStyle = css(dark); g.lineCap = 'round'; g.lineWidth = 1.5; for (let i = 0; i < 4; i++) { const k = .55 + i * .14, lx = x + s * W * (k * 2 - 1) * .98, ly = y - up * (1 - Math.pow(k * 2 - 1, 2)) * .95 + rest - 1 + (oy - y) * k; g.beginPath(); g.moveTo(lx, ly); g.quadraticCurveTo(lx + s * 2.5, ly - 1.5 * open, lx + s * 4.5, ly - 4.5 * open + 2 * (1 - open)); g.stroke(); }
    g.strokeStyle = css(shade(skin, .58), .55); g.lineWidth = 1.8; g.beginPath(); g.moveTo(ix + s * 4, iy - 9 * open - 3); g.bezierCurveTo(x - s * W * .5, y - up * 1.2 - 8, x + s * W * .45, y - up * 1.25 - 8, ox + s * 1, oy - 6); g.stroke();
  }
}

/** The painted portrait: the painting tends to flatten the eyes, so rim, pupil and reflection are put back, inside the eye only. */
export class Painted extends AvatarRenderer {
  paintShapes(sh, rig, p) {
    const own = this.plain ? 'none' : shades.style, g = this.ctx, P = this.pos, at = i => ({ x: P[i * 2], y: P[i * 2 + 1] }), open = clamp(1 - p.blink * 1.6, 0, 1), eyes = rig.eyes.map(e => ({ e, c: at(e.iris[0]) }));
    if (open > 0 && own === 'none') for (const { e, c } of eyes) {
      const ring = e.iris.slice(1).map(at), r = ring.reduce((a, q) => a + Math.hypot(q.x - c.x, q.y - c.y), 0) / Math.max(1, ring.length); if (!(r > 1.5)) continue; const by = (a, b) => a.x - b.x, line = [...[e.outer, ...e.up, e.inner].map(at).sort(by), ...e.low.map(at).sort(by).reverse()];
      g.save(); g.globalAlpha = open; this.path(line); g.clip(); const G = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, r * 1.06); G.addColorStop(0, 'rgba(8,5,8,.85)'); G.addColorStop(.32, 'rgba(8,5,8,.8)'); G.addColorStop(.42, 'rgba(150,104,70,.42)'); G.addColorStop(.7, 'rgba(120,78,50,.26)'); G.addColorStop(.93, 'rgba(8,5,8,.45)'); G.addColorStop(1, 'rgba(8,5,8,0)'); g.fillStyle = G; g.beginPath(); g.arc(c.x, c.y, r * 1.06, 0, 7); g.fill(); glint(g, c.x, c.y, r); g.restore();
    }
    super.paintShapes(sh, rig, p);
    if (own !== 'none') { const [a, b] = eyes.map(q => q.c).sort((m, n) => m.x - n.x); drawShades(g, a, b, own, rig.meta.faceW * .5); }
  }
}
