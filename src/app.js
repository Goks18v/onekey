import { createScene, CHAPTERS } from './scene.js';
import { createVoice } from './voice.js';
import { createKeys } from './keys.js';
import { createBot } from './bot.js';
import { createStudio } from './studio.js';
import { forget } from './face.js';
import { markSvg } from './mark.js';
import { shades } from './person.js';
import { createCloset } from './closet.js';
import { wardrobe, surprise, apply, OUTFITS } from './wardrobe.js';
import { createBrain } from './brain.js';
import { createTwin } from './twin.js';
import { createLive } from './live.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const firstLang = () => { const q = new URLSearchParams(location.search).get('lang'); if (q === 'en' || q === 'ja') return q; try { return localStorage.getItem('onekey.lang') === 'en' ? 'en' : 'ja'; } catch { return 'ja'; } };
const S = { lang: firstLang(), brand: 'velqora', view: 'home', mode: 'balance', limit: 80, rgb: '#2f6bff',
  hw: { win: false, fn: false, cam: true, pad: true, usb: true }, scan: null, chat: [], ask: null, inApp: false };
const L = (ja, en) => S.lang === 'ja' ? ja : en;
const GL = $('#gl');
/* ---- the real PC, when the page is opened with Start OneKey (voice/pc.py) ---- */
S.link = true; S.pc = null; S.chk = null; const real = () => S.link && !!S.pc && !demo.on;
/** An answer that says something did not work: its step is then shown as not done. */
function nope(t) { S.bad = true; return t; }
/** Does something on the PC and tells what Windows answered: { ok, v, was }. null = not connected to the PC. */
async function pcDo(id, v) { if (!S.link || !S.pc || demo.on) return null; try { return await (await fetch('/do', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ act: id, v }) })).json(); } catch { return { ok: false }; } }
async function act(id, v) { if (!S.link || !S.pc || demo.on) return null; try { return (await (await fetch('/do', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ act: id, v }) })).json()).ok; } catch { return false; } }
async function sense() { if (location.protocol.startsWith('http') && S.link && (!document.hidden || tools?.needsPc)) { let d = null; try { const r = await fetch('/pc'); d = r.ok ? await r.json() : null; } catch { /* server closed */ } const was = !!S.pc; S.pc = d; if (was !== !!d) relink(); care(); } setTimeout(sense, 2000); }
// One quiet warning when the battery runs low, and again only after charging
let warned = false; function care() { const p = S.pc; if (!p?.hasBat) return; if (p.ac) warned = false; else if (p.bat <= 20 && !warned && !demo.on && S.inApp) { warned = true; voice.alert(L(`バッテリーの残りが${p.bat}%です。充電器をつないでください。`, `The battery is down to ${p.bat}%. Please plug in the charger.`), L(['外出モード'], ['Travel mode'])); } }
let shownReal = null; function relink() { const r = real(); if (r === shownReal) return; shownReal = r; hist.splice(0, hist.length, ...Array.from({ length: 160 }, () => r ? [S.pc.cpu, S.pc.gpu] : [60, 53])); if (!r) { S.chk = null; X.load = 30; X.gload = 24; X.ram = 12; } if (S.inApp) render(); }
const wait = ms => new Promise(r => setTimeout(r, ms));

