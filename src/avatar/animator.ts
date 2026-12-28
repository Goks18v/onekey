// Combines the state, idle sway, blinking and lip-sync into AvatarParams, frame by frame.
import { LOOKS, transition, type AvatarState } from "./state";
import { BlinkScheduler, clampParams, Follower, makeRng, neutralParams, SmoothNoise, type AvatarParams } from "./params";
import { LipSync } from "./lipsync";
import { Wobble } from "./wobble";

const HALF_LIFE: Record<keyof AvatarParams, number> = {
  mouthOpen: 45, smile: 160, blink: 18, brow: 150, yaw: 260, pitch: 260, roll: 300, lookX: 140, lookY: 140, breath: 400, lean: 320,
};

export interface AvatarExtras {
  /** seconds since start (for idle motion) */
  t: number;
  /** microphone level while listening, else 0 */
  level: number;
  /** 0..1 how visible the orbiting "thinking" dots are */
  dots: number;
  /** clock for the dots' orbit */
  dotsT: number;
  /** 0..1 happy bounce after a success */
  bounce: number;
  /** the gentle float up and down, as a fraction of the head's width (positive is down) */
  float: number;
  state: AvatarState;
}

export class AvatarAnimator {
  state: AvatarState = "idle";
  /** text for the speech bubble (a notification, or "…" while thinking) */
  bubble = "";
  readonly lip: LipSync;
  private follow: Record<keyof AvatarParams, Follower>;
  private blinks: BlinkScheduler;
  private noiseYaw: SmoothNoise;
  private noisePitch: SmoothNoise;
  private noiseRoll: SmoothNoise;
  private noiseLook: SmoothNoise;
  private t = 0;
  private stateAge = 0;
  private params: AvatarParams = neutralParams();
  private listenLevel = 0;
  private dotsAlpha = new Follower(0);
  private dotsClock = 0;
  private wobble: Wobble;
  private floatFrac = 0;

  constructor(seed = 1) {
    const rng = makeRng(seed);
    this.lip = new LipSync(seed + 13);
    this.wobble = new Wobble(seed);
    this.blinks = new BlinkScheduler(rng);
    this.noiseYaw = new SmoothNoise(rng);
    this.noisePitch = new SmoothNoise(rng, [0.09, 0.21, 0.37]);
    this.noiseRoll = new SmoothNoise(rng, [0.07, 0.19, 0.31]);
    this.noiseLook = new SmoothNoise(rng, [0.13, 0.31, 0.47]);
    const n = neutralParams();
    this.follow = Object.fromEntries((Object.keys(n) as (keyof AvatarParams)[]).map((k) => [k, new Follower(n[k])])) as Record<keyof AvatarParams, Follower>;
  }

  setState(state: AvatarState, text = ""): void {
    this.state = transition(this.state, { type: "state", state });
    this.stateAge = 0;
    this.bubble = state === "notify" ? text : "";
    if (state === "speaking") this.blinks.blinkNow();
  }

  /** The speech started: the mouth follows `text`. */
  speak(text: string, rate = 1): void {
    this.lip.start(text, rate);
    this.setState("speaking");
  }

  speakEnd(): void {
    this.lip.stop();
    this.state = transition(this.state, { type: "speakEnd" });
    this.stateAge = 0;
  }

  /** The microphone level (0..1) while the assistant is listening: the bot's ring and ears follow it. */
  setListenLevel(level: number): void {
    this.listenLevel = Math.max(0, Math.min(1, level));
  }

  /** Extra animation inputs that are not part of a face: used by the bot character. */
  get extras(): AvatarExtras {
    const age = this.stateAge;
    return {
      t: this.t,
      level: this.state === "listening" ? this.listenLevel : 0,
      dots: this.dotsAlpha.value,
      dotsT: this.dotsClock,
      bounce: this.state === "success" ? Math.exp(-age / 420) * Math.abs(Math.sin(age / 105)) : 0,
      float: this.floatFrac,
      state: this.state,
    };
  }

  /** The audio level (0..1) from the real voice, when there is one. */
  setMouthLevel(level: number | null): void {
    this.lip.setLevel(level);
  }

  get current(): AvatarParams {
    return this.params;
  }

  update(dtMs: number): AvatarParams {
    const dt = Math.min(100, Math.max(0, dtMs));
    this.t += dt / 1000;
    this.stateAge += dt;
    const look = LOOKS[this.state];
    if (look.holdMs > 0 && this.stateAge >= look.holdMs) {
      this.state = transition(this.state, { type: "timeout" });
      this.stateAge = 0;
      this.bubble = "";
    }
    const L = LOOKS[this.state];
    const target = clampParams({
      ...neutralParams(),
      ...L.target,
      mouthOpen: this.lip.update(dt),
      blink: this.blinks.update(dt, L.slowBlink),
      yaw: this.noiseYaw.at(this.t) * 3.2 * L.sway + (L.target.lookX ?? 0) * 2,
      pitch: this.noisePitch.at(this.t) * 2.2 * L.sway + (L.target.lookY ?? 0) * -2,
      roll: (L.target.roll ?? 0) + this.noiseRoll.at(this.t) * 0.5 * L.sway,
      lookX: (L.target.lookX ?? 0) + this.noiseLook.at(this.t) * 0.12,
      lookY: (L.target.lookY ?? 0) + this.noiseLook.at(this.t + 9) * 0.08,
      breath: Math.sin(this.t * 1.5),
    });
    this.dotsAlpha.step(L.dots ? 1 : 0, dt, 140);
    this.dotsClock += dt / 1000;
    if (this.state === "notify") target.pitch = Math.max(-10, Math.min(10, target.pitch + Math.sin(this.stateAge / 150) * Math.exp(-this.stateAge / 1400) * 7)); // a gentle nod
    const out = { ...target };
    for (const k of Object.keys(out) as (keyof AvatarParams)[]) out[k] = this.follow[k].step(target[k], dt, HALF_LIFE[k]);
    out.blink = target.blink; // blinks already have their own timing
    // the constant gentle wobble is added after smoothing, so it is not softened away
    const wv = this.wobble.update(dt, this.state, this.t);
    out.roll += wv.roll;
    this.floatFrac = wv.float;
    this.params = clampParams(out);
    return this.params;
  }

  get thinkingDots(): boolean {
    return LOOKS[this.state].dots;
  }
}
