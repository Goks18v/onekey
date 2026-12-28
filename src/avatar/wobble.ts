// The assistant never sits perfectly still: a soft, continuous sway (a degree or two of roll) and a gentle float up and down,
// one slow cycle every three to four seconds with a little random variation. It is a touch livelier while speaking and
// listening and calmer while thinking. Pure and deterministic for a seed.
import { clamp } from "./geometry";
import { Follower, SmoothNoise, makeRng } from "./params";
import type { AvatarState } from "./state";

export interface WobbleLook {
  /** roll amplitude in degrees */
  roll: number;
  /** vertical float amplitude as a fraction of the head's width (0.017 is about 3.7 px on a 220 px head) */
  float: number;
  /** seconds per cycle */
  period: number;
}

export const WOBBLE: Record<AvatarState, WobbleLook> = {
  hidden: { roll: 1.2, float: 0.0135, period: 4.2 },
  idle: { roll: 1.8, float: 0.017, period: 3.6 },
  listening: { roll: 2.2, float: 0.02, period: 3.0 },
  thinking: { roll: 1.0, float: 0.0135, period: 4.4 },
  speaking: { roll: 2.4, float: 0.021, period: 2.9 },
  success: { roll: 2.0, float: 0.019, period: 3.2 },
  error: { roll: 1.0, float: 0.0135, period: 4.2 },
  notify: { roll: 2.2, float: 0.02, period: 3.2 },
};

export interface WobbleValue {
  /** degrees, positive leans right */
  roll: number;
  /** fraction of the head's width, positive is down */
  float: number;
}

export class Wobble {
  private phase: number;
  private amp: { roll: Follower; float: Follower };
  private speedNoise: SmoothNoise;
  private ampNoise: SmoothNoise;
  private second: number;

  constructor(seed = 1) {
    const rng = makeRng(seed + 101);
    this.phase = rng() * Math.PI * 2;
    this.second = rng() * Math.PI * 2;
    this.speedNoise = new SmoothNoise(rng, [0.05, 0.09]);
    this.ampNoise = new SmoothNoise(rng, [0.07, 0.13]);
    this.amp = { roll: new Follower(WOBBLE.idle.roll), float: new Follower(WOBBLE.idle.float) };
  }

  update(dtMs: number, state: AvatarState, tSeconds: number): WobbleValue {
    const look = WOBBLE[state];
    const dt = clamp(dtMs, 0, 100);
    const a = this.amp.roll.step(look.roll, dt, 600);
    const f = this.amp.float.step(look.float, dt, 600);
    const speed = 1 + 0.12 * this.speedNoise.at(tSeconds); // the pace drifts a little, so it never looks mechanical
    this.phase += ((dt / 1000) * Math.PI * 2 * speed) / look.period;
    const vary = 1 + 0.12 * this.ampNoise.at(tSeconds);
    return {
      // a faint second wave makes the sway irregular without hiding the main rhythm
      roll: a * vary * (Math.sin(this.phase) + 0.22 * Math.sin(this.phase * 0.53 + this.second)),
      float: f * vary * Math.sin(this.phase + 1.15),
    };
  }
}