const MODES = {
  perf: { n: () => L('性能', 'Performance'), d: () => L('冷却を強めて高速に', 'Cooling up, speed first'), cpu: 82, gpu: 76, load: 78, gload: 88, rpm: 4800, ram: 21.4 },
  balance: { n: () => L('バランス', 'Balanced'), d: () => L('普段使いの標準設定', 'The everyday default'), cpu: 64, gpu: 57, load: 41, gload: 34, rpm: 3100, ram: 14.2 },
  quiet: { n: () => L('静音', 'Quiet'), d: () => L('ファンを抑えて静かに使う', 'Slower fans, less noise'), cpu: 52, gpu: 46, load: 17, gload: 9, rpm: 1600, ram: 11.8 },
};
const HW = [
  ['win', () => L('Winキーロック', 'Win key lock')], ['fn', () => L('Fnロック', 'Fn lock')], ['cam', () => L('カメラ', 'Camera')],
  ['pad', () => L('タッチパッド', 'Touchpad')], ['usb', () => L('USB充電', 'USB charging')],
];
const actName = id => keys.name(id);
const VIEWS = [
  ['home', () => L('コントロール', 'Control'), 'M4 14a8 8 0 1 1 16 0M12 14l4-5M4 18h16'],
  ['brain', () => L('マイブレイン', 'My Brain'), 'M12 5a3 3 0 0 0-5.500 1.500A3.500 3.500 0 0 0 5 13a3.500 3.500 0 0 0 7 4.500zM12 5a3 3 0 0 1 5.500 1.500A3.500 3.500 0 0 1 19 13a3.500 3.500 0 0 1-7 4.500zM12 5v14'],
  ['twin', () => L('マイツイン', 'My twin'), 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20a6.500 6.500 0 0 1 13 0M15.500 4.300a3.500 3.500 0 0 1 0 6.400M18 14a6.500 6.500 0 0 1 3.500 6'],
  ['live', () => L('ライブツール', 'Live tools'), 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM6.500 6.500a8 8 0 0 0 0 11M17.500 6.500a8 8 0 0 1 0 11M4 4a11.500 11.500 0 0 0 0 16M20 4a11.500 11.500 0 0 1 0 16'],
  ['key', () => L('キー設定', 'Key setup'), 'M5 5h14v14H5zM12 9v6'],
  ['fix', () => L('診断', 'Diagnose'), 'M3 12h4l3-7 4 14 3-7h4'],
  ['ai', () => L('AIアシスタント', 'AI assistant'), 'M4 5h16v11H11l-5 4v-4H4zM9 10.500h6'],
  ['plan', () => L('ロードマップ', 'Roadmap'), 'M4 6h9M4 12h13M4 18h6'],
];
const ic = d => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ICON = { bright: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M5 19l1.500-1.500M17.500 6.500L19 5', vol: 'M4 10v4h4l5 4V6L8 10zM16.500 9a4 4 0 0 1 0 6', note: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7', glass: 'M2 8h20M3 8c0 5 2 8 5 8s3-3 3-7M21 8c0 5-2 8-5 8s-3-3-3-7', scan: 'M3 12h4l3-7 4 14 3-7h4', me: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21c0-4 3.500-6.500 8-6.500s8 2.500 8 6.500', rgb: 'M3 7h18v10H3zM7 11h.01M12 11h.01M17 11h.01M8 14h8', temp: 'M10 14V5a2 2 0 1 1 4 0v9a4 4 0 1 1-4 0z', perf: 'M13 3L5 14h6l-1 7 8-11h-6z', balance: 'M12 4v16M5 8h14M5 8l-2.500 6h5zM19 8l-2.500 6h5zM8 20h8', quiet: 'M19 14.500A7.500 7.500 0 0 1 9.500 5 7.500 7.500 0 1 0 19 14.500z',
  win: 'M4 5.500l7-1v7H4zM13 4.200L20 3v8.500h-7zM4 13.500h7v7l-7-1zM13 13.500h7V21l-7-1.200z', fn: 'M9 20V8a4 4 0 0 1 4-4M6 11h6M14 20v-9M14 14a3 3 0 0 1 6 0v6', cam: 'M3 7h12v10H3zM15 11l6-3v8l-6-3', pad: 'M4 5h16v14H4zM4 15h16M12 15v4', usb: 'M12 21V4M9 7l3-4 3 4M12 17l-5-3v-3M12 14l5-3V8',
  open: 'M4 5h16v14H4zM4 9h16', mode: 'M5 8h11l-3-3M19 16H8l3 3', browser: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', shot: 'M7 3v14h14M3 7h14v14', lock: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3' };
const tag = (c, ja, en) => `<span class="tag ${c}">${L(ja, en)}</span>`;
const P0 = () => tag('p0', 'デモ', 'Demo'), P1 = () => tag('p1', 'デモ', 'Demo'), LATER = () => tag('later', '構想', 'Concept');

/* ---------- views ---------- */
const gauge = (id, name, max) => `<div class="gauge"><svg viewBox="0 0 120 92"><path class="trk" d="M18 82A50 50 0 1 1 102 82" pathLength="100"/><path class="val" id="g-${id}" d="M18 82A50 50 0 1 1 102 82" pathLength="100" data-max="${max}"/></svg><b><i id="v-${id}">0</i></b><span>${name}</span></div>`;

const blades = Array.from({ length: 11 }, (_, i) => `<path transform="rotate(${i * 360 / 11})" d="M0-20C16-32 20-52 8-68C-2-56-8-38 0-20Z"/>`).join('');
const fan = (x, id) => `<g transform="translate(${x} 160)"><circle r="82" class="fanbed"/><circle r="82" class="fanring" id="ring${id}"/><g id="fan${id}" class="blades">${blades}</g><circle r="19" class="hub"/></g>`;
const cooling = () => `<svg class="cooling" viewBox="0 0 800 320" role="img" aria-label="${L('冷却システムの動き', 'Cooling system in motion')}">
  <g class="pipes"><path d="M130 70C250 26 550 26 670 70"/><path d="M130 250C250 294 550 294 670 250"/><path d="M212 160H588"/></g>
  <g class="flow" id="flow"><path d="M130 70C250 26 550 26 670 70"/><path d="M130 250C250 294 550 294 670 250"/><path d="M212 160H588"/></g>
  <g id="air"></g>${fan(130, 'A')}${fan(670, 'B')}
  <g><rect id="chipC" x="262" y="98" width="124" height="124" rx="14"/><text x="324" y="146" class="ct">CPU</text><text x="324" y="190" class="cv" id="cC"></text></g>
  <g><rect id="chipG" x="414" y="98" width="124" height="124" rx="14"/><text x="476" y="146" class="ct">GPU</text><text x="476" y="190" class="cv" id="cG"></text></g></svg>`;

const V = {
  home: () => `<div class="home">
    <section class="stage bare">${scene ? '<div class="slot" id="slot"></div>' : cooling()}<div class="now"><b id="mname">${MODES[S.mode].n()}</b><p class="rpm"><b id="v-rpm">0</b><span>RPM${real() ? L('（デモ値）', ' (demo value)') : ''}</span></p></div></section>
    <section class="modes" role="radiogroup" aria-label="${L('動作モード', 'Operating mode')}">
      <div class="mrow"><i class="slab" style="--i:${Object.keys(MODES).indexOf(S.mode)}"></i>${Object.entries(MODES).map(([k, m]) => `<button role="radio" aria-checked="${S.mode === k}" data-mode="${k}">${ic(ICON[k])}<b>${m.n()}</b><span>${m.d()}</span></button>`).join('')}</div>
    </section>
    <section class="stats"><header><h2>${L('PCの状態', 'PC status')}</h2>${real() ? `<span class="tag live">${L('このPCの実測値', 'Live from this PC')}</span>` : P0()}</header>
      <div class="gauges">${gauge('load', L('CPU使用率 %', 'CPU load %'), 100)}${gauge('gload', L('GPU使用率 %', 'GPU load %'), 100)}${gauge('ram', L('RAM使用量 GB', 'RAM used GB'), real() ? S.pc.ramMax : 32)}</div>
      <canvas id="spark" height="90"></canvas><p class="key"><i class="c1"></i>${real() ? L('CPU使用率', 'CPU load') : L('CPU温度', 'CPU temp')}<i class="c2"></i>${real() ? L('GPU使用率', 'GPU load') : L('GPU温度', 'GPU temp')}${real() && S.pc.hasBat ? '<b id="v-bat"></b>' : ''}</p></section>
    <section class="hw"><header><h2>${L('ハードウェア切替', 'Hardware switches')}</h2>${P0()}</header>
      <div>${HW.map(([k, n]) => `<button role="switch" aria-checked="${S.hw[k]}" data-hw="${k}">${ic(ICON[k])}<i></i><span>${n()}</span></button>`).join('')}</div></section>
    <section class="extra"><header><h2>${L('充電上限とライティング', 'Charge limit and lighting')}</h2>${P1()}</header>
      <div class="ex"><div class="batt"><i id="bfill" style="width:${S.limit}%"></i><b id="blim">${S.limit}%</b></div>
      <input type="range" id="limit" min="60" max="100" step="5" value="${S.limit}" style="--p:${(S.limit - 60) * 2.5}%" aria-label="${L('充電上限', 'Charge limit')}">
      <div class="sw">${['#2f6bff', '#dade1a', '#ff3355', '#00c2d1', '#ffffff'].map(c => `<button data-rgb="${c}" style="--c:${c}" aria-pressed="${S.rgb === c}" aria-label="${L('キーボードの色', 'Keyboard colour')} ${c}"></button>`).join('')}</div></div></section>
  </div>`,

  key: () => keys.view(`<button class="${scene ? 'key3d' : 'bigkey'}" id="tryKey" aria-label="${L('OneKeyを試す', 'Try OneKey')}">${scene ? '<div class="slot" id="slot"></div></button>' : `<i></i><i></i><span>${markSvg('kmark')}</span></button>`}`),

  fix: () => `<div class="fix"><section class="scan bare"><div class="slot" id="slot"></div><b id="pct" class="num">${S.scan === null ? '' : Math.round(Math.min(S.scan, 6) / 6 * 100) + '%'}</b>
      <button class="pri" id="scan">${S.scan === null ? L('PCを診断する', 'Check this PC') : S.scan < 6 ? L('診断中', 'Checking') : L('もう一度診断する', 'Check again')}</button></section>
    <section class="parts"><header><h2>${L('PCの健康診断と修復ガイド', 'Health check and guided fixes')}</h2>${LATER()}</header>
      <ul>${[L('CPU・メモリ', 'CPU and memory'), L('ストレージ', 'Storage'), L('バッテリー', 'Battery'), L('冷却ファン', 'Cooling fans'), L('ネットワーク', 'Network'), L('ドライバー', 'Drivers')].map((n, i) => { const s = S.scan === null || S.scan < i ? '' : S.scan === i ? 'now' : S.chk ? checks()[i][0] : i === 3 && !S.fixed ? 'warn' : 'good'; return `<li class="${s}"><i></i><b>${n}</b><span>${S.chk && s && s !== 'now' ? checks()[i][1] : s === 'good' ? L('正常', 'Good') : s === 'now' ? L('確認中', 'Checking') : s === 'warn' ? L('吸気口の清掃をおすすめ', 'Clean the air intake') : L('未確認', 'Not checked')}</span></li>`; }).join('')}</ul>
      ${S.scan >= 6 && !S.fixed && !S.chk ? `<div class="guide"><b>${L('修復ガイド', 'Guided fix')}</b><p>${L('電源を切り、底面の吸気口のほこりを取り除いてください。終わったら再確認します。', 'Turn the PC off and clear dust from the intake underneath. Then we check again.')}</p><button class="pri" id="fixed">${L('清掃しました', 'Done cleaning')}</button></div>` : ''}</section></div>`,

  ai: () => `<div class="ai"><section class="chat"><header><h2>${L('押す。頼む。終わる。', 'Press. Ask. Done.')}</h2>${LATER()}</header>
      <div class="log" id="log">${S.chat.length || S.ask ? '' : `<p class="tryt">${L('話しかけるか、押して試してください', 'Say one of these, or press it')}</p><div class="try">${TRY().map(([i, t]) => `<button data-say="${t}">${ic(ICON[i])}<span>${t}</span></button>`).join('')}</div>`}${S.chat.map(m => `<div class="msg ${m.who}">${m.html()}</div>`).join('')}${S.ask ? `<div class="msg bot ask"><p>${S.ask.q()}</p><button class="pri" id="yes">${L('変更する', 'Apply')}</button><button id="no">${L('やめる', 'Cancel')}</button></div>` : ''}</div>
      <div class="chips">${REQ.map((r, i) => `<button data-req="${i}">${r.t()}</button>`).join('')}</div></section>
    <section class="orbw bare"><div id="botslot">${bot?.fig ? '' : '<i></i><i></i>'}</div><div class="mine"><b>${bot?.own?.name ? bot.own.name.replace(/[<&]/g, '') : L('あなたのアシスタント', 'Your assistant')}</b><p><button class="make main" id="dress">${ic('M9 3l3 2.500L15 3l6 3.500-2.500 4.500-2-1V21h-9V10l-2 1L3 6.500z')}${L('着替える', 'Dressing room')}</button><button class="make" id="make">${ic('M4 8h3l2-3h6l2 3h3v11H4zM12 9.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7')}${bot?.own ? L('作り直す', 'Make again') : L('自分の顔で作る', 'Use my face')}</button>${bot?.own ? `<button class="make" id="unmake">${L('削除', 'Delete')}</button>` : ''}</p></div><ol class="flow3">${[[L('理解', 'Understand'), 1], [L('提案', 'Propose'), 2], [L('変更前に確認', 'Ask first'), 3], [L('実行', 'Act'), 4]].map(([n, k]) => `<li class="${(S.step || 0) >= k ? 'on' : ''}">${n}</li>`).join('')}</ol></section></div>`,

  brain: () => brain.view(),
  twin: () => twin.view(),
  live: () => tools.view(),

  plan: () => { const f = (a, c) => a.map(n => `<li class="${c}"><span>${n}</span></li>`).join('');
    return `<div class="plan"><section><header><h2>${L('できることと、これから', 'What it does, and what comes next')}</h2></header>
      <ul class="caps">${f([L('動作モード', 'Modes'), L('PC状態監視', 'PC status'), L('キー設定', 'Key setup'), L('音声操作', 'Voice'), L('マイブレイン', 'My Brain'), L('マイツイン', 'My twin')], 'a')}${f([L('ファン制御', 'Fan control'), L('充電上限', 'Charge limit'), 'RGB', L('マイクノイズ低減', 'Mic noise'), L('モード自動切替', 'Auto mode'), L('Wi-Fi情報', 'Wi-Fi info')], 'b')}</ul></section>
      <section class="road"><ol>${[[L('コントロール', 'Control'), L('モードと状態をひとつの画面に', 'Modes and status on one screen')], [L('診断', 'Diagnose'), L('健康診断と修復ガイド', 'Health check, guided fixes')], [L('AIアシスタント', 'AI assistant'), L('頼むだけでPCが動く', 'Ask, and the PC acts')]].map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join('')}</ol></section></div>`; },
};

const TRY = () => L([['quiet', '静音モードにして'], ['perf', '性能モードにして'], ['temp', 'PCの状態は？'], ['scan', 'おはよう'], ['bright', '画面を明るくして'], ['vol', '音量を下げて'], ['note', 'メモ帳を開いて'], ['shot', 'スクリーンショットを撮って'], ['scan', 'PCを診断して'], ['rgb', 'キーボードを赤にして'], ['me', 'スーツを着て'], ['glass', '踊って']],
  [['quiet', 'Quiet mode'], ['perf', 'Performance mode'], ['temp', 'How is my PC?'], ['scan', 'Good morning'], ['bright', 'Make the screen brighter'], ['vol', 'Volume down'], ['note', 'Open Notepad'], ['shot', 'Take a screenshot'], ['scan', 'Check my PC'], ['rgb', 'Make the keyboard red'], ['me', 'Wear a suit'], ['glass', 'Dance']]);

/* ---------- AI scenarios (scripted) ---------- */
const REQ = [
  { t: () => L('会議中なので静かにして', "I'm in a meeting, keep it quiet"), a: () => L('ファンの音を抑えるには、静音モードが合っています。', 'Quiet mode will bring the fan noise down.'), q: () => L('動作モードを「静音」に変更しますか？', 'Switch the operating mode to Quiet?'), go: () => setMode('quiet'), done: () => L('静音モードに変更しました。', 'Switched to Quiet mode.') },
  { t: () => L('これから重いゲームを遊ぶ', "I'm about to play a heavy game"), a: () => L('性能モードと、誤操作を防ぐWinキーロックを提案します。', 'I suggest Performance mode, plus Win key lock to avoid slips.'), q: () => L('2つの設定をまとめて変更しますか？', 'Apply both settings?'), go: () => { setMode('perf'); S.hw.win = true; }, done: () => L('性能モードとWinキーロックをオンにしました。', 'Performance mode and Win key lock are on.') },
  { t: () => L('バッテリーを長持ちさせたい', 'Make my battery last for years'), a: () => L('充電を80%で止めると、バッテリーの負担を減らせます。', 'Stopping at 80% puts less strain on the battery.'), q: () => L('充電上限を80%に設定しますか？', 'Set the charge limit to 80%?'), go: () => { S.limit = 80; }, done: () => L('充電上限を80%に設定しました。', 'Charge limit set to 80%.') },
];
let chatRun = 0;
async function ask(i, said) {
  const r = said ? { ...REQ[i], t: () => said.replace(/[<&]/g, '') } : REQ[i], run = ++chatRun; S.ask = null; S.busy = true; S.step = 1; bot.set('thinking');
  S.chat = [{ who: 'me', html: r.t }, { who: 'bot', html: () => '<span class="dots"><i></i><i></i><i></i></span>' }]; render();
  await wait(1100); if (run !== chatRun) return;
  S.chat[1] = { who: 'bot', html: r.a }; S.step = 2; render();
  await wait(900); if (run !== chatRun) return;
  S.ask = r; S.step = 3; S.busy = false; bot.set('notify'); render();
}
function answer(ok) {
  const r = S.ask; if (!r) return; S.ask = null;
  if (ok) { r.go(); S.step = 4; bot.set('success'); } else S.step = 0;
  S.chat.push({ who: 'bot', html: ok ? r.done : () => L('変更せずに終了しました。', 'Nothing was changed.') }); render();
}

/* ---------- actions ---------- */
function setMode(m) { const h = $('#mname'); if (h && m !== S.mode) { h.textContent = MODES[m].n(); h.classList.remove('sw'); void h.offsetWidth; h.classList.add('sw'); } S.mode = m; scene?.op(m); document.body.dataset.mode = m; $$('[data-mode][role=radio]').forEach(b => b.setAttribute('aria-checked', b.dataset.mode === m)); const s = $('.slab'); if (s) s.style.setProperty('--i', Object.keys(MODES).indexOf(m)); }
let toastT; function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2400); }
let scanRun = 0;
// Real results for the six lines: [state, text]
const checks = () => { const c = S.chk, p = S.pc || c.pc, low = c.diskFree < c.diskMax * .1; return [[p.ram > p.ramMax * .9 ? 'warn' : 'good', L(`CPU ${p.cpu}%・メモリ ${p.ram}/${p.ramMax}GB`, `CPU ${p.cpu}%, memory ${p.ram}/${p.ramMax} GB`)], [low ? 'warn' : 'good', L(`空き ${c.diskFree}GB / ${c.diskMax}GB`, `${c.diskFree} of ${c.diskMax} GB free`)], [p.hasBat && p.bat < 20 && !p.ac ? 'warn' : 'good', p.hasBat ? L(`残量 ${p.bat}%`, `${p.bat}% left`) : L('電源で動作中', 'On mains power')], ['na', L('メーカーAPIが必要', 'Needs the maker’s API')], [c.net ? 'good' : 'warn', c.net ? L('接続中', 'Connected') : L('未接続', 'Not connected')], [c.badDev ? 'warn' : 'good', c.badDev ? L(`確認が必要 ${c.badDev}件`, `${c.badDev} to look at`) : L('問題なし', 'No problems')]]; };
async function scan() { const run = ++scanRun; S.fixed = false; S.chk = null; if (real()) { S.scan = 0; scene?.scan(true); if (S.view === 'fix') render(); try { const r = await fetch('/check'); if (r.ok) S.chk = { ...await r.json(), pc: S.pc }; } catch { /* shows the demo result */ } if (run !== scanRun) return; } scene?.scan(true); for (let i = 0; i <= 6; i++) { S.scan = i; if (i === 6) scene?.scan(false); if (S.view === 'fix') render(); await wait(620); if (run !== scanRun) return; } }
const runKey = (g, real) => keys.run(g, real);
const keys = createKeys({ S, L, demo: { get on() { return demo.on; } }, app: { toast, act, render, go, say: t => voice.handle(t), talk: () => { go('brain'); if (voice.V.state !== 'listening') voice.talk(); }, recording: () => brain.recording, reload: () => brain.load(),
  tap() { scene?.tap(); const k = $('#tryKey'); if (k && !scene) { k.classList.remove('hit'); void k.offsetWidth; k.classList.add('hit'); } }, nextMode() { const o = Object.keys(MODES); setMode(o[(o.indexOf(S.mode) + 1) % 3]); toast(L('動作モード：', 'Mode: ') + MODES[S.mode].n()); } } });
