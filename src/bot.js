// The assistant on the page: one living person that moves between its places. A 3D figure (figure.js); a drawn portrait when the PC has no 3D.
import { AvatarAnimator } from './avatar/animator.ts';
import { makeHead, standIn, recall } from './face.js';
import { Figure } from './figure.js';
import { ready } from './cloth.js';
import { wardrobe } from './wardrobe.js';
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A canvas with an animated portrait on it. */
export function portrait(canvas, who, seed = 5) {
  const A = new AvatarAnimator(seed); let head = makeHead(canvas, who);
  return { A, get aspect() { return head.aspect; }, wear(w) { canvas.width = 1; head = makeHead(canvas, w); }, size(w) { head.resize(w, Math.min(2, devicePixelRatio || 1)); },
    draw(dt, ex = 0, ey = 0) { const p = { ...A.update(dt) }; if (A.state !== 'thinking') { p.lookX = Math.max(-1, Math.min(1, p.lookX + ex * .8)); p.lookY = Math.max(-1, Math.min(1, p.lookY + ey * .6)); p.yaw += ex * 5; } if (still) p.roll = 0; head.draw(p, still ? { ...A.extras, float: 0, bounce: 0 } : A.extras); } };
}

export function createBot(onTalk, onChange) {
  const el = document.createElement('button'); let cv = document.createElement('canvas'), fig = null; el.id = 'bot'; el.type = 'button'; el.innerHTML = '<i></i>';
  try { fig = new Figure(cv); fig.who(standIn()); wardrobe.subs.push(l => fig.wear(l)); ready.then(() => { fig.stale = true; }, () => {}); } catch (e) { console.error(e); fig = null; cv = document.createElement('canvas'); }
  el.append(cv); document.body.append(el); const P = fig || portrait(cv, standIn()), A = P.A; const plain = A.update.bind(A); let live = null; A.update = dt => { const p = plain(dt); return live ? { ...p, ...live, mouthOpen: Math.max(live.mouthOpen, A.state === 'speaking' ? p.mouthOpen : 0) } : p; }; // the camera leads when the owner is mirrored
  let at = null, last = performance.now(), mx = 0, my = 0, ex = 0, ey = 0, own = null, held = null, moved = 0;
  addEventListener('pointermove', e => { if (!at) return; mx = Math.max(-1, Math.min(1, (e.clientX - at.x - at.w / 2) / 500)); my = Math.max(-1, Math.min(1, (e.clientY - at.y - at.w * .4) / 400)); if (held !== null && fig) { moved += Math.abs(e.movementX); fig.drag = held + (e.clientX - el.x0) / 110; } });
  el.addEventListener('pointerdown', e => { if (fig?.full) { held = fig.drag || 0; el.x0 = e.clientX; } moved = 0; }); addEventListener('pointerup', () => { if (held === null) return; held = null; clearTimeout(el.back); el.back = setTimeout(() => { fig.yaw = Math.atan2(Math.sin(fig.yaw), Math.cos(fig.yaw)); fig.drag = 0; }, 4000); });
  el.addEventListener('click', e => { e.stopPropagation(); if (moved < 6) onTalk(); });
  (function frame(now) { requestAnimationFrame(frame); const dt = now - last || 16; if (!at || document.hidden || document.body.classList.contains('aron') || fig && !fig.full && dt < 30) return; last = now; ex += ((live ? 0 : mx) - ex) * .08; ey += ((live ? 0 : my) - ey) * .08; P.draw(dt, ex, ey); })(performance.now());
  const api = {
    el, A, fig, get aspect() { return P.aspect; }, get own() { return own; },
    /** Head and shoulders in small places, the whole person where there is room. */
    whole(v) { if (fig && fig.full !== v) { fig.full = v; el.classList.toggle('whole', v); at = null; } }, get isWhole() { return !!fig?.full; },
    /** Become another person; null = the stand-in character. */
    wear(who) { own = who || null; fig ? fig.who(who || standIn()) : P.wear(who || standIn()); at = null; onChange(); },
    /** Move to the box {x, y, w, h}: fly there, then it is drawn sharp at the new size. `start` = where to fly from (a rectangle). */
    seat(b, start) {
      const h = b.h || b.w * P.aspect; if (at && Math.abs(at.x - b.x) + Math.abs(at.y - b.y) + Math.abs(at.w - b.w) + Math.abs(at.h - h) < 1.5) return; const from = start || (el.isConnected && el.offsetWidth && api.sat ? el.getBoundingClientRect() : null); at = { ...b, h }; api.sat = true; el.classList.toggle('whole', !!fig?.full);
      el.style.cssText = `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${h}px;--w:${b.w}px`; P.size(b.w, h); el.getAnimations().forEach(a => a.cancel());
      if (from?.width && !still) { const k = from.height / h, dx = from.x + from.width / 2 - b.x - b.w / 2 * k, dy = from.y - b.y; el.animate([{ transform: `translate(${dx}px,${dy}px) scale(${k})` }, { transform: `translate(${dx * .4}px,${dy * .4 - Math.min(50, Math.abs(dx) * .08)}px) scale(${1 + (k - 1) * .4})`, offset: .45 }, { transform: 'none' }], { duration: start ? 1300 : 850, easing: 'cubic-bezier(.3,.1,.2,1)' }); }
    },
    live(p) { live = p; },
    set(s) { if (s === 'idle' && ['success', 'error', 'notify'].includes(A.state)) return; if (s !== 'speaking') A.lip.stop(); A.setState(s); el.dataset.s = s; },
    level(v) { A.setListenLevel(v); el.style.setProperty('--v', v.toFixed(2)); }, speak(t, rate) { A.speak(t, rate); }, word(i) { A.lip.boundary(i); }, end() { A.speakEnd(); }, act(p, ms) { fig?.act(p, ms); },
  };
  recall().then(w => w && api.wear(w)); return api;
}
