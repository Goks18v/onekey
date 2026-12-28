// What the dedicated key does: one action for each way of pressing it, saved on this PC and run by a real key.
export const GESTURES = ['tap', 'double', 'hold'], KEYS = ['ctrl+alt+o', 'f8', 'f9', 'pause', 'scroll', 'insert', 'ctrl+alt+space'], DEFAULT = { key: 'ctrl+alt+o', tap: 'open', double: 'mode', hold: 'notes' };
/** [id, 日本語, English, icon, the sentence that does it] - without a sentence the action has its own code. */
export const ACTIONS = [
  ['open', 'OneKeyを開く', 'Open OneKey', 'M4 5h16v14H4zM4 9h16'], ['mode', '動作モード切替', 'Switch mode', 'M5 8h11l-3-3M19 16H8l3 3'], ['notes', '議事録の開始・終了', 'Meeting notes on/off', 'M12 4a3 3 0 0 0-3 3v4a3 3 0 0 0 6 0V7a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v3'],
  ['meeting', '会議モード', 'Meeting mode', 'M4 6h16v10H4zM9 20h6M12 16v4', ['会議モード', 'Meeting mode']], ['focus', '集中モード', 'Focus mode', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', ['集中モード', 'Focus mode']], ['play', 'ゲームモード', 'Game mode', 'M7 8h10a4 4 0 0 1 4 4v2a3 3 0 0 1-5.500 1.500h-7A3 3 0 0 1 3 14v-2a4 4 0 0 1 4-4zM8 10.500v3M6.500 12h3M16 12h.01', ['ゲームモード', 'Game mode']],
  ['clip', 'コピーした文を要約', 'Sum up copied text', 'M8 4h8v3H8zM8 5H5v15h14V5h-3M9 12h6M9 16h6', ['コピーした文を要約して', 'Summarize what I copied']], ['plan', '今日の計画', 'Plan my day', 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h4', ['今日の計画を立てて', 'Plan my day']], ['brief', '今日のまとめ', 'Brief me', 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2M12 20v2M2 12h2M20 12h2', ['おはよう', 'Good morning']],
  ['browser', 'ブラウザーを起動', 'Launch browser', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18'], ['shot', '画面を切り取る', 'Screen snip', 'M7 3v14h14M3 7h14v14'], ['lock', 'PCをロック', 'Lock the PC', 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3'],
  ['mute', '消音・解除', 'Mute on/off', 'M4 10v4h4l5 4V6L8 10zM17 10l4 4M21 10l-4 4'], ['calc', '電卓', 'Calculator', 'M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01'], ['notepad', 'メモ帳', 'Notepad', 'M6 3h9l4 4v14H6zM9 11h7M9 15h7'],
];
const ids = new Set(ACTIONS.map(a => a[0])), OWN = /^say:[^\n\r]{1,120}$/;
/** A saved setup with anything unknown put back to the default. */
export const clean = c => { const o = { ...DEFAULT }; for (const g of GESTURES) if (typeof c?.[g] === 'string' && (ids.has(c[g]) || OWN.test(c[g]))) o[g] = c[g]; if (goodKey(c?.key)) o.key = c.key; return o; };
/** A key OneKey may take for itself: a function key or Pause, Scroll Lock, Insert alone; everything else with two helper keys. */
export const goodKey = k => { if (typeof k !== 'string') return false; const p = k.split('+'), key = p.pop(); return new Set(p).size === p.length && p.every(m => ['ctrl', 'alt', 'shift', 'win'].includes(m)) && (/^f([1-9]|1\d|2[0-4])$/.test(key) || ['pause', 'scroll', 'insert'].includes(key) || p.length > 1 && /^([a-z0-9]|space|home|end|pageup|pagedown)$/.test(key)); };
/** The name of the key in a browser key event, or '' while only helper keys are down. */
export function keyOf(e) { const c = e.code || '', key = /^F\d+$/.test(c) ? c.toLowerCase() : /^Key[A-Z]$/.test(c) ? c[3].toLowerCase() : /^Digit\d$/.test(c) ? c[5] : { Pause: 'pause', ScrollLock: 'scroll', Insert: 'insert', Space: 'space', Home: 'home', End: 'end', PageUp: 'pageup', PageDown: 'pagedown' }[c]; if (/^(Control|Alt|Shift|Meta)/.test(c)) return ''; return [e.ctrlKey && 'ctrl', e.altKey && 'alt', e.shiftKey && 'shift', e.metaKey && 'win', key || '?'].filter(Boolean).join('+'); }

export function createKeys({ S, L, demo, app }) {
  const store = 'onekey.keys'; let saved = DEFAULT, tab = 'tap', served = false, hot = null; try { saved = clean(JSON.parse(localStorage.getItem(store))); } catch { /* the default stays */ } S.keys = { ...saved };
  const name = id => id.startsWith('say:') ? L(`「${id.slice(4)}」`, `“${id.slice(4)}”`) : (a => a ? L(a[1], a[2]) : id)(ACTIONS.find(a => a[0] === id)), G = { tap: () => L('1回押す', 'Press once'), double: () => L('2回押す', 'Press twice'), hold: () => L('長押し', 'Hold') };
  const keyName = k => k.split('+').map(x => ({ scroll: 'Scroll Lock', pageup: 'Page Up', pagedown: 'Page Down', space: 'Space' })[x] || x[0].toUpperCase() + x.slice(1)).join(' + '), esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), sv = d => `<svg class="ic" viewBox="0 0 24 24"><path d="${d}"/></svg>`;
  /** Keeps the setup on this PC. The guided demo only plays with a copy. */
  /** The helper that listens for the key needs a few seconds after the start: ask until it answers. */
  let waiting = 0, asked = 0; function wait() { if (hot !== null && hot !== undefined || waiting || asked > 40) return; asked++; waiting = setTimeout(async () => { waiting = 0; try { const d = await (await fetch('/brain')).json(); if (d.hot !== null && d.hot !== undefined && (hot === null || hot === undefined)) { hot = d.hot; if (S.inApp && S.view === 'key' && !learning && document.activeElement?.id !== 'keysay') app.render(); } } catch { /* asked again */ } wait(); }, 1000); }
  async function save() { if (demo.on) return true; saved = { ...S.keys }; try { localStorage.setItem(store, JSON.stringify(saved)); } catch { /* private window */ } if (!served) return true; try { const r = await fetch('/key', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(saved) }); if (!r.ok) throw 0; hot = (await r.json()).hot; if (S.view === 'key' && document.activeElement?.id !== 'keysay') app.render(); return true; } catch { app.toast(L('保存できませんでした', 'This could not be saved')); return false; } }
  function assign(g, v) { S.keys = clean({ ...S.keys, [g]: v }); app.render(); return save().then(ok => { if (ok && served && !demo.on) app.toast(hot ? L(`保存しました。${keyName(S.keys.key)}を押して試せます`, `Saved. Press ${keyName(S.keys.key)} to try it`) : L('保存しました', 'Saved')); return ok; }); }
  // "press the key you want": the next key becomes the OneKey key
  let learning = false, felt = null, feltT, warn = '';
  function learn(on) { learning = on; warn = ''; if (S.view === 'key') app.render(); }
  async function useKey(k) { S.keys.key = k; hot = null; asked = 0; learning = false; app.render(); const ok = await save(); wait(); if (ok) app.toast(hot === false ? L(`${keyName(k)}はほかのアプリが使用中です。別のキーを選んでください`, `Another app uses ${keyName(k)}. Pick another key`) : L(`${keyName(k)}に決まりました。押して試してください`, `${keyName(k)} is your OneKey now. Press it to try`)); }
  addEventListener('keydown', e => { if (!learning || S.view !== 'key') return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; if (e.code === 'Escape') return learn(false); const k = keyOf(e); if (!k) return; if (goodKey(k)) { warn = ''; learning = false; useKey(k); } else { warn = k.includes('?') ? L('このキーは使えません。音量や明るさが変わる場合は、Fnを押しながら試してください。', 'This key cannot be used. If it changes volume or brightness, hold Fn and try again.') : L('文字キーは、CtrlとAltなど2つのキーと一緒に押してください。', 'For a letter, hold two helper keys as well, such as Ctrl and Alt.'); app.render(); } }, true);
  document.addEventListener('click', e => { const b = e.target.closest('[data-learn]'); if (b) learn(!learning); else if (learning && !e.target.closest('.hard')) learn(false); });
  /** `real` = pressed on the keyboard, not on the screen. */
  function run(g = 'tap', real = false) {
    app.tap(); runAction(S.keys[g], real);
  }
  function runAction(id, real = false) {
    const a = ACTIONS.find(x => x[0] === id);
    if (id === 'open') { if (real) app.talk(); else app.toast(L('OneKeyを開きます（今は開いています）', 'Opens OneKey (it is open now)')); return; }
    if (id === 'mode') return app.nextMode(); if (id === 'notes') return app.say(app.recording() ? L('議事録を終了', 'Stop meeting notes') : L('議事録を始めて', 'Start meeting notes'));
    if (id.startsWith('say:')) return app.say(id.slice(4)); if (a[4]) return app.say(L(...a[4])); app.toast(L('実行：', 'Runs: ') + name(id)); app.act(id);
  }
  /** The real key was pressed: show it, whatever it does. */
  function pressed(g) { felt = { g, at: new Date() }; if (learning) learn(false); if (S.inApp && S.view === 'key') { app.render(); clearTimeout(feltT); feltT = setTimeout(() => { const e = document.querySelector('.keylamp'); e?.classList.remove('hit'); }, 1500); document.querySelector('.keylamp')?.classList.add('hit'); } }
  const lamp = () => !served ? '' : `<p class="keylamp${hot ? ' ok' : ''}" role="status"><i></i><span>${felt ? `<b>${G[felt.g]()}</b> ${esc(name(S.keys[felt.g]))}　${felt.at.toLocaleTimeString(L('ja-JP', 'en-GB'))}` : hot ? L(`準備完了。${keyName(S.keys.key)}を押すと、ここが光ります。`, `Ready. Press ${keyName(S.keys.key)} and this lights up.`) : hot === false ? L(`${keyName(S.keys.key)}はほかのアプリが使用中です。「押して決める」で別のキーを選んでください。`, `Another app uses ${keyName(S.keys.key)}. Choose another key with “Press to choose”.`) : L('キーを準備しています。', 'Getting the key ready.')}</span></p>`;
  // the key on the screen understands the same three ways of pressing
  let down = 0, n = 0, timer; document.addEventListener('pointerdown', e => { if (e.target.closest?.('#tryKey')) down = performance.now(); });
  function press(e) { if (!e.isTrusted || !e.detail) return run('tap'); if (performance.now() - down > 550) { n = 0; clearTimeout(timer); return run('hold'); } n++; clearTimeout(timer); if (n > 1) { n = 0; return run('double'); } timer = setTimeout(() => { n = 0; run('tap'); }, 300); }
  const view = hero => { const cur = S.keys[tab], own = cur.startsWith('say:') ? cur.slice(4) : ''; return `<div class="keyv"><section class="keyhero bare">${hero}
      <dl class="ways">${GESTURES.map(g => `<div><dt>${G[g]()}</dt><dd>${esc(name(S.keys[g]))}</dd></div>`).join('')}</dl><p class="sub">${L('上のキーで試せます。', 'Try it on the key above.')}</p></section>
    <section class="acts"><header><h2>${L('専用キーの設定', 'Set up the key')}</h2><button id="resetKey">${L('初期値に戻す', 'Restore default')}</button></header>
      <div class="gest" role="tablist">${GESTURES.map(g => `<button role="tab" aria-selected="${tab === g}" data-gest="${g}">${G[g]()}</button>`).join('')}</div>
      <div class="tiles" role="radiogroup" aria-label="${G[tab]()}">${ACTIONS.map(a => `<button role="radio" aria-checked="${cur === a[0]}" data-act="${a[0]}">${sv(a[3])}<b>${L(a[1], a[2])}</b></button>`).join('')}</div>
      <form id="keyown" class="${own ? 'on' : ''}"><input id="keysay" maxlength="120" value="${esc(own)}" placeholder="${L('または話す言葉を入力：明日の天気は？', 'Or type any request: Weather tomorrow')}" aria-label="${L('自分で決める操作', 'Your own request')}"><button class="pri">${L('設定', 'Set')}</button></form>
      <div class="hard"><label for="keypick">${L('このPCで使うキー', 'Key on this PC')}</label><select id="keypick">${[...new Set([S.keys.key, ...KEYS])].map(k => `<option value="${k}" ${S.keys.key === k ? 'selected' : ''}>${keyName(k)}</option>`).join('')}</select><button type="button" class="learn" data-learn aria-pressed="${learning}">${learning ? L('キーを押してください（Escで中止）', 'Press the key now (Esc to cancel)') : L('押して決める', 'Press to choose')}</button><span class="${warn ? 'warn ' : ''}${served && hot ? 'ok' : ''}">${warn ? warn : !served ? L('「Start OneKey」で開くと使えます', 'Works when opened with “Start OneKey”') : hot ? L('どのアプリからでも使えます', 'Works in every app') : hot === null ? L('準備中', 'Getting ready') : L('ほかのアプリが使用中です。別のキーを選んでください', 'Another app uses this key. Pick another one')}</span></div>${lamp()}</section></div>`; };
  document.addEventListener('submit', e => { if (e.target.id !== 'keyown') return; e.preventDefault(); const t = document.getElementById('keysay').value.replace(/\s+/g, ' ').trim(); if (t) { document.activeElement.blur(); assign(tab, 'say:' + t);  } });
  document.addEventListener('change', e => { if (e.target.id !== 'keypick') return; e.target.blur(); useKey(e.target.value); });
  document.addEventListener('click', e => { const b = e.target.closest('button'); if (b?.dataset.gest) { tab = b.dataset.gest; app.render(); } else if (b?.id === 'tryKey') press(e); });
  return { felt: pressed, view, run, runAction, assign, name, way: g => G[g](), pick(v) { assign(tab, v); }, reset() { S.keys = { ...DEFAULT }; app.render(); save(); app.toast(L('初期値に戻しました', 'Default restored')); }, set tab(g) { tab = g; }, get tab() { return tab; },
    /** The copy kept by the local server is the one the real key uses. */
    from(c, h) { served = true; const was = hot; hot = h; wait(); if (was !== h && S.inApp && S.view === 'key' && !learning && document.activeElement?.id !== 'keysay') app.render(); if (!demo.on && JSON.stringify(clean(c)) !== JSON.stringify(saved)) { saved = clean(c); S.keys = { ...saved }; if (S.inApp && S.view === 'key' && document.activeElement?.id !== 'keysay') app.render(); } },
    demo(on) { S.keys = on ? { ...DEFAULT } : { ...saved }; tab = 'tap'; } };
}
