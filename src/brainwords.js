// The personal side of OneKey: what to remember, to do, be reminded of, look up or work out. Pure functions, tested by brainwords.test.mjs.
const KN = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }, EN = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, 'twenty five': 25, thirty: 30, 'forty five': 45, sixty: 60 };
const kanji = s => { const m = s.match(/^([一二三四五六七八九])?(十)?([一二三四五六七八九])?$/); return m[2] ? (KN[m[1]] || 1) * 10 + (KN[m[3]] || 0) : KN[s[0]]; };
export const clean = s => String(s).normalize('NFKC').replace(/[’]/g, "'").replace(/[「」"“”]/g, '').replace(/[.。!！?？、,\s]+$/g, '').replace(/^[\s、,。]+/, '').trim();
const digits = s => s.replace(/\bhalf an hour\b/gi, '30 minutes').replace(/[一二三四五六七八九十]{1,3}(?=(秒|分|時))/g, kanji).replace(new RegExp(`\\b(${Object.keys(EN).sort((a, b) => b.length - a.length).join('|')})(?= (seconds?|minutes?|mins?|hours?|days?)\\b)`, 'gi'), m => EN[m.toLowerCase()]);
const UNIT = { 秒: 1, 分: 60, 時間: 3600, 日: 86400, s: 1, m: 60, h: 3600, d: 86400 }, WEEK = [['日', 'sun'], ['月', 'mon'], ['火', 'tue'], ['水', 'wed'], ['木', 'thu'], ['金', 'fri'], ['土', 'sat']];
/** Finds a time in a sentence: { at: seconds since 1970, rest: the sentence without it, exact } or null. */
export function when(s, now = new Date()) {
  const cut = m => (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim(), day = (n, h, min = 0) => { const d = new Date(now); d.setDate(d.getDate() + n); d.setHours(h, min, 0, 0); return d; }, out = (d, m, exact = true) => ({ at: Math.round(d / 1000), rest: cut(m), exact });
  let m = s.match(/(\d+(?:\.\d+)?) ?(秒|分|時間|日)(半)?後(?:に|で)?/) || s.match(/\b(?:in|after) (\d+(?:\.\d+)?) ?(s|m|h|d)[a-z]*\b(?: (and a half))?/i);
  if (m) return out(+now + (+m[1] + (m[3] ? .5 : 0)) * UNIT[m[2].toLowerCase()] * 1000, m);
  m = s.match(/(今日|明日|あした|明後日|あさって|([日月火水木金土])曜日?)?の?(朝|昼|夕方|夜|今夜|午前|午後)?の?(\d{1,2})(?:時(?:(\d{1,2})分|(半))?|:(\d{2}))(?!間)(?:に|から)?/);
  if (m && (m[0].includes('時') || /[ぁ-ん一-龯]/.test(s))) { let h = +m[4]; const min = m[6] ? 30 : +(m[5] || m[7] || 0), wd = m[2] ? (WEEK.findIndex(w => w[0] === m[2]) - now.getDay() + 7) % 7 || 7 : 0, n = /明後日|あさって/.test(m[1]) ? 2 : /明日|あした/.test(m[1]) ? 1 : wd;
    if (h > 24 || min > 59) return null; if (/午後|夜|夕方/.test(m[3]) && h < 12) h += 12; let d = day(n, h, min); if (!n && d <= now) { if (!m[3] && h < 12 && day(0, h + 12, min) > now) d = day(0, h + 12, min); else d = day(1, h, min); } return out(d, m); }
  m = s.match(/\b(?:on )?(?:(today|tomorrow|tonight|sunday|monday|tuesday|wednesday|thursday|friday|saturday) )?(?:at )(\d{1,2})(?::(\d{2}))? ?(am|pm|a\.m\.?|p\.m\.?|o'clock)?(?: (today|tomorrow|tonight))?(?![\w%])/i) || s.match(/\b(?:(today|tomorrow|tonight) )?(\d{1,2})(?::(\d{2}))? ?(am|pm)\b(?: (today|tomorrow|tonight))?/i);
  if (m) { const w = (m[1] || m[5] || '').toLowerCase(), wi = WEEK.findIndex(x => w.startsWith(x[1])), n = w === 'tomorrow' ? 1 : wi >= 0 && w !== 'tonight' && w !== 'today' ? (wi - now.getDay() + 7) % 7 || 7 : 0, ap = (m[4] || '')[0]?.toLowerCase(), min = +(m[3] || 0); let h = +m[2]; if (h > 23 || min > 59) return null;
    if (ap === 'p' && h < 12 || w === 'tonight' && h < 12) h += 12; else if (ap === 'a' && h === 12) h = 0; else if (ap !== 'a' && n && h < 7) h += 12;
    let d = day(n, h, min); if (!n && d <= now) d = ap !== 'a' && ap !== 'p' && h < 12 && day(0, h + 12, min) > now ? day(0, h + 12, min) : day(1, h, min); return out(d, m); }
  m = s.match(/(明日|あした|明後日|あさって|今夜|([日月火水木金土])曜日?)の?(朝|昼|夕方|夜)?(?:に|から)?/);
  if (m) return out(day(/明後日|あさって/.test(m[1]) ? 2 : /明日|あした/.test(m[1]) ? 1 : m[2] ? (WEEK.findIndex(w => w[0] === m[2]) - now.getDay() + 7) % 7 || 7 : 0, m[1] === '今夜' ? 20 : { 昼: 12, 夕方: 17, 夜: 20 }[m[3]] || 9), m, false);
  m = s.match(/\b(?:on )?(tomorrow|tonight|sunday|monday|tuesday|wednesday|thursday|friday|saturday)(?: (morning|afternoon|evening|night))?\b/i);
  if (m) { const w = m[1].toLowerCase(), wi = WEEK.findIndex(x => w.startsWith(x[1])); return out(day(w === 'tomorrow' ? 1 : w === 'tonight' ? 0 : (wi - now.getDay() + 7) % 7 || 7, w === 'tonight' ? 20 : { afternoon: 13, evening: 18, night: 20 }[(m[2] || '').toLowerCase()] || 9), m, false); }
  return null;
}

const MONTH = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** "March 5", "3月5日", "Christmas" -> the coming day, seconds since 1970, or null. */
export function date(s, now = new Date()) {
  let mo, d, m = s.match(/(\d{1,2})月(\d{1,2})日/) || s.match(/^(\d{1,2})\/(\d{1,2})$/); if (m) [mo, d] = [+m[1], +m[2]]; else if (m = s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* (\d{1,2})/i)) [mo, d] = [MONTH.indexOf(m[1].toLowerCase()) + 1, +m[2]]; else if (m = s.match(/(\d{1,2})(?:st|nd|rd|th)?(?: of)? (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i)) [mo, d] = [MONTH.indexOf(m[2].toLowerCase()) + 1, +m[1]]; else if (/christmas|クリスマス/i.test(s)) [mo, d] = [12, 25]; else if (/new year|お?正月|元日|新年/i.test(s)) [mo, d] = [1, 1]; else if (/year.?end|大晦日|年末/i.test(s)) [mo, d] = [12, 31];
  if (!mo) { const w = when(s, now); return w && !w.rest ? w.at : null; } const x = new Date(now.getFullYear(), mo - 1, d); if (x.getMonth() !== mo - 1) return null; if (x < new Date(now).setHours(0, 0, 0, 0)) x.setFullYear(x.getFullYear() + 1); return x / 1000;
}
const CUR = [['TWD', /台湾ドル|台湾元|\btwd\b|\bnt ?\$|\btaiwan(?:ese)? dollars?\b/i], ['USD', /米ドル|ドル|\busd\b|\bdollars?\b|\$/i], ['EUR', /ユーロ|\beur\b|\beuros?\b|€/i], ['CNY', /人民元|中国元|\bcny\b|\byuan\b|\brmb\b/i], ['KRW', /ウォン|\bkrw\b|\bkorean won\b/i], ['GBP', /ポンド|\bgbp\b|\bpounds?\b|£/i], ['JPY', /円|\bjpy\b|\byen\b|¥/i]];
function money(s) {
  let t = s; const got = []; for (const [k, r] of CUR) { const m = t.match(r); if (m) { got.push([m.index, k]); t = t.slice(0, m.index) + '~'.repeat(m[0].length) + t.slice(m.index + m[0].length); } } if (!got.length) return null;
  const n = s.replace(/(\d),(?=\d{3})/g, '$1').match(/(\d+(?:\.\d+)?) ?(万|億|thousand|million)?/i), cur = got.sort((a, b) => a[0] - b[0]).map(g => g[1]); if (!n && !/為替|レート|\brate\b|ドル円|ユーロ円/i.test(s)) return null;
  if (cur.length < 2 && !/いくら|何円|換算|レート|為替|\brate\b|\bconvert\b|\bhow much\b/i.test(s)) return null; const from = cur[0], to = cur[1] || (from === 'JPY' ? 'USD' : 'JPY');
  return { t: 'look', k: 'money', q: `${from}>${to}`, n: n ? +n[1] * ({ 万: 1e4, 億: 1e8, thousand: 1e3, million: 1e6 }[(n[2] || '').toLowerCase()] || 1) : 1 };
}
/** "15% of 4800", "128かける3" -> number, or null when the sentence is not a sum. */
export function sum(s) {
  let t = s.toLowerCase().replace(/(\d),(?=\d{3})/g, '$1').replace(/^(what is|what's|whats|calculate|how much is|計算して|計算)[ :、]*/, '').replace(/(を?計算して|は(いくつ|いくら|何)?(ですか)?|=|equals)$/g, '').trim();
  let m = t.match(/^(\d+(?:\.\d+)?) ?(?:%|パーセント|percent) of (\d+(?:\.\d+)?)$/); if (m) return +m[1] * m[2] / 100; m = t.match(/^(\d+(?:\.\d+)?)の(\d+(?:\.\d+)?) ?(?:%|パーセント)$/); if (m) return +m[1] * m[2] / 100;
  t = t.replace(/かける|掛ける|\btimes\b|multiplied by|×|(?<=\d) ?x ?(?=\d)/g, '*').replace(/割る|わる|divided by|÷/g, '/').replace(/足す|たす|プラス|\bplus\b/g, '+').replace(/引く|ひく|マイナス|\bminus\b/g, '-').replace(/\s+/g, '');
  if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(t) || !/^\d+(\.\d+)?([*/+-]\d+(\.\d+)?)+$/.test(t)) return null;
  const v = t.match(/[+-]?[^+-]+/g).reduce((a, p) => { const x = p.match(/[*/]?[+-]?[\d.]+/g); return a + x.slice(1).reduce((b, y) => y[0] === '*' ? b * +y.slice(1) : b / +y.slice(1), +x[0]); }, 0); return Number.isFinite(v) ? v : null;
}
const SCENE = [['meeting', /会議モード|ミーティングモード|\bmeeting (mode|scene)\b/i], ['focus', /集中モード|集中したい|フォーカス|\bfocus( mode| scene| time)?\b|\bdeep work\b/i], ['play', /ゲームモード|\b(game|gaming) (mode|scene)\b/i], ['out', /外出モード|出張モード|\b(travel|outside|on the go) (mode|scene)\b/i], ['rest', /おやすみモード|休憩モード|リラックス|\b(night|relax|rest|evening) (mode|scene)\b|\bgood night\b|おやすみ/i]];
const ASKED = /(?:と|って|を|の|ことを|ように)?(?:リマインド|リマインダー|知らせ|教え|通知|声をかけ|起こし|呼ん|言っ)[^ ]*$/;

/** The personal requests. `late` is the second look, after the PC commands did not match. */
export function personal(raw, now = new Date(), late = false) {
  const s = digits(clean(raw)), l = s.toLowerCase(); let m; const one = a => [a], take = i => clean(m[i]); if (!s) return null;
  if (late) {
    m = l.match(/^where (?:did i|is my|are my|do i)\b(.*)/) || l.match(/^(?:what|when|who)(?:'s| is| are| was) my (.+)/) || s.match(/^(.+?)(?:は|って|を)?(?:どこ|いつ|何|誰)?(?:に(?:置いた|停めた))?(?:だった)?だ?っけ$/) || s.match(/^(?:私の)?(.+?)はどこ(?:です|にあります)?か?$/); if (m) return one({ t: 'recall', q: s });
    m = s.match(/^(?:who|what) (?:is|are|was|were) (?:an? |the )?(.+)/i) || s.match(/^tell me about (.+)/i) || s.match(/^(.+?)(?:とは|って(?:何|なに|誰|だれ)|は(?:何|なに|誰|だれ)(?:です)?か?)(?:ですか)?$/) || s.match(/^(.+?)について(?:教えて|説明して)/); if (m && !/\b(your|you|this|that|it|my)\b|あなた|君/i.test(m[1])) return one({ t: 'look', k: 'wiki', q: take(1), said: s });
    return null;
  }
  // the twin: opens, copies the face or voice, stands in, writes and answers like the owner, learns facts
  if (/^((open|show)( me)? )?my twin$|^マイツイン(を?(開いて|見せて|開く))?$/.test(l)) return one({ t: 'twin', v: 'open' });
  if (/\b(mirror|mimic) me\b|\bcopy (me|my face)$|(私|僕|顔|表情)(の|を)*(表情を?)?(まね|真似)して/.test(l)) return one({ t: 'twin', v: 'mirror' });
  if (/\b(learn|match|copy) my voice\b|私の声(を|に)(覚え|合わせ|まね|真似)/.test(l)) return one({ t: 'twin', v: 'voice' });
  if (/\b(stand in|cover) for me\b|\btake (my )?messages\b|\bi(?:'m| am) stepping (out|away)\b|\bi(?:'ll| will) be away\b|留守番|伝言を(預か|受け)|席を外/.test(l)) { const w = when(s.replace(/\bfor (?=\d)/i, 'in ').replace(/\b(until|till) /i, 'at ').replace(/(\d+(?:分|時間)半?)(?!後)/, '$1後'), now); return one({ t: 'twin', v: 'away', at: w ? w.at : null }); }
  if (/^(are there |do i have |(show|read)( me)? |check )?(any |my )?messages( for me)?$|伝言(は|を(見せ|読|聞|教え))/.test(l)) return one({ t: 'twin', v: 'msgs' });
  m = s.match(/^(?:please )?(?:write|reply|answer|draft)(?: (?:this|it|a mail|an email))? (?:as|like) me[ :,]+(?:to say |saying )?(.+)/i) || s.match(/^私(?:として|らしく|っぽく|の文体で|の代わりに)、?(.+?)(?:と|って|を)?(?:書いて|返事して|返信して|伝えて)(?:ください|ね)?$/); if (m) return one({ t: 'twin', v: 'write', text: take(1) });
  m = s.match(/^(?:what|how) would i (?:say|answer|reply|do|respond)(?: (?:to|if|about|when))? (.+)/i) || s.match(/^私なら、?(.+?)(?:に|は|を|と|には)?、?(?:どう|何て|何と|なんて|なんと)(?:答え|言|返|す|決)/); if (m) return one({ t: 'twin', v: 'guess', text: take(1) });
  if (/^i (?:(?:usually|always|never|often) .{4,}|(?:really |don't |do not )?(?:like|love|hate|enjoy|prefer|avoid) (?!it$|this$|that$|you$).{3,})$/i.test(s) || /^(?:私|僕|俺)は、?(?:いつも|普段|絶対).{3,}$|^(?:私|僕|俺)は、?.{2,40}(?:が|は)(?:大好き|好き|苦手|嫌い)(?:です|だ|だよ)?$/.test(s)) return one({ t: 'twin', v: 'fact', text: s });
  // a text the user copied, meeting notes, the plan for the day, days until a date
  if (/\b(copied|clipboard|(this|the) copy)\b|コピーし|クリップボード/.test(l)) { const k = /\brepl(y|ies)\b|\brespond\b|返事|返信/.test(l) ? 'reply' : /translat|翻訳|訳して/.test(l) ? 'trans' : /\b(to-?dos?|tasks?|action items?)\b|やること|タスク/.test(l) ? 'tasks' : /\b(fix|correct|proofread|polish|improve)\b|直して|校正|添削|整えて/.test(l) ? 'fix' : /\b(explain|simple|simpler|plain)\b|やさしく|簡単に|説明|どういう意味/.test(l) ? 'simple' : /summar|\bshorten\b|\bsum up\b|要約|まとめ|要点/.test(l) ? 'sum' : /\bread\b|読んで|読み上げ/.test(l) ? 'read' : null; if (k) return one({ t: 'clip', k }); }
  if (/\b(meeting notes|minutes|note ?taking|transcri(be|pt|bing|ption))\b|議事録|会議メモ|文字起こし/.test(l) && !/^\d+ minutes|\b(in|for|after) \w+ minutes|\d ?minutes/.test(l)) { if (/\b(stop|end|finish|done)\b|終|止め|ストップ/.test(l)) return one({ t: 'notes', v: 'stop' }); if (/\b(show|open|see|list)\b|見せ|開い|一覧/.test(l)) return one({ t: 'notes', v: 'show' }); if (/\b(summar\w*|sum up)\b|要約|まとめ/.test(l)) return one({ t: 'notes', v: 'sum' }); if (/\b(start|take|begin|record|transcribe|write)\b|始|開始|取って|とって|して|つけて|お願い|^(議事録|会議メモ|文字起こし)$/.test(l)) return one({ t: 'notes', v: 'start' }); }
  if (/\b(plan|organi[sz]e|schedule) my (day|afternoon|morning|tasks|to-?dos?|work)\b/.test(l) || /(今日|一日|1日)の(計画|段取り|スケジュール)(を|は)?(立て|作|組|考え|して|決め)|段取り(を|して)/.test(s)) return one({ t: 'plan' });
  m = s.match(/\bhow (?:many days|long)(?: is it| are there| left)? (?:until|till|to|before) (.+)/i) || s.match(/^(.+?)まで(?:は)?(?:あと)?(?:何日|どのくらい|どれくらい)/); if (m) { const d = date(m[1], now); if (d) return one({ t: 'days', at: d, text: take(1) }); }
  const n = sum(s); if (n !== null) return one({ t: 'sum', v: n });
  // time first: "remind me to call Ken at 3"
  if (/\btimers?\b|タイマー/.test(l)) { if (/\b(cancel|stop|delete|remove)\b|止め|消|取り?消|キャンセル/.test(l)) return one({ t: 'unremind', q: '' }); m = s.match(/(\d+(?:\.\d+)?) ?(秒|分|時間)(半)?/) || s.match(/(\d+(?:\.\d+)?)[ -]?(s|m|h)[a-z]*/i); if (m) { const sec = (+m[1] + (m[3] ? .5 : 0)) * UNIT[m[2].toLowerCase()]; return one({ t: 'remind', at: Math.round(now / 1000 + sec), text: '', timer: sec }); } return one({ t: 'remind', at: null, text: '', timer: true }); }
  if (/^(what are |show |list |any )?(my )?(reminders?|alarms?)\b/i.test(s) || /(リマインダー|通知|アラーム)(は|の?一覧|を(見せ|教え))/.test(s)) return one({ t: 'list', v: 'reminders' });
  if (/\b(cancel|delete|remove)\b.*\b(reminder|alarm)\b|(リマインダー|アラーム)を?.*(消|取り?消|キャンセル|削除)/.test(l)) return one({ t: 'unremind', q: s.replace(/\b(cancel|delete|remove|my|the|reminder|alarm|about|to|for)\b|の?(リマインダー|アラーム).*$/gi, '').trim() });
  const wake = /\bwake me\b|起こして/.test(l), hard = /\b(remind me|(set|add|make) (a |an )?(reminder|alarm)|alert me|tell me to|let me know)\b/.test(l) || /リマインド|リマインダー|知らせて|通知して|声をかけて|アラーム/.test(s) || wake;
  if (hard) { const e = s.match(/\bevery (?:(\d+) )?(minutes?|hours?|days?|morning|evening|night|weekdays?|week|(?:sun|mon|tues|wednes|thurs|fri|satur)day)\b/i) || s.match(/\b(hourly|daily|weekly)\b/i) || s.match(/(\d+) ?(分|時間)(?:ごと|おき|毎)に?/) || s.match(/(毎時間?|毎日の?|毎朝の?|毎晩の?|平日(?:は|の)?(?:毎日|毎朝)?の?|毎週(?:の)?([日月火水木金土])?曜?日?の?)/);
    if (e) { const x = e[0].toLowerCase(), min = /分|minute/.test(x), hr = /時|hour/.test(x), wk = x.match(/(sun|mon|tue|wed|thu|fri|sat)[a-z]*day/) || e[0].match(/毎週の?([日月火水木金土])/), rest = (s.slice(0, e.index) + ' ' + s.slice(e.index + e[0].length)).replace(/\s+/g, ' ').trim(); let every, at, w = null;
      if (min || hr) { every = (+e[1] || 1) * (min ? 60 : 3600); at = Math.round(now / 1000) + every; if (every < 300) every = null; } else { every = /weekday|平日/.test(x) ? 'weekday' : wk || /week|毎週/.test(x) ? 'week' : 'day'; const hour = /evening|night|晩/.test(x) ? 20 : 9; const en = wk && /[a-z]/.test(wk[1]), eh = !en && rest.match(/(?<![\d後前夜夕])(\d{1,2})時/), part = /晩/.test(x) ? '夜' : /朝/.test(x) || eh && +eh[1] > 5 && +eh[1] < 12 ? '朝' : ''; w = when(en ? (/\bat \d/i.test(rest) ? rest.replace(/\bat (?=\d)/i, wk[0] + ' at ') : rest + ' ' + wk[0]) : (wk ? wk[1] + '曜日' : '') + (part && eh ? rest.replace(/(\d{1,2}時)/, part + '$1') : rest), now); if (w) at = w.at; else { const d = new Date(now); d.setHours(hour, 0, 0, 0); if (d <= now) d.setDate(d.getDate() + (every === 'week' ? 7 : 1)); at = d / 1000; } if (every === 'weekday') { const d = new Date(at * 1000); while (d.getDay() % 6 === 0) d.setDate(d.getDate() + 1); at = d / 1000; } }
      if (every) { const r = (w ? w.rest : rest).replace(/^(please |can you |could you )+/i, '').replace(/^(remind me|(set|add|make) (a |an )?(reminder|alarm)|alert me|tell me|let me know|wake me( up)?)\b/i, '').replace(ASKED, '').trim().replace(/^(to|about|that|for)\b/i, '').replace(/^(に|、|の|は)/, '').replace(/(を|と|って|こと)$/, ''); return one({ t: 'remind', at, text: clean(r) || (wake ? 'wake' : ''), every }); } } }
  if (hard || /(教えて|言って|呼んで)(ください|ね)?$/.test(s)) { const w = when(s, now); if (hard || w?.exact) { let r = (w ? w.rest : s).replace(/^(please |can you |could you )+/i, '').replace(/^(remind me|(set|add|make) (a |an )?(reminder|alarm)|alert me|tell me|let me know|wake me( up)?)\b/i, '').replace(ASKED, '').trim().replace(/^(to|about|that|for|when)\b/i, '').replace(/^(に|、|の)/, '').replace(/(を|と|って|こと)$/, ''); return one({ t: 'remind', at: w?.at ?? null, text: clean(r) || (wake ? 'wake' : '') }); } }
  if (/\bconnect (an? |my |the )?ai\b|ai(を|に)?(つな|接続)/.test(l)) return one({ t: 'connect' });
  // memory
  if (/^(what (do|can) you (know|remember)( about me)?|what have i told you|show (me )?(my )?(memory|memories|notes|brain))$/.test(l) || /^(私について)?何を?覚えて(る|い)|^(記憶|覚えていること)を(見せ|教え)/.test(s)) return one({ t: 'recall', q: '' });
  m = s.match(/^(?:what did i (?:say|tell you) about|do you remember|what do you (?:know|remember) about) (.+)/i) || s.match(/^(.+?)(?:について|のこと|を|は)?(?:何を?)?(?:覚えて(?:る|いる|います|ます)|言った|言っていた)か?(?:っけ)?$/); if (m) return one({ t: 'recall', q: take(1) });
  if (/^(forget|delete|erase) (everything|all( my)?( memories| notes| data)?|my brain)$/.test(l) || /^(全部|すべて|全て)(の記憶)?を?(忘れ|消し|削除)/.test(s)) return one({ t: 'wipe' });
  m = s.match(/^(?:please )?forget (?:about |that |my )?(.+)/i) || s.match(/^(.+?)(?:のこと|について|の記憶)?(?:は|を)?忘れて(?:ください|ね)?$/); if (m) return one({ t: 'forget', q: take(1) });
  m = s.match(/^(?:please |can you )?(?:remember|don't forget|keep in mind|make a note|take a note|note)(?: that| down|:)*[ ,:]+(.+)/i) || s.match(/^(?:覚えて(?:おいて)?|メモして(?:おいて)?|記憶して)[、,:：。 ]+(.+)/) || s.match(/^(.+?)(?:って|と|を|ことを|は)?[、, ]*(?:覚えて(?:おいて)?|記憶して(?:おいて)?|メモして(?:おいて)?|メモっておいて)(?:ください|ね|くれる)?$/); if (m && take(1)) return one({ t: 'remember', text: take(1) });
  m = s.match(/^(?:i live in|my city is|i am in|i'm in) ([a-z .'-]{2,30})$/i) || s.match(/^(?:私は)?(.{2,12}?)に住んで(?:いる|います|る)/); if (m && !/meeting|call|library|hurry|office|会議/i.test(m[1])) return one({ t: 'city', q: take(1) });
  // to-dos
  if (/^(what('s| is| are)( on)? |show (me )?|read (me )?|open )?(my )?(to-?dos?|to do|tasks?)( list)?( today| for today)?$/.test(l) || /^what (do i (have|need) to do|should i do)( today)?$/.test(l) || /^(今日の)?(やること|タスク|todo)(は(何|なに)?(ですか)?|リスト|一覧|を(見せて|教えて|読んで).*)?$/.test(l)) return one({ t: 'list', v: 'todos' });
  m = s.match(/^(?:please )?(?:add|put) (.+?) (?:to|on|in) (?:my |the )?(?:to-?do|to do|task|list|shopping)/i) || s.match(/^(?:add )?(?:a )?(?:new )?(?:to-?do|task)s?(?::| to| -)? (.+)/i) || s.match(/^(?:i (?:need|have) to|i must) (.+)/i) || s.match(/^(.+?)(?:を|って|と)?、?(?:やること|タスク|リスト|todo)(?:リスト)?に(?:追加|入れ|登録|書)/i) || s.match(/^(?:やること|タスク|todo)(?:リスト)?(?:に|を)?(?:追加(?:して)?)?[、,:： ]+(.+?)(?:を追加.*)?$/i) || s.match(/^(?:やること|タスク)に(.+?)を(?:追加|入れ|登録)/) || s.match(/^(.+?(?:しなきゃ|しなくちゃ|しないと|しなければ(?:ならない|いけない)?))$/); if (m && take(1)) return one({ t: 'todo', text: take(1) });
  m = s.match(/^mark (.+?) (?:as )?(?:done|finished|complete)/i) || s.match(/^(?:i )?(?:have |i've |just )*(?:finished|completed) (?:the |my )?(.+)/i) || s.match(/^(?:the |my )?(.+?) (?:is|are) (?:done|finished|complete)$/i) || s.match(/^(.+?)(?:は|が|を)?(?:終わった|終わりました|終わったよ|完了(?:した|しました)?|済んだ|済みました)$/); if (m && !/clean|清掃|掃除/i.test(m[1])) return one({ t: 'did', q: take(1) });
  // the day
  if (/^(good morning|(give me |start |read )?(my |the |a )?(morning |daily )?brief(ing)?|brief me|how('s| is) my day|what('s| is) (my day|happening today|on today))\b/.test(l) || /^おはよう|ブリーフィング|今日の(予定|まとめ|流れ)|今日はどんな/.test(s)) return one({ t: 'brief' });
  const sc = SCENE.find(([, r]) => r.test(s)); if (sc && !/のとき|\bwhen\b/i.test(l)) return one({ t: 'scene', v: sc[0] });
  // looked up online
  if (!/\b(nice|lovely|great|terrible|bad)\b|(いい|良い|悪い)(です)?ね/.test(l) && (/\b(weather|forecast|umbrella|will it rain|is it raining)\b/.test(l) || /天気|傘(?!を?(さ|差|持|し))|雨(は|が)?降|気温/.test(s))) { m = s.match(/\b(?:in|for|at) ([A-Za-z][A-Za-z .'-]{1,30}?)(?: (?:today|tomorrow|now))?$/) || s.match(/^(?:今日の|明日の|今の)?([^のは]{2,10}?)の(?:今日の|明日の|今の)?(?:天気|気温)/); const q = m ? take(1) : ''; return one({ t: 'look', k: 'weather', q: /^(今日|明日|今|外|the|today|tomorrow|now)$/i.test(q) ? '' : q, day: /\btomorrow\b|明日|あした/.test(l) ? 1 : 0 }); }
  if (/\b(next|public|coming) (public )?holidays?\b/.test(l) || /祝日|次の休み/.test(s)) return one({ t: 'look', k: 'holiday', q: '' });
  const c = money(s); if (c) return one(c);
  m = s.match(/^(?:please )?(?:search|google|look up|bing)(?: the web| online| the internet)?(?: for)? (.+)/i) || s.match(/^(.+?)(?:を|について|で)?(?:ネットで|ウェブで)?(?:検索|ググ)/) || s.match(/^(.+?)(?:を|について)(?:ネットで)?調べて/); if (m && !/^(this |my |the )?(pc|computer|laptop)$|^(pc|パソコン|この(pc|パソコン))$/i.test(m[1])) return one({ t: 'web', q: take(1) });
  return null;
}

const STOP = /^(the|and|where|what|when|who|did|does|is|are|was|my|you|your|remember|about|for|put|say|said|have|that|this|tell|told|with)$/, words = s => clean(s).toLowerCase().match(/[a-z0-9]{2,}/g)?.filter(w => !STOP.test(w)) || [];
const kana = s => clean(s).toLowerCase().replace(/[a-z0-9\s、。,]+/g, '').replace(/私の|私は|どこ|いつ|何|誰|だっけ|っけ|ですか|です|覚えてる?|について|のこと|ください|教えて|は|を|に|が|の|で/g, ''), two = s => Array.from({ length: Math.max(0, s.length - 1) }, (_, i) => s.slice(i, i + 2));
/** Best saved item for a question, or null. English compares word beginnings, Japanese compares pairs of letters. */
export function find(q, items, min = .5) {
  const qw = words(q), qk = two(kana(q)); let best = null, top = min - 1e-9; if (!qw.length && !qk.length) return null;
  for (const it of [...items].reverse()) { const w = words(it.text), k = two(kana(it.text)), a = qw.filter(x => w.some(y => x === y || x.length > 3 && y.length > 3 && x.slice(0, 4) === y.slice(0, 4))).length, b = qk.filter(x => k.includes(x)).length, v = (a + b) / (qw.length + qk.length); if (v > top + 1e-9 || !best && v >= min) { top = v; best = it; } }
  return best;
}
