// Live tools: what a sentence means for the screen helper, interpreter, hand control, desk guard, search and automations. Pure functions, tested by live.test.mjs.
import { clean, when } from './brainwords.js';
const FILE = [['pdf', /\bpdfs?\b|pdf|ピーディーエフ/i], ['excel', /\b(excel|spreadsheets?|xlsx)( files?)?\b|エクセル|表計算/i], ['word', /\bword (files?|docs?|documents?)\b|ワード(の|ファイル)/i], ['slides', /\b(slides?|power ?points?|pptx?|presentations?|decks?)( files?)?\b|スライド|パワーポイント|パワポ|プレゼン/i], ['photo', /\b(photos?|pictures?|images?)\b|写真|画像/i], ['video', /\b(videos?|movies?)( files?)?\b|動画|ビデオ/i]];
const ORD = [/\b(first|1st|one)\b|1番|一番|1つ目|一つ目|最初/, /\b(second|2nd|two)\b|2番|二番|2つ目|二つ目/, /\b(third|3rd|three)\b|3番|三番|3つ目|三つ目/, /\b(fourth|4th|four)\b|4番|四番/, /\b(fifth|5th|five)\b|5番|五番/];
const TONGUE = [['zh', /\b(chinese|mandarin|taiwanese)\b|中国語|台湾語|華語/i], ['ko', /\bkorean\b|韓国語/i], ['en', /\benglish\b|英語/i], ['ja', /\bjapanese\b|日本語/i]];

/** "every weekday at 9, open Outlook" -> { when, text } or null. Sentences about reminders are left to My Brain. */
export function rule(s, now = new Date()) {
  if (/\bremind|\balarm\b|リマインド|知らせて|通知して|起こして/i.test(s)) return null; let m, w = null, text = '';
  const say = t => clean(t).replace(/^(then|please|and)\b[ ,]*/i, '').trim(), out = (k, t) => (text = say(t)) ? { when: k, text } : null;
  m = s.match(/^(?:when|if|whenever|once) (?:the |my )?(?:battery|power)(?: level)? (?:is |goes |drops |falls |gets )*(?:below|under|less than|down to|to) (\d{1,2}) ?(?:%|percent)?[ ,]+(.+)/i) || s.match(/^(?:バッテリー|電池)(?:の残り|残量)?(?:が|は)(\d{1,2}) ?(?:%|パーセント)?(?:以下|未満|を切|を下回|に)(?:に?なったら|ったら|なれば)?[、, ]*(.+)/); if (m) return out({ k: 'battery', n: +m[1] }, m[2]);
  for (const [k, en, ja] of [['unplug', /^(?:when|if|whenever) (?:i unplug|the (?:charger|power) (?:is )?(?:unplugged|disconnected|removed))(?: (?:the|my) (?:charger|pc|laptop))?[ ,]+(.+)/i, /^(?:充電器|電源)を(?:外|抜)(?:したら|いたら)[、, ]*(.+)/], ['plug', /^(?:when|if|whenever) (?:i plug in|the (?:charger|power) (?:is )?(?:plugged in|connected))(?: (?:the|my) (?:charger|pc|laptop))?[ ,]+(.+)/i, /^(?:充電器|電源)を(?:つない|繋い|差し|挿し)だ?(?:だら|たら)[、, ]*(.+)/],
    ['back', /^(?:when|if|whenever) i (?:come back|return|sit down|am back)(?: (?:to|at) (?:my|the) (?:desk|pc))?[ ,]+(.+)/i, /^(?:席に?)?(?:戻った|戻って来た|戻ってきた|座った)ら[、, ]*(.+)/], ['away', /^(?:when|if|whenever) i (?:leave|walk away|go away)(?: (?:from )?(?:my|the) (?:desk|pc|seat))?[ ,]+(.+)/i, /^席を(?:離れた|立った)ら[、, ]*(.+)/], ['start', /^(?:when|if|whenever) (?:one ?key|the app) (?:starts|opens)[ ,]+(.+)/i, /^(?:onekey|ワンキー)(?:が|を)(?:起動|開い|始ま)(?:したら|たら|ったら)[、, ]*(.+)/i], ['busy', /^(?:when|if|whenever) (?:the |my )?(?:cpu|pc|computer) is (?:very |too )?(?:busy|slow|overloaded)[ ,]+(.+)/i, /^(?:cpu|pc|パソコン)が(?:忙しく|重く|遅く)なったら[、, ]*(.+)/i]]) { m = s.match(en) || s.match(ja); if (m) return out({ k }, m[1]); }
  const every = s.match(/^(?:every|each) (day|morning|evening|night|weekdays?|weekends?)\b[ ,]*/i) || s.match(/^(?:on )?(weekdays|weekends)\b[ ,]*/i) || s.match(/^(毎日|毎朝|毎晩|平日|週末|土日)(?:は|の|に)?[、, ]*/); if (!every) return null;
  const e = every[1].toLowerCase(), days = /^weekday|平日/.test(e) ? 'week' : /^weekend|週末|土日/.test(e) ? 'end' : 'all'; let rest = s.slice(every[0].length); const am = /morning|朝/.test(e), pm = /evening|night|晩/.test(e);
  if (/^朝/.test(rest) === false && am) rest = /\bat \d/i.test(rest) && !/\d ?(am|pm)/i.test(rest) ? rest.replace(/(\bat \d{1,2}(?::\d\d)?)/i, '$1 am') : rest.replace(/^(\d{1,2}時)/, '朝$1'); if (pm) rest = /\bat \d/i.test(rest) && !/\d ?(am|pm)/i.test(rest) ? rest.replace(/(\bat \d{1,2}(?::\d\d)?)/i, '$1 pm') : rest.replace(/^(\d{1,2}時)/, '夜$1');
  const base = new Date(now); base.setHours(0, 0, 0, 0); if (/^\d{1,2}(時|:\d\d ?(に|、))/.test(rest) && !am && !pm && +rest.match(/^\d+/)[0] < 13) rest = '午前' + rest; w = when(rest.replace(/\bat (\d{1,2})(?::(\d\d))?(?! ?(?:am|pm|:|\d))/i, (x, h, n) => `at ${h}:${n || '00'}${+h < 7 ? ' pm' : ' am'}`.replace(/(1[2-9]|2\d):(\d\d) am/, '$1:$2')), base);
  if (!w?.exact) return !w && (am || pm) ? out({ k: 'time', h: am ? 9 : 20, m: 0, days }, rest) : null; const d = new Date(w.at * 1000); return out({ k: 'time', h: d.getHours(), m: d.getMinutes(), days }, w.rest.replace(/^(at|に|、)\s*/i, ''));
}

