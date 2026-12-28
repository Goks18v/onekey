// Words of a conversation: sentences to speak, and what is only an echo, a nod, a stop or a goodbye. Tested by voice.test.mjs.
import { norm } from './intents.js';
/** Text -> sentences, for speaking. "3.5" and "Dr." inside a line stay whole. */
export const sentences = t => { const out = []; for (const x of String(t).match(/[^。！？!?\n.]+(?:[.](?!\s|$)[^。！？!?\n.]*)*[。！？!?.\n]*\s*/g) || [String(t)]) { if (out.length && (out.at(-1).trim().length < 5 || x.trim().length < 2)) out[out.length - 1] += x; else out.push(x); } return out; };
const pairs = s => { const n = String(s).toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''); return Array.from({ length: Math.max(0, n.length - 1) }, (_, i) => n.slice(i, i + 2)); };
/** True when the microphone heard OneKey's own words. */
export const echoed = (heard, said) => { const h = pairs(heard), s = new Set(pairs(said)); return h.length > 3 && h.filter(x => s.has(x)).length / h.length > .82; };
const plain = s => norm(s).replace(/[',、-]/g, '').trim();
export const nod = s => NOD.test(plain(s).replace(/\s/g, '')), halt = s => HALT.test(plain(s)), bye1 = s => BYE.test(plain(s));
const NOD = /^(うん|はい|ええ|へえ+|ほう|なるほど|そう(なんだ|ですか|か)?|ふむ|ok|okay|yeah|yes|yep|right|sure|uhhuh|mm?h+m+|hm+|isee|great|nice|cool|wow|oh)+$/, HALT = /^(stop( it| talking)?|wait( a (second|minute|moment))?|hold on|be quiet|shut up|enough|ok stop|(ちょっと)?(待って|まって)(ください|ね)?|ストップ|止めて|とめて|静かに(して)?|黙って|もういい)$/, BYE = /^(bye( bye)?|goodbye|good bye|see you( later)?|thats all( thanks?| thank you)?|that is all|were done|im done|stop listening|end( the)? conversation|バイバイ|またね|さようなら|以上(です)?|もういい(です|よ)?|(会話|話)を?(終わ|終了|やめ).*|終わり(です)?|ありがとう(もう)?(大丈夫|いい)(です)?)$/;
