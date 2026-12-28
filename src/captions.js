// Live translation in a small window that stays on top of every other app, also when OneKey is minimized. Hears the sound of the PC (a Teams or Zoom call, a video), the microphone, or both. Speech becomes text on this PC; the translator built into Edge works on this PC too.
import { esc } from './brain.js';
import { openEar } from './ear.js';
const ALL = ['ja', 'en', 'zh', 'ko'], TAG = { ja: 'ja', en: 'en', zh: 'zh-Hant', ko: 'ko' };
const CSS = `*{box-sizing:border-box;margin:0;font-family:"Segoe UI","Yu Gothic UI",Meiryo,sans-serif}html,body{height:100%}body{display:flex;flex-direction:column;background:#070d22;color:#f5f8ff;overflow:hidden;--z:1}
header{display:flex;align-items:center;gap:6px;padding:7px 9px 7px 16px;background:#101a3c;flex:none}header i{width:9px;height:9px;border-radius:50%;background:#ff6a6a;flex:none;box-shadow:0 0 0 calc(var(--v,0)*8px) rgba(255,106,106,.3);transition:box-shadow .2s}header.off i{background:#6b7694}header span{flex:1;margin-left:6px;font-size:12px;color:#b8c5e6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
button,select{height:30px;min-width:32px;border:0;border-radius:15px;padding:0 11px;background:#23305c;color:#fff;font-size:12.5px;font-weight:700;cursor:pointer}button:hover,select:hover{background:#31427c}button:focus-visible,select:focus-visible{outline:2px solid #8fb6ff}select{padding:0 6px}
main{flex:1;overflow-y:auto;padding:8px 14px 12px;scrollbar-width:thin;scrollbar-color:#31427c transparent}p{padding:5px 0;line-height:1.4;overflow-wrap:anywhere}p b{display:block;font-size:calc(19px*var(--z));font-weight:650}p small{display:block;font-size:calc(12.5px*var(--z));color:#9fb0da}p.me b{color:#8ff0c4}p:not(:last-child){opacity:.72}p.none{color:#b8c5e6;font-size:14px;opacity:1}`;
export function createCaptions({ S, L, app, keep, fake, only, redraw }) {
  const { brain } = app, saved = keep('cap') || {}, C = { on: '', src: saved.src || 'pc', from: saved.from || 'auto', to: saved.to || '', ai: !!saved.ai, z: saved.z || 1, lines: [], err: '', need: null, prog: '', way: '' };
  const NAME = { ja: () => L('日本語', 'Japanese'), en: () => L('英語', 'English'), zh: () => L('中国語（台湾）', 'Chinese (Taiwan)'), ko: () => L('韓国語', 'Korean') }, SRC = { pc: () => L('PCの音（会議・動画）', 'PC sound (calls, videos)'), mic: () => L('マイク', 'Microphone'), both: () => L('両方（相手と自分）', 'Both (them and me)') };
  const to = () => C.to || S.lang, save = () => keep('cap', { src: C.src, from: C.from, to: C.to, ai: C.ai, z: C.z });
  let run = 0, box = null, line = null, ear = null, chain = Promise.resolve(), theirs = '';

  /* ---- translating: Edge's own translator first; the connected AI only when the user allowed it ---- */
  const T = window.Translator, made = new Map(), pairOf = (a, b) => ({ sourceLanguage: TAG[a], targetLanguage: TAG[b] });
  const state = async (a, b) => { try { return T ? await T.availability(pairOf(a, b)) : 'unavailable'; } catch { return 'unavailable'; } };
  async function local(a, b) { const k = a + b; if (made.has(k)) return made.get(k); if (await state(a, b) !== 'available') return null; try { const t = await T.create(pairOf(a, b)); made.set(k, t); return t; } catch { return null; } }
  const sources = () => (C.from === 'auto' ? ALL : [C.from]).filter(l => l !== to());
  /** Which language packs are still missing. null = this browser has no translator. */
  async function check() { if (!T) { C.need = null; return; } const n = []; for (const a of sources()) { const s = await state(a, to()); if (s === 'downloadable' || s === 'downloading') n.push(a); } C.need = n; }
  /** All missing packs together, from one click. Lines heard meanwhile are translated when their pack is ready. */
  async function fetchPacks() {
    if (C.prog) return; C.err = ''; const goal = to(), need = [...(C.need || [])], pc = {}; if (!need.length) return;
    const tell = () => { C.prog = need.filter(a => a in pc).map(a => `${NAME[a]()} ${pc[a]}%`).join('　'); const p = document.querySelector('#capprog'); if (p) p.textContent = C.prog; for (const e of [...document.querySelectorAll('#caplines .hold'), ...(doc()?.querySelectorAll('.hold') || [])]) e.textContent = late(); };
    const jobs = need.map(async a => { pc[a] = 0; try { const t = await T.create({ ...pairOf(a, goal), monitor(m) { m.addEventListener('downloadprogress', e => { pc[a] = Math.round(e.loaded * 100); tell(); }); } }); made.set(a + goal, t); delete pc[a]; tell(); again(); } catch (e) { delete pc[a]; C.err = e.name === 'NotAllowedError' ? L('もう一度押すと、残りの言語を入れます。', 'Press again to get the remaining languages.') : L('翻訳機能を入れられませんでした。ネット接続を確認してください。', 'The language pack could not be fetched. Check the internet connection.'); } });
    tell(); redraw(); await Promise.all(jobs); C.prog = ''; await check(); lines(); redraw();
  }
  const late = () => C.prog ? L('翻訳機能を入れています ', 'Getting the language pack ') + C.prog : C.need?.length ? L('OneKeyで「入れる」を押すと訳せます', 'Press “Get it” in OneKey to translate') : L('訳せませんでした', 'Not translated');
  /** Lines that could not be translated get another try. */
  function again() { for (const l of C.lines.slice(-60)) if (l.bad && l.aim) { l.bad = false; chain = chain.then(async () => { const r = await translate(l.text, l.lang, l.aim, s => { l.out = s; lines(); }); if (r) l.out = r; else l.bad = true; lines(); }).catch(() => { l.bad = true; }); } }
  async function translate(text, a, b, show) {
    if (a === b) return ''; const t = await local(a, b); if (t) try { C.way = 'edge'; let out = ''; if (t.translateStreaming) { for await (const x of t.translateStreaming(text)) { out = x.startsWith(out) && out ? x : out + x; show(out); } return out; } return await t.translate(text); } catch { made.delete(a + b); }
    if (C.ai && brain.online()) { C.way = 'ai'; const r = await brain.work('to_' + b, text, show); return r?.text || null; } return null;
  }

  /* ---- the window ---- */
  const doc = () => box?.doc;
  function paint() { const d = doc(); if (!d) return; const h = d.querySelector('header'); h.className = C.on === 'on' ? '' : 'off'; h.querySelector('span').textContent = C.on === 'on' ? `${SRC[C.src]()} → ${NAME[to()]()}` : C.on ? L('準備しています', 'Getting ready') : C.err || L('一時停止中', 'Paused'); d.querySelector('[data-c=run]').textContent = C.on ? L('停止', 'Pause') : L('再開', 'Resume'); d.body.style.setProperty('--z', C.z); lines(); }
  const html = () => C.lines.length ? C.lines.slice(-40).map(l => `<p class="${l.who}">${l.out ? `<small>${esc(l.text)}</small><b>${esc(l.out)}</b>` : `<b>${esc(l.text)}</b>${l.bad ? `<small class="hold">${late()}</small>` : ''}`}</p>`).join('') : `<p class="none">${C.src === 'mic' ? L('話すと、ここに訳が出ます。', 'Speak, and the translation appears here.') : L('会議や動画の声が出ると、ここに訳が出ます。', 'As soon as someone speaks in your call or video, the translation appears here.')}</p>`;
  function lines() { for (const m of [doc()?.querySelector('main'), document.querySelector('#caplines')]) if (m) { const low = m.scrollHeight - m.scrollTop - m.clientHeight < 90; m.innerHTML = html(); if (low) m.scrollTop = 1e7; } }
  function level(v) { doc()?.querySelector('header')?.style.setProperty('--v', Math.min(1, v)); document.querySelector('.capdot')?.style.setProperty('--v', Math.min(1, v)); }
  async function openBox() {
    if (box) return; let d, close; const pip = window.documentPictureInPicture;
    if (pip) try { const w = await pip.requestWindow({ width: 540, height: 270 }); d = w.document; close = () => w.close(); w.addEventListener('pagehide', () => { if (box?.doc === d) { box = null; stop(); } }); } catch (e) { console.warn('pop-up:', e.name); }
    if (!d) { C.err = L('小窓を開けませんでした。この画面には訳が出ます。', 'The pop-up could not open. The translation still appears on this page.'); return; }
    d.title = L('OneKey 字幕', 'OneKey captions'); d.documentElement.lang = S.lang; const st = d.createElement('style'); st.textContent = CSS; d.head.append(st);
    d.body.innerHTML = `<header><i></i><span role="status"></span><select aria-label="${L('訳す言語', 'Translate into')}">${ALL.map(l => `<option value="${l}" ${to() === l ? 'selected' : ''}>${NAME[l]()}</option>`).join('')}</select><button data-c="small" aria-label="${L('文字を小さく', 'Smaller text')}">A−</button><button data-c="big" aria-label="${L('文字を大きく', 'Larger text')}">A+</button><button data-c="run"></button></header><main aria-live="polite"></main>`;
    d.addEventListener('click', e => { const k = e.target.closest('button')?.dataset.c; if (k === 'big' || k === 'small') { C.z = Math.max(.8, Math.min(2.2, C.z * (k === 'big' ? 1.15 : 1 / 1.15))); save(); paint(); } else if (k === 'run') C.on ? pause() : listen(); }); d.querySelector('select').addEventListener('change', e => { C.to = e.target.value; save(); check().then(redraw); paint(); });
    box = { doc: d, close }; paint();
  }

  /* ---- hearing ---- */
  function heard(who, text, lang) {
    const l = { who, text, lang, out: '', at: Date.now() / 1000 }; C.lines.push(l); C.lines = C.lines.slice(-400); if (who === 'them') theirs = lang; lines(); const aim = who === 'me' ? (lang === to() ? (C.from !== 'auto' ? C.from : theirs) : to()) : to(); if (!aim || aim === lang) return; l.aim = aim;
    chain = chain.then(async () => { const r = await translate(text, lang, aim, s => { l.out = s; lines(); }); if (r) l.out = r; else l.bad = true; lines(); }).catch(() => { l.bad = true; });
  }
  const spoken = () => C.from === 'auto' ? ALL : [...new Set([C.from, to()])];
  async function fromPC(my) {
    const ac = new AbortController(); line = ac; const r = await fetch('/sound?l=' + spoken().join(','), { signal: ac.signal }); if (!r.ok) throw Error('sound'); const rd = r.body.getReader(), dec = new TextDecoder(); let rest = '', up; const ready = new Promise((ok, no) => { up = [ok, no]; });
    (async () => { try { for (;;) { const { done, value } = await rd.read(); if (done) break; rest += dec.decode(value, { stream: true }); const a = rest.split('\n'); rest = a.pop(); for (const x of a) { const d = JSON.parse(x); if (d.on) up[0](); else if (d.error) throw Error(d.error); else if ('l' in d) level(d.l * 3); else if (d.text && my === run) heard('them', d.text, d.lang); } } throw Error('end'); } catch (e) { up[1](e); if (my === run && C.on === 'on') { pause(); C.err = L('PCの音が途切れました。「始める」でもう一度つなぎます。', 'The PC sound was cut off. Press Start to connect again.'); paint(); redraw(); } } })(); await Promise.race([ready, new Promise((_, no) => setTimeout(no, 15000, Error('slow')))]);
  }
  async function fromMic(my) { const e = await openEar({ maxMs: 7000, split: true, onLevel: v => { if (C.src === 'mic') level(v); }, onPhrase: async clip => { try { const r = await fetch('/hear?pair=' + spoken().join(','), { method: 'POST', headers: { 'content-type': 'audio/wav' }, body: clip }); if (!r.ok) return; const d = await r.json(); if (my === run && d.text.length > 1) heard(C.src === 'both' ? 'me' : 'them', d.text, d.lang); } catch { /* the next phrase is heard again */ } } }); if (my !== run) return e.stop(); ear = e; }
  function drop() { run++; line?.abort(); line = null; ear?.stop(); ear = null; level(0); }
  async function listen() {
    if (C.on) return true; C.err = ''; C.on = 'wait'; drop(); const my = run; app.voice().rest(); paint(); redraw();
    try { await Promise.all([C.src !== 'mic' && fromPC(my), C.src !== 'pc' && fromMic(my)]); } catch (e) { if (my !== run) return false; drop(); C.on = ''; C.err = e.name === 'NotAllowedError' ? L('マイクが許可されていません。アドレス欄で許可してください。', 'The microphone is blocked. Allow it from the address bar.') : C.src === 'mic' ? L('マイクが見つかりません。', 'No microphone was found.') : L('PCの音を聞けませんでした。スピーカーかヘッドホンがつながっているか確認してください。', 'I could not hear the PC sound. Check that a speaker or headphones are connected.'); paint(); redraw(); return false; }
    if (my !== run) return false; C.on = 'on'; paint(); redraw(); return true;
  }
  function pause() { drop(); C.on = ''; paint(); redraw(); }
  function stop() { const was = C.on || box; pause(); const b = box; box = null; try { b?.close(); } catch { /* already closed */ } redraw(); return !!was; }
  /** From a click, so the browser allows the pop-up window. */
  async function start() { if (fake()) { C.err = only(); redraw(); return false; } C.err = ''; await openBox(); const ok = await listen(); if (ok) check().then(() => { if ((C.need === null || C.need.length) && !(C.ai && brain.online())) redraw(); }); return ok; }
  async function toNotes() { if (!C.lines.length) return null; const d = new Date(), n = await brain.op({ op: 'note', text: L(`字幕の記録 ${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, `Captions, ${d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`) }); for (const l of C.lines) await brain.op({ op: 'line', id: n.id, text: (l.who === 'me' ? L('自分：', 'Me: ') : '') + l.text + (l.out ? ' → ' + l.out : '') }); return n; }

  /* ---- the page ---- */
  const sel = (id, v, a) => `<select data-hold="${id}">${a.map(([k, t]) => `<option value="${k}" ${v === k ? 'selected' : ''}>${t}</option>`).join('')}</select>`, opt = () => Object.keys(NAME).map(k => [k, NAME[k]()]);
  const SAMPLE = () => L([['Let us move the launch to March.', '発売を3月に移しましょう。'], ['Can you send the sample by Friday?', '金曜までに見本を送れますか？']], [['発売を3月に移しましょう。', 'Let us move the launch to March.'], ['金曜までに見本を送れますか？', 'Can you send the sample by Friday?']]).map(([text, out]) => ({ who: 'them', text, out }));
  function view(ex) {
    const packs = ex ? '' : C.prog ? `<p class="fine">${L('翻訳機能を入れています：', 'Getting the language pack: ')}<b id="capprog">${C.prog}</b></p>` : C.need?.length ? `<div class="capneed"><p>${L(`最初に一度だけ、${C.need.map(k => NAME[k]()).join('・')}の翻訳機能（無料）をEdgeに入れます。数分かかります。以後の翻訳はこのPCの中だけで行います。`, `Once only: Edge fetches its free translator for ${C.need.map(k => NAME[k]()).join(', ')}. This takes a few minutes. After that, translating happens on this PC.`)}</p><button class="pri" data-lt="cappack">${L('入れる', 'Get it')}</button></div>` : C.need === null ? `<p class="fine">${L('このブラウザーには翻訳機能がありません。Edgeで開くか、下のスイッチでAIを使ってください。', 'This browser has no translator. Use Edge, or allow the AI below.')}</p>` : '';
    return `<div class="lvrow">${sel('capsrc', C.src, Object.keys(SRC).map(k => [k, SRC[k]()]))}${sel('capfrom', C.from, [['auto', L('言語は自動で判断', 'Detect the language')], ...opt()])}<span aria-hidden="true">→</span>${sel('capto', to(), opt())}</div><button class="pri nstart" data-lt="cap">${C.on === 'on' ? L('終わる', 'Stop') : C.on ? L('準備しています', 'Getting ready') : L('小窓で始める', 'Start in a pop-up')}</button>${C.err && !ex ? `<p class="bad" role="alert">${C.err}</p>` : ''}${packs}
      <div id="caplines" class="caplines">${ex ? SAMPLE().map(l => `<p><small>${esc(l.text)}</small><b>${esc(l.out)}</b></p>`).join('') : html()}</div>${C.lines.length && !ex ? `<div class="nacts"><button data-lt="capsave">${L('議事録に保存', 'Save to notes')}</button><button data-lt="capclear">${L('消す', 'Clear')}</button></div>` : ''}
      <button class="opt" role="switch" aria-checked="${C.ai}" data-lt="capai"><i></i><span>${L('内蔵の翻訳が使えない時は、つないだAIに文字を送って訳す', 'If the built-in translator is missing, send the text to my connected AI')}</span></button><p class="fine">${L('小窓はOneKeyを最小化しても、ほかのアプリの上に出たままです。音は録音しません。会議では、字幕を使うことを参加者に伝えてください。', 'The pop-up stays above other apps, also when OneKey is minimized. No sound is recorded. In a meeting, tell the others that you use captions.')}</p>`;
  }
  const set = (k, v) => { if (k === 'src') C.src = v; else if (k === 'from') C.from = v; else C.to = v; save(); check().then(redraw); if (C.on) { pause(); listen(); } else paint(); };
  addEventListener('pagehide', stop); check();
  return { C, view, set, start, stop, check, fetchPacks, toNotes, heard, translate, get open() { return !!box; }, get doc() { return doc(); }, flip() { C.ai = !C.ai; save(); redraw(); }, clear() { C.lines = []; lines(); redraw(); } };
}