function go(v) { if (S.ask?.wipe) S.ask = null; if (v !== 'twin') twin.stop(); if (v !== 'live') tools.left(); S.view = v; render(true); if (v === 'brain') brain.enterView(); }
let scene = null, voice = null, brain = null, twin = null, tools = null;
function setLimit(v) { S.limit = v; const i = $('#limit'); if (i) { i.value = v; i.style.setProperty('--p', (v - 60) * 2.5 + '%'); $('#bfill').style.width = v + '%'; $('#blim').textContent = v + '%'; } }
function setColor(c) { S.rgb = c; scene?.setColor(c); $$('[data-rgb]').forEach(x => x.setAttribute('aria-pressed', x.dataset.rgb === c)); }
function enter() { if (S.inApp || S.entering) return Promise.resolve(); S.entering = true; film.stop(); $('#hero').classList.add('go');
  return new Promise(r => { const f = () => { S.entering = false; S.inApp = true; document.body.classList.add('in'); S.view = 'home'; render(true); r(); }; scene ? scene.press(f) : setTimeout(f, 700); }); }
function leave(ch = CHAPTERS - 1) { S.inApp = false; document.body.classList.remove('in'); $('#hero').classList.remove('go'); $('#film').scrollTop = ch * innerHeight; scene?.progress(ch); place(); }
// One 3D picture runs behind everything. Each page tells it what to show and which area is free; the bot takes its place too
const SHOT = { home: 'cool', key: 'key', fix: 'fix' }; let bot, studio, closet, flyFrom = null;
function place() {
  if (scene) { scene.mode(S.inApp ? SHOT[S.view] || 'amb' : 'film', S.inApp ? $('#slot')?.getBoundingClientRect() : null); }
  if (!bot) return; const wide = innerWidth > 900, big = S.inApp && wide && $('#botslot')?.getBoundingClientRect(), rail = S.inApp && $('#rail')?.getBoundingClientRect(), fit = (r, max) => { const asp = bot.aspect, w = Math.round(Math.min(max, r.width, r.height / asp)); return { x: Math.round(r.x + (r.width - w) / 2), y: Math.round(r.y + r.height - w * asp), w }; };
  const room = twin?.slot || closet?.open && closet.slot, near = twin?.live && !room; /* the camera copy is shown as a close-up */ bot.whole(!!(room || big?.width && !near)); if (bot.fig && (room || big?.width && !near)) { const r = room || big, h = Math.min(r.height, 900), w = Math.min(r.width, Math.round(h / (room ? 1.15 : 1.35))); const from = flyFrom; flyFrom = null; return bot.seat({ x: Math.round(r.x + (r.width - w) / 2), y: Math.round(r.y + r.height - h), w, h }, from); }
  const from = flyFrom; flyFrom = null; bot.seat(big?.width ? fit(big, near ? 460 : 330) : rail?.width ? fit(rail, 176) : (w => ({ x: wide ? innerWidth - Math.max(innerWidth * .06, 24) - w : 8, y: innerHeight - w * bot.aspect - (wide ? 14 : 6), w }))(!wide ? 52 : innerWidth >= 1700 ? 92 : 68), from);
}

