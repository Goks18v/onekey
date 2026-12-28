"""Serves OneKey.html, turns speech into text and paints the assistant's portrait, for this PC only. Nothing is stored or sent on. Stops by itself 10 minutes after the page is closed."""
import json, os, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse
from hear import HERE, Ear
from pc import PC
from brain import Brain
from cloud import Cloud, Refused, look
from win import Win
from sound import Sound
PORT = int(os.environ.get('ONEKEY_PORT', 8770)); PAGE = os.path.join(HERE, '..', 'OneKey.html'); HOSTS = {f'localhost:{PORT}', f'127.0.0.1:{PORT}'}
BORN = time.time(); ear, lock, seen = Ear(), threading.Lock(), time.time()
ear.warm(); pc = PC(); win = Win(pc); sound = Sound(ear, lock); cloud = Cloud(); brain = Brain(lambda text: pc.toast(text))
threading.Thread(target=ear.load_deep, daemon=True).start()
FACE = {'vision_wasm_internal.js': 'text/javascript', 'vision_wasm_internal.wasm': 'application/wasm', 'face_landmarker.task': 'application/octet-stream', 'selfie_segmenter.tflite': 'application/octet-stream', 'gesture_recognizer.task': 'application/octet-stream', 'face_detector.tflite': 'application/octet-stream'}
SIDE, painter, brush = 512, None, threading.Lock()
def paint(rgb):
    """512x512 RGB bytes -> the same picture as an anime portrait (AnimeGANv2). The photo is only held in memory."""
    global painter
    import numpy as np, onnxruntime as ort
    with brush:
        if painter is None:
            o = ort.SessionOptions(); o.intra_op_num_threads = max(2, min(6, (os.cpu_count() or 4) - 1)); painter = ort.InferenceSession(os.path.join(HERE, 'face', 'animegan2_face_paint_512_v2.onnx'), o, providers=['CPUExecutionProvider'])
        x = np.frombuffer(rgb, np.uint8).reshape(SIDE, SIDE, 3).astype(np.float32) / 127.5 - 1
        y = painter.run(None, {painter.get_inputs()[0].name: x.transpose(2, 0, 1)[None]})[0][0]
    return np.clip((y.transpose(1, 2, 0) + 1) * 127.5, 0, 255).astype(np.uint8).tobytes()
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def out(self, code, body=b'', kind='application/json'):
        self.send_response(code); self.send_header('content-type', kind); self.send_header('content-length', str(len(body))); self.send_header('cache-control', 'no-store'); self.end_headers(); self.wfile.write(body)
    def ok(self):  # only our own page may use this, not other websites open in the browser
        global seen; seen = time.time(); o = self.headers.get('origin')
        return self.headers.get('host') in HOSTS and (o is None or o.removeprefix('http://') in HOSTS)
    def awake(self):
        global seen; seen = time.time()
    def do_GET(self):
        if not self.ok(): return self.out(403)
        p = urlparse(self.path).path
        if p == '/': return self.out(200, open(PAGE, 'rb').read(), 'text/html; charset=utf-8')
        if p.startswith('/face/') and p[6:] in FACE: return self.out(200, open(os.path.join(HERE, 'face', p[6:]), 'rb').read(), FACE[p[6:]])
        if p == '/brain': return self.out(200, json.dumps({**brain.view(), 'cloud': cloud.view(), 'hot': pc.hot, 'keys': pc.set, 'last': pc.last_key}).encode())
        if p == '/login':  # back from the OpenRouter sign-in
            q = parse_qs(urlparse(self.path).query)
            try: good = cloud.back(q['code'][0], q['s'][0])
            except Exception as e: print('login:', type(e).__name__, file=sys.stderr); good = False
            self.send_response(302); self.send_header('location', '/?ai=' + ('ok' if good else 'no')); self.send_header('content-length', '0'); self.end_headers(); return
        if p == '/events':  # waits up to 20 s for the shortcut or a reminder
            q = parse_qs(urlparse(self.path).query); n, r, k = int(q['n'][0]), int(q['r'][0]), int(q.get('k', [-1])[0]); end = time.time() + (20 if r >= 0 else 0)
            while time.time() < end:
                got = brain.rung
                if got != r or pc.presses != n or k >= 0 and pc.keyed != k: return self.out(200, json.dumps({'n': pc.presses, 'g': pc.way, 'k': pc.keyed, 'r': got, 'due': brain.since(r)}).encode())
                with pc.pressed: pc.pressed.wait(.5)
            return self.out(200, json.dumps({'n': pc.presses, 'g': pc.way, 'k': pc.keyed, 'r': brain.rung, 'due': []}).encode())
        if p == '/sound':  # live words from what this PC plays, until the page closes the line
            if self.headers.get('sec-fetch-site', 'same-origin') != 'same-origin': return self.out(403)
            langs = [l for l in parse_qs(urlparse(self.path).query).get('l', [''])[0].split(',') if l in ('ja', 'en', 'zh', 'ko')] or ['ja', 'en', 'zh', 'ko']
            self.send_response(200); self.send_header('content-type', 'application/x-ndjson'); self.send_header('cache-control', 'no-store'); self.end_headers(); s = sound.stream(langs)
            try:
                for d in s: self.awake(); self.wfile.write((json.dumps(d, ensure_ascii=False) + '\n').encode()); self.wfile.flush()
            except OSError: pass
            finally: s.close()
            return
        if p in ('/pc', '/check'):
            try: return self.out(200, json.dumps(pc.read() if p == '/pc' else pc.check()).encode())
            except Exception as e: print('pc:', e, file=sys.stderr); return self.out(500)
        self.out(200, json.dumps({'app': 'onekey', 'started': int(BORN)}).encode()) if p == '/ear' else self.out(404)
    def do_POST(self):
        u, n = urlparse(self.path), int(self.headers.get('content-length') or 0)
        if u.path == '/paint':
            if not self.ok() or self.headers.get('content-type') != 'application/octet-stream' or n != SIDE * SIDE * 3: return self.out(403)
            try: return self.out(200, paint(self.rfile.read(n)), 'application/octet-stream')
            except Exception as e: print('paint:', e, file=sys.stderr); return self.out(500)
        if u.path in ('/brain', '/think', '/ai', '/look', '/clip', '/key', '/win'):
            if not self.ok() or self.headers.get('content-type') != 'application/json' or not 0 < n < (2_000_000 if u.path == '/brain' else 60000): return self.out(403)
            try:
                a = json.loads(self.rfile.read(n))
                if u.path == '/ai':
                    try: return self.out(200, json.dumps({**cloud.op({**a, 'back': f'http://localhost:{PORT}'}), 'cloud': cloud.view()}).encode())
                    except Refused as e: return self.out(200, json.dumps({'error': str(e)}).encode())
                if u.path == '/key': return self.out(200, json.dumps({'keys': pc.assign(a), 'hot': pc.hot}).encode())
                if u.path == '/win':
                    k = a.get('op'); return self.out(200, json.dumps(win.see() if k == 'see' else {'app': win.app(a.get('q', ''))} if k == 'app' else {'files': win.find(a.get('q', ''), a.get('kind'))} if k == 'find' else {'app': (win.app(a.get('q', ''), False))} if k == 'which' else win.window(a.get('q', ''), k == 'close') if k in ('close', 'front') else {'s': win.idle()} if k == 'idle' else {'ok': win.open(a.get('id'), bool(a.get('show')))} if k == 'open' else {}).encode())
                if u.path == '/clip': return self.out(200, json.dumps({'text': pc.clip()}).encode())
                msgs = u.path == '/think' and (brain.work(a['task'], a['doc'], a.get('lang', 'ja')) if 'task' in a else brain.messages(a.get('turns', []), a.get('lang', 'ja'), cloud.d['notes'], a.get('commands', [])))
                if u.path == '/look': return self.out(200, json.dumps(look(a.get('kind'), str(a.get('q', ''))[:80], a.get('lang', 'ja'))).encode())
                if u.path == '/brain': return self.out(200, json.dumps({'item': brain.op(a), **brain.view()}).encode())
            except Exception as e: print('brain:', type(e).__name__, file=sys.stderr); return self.out(400)
            self.send_response(200); self.send_header('content-type', 'text/plain; charset=utf-8'); self.send_header('cache-control', 'no-store'); self.end_headers()
            try:
                for piece in cloud.ask(msgs): self.wfile.write(piece.encode()); self.wfile.flush()
            except Exception as e: print('think:', type(e).__name__, file=sys.stderr)
            return
        if u.path == '/do':
            if not self.ok() or self.headers.get('content-type') != 'application/json' or not 0 < n < 900: return self.out(403)
            try: a = json.loads(self.rfile.read(n)); r = pc.do(a.get('act'), a.get('v')); return self.out(200, json.dumps(r if isinstance(r, dict) else {'ok': r}).encode())
            except Exception as e: print('do:', e, file=sys.stderr); return self.out(500)
        if not self.ok() or self.headers.get('content-type') != 'audio/wav': return self.out(403)
        if u.path != '/hear' or not 44 < n < 1_000_000: return self.out(400)
        wav, q = self.rfile.read(n), parse_qs(u.query)
        if 'pair' in q:
            try:
                pair = [l for l in q['pair'][0].split(',') if l in ('ja', 'en', 'zh', 'ko')][:4]
                with lock: return self.out(200, json.dumps(ear.talk(wav, pair)).encode())
            except Exception as e: print('talk:', type(e).__name__, file=sys.stderr); return self.out(400)
        try:
            text, lang = None, q.get('lang', ['ja'])[0]
            if 'both' in q or 'net' in q:  # which of the two languages was it, and was it a voice at all? Worked out on this PC
                with lock: lang, voice = ear.tongue(wav, lang)
                if not voice: return self.out(200, json.dumps({'text': '', 'lang': lang}).encode())
            if 'net' in q and 'notes' not in q and cloud.d['voice'] and 'groq' in cloud.d['keys']:
                try: text = cloud.hear(wav, lang, 'ask' in q)
                except Exception as e: print('online ear:', type(e).__name__, file=sys.stderr)
            if text is None:
                with lock: text = ear.hear(wav, lang, 'ask' in q, 'deep' in q, 'notes' in q)
        except Exception as e: print('hear:', e, file=sys.stderr); return self.out(400)
        self.out(200, json.dumps({'text': text, 'lang': lang}).encode())
def sleep_when_idle(s):
    while time.time() - seen < 600 or brain.waiting(): time.sleep(15)  # stays on while a reminder is due within a day
    s.shutdown()
if __name__ == '__main__':
    s = ThreadingHTTPServer(('127.0.0.1', PORT), H); threading.Thread(target=sleep_when_idle, args=(s,), daemon=True).start(); print(f'OneKey: http://localhost:{PORT}', flush=True)
    try: s.serve_forever()
    finally: pc.close()
