// The small set of numbers that describe the avatar's face at one moment, plus the helpers that move them smoothly:
// ranges, a critically damped follower, seeded noise and a natural blink scheduler. Pure and deterministic given a seed.
import { clamp } from "./geometry";

export interface AvatarParams {
  /** 0 closed .. 1 wide open */
  mouthOpen: number;
  /** -0.3 slight frown .. 1 broad smile */
  smile: number;
  /** 0 eyes open .. 1 closed */
  blink: number;
  /** -0.6 furrowed .. 1 raised */
  brow: number;
  /** degrees */
  yaw: number;
  pitch: number;
  roll: number;
  /** where the eyes look, -1..1 */
  lookX: number;
  lookY: number;
  /** breathing, -1..1 */
  breath: number;
  /** 0..1: leaning in towards the viewer (a few percent bigger) */
  lean: number;
}

export const RANGES: Record<keyof AvatarParams, [number, number]> = {
  mouthOpen: [0, 1],
  smile: [-0.3, 1],
  blink: [0, 1],
  brow: [-0.6, 1],
  yaw: [-12, 12],
  pitch: [-10, 10],
  roll: [-8, 8],
  lookX: [-1, 1],
  lookY: [-1, 1],
  breath: [-1, 1],
  lean: [0, 1],
};

export const neutralParams = (): AvatarParams => ({ mouthOpen: 0, smile: 0.08, blink: 0, brow: 0, yaw: 0, pitch: 0, roll: 0, lookX: 0, lookY: 0, breath: 0, lean: 0 });

export function clampParams(p: AvatarParams): AvatarParams {
  const out = { ...p };
  for (const k of Object.keys(RANGES) as (keyof AvatarParams)[]) out[k] = clamp(Number.isFinite(p[k]) ? p[k] : 0, RANGES[k][0], RANGES[k][1]);
  return out;
}

/** Small fast seeded random numbers (mulberry32). */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Follows a target with no overshoot. halfLifeMs is how long it takes to cover half the distance. */
export class Follower {
  value: number;
  constructor(start = 0) {
    this.value = start;
  }
  step(target: number, dtMs: number, halfLifeMs: number): number {
    const k = 1 - Math.pow(0.5, dtMs / Math.max(1, halfLifeMs));
    this.value += (target - this.value) * k;
    return this.value;
  }
}

/** Slow, smooth wandering between -1 and 1 (a few sines with seeded phases): for the idle sway of the head. */
export class SmoothNoise {
  private phases: number[];
  private speeds: number[];
  constructor(rng: () => number, speeds = [0.11, 0.27, 0.43]) {
    this.speeds = speeds;
    this.phases = speeds.map(() => rng() * Math.PI * 2);
  }
  at(tSeconds: number): number {
    let v = 0;
    this.speeds.forEach((s, i) => (v += Math.sin(tSeconds * s * Math.PI * 2 + this.phases[i]) / this.speeds.length));
    return clamp(v * 1.3, -1, 1);
  }
}

/** Natural blinking: every 2 to 6 seconds, sometimes twice in a row. update() returns how closed the eyes are (0..1). */
export class BlinkScheduler {
  private untilNext: number;
  private phaseMs = -1; // < 0: not blinking
  private durationMs = 190;
  private pending = 0;
  constructor(private rng: () => number) {
    this.untilNext = this.gap();
  }
  private gap(): number {
    return 2000 + this.rng() * 4000;
  }
  /** slow = a sleepy, thoughtful blink (the "thinking" state) */
  update(dtMs: number, slow = false): number {
    if (this.phaseMs >= 0) {
      this.phaseMs += dtMs;
      const d = this.durationMs * (slow ? 1.8 : 1);
      if (this.phaseMs >= d) {
        this.phaseMs = -1;
        if (this.pending > 0) {
          this.pending--;
          this.untilNext = 120; // the second blink of a double blink follows almost at once
        } else this.untilNext = this.gap();
        return 0;
      }
      const t = this.phaseMs / d;
      // closes fast (first 38%), opens a little slower
      return t < 0.38 ? t / 0.38 : 1 - (t - 0.38) / 0.62;
    }
    this.untilNext -= dtMs;
    if (this.untilNext <= 0) {
      this.phaseMs = 0;
      this.durationMs = 170 + this.rng() * 60;
      this.pending = this.rng() < 0.18 ? 1 : 0;
    }
    return 0;
  }
  /** Start a blink right now (for example when the face first appears). */
  blinkNow(): void {
    if (this.phaseMs < 0) this.phaseMs = 0;
  }
}
