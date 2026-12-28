// The to-do list. One line of typing or speech becomes a task with a day, a time and a star. Pure functions, tested by todos.test.mjs.
import { when } from './brainwords.js';
const DAY = 864e5, midnight = d => new Date(d).setHours(0, 0, 0, 0), sec = d => Math.round(d / 1000);
const MON = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec';
/** Words left around a date that was taken out: "by", "until", "までに", a leading の. */
const tidy = s => s.replace(/\s+/g, ' ').replace(/\b(by|due|before|on|at|until|for)\s*$/i, '').replace(/^\s*(by|due|on|at)\b\s*/i, '').replace(/(\s|^)(までに|まで|中に|には|に)\s*/g, '$1').replace(/^\s*[のにはを、,]\s*|\s*[、,]\s*$/g, '').replace(/(を|は|が)?\s+[のにを]$/, '').replace(/\s+/g, ' ').trim();
/** "Call Ken tomorrow at 3pm !" -> { text, due (seconds, or null), timed, star } */
export function entry(raw, now = new Date()) {
  let s = String(raw).normalize('NFKC').replace(/\s+/g, ' ').trim(), star = false, due = null, timed = false; const all = s, cut = m => { s = s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length); };
  let m = s.match(/(^|\s)!+(?=\s|$)|!!+|[★☆]|[（(【\[]?(重要|至急|大至急|急ぎ)[）)】\]]?[：:、]?|^(urgent|important)\b[ :,]*|[ ,(]+(urgent|important|high priority)\)?$/i); if (m) { star = true; cut(m); }
  const next = s.match(/\bnext week\b|来週(?!の?[月火水木金土日]曜)/i), nextDay = s.match(/来週の?([月火水木金土日])曜日?/), md = s.match(/(\d{1,2})月(\d{1,2})日(?:\([月火水木金土日]\))?/) || s.match(/(?<![\d/])(\d{1,2})\/(\d{1,2})(?![\d/])/), en = s.match(new RegExp(`\\b(${MON})[a-z]*\\.? (\\d{1,2})(?:st|nd|rd|th)?\\b`, 'i')) || null, td = s.match(/\btoday\b|今日(中)?/i);
  let day = null; const set = (x, k) => { day = x; cut(k); };
  if (nextDay) { const t = new Date(midnight(now)), w = '日月火水木金土'.indexOf(nextDay[1]); t.setDate(t.getDate() - (t.getDay() + 6) % 7 + 7 + (w + 6) % 7); set(t, nextDay); } else if (next) { const t = new Date(midnight(now)); t.setDate(t.getDate() - (t.getDay() + 6) % 7 + 7); set(t, next); }
  else if (md || en) { const k = md || en, mo = md ? +md[1] : MON.split('|').indexOf(en[1].toLowerCase()) + 1, t = new Date(now.getFullYear(), mo - 1, +k[2]); if (mo >= 1 && mo <= 12 && t.getMonth() === mo - 1) { if (t < midnight(now)) t.setFullYear(t.getFullYear() + 1); set(t, k); } }
  else if (td) set(new Date(midnight(now)), td);
  if (day) { const w = when(s, new Date(midnight(day))); if (w?.exact && w.at >= sec(day) && w.at < sec(+day + DAY) + 1) { due = w.at; timed = true; s = w.rest; } else due = sec(day); }
  else { const w = when(s, now); if (w) { const days = /\d ?(days?|日後)/i.test(s) && !/\d ?(時|:|am|pm)/i.test(s.replace(/\d+ ?(days?|日後)/gi, '')); due = w.exact && !days ? w.at : sec(midnight(w.at * 1000)); timed = w.exact && !days; s = w.rest; } }
  const text = tidy(s); return text ? { text, due, timed, star } : { text: all, due: null, timed: false, star };
}
/** late, today, week, later, none or done */
export function group(t, now = new Date()) { if (t.done) return 'done'; if (!t.due) return 'none'; const a = t.due * 1000, d = Math.round((midnight(a) - midnight(now)) / DAY); return d < 0 || t.timed && a < +now ? 'late' : d === 0 ? 'today' : d < 7 ? 'week' : 'later'; }
/** Star first, then the time, then the order they were added. */
export const order = l => [...l].sort((a, b) => a.done && b.done ? (b.ended || 0) - (a.ended || 0) : !!b.star - !!a.star || (a.due || 9e12) - (b.due || 9e12) || a.made - b.made);
export const GROUPS = ['late', 'today', 'week', 'later', 'none', 'done'];
export const sorted = (l, now) => GROUPS.map(g => [g, order(l.filter(t => group(t, now) === g))]).filter(x => x[1].length);
/** What "clear", "move" or "what is due" means. */
export function asks(raw, now = new Date()) {
  const s = String(raw).normalize('NFKC').replace(/[.。!！?？\s]+$/, '').trim(), l = s.toLowerCase(); let m;
  if (/^(what('s| is| do i have) |show (me )?|anything )?(my )?(tasks? |to-?dos? )?(overdue|late)( tasks?| to-?dos?)?$|^(期限切れ|遅れてる|遅れている)(の(やること|タスク))?(は|を見せて)?$/.test(l)) return { t: 'list', v: 'todos', w: 'late' };
  if (/^(what('s| is) due|what do i have to finish) (today|this week)$|^今(日|週)(が|の)?(期限|締め?切り?)(の(やること|タスク|もの))?(は|を見せて)?$/.test(l)) return { t: 'list', v: 'todos', w: /week|週/.test(l) ? 'week' : 'today' };
  if (/^(clear|delete|remove|clean up)( all)?( my| the)? (finished|completed|done)( tasks?| to-?dos?| items?| ones)?$|^(終わった|完了した|済んだ)(やること|タスク|もの)?を?(全部|すべて)?(消して|削除して|片付けて)$/.test(l)) return { t: 'totidy' };
  m = s.match(/^(?:move|postpone|push|reschedule|change) (?:the |my )?(.+?) (?:to|until|till|for) (.+)$/i) || s.match(/^(.+?)(?:を|は|の期限を)、?(.+?)(?:に|へ|まで)(?:変更|移動|延期|変えて|動かして|ずらして)(?:して)?$/); if (m) { const e = entry('x ' + m[2], now); if (e.due && !/\b(mode|volume|brightness|keyboard|colou?r|language)\b|モード|音量|明るさ|キー|色|言語/i.test(m[1])) return { t: 'tomove', q: m[1].trim(), due: e.due, timed: e.timed }; }
  m = s.match(/^(?:star|prioriti[sz]e) (?:the |my )?(.+)$/i) || s.match(/^(?:make|mark) (?:the |my )?(.+?) (?:as )?(?:important|urgent|a priority)$/i) || s.match(/^(.+?)を(?:重要|優先)に(?:して|する)$/); if (m) return { t: 'tostar', q: m[1].trim() };
  return null;
}