/* ---------- film: scroll drives the camera ---------- */
const film = { run: 0, el: $('#film'),
  stop() { this.run++; },
  get at() { return Math.round(this.el.scrollTop / innerHeight); },
  to(i, ms = 2200) { const run = ++this.run, a = this.el.scrollTop, b = Math.max(0, Math.min(CHAPTERS - 1, i)) * innerHeight, t0 = performance.now(); if (matchMedia('(prefers-reduced-motion: reduce)').matches) ms = 1;
    const f = n => { if (run !== this.run) return; const k = Math.min(1, (n - t0) / ms); this.el.scrollTop = a + (b - a) * (k * k * (3 - 2 * k)); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); } };
film.el.addEventListener('scroll', () => scene?.progress(film.el.scrollTop / innerHeight));
for (const ev of ['wheel', 'touchstart']) film.el.addEventListener(ev, () => { film.stop(); if (demo.on) demo.stop(); }, { passive: true });
$('#dots').innerHTML = Array.from({ length: CHAPTERS }, (_, i) => `<button data-ch="${i}" aria-label="${i + 1} / ${CHAPTERS}"></button>`).join('');
function filmFrame(p) {
  $$('.cap').forEach((c, i) => { const d = p - i, o = Math.max(0, 1 - Math.abs(d) * 3.2); c.style.opacity = o; c.style.transform = `translateY(calc(-50% - ${d * 90}px))`; c.style.filter = o < .98 ? `blur(${((1 - o) * 9).toFixed(1)}px)` : ''; c.style.visibility = o > .02 ? 'visible' : 'hidden'; });
  $$('#dots button').forEach((b, i) => b.setAttribute('aria-current', Math.round(p) === i)); $('#hint').style.opacity = Math.max(0, 1 - p * 4);
  const o = Math.max(0, 1 - Math.abs(p - 3) * 5); $('#marks').style.opacity = S.entering ? 0 : o; if (o) $$('#marks p').forEach(m => { const [x, y] = scene.at(m.dataset.at); m.style.transform = `translate(${x}px,${y}px)`; });
}

