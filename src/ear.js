// Microphone side: cuts the stream into spoken phrases and hands each on as a clean 16 kHz WAV.
const TAP = "registerProcessor('tap',class extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(2048);this.n=0}process(i){const c=i[0][0];if(c)for(const v of c){this.b[this.n++]=v;if(this.n===2048){this.port.postMessage(this.b.slice());this.n=0}}return true}})";
const rms = f => { let s = 0; for (const v of f) s += v * v; return Math.sqrt(s / f.length); };
/** Finds where a phrase starts and ends. Learns the room's noise level; a cough is too short and a long talk is not a command. */
export class Segmenter {
  constructor({ rate, silenceMs = 700, minMs = 220, maxMs = 6000, split = false }) { Object.assign(this, { rate, silenceMs, minMs, maxMs, split, floor: .004, pre: [], cur: [], on: false, long: false, voiced: 0, seen: 0 }); }
  push(f) {
    const ms = f.length / this.rate * 1000, r = rms(f), v = ++this.seen > 4 && r > Math.min(.06, Math.max(.008, this.floor * 3));
    if (!this.on) { if (!v) { this.floor = Math.max(.002, this.floor * .94 + r * .06); this.pre.push(f); if (this.pre.length > 8) this.pre.shift(); return null; } Object.assign(this, { on: true, long: false, cur: [...this.pre], pre: [], voiced: 0, still: 0, len: 0 }); }
    this.len += ms; if (v) { this.voiced += ms; this.still = 0; } else this.still += ms;
    if (this.long) this.floor = this.floor * .97 + r * .04; else { this.cur.push(f); if (this.len > this.maxMs && this.split) { const out = this.cur; Object.assign(this, { cur: [], len: 0, voiced: this.minMs }); return out; } if (this.len > this.maxMs) { this.long = true; this.cur = []; } }
    if (this.still <= this.silenceMs) return null;
    const out = !this.long && this.voiced >= this.minMs ? this.cur : null; this.on = false; this.cur = []; return out;
  }
}
/** While OneKey talks: tells a person who starts to speak from the echo of OneKey's own voice. Learns how loud the echo is first. */
export class CutIn {
  constructor() { Object.assign(this, { ms: 0, echo: 0, hot: 0 }); }
  push(r, ms) {
    this.ms += ms; if (this.ms < 450) { this.echo = Math.max(this.echo, r); return false; }
    if (r > Math.max(.014, this.echo * 1.6)) this.hot += ms; else { this.hot = Math.max(0, this.hot - ms * .4); this.echo = Math.max(this.echo * .998, Math.min(r, this.echo * 1.05)); } // slow to call it a louder echo: a voice also rises gradually
    return this.hot >= 170;
  }
}
/** 16-bit mono WAV at 16 kHz, turned up so a quiet laptop microphone is still heard. */
export function toWav(blocks, rate) {
  const x = new Float32Array(blocks.reduce((n, b) => n + b.length, 0)); let at = 0; for (const b of blocks) { x.set(b, at); at += b.length; }
  const k = rate / 16000, n = Math.floor(x.length / k), y = new Float32Array(n); let peak = 0;
  for (let i = 0; i < n; i++) { const a = Math.floor(i * k), b = Math.max(a + 1, Math.floor((i + 1) * k)); let s = 0; for (let j = a; j < b; j++) s += x[j]; y[i] = s / (b - a); peak = Math.max(peak, Math.abs(y[i])); }
  const gain = peak < .003 ? 1 : Math.min(20, .7 / peak), d = new DataView(new ArrayBuffer(44 + n * 2)), t = (o, s) => [...s].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
  t(0, 'RIFF'); d.setUint32(4, 36 + n * 2, true); t(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 16000, true); d.setUint32(28, 32000, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); t(36, 'data'); d.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) d.setInt16(44 + i * 2, Math.max(-1, Math.min(1, y[i] * gain)) * 32767, true); return new Blob([d.buffer], { type: 'audio/wav' });
}
export async function openEar({ onPhrase, onLevel, maxMs, split, onCutIn }) {
  const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }), ctx = new AudioContext(); await ctx.resume();
  const u = URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' })); await ctx.audioWorklet.addModule(u); URL.revokeObjectURL(u);
  const seg = new Segmenter({ rate: ctx.sampleRate, maxMs, split, ...(split ? { silenceMs: 900 } : {}) }), tap = new AudioWorkletNode(ctx, 'tap'), mute = ctx.createGain(); mute.gain.value = 0; ctx.createMediaStreamSource(st).connect(tap); tap.connect(mute).connect(ctx.destination);
  let deaf = false, until = 0, cut = null; // deaf while OneKey itself is talking, plus a moment for the echo to fade
  tap.port.onmessage = e => {
    if (cut) { const r = rms(e.data); seg.pre.push(e.data); if (seg.pre.length > 9) seg.pre.shift(); onLevel(0); if (!cut.push(r, e.data.length / ctx.sampleRate * 1000)) return; const pre = seg.pre; cut = null; deaf = false; until = 0; Object.assign(seg, { on: true, long: false, cur: [...pre], pre: [], voiced: seg.minMs, still: 0, len: pre.length * 43, floor: Math.min(seg.floor, .006) }); onCutIn(); return; }
    if (deaf || performance.now() < until) { onLevel(0); seg.on = false; seg.cur = []; seg.pre = []; return; } onLevel(Math.min(1, rms(e.data) * 10)); const p = seg.push(e.data); if (p) onPhrase(toWav(p, ctx.sampleRate)); };
  return { talking: () => seg.on,
    /** Listens only for someone who starts to talk over OneKey. */
    guard(v) { if (!v) { if (cut) until = performance.now() + 350; cut = null; } else if (!cut) { cut = new CutIn(); seg.on = false; seg.cur = []; seg.pre = []; } }, deaf(v) { if (deaf && !v) until = performance.now() + 350; deaf = v; }, stop() { tap.port.onmessage = null; st.getTracks().forEach(t => t.stop()); ctx.close(); } };
}
