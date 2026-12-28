// "Make your own assistant": camera with a face guide, countdown, painting, then choose one of two living drawings.
import { assessFace, frameStats } from './avatar/quality.ts';
import { photoToCanvas, loadUploadedPhoto } from './avatar/cutout.ts';
import { faceFinder, paintedPerson, drawnPerson, save } from './face.js';
import { portrait } from './bot.js';
export function createStudio({ S, L, bot, onClose }) {
  const el = document.createElement('div'), $ = s => el.querySelector(s), wait = ms => new Promise(r => setTimeout(r, ms)), local = location.protocol.startsWith('http');
  el.id = 'studio'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); document.body.append(el); let run = 0, stream = null, finder = null, ready = null, back = null, people = [];
  const HINT = { face: () => L('顔が見えません。画面の中に入ってください。', 'I cannot see a face. Move into view.'), centred: () => L('顔を円の真ん中に合わせてください。', 'Bring your face to the middle.'), size: () => L('少し近づくか、離れてください。', 'Move a little closer or further back.'), frontal: () => L('カメラをまっすぐ見てください。', 'Look straight at the camera.'), level: () => L('頭をまっすぐにしてください。', 'Keep your head upright.'), light: () => L('顔に光が当たる場所へ移動してください。', 'Turn towards a window or a lamp.'), sharp: () => L('そのまま動かないでください。', 'Hold still.') };
  const say = t => { const h = $('.sthint'); if (h && h.textContent !== t) h.textContent = t; };
  const off = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; };
  function screen(stage, title, text, foot) {
    el.dataset.stage = stage;
    if (stage === 'choose') el.innerHTML = `<button class="stx" aria-label="${L('閉じる', 'Close')}">✕</button><div class="stpick"><h2>${title}</h2><div class="stcards"></div><div class="stfoot">${foot}</div></div>`;
    else el.innerHTML = `<button class="stx" aria-label="${L('閉じる', 'Close')}">✕</button><div class="lens"><video playsinline muted></video><canvas class="shot"></canvas><canvas class="pts"></canvas><svg viewBox="0 0 200 200" aria-hidden="true">${Array.from({ length: 7 }, (_, i) => `<circle cx="100" cy="100" r="97" pathLength="70" stroke-dasharray="7.6 62.4" stroke-dashoffset="${-i * 10 - 1.2}"/>`).join('')}</svg><b class="count"></b><i class="scanl"></i><i class="flash"></i><span class="lensic"><svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.600"/></svg></span></div>
      <div class="sttext"><h2>${title}</h2><p>${text}</p><p class="sthint" role="status"></p><div class="stfoot">${foot}</div></div>`;
    $('.stx').onclick = close;
  }
  function intro(msg = '') {
    const my = ++run; off(); const blocked = S.hw.cam === false;
    screen('intro', L('自分のアシスタントを作る', 'Make your own assistant'), L('カメラで顔を撮ると、あなたに似たイラストが生まれて、話して、まばたきします。18歳以上の方が、ご自分の顔で作ってください。写真はこのPCの中だけで使い、保存しません。', 'Take a picture and a drawing that looks like you comes to life: it talks and blinks. For people aged 18 or over, using your own face. The photo stays on this PC and is not saved.'),
      `<button class="pri" id="stgo">${blocked ? L('18歳以上です。カメラをオンにする', 'I am 18 or over. Turn the camera on') : L('18歳以上です。カメラを始める', 'I am 18 or over. Start')}</button><label class="ghost">${L('18歳以上の自分の写真を選ぶ', 'Choose a photo of me, 18 or over')}<input type="file" accept="image/*" hidden></label>`);
    say(local ? msg : L('「Start OneKey」から開くと、カメラが使えます。', 'Open this with “Start OneKey” to use the camera.')); if (!local) { $('#stgo').disabled = true; $('.ghost').hidden = true; return; }
    ready ||= faceFinder('VIDEO'); ready.catch(() => { ready = null; }); // gets ready while the text is being read
    $('#stgo').onclick = () => live(my); $('input').onchange = e => e.target.files[0] && upload(e.target.files[0]); $('#stgo').focus();
  }
  async function live() {
    const my = ++run; S.hw.cam = true; screen('live', L('円の中に顔を合わせてください', 'Bring your face into the circle'), L('準備ができると自動で撮影します。', 'The picture is taken by itself when everything is right.'), `<button class="pri" id="stsnap" disabled>${L('今すぐ撮る', 'Take it now')}</button><button class="ghost" id="stback">${L('戻る', 'Back')}</button>`);
    $('#stback').onclick = () => intro(); say(L('カメラを準備しています。', 'Getting the camera ready.')); const v = $('video');
    try { const s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 960 }, facingMode: 'user' } }); if (my !== run) return s.getTracks().forEach(t => t.stop()); stream = s; }
    catch (e) { return my === run && intro(e.name === 'NotAllowedError' ? L('カメラが許可されていません。ブラウザーのアドレス欄で許可してください。', 'The camera is blocked. Allow it from the address bar.') : L('カメラが見つからないか、ほかのアプリが使用中です。', 'No camera was found, or another app is using it.')); }
    v.srcObject = stream; await v.play(); el.classList.add('seeing');
    try { finder = await (ready ||= faceFinder('VIDEO')); } catch (e) { ready = null; console.error(e); return my === run && intro(L('顔の検出を準備できませんでした。もう一度お試しください。', 'Face detection could not start. Please try again.')); }
    if (my !== run) return; const small = document.createElement('canvas'); small.width = 160; small.height = 120; const g = small.getContext('2d', { willReadFrequently: true }); let good = 0, n = 0, snap = false, seenFace = false;
    $('#stsnap').onclick = () => { snap = seenFace; };
    while (my === run) {
      g.drawImage(v, 0, 0, 160, 120); const lm = finder.detectForVideo(v, performance.now()).faceLandmarks[0] || null, st = frameStats(g.getImageData(0, 0, 160, 120).data, 160, 120, 1); if (lm) { const x = lm.map(q => q.x * 160), y = lm.map(q => q.y * 120), x0 = Math.max(0, Math.min(...x) | 0), y0 = Math.max(0, Math.min(...y) | 0), fw = Math.max(8, Math.min(160 - x0, Math.max(...x) - x0 | 0)), fh = Math.max(8, Math.min(120 - y0, Math.max(...y) - y0 | 0)); st.luma = Math.max(70, Math.min(205, frameStats(g.getImageData(x0, y0, fw, fh).data, fw, fh, 1).luma * 1.08 + 4)) === 70 ? 0 : 128; } // the light on the face counts, not the wall behind
      const a = assessFace(lm && lm.map(q => ({ x: q.x * 160, y: q.y * 120 })), { ...st, width: 160, height: 120 });
      el.querySelectorAll('.lens circle').forEach((c, i) => c.classList.toggle('ok', !!a.checks[i]?.ok)); points(lm, v.videoWidth / v.videoHeight); seenFace = a.checks[0].ok; $('#stsnap').disabled = !seenFace;
      const bad = a.checks.find(c => !c.ok); good = bad ? 0 : good || performance.now(); const age = good ? performance.now() - good : 0; n = good ? 3 - Math.floor(age / 750) : 0; const C = $('.count'), t = good && n > 0 ? String(n) : ''; if (C.textContent !== t) { C.textContent = t; C.classList.remove('pop'); void C.offsetWidth; C.classList.add('pop'); }
      say(bad ? HINT[bad.id]() : L('いいですね。そのまま。', 'Perfect. Stay like that.'));
      if (snap || (good && n <= 0)) return make(photoToCanvas(v, v.videoWidth, v.videoHeight), lm, my, true); await wait(60);
    }
  }
  function points(lm, asp) {
    const c = $('.pts'); if (!c) return; const W = c.width = c.clientWidth * 2, g = c.getContext('2d'); c.height = W; if (!lm) return; g.fillStyle = 'rgba(150,190,255,.75)'; // the round window shows the middle square of the picture
    for (let i = 0; i < lm.length; i += 3) { g.beginPath(); g.arc(((lm[i].x - .5) * asp + .5) * W, lm[i].y * W, 3.2, 0, 7); g.fill(); }
  }
  async function upload(file) {
    const my = ++run; say(L('顔を探しています。', 'Looking for a face.'));
    try { const c = await loadUploadedPhoto(file), f = await faceFinder('IMAGE', 2), r = f.detect(c).faceLandmarks; f.close(); if (my !== run) return; if (r.length !== 1) return intro(r.length ? L('顔が2つ以上写っています。ご自分だけの写真を選んでください。', 'There is more than one face. Choose a photo of just you.') : L('顔が見つかりませんでした。正面を向いた写真を選んでください。', 'No face was found. Choose a photo that faces the camera.')); await make(c, r[0], my, false); }
    catch (e) { console.error(e); if (my === run) intro(L('この写真は使えませんでした。別の写真を選んでください。', 'This photo could not be used. Please choose another.')); }
  }
  async function make(photo, lm, my, mirrored) {
    screen('making', L('あなたを描いています', 'Drawing you'), L('このPCの中だけで処理しています。', 'All of this happens on this PC.'), ''); el.classList.toggle('mirror', mirrored); el.classList.add('seeing');
    const c = $('.shot'), side = Math.min(photo.width, photo.height); c.width = c.height = 720; c.getContext('2d').drawImage(photo, (photo.width - side) / 2, (photo.height - side) / 2, side, side, 0, 0, 720, 720); if (photo.width >= photo.height) points(lm, photo.width / photo.height); off();
    say(L('顔の形と色を読み取っています。', 'Reading the shape and colours of your face.')); const t0 = performance.now(), later = setTimeout(() => my === run && say(L('線と色を重ねています。', 'Adding lines and colour.')), 1500);
    const list = []; await wait(60);
    try { list.push(await paintedPerson(photo, lm)); } catch (e) { console.error(e); } if (my !== run) return; try { list.push(drawnPerson(photo, lm)); } catch (e) { console.error(e); }
    clearTimeout(later); await wait(Math.max(0, 2600 - (performance.now() - t0))); if (my !== run) return; if (!list.length) return intro(L('うまく描けませんでした。明るい場所でもう一度お試しください。', 'That did not work. Please try again in better light.')); choose(list, my);
  }
  function choose(list, my) {
    screen('choose', L('どちらのあなたにしますか？', 'Which one is you?'), '', `<input id="stname" maxlength="16" placeholder="${L('名前（なくても大丈夫です）', 'A name, if you like')}" aria-label="${L('アシスタントの名前', 'Assistant name')}"><button class="pri" id="stuse">${L('このアシスタントにする', 'Use this one')}</button><button class="ghost" id="stagain">${L('撮り直す', 'Take another')}</button>`);
    const T = { anime: () => L('アニメ', 'Anime portrait'), drawn: () => L('イラスト', 'Drawn cartoon') }; let pick = 0;
    people = list.map((who, i) => { const b = document.createElement('button'); b.className = 'stcard'; b.type = 'button'; b.style.setProperty('--i', i); b.innerHTML = `<div class="bust"><canvas></canvas></div><b>${T[who.kind]()}</b>`; $('.stcards').append(b); const p = portrait(b.querySelector('canvas'), who, 5 + i * 9); p.size(Math.min(250, innerWidth * .36, (innerHeight - 390) / p.aspect)); b.onclick = () => { pick = i; mark(); p.A.setState('success'); }; setTimeout(() => p.A.setState('success'), 900 + i * 250); return { who, b, p }; });
    const mark = () => people.forEach((q, i) => q.b.setAttribute('aria-pressed', i === pick)); mark(); let last = performance.now();
    (function f(now) { if (my !== run) return; requestAnimationFrame(f); const dt = now - last || 16; last = now; for (const q of people) q.p.draw(dt); })(last);
    $('#stagain').onclick = () => live(); $('#stuse').onclick = () => { const q = people[pick], who = { ...q.who, name: $('#stname').value.trim() }, from = q.b.querySelector('canvas').getBoundingClientRect(); const kept = save(who); close(); onClose(who, from, kept); };
  }
  function close() { run++; off(); people = []; el.classList.remove('open', 'seeing', 'mirror'); document.body.classList.remove('studio'); setTimeout(() => { if (!el.classList.contains('open')) el.innerHTML = ''; }, 500); back?.focus?.({ preventScroll: true }); }
  el.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') close(); if (e.key === 'Tab') { const f = [...el.querySelectorAll('button:not(:disabled),input:not([hidden])')], i = f.indexOf(document.activeElement), j = i + (e.shiftKey ? -1 : 1); if (j < 0 || j >= f.length) { e.preventDefault(); f[j < 0 ? f.length - 1 : 0].focus(); } } });
  addEventListener('pagehide', off);
  return { open() { back = document.activeElement; el.classList.add('open'); document.body.classList.add('studio'); intro(); }, close, el };
}