/* ---------- render ---------- */
// A Japanese word being converted must not lose its box: the redraw waits until it is done
let composing = false, waiting = false;
document.addEventListener('compositionstart', () => { composing = true; });
document.addEventListener('compositionend', () => { composing = false; if (waiting) setTimeout(() => { if (waiting && !composing) render(); }, 0); });
function render(anim) {
  if (composing && !anim) { waiting = true; return; } waiting = composing = false;
  document.documentElement.lang = S.lang; document.body.dataset.brand = S.brand; document.body.dataset.view = S.view; document.body.dataset.mode = S.mode;
  $$('[data-ja]').forEach(e => { e.textContent = e.dataset[S.lang]; });
  $('#link').classList.toggle('on', real()); $('#link').setAttribute('aria-pressed', real()); $('#link span').textContent = real() ? L('PC連動中', 'Live PC') : L('デモ値', 'Demo values'); if (real()) $('#app>footer span').textContent = L('「実測値」のほかの数値と、動作モードなどの制御はシミュレーションです。', 'Mode, fan and switch controls are simulated; readings marked live are real.');
  $('#lang').textContent = S.lang === 'ja' ? 'English' : '日本語';
  $$('[data-brand-set]').forEach(b => b.setAttribute('aria-pressed', b.dataset.brandSet === S.brand));
  const nav = $('#nav'); if (nav.dataset.l !== S.lang) { nav.dataset.l = S.lang; nav.innerHTML = '<i></i>' + VIEWS.map(([k, n, d]) => `<button data-view="${k}"><svg viewBox="0 0 24 24"><path d="${d}"/></svg><span>${n()}</span></button>`).join('') + '<div id="rail"></div>'; }
  nav.style.setProperty('--n', VIEWS.findIndex(v => v[0] === S.view)); $$('#nav button').forEach(b => b.dataset.view === S.view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  const m = $('#main'), at = document.activeElement, box = at?.matches('input,textarea') && m.contains(at) ? at : null, focus = at?.id ? '#' + CSS.escape(at.id) : box?.dataset.hold ? `#main [data-hold="${box.dataset.hold}"]` : '', mark = box && [box.selectionStart, box.selectionEnd, box.scrollTop], own = at?.id === 'keysay' ? at.value : null, kept = [$('#aikeyv')?.value, $('.mind .body')?.scrollTop]; m.innerHTML = V[S.view](); if (kept[0] && $('#aikeyv') && !brain.B.clear) $('#aikeyv').value = kept[0]; if (kept[1] && !anim && $('.mind .body')) $('.mind .body').scrollTop = kept[1]; m.classList.toggle('enter', !!anim);
  const again = focus && $(focus); // the cursor stays where it was, so a redraw never interrupts typing
  if (again) { if (own !== null) again.value = own; again.focus({ preventScroll: true }); if (mark && mark[0] !== null) try { again.setSelectionRange(mark[0], mark[1]); again.scrollTop = mark[2]; } catch { /* not a text box */ } }
  const log = $('#log'); if (log) log.scrollTop = 1e6;
  try { localStorage.setItem('onekey.lang', S.lang); } catch { /* private window */ }
  voice?.paint();
  document.title = L('OneKey プロトタイプ', 'OneKey prototype'); $('#lang2').textContent = $('#lang').textContent; place();
  if ($('#air')) $('#air').innerHTML = Array.from({ length: 40 }, () => '<circle r="2.600"/>').join('');
}

document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (e.isTrusted && demo.on && b.id !== 'demo') demo.stop();
  const d = b.dataset;
  if (d.ch) film.to(+d.ch);
  else if (d.view) go(d.view);
  else if (d.mode) setMode(d.mode);
  else if (d.hw) { S.hw[d.hw] = !S.hw[d.hw]; b.setAttribute('aria-checked', S.hw[d.hw]); }
  else if (d.rgb) { setColor(d.rgb); }
  else if (d.act) keys.pick(d.act);
  else if (b.id === 'link') { S.link = !S.link; if (!S.link) S.pc = null; shownReal = null; relink(); render(); toast(S.link ? L('このPCと連動します', 'Linked to this PC') : L('デモ値で表示します', 'Showing demo values')); }
  else if (d.say) voice.handle(d.say);
  else if (d.req) ask(+d.req);
  else if (d.brandSet) { S.brand = d.brandSet; render(); }
  else ({ pressKey: enter, pressKey2: enter, back: () => leave(), lang2: () => $('#lang').click(), lang: () => { S.lang = S.lang === 'ja' ? 'en' : 'ja'; render(); }, demo: () => demo.on ? demo.stop() : demo.start(), demo2: () => demo.start(), demo3: () => demo.start(),
    resetKey: () => keys.reset(),
    dress: () => closet.show(), make: () => studio.open(), unmake: () => { forget(); bot.wear(null); toast(L('削除しました', 'Deleted')); }, scan, fixed: () => { S.fixed = true; render(); }, yes: () => answer(true), no: () => answer(false) })[b.id]?.();
});
// A soft light follows the pointer along the edge of each panel
addEventListener('pointermove', e => { const z = innerWidth >= 1700 ? 1.28 : 1; for (const p of $$('#main section:not(.bare)')) { const r = p.getBoundingClientRect(); p.style.setProperty('--x', (e.clientX - r.x) / z + 'px'); p.style.setProperty('--y', (e.clientY - r.y) / z + 'px'); } }, { passive: true });
document.addEventListener('input', e => { if (e.target.id === 'limit') { setLimit(+e.target.value); } });
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.isComposing) return;
  if (e.target.closest?.('input,textarea,select')) { if (e.key === 'Escape') e.target.blur(); return; } // typing is never a shortcut
  if (document.body.classList.contains('studio') || closet.open) return;
  const k = e.key.toLowerCase();
  if (k === 'escape') demo.stop();
  else if (S.inApp) return; // inside the app letters and numbers only type: no one-key shortcuts
  else if (!S.inApp && ['arrowdown', 'arrowright', 'pagedown', ' '].includes(k) && document.activeElement.tagName !== 'BUTTON') { e.preventDefault(); demo.stop(); film.at >= CHAPTERS - 1 ? enter() : film.to(film.at + 1); }
  else if (!S.inApp && ['arrowup', 'arrowleft', 'pageup'].includes(k)) { e.preventDefault(); demo.stop(); film.to(film.at - 1); }
  else if (k === 'o') { e.preventDefault(); demo.stop(); enter(); }
});

