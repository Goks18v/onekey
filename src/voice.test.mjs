// The conversation: when someone talks over OneKey, what counts as an echo, a nod, a stop.
import { CutIn } from './ear.js';
globalThis.location ??= { protocol: 'file:' }; const { sentences, echoed, nod, halt, bye1 } = await import('./talk.js');
let n = 0, bad = 0; const same = (k, a, b) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.log('FAIL', k, JSON.stringify(a), 'want', JSON.stringify(b)); } };
const run = f => { const c = new CutIn(); for (let i = 0; i < 100; i++) if (c.push(f(i), 43)) return Math.round(i * 43); return null; };
same('silence', run(() => .002), null); same('steady echo', run(i => .03 + .02 * Math.sin(i)), null); same('a click', run(i => i === 40 ? .4 : .02), null);
const t = run(i => i < 50 ? .02 + .01 * Math.sin(i) : .12); same('a person over the echo, within 0.2 s', t >= 2150 && t <= 2350, true); same('a person, headphones', run(i => i < 30 ? .001 : .05) < 1520, true);
same('sentences', sentences('It is 3.5 degrees. Take a coat! OK?').map(s => s.trim()), ['It is 3.5 degrees.', 'Take a coat!', 'OK?']); same('文', sentences('今日は晴れです。気温は12度。傘は不要です。').length, 3); same('no full stop', sentences('hello there'), ['hello there']); same('nothing lost', sentences('A b. C 1.2 d\ne? 終わり。はい').join(''), 'A b. C 1.2 d\ne? 終わり。はい');
const said = 'The weather in Tokyo is sunny today, with a high of twelve degrees.'; same('echo', echoed('sunny today with a high of', said), true); same('not echo', echoed('What about tomorrow in Osaka?', said), false); same('反響', echoed('気温は12度です', '今日は晴れです。気温は12度です。'), true); same('質問', echoed('大阪はどうですか', '今日は晴れです。気温は12度です。'), false);
for (const s of ['uh-huh', 'Okay.', 'うん', 'なるほど', 'Yeah, right.']) same(s, nod(s), true); for (const s of ['ok stop', 'What?', 'はい、明日は？']) same(s, nod(s), false);
for (const s of ['Stop.', 'Wait a minute', 'ちょっと待って', 'ストップ']) same(s, halt(s), true); same('stop the music', halt('Stop the music'), false);
for (const s of ["That's all, thanks.", 'Bye!', '以上です', '会話を終わって']) same(s, bye1(s), true); for (const s of ['以上のファイルを開いて', 'Show all']) same(s, bye1(s), false);
console.log(`voice: ${n - bad}/${n}`); process.exit(bad ? 1 : 0);
