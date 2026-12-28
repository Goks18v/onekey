// What the avatar is doing, and how that shows on its face. A small, pure state table.
import type { AvatarParams } from "./params";

export type AvatarState = "hidden" | "idle" | "listening" | "thinking" | "speaking" | "success" | "error" | "notify";

export const ALL_STATES: AvatarState[] = ["hidden", "idle", "listening", "thinking", "speaking", "success", "error", "notify"];

export interface StateLook {
  /** the resting values this state pulls the face towards (mouth and blink are driven separately) */
  target: Partial<AvatarParams>;
  /** sway of the head: 1 = normal idle sway */
  sway: number;
  slowBlink: boolean;
  /** states that end by themselves after this many ms and return to idle (0 = stay) */
  holdMs: number;
  /** show the small "…" bubble */
  dots: boolean;
}

export const LOOKS: Record<AvatarState, StateLook> = {
  hidden: { target: {}, sway: 0.4, slowBlink: false, holdMs: 0, dots: false },
  idle: { target: { smile: 0.1, brow: 0, lookX: 0, lookY: 0, lean: 0, roll: 0 }, sway: 1, slowBlink: false, holdMs: 0, dots: false },
  listening: { target: { smile: 0.12, brow: 0.28, lookX: 0, lookY: 0, lean: 0.55, roll: 1.2 }, sway: 0.5, slowBlink: false, holdMs: 0, dots: false },
  thinking: { target: { smile: 0, brow: 0.18, lookX: -0.6, lookY: -0.55, lean: 0, roll: -3 }, sway: 0.7, slowBlink: true, holdMs: 0, dots: true },
  speaking: { target: { smile: 0.18, brow: 0.08, lookX: 0, lookY: 0.02, lean: 0.2, roll: 0 }, sway: 1.2, slowBlink: false, holdMs: 0, dots: false },
  success: { target: { smile: 0.75, brow: 0.2, lookX: 0, lookY: 0, lean: 0.1, roll: 0 }, sway: 0.8, slowBlink: false, holdMs: 2200, dots: false },
  error: { target: { smile: -0.25, brow: -0.35, lookX: 0, lookY: 0.1, lean: 0, roll: -1.5 }, sway: 0.4, slowBlink: false, holdMs: 3000, dots: false },
  notify: { target: { smile: 0.35, brow: 0.35, lookX: 0.15, lookY: 0, lean: 0.4, roll: 2 }, sway: 0.8, slowBlink: false, holdMs: 4500, dots: false },
};

export type AvatarEvent =
  | { type: "state"; state: AvatarState }
  | { type: "speakEnd" }
  | { type: "timeout" };

/** The next state for an event. Speaking ends in idle; the short states time out into idle; "hidden" is only left by an explicit state. */
export function transition(current: AvatarState, event: AvatarEvent): AvatarState {
  switch (event.type) {
    case "state":
      return event.state;
    case "speakEnd":
      return current === "speaking" ? "idle" : current;
    case "timeout":
      return LOOKS[current].holdMs > 0 ? "idle" : current;
  }
}

/** True for states in which the head should be on screen when it is set to "only when active". */
export const isActiveState = (s: AvatarState): boolean => s !== "hidden" && s !== "idle";