/* ---------- guided demo ---------- */
const demo = { on: false, run: 0,
  stop() { if (!this.on) return; film.stop(); this.on = false; keys.demo(false); this.run++; document.body.classList.remove('demo'); },
  async start() {
    voice?.hush(); const run = ++this.run; this.on = true; keys.demo(true); document.body.classList.add('demo');
    const say = (ja, en) => { const c = $('#cap'); c.dataset.ja = ja; c.dataset.en = en; c.textContent = L(ja, en); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); };
    const step = async (ms, f) => { if (run !== this.run) throw 0; f?.(); await wait(ms); if (run !== this.run) throw 0; };
    const click = s => { const b = $(s); if (b) { b.classList.add('tap'); setTimeout(() => b.classList.remove('tap'), 500); b.click(); } };
    try {
      Object.assign(S, { mode: 'balance', scan: null, fixed: false, chat: [], ask: null, step: 0, busy: false }); Object.assign(S.hw, { win: false, fn: false, cam: true, pad: true, usb: true }); chatRun++; scanRun++;
      if (scene) { const was = S.inApp; if (was) leave(0); else film.to(0, 900); await step(was ? 3200 : film.at ? 2600 : 1600);
        for (const ms of [4300, 4300, 5200, 4300, 3300]) await step(ms, () => film.to(film.at + 1, 2400)); } // without 3D there is no film to show
      await enter(); say('動作モードを切り替えると、冷却と温度が変わります。', 'Change the mode and cooling and heat respond.'); await step(1800);
      await step(3800, () => click('[data-mode=perf]')); await step(3600, () => click('[data-mode=quiet]')); await step(1200, () => click('[data-mode=balance]'));
      say('カメラやタッチパッドも、同じ画面で切り替えられます。', 'Camera, touchpad and more switch from the same screen.'); await step(900, () => click('[data-hw=cam]')); await step(1500, () => click('[data-hw=win]'));
      say('キーの役割は、お客様が自由に選べます。', 'Customers choose what the key does.'); await step(1600, () => click('[data-view=key]')); await step(1100, () => click('[data-act=mode]')); await step(1200); await step(2000, () => click('#tryKey'));
      say('予定も記憶も、あなた専用の頭脳がひとつに。', 'Memory, tasks and reminders in one personal brain.'); await step(4600, () => click('[data-view=brain]')); await step(2600, () => click('[data-tab=memory]'));
      say('話し方も声も表情も学ぶ、もうひとりのあなた。', 'A twin that learns how you write, sound and move.'); await step(3200, () => click('[data-view=twin]')); await step(2600, () => click('.twin [data-k=write]'));
      say('画面を読み、通訳し、手だけで動く。', 'It reads your screen, interprets, and follows your hands.'); await step(3000, () => click('[data-view=live]')); await step(2800, () => click('.tools [data-k=cap]')); await step(2600, () => click('.tools [data-k=hands]'));
      say('次の段階では、PCの不調を見つけて直し方を案内します。', 'Next, it finds problems and guides the fix.'); await step(1000, () => click('[data-view=fix]')); await step(6200, () => click('#scan'));
      say('将来は、頼むだけ。変更の前に必ず確認します。', 'Later, just ask. It always confirms before a change.'); await step(1000, () => click('[data-view=ai]')); bot.act('hello', 2400); await step(3900, () => click('[data-req="1"]')); await step(2600, () => click('#yes'));
      say('できることは、これからも増えていきます。', 'And there is more to come.'); await step(5200, () => click('[data-view=plan]'));
      this.stop();
    } catch { /* stopped by the presenter */ }
  } };

