"""Speech to text on this PC (Whisper). Audio is held in memory only and never leaves the machine."""
import io, os, re, wave
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
HINT = {
    'ja': 'ワンキー、静音モードにして。性能モードにして。カメラをオフにして。充電を80%で止めて。画面を明るくして。音量を下げて。今の温度は？PCを診断して。元に戻して。',
    'en': 'OneKey, quiet mode. Performance mode. Turn off the camera. Limit charging to 80%. Volume up. How hot is my PC? Check my PC. Undo.',
}
def samples(wav: bytes):
    """16-bit mono WAV -> float samples at 16 kHz."""
    with wave.open(io.BytesIO(wav)) as w:
        if w.getsampwidth() != 2 or w.getnchannels() != 1: raise ValueError('need 16-bit mono WAV')
        x, rate = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768, w.getframerate()
    if rate == 16000: return x
    k = max(1, round(rate / 16000)); x = np.convolve(x, np.ones(k) / k, 'same') if k > 1 else x
    return np.interp(np.arange(0, len(x), rate / 16000), np.arange(len(x)), x).astype(np.float32)

ALIKE = re.compile('性能|静音|性音|声音|正音|セイオン|せいおん|せいのう')  # quiet and performance mode: the quick model takes one for the other, the larger one does not
ASK = {'ja': 'はい。いいえ。はい、お願いします。いいえ、やめて。', 'en': 'Yes. No. Yes, please. No, cancel.'}  # while a yes/no question is open

def voiced(x):
    """Seconds of human voice in the clip (Silero voice detector)."""
    from faster_whisper.vad import VadOptions, get_speech_timestamps
    x = np.concatenate([x, np.zeros(8000, np.float32)])
    return sum(t['end'] - t['start'] for t in get_speech_timestamps(x, VadOptions(threshold=.5, min_speech_duration_ms=100, speech_pad_ms=0))) / 16000

def quick(model):
    """Whisper always works through 30 seconds, even for one short sentence. Clips up to 6 seconds get a shorter window: the same words, more than three times as fast."""
    full = model.encode; model.clip = 0
    def encode(f):
        n = model.clip * 100
        return full(f[..., :max(300, int(-(-(n + 200) // 100) * 100))] if 0 < n <= 600 and f.shape[-1] == 3000 else f)
    model.encode = encode; return model

class Ear:
    def __init__(self, size='base'):
        from faster_whisper import WhisperModel
        self.model = quick(WhisperModel(os.path.join(HERE, 'models', size), device='cpu', compute_type='int8', cpu_threads=6))
        self.deep = None
    def load_deep(self):
        """The larger model, for sentences the quick one did not get."""
        from faster_whisper import WhisperModel
        d = os.path.join(HERE, 'models', 'small')
        if os.path.exists(os.path.join(d, 'model.bin')) and os.path.exists(os.path.join(d, 'tokenizer.json')): self.deep = quick(WhisperModel(d, device='cpu', compute_type='int8', cpu_threads=6))
    def warm(self):  # the first call is slow; make it before anyone speaks
        x = np.zeros(16000, np.float32); voiced(x); list(self.model.transcribe(x, language='ja', beam_size=1, without_timestamps=True, max_new_tokens=4)[0])
    def talk(self, wav: bytes, pair):
        """For the interpreter: which of the two languages was spoken, and what was said."""
        x = samples(wav)
        if voiced(x) < .25: return {'text': '', 'lang': pair[0]}
        return self.words(x, pair)
    def words(self, x, pair):
        """The same for sound that is known to hold a voice; `pair` may name up to four languages."""
        o = dict(beam_size=1, temperature=0, condition_on_previous_text=False, vad_filter=False, without_timestamps=True, max_new_tokens=160)
        def run(model, lang=None):
            model.clip = len(x) / 16000
            seg, info = model.transcribe(x, language=lang, **o); odds = dict(info.all_language_probs or [(lang, 1)])
            if lang is None and info.language not in pair: return run(model, max(pair, key=lambda l: odds.get(l, 0)))
            s = [s for s in seg if not (s.no_speech_prob > .75 and s.avg_logprob < -.8)]
            return ''.join(k.text for k in s).strip(), info.language, float(np.mean([k.avg_logprob for k in s])) if s else -9.
        text, lang, sure = run(self.model)  # the sound is analysed once for both the language and the words
        if self.deep and sure < -.55: text, lang, sure = run(self.deep, lang)
        return {'text': text, 'lang': lang, 'sure': round(sure, 2)}
    def tongue(self, wav: bytes, lang='ja'):
        """(Japanese or English, was there a voice). The screen's language wins unless the other one is clearly spoken."""
        x = samples(wav)
        if voiced(x) < .15: return lang, False
        other = 'en' if lang == 'ja' else 'ja'; self.model.clip = len(x) / 16000
        odds = dict(self.model.detect_language(x)[2]); a, b = odds.get(lang, 0), odds.get(other, 0)
        return (other if b > .5 and b > a * 2.5 else lang), True
    def hear(self, wav: bytes, lang='ja', asking=False, deep=False, notes=False):
        x = samples(wav)
        if voiced(x) < .15: return ''  # no human voice: Whisper would otherwise invent one of the hinted commands
        lang = lang if lang in HINT else 'ja'
        model = self.deep if deep and self.deep else self.model
        model.clip = len(x) / 16000; seg, _ = model.transcribe(x, language=lang, beam_size=1, temperature=0, initial_prompt=None if notes else (ASK if asking else HINT)[lang], condition_on_previous_text=False, vad_filter=False, without_timestamps=True, max_new_tokens=220 if notes else 48)
        out = [s for s in seg if not (s.no_speech_prob > .75 and s.avg_logprob < -.8)]  # room noise, not speech
        text = ''.join(s.text for s in out).strip()
        if model is self.model and self.deep and not notes and ALIKE.search(text): return self.hear(wav, lang, asking, True)
        return text
