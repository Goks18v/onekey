// What a spoken or typed sentence means for OneKey. Pure functions, no DOM: tested by intents.test.mjs.
// Wake word, yes and no, and the voice commands.
import { asks } from './todos.js';
import { personal, clean } from './brainwords.js';
import { outfitWords } from './wardrobe.js';
import { live } from './livewords.js';
import { everyday, plain, rest, pieces } from './say.js';
export const norm = s => String(s).normalize('NFKC').toLowerCase().replace(/[’]/g, "'").replace(/[.!?。！？「」"`・]/g, ' ').replace(/\s+/g, ' ').trim();

const WAKE = /^(?:(?:hey|hi|ok|okay|hello|ねえ|ねぇ|ヘイ|はい)[ ,、]*)?(?:one ?key|won ?key|one ?ki|wan ?key|want key|ワン ?キー?|わん ?きー?)(?=$|[^a-z])[ ,、]*/;
/** "OneKey, quiet mode" -> { wake: true, rest: "quiet mode" } */
export function stripWake(text) { const t = norm(text), m = t.match(WAKE); return m ? { wake: true, rest: t.slice(m[0].length).trim() } : { wake: false, rest: t }; }

/** The sentence as it was said, capitals kept, without the wake word. */
export const bare = text => clean(clean(text).replace(new RegExp(WAKE.source, 'i'), ''));

const YES = /\b(yes|yeah|yep|sure|ok|okay|go ahead|do it|please do|apply|confirm|correct)\b|はい|ええ|うん|お願い|おねがい|いいよ|オーケー|変更して|そうして/;
const NO = /\b(no|nope|nah|cancel|don'?t|do not|never ?mind|stop)\b|いいえ|いや|やめ|キャンセル|だめ|ダメ|不要|しないで/;
/** A no always wins ("no, don't do it"). */
export const yesNo = text => { const t = norm(text); return NO.test(t) ? 'no' : YES.test(t) ? 'yes' : null; };

const ON = /\b(on|enable|activate|allow|start)\b|オン|有効|つけ|付け|入れ|使える|使いたい/, OFF = /\b(off|disable|deactivate|block|kill)\b|オフ|無効|消し|切って|切る|止め|使えな|ブロック/;
const NEG = /\b(don'?t|do not|never)\b|ないで|なくていい/;
const DEV = [
  ['win', /\b(win|windows?) ?(key)?( lock)?\b|(win|ウィンドウズ|ウインドウズ|ウィン|ウイン) ?キー/],
  ['fn', /\b(fn|function|f n)( ?key)?( lock)?\b|(fn|エフエヌ|ファンクション)( ?キー)?( ?ロック)?/],
  ['cam', /\b(camera|webcam|cam)\b|カメラ/], ['pad', /\b(touch ?pad|track ?pad|mouse pad)\b|タッチ ?パッド|トラック ?パッド/],
  ['usb', /\busb\b|usb|ユーエスビー/],
];
const COLOR = [['#2f6bff', /\bblue\b|青|ブルー/], ['#dade1a', /\b(yellow|lime|green)\b|黄|ライム|イエロー/], ['#ff3355', /\b(red|pink)\b|赤|レッド|ピンク/], ['#00c2d1', /\b(cyan|turquoise|light blue|aqua)\b|水色|シアン/], ['#ffffff', /\bwhite\b|白|ホワイト/]];
const VIEW = [['plan', /\b(road ?map|plan)\b|開発計画|計画|ロードマップ/], ['key', /\b(key (setup|settings?|assignment|page|screen))\b|キー(の)?(設定|割り当て)/], ['fix', /\b(diagnos\w* (page|screen|tab)|health page)\b|診断(の)?(画面|ページ)/], ['ai', /\b(assistant|chat)\b|アシスタント/], ['home', /\b(home|control|main|dashboard)( (page|screen|panel))?\b|ホーム|コントロール|メイン/]];
const KANJI = { 五十: 50, 六十: 60, 七十: 70, 八十: 80, 九十: 90, 百: 100 }, WORDS = { sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, 'a hundred': 100, full: 100, 満タン: 100, フル: 100 };
const number = t => { const m = t.match(/\d{1,3}/); if (m) return +m[0]; for (const [k, v] of Object.entries({ ...KANJI, ...WORDS })) if (t.includes(k)) return v; return null; };

// A question or a writing job for the AI, even when it happens to contain a command word ("give me a plan", "translate this into Japanese")
const FREE = /^(please |can you |could you )*(write|draft|compose|explain|translate|summari[sz]e|suggest|recommend|compare|give me|tell me (a|how|why|about)|why|how (do|does|did|can|could|should|to|many|long|far|old)|what('s| is| are) (a|the|some|good|best)( best| good| difference| meaning)?\b|what should|help me)\b|翻訳|訳して|要約|(文章|メール|文|手紙|案|俳句|詩|作文|返事|挨拶|スピーチ)[^、]*(書いて|作って|考えて)|説明して|なぜ|どうして|コツ|アイデア|違い(は|を)|(英語|日本語|中国語)で(何|なん|どう|書)|おすすめの|(何|なん)(と|て|って)(言|い)(う|い)|言い方/;
const OWN = /\b(pc|computer|laptop|fans?|battery|charg\w*|camera|keyboard|volume|brightness|time|temperature|status|mode|key)\b|pc|パソコン|ファン|バッテリー|充電|カメラ|キーボード|音量|画面|モード|温度/;
function clause(t, pol) {
  if (FREE.test(t) && !OWN.test(t)) return null;
  if (NEG.test(t)) return [{ t: 'none' }];
  if (/\b(undo|put it back|change it back|revert)\b|元に戻|取り消/.test(t)) return [{ t: 'undo' }];
  if (/\b(stop|end|quit) (the )?demo\b|デモ(を|は)?(止め|停止|終了|やめ)/.test(t)) return [{ t: 'demo', on: false }];
  if (/\bdemo\b|デモ|^でもを?(始|はじ|見せ)/.test(t)) return [{ t: 'demo', on: true }];
  if (/\b(sun ?glasses|shades)\b|サングラス/.test(t)) return [{ t: 'shades', v: /\b(off|remove|no|without|hide)\b|外|はず|取って|なし|無し|消/.test(t) ? 'none' : /\bround\b|丸|まる|ラウンド/.test(t) ? 'round' : /\bsquare\b|四角|スクエア/.test(t) ? 'square' : 'aviator' }];
  if (/\b(make|create|build|change|new|draw|photo|picture)\b.*\b(assistant|avatar|character)\b|\b(selfie|avatar)\b|(アシスタント|アバター|キャラクター|似顔絵).*(作|つく|変え|撮)|似顔絵|アバター/.test(t)) return [{ t: 'studio' }];
  // what the dedicated key does
  if (/\b(set|assign|make|change|let|program|use)\b.*\bkey\b|\bkey (should|to|for)\b|キー.*(割り当て|設定して|変えて|にして)/.test(t) && !DEV[0][1].test(t)) { const a = KEYDO.find(x => x[1].test(t))?.[0];
    if (a) return [{ t: 'assign', v: a }];
  }
  if (/\b(press|push|hit|try|test)\b.*\bkey\b|キーを(押|試)/.test(t)) return [{ t: 'press' }];
  // the real PC
  const up = /\b(up|louder|raise|increase|bright(er)?|higher)\b|上げ|あげ|大きく|明るく|あかるく/.test(t), dn = /\b(down|lower|reduce|decrease|dim(mer)?|darker|softer|quieter)\b|下げ|さげ|小さく|暗く|くらく/.test(t);
  if (/\b(volume|sound|mute|unmute|louder)\b|音量|ボリューム|ミュート|音を|音声を/.test(t)) { const v = dn ? 'voldown' : up ? 'volup' : /mute|ミュート/.test(t) ? 'mute' : null; return v && [{ t: 'pc', v }]; } // unclear: never a guess
  if (/\b(brightness|brighter|dim|dimmer|darker)\b|明るさ|輝度|(画面|ディスプレイ).*(明る|暗)|明るくして|暗くして/.test(t)) { const n = number(t); return [{ t: 'pc', v: 'bright', n: n ?? (dn ? '-' : '+') }]; }
  if (/\b(screen ?shots?|snip)\b|スクリーン ?ショット|スクショ|画面を(切り取|撮|保存)/.test(t)) return [{ t: 'pc', v: 'shot' }];
  if (/\block\b.*\b(pc|computer|screen|laptop)\b|(pc|パソコン|画面|コンピュータ)[^ ]*ロック/.test(t)) return [{ t: 'pc', v: 'lock' }];
  if (/\b(notepad|memo)\b|メモ帳|メモ(を|書)/.test(t)) return [{ t: 'pc', v: 'notepad' }];
  if (/\bcalculator\b|電卓|計算機/.test(t)) return [{ t: 'pc', v: 'calc' }];
  if (/\b(browser|internet|chrome|edge)\b|ブラウザ|インターネット|エッジ/.test(t)) return [{ t: 'pc', v: 'browser' }];
  if (/\b(explorer|my files|folders?)\b|エクスプローラ|フォルダ|ファイルを/.test(t)) return [{ t: 'pc', v: 'files' }];
  if (/\b(windows|pc|computer|system) settings\b|(windows|ウィンドウズ|ウインドウズ|pc|パソコン)の?設定/.test(t)) return [{ t: 'pc', v: 'settings' }];
  if (/\b(what time|the time)\b|何時|時刻/.test(t)) return [{ t: 'ask', v: 'time' }];
  if (/\bbattery\b.*\b(left|level|percent|status|remaining)\b|\bhow much (battery|charge|power)\b|(バッテリー|電池|充電).*(残|いくつ|どれくらい|何パー|あと|は$)/.test(t) && !/上限|limit/.test(t)) return [{ t: 'ask', v: 'bat' }];
  // questions about the PC
  if (/\b(temp\w*|how hot|hot is|warm is)\b|温度|何度|熱さ/.test(t)) return [{ t: 'ask', v: 'temp' }];
  if (/\b(fan speed|rpm|how fast)\b|回転数|ファン(の)?(速|スピード)/.test(t)) return [{ t: 'ask', v: 'fan' }];
  if (/\b(memory|ram)\b|メモリ/.test(t)) return [{ t: 'ask', v: 'ram' }];
  if (/\b(cpu|gpu|status|how is (my|the) (pc|computer)|usage|load)\b|使用率|(pc|パソコン)の?(状態|調子)|状態/.test(t)) return [{ t: 'ask', v: 'status' }];
  // one of the hardware switches
  const dev = DEV.filter(([, r]) => r.test(t)).map(d => d[0]);
  if (dev.length) {
    const unlock = /\bunlock\b|解除/.test(t), lock = /\block\b|ロック/.test(t), own = OFF.test(t) || unlock ? false : ON.test(t) ? true : null, v = own ?? pol;
    return dev.map(d => ({ t: 'hw', d, v: v ?? ((d === 'win' || d === 'fn') && lock ? true : null) }));
  }
  if (/\b(charg\w*|battery limit|limit)\b|充電|上限/.test(t)) { const n = number(t); if (n !== null) return [{ t: 'limit', v: Math.max(60, Math.min(100, Math.round(n / 5) * 5)), said: n }]; if (/\b(what|how much)\b|いくつ|何|どれ/.test(t)) return [{ t: 'ask', v: 'limit' }]; }
  // situations: these propose a change and ask first
  if (/\b(meeting|call|library|present(ing|ation))\b|会議|打ち合わせ|図書館|商談/.test(t)) return [{ t: 'req', v: 0 }];
  if (/\b(gam(e|es|ing)|render(ing)?|heavy)\b|ゲーム|重い(作業|処理)/.test(t)) return [{ t: 'req', v: 1 }];
  if (/\bbattery\b|バッテリー|電池/.test(t)) return [{ t: 'req', v: 2 }];
  if (/\b(too )?(noisy|loud)\b|うるさい/.test(t)) return [{ t: 'req', v: 0 }];
  if (/\b(performance|power|turbo|fast(er|est)?|speed|boost|max(imum)?)\b|性能|パフォーマンス|高速|速く/.test(t)) return [{ t: 'mode', v: 'perf' }];
  if (/\b(quiet|quieter|silent|silence)\b|静音|静か|サイレント/.test(t)) return [{ t: 'mode', v: 'quiet' }];
  if (/\b(balance[d]?|normal|standard)\b|バランス|標準|普通/.test(t)) return [{ t: 'mode', v: 'balance' }];
  if (/\b(next|switch|change)( the)? mode\b|モード(を)?(切り?替え|変え)/.test(t)) return [{ t: 'mode', v: 'next' }];
  if (/\b(in )?english\b|英語/.test(t)) return [{ t: 'lang', v: 'en' }];
  if (/\bjapanese\b|日本語/.test(t)) return [{ t: 'lang', v: 'ja' }];
  if (/\bvel ?[qck]u?ora\b|ヴェルコラ|ベルコラ/.test(t)) return [{ t: 'brand', v: 'velqora' }];
  if (/\bnord ?l[iy]nn?\b|ノードリン|ノルドリン/.test(t)) return [{ t: 'brand', v: 'nordlyn' }];
  const col = COLOR.find(([, r]) => r.test(t)); if (col && (/\b(light\w*|colou?rs?|keyboard|make|turn|set|led|rgb)\b|色|ライト|キーボード|して|光/.test(t) || t.split(' ').length < 2)) return [{ t: 'color', v: col[0] }];
  if (/\b(cleaned|done cleaning)\b|清掃(しました|した|完了)|掃除(しました|した)/.test(t)) return [{ t: 'cleaned' }];
  const v = VIEW.find(([, r]) => r.test(t)); if (v) return [{ t: 'view', v: v[0] }];
  if (/\b(diagnos\w*|check|scan|health|problem|broken|slow|fix)\b|診断|調べ|チェック|不調|遅い|おかしい|故障/.test(t)) return [{ t: 'scan' }];
  if (/\b(start over|back to (the )?(start|beginning)|restart|close (the )?app)\b|最初(に|から|へ)|閉じ/.test(t)) return [{ t: 'leave' }];
  if (/\b(next|continue|forward)\b|次/.test(t)) return [{ t: 'step', v: 1 }];
  if (/\b(back|previous)\b|前(に|へ)|戻/.test(t)) return [{ t: 'step', v: -1 }];
  if (/\b(help|what can (you|i)|commands?)\b|ヘルプ|何ができ|なにができ|使い方/.test(t)) return [{ t: 'help' }];
  if (/(.+)を(開い|開け|起動)/.test(t) && !/(アプリ|ワン ?キー|one ?key)を/.test(t) || /\b(open|launch) (?!(the |my )?(app|one ?key|it)\b)\w+/.test(t)) return null; // something we do not know: ask rather than guess
  if (/^(please )?(open|start|launch|show)( up)?( me)?( it| the app| app| one ?key)?( please)?$|^(アプリ|ワン ?キー|one ?key)?を?(開い|開け|開く|起動|始め|スタート)[^ ]{0,8}$/.test(t)) return [{ t: 'open' }];
  if (/\b(thanks|thank you)\b|ありがと/.test(t)) return [{ t: 'thanks' }];
  if (/^(hello|hi|hey|good (morning|afternoon|evening))\b|こんにち|おはよう|こんばん/.test(t)) return [{ t: 'hello' }];
  if (/\b(be quiet|shut up|stop( talking)?)\b|黙って|止まって|ストップ/.test(t)) return [{ t: 'hush' }];
  return null;
}

// Words the recogniser mixes up because they sound the same
const SAME = [[/性音|セイオン|せいおん|西温|制音|声音|正音/g, '静音'], [/音度|温土|おんど/g, '温度'], [/会おうに|あおに|会おに/g, '青に'], [/せいのう|セイノウ|西濃/g, '性能'], [/電拠|伝卓|でんたく/g, '電卓'], [/じゅうでん/g, '充電'], [/しんだん/g, '診断'], [/おんりょう/g, '音量'], [/めもちょう|メモ町/g, 'メモ帳'], [/がめん/g, '画面']];
const KEYDO = [['browser', /\b(browser|internet|chrome|edge)\b|ブラウザ|インターネット/], ['shot', /\b(snip|screen ?shot|capture)\b|スクリーンショット|スクショ|切り取/], ['lock', /\block\b|ロック/], ['notes', /\b(meeting notes|minutes)\b|議事録/], ['meeting', /\bmeeting\b|会議/], ['focus', /\bfocus\b|集中/], ['play', /\b(game|gaming)\b|ゲーム/], ['clip', /\bcop(y|ied)\b|コピー/], ['plan', /\bplan\b|計画/], ['brief', /\bbrief\b|今日のまとめ/], ['mute', /\bmute\b|消音|ミュート/], ['calc', /\bcalculator\b|電卓/], ['notepad', /\bnotepad\b|メモ帳/], ['mode', /\bmodes?\b|モード/], ['open', /\b(one ?key|default|open (the )?app)\b|初期|ワンキー/]];
const WAY = t => /\b(hold(ing)?|long.?press)\b|長押し/.test(t) ? 'hold' : /\b(twice|double)\b|2回|二回|ダブル/.test(t) ? 'double' : null;
// Requests that carry a free text: "remind me to buy milk and call Ken" stays one request.
const WHOLE = new Set(['remind', 'todo', 'remember', 'rule', 'web', 'look', 'twin', 'clip', 'screen', 'caption', 'interp', 'assign', 'guard', 'none', 'sum', 'forget', 'recall', 'site', 'tomove', 'days', 'did', 'req', 'city', 'find']);
/** All the things one sentence asks for, in order; [] when nothing is understood. `last` is the action done just before. */
export function parse(text, now, last = null) {
  text = String(text).normalize('NFKC').replace(/(\d)2して/g, '$10にして'); // "30にして" and "32して" sound the same; only the first is a sentence
  const s = bare(text), full = single(text, now, last), parts = pieces(s);
  const free = full.length && WHOLE.has(full[0].t), lead = free && parts.length > 1 && single(parts[0], now, last); // "quiet mode and remind me at 5 to call Ken"
  if (parts.length > 1 && (!free || lead.length && !WHOLE.has(lead[0].t) && parts.slice(1).some(p => single(p, now)[0]?.t === full[0].t)) && !FREE.test(norm(s))) { const all = []; let was = last; for (const p of parts) { const r = single(p, now, was); if (!r.length || r[0].t === 'none') { all.length = 0; break; } all.push(...r); was = r.at(-1); } if (all.length > 1 && all.length > full.length) return dedupe(all); }
  return full;
}
// Actions found by one word in the sentence. In a long sentence, or when only a part was understood, that word may mean something else.
const LOOSE = new Set(['mode', 'req', 'scan', 'view', 'color', 'brand', 'lang', 'open', 'leave', 'step', 'limit', 'ask', 'hw', 'pc', 'studio', 'thanks', 'hello', 'hush']);
/** false when a second opinion (the AI) is worth a moment. */
export function sure(text, list) {
  if (!list.length || !list.every(a => LOOSE.has(a.t))) return true; const s = plain(bare(text)), parts = pieces(s); if (parts.length > list.length) return !parts.some(p => p.split(' ').length > 1 && /[a-z]/i.test(p) && !single(p).length || /[ぁ-ん]/.test(p) && p.length > 4 && !single(p).length);
  if (parts.length > 1 || everyday(s)) return true; return /[ぁ-んァ-ヶ一-龯]/.test(s) ? s.length <= 22 : s.split(' ').length <= 8;
}
function single(text, now, last) { const s = bare(text), day = everyday(/[?？]\s*$/.test(text) ? s + '?' : s, last); if (day) return day; const a = core(text, now), p = plain(s); if (a.length && a[0].t !== 'app') return a; if (p && norm(p) !== norm(s)) { const b = core(p, now); if (b.length) return b; } if (a.length) return a; return rest(s) || []; }
function core(text, now) {
  const k = norm(text), g = /\bkey\b|キー/.test(k) && !/\b(keyboard|win(dows)? key)\b|キーボード|winキー/.test(k) && WAY(k), a = g && KEYDO.find(x => x[1].test(k))?.[0]; if (a) return [{ t: 'assign', v: a, g }];
  const task = asks(bare(text), now); if (task) return [task];
  const tool = live(bare(text), now); if (tool) return tool;
  const mine = personal(text, now); if (mine) return mine;
  let t = norm(text); for (const [r, w] of SAME) t = t.replace(r, w); if (!t) return [];
  if (/^(be quiet|stop|stop talking|shut up|黙って|ストップ)$/.test(t)) return [{ t: 'hush' }];
  const wear = !FREE.test(t) && outfitWords(t); if (wear) return [wear];
  const pol = ON.test(t) !== OFF.test(t) ? ON.test(t) : null;
  const parts = t.split(/\s*(?:\band then\b|\band\b|\bthen\b|,|、|そして|それから|あと|(?<=[てで])(?=カメラ|タッチ|充電|静音|性能|バランス|win|usb))\s*/).filter(Boolean);
  if (parts.length > 1) { const all = parts.map(p => clause(p, pol)); if (all.some(a => a?.[0].t === 'none')) return [{ t: 'none' }]; const good = all.filter(Boolean).flat(); if (good.length) return dedupe(good); }
  return dedupe(clause(t, pol) || personal(text, now, true) || []);
}
const dedupe = a => a.filter((x, i) => a.findIndex(y => JSON.stringify(y) === JSON.stringify(x)) === i);

/** A natural voice for the language when the PC has one. */
export const pickVoice = (voices, lang) => { const m = voices.filter(v => v.lang.toLowerCase().startsWith(lang)); return m.find(v => /natural|online/i.test(v.name)) || m[0]; };

/** Closest known sentence for something that was heard badly, or null. Compares pairs of letters. */
const pairs = s => { const t = norm(s).replace(/[\s、,]/g, ''), o = new Map(); for (let i = 0; i < t.length - 1; i++) { const k = t.slice(i, i + 2); o.set(k, (o.get(k) || 0) + 1); } return o; };
export function closest(text, known) { const a = pairs(text); let best = null, top = .42; for (const k of known) { const b = pairs(k); let same = 0, n = 0; for (const [p, c] of a) { same += Math.min(c, b.get(p) || 0); n += c; } for (const c of b.values()) n += c; const v = 2 * same / Math.max(1, n); if (v > top) { top = v; best = k; } } return best; }