/* ---------- live simulation ---------- */
const X = { cpu: 60, gpu: 53, load: 30, gload: 24, rpm: 2600, ram: 12 }, hist = Array.from({ length: 160 }, (_, i) => [60 + Math.sin(i / 9) * 2.5 + Math.sin(i / 3.1), 53 + Math.sin(i / 11 + 2) * 2 + Math.sin(i / 4)]); let aA = 0, last = performance.now(), lastH = 0;
const heat = t => { const k = Math.min(1, Math.max(0, (t - 42) / 42)); return `hsl(${215 - k * 210} ${70 + k * 20}% ${42 + k * 8}%)`; };
// Flat drawing, used only when the PC has no 3D support
function flat(t) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  aA = (aA + (still ? 0 : X.rpm / 60 * .23)) % 360000;
  $('#fanA').setAttribute('transform', `rotate(${aA})`); $('#fanB').setAttribute('transform', `rotate(${-aA})`);
  const hc = heat(X.cpu), hg = heat(X.gpu); $('#chipC').style.fill = hc; $('#chipG').style.fill = hg; $('#ringA').style.stroke = hc; $('#ringB').style.stroke = hg;
  
  $('#flow').style.strokeDashoffset = still ? 0 : -t * X.rpm / 40;
  const sp = X.rpm / 4800;
  [...$('#air').children].forEach((c, i) => { const s = i % 2 ? 1 : -1, u = (t * (.25 + sp * .9) * (.6 + (i * 37 % 10) / 14) + i * .173) % 1; c.setAttribute('cx', s < 0 ? 48 - u * 60 : 752 + u * 60); c.setAttribute('cy', 90 + (i * 53 % 140) + Math.sin(u * 5 + i) * 8); c.style.fill = s < 0 ? hc : hg; c.style.opacity = (1 - u) * (.2 + sp * .8); });
}
function tick(now) {
  requestAnimationFrame(tick); const dt = Math.min(.05, (now - last) / 1000); last = now; const m = MODES[S.mode], t = now / 1000;
  if (shownReal !== real() && shownReal !== null) relink(); const R = real(), P = S.pc;
  const n = (s, a) => (Math.sin(t * s) + Math.sin(t * s * 2.3 + 1)) * a;
  for (const [k, sp, a] of [['cpu', .9, 1.2], ['gpu', .8, 1], ['load', 2, 4], ['gload', 2, 3], ['rpm', 1.3, 45], ['ram', 1, .15]]) X[k] += ((R && k === 'load' ? P.cpu : R && k === 'gload' ? P.gpu : R && k === 'ram' ? P.ram : m[k] + n(.7 + a % 1, a)) - X[k]) * (1 - Math.exp(-dt * sp));
  if (now - lastH > 120) { lastH = now; hist.push(R ? [X.load, X.gload] : [X.cpu, X.gpu]); if (hist.length > 160) hist.shift(); }
  const tags = $('#tags');
  if (scene) { const home = S.inApp && S.view === 'home', fix = S.inApp && S.view === 'fix' && ({ 0: 'chip', 2: 'batt', 3: 'fan' }[S.scan] || (S.scan >= 6 && !S.fixed && !S.chk && 'fan')); tags.style.opacity = home || fix ? Math.max(0, scene.shown * 1.6 - .6) : 0; $('#lC').hidden = $('#lG').hidden = !home; $('#mk').style.display = fix ? 'block' : 'none';
    if (fix) { const [x, y] = scene.at(fix); $('#mk').style.transform = `translate(${x}px,${y}px)`; $('#mk').style.setProperty('--m', S.scan >= 6 ? '#ff8b61' : '#9cc0ff'); } }
  if (!S.inApp || S.view !== 'home') return;
  $('#cC').textContent = R ? Math.round(X.load) + '%' : Math.round(X.cpu) + '℃'; $('#cG').textContent = R ? Math.round(X.gload) + '%' : Math.round(X.gpu) + '℃'; if (R && $('#v-bat')) $('#v-bat').textContent = L('バッテリー ', 'Battery ') + P.bat + '%' + (P.ac ? L('（充電器あり）', ' (plugged in)') : ''); $('#v-rpm').textContent = (Math.round(X.rpm / 10) * 10).toLocaleString();
  if (scene) { scene.live(X); for (const [a, l] of [['tc', '#lC'], ['tg', '#lG']]) { const [x, y] = scene.at(a); $(l).style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; } }
  else flat(t);
  for (const k of ['load', 'gload', 'ram']) { const g = $('#g-' + k); g.style.strokeDasharray = `${Math.max(1, X[k] / g.dataset.max * 100)} 200`; $('#v-' + k).textContent = k === 'ram' ? X[k].toFixed(1) : Math.max(0, Math.round(X[k])); }
  const c = $('#spark'), w = c.clientWidth, h = c.clientHeight, r = devicePixelRatio; if (c.width !== Math.round(w * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); }
  const g = c.getContext('2d'), cs = getComputedStyle(document.body); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h);
  g.font = '600 11px Bahnschrift,"Segoe UI",sans-serif'; g.setLineDash([2, 5]); const lo = R ? 0 : 35, span = R ? 100 : 55; for (const v of R ? [0, 50, 100] : [40, 60, 80]) { const y = h - 6 - (v - lo) / span * (h - 12); g.strokeStyle = 'rgba(190,210,255,.16)'; g.lineWidth = 1; g.beginPath(); g.moveTo(34, y); g.lineTo(w, y); g.stroke(); g.fillStyle = 'rgba(190,205,240,.75)'; g.fillText(v + (R ? '%' : '℃'), 0, Math.max(10, y + 4)); } g.setLineDash([]); g.save(); g.beginPath(); g.rect(34, 0, w - 34, h); g.clip();
  [['--acc2', 1], ['--hot', 0]].forEach(([v, j]) => { g.strokeStyle = cs.getPropertyValue(v); g.lineWidth = 2.5; g.lineJoin = 'round'; g.beginPath(); hist.forEach((p, i) => { const W = w - 40, x = w - 5 + (1 - (now - lastH) / 120) * W / 158 - (hist.length - 1 - i) * W / 158, y = h - 6 - (p[j] - lo) / span * (h - 12); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); const c = g.strokeStyle, f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, c + '40'); f.addColorStop(1, c + '00'); g.lineTo(w - 5, h); g.lineTo(35, h); g.fillStyle = f; g.fill(); const e = hist[hist.length - 1][j], ey = h - 6 - (e - lo) / span * (h - 12); g.fillStyle = c + '38'; g.beginPath(); g.arc(w - 5, ey, 8 + Math.sin(t * 3 + j) * 1.5, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(w - 5, ey, 3.5, 0, 7); g.fill(); }); g.restore();
}

