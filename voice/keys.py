"""The setup of the dedicated key: which key it is and what each way of pressing it does."""
import json, os, re
FILE = os.environ.get('ONEKEY_KEYSET') or os.path.expanduser('~/.local/share/onekey/keyset.json')
MODS = {'ctrl': 2, 'alt': 1, 'shift': 4, 'win': 8}
CODES = {**{f'f{i}': 0x6F + i for i in range(1, 25)}, 'pause': 0x13, 'scroll': 0x91, 'insert': 0x2D, 'home': 0x24, 'end': 0x23, 'pageup': 0x21, 'pagedown': 0x22, 'space': 0x20, **{c: ord(c.upper()) for c in 'abcdefghijklmnopqrstuvwxyz0123456789'}}
def code(name):
    """'ctrl+alt+o' -> (modifiers, key code) for Windows, or None. A letter, digit, space or cursor key needs two helper keys, so normal typing and common shortcuts are never taken away."""
    if not isinstance(name, str): return None
    *mods, key = name.split('+')
    if key not in CODES or len(set(mods)) != len(mods) or any(m not in MODS for m in mods): return None
    if not (key[0] == 'f' and key[1:].isdigit() or key in ('pause', 'scroll', 'insert')) and len(mods) < 2: return None
    return 0x4000 + sum(MODS[m] for m in mods), CODES[key]
WAYS = ('tap', 'double', 'hold')
DIRECT = {'browser', 'shot', 'lock', 'mute', 'calc', 'notepad'}  # done by Windows at once, without the OneKey page
PAGE = {'open', 'mode', 'notes', 'meeting', 'focus', 'play', 'clip', 'plan', 'brief'}
DEFAULT = {'key': 'ctrl+alt+o', 'tap': 'open', 'double': 'mode', 'hold': 'notes'}
def clean(c):
    c = c if isinstance(c, dict) else {}; out = dict(DEFAULT)
    if code(c.get('key')): out['key'] = c['key']
    for w in WAYS:
        v = c.get(w)
        if isinstance(v, str) and (v in DIRECT | PAGE or re.fullmatch(r'say:[^\n\r]{1,120}', v)): out[w] = v
    return out
def load():
    try:
        with open(FILE, encoding='utf-8') as f: return clean(json.load(f))
    except (OSError, ValueError): return dict(DEFAULT)
def save(c):
    c = clean(c); os.makedirs(os.path.dirname(FILE), exist_ok=True)
    with open(os.open(FILE + '.new', os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), 'w', encoding='utf-8') as f: json.dump(c, f, ensure_ascii=False)
    os.replace(FILE + '.new', FILE); return c
