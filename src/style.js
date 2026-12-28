// What makes one person sound like themselves: habits in their writing, the pitch and pace of their voice, and face movements. Pure functions, tested by twin.test.mjs.
const isJa = s => (s.match(/[ぁ-んァ-ヶ一-龯]/g) || []).length > s.length * .15;
const top = a => { const n = new Map(); a.filter(Boolean).forEach(x => n.set(x, (n.get(x) || 0) + 1)); return [...n].sort((x, y) => y[1] - x[1])[0]?.[0] || ''; };
const HELLO = /^(hi|hello|hey|dear|good (morning|afternoon|evening)|おはよう|こんにちは|こんばんは|お疲れ|お世話|いつも)/i, BYE = /^(best|regards|kind regards|best regards|thanks|thank you|many thanks|cheers|sincerely|see you|talk soon|よろしく|宜しく|以上|ありがとう|お願い|引き続き)/i;
/** Habits in one language of the samples: sentence length, politeness, greeting, closing, signs. null when there is nothing to read. */
export function habits(samples, ja) {
  const all = samples.filter(s => isJa(s) === ja); if (!all.length) return null; const text = all.join('\n'), lines = all.map(s => s.split('\n').map(x => x.trim()).filter(Boolean)), sent = text.split(/[。.!！?？\n]+/).map(s => s.trim()).filter(s => s.length > 1);
  const len = sent.reduce((a, s) => a + (ja ? s.length : s.split(/\s+/).length), 0) / Math.max(1, sent.length), first = (l, r) => { const x = l.find(v => r.test(v)); return x && x.length < 40 ? x.replace(/^((?:hi|hello|hey|dear)) .*/i, '$1').replace(/[,、。.!！]+$/, '') : ''; };
  const polite = ja ? sent.filter(s => /(です|ます|ました|ません|でした|ください|ございます|しょう|ますか|ですか|ですね|ますね)$/.test(s)).length / sent.length : 1 - Math.min(1, (text.match(/\b(\w+'(?:m|s|re|ll|ve|t|d)|gonna|yeah|ok|hey)\b/gi) || []).length / sent.length);
  return { n: all.length, len: Math.round(len), short: ja ? len < 22 : len < 10, long: ja ? len > 40 : len > 20, polite: polite > .5, hello: top(lines.map(l => first(l.slice(0, 2), HELLO))), bye: top(lines.map(l => first(l.slice(-3), BYE))), bang: (text.match(/[!！]/g) || []).length / sent.length > .25, emoji: /\p{Extended_Pictographic}|[(（][^)）]*[\^ω´｀;][^)）]*[)）]/u.test(text) };
}
/** Pitch of a voice in Hz from 16-bit samples, or 0. The middle value of all voiced moments, by autocorrelation. */
export function pitch(x, rate = 16000) {
  const N = Math.round(rate * .04), lo = Math.floor(rate / 400), hi = Math.ceil(rate / 65), out = []; let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v)); if (!peak) return 0;
  for (let i = 0; i + N + hi < x.length; i += N) {
    let e0 = 0; for (let j = 0; j < N; j++) e0 += x[i + j] ** 2; if (Math.sqrt(e0 / N) < peak * .08) continue; const c = []; let best = 0;
    for (let k = lo; k <= hi; k++) { let s = 0, e = 0; for (let j = 0; j < N; j++) { s += x[i + j] * x[i + j + k]; e += x[i + j + k] ** 2; } c[k] = s / Math.sqrt(e0 * e || 1); best = Math.max(best, c[k]); }
    if (best < .6) continue; for (let k = lo + 1; k < hi; k++) if (c[k] > best * .9 && c[k] >= c[k - 1] && c[k] >= c[k + 1]) { out.push(rate / k); break; } // the first strong peak, so a voice is not heard an octave too low
  }
  return out.length < 5 ? 0 : Math.round(out.sort((a, b) => a - b)[out.length >> 1]);
}
/** Seconds between the first and the last sound. */
export function spoken(x, rate = 16000) { let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v)); let a = -1, b = 0; for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > peak * .12) { if (a < 0) a = i; b = i; } return a < 0 ? 0 : (b - a) / rate; }
/** The installed voice closest to a pitch, and how far to shift it. Voices do not state their pitch, so known names are used and the rest count as high. */
const LOW = /ichiro|keita|naoki|daichi|david|mark|guy|ryan|george|james|christopher|eric|roger|steffan|brian|andrew/i;
export function closestVoice(voices, lang, f0) { const v = voices.filter(x => x.lang.toLowerCase().startsWith(lang)).map(x => ({ v: x, base: LOW.test(x.name) ? 115 : 205, good: /natural|online/i.test(x.name) })); if (!v.length) return null; v.sort((a, b) => Math.abs(Math.log(f0 / a.base)) - Math.abs(Math.log(f0 / b.base)) || b.good - a.good); return { voice: v[0].v, pitch: Math.max(.6, Math.min(1.5, f0 / v[0].base)) }; }

const cl = (v, a, b) => Math.max(a, Math.min(b, v));
/** One camera moment as movements of the figure, like in a mirror. lm: 478 face points 0..1, bs: name -> 0..1, asp: width / height, rest: nose height when looking straight. */
export function moves(lm, bs, asp, rest = .45) {
  const b = k => bs[k] || 0, L = lm[234], R = lm[454], n = lm[1], e1 = lm[33], e2 = lm[263], chin = lm[152], eye = (e1.y + e2.y) / 2, half = Math.abs(R.x - L.x) / 2 || 1, nose = (n.y - eye) / ((chin.y - eye) || 1);
  return { nose, p: { yaw: cl(((L.x + R.x) / 2 - n.x) / half * 42, -26, 26), pitch: cl((rest - nose) * 90, -16, 16), roll: cl(-Math.atan2(e2.y - e1.y, (e2.x - e1.x) * asp) * 180 / Math.PI, -20, 20),
    blink: cl(((b('eyeBlinkLeft') + b('eyeBlinkRight')) / 2 - .2) / .4, 0, 1), mouthOpen: cl(b('jawOpen') * 1.7, 0, 1), smile: cl((b('mouthSmileLeft') + b('mouthSmileRight')) * .65 - (b('mouthFrownLeft') + b('mouthFrownRight')) * .3, -.3, 1), brow: cl(b('browInnerUp') * 1.2 - (b('browDownLeft') + b('browDownRight')) * .5, -.6, 1),
    lookX: cl((b('eyeLookOutRight') + b('eyeLookInLeft') - b('eyeLookOutLeft') - b('eyeLookInRight')) * .8, -1, 1), lookY: cl((b('eyeLookDownLeft') + b('eyeLookDownRight') - b('eyeLookUpLeft') - b('eyeLookUpRight')) * .7, -1, 1) } };
}
