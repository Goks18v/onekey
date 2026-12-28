// Product film: studio light, floor reflection, depth of field, bloom, and a camera path driven by scroll.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { buildLaptop, KEY } from './laptop.js';
import logo from './velqora-w.png';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, soft = t => t * t * t * (t * (t * 6 - 15) + 10);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// One entry per chapter. lid 0 closed, 1 open. ex = exploded. sx = shift the picture right for text. ap = lens blur.
const SHOTS = [
  { pos: V(3.6, 1.25, 7.6), look: V(0, .06, 0), lid: 0, ex: 0, sx: .21, sy: -.04, ap: .0, env: 0, lit: 0 },
  { pos: V(-3.5, 1.9, 6.6), look: V(0, .78, -.3), lid: 1, ex: 0, sx: .2, sy: 0, ap: .0, env: 1.5, lit: 1 },
  { pos: V(1.66, .98, -.1), look: V(1.42, .06, -.84), lid: 1, ex: 0, sx: .16, sy: 0, ap: 1, env: 2.7, lit: 1 },
  { pos: V(5.2, 3.2, 8.6), look: V(0, 1.42, -.1), lid: 1, ex: 1, sx: .16, sy: 0, ap: .0, env: 3.9, lit: 1 },
  { pos: V(-2.75, 1.42, 1.15), look: V(-.75, .5, -.62), lid: 1, ex: 1, sx: .25, sy: 0, ap: .55, env: 5.1, lit: 1 },
  { pos: V(2.9, 2.5, 6.6), look: V(0, .74, -.35), lid: 1, ex: 0, sx: .19, sy: 0, ap: .0, env: 6.5, lit: 1 },
];
export const CHAPTERS = SHOTS.length;