/** The first look at a sentence, before My Brain and the PC commands. `open` = files are on the screen to choose from. */
export function live(raw, now = new Date()) {
  const s = clean(raw).replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)), l = s.toLowerCase(); let m; const one = a => [a]; if (!s) return null;
  if (/^((show|open|list)( me)? )?(my )?(automations?|rules)$|^(自動化|ルール)(を?(見せて|開いて|一覧)|一覧)?$/.test(l)) return one({ t: 'live', v: 'rules' });
  if (/^((show|open) )?live tools?$|^ライブツール(を?(開いて|見せて))?$/.test(l)) return one({ t: 'live', v: 'open' });
  if (/^(when|if|whenever) i (leave|walk away)[^,]*,? lock\b|席を(離れた|立った)ら[、,]?(pc|パソコン)?を?ロック/.test(l)) return one({ t: 'guard', on: true });
  const r = rule(s, now); if (r) return one({ t: 'rule', ...r });
  // the screen behind OneKey
  if (/\b(my|the|this) (screen|window)\b(?! ?shot)|\bon[- ]?screen\b|\bthis error\b|\bwhat does this error\b|この(エラー|画面)|画面(の|を|に|は)?.*(読|訳|翻訳|要約|まとめ|説明|返事|返信|意味|何が|なにが|エラー|書いて)/.test(l) && !/\b(bright|brighter|dim|dimmer|darker|lock|capture|snip|lights?)\b|明る|暗|ロック|切り取|撮|スクショ/.test(l)) {
    const k = /\berrors?\b|\bwrong\b|\bproblem\b|エラー|不具合|問題/.test(l) ? 'error' : /translat|翻訳|訳して/.test(l) ? 'trans' : /\brepl(y|ies)\b|\banswer (this|the) (mail|message|email)\b|返事|返信/.test(l) ? 'reply' : /summar|\bsum up\b|要約|まとめ/.test(l) ? 'sum' : /\b(to-?dos?|tasks)\b|やること/.test(l) ? 'tasks' : /\bread\b.*\b(aloud|out|to me)\b|^read (my|the|this) screen$|読み上げ|読んで/.test(l) ? 'read' : /^(explain|what('s| is) (on|this)|look at)\b.*|説明|何(が|の)|なにが/.test(l) && !/\?.+/.test(l) ? 'simple' : 'ask'; return one({ t: 'screen', k, q: s }); }
  // live captions, and AR
  if (/\b(live|meeting|call|video) (translations?|captions?|subtitles?)\b|\btranslat\w* (my |the |this )?(meeting|call|video|teams|zoom)\b|\b(captions?|subtitles?)\b|字幕|ライブ翻訳|同時翻訳|(会議|ミーティング|通話|動画)(の音声|の声)?を(翻訳|訳)/.test(l)) { const g = TONGUE.filter(([k, x]) => x.test(l)).map(x => x[0]); return one({ t: 'caption', v: /\b(stop|end|close|off)\b|終|止め|やめ|閉じ|オフ|消して/.test(l) ? 'stop' : 'start', ...(g.length ? { to: g[0] } : {}) }); }
  if (/\b3 ?d window\b|3d ?ウィンドウ/.test(l)) return one({ t: 'ar', k: 'window' }); if (/^(start|open|show)?( me)?( the)? ?(ar|augmented reality)( mode| view)?$|\b(laptop|product|pc)\b.*\b(in ar|on my desk|in my room)\b|^(ar|拡張現実)(モード)?(を|で)?(開いて|見せて|始めて|置いて|にして)?$|(製品|ノートpc|パソコン)を?(ar|目の前|机)(で|に)/.test(l)) return one({ t: 'ar', k: 'desk' });
  // two people, two languages
  if (/\binterpret(er|ing|ation)?\b|\btranslate (between|for us|our conversation)\b|通訳|会話を(翻訳|訳)/.test(l)) { if (/\b(stop|end|finish|off)\b|終|止め|やめ/.test(l)) return one({ t: 'interp', v: 'stop' }); const g = TONGUE.filter(([, x]) => x.test(l)).map(x => x[0]); return one({ t: 'interp', v: 'start', pair: g.slice(0, 2) }); }
  // hands and the desk
  const off = /\b(stop|off|disable|end|quit)\b|オフ|止め|やめ|終|切って/.test(l);
  if (/\b(hand|hands|gesture|air) ?(control|signs?|mode|gestures?)\b|\bgestures?\b|\bcontrol .*with my hands?\b|手で(操作|動か)|ハンド(サイン|コントロール)|ジェスチャー/.test(l)) return one({ t: 'hands', on: !off });
  if (/\b(desk|privacy) guard\b|\b(lock|protect)\b.*\bwhen i (leave|walk away|go)\b|\bwatch my (desk|pc|back)\b|離席(ガード|ロック)|席を(離れ|立)(たら|った時|ったら).*ロック|のぞき見|覗き見|見張って/.test(l)) return one({ t: 'guard', on: !off });
  // music and windows
  if (/^(play|resume|pause|stop|start)( the| my| some)? (music|songs?|video|playback)$|^(音楽|曲|動画|再生)を?(かけて|流して|再生して?|止めて|一時停止(して)?|停止(して)?|再開して)$/.test(l)) return one({ t: 'media', v: 'play' });
  if (/^(play )?(the )?next (song|track)$|^skip( this)? (song|track)$|^次の曲(にして|を?再生して|をかけて)?$/.test(l)) return one({ t: 'media', v: 'track' }); if (/^(play )?(the )?(previous|last) (song|track)$|^前の曲(にして|を?再生して|をかけて)?$/.test(l)) return one({ t: 'media', v: 'back' });
  if (/^(show|go to)( me)?( the| my)? desktop$|^minimi[sz]e (everything|all( windows)?)$|^デスクトップを?(表示|見せ)(して|て)?$|^(ウィンドウを)?(全部|すべて)最小化(して)?$/.test(l)) return one({ t: 'media', v: 'desktop' });
  // files
  m = l.match(/^(open|show)( me)? (the )?(\w+)( one| file| result)?$|^(.{1,5})(番目|番|つ目)?(の(ファイル|もの))?を?(開いて|見せて)$/); if (m) { const n = ORD.findLastIndex(x => x.test(l)); if (n >= 0 && !/\bone ?key\b/.test(l)) return one({ t: 'openfile', n, show: /\bshow\b|見せて/.test(l) }); }
  const kind = FILE.find(([, x]) => x.test(s))?.[0];
  if (/^(please |can you |could you )?(find|search for|look for|where('s| is| are)|get)\b/.test(l) && (kind || /\b(files?|documents?|docs?|folders?)\b/.test(l))) { const q = s.replace(/^(please |can you |could you )?(find|search for|look for|where('s| is| are)|get)( me)?\b/i, '').replace(/\b(my|the|a|an|all|any|latest|newest|recent|last|files?|documents?|docs?|folders?|called|named|about|with|for|on my pc|pdfs?|excel|spreadsheets?|xlsx|word|slides?|power ?points?|pptx?|presentations?|photos?|pictures?|images?|videos?|movies?)\b/gi, ' ').replace(/\s+/g, ' ').trim(); return one({ t: 'find', q, kind }); }
  m = s.match(/^(.+?)(?:を|って)?(?:探して|さがして|見つけて)(?:ください|ね)?$/); if (m) { const q = m[1].replace(/(?:の|という)?(?:最新の|最近の)?(?:ファイル|資料|書類|フォルダー?|pdf|PDF|エクセル|ワード|スライド|パワーポイント|パワポ|写真|画像|動画)/g, ' ').replace(/^(最新の|最近の)|の$/g, '').replace(/\s+/g, ' ').trim(); return one({ t: 'find', q: q === 'を' ? '' : q, kind }); }
  // any installed app
  m = s.match(/^(?:please |can you )?(?:open|launch|start|run) (?:the |my )?([a-z0-9][a-z0-9 .+#-]{1,30})$/i) || s.match(/^(.{2,20}?)を?(?:開いて|開け|起動して?|立ち上げて)(?:ください|ね)?$/);
  if (m && !/\b(demo|one ?key|app|key|brain|twin|timer|notes?|meeting|browser|internet|edge|notepad|memo|calculator|explorer|folders?|files|settings?|page|screen|tab|assistant|chat|dressing|room|closet|wardrobe|home|control|dashboard|roadmap|plan|diagnos\w*|scan|over|tour|mode|focus|setup|studio|again|it|this|that|up)\b|ワン ?キー|アプリ$|ブラウザ|インターネット|エッジ|メモ|めも|電卓|電拠|伝卓|でんたく|計算機|エクスプローラ|フォルダ|ファイル|設定|画面|ページ|アシスタント|ドレッシング|クローゼット|ホーム|コントロール|計画|診断|マイ|議事録|デモ|モード|ツイン|ロードマップ/i.test(m[1])) return one({ t: 'app', q: clean(m[1]) });
  return null;
}

/* ---- hands: what 21 points of a hand mean ---- */
const gap = (a, b, r) => Math.hypot((a.x - b.x) * r, a.y - b.y);
/** Turns hand readings into events: { sign } once per held sign, { dial: ±1 } while pinching and moving, { swipe: ±1 }. Times in ms. Mirrored: +1 is the user's right. */
export class Hands {
  constructor() { this.reset(); }
  reset() { Object.assign(this, { name: '', since: 0, fired: false, pinch: 0, y: 0, trail: [], rest: 0, seen: 0, hold: 0 }); }
  push(lm, sign, t, ratio = 4 / 3) {
    if (!lm) { if (t - this.seen > 350) { const r = this.rest; this.reset(); this.rest = r; } this.hold = 0; return []; }
    this.seen = t; const size = gap(lm[0], lm[9], ratio) || .001, near = gap(lm[4], lm[8], ratio) / size, out = [], open = gap(lm[12], lm[0], ratio) / size > 1.45, bent = gap(lm[12], lm[0], ratio) / size;
    // a dial: thumb and first finger touch while the hand is not a fist
    if (near < (this.pinch ? .42 : .26) && bent > 1.15) { if (!this.pinch) { this.pinch = t; this.y = lm[8].y; } else if (t - this.pinch > 260) { const step = size * .16, d = this.y - lm[8].y; if (Math.abs(d) > step) { const n = Math.max(-3, Math.min(3, Math.trunc(d / step))); this.y -= n * step; out.push({ dial: n }); } } this.name = ''; this.trail = []; this.hold = 0; return out; }
    if (this.pinch) { this.pinch = 0; this.rest = t + 500; }
    // a swipe: the open hand crosses a good part of the picture quickly
    const x = 1 - lm[9].x; this.trail.push([t, x]); this.trail = this.trail.filter(p => t - p[0] < 420);
    if (open && t > this.rest) { const [a] = this.trail, d = (x - a[1]) * ratio; if (Math.abs(d) > Math.max(.3, size * 1.1) && t - a[0] > 80) { this.trail = []; this.rest = t + 900; this.name = ''; this.fired = true; this.hold = 0; return [{ swipe: Math.sign(d) }]; } }
    const moving = this.trail.length > 2 && Math.abs(x - this.trail[0][1]) * ratio > .12, k = moving || t < this.rest || sign === 'None' ? '' : sign || '';
    if (k !== this.name) { this.name = k; this.since = t; this.fired = false; } this.hold = k && !this.fired ? Math.min(1, (t - this.since) / 650) : 0; if (k && !this.fired && t - this.since >= 650) { this.fired = true; this.hold = 0; out.push({ sign: k }); }
    return out;
  }
}

/* ---- the desk: who is in front of the camera ---- */
/** Faces seen -> events. `wait` = seconds of absence before the countdown, `count` = length of the countdown. */
export class Desk {
  constructor({ wait = 20, count = 10 } = {}) { Object.assign(this, { wait, count, state: 'new', last: 0, first: 0, seat: 0, two: 0, told: -1e9, near: 0, base: [], close: -1e9, rested: 0 }); }
  /** The keyboard or mouse is in use: somebody is here although no face is seen. */
  stay(t) { this.state = 'here'; this.last = t; }
  /** `faces` = widths of the faces in the picture, 0 to 1. */
  push(faces, t) {
    const out = [], here = faces.length > 0, big = Math.max(0, ...faces);
    if (here) { if (!this.first) this.first = t; if (t - this.last > 3 && this.state !== 'here') this.first = t; this.last = t;
      if (this.state === 'count') { this.state = 'here'; out.push({ e: 'stay' }); } else if (this.state === 'gone') { if (t - this.first >= 1) { this.state = 'here'; this.seat = t; this.rested = t; out.push({ e: 'back', away: t - this.left }); } } else if (this.state === 'new') { this.state = 'here'; this.seat = this.rested = t; out.push({ e: 'here' }); }
    } else if (this.state === 'here' && t - this.last >= this.wait) { this.state = 'count'; this.end = t + this.count; this.left = this.last; out.push({ e: 'count', n: this.count }); } else if (this.state === 'count' && t >= this.end) { this.state = 'gone'; this.first = 0; out.push({ e: 'gone' }); }
    if (this.state !== 'here') { this.two = 0; return out; }
    // a second face that stays: someone may be reading along
    if (faces.length > 1) { this.two ||= t; if (t - this.two >= 2 && t - this.told > 60) { this.told = t; out.push({ e: 'peek' }); } } else if (here) this.two = 0;
    if (here && this.base.length < 20) this.base.push(big); const usual = [...this.base].sort((a, b) => a - b)[this.base.length >> 1] || 1;
    if (here && this.base.length >= 20 && big > Math.max(.3, usual * 1.35)) { this.near ||= t; if (t - this.near >= 15 && t - this.close > 600) { this.close = t; out.push({ e: 'near' }); } } else if (here) this.near = 0;
    if (t - this.rested >= 3000) { this.rested = t; out.push({ e: 'rest', min: Math.round((t - this.seat) / 60) }); }
    return out;
  }
}
/** The same face found twice counts once: the largest finding wins. */
export const apart = l => [...l].sort((a, b) => b.w - a.w).reduce((o, p) => o.some(q => Math.hypot(p.x - q.x, p.y - q.y) < q.w * .75) ? o : [...o, p], []);
/** Has a time rule come due? `last` = minutes stamp of its last run. */
export const due = (w, d, last) => w.k === 'time' && d.getHours() === w.h && d.getMinutes() === w.m && (w.days === 'all' || (d.getDay() % 6 === 0) === (w.days === 'end')) && last !== Math.floor(+d / 6e4);
/** Which language a typed line is in, out of two. */
export const tongue = (t, pair) => { const g = /[ぁ-んァ-ヶ]/.test(t) ? 'ja' : /[가-힣]/.test(t) ? 'ko' : /[一-龯]/.test(t) ? (pair.includes('zh') ? 'zh' : 'ja') : 'en'; return pair.includes(g) ? g : pair[0]; };
