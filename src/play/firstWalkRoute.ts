// A very local route, not a GPS destination or a paid job. The first point is on dry paving,
// ~2.5 m back from the bank. The second is the DUN in public/data/kuching/landmarks.json.
export const VIEW = { x: 187.2, z: -177.8 };
export const DUN = { x: 377.05, z: -359.38 };
export const ARRIVAL = 1.9;
export const HOLD = 0.55;
export type WalkStep = 'walk' | 'look' | 'done' | 'off';

export interface WalkState {
  step: WalkStep;
  seconds: number;
}

export function bearing(x: number, z: number, yaw: number, goal: typeof VIEW): number {
  // The walking camera faces (-sin yaw, -cos yaw); clockwise angles point right on the HUD.
  const angle = Math.atan2(goal.x - x, z - goal.z) + yaw;
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

export function lookCue(x: number, z: number, yaw: number, pitch: number) {
  const angle = bearing(x, z, yaw, DUN);
  if (Math.abs(angle) > 0.18) return angle > 0 ? 'right' : 'left';
  if (pitch > 0.26) return 'up';
  if (pitch < -0.3) return 'down';
  return 'hold';
}

/** Call only for active on-foot frames. No timers, input injection, camera moves, rewards or saves. */
export function stepWalk(state: WalkState, x: number, z: number, yaw: number, pitch: number, dt: number): WalkState {
  if (state.step === 'off') return state;
  const distance = Math.hypot(VIEW.x - x, VIEW.z - z);
  // This arrow points directly across an open patch. Don't try to route through shops or across the river.
  if (distance > 18) return { step: 'off', seconds: 0 };
  if (state.step === 'done') return { step: state.seconds + dt >= 4 ? 'off' : 'done', seconds: state.seconds + dt };
  if (state.step === 'walk') return distance <= ARRIVAL ? { step: 'look', seconds: 0 } : state;
  // Leave enough room to stop naturally even at a run.
  if (distance > 5) return { step: 'walk', seconds: 0 };
  const seconds = lookCue(x, z, yaw, pitch) === 'hold' ? state.seconds + dt : 0;
  return { step: seconds >= HOLD ? 'done' : 'look', seconds: seconds >= HOLD ? 0 : seconds };
}