export function createScene(canvas, host, onKeyClick) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .05, 60);

  /* photo studio: softboxes on black, turned into reflections */
  const studio = new THREE.Scene(), boxLight = (w, h, x, y, z, k, c = 0xffffff) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m); };
  studio.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color: 0x05070d, side: THREE.BackSide })));
  boxLight(7, 2.2, 0, 7, 1, 5); boxLight(.7, 8, -7, 2.5, 2, 16, 0xdce8ff); boxLight(.5, 7, 6.5, 2, -4, 18, 0xbcd2ff); boxLight(9, .5, 0, 2.2, -8, 14); boxLight(1.4, 3, 5, 3, 6, 4, 0xfff1dd); boxLight(5, .25, -3, 4.5, 6, 9);
  scene.environment = new THREE.PMREMGenerator(R).fromScene(studio, .015).texture; scene.environmentIntensity = .9;

  const keyL = new THREE.SpotLight(0xf2f6ff, 90, 20, .5, .8); keyL.position.set(-2.5, 6.5, 3); keyL.castShadow = true; keyL.shadow.mapSize.set(1536, 1536); keyL.shadow.camera.near = 3; keyL.shadow.camera.far = 11; keyL.shadow.bias = -.0004; keyL.shadow.normalBias = .008; keyL.shadow.radius = 5; scene.add(keyL, keyL.target);
  const rim = new THREE.DirectionalLight(0x8fb2ff, 1.4); rim.position.set(3, 2.4, -5); scene.add(rim);

  const L = buildLaptop(logo), { rig, lid } = L; scene.add(rig);
  const oneLight = new THREE.PointLight(0x8fb4ff, .2, 1.6, 2); oneLight.position.set(KEY.x, .24, KEY.z + .06); rig.add(oneLight); // stays outside the hidden layers: a change in the number of lights would rebuild every material

  const radial = (stops, size, add) => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 0, 128, 128, 128); stops.forEach(([o, s]) => r.addColorStop(o, s)); g.fillStyle = r; g.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); };
  const halo = radial([[0, 'rgba(120,165,255,.42)'], [.4, 'rgba(120,165,255,.1)'], [1, 'rgba(0,0,0,0)']], .8, true); halo.rotation.x = -Math.PI / 2; halo.position.set(KEY.x, .0715, KEY.z); L.layers.one.add(halo);
  const backdrop = radial([[0, '#1a2c58'], [.35, '#0c1630'], [1, 'rgba(3,5,11,0)']], 26); backdrop.position.set(0, 2.5, -11); scene.add(backdrop);

  /* polished floor */
  const floor = new Reflector(new THREE.CircleGeometry(9, 64), { textureWidth: 640, textureHeight: 360, multisample: 0, clipBias: .001, shader: { name: 'Floor', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, k: { value: 1 } },
    vertexShader: 'uniform mat4 textureMatrix;varying vec4 u;varying vec2 q;void main(){q=position.xy;u=textureMatrix*vec4(position,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform sampler2D tDiffuse;uniform float k;varying vec4 u;varying vec2 q;void main(){vec2 p=u.xy/u.w;float d=length(q);vec3 c=vec3(0.);float W=0.;for(int i=0;i<10;i++){float f=float(i);float a=f*2.39996;vec2 o=vec2(cos(a),sin(a)*1.7)*sqrt(f/10.)*.011;float w=1.-f/13.;c+=min(texture2D(tDiffuse,p+o).rgb,vec3(4.))*w;W+=w;}c/=W;float v=smoothstep(6.5,.8,d);vec3 base=vec3(.010,.017,.036)*smoothstep(7.,.0,d);float sh=smoothstep(.2,1.5,length(q/vec2(1.55,1.)));gl_FragColor=vec4((base*mix(.15,1.,sh)+c*.34)*k,v);}' } });
  floor.rotation.x = -Math.PI / 2; floor.position.y = -.12; floor.material.transparent = true; scene.add(floor);

  /* dust in the light, and airflow for the cooling view */
  const pts = (n, size, f) => { const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) f(a, i * 3, i); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), r = x.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 32, 32); const p = new THREE.Points(g, new THREE.PointsMaterial({ size, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0x9db8ee, opacity: .35 })); p.frustumCulled = false; scene.add(p); return p; };
  const rnd = (a, b) => a + Math.random() * (b - a), dust = pts(160, .018, (a, i) => { a[i] = rnd(-4, 4); a[i + 1] = rnd(0, 3.4); a[i + 2] = rnd(-3, 3); });
  const air = pts(220, .035, (a, i) => { a[i] = a[i + 1] = a[i + 2] = 0; }); air.material.opacity = .7; const seed = Array.from({ length: 220 }, () => [Math.random(), rnd(-.32, .32), rnd(-.02, .05), rnd(.6, 1.3)]);

  const rings = [0, 1, 2].map(() => { const r = new THREE.Mesh(new THREE.RingGeometry(.985, 1, 128).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8fb4ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); r.position.set(KEY.x, .092, KEY.z); L.layers.one.add(r); return r; });

  /* lens: depth of field, bloom, vignette and grain */
  const vs = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const rtS = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2, depthTexture: new THREE.DepthTexture(4, 4) }), rtA = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  const dof = new THREE.ShaderMaterial({ uniforms: { t: { value: rtS.texture }, z: { value: rtS.depthTexture }, f: { value: 3 }, ap: { value: 0 }, asp: { value: 1 } }, vertexShader: vs, depthTest: false, depthWrite: false,
    fragmentShader: 'uniform sampler2D t,z;uniform float f,ap,asp;varying vec2 v;float D(vec2 p){float d=texture2D(z,p).x*2.-1.;return 2.*.05*60./(60.05-d*59.95);}float C(float d){return clamp(abs(d-f)/d*ap*.05,0.,.017);}void main(){vec4 c=texture2D(t,v);if(ap>.01){float d=D(v),r=C(d);vec3 s=min(c.rgb,vec3(9.));float W=1.;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832;for(int i=1;i<20;i++){float q=sqrt((float(i)-.5)/20.)*.017,a=float(i)*2.39996+j;vec2 p=v+vec2(cos(a),sin(a)*asp)*q;float e=D(p),w=smoothstep(q-.0015,q+.0015,e<d?C(e):min(C(e),r));s+=min(texture2D(t,p).rgb,vec3(9.))*w;W+=w;}c.rgb=s/W;}gl_FragColor=vec4(c.rgb,1.);}' });
  const fin = new THREE.ShaderMaterial({ uniforms: { t: { value: rtA.texture }, s: { value: 0 }, vg: { value: 1 }, dim: { value: 1 }, tint: { value: new THREE.Vector3() } }, vertexShader: vs, depthTest: false, depthWrite: false,
    fragmentShader: 'uniform sampler2D t;uniform float s,vg,dim;uniform vec3 tint;varying vec2 v;void main(){vec2 q=v-.5;vec2 o=q*dot(q,q)*.006*vg;vec3 c=vec3(texture2D(t,v+o).r,texture2D(t,v).g,texture2D(t,v-o).b);c*=1.-vg*.75*smoothstep(.3,.95,length(q*vec2(1.1,1.)));c+=tint*pow(smoothstep(1.05,.0,length((v-vec2(.44,.62))*vec2(1.,1.15))),1.6);c*=dim;gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\nfloat n=fract(sin(dot(v*vec2(917.,613.)+s,vec2(12.9898,78.233)))*43758.5453)-.5;gl_FragColor.rgb+=n*.022*vg;}' });
  const quad = new FullScreenQuad(), bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .3, .5, 1.25);

  /* state */
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, col = new THREE.Color(0x4f7dff), lime = new THREE.Color(0xa8c6ff), tmp = new THREE.Color(), hot = new THREE.Color();
  const S = { from: null, fk: 1, roll: 0, kick: -1e6, end: 1, rect: null, dim: 1, scan: false, scanK: 0, op: 'balance', mode: 'film', p: 0, tp: 0, press: -1, done: null, tap: -9, mx: 0, my: 0, sx: 0, sy: 0, live: { rpm: 1800, cpu: 50, gpu: 46 } };
  const pos = V(), look = V(), P0 = V(), K0 = V(), st = {}; let w = 0, h = 0, q = Math.min(devicePixelRatio, 1.75, Math.sqrt(1.3e6 / (innerWidth * innerHeight))), last = performance.now(), slow = 0, seen = 0, born = last, onFrame = null, fa = 0, sig = '';

  const ray = new THREE.Raycaster(), pt = V(), keyBox = new THREE.Mesh(new THREE.BoxGeometry(.5, .3, .5)); keyBox.position.set(KEY.x, .1, KEY.z); keyBox.visible = false; L.layers.one.add(keyBox);
  const hit = e => { const b = canvas.getBoundingClientRect(); ray.setFromCamera({ x: (e.clientX - b.left) / b.width * 2 - 1, y: 1 - (e.clientY - b.top) / b.height * 2 }, cam); return ray.intersectObject(keyBox).length > 0; };
  addEventListener('pointermove', e => { S.mx = e.clientX / innerWidth - .5; S.my = e.clientY / innerHeight - .5; if (S.mode === 'film') host.style.cursor = st.lid > .6 && hit(e) ? 'pointer' : ''; });
  host.addEventListener('click', e => { if (S.mode === 'film' && !e.target.closest('button') && st.lid > .6 && hit(e)) onKeyClick(); });

  // Colour of the light in the room for each operating mode
  const GRADE = { perf: V(.058, .017, .020), balance: V(.010, .026, .080), quiet: V(.004, .040, .052) }, NONE = V(), tint = V();
  // Inside the app the room stays dark enough for text; the product is lit in the free area of each page
  const LEVEL = { film: 1, cool: 1, key: 1, fix: .9, amb: .3 };
  const sweep = new THREE.Group(); { const g = new THREE.PlaneGeometry(3.7, 2.7).rotateX(-Math.PI / 2), mk = o => new THREE.MeshBasicMaterial({ color: 0x8fb4ff, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); sweep.add(new THREE.Mesh(g, mk(.1)), new THREE.LineSegments(new THREE.EdgesGeometry(g), mk(.9))); sweep.visible = false; sweep.position.z = -.1; scene.add(sweep); }

  const wave = radial([[0, 'rgba(255,255,255,1)'], [.3, 'rgba(255,255,255,.35)'], [1, 'rgba(0,0,0,0)']], 1, true); wave.rotation.x = -Math.PI / 2; wave.scale.set(1.1, 4.5, 1); wave.position.set(0, .06, -.4); wave.visible = false; scene.add(wave);

  const shot = p => {
    const x = clamp(p, 0, CHAPTERS - 1), i = Math.min(CHAPTERS - 2, Math.floor(x)), k = soft(clamp((x - i - .08) / .84)), a = SHOTS[i], b = SHOTS[i + 1];
    // Swing around the product between shots instead of cutting straight through it
    pos.copy(a.pos).lerp(b.pos, k); const r = THREE.MathUtils.lerp(Math.hypot(a.pos.x, a.pos.z), Math.hypot(b.pos.x, b.pos.z), k), c = Math.hypot(pos.x, pos.z) || 1; pos.x *= r / c; pos.z *= r / c;
    look.copy(a.look).lerp(b.look, k); for (const n of ['lid', 'ex', 'sx', 'sy', 'ap', 'env', 'lit']) st[n] = a[n] + (b[n] - a[n]) * k;
  };

  function resize() {
    const W = Math.max(2, canvas.clientWidth), H = Math.max(2, canvas.clientHeight); if (W === w && H === h) return; w = W; h = H;
    R.setPixelRatio(q); R.setSize(w, h, false); const pw = Math.round(w * q), ph = Math.round(h * q); rtS.setSize(pw, ph); rtA.setSize(pw, ph); bloom.setSize(pw / 3, ph / 3); cam.aspect = w / h; dof.uniforms.asp.value = w / h;
  }

  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000), raw = now - last; last = now; if (!ready || !canvas.clientWidth || document.body.classList.contains('closet') || document.body.classList.contains('aron')) return;
    S.dim += (LEVEL[S.mode] - S.dim) * (1 - Math.exp(-dt * (still ? 60 : 2.6)));
    // Lower the resolution on slower PCs so motion stays smooth
    if (now - born > 4000 && raw < 250) { slow += (raw - slow) * .05; if (!S.skip && S.fk >= 1 && S.press < 0 && ++seen > 24 && slow > 23 && q > .62) { q = Math.max(.62, q * .84); w = 0; seen = 0; } }
    resize(); const t = now / 1000, film = S.mode === 'film', cool = S.mode === 'cool', live = S.live;
    S.p += (S.tp - S.p) * (1 - Math.exp(-dt * (still ? 60 : 5))); S.sx += (S.mx - S.sx) * dt * 2.5; S.sy += (S.my - S.sy) * dt * 2.5;
    shot(film ? S.p : 5); if (!film) { st.ex = +(S.mode === 'fix'); st.ap = { cool: .22, key: .8, fix: 0, amb: 1 }[S.mode]; } st.lift = +cool;
    // One continuous shot between pages: blend from where the camera was to where this page wants it
    const F = S.from, fk = F ? clamp((now - F.t) / (still ? 1 : F.ms)) : 1, fm = ease(fk); if (F) for (const n of ['ex', 'lid', 'lit', 'ap', 'lift']) st[n] = F.st[n] + (st[n] - F.st[n]) * fm; S.fk = fk;
    const pr = S.press < 0 ? -1 : (now - S.press) / 1000, hitT = pr >= 0 ? pr - 1.05 : (now - S.tap) / 1000 - .05;
    const narrow = w / h < 1.15, intro = still ? 1 : ease(clamp((now - born) / 2600)); let ap = st.ap, focus, box;

    if (film) {
      cam.fov = 30; cam.aspect = w / h;
      const sw = still ? 0 : 1, a = Math.sin(t * .23) * .05 * sw + S.sx * .16 + (1 - intro) * .7, ca = Math.cos(a), sa = Math.sin(a), dx = pos.x - look.x, dz = pos.z - look.z;
      pos.set(look.x + dx * ca - dz * sa, pos.y + Math.sin(t * .31) * .03 * sw - S.sy * .3 + (1 - intro) * .5, look.z + dx * sa + dz * ca);
      if (narrow && !ap) pos.sub(look).multiplyScalar(1.75).add(look);
      if (pr >= 0) {
        const back = ease(clamp(pr / 1.05)); st.ex *= 1 - back; st.lid += (1 - st.lid) * back; st.lit += (1 - st.lit) * back; st.sx *= 1 - back; st.sy *= 1 - back;
        L.explode(st.ex); rig.position.y = .52 * st.ex; lid.rotation.x = THREE.MathUtils.lerp(Math.PI / 2, -.3, st.lid); rig.updateMatrixWorld(true);
        const c = L.screen.getWorldPosition(V()), n = V(0, 0, 1).transformDirection(L.screen.matrixWorld), tan = Math.tan(cam.fov * Math.PI / 360), d = Math.min(2.074 / 2 / tan, 1.7 / (tan * cam.aspect)) * .9, B = c.clone().addScaledVector(n, d);
        const k1 = ease(clamp(pr / 1.1)), k2 = ease(clamp((pr - 1.75) / 1.45)); P0.set(1.64, .98, -.06); K0.set(1.42, .06, -.84);
        pos.lerp(P0, k1).lerp(B, k2); look.lerp(K0, k1).lerp(c, k2); ap = THREE.MathUtils.lerp(ap, .85, k1) * (1 - k2);
        if (pr > 3.2 && S.done) { const f = S.done; S.done = null; f(); }
      }
      const v = clamp((S.tp - S.p) * 1.4, -1, 1) * (still ? 0 : 1); cam.fov = 30 + Math.abs(v) * 3.5; S.roll = v * .035; box = { x: narrow ? 0 : w * st.sx, y: narrow ? h * .14 : h * st.sy, width: w, height: h };
    } else {
      // The page leaves a free area for the product: frame it there and let the picture run on under the panels
      const b = S.rect || { x: 0, y: 0, width: w, height: h }, asp = b.width / b.height, kick = Math.exp(-(now - S.kick) / 520) * !still, T = Math.tan(14 * Math.PI / 180); cam.fov = 28; S.roll = 0; box = b;
      if (cool) { const d = Math.max(1.02 / T * .6, 1.98 / (T * asp)) * (1 - kick * .07), a = Math.sin(t * .22) * .1 * !still + S.sx * .22; pos.set(Math.sin(a) * d, d * .8, -.62 + Math.cos(a) * d * .52); look.set(0, 0, -.55); }
      else if (S.mode === 'key') { const a = .2 + Math.sin(t * .3) * .2 * !still + S.sx * .4, d = Math.max(1.2, 1.3 / asp); pos.set(KEY.x + Math.sin(a) * d * .74, .06 + d * .8 + Math.sin(t * .27) * .06, KEY.z + Math.cos(a) * d * .74); look.set(KEY.x - .02, .06, KEY.z); }
      else if (S.mode === 'fix') { const a = .55 + Math.sin(t * .2) * .22 * !still + S.sx * .3, d = Math.max(2.05 / T, 2.15 / (T * asp)); pos.set(Math.sin(a) * d * .95, 1.35 + d * .3, Math.cos(a) * d * .95); look.set(0, 1.36, -.1); }
      else { const a = -.5 + t * .02 * !still + S.sx * .2; pos.set(Math.sin(a) * 6, 1.9, Math.cos(a) * 6); look.set(0, .8, -.2); }
    }
    if (F && fk < 1) { // swing around the product instead of cutting through it
      const r0 = Math.hypot(F.pos.x - F.look.x, F.pos.z - F.look.z), r1 = Math.hypot(pos.x - look.x, pos.z - look.z); P0.copy(F.pos).lerp(pos, fm); K0.copy(F.look).lerp(look, fm); const dx = P0.x - K0.x, dz = P0.z - K0.z, c = Math.hypot(dx, dz) || 1, r = Math.max(c, (r0 + (r1 - r0) * fm) * .92);
      pos.set(K0.x + dx / c * r, P0.y + Math.sin(fm * Math.PI) * F.arc, K0.z + dz / c * r); look.copy(K0); cam.fov = F.fov + (cam.fov - F.fov) * fm; S.roll += Math.sin(fm * Math.PI) * F.roll; const m = (a, b) => a + (b - a) * fm; box = { x: m(F.box.x, box.x), y: m(F.box.y, box.y), width: m(F.box.width, box.width), height: m(F.box.height, box.height) };
    }
    cam.aspect = box.width / box.height; cam.setViewOffset(box.width, box.height, -box.x, -box.y, w, h); S.pose = { pos: pos.clone(), look: look.clone(), fov: cam.fov, box };
    cam.position.copy(pos); cam.lookAt(look); cam.rotateZ(S.roll);

    floor.visible = ap < .5; floor.material.uniforms.k.value = 1 - clamp(ap * 2); backdrop.visible = dust.visible = st.lift < .9; L.layers.inner.visible = true; air.visible = cool || st.ex > .5;
    L.explode(st.ex); L.lift(st.lift); S.st = { ...st, ap }; rig.position.y = .52 * st.ex; lid.rotation.x = THREE.MathUtils.lerp(Math.PI / 2, -.3, st.lid);
    keyL.intensity = film ? 16 + 80 * Math.max(st.lit, .1) * intro : 95; scene.environmentIntensity = (film ? .42 + .5 * st.lit : 1) * (film ? intro : 1);
    scene.environmentRotation.y = film ? st.env + t * .06 * !still + (1 - intro) * 2.4 : t * .12; dust.rotation.y = t * .015; dust.position.y = Math.sin(t * .1) * .1;

    const now3 = [st.ex.toFixed(3), st.lift.toFixed(3), st.lid.toFixed(3), S.mode, w, hitT > 0 && hitT < .5 ? hitT : 0].join(); if (now3 !== sig) { sig = now3; R.shadowMap.needsUpdate = true; }
    const sk = S.skip || {}; if (sk.f) floor.visible = false; if (sk.r) rig.visible = false; else rig.visible = true;

    /* the key */
    const dn = hitT > 0 ? Math.exp(-(((hitT - .12) / .09) ** 2)) : 0, burst = hitT > .1 && hitT < 6 ? Math.exp(-(hitT - .1) * 1.7) : 0, pulse = .5 + .5 * Math.sin(t * 2), on = st.lid;
    L.oneCap.position.y = .03 - dn * .024; L.oneM.emissiveIntensity = .14 + pulse * .07 * on + burst * .9; L.under.material.color.copy(lime).multiplyScalar((1.2 + pulse * .8 + burst * 5) * on + .02);
    halo.material.opacity = (.14 + pulse * .2) * on + burst; halo.scale.setScalar(1 + burst * 1.3); oneLight.position.y = .24 + 1.62 * st.ex; oneLight.intensity = st.lift > .3 ? 0 : (.015 + pulse * .02) * on + burst * 1.3;
    rings.forEach((r, i) => { const k = clamp((hitT - .1 - i * .12) / 1.2); r.scale.setScalar(.12 + k * 3.6); r.material.opacity = k > 0 && k < 1 ? (1 - k) ** 2 * .8 : 0; });
    L.keys.forEach((k, i) => { const d = Math.hypot(k.x - KEY.x, k.z - KEY.z); tmp.copy(col).multiplyScalar((.38 + .16 * Math.sin(t * 1.1 - k.x * 1.6 + k.z)) * clamp(on * 2 - 1)); if (hitT > .1 && hitT < 4) { const f = Math.exp(-(((hitT - .1) * 3.4 - d) ** 2) * 9); tmp.lerp(lime, f).multiplyScalar(1 + f * 2.2); } L.glow.setColorAt(i, tmp); }); L.glow.instanceColor.needsUpdate = true;
    L.legendM.color.set(0xc4d2f0).multiplyScalar(.25 + .6 * clamp(on * 2 - 1)); L.scrU.lit.value = clamp(on * 2.4 - 1.2); L.sheen.material.envMapIntensity = (pr > 1.7 ? clamp(2.4 - pr) : 1) * .22;

    /* fans, heat and air */
    fa += (still ? 0 : cool ? live.rpm / 60 * 3.2 : 9) * dt; L.fans[0].rotation.y = -fa; L.fans[1].rotation.y = -fa;
    const hc = cool ? clamp((live.cpu - 48) / 36) : .1, hg = cool ? clamp((live.gpu - 44) / 36) : .08; L.cpuM.emissiveIntensity = hc * hc * .8; L.gpuM.emissiveIntensity = hg * hg * .8; L.copper.emissiveIntensity = (hc + hg) * .16;
    if (air.visible) { const a = air.geometry.attributes.position, sp = cool ? live.rpm / 4800 : .5; air.position.y = rig.position.y; air.material.color.copy(hot.set(0x8fb4ff)).lerp(tmp.set(0xff7a3c), Math.max(hc, hg)); air.material.opacity = (cool ? .35 + sp * .5 : .5) * (cool ? 1 : st.ex); seed.forEach((s, i) => { const k = (s[0] + t * (.12 + sp * .75) * s[3]) % 1; a.setXYZ(i, (i % 2 ? 1.2 : -1.2) + s[1] * (1 + k * .5), s[2] + k * .06, -1.16 - k * .75); }); a.needsUpdate = true; }
    L.scrU.t.value = t; L.scrU.on.value = pr < 0 ? L.scrU.on.value * Math.exp(-dt * 2) : ease(clamp((pr - 2.05) / 1)); L.inkM.emissive.set(0xffffff); L.inkM.emissiveIntensity = .2 + burst * .8;

    S.scanK += ((S.scan && S.mode === 'fix') - S.scanK) * (1 - Math.exp(-dt * 6)); sweep.visible = S.scanK > .02 && S.mode === 'fix'; if (sweep.visible) { sweep.position.y = 1.35 + Math.sin(t * 1.7) * 1.45; sweep.children[0].material.opacity = .1 * S.scanK; sweep.children[1].material.opacity = .9 * S.scanK; }
    tint.lerp(film ? NONE : GRADE[S.op], 1 - Math.exp(-dt * 2.4)); fin.uniforms.tint.value.copy(tint); fin.uniforms.dim.value = Math.max(0, S.dim);

    focus = film ? pos.distanceTo(pr >= 0 || S.p < 3 ? P0.set(KEY.x, .08 + rig.position.y, KEY.z) : P0.set(-1.2, .5, -.5)) : S.mode === 'amb' ? 2 : pos.distanceTo(look);
    const end = S.end = film && pr >= 0 ? 1 - ease(clamp((pr - 2) / 1)) : S.end + (1 - S.end) * (1 - Math.exp(-dt * 2));
    const wv = (now - S.kick) / 950; wave.visible = cool && wv < 1 && !still; if (wave.visible) { wave.position.x = -2.3 + 4.6 * ease(wv); wave.material.opacity = Math.sin(wv * Math.PI) * .75; wave.material.color.set({ perf: 0xff7a45, balance: 0x6f9dff, quiet: 0x4fe0d0 }[S.op]); } dof.uniforms.f.value = focus; dof.uniforms.ap.value = ap; fin.uniforms.vg.value = end; fin.uniforms.s.value = still ? 0 : t % 10; bloom.strength = .3 * end + (cool && !still ? Math.exp(-(now - S.kick) / 500) * .35 : 0);
    R.setRenderTarget(rtS); R.setClearColor(0x03050b, 1); R.clear(); R.render(scene, cam);
    quad.material = dof; R.setRenderTarget(rtA); quad.render(R); if (!sk.b) bloom.render(R, null, rtA, dt, false); quad.material = fin; R.setRenderTarget(null); quad.render(R);
    onFrame?.(S.p, pr);
  }
  // Compile materials in the background; the film starts when they are ready
  let ready = false; cam.position.set(3, 2, 6); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  R.setRenderTarget(rtS); const film = R.compileAsync(scene, cam); R.setRenderTarget(null);
  film.catch(() => {}).then(() => {
    // Draw everything once, unseen, so nothing has to be loaded in the middle of a shot
    const was = []; scene.traverse(o => { was.push([o, o.visible, o.frustumCulled]); o.visible = o === keyBox ? false : true; o.frustumCulled = false; }); resize(); R.setRenderTarget(rtS); R.render(scene, cam); for (const m of [dof, fin]) { quad.material = m; R.setRenderTarget(rtA); if (m === dof) quad.render(R); } bloom.render(R, null, rtA, .016, false); R.setRenderTarget(null); was.forEach(([o, v, f]) => { o.visible = v; o.frustumCulled = f; });
    ready = true; last = born = performance.now(); host.classList.add('ready'); return R.compileAsync(scene, cam); }).catch(() => {});
  requestAnimationFrame(frame);

  const anchors = { one: [L.layers.one, V(KEY.x, .09, KEY.z)], board: [L.layers.board, V(1.24, .08, -.1)], fan: [L.layers.inner, V(1.5, 0, -.35)], chip: [L.layers.inner, V(-.32, 0, -.52)], gpu: [L.layers.inner, V(.36, 0, -.48)], tc: [L.layers.inner, V(-.36, 0, -.06)], tg: [L.layers.inner, V(.36, 0, -.06)], batt: [L.layers.inner, V(1.5, 0, .7)] }, pv = V();
  return {
    press(cb) { if (S.press >= 0) return; if (!ready) return void setTimeout(() => this.press(cb), 100); if (still) return cb(); S.done = cb; S.press = performance.now(); },
    dbg(k, qq) { S.skip = k; if (qq) { q = qq; w = 0; } return R.info.render.triangles; },
    tap() { S.tap = performance.now(); },
    mode(m, rect) {
      if (rect && rect.width > 40) S.rect = rect; if (m === S.mode) return; const film = m === 'film', press = S.mode === 'film' && S.press >= 0;
      if (S.pose) S.from = { ...S.pose, st: S.st, t: performance.now(), ms: press ? 2300 : m === 'cool' || S.mode === 'cool' ? 1900 : 1500, arc: m === 'cool' || S.mode === 'cool' ? .2 : .5, roll: press || film ? 0 : m === 'key' ? -.05 : .04 };
      S.press = -1; S.done = null; S.mode = m; if (film) S.p = S.tp;
    },
    op(m) { if (m !== S.op) { S.op = m; S.kick = performance.now(); } }, scan(v) { S.scan = v; }, get shown() { return clamp((S.fk - .72) / .28); },
    progress(p) { S.tp = p; }, live(v) { S.live = v; }, setColor(c) { col.set(c); }, frame(f) { onFrame = f; },
    at(n) { const [g, v] = anchors[n]; pv.copy(v); g.localToWorld(pv).project(cam); return [(pv.x + 1) / 2 * w, (1 - pv.y) / 2 * h]; },
  };
}
