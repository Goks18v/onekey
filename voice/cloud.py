"""Free online helpers. AI services work with a key the user pastes once (kept in a private file on this PC); if one is busy or its free limit is reached, the next one answers.
Weather, Wikipedia, exchange rates and holidays need no key. Only the question itself is sent; saved notes are added only when the user has switched that on."""
import base64, hashlib, json, os, re, secrets, ssl, threading, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime
FILE = os.environ.get('ONEKEY_KEYS') or os.path.expanduser('~/.local/share/onekey/keys.json')
PROXY = next((os.environ[k] for k in ('https_proxy', 'HTTPS_PROXY', 'http_proxy', 'HTTP_PROXY') if os.environ.get(k)), None)
CA = '/etc/ssl/certs/ca-certificates.crt'
web = urllib.request.build_opener(urllib.request.ProxyHandler({'https': PROXY, 'http': PROXY} if PROXY else {}), urllib.request.HTTPSHandler(context=ssl.create_default_context(cafile=CA if os.path.exists(CA) else None)))
# order = who is asked first. pick = which of the listed models to use, best first; fix = a set list, checked with one tiny question. No key pattern = works without an account.
LOW = {'reasoning_effort': 'low'}
AI = {
    'groq': {'name': 'Groq', 'url': 'https://api.groq.com/openai/v1', 'key': r'gsk_\w{20,}', 'pick': [r'openai/gpt-oss-120b$', r'llama-3\.3-70b', r'openai/gpt-oss-20b$', r'llama|qwen|gpt'], 'more': LOW},
    'ovh': {'name': 'OVHcloud', 'url': 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1', 'fix': ['gpt-oss-120b', 'Mistral-Small-3.2-24B-Instruct-2506', 'gpt-oss-20b', 'Meta-Llama-3_3-70B-Instruct', 'DeepSeek-V4.1-Flash-1017'], 'more': LOW},  # 2 questions a minute for each model
    'gemini': {'name': 'Google Gemini', 'url': 'https://generativelanguage.googleapis.com/v1beta/openai', 'key': r'AIza[\w-]{30,}|AQ\.[\w-]{20,}', 'pick': [r'gemini-[\d.]+-flash$', r'gemini-[\d.]+-flash-lite$', r'gemini-flash-latest$'], 'more': LOW},
    'kilo': {'name': 'Kilo', 'url': 'https://api.kilo.ai/api/gateway', 'fix': ['upstage/solar-mini-4-5-free', 'nvidia/nemotron-3.5-lightning:free', 'openrouter/free', 'kilo-auto/free'], 'more': {'reasoning': {'enabled': False}}},  # free models only
    'sambanova': {'name': 'SambaNova', 'url': 'https://api.sambanova.ai/v1', 'key': r'[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}', 'fix': ['gpt-oss-120b', 'gemma-4-31B-it'], 'more': LOW},
    'cloudflare': {'name': 'Cloudflare', 'url': 'https://api.cloudflare.com/client/v4/accounts/{id}/ai/v1', 'key': r'[0-9a-f]{32}[\s:,/]+[\w-]{30,}', 'fix': ['@cf/openai/gpt-oss-120b', '@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/google/gemma-4-26b-a4b-it'], 'more': LOW},
    'mistral': {'name': 'Mistral', 'url': 'https://api.mistral.ai/v1', 'key': r'[A-Za-z0-9]{32}', 'pick': [r'mistral-medium-latest$', r'mistral-small-latest$', r'mistral'], 'more': {}},
    'cohere': {'name': 'Cohere', 'url': 'https://api.cohere.ai/compatibility/v1', 'list': 'https://api.cohere.com/v1/models?endpoint=chat&page_size=100', 'key': r'[A-Za-z0-9]{40}', 'pick': [r'^command-a-\d', r'^command-r-plus', r'^command-r'], 'more': {}},
    'openrouter': {'name': 'OpenRouter', 'url': 'https://openrouter.ai/api/v1', 'key': r'sk-or-[\w-]{20,}', 'pick': [], 'more': {}},
    'nvidia': {'name': 'NVIDIA', 'url': 'https://integrate.api.nvidia.com/v1', 'key': r'nvapi-[\w-]{30,}', 'fix': ['nvidia/nemotron-3.5-lightning-30b-a3b', 'nvidia/nemotron-3-ultra-550b-a55b'], 'more': {'chat_template_kwargs': {'enable_thinking': False}}},
    'zai': {'name': 'Z.ai', 'url': 'https://api.z.ai/api/paas/v4', 'key': r'[0-9a-f]{32}\.\w{8,}', 'fix': ['glm-4.7-flash', 'glm-4.5-flash'], 'more': {'thinking': {'type': 'disabled'}}},  # these two are always free
}
if os.environ.get('ONEKEY_TEST_AI'): AI = {k: {**{x: y for x, y in v.items() if x != 'list'}, 'url': os.environ['ONEKEY_TEST_AI'] + '/' + k} for k, v in AI.items()}
def get(url, head=None, body=None, wait=15): return web.open(urllib.request.Request(url, body, {'user-agent': 'OneKey-prototype', **(head or {})}), timeout=wait)
# Words the online recogniser should expect: commands, not a story
HINT = {'ja': ('ワンキー、静音モードにして。音量を30にして。明るさを上げて。エクセルを開いて。ユーチューブを開いて。やることに追加して。リマインドして。', 'はい。いいえ。'), 'en': ('OneKey, quiet mode. Set the volume to 30. Brightness up. Open Excel. Open YouTube. Add it to my to-do list. Remind me at five.', 'Yes. No.')}

class Refused(Exception): pass

class Cloud:
    def __init__(self):
        self.lock, self.rest, self.used, self.login = threading.Lock(), {}, None, None
        try: self.d = json.load(open(FILE, encoding='utf-8'))
        except (FileNotFoundError, ValueError): self.d = {}
        self.d = {'keys': {}, 'notes': False, 'voice': False, **self.d}
    def save(self):
        os.makedirs(os.path.dirname(FILE), exist_ok=True)
        with open(os.open(FILE + '.new', os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), 'w') as f: json.dump(self.d, f)
        os.replace(FILE + '.new', FILE)
    def view(self):  # never the keys themselves
        return {'notes': self.d['notes'], 'voice': self.d['voice'], 'used': self.used, 'ai': [{'id': k, 'name': v['name'], 'on': k in self.d['keys'], 'open': 'key' not in v, 'rest': max(0, round(self.rest.get(k, 0) - time.time()))} for k, v in AI.items()]}
    def on(self): return bool(self.d['keys'])
    @staticmethod
    def door(who, key):
        """Address and header for one service. Cloudflare's key is two parts: account ID and token."""
        acc, tok = re.split(r'[\s:,/]+', key, maxsplit=1) if who == 'cloudflare' else ('', key)
        return AI[who]['url'].replace('{id}', acc), {'authorization': 'Bearer ' + tok} if key else {}
    def models(self, who, key):
        a = AI[who]; url, h = self.door(who, key)
        if 'fix' in a:
            for m in a['fix']:
                try: get(url + '/chat/completions', {**h, 'content-type': 'application/json'}, json.dumps({'model': m, 'max_tokens': 16, 'messages': [{'role': 'user', 'content': 'hi'}]}).encode(), 20).read(); return a['fix']
                except urllib.error.HTTPError as e:
                    if e.code == 429: return a['fix']  # the key is good, only busy now
                    if e.code not in (400, 404, 410): raise
            return []
        if who == 'openrouter': get(url + '/key', h).read(); return ['openrouter/free']  # its free router only: this can never cost money
        d = json.load(get(a.get('list', url + '/models'), h)); ids = [(m.get('id') or m['name']).removeprefix('models/') for m in d.get('data') or d['models']]; ver = lambda s: [float(x) for x in re.findall(r'\d+(?:\.\d+)?', s)[:1]]
        out = []
        for p in a['pick']: out += [m for m in sorted((i for i in ids if re.search(p, i)), key=ver, reverse=True) if m not in out and not re.search(r'guard|whisper|tts|embed|image|audio|live|preview|ocr|moderation', m)][:2]
        return out[:4]
    def add(self, key, who=None):
        key = str(key).strip(); fit = [k for k, v in AI.items() if 'key' in v and re.fullmatch(v['key'], key)]
        if not fit: raise Refused('shape')
        who = who if who in fit else fit[0]
        try: m = self.models(who, key)
        except urllib.error.HTTPError as e: raise Refused('key' if e.code in (400, 401, 403) else 'busy')
        except OSError: raise Refused('net')
        if not m: raise Refused('model')
        with self.lock: self.d['keys'][who] = {'key': key, 'models': m}; self.rest.pop(who, None); self.save()
        return who
    def op(self, a):
        if a.get('op') == 'add': return {'added': self.add(a.get('key', ''), a.get('id'))}
        if a.get('op') == 'open' and 'key' not in AI.get(a.get('id'), {'key': 1}):
            with self.lock: self.d['keys'][a['id']] = {'key': ''}; self.save()
            return {'added': a['id']}
        if a.get('op') == 'login':  # sign in at OpenRouter instead of pasting a key (OAuth with PKCE)
            v, s = secrets.token_urlsafe(48), secrets.token_urlsafe(12); self.login = (v, s, time.time()); c = base64.urlsafe_b64encode(hashlib.sha256(v.encode()).digest()).decode().rstrip('=')
            return {'url': 'https://openrouter.ai/auth?' + urllib.parse.urlencode({'callback_url': a['back'] + '/login?s=' + s, 'code_challenge': c, 'code_challenge_method': 'S256'})}
        with self.lock:
            if a.get('op') == 'voice': self.d['voice'] = bool(a.get('v'))
            if a.get('op') == 'remove': self.d['keys'].pop(a.get('id'), None)
            if a.get('op') == 'notes': self.d['notes'] = bool(a.get('v'))
            self.save()
        return {}
    def back(self, code, s):
        """The browser returned from the OpenRouter sign-in we started."""
        p, self.login = self.login, None
        if not p or not secrets.compare_digest(p[1], s) or time.time() - p[2] > 900: return False
        r = json.load(get(AI['openrouter']['url'] + '/auth/keys', {'content-type': 'application/json'}, json.dumps({'code': code, 'code_verifier': p[0], 'code_challenge_method': 'S256'}).encode()))
        return self.add(r['key']) == 'openrouter'
    def hear(self, wav, lang, asking=False):
        """Speech to text at Groq. Only used when the user switched it on."""
        b = secrets.token_hex(12); part = lambda n, v: f'--{b}\r\ncontent-disposition: form-data; name="{n}"\r\n\r\n{v}\r\n'
        body = (part('model', 'whisper-large-v3-turbo') + part('language', 'en' if lang == 'en' else 'ja') + part('prompt', HINT['en' if lang == 'en' else 'ja'][bool(asking)]) + part('temperature', 0) + f'--{b}\r\ncontent-disposition: form-data; name="file"; filename="a.wav"\r\ncontent-type: audio/wav\r\n\r\n').encode() + wav + f'\r\n--{b}--\r\n'.encode()
        return json.load(get(AI['groq']['url'] + '/audio/transcriptions', {'authorization': 'Bearer ' + self.d['keys']['groq']['key'], 'content-type': 'multipart/form-data; boundary=' + b}, body, 6))['text'].strip()
    def stream(self, who, messages):
        a, k = AI[who], self.d['keys'][who]; last = None; full = 0; url, head = self.door(who, k['key'])
        for model in a.get('fix') or k['models']:
            if self.rest.get(who + model, 0) > time.time(): continue  # at its limit a moment ago
            for more in ([a['more'], {}] if a['more'] and (a['more'] is not LOW or re.search('gpt-oss|gemini', model)) else [{}]):
                body = json.dumps({'model': model, 'messages': messages, 'stream': True, 'temperature': .4, 'max_tokens': 900, **more}).encode()
                try: r = get(url + '/chat/completions', {**head, 'content-type': 'application/json'}, body, 20)
                except urllib.error.HTTPError as e:
                    last = e
                    if e.code == 429:
                        self.rest[who + model] = time.time() + 45; full += 1
                        if full > 1: raise  # the whole service is at its limit: do not keep the user waiting
                    if e.code in (400, 422) and more: continue
                    if e.code in (400, 404, 410, 422, 429, 500, 502, 503): break  # try this service's next model
                    raise
                said = False
                with r:
                    for line in r:
                        if not line.startswith(b'data:') or b'[DONE]' in line: continue
                        c = (json.loads(line[5:]).get('choices') or [{}])[0].get('delta', {}).get('content')
                        if isinstance(c, str) and (c.strip() or said): said = True; yield c
                if said: return
                break  # an empty answer: try the next model
        raise last or RuntimeError('empty')
    def ask(self, messages):
        """Pieces of the answer from the first service that can reply."""
        for who in [k for k in AI if k in self.d['keys'] and self.rest.get(k, 0) < time.time()] or [k for k in AI if k in self.d['keys']]:
            said = False
            try:
                for piece in self.stream(who, messages): said = True; self.used = AI[who]['name']; yield piece
                if said: return
                self.rest[who] = time.time() + 20
            except Exception as e:
                code = getattr(e, 'code', None); print(f'{who}: {code or type(e).__name__}', flush=True)  # never the question or the key
                self.rest[who] = time.time() + {429: 90, 401: 3600, 403: 3600}.get(code, 20)
                if said: return
        raise RuntimeError('no service answered')

SKY = [((0,), '晴れ', 'clear'), ((1, 2), '晴れ時々くもり', 'partly cloudy'), ((3,), 'くもり', 'cloudy'), ((45, 48), '霧', 'foggy'), ((51, 53, 55, 56, 57), '霧雨', 'drizzle'), ((61, 63, 65, 66, 67, 80, 81, 82), '雨', 'rain'), ((71, 73, 75, 77, 85, 86), '雪', 'snow'), ((95, 96, 99), '雷雨', 'thunderstorms')]
CITY = {'台北': 'Taipei', '台中': 'Taichung', '高雄': 'Kaohsiung', '新竹': 'Hsinchu', 'ソウル': 'Seoul', '上海': 'Shanghai', '北京': 'Beijing', '深圳': 'Shenzhen', '香港': 'Hong Kong', '新宿': 'Shinjuku', '渋谷': 'Shibuya'}
known = {}
def look(kind, q, lang):
    """The same question within ten minutes is answered from memory."""
    k = (kind, q, lang); old = known.get(k)
    if old and time.time() - old[0] < 600: return old[1]
    out = fetch(kind, q, lang)
    if len(known) > 200: known.clear()
    if out: known[k] = (time.time(), out)
    return out
def fetch(kind, q, lang):
    """Facts from free public services. Returns a small dict, or None when nothing was found."""
    ja, Q = lang != 'en', urllib.parse.quote
    if kind == 'weather':
        q = q or 'Tokyo'; g = None  # Japanese names are listed with their ending: 東京都, 大阪市
        for n in [CITY[q]] if q in CITY else [q] if q.isascii() else [q + '市', q + '都', q, q + '県', q + '区', q + '町']:
            g = json.load(get(f'https://geocoding-api.open-meteo.com/v1/search?name={Q(n)}&count=1&language={"ja" if ja else "en"}')).get('results')
            if g: break
        if not g: return None
        p = g[0]; w = json.load(get(f'https://api.open-meteo.com/v1/forecast?latitude={p["latitude"]}&longitude={p["longitude"]}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=2'))
        sky = lambda c: next(((a, b) for k, a, b in SKY if c in k), ('不明', 'unknown'))[0 if ja else 1]; d = w['daily']
        return {'place': p['name'], 'now': round(w['current']['temperature_2m']), 'sky': sky(w['current']['weather_code']), 'days': [{'sky': sky(d['weather_code'][i]), 'max': round(d['temperature_2m_max'][i]), 'min': round(d['temperature_2m_min'][i]), 'rain': d['precipitation_probability_max'][i]} for i in range(2)]}
    if kind == 'wiki':
        host = f'https://{"ja" if ja else "en"}.wikipedia.org'; s = json.load(get(f'{host}/w/api.php?action=query&list=search&srsearch={Q(q)}&srlimit=1&format=json'))['query']['search']
        if not s: return None
        t = json.load(get(f'{host}/api/rest_v1/page/summary/{Q(s[0]["title"].replace(" ", "_"), safe="")}')).get('extract', ''); t = re.sub(r'[（(][^（()）]*[)）]', '', t)
        if ja: t = re.sub(r'(?<=[^\x00-\x7f])\s+|\s+(?=[^\x00-\x7f])', '', t)
        parts = re.findall(r'[^。]+。' if ja else r'.+?[.!?](?:\s|$)', t); two = ''.join(parts[:2]).strip(); return {'title': s[0]['title'], 'text': two if len(two) < 300 else (parts or [t])[0].strip()[:400]}
    if kind == 'money':
        if not re.fullmatch('[A-Z]{3}>[A-Z]{3}', q): return None
        a, b = q.split('>'); r = json.load(get(f'https://open.er-api.com/v6/latest/{a}')); return {'rate': r['rates'][b]}
    if kind == 'holiday':
        n = datetime.now(); out = [h for y in (n.year, n.year + 1) for h in json.load(get(f'https://date.nager.at/api/v3/PublicHolidays/{y}/JP')) if h['date'] >= n.strftime('%Y-%m-%d')]
        return {'date': out[0]['date'], 'name': out[0]['localName' if ja else 'name']} if out else None
