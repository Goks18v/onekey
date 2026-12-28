// Mouth movement while the assistant speaks, from the text alone (no audio is needed): each word opens the mouth in
// proportion to its vowels and the word boundary events of the speech engine keep it in step. If audio levels are
// available they take over (setLevel), behind the same interface.
import { clamp } from "./geometry";
import { makeRng } from "./params";

const LATIN_VOWELS = /[aeiouyAEIOUY]+/g;
const KANA = /[ぁ-ゟァ-ヺ]/g;
const KANJI = /[㐀-鿿]/g;

/** Rough syllable count: vowel groups for Latin text, kana count for Japanese (kanji count as two). */
export function syllables(word: string): number {
  const latin = (word.match(LATIN_VOWELS) ?? []).length;
  const kana = (word.match(KANA) ?? []).length;
  const kanji = (word.match(KANJI) ?? []).length;
  return Math.max(1, latin + Math.round(kana * 0.8) + kanji * 2);
}

/** How wide the mouth opens for a word (0.3 .. 0.9). */
export function wordOpening(word: string): number {
  const open = (word.match(/[aáàäoóòöâ]/gi) ?? []).length + (word.match(/[あかさたなはまやらわアカサタナハマヤラワ]/g) ?? []).length;
  const n = syllables(word);
  return clamp(0.34 + 0.09 * n + 0.08 * Math.min(2, open), 0.3, 0.9);
}

export interface Word {
  text: string;
  start: number; // char index in the text
  syllables: number;
  opening: number;
}

export function splitWords(text: string): Word[] {
  const out: Word[] = [];
  const re = /[^\s.,;:!?。、！？…]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    // Japanese has no spaces: break long runs into chunks of about four characters so the mouth keeps moving.
    if (/[぀-鿿]/.test(m[0]) && m[0].length > 5) {
      for (let i = 0; i < m[0].length; i += 4) {
        const chunk = m[0].slice(i, i + 4);
        out.push({ text: chunk, start: m.index + i, syllables: syllables(chunk), opening: wordOpening(chunk) });
      }
    } else out.push({ text: m[0], start: m.index, syllables: syllables(m[0]), opening: wordOpening(m[0]) });
  }
  return out;
}

const SYLLABLE_MS = 95;
const GAP_MS = 60;

export class LipSync {
  private words: Word[] = [];
  private index = 0; // the word being spoken
  private wordT = 0; // ms into it
  private gapLeft = 0;
  private active = false;
  private level: number | null = null;
  private rate = 1;
  private jitter = 0;
  private rng: () => number;

  constructor(seed = 7) {
    this.rng = makeRng(seed);
  }

  get speaking(): boolean {
    return this.active;
  }

  start(text: string, rate = 1): void {
    this.words = splitWords(text);
    this.index = 0;
    this.wordT = 0;
    this.gapLeft = 0;
    this.rate = clamp(rate, 0.5, 2.5);
    this.active = true;
  }

  stop(): void {
    this.active = false;
    this.words = [];
    this.level = null;
  }

  /** The speech engine reached a word: jump to it so the mouth stays in step with the voice. */
  boundary(charIndex: number): void {
    if (!this.active || !this.words.length) return;
    let k = this.words.findIndex((w) => w.start >= charIndex);
    if (k < 0) k = this.words.length - 1;
    this.index = k;
    this.wordT = 0;
    this.gapLeft = 0;
  }

  /** Audio-driven mouth (0..1), or null to go back to the text-driven one. */
  setLevel(level: number | null): void {
    this.level = level === null ? null : clamp(level, 0, 1);
  }

  /** Advance by dtMs and return the mouth opening (0..1). */
  update(dtMs: number): number {
    if (this.level !== null) return this.level;
    if (!this.active) return 0;
    this.jitter += (this.rng() * 2 - 1 - this.jitter) * Math.min(1, dtMs / 90);
    if (this.index >= this.words.length) return 0.06 + 0.03 * this.jitter; // the words ran out before the voice did: hold still
    const w = this.words[this.index];
    if (this.gapLeft > 0) {
      this.gapLeft -= dtMs;
      return 0.05;
    }
    const dur = (w.syllables * SYLLABLE_MS) / this.rate;
    this.wordT += dtMs;
    if (this.wordT >= dur) {
      this.index++;
      this.wordT = 0;
      this.gapLeft = GAP_MS / this.rate;
      return 0.08;
    }
    const t = this.wordT / dur;
    // one bump per syllable, with the mouth never fully shut inside a word
    const bumps = 0.55 + 0.45 * Math.abs(Math.sin(Math.PI * t * w.syllables));
    return clamp(w.opening * bumps * (0.9 + 0.1 * this.jitter), 0, 1);
  }
}