try { scene = createScene(GL, $('#hero'), enter); scene.frame(filmFrame); } catch (e) { console.error(e); document.body.classList.add('nogl'); film.el.style.overflow = 'hidden'; filmFrame(0); }
if (!scene) $('#tags').remove();
bot = createBot(() => S.away ? $('#stand textarea')?.focus() : voice.talk(), () => { if (S.inApp && ['ai', 'twin', 'live'].includes(S.view)) render(); else place(); });
closet = createCloset({ S, L, bot, toast, place }); closet.onCam = () => studio.open(); wardrobe.subs.push(() => { place(); });
studio = createStudio({ S, L, bot, onClose: (who, from, kept) => { flyFrom = from; bot.wear(who); render(); setTimeout(() => { bot.set('success'); toast(kept ? L('よろしくお願いします', 'Nice to meet you') : L('この画面を閉じるまで使えます', 'Kept until you close this page')); }, 1300); } });
const text = s => s.replace(/[<&]/g, '');
brain = createBrain({ keys, runKey, S, L, demo, MODES, act, real, render, go, enter, setMode, toast, state: () => voice?.V.state, undo: f => voice.setUndo(f), dress: (k, rain) => wardrobe.scene(k, rain), alert: (t, c) => voice.alert(t, c), talk: () => { if (voice.V.state !== 'listening') voice.talk(); }, say: t => voice.handle(t) });
twin = createTwin({ S, L, demo, bot, brain, closet, render, go, enter, place, toast, voice: () => voice, studio: () => studio.open() });
tools = createLive({ S, L, demo, bot, brain, twin, keys, act, render, go, enter, toast, voice: () => voice, undo: f => voice.setUndo(f), step(n) { if (!S.inApp) { n > 0 && film.at >= CHAPTERS - 1 ? enter() : film.to(film.at + n); return; } const o = VIEWS.map(v => v[0]), i = o.indexOf(S.view) + n; if (o[i]) go(o[i]); } });
voice = createVoice({ live: tools, twin, voiceOf: v => twin.voiceOf(v), keys, brain, toast, act, real, bot, S, L, MODES, HW, X, REQ, VIEWS, CHAPTERS, film, demo, actName, setMode, setLimit, setColor, render, go, enter, leave, scan, runKey, ask, answer,
  pcDo, nope,
  wear(p) { if (p === 'surprise') p = surprise(); wardrobe.set(apply(p, wardrobe.look)); closet.repaint(); return OUTFITS[wardrobe.look.outfit].n; }, wardrobe, closet, shades(v) { shades.set(v); wardrobe.set({ eyes: v }); closet.repaint(); }, studio: () => studio.open(), log(me, bot) { S.chat = [...S.chat, { who: 'me', html: () => text(me) }, { who: 'bot', html: () => text(bot) }].slice(-8); if (S.inApp && S.view === 'ai') render(); } });
render(); requestAnimationFrame(tick);
new ResizeObserver(place).observe($('#main')); addEventListener('resize', place);
window.__onekey = { redraw: () => render(), tools, twin, keys, wardrobe, closet, brain, S, enter, go, scene, film, voice, bot };
sense(); brain.start().then(() => { twin.resume(); setTimeout(() => tools.fire('start'), 1500); });
