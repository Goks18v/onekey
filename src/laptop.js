// Procedural laptop: machined shell, real key shapes, and full internals that can be pulled apart.
import * as THREE from 'three';
import { MARK } from './mark.js';

export const KEY = new THREE.Vector3(1.47, .07, -.86);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const rr = (w, d, r, cx = 0, cz = 0, P = THREE.Shape) => {
  const s = new P(), x = cx - w / 2, y = -cz - d / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + d - r); s.absarc(x + w - r, y + d - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + d); s.absarc(x + r, y + d - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s;
};
const slab = (shape, h, b = .01, seg = 3, curve = 10) =>
  new THREE.ExtrudeGeometry(shape, { depth: Math.max(.0005, h - 2 * b), bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: seg, curveSegments: curve }).translate(0, 0, b).rotateX(-Math.PI / 2);

const canvas = (w, h, f, srgb = true) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
};
const noise = (n, lo, hi, streak = 1) => {
  const t = canvas(n, n, (g) => {
    const d = g.createImageData(n, n); let s = 7;
    for (let y = 0; y < n; y++) for (let x = 0, v = 0; x < n; x++) {
      if (x % streak === 0) { s = (s * 16807) % 2147483647; v = lo + (hi - lo) * (s / 2147483647); }
      const i = (y * n + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
  }, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
};

export function buildLaptop(logoSrc) {
  const rig = new THREE.Group();
  const layer = () => { const g = new THREE.Group(); rig.add(g); return g; };
  const bottom = layer(), inner = layer(), deck = layer(), board = layer(), one = layer(), lidMount = layer();
  const mesh = (g, m, p, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };

  /* materials */
  const grain = noise(256, 118, 255); grain.repeat.set(3.2, 3.2);
  const alu = new THREE.MeshStandardMaterial({ color: 0x434b5e, metalness: 1, roughness: .46, roughnessMap: grain });
  const chrome = new THREE.MeshPhysicalMaterial({ color: 0xc9d2e2, metalness: 1, roughness: .12 });
  const black = new THREE.MeshStandardMaterial({ color: 0x05070b, roughness: .7, metalness: .1 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x08090c, roughness: .95 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x030407, roughness: .12, metalness: 0 });
  const copper = new THREE.MeshPhysicalMaterial({ color: 0xc9794a, metalness: 1, roughness: .24, emissive: 0xff3a10, emissiveIntensity: 0 });

  /* bottom cover */
  mesh(slab(rr(3.56, 2.42, .13), .045, .016), alu, bottom, 0, -.104);
  const slot = new THREE.InstancedMesh(slab(rr(.5, .022, .01), .004, .001, 1, 4), black, 44), M = new THREE.Matrix4();
  for (let i = 0; i < 44; i++) slot.setMatrixAt(i, M.makeTranslation(i < 22 ? -1.15 : 1.15, -.0605, -.98 + (i % 22) * .038)); bottom.add(slot);
  for (const [x, z] of [[-1.45, -.98], [1.45, -.98], [-1.45, 1], [1.45, 1]]) mesh(slab(rr(.42, .07, .034), .02, .006), rubber, bottom, x, -.118, z);

  /* internals */
  const pcb = canvas(1024, 768, (g, w, h) => {
    g.fillStyle = '#0a1210'; g.fillRect(0, 0, w, h); let s = 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    g.lineWidth = 2; for (let i = 0; i < 420; i++) { g.strokeStyle = `rgba(${70 + R() * 60},${120 + R() * 60},${90 + R() * 40},${.16 + R() * .3})`; let x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { const L = 20 + R() * 100, a = Math.floor(R() * 8) * Math.PI / 4; x += Math.cos(a) * L; y += Math.sin(a) * L; g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 900; i++) { g.fillStyle = R() > .4 ? '#b99a52' : '#5e6b66'; const q = 2 + R() * 4; g.fillRect(R() * w, R() * h, q, q); }
  }); pcb.repeat.set(1 / 1.7, 1 / 1.25); pcb.offset.set(.5, .5); pcb.wrapS = pcb.wrapT = THREE.RepeatWrapping;
  const pcbM = new THREE.MeshPhysicalMaterial({ map: pcb, roughness: .42, metalness: .25, clearcoat: .5, clearcoatRoughness: .3 });
  mesh(slab(rr(1.56, 1.16, .04, 0, -.52), .014, .003), pcbM, inner, 0, -.05);
  const chipM = new THREE.MeshPhysicalMaterial({ color: 0x0c0e12, roughness: .4, clearcoat: .4 });
  let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const smd = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: .45, metalness: .5 }), 230), c3 = new THREE.Color();
  for (let i = 0; i < 230; i++) { const w = .014 + rnd() * .05, d = .014 + rnd() * .04, h = .008 + rnd() * .014; smd.setMatrixAt(i, M.makeScale(w, h, d).setPosition(-.74 + rnd() * 1.48, -.036 + h / 2, -1.06 + rnd() * 1.08)); smd.setColorAt(i, c3.set([0x14171d, 0x8d7345, 0x9aa2ad, 0x2a2f38][i % 4])); }
  inner.add(smd);
  const plate = mat => (x, z, w) => { mesh(slab(rr(w + .1, w + .1, .02), .012, .003), chipM, inner, x, -.036, z); return mesh(slab(rr(w, w, .025), .022, .005), mat, inner, x, -.026, z); };
  const cpuM = copper.clone(), gpuM = copper.clone(), cpu = plate(cpuM)(-.32, -.52, .32), gpu = plate(gpuM)(.36, -.48, .4);
  const pipeM = copper, pipe = pts => { const t = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(p[0], 0, p[1]))), 90, .03, 12), pipeM, inner, 0, .008); t.scale.y = .5; };
  pipe([[.55, -.44], [.1, -.56], [-.4, -.6], [-.85, -.95], [-1.2, -1.1], [-1.55, -1.1]]); pipe([[.5, -.36], [0, -.46], [-.45, -.5], [-.9, -.88], [-1.2, -1.03], [-1.55, -1.03]]);
  pipe([[-.5, -.6], [0, -.66], [.45, -.6], [.88, -.95], [1.2, -1.1], [1.55, -1.1]]); pipe([[-.45, -.44], [.05, -.38], [.5, -.52], [.92, -.88], [1.2, -1.03], [1.55, -1.03]]);
  const fin = new THREE.InstancedMesh(new THREE.BoxGeometry(.006, .06, .12), new THREE.MeshStandardMaterial({ color: 0x8b93a1, metalness: 1, roughness: .5 }), 120);
  for (let i = 0; i < 120; i++) fin.setMatrixAt(i, M.makeTranslation((i < 60 ? -1.55 : .85) + (i % 60) * .0119, -.01, -1.13)); inner.add(fin);

  const bs = new THREE.Shape(); bs.moveTo(.13, 0); bs.quadraticCurveTo(.25, .035, .345, .13); bs.lineTo(.352, .122); bs.quadraticCurveTo(.26, .018, .13, -.008);
  const bladeG = new THREE.ExtrudeGeometry(bs, { depth: .04, bevelEnabled: false, curveSegments: 6 }).rotateX(-Math.PI / 2);
  const bladeM = new THREE.MeshPhysicalMaterial({ color: 0x1b212c, roughness: .35, metalness: .35, clearcoat: .6, side: THREE.DoubleSide });
  const fans = [-1.2, 1.2].map(x => {
    const g = new THREE.Group(); g.position.set(x, -.045, -.62); inner.add(g);
    const sh = rr(.86, .84, .12); const h = new THREE.Path(); h.absarc(0, 0, .375, 0, Math.PI * 2, true); sh.holes.push(h);
    mesh(slab(sh, .06, .006, 2, 40), new THREE.MeshPhysicalMaterial({ color: 0x0e1118, roughness: .5, metalness: .6 }), g);
    mesh(slab(rr(.8, .78, .1), .006, .001), black, g);
    const rot = new THREE.Group(); rot.position.y = .01; g.add(rot);
    const b = new THREE.InstancedMesh(bladeG, bladeM, 37); for (let i = 0; i < 37; i++) b.setMatrixAt(i, M.makeRotationY(i / 37 * Math.PI * 2)); b.castShadow = true; rot.add(b);
    mesh(new THREE.CylinderGeometry(.13, .14, .044, 48), chipM, rot, 0, .021); mesh(new THREE.TorusGeometry(.095, .004, 8, 48).rotateX(Math.PI / 2), chrome, rot, 0, .044);
    return rot;
  });
  const label = canvas(512, 256, (g, w, h) => { g.fillStyle = '#0d1016'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2b3240'; g.lineWidth = 3; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = '#7f8a9c'; g.font = '600 30px "Segoe UI",sans-serif'; g.fillText('BATTERY', 40, 66); g.fillStyle = '#39414f'; for (let i = 0; i < 5; i++) g.fillRect(40, 96 + i * 24, 300 - i * 36, 8); });
  label.wrapS = label.wrapT = THREE.RepeatWrapping; label.repeat.set(1 / .98, 1 / .8); label.offset.set(.5, .5);
  const batM = new THREE.MeshPhysicalMaterial({ map: label, roughness: .5, clearcoat: .3 });
  for (const x of [-1.06, 0, 1.06]) mesh(slab(rr(1, .82, .05), .07, .014), batM, inner, x, -.052, .64);
  for (const z of [-.02, .06]) { mesh(slab(rr(.72, .06, .008), .03, .003), pcbM, inner, -.34, -.034, z); }
  mesh(slab(rr(.6, .13, .01), .014, .003), pcbM, inner, .42, -.034, .02); mesh(slab(rr(.17, .1, .008), .014, .002), chipM, inner, .3, -.022, .02);
  for (const [x, z] of [[-.74, -1.06], [.74, -1.06], [-.74, .02], [.74, .02], [-1.6, -.2], [1.6, -.2], [-1.6, 1.08], [1.6, 1.08]]) mesh(new THREE.CylinderGeometry(.024, .024, .016, 20), chrome, inner, x, -.03, z);

  /* top case: side wall plus a plate with real openings */
  const wall = rr(3.6, 2.46, .15); wall.holes.push(rr(3.48, 2.34, .1, 0, 0, THREE.Path)); mesh(slab(wall, .112, .012, 4, 16), alu, deck, 0, -.058);
  const top = rr(3.6, 2.46, .15); top.holes.push(rr(2.84, 1.24, .035, -.16, -.36, THREE.Path), rr(1.18, .74, .04, -.1, .74, THREE.Path), rr(.262, .226, .036, KEY.x, KEY.z, THREE.Path));
  mesh(slab(top, .026, .007, 4, 16), alu, deck, 0, .044);
  mesh(slab(rr(1.17, .73, .036, -.1, .74), .012, .004), new THREE.MeshPhysicalMaterial({ color: 0x2c3240, metalness: .8, roughness: .46, clearcoat: .35, clearcoatRoughness: .4 }), deck, 0, .052);
  const grill = canvas(128, 768, g => { g.fillStyle = '#000'; for (let y = 0; y < 48; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc(8 + x * 16, 8 + y * 16, 4.2, 0, 7); g.fill(); } });
  const gr = mesh(new THREE.PlaneGeometry(.15, .9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: grill, transparent: true }), deck, KEY.x, .0706, -.1); gr.castShadow = false;
  const port = (x, z, w, h) => { mesh(new THREE.BoxGeometry(.012, h + .012, w + .012), chrome, deck, x, 0, z); mesh(new THREE.BoxGeometry(.014, h, w), black, deck, x, 0, z); };
  port(1.797, -.7, .2, .055); port(1.797, -.35, .13, .034); port(1.797, -.1, .13, .034); port(-1.797, -.7, .2, .06); port(-1.797, -.35, .2, .055); port(-1.797, .0, .05, .05);
  const vent = new THREE.InstancedMesh(new THREE.BoxGeometry(.016, .056, .02), black, 90); for (let i = 0; i < 90; i++) vent.setMatrixAt(i, M.makeTranslation((i < 45 ? -1.55 : .76) + (i % 45) * .0178, 0, -1.224)); deck.add(vent);
  // Polished collar around the OneKey
  const col = rr(.284, .248, .046); col.holes.push(rr(.242, .206, .032, 0, 0, THREE.Path)); mesh(slab(col, .024, .005, 5, 14), new THREE.MeshPhysicalMaterial({ color: 0x8f9ab0, metalness: 1, roughness: .26 }), deck, KEY.x, .052, KEY.z);

  /* keyboard */
  mesh(slab(rr(2.86, 1.26, .03, -.16, -.36), .008, .001), black, board, 0, .024);
  const rows = ['Esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 Del'.split(' ').map(l => [l, 1]), [...'1234567890-^'].map(l => [l, 1]).concat([['BS', 2]]),
    [['Tab', 1.4], ...[...'QWERTYUIOP@['].map(l => [l, 1]), [']', .6]], [['Caps', 1.7], ...[...'ASDFGHJKL;:'].map(l => [l, 1]), ['Enter', 1.3]],
    [['Shift', 2.2], ...[...'ZXCVBNM,./'].map(l => [l, 1]), ['Shift', 1.8]], [['Ctrl', 1.4], ['Fn', 1], ['Win', 1], ['Alt', 1.2], ['', 4.6], ['Alt', 1.2], ['Ctrl', 1.2], ['←', .8], ['↓', .8], ['→', .8]]];
  const U = .2, keys = []; rows.forEach((r, j) => { let x = 0; r.forEach(([l, w]) => { keys.push({ l, w: w * U - .02, x: -1.56 + (x + w / 2) * U, z: -.86 + j * .2 }); x += w; }); });
  const capM = new THREE.MeshStandardMaterial({ color: 0x10131a, roughness: .5, roughnessMap: grain });
  const byW = new Map(); keys.forEach(k => { const w = +k.w.toFixed(3); byW.set(w, [...(byW.get(w) || []), k]); });
  byW.forEach((ks, w) => { const im = new THREE.InstancedMesh(slab(rr(w, .18, .024), .046, .014, 5, 6), capM, ks.length); ks.forEach((k, i) => im.setMatrixAt(i, M.makeTranslation(k.x, .036, k.z))); im.castShadow = im.receiveShadow = true; board.add(im); });
  const glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, .2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial(), keys.length);
  keys.forEach((k, i) => { glow.setMatrixAt(i, M.makeScale(k.w + .02, 1, 1).setPosition(k.x, .033, k.z)); glow.setColorAt(i, new THREE.Color(0)); }); board.add(glow);
  const LW = 3.2, LH = 1.25, lt = canvas(2560, 1000, g => { g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; keys.forEach(k => { g.font = `600 ${k.l.length > 1 ? 32 : 50}px "Segoe UI",sans-serif`; g.fillText(k.l, (k.x + LW / 2) / LW * 2560, (k.z + .985) / LH * 1000); }); });
  const legendM = new THREE.MeshBasicMaterial({ map: lt, transparent: true, depthWrite: false, color: 0xc4d2f0 }); const lg = mesh(new THREE.PlaneGeometry(LW, LH).rotateX(-Math.PI / 2), legendM, board, 0, .0826, -.985 + LH / 2); lg.castShadow = false;

  /* the OneKey */
  const oneCap = new THREE.Group(); oneCap.position.set(KEY.x, .03, KEY.z); one.add(oneCap);
  const oneM = new THREE.MeshPhysicalMaterial({ color: 0x0c46dc, metalness: .35, roughness: .3, roughnessMap: grain, clearcoat: 1, clearcoatRoughness: .12, emissive: 0x1f5fff, emissiveIntensity: .05 });
  mesh(slab(rr(.226, .19, .026), .062, .013, 7, 14), oneM, oneCap);
  const inkM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: .05, roughness: .35, clearcoat: 1 });
  // The OneKey symbol, raised from the cap like a metal badge
  const badge = MARK.map(p => { const s = new THREE.Shape(), k = .158 / 127.7; p.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo']((x - 66.6) * k, (55 - y) * k)); s.closePath(); return mesh(slab(s, .0026, .0007, 2, 4), inkM, oneCap, 0, .0612); });
  const under = mesh(slab(rr(.236, .2, .028), .006, .001), new THREE.MeshBasicMaterial({ color: 0xbcd3ff }), one, KEY.x, .034, KEY.z); under.castShadow = false;

  /* lid */
  const lid = new THREE.Group(); lid.position.set(0, .12, -1.17); lidMount.add(lid);
  const stand = (s, h, b) => slab(s, h, b, 4, 16).rotateX(Math.PI / 2);
  mesh(stand(rr(3.6, 2.36, .15, 0, -1.2), .055, .012), alu, lid, 0, 0, -.028);
  mesh(stand(rr(3.52, 2.28, .12, 0, -1.2), .004, .001), glass, lid, 0, 0, .026);
  const word = canvas(1024, 256, g => { g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 190px Bahnschrift,"Segoe UI",sans-serif'; g.textAlign = 'left'; g.font = '700 178px Bahnschrift,"Segoe UI",sans-serif'; const tw = g.measureText('OneKey').width, k = 1.32, mw = 127.7 * k, x0 = 512 - (tw + mw + 44) / 2; g.fillText('OneKey', x0 + mw + 44, 136); for (const p of MARK) { g.beginPath(); p.forEach(([x, y]) => g.lineTo(x0 + (x - 2.8) * k, 128 + (y - 55) * k)); g.fill(); } }, false);
  const scrU = { t: { value: 0 }, on: { value: 0 }, lit: { value: 1 }, w: { value: word } };
  const scrM = new THREE.ShaderMaterial({ uniforms: scrU, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float t,on,lit;uniform sampler2D w;varying vec2 v;
float arc(vec2 p,float R,float th,float a,float len){float d=abs(length(p)-R),e=fwidth(length(p));float g=mod(atan(p.y,p.x)-a,6.28318);return smoothstep(th+e,th,d)*smoothstep(len+.02,len,g)*smoothstep(0.,.02,g);}
void main(){vec2 p=(v-vec2(.5,.55))*vec2(1.64,1.);float k=1.-on;vec2 c=p-vec2(sin(t*.4)*.22,.03);float r=length(c);
vec3 deep=vec3(0.,.0052,.042),mid=vec3(.002,.024,.22),hi=vec3(.007,.085,.58);vec3 q=mix(mix(hi,mid,smoothstep(0.,.5,r)),deep,smoothstep(.4,1.05,r));q=mix(q,deep,on);
for(int i=0;i<7;i++){float f=float(i);float y=-.2-f*.023+sin(p.x*4.+t*.7+f*.5)*(.05+f*.009);float e=fwidth(p.y)*1.1;q+=vec3(.3,.5,1.)*.1*k*smoothstep(e,0.,abs(p.y-y));}
float G=1.+on*2.;q=mix(q,vec3(.72,.84,1.),arc(p,.3*G,.0052,t*.45,1.5)*k);for(int i=1;i<4;i++){float f=float(i);q+=vec3(.3,.48,.9)*(.55-f*.12)*arc(p,(.3+f*.032)*G,.0016,t*(.4+f*.13)*(mod(f,2.)<.5?1.:-1.),1.6+f*.7)*k;}
vec2 u=p/vec2(.62,.155)+.5;if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.)q=mix(q,vec3(1.),texture2D(w,u).a*k);
gl_FragColor=vec4(q*lit,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }), screen = mesh(new THREE.PlaneGeometry(3.4, 2.074), scrM, lid, 0, 1.22, .0308); screen.castShadow = false;
  const sheen = mesh(new THREE.PlaneGeometry(3.4, 2.074), new THREE.MeshPhysicalMaterial({ color: 0, roughness: .2, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), lid, 0, 1.22, .0315); sheen.castShadow = false;
  mesh(new THREE.SphereGeometry(.012, 16, 12), chrome, lid, 0, 2.3, .024);
  for (const x of [-1.15, 1.15]) mesh(new THREE.CylinderGeometry(.05, .05, .6, 40).rotateZ(Math.PI / 2), alu, lid, x, -.006, -.004);
  new THREE.TextureLoader().load(logoSrc, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = mesh(new THREE.PlaneGeometry(1.5, .309), new THREE.MeshPhysicalMaterial({ map: t, transparent: true, metalness: 1, roughness: .16, color: 0xe8eefc }), lid, 0, 1.2, -.0292); m.rotation.y = Math.PI; m.castShadow = false; });

  return { rig, layers: { bottom, inner, deck, board, one, lidMount }, lid, screen, scrU, sheen, keys, glow, legendM, oneCap, oneM, inkM, under, fans, copper, cpuM, gpuM, cpu, gpu,
    explode(e) { bottom.position.y = -.5 * e; inner.position.y = 0; deck.position.y = .72 * e; board.position.y = 1.12 * e; one.position.y = 1.62 * e; lidMount.position.y = .72 * e; },
    /** Lift the upper layers away one after the other (0 = in place, 1 = gone) to look straight at the inside. */
    lift(k) { [lidMount, one, board, deck].forEach((g, i) => { const f = Math.min(1, Math.max(0, k * 1.36 - i * .12)), e = f * f; g.position.y += e * 6.5; g.position.z = -e * 5.5; g.rotation.x = -e * .5; g.visible = f < .995; }); const f = Math.min(1, k * 1.2); bottom.position.y -= f * f * 4; bottom.visible = f < .995; } };
}
