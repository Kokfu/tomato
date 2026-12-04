// P3 (PLAN_SOUTH.md), "quality that adapts by itself". Replaces the V8 adaptive render resolution.
//
// While the mean frame time of a few seconds stays over budget, the render scale (a share of the preset's pixel ratio)
// goes down a small step at a time, never below 0.75. If it is at the floor and the frames are still over budget, the
// streets fill up to fewer vehicles and walkers (those there drive and walk away; none vanishes). With clear headroom
// everything comes back up in the reverse order. Geography and collision never change.
//
// A shorter full-detail radius and fewer trees were measured and dropped (docs/south/p3/NOTES.md): both showed (distant
// trees without trunks, missing planting) and together with the crowd they saved only 0.3 ms a frame on the phone.
//
// The mean is used, not single frames: Chrome on the phone presents at 16.7 / 33.3 / 50 ms, so a frame is one of those.
// Phone speed (docs/perf-phone/NOTES.md): a window is also over budget when more than 10 % of its frames take two
// vsyncs or more (> 25 ms), and has headroom only with under 5 %. Once the phone's old-town frames stopped being limited
// by Chrome's compositor (no HUD blur on Low), a mean of 21 ms meant 28 % of frames at two vsyncs and a p95 of 36 ms,
// under the 22.5 ms mean that P3 calibrated. (About a third of two-vsync frames measure over 33 ms, so p95 <= 33 needs
// fewer than ~15 % of them.)
//
// Nothing here may oscillate:
//  - "over budget" (22.5 ms) and "headroom" (18.5 ms) are far apart, and between them nothing changes;
//  - a change is followed by a settling second that is not measured, and by a full window;
//  - going up needs several windows in a row with headroom;
//  - if a step up is undone shortly after, the next step up waits longer, and longer again each time.
//
// It also keeps the old scaler's safety net: a display capped at 30 Hz (battery saver) or a device that is not limited
// by pixels gets its full resolution back.
//
// No DOM and no three.js: the game feeds it frame times, Node unit tests do the same.

/** Share of the preset's pixel ratio, from the preset itself down to the floor. */
export const SCALE_STEPS: readonly number[] = [1, 0.95, 0.9, 0.85, 0.8, 0.75];

/** What gives way once the render scale is at its floor, one row more at each step. */
export interface Detail {
  /** Share of the preset's vehicles and walkers the streets are filled up to (those already there stay). */
  crowd: number;
}

export const DETAIL_STEPS: readonly Detail[] = [{ crowd: 1 }, { crowd: 0.65 }];

export interface AdaptiveConfig {
  /** Seconds of frames per measurement. */
  windowS: number;
  /** Seconds after a change (or a pause, or a jump to another place) that are not measured. */
  settleS: number;
  /** A window whose mean frame time is over this is over budget (p95 of 33 ms on the phone is a mean of about 22 ms). */
  overMs: number;
  /** A window with more than this share of frames longer than `slowMs` (two vsyncs or more at 60 Hz) is over budget too, */
  overSlow: number;
  /** ... and one has headroom only with less than this share. */
  underSlow: number;
  slowMs: number;
  /** A window whose mean is under this has headroom. */
  underMs: number;
  /** Windows in a row with headroom before a step up. */
  upWindows: number;
  /** Windows in a row over budget before a detail step down (render scale steps need one). */
  detailWindows: number;
  /** A step down this many seconds or less after a step up means the step up was wrong. */
  failS: number;
  /** After a wrong step up, no step up for this long; doubled each further time, up to `backoffMaxS`. */
  backoffS: number;
  backoffMaxS: number;
  /** A step up that has held this long clears the back-off. */
  forgetS: number;
  /** At the floor of the render scale, (nearly) every frame at least `capMs` long and within `capFlat` of the mean:
   *  the frame rate is capped (a 30 Hz battery saver, a throttled window), not limited by anything adaptation can lower. */
  capMs: number;
  capFlat: number;
  /** The whole descent to the floor made the mean less than this much shorter: pixels are not the limit. */
  noGain: number;
  /** Seconds the render scale (or everything, for a capped display) is then left alone; doubled each further time,
   *  up to `lockMaxS`. */
  lockS: number;
  lockMaxS: number;
  /** ... if the player stayed within this many metres, and this recently, so the two means are of the same scene. */
  samePlaceM: number;
  sameTimeS: number;
}

export const ADAPTIVE: AdaptiveConfig = {
  windowS: 3, settleS: 1, overMs: 22.5, overSlow: 0.1, underSlow: 0.05, slowMs: 25, underMs: 18.5, upWindows: 3, detailWindows: 2,
  failS: 30, backoffS: 45, backoffMaxS: 360, forgetS: 90,
  capMs: 30, capFlat: 0.9, noGain: 0.04, lockS: 180, lockMaxS: 1440, samePlaceM: 40, sameTimeS: 45,
};

/** One change the controller made (the log the bench reads). */
export interface Change { t: number; scale: number; detail: number; meanMs: number; why: 'over' | 'headroom' | 'capped' | 'not-pixels' }

/** A single frame longer than this is a stall (a hidden tab, a debugger), not a frame: left out. */
const STALL_S = 0.25;
/** A frame counts at most this much, so one hitch does not outweigh a window. */
const MAX_FRAME_S = 0.1;
/** A move of more than this between two frames is a teleport: the new place is loading. */
const JUMP_M = 60;
const JUMP_SETTLE_S = 3;

export class AdaptiveQuality {
  enabled = true;
  readonly cfg: AdaptiveConfig;
  /** Index into SCALE_STEPS and DETAIL_STEPS. */
  scaleStep = 0;
  detailStep = 0;
  /** The last 200 changes. */
  readonly log: Change[] = [];
  /** Mean frame time of the last full window, ms (0 before the first). */
  meanMs = 0;
  windows = 0;
  private forced: [number, number] | null = null;
  private t = 0;
  private acc = 0;
  /** The frame times of the window being measured, seconds. */
  private frames: number[] = [];
  private settle = 0;
  private over = 0;
  private under = 0;
  /** When the last step up was made, while it has not proved wrong or right yet. */
  private trial: number | null = null;
  private backoff = 0;
  private upBlocked = 0;
  private scaleLocked = 0;
  private allLocked = 0;
  /** How often the render scale has been found useless since it last brought the frames within budget. */
  private useless = 0;
  /** Where the descent of the render scale began, to see afterwards whether it helped. */
  private descent: { meanMs: number; x: number; z: number; t: number } | null = null;
  private px = NaN;
  private pz = NaN;

  constructor(cfg: Partial<AdaptiveConfig> = {}) { this.cfg = { ...ADAPTIVE, ...cfg }; }

  get scale(): number { return SCALE_STEPS[this.scaleStep]; }
  get detail(): Detail { return DETAIL_STEPS[this.detailStep]; }

  /** Back to the chosen preset (a new preset, or adaptation switched off). */
  reset(): void {
    [this.scaleStep, this.detailStep] = this.forced ?? [0, 0];
    this.trial = null; this.backoff = 0; this.upBlocked = this.scaleLocked = this.allLocked = this.useless = 0;
    this.descent = null;
    this.restart(this.cfg.settleS);
  }

  /** Throw away the window being measured and wait `settle` seconds (pause, teleport, a change). */
  private restart(settle: number): void {
    this.acc = 0;
    this.frames.length = 0;
    this.over = this.under = 0;
    this.settle = Math.max(this.settle, settle);
  }

  /**
   * One frame of `dt` seconds. `running` is false behind the start screen and the pause menu. (x, z): where the player is.
   * True when the render scale or the detail step changed.
   */
  tick(dt: number, running = true, x = 0, z = 0): boolean {
    if (!this.enabled) return false;
    const jumped = Math.hypot(x - this.px, z - this.pz) > JUMP_M;
    this.px = x; this.pz = z;
    if (!running) { this.restart(this.cfg.settleS); return false; }
    this.t += Math.min(dt, 1);
    if (jumped) { this.descent = null; this.restart(JUMP_SETTLE_S); return false; }
    if (this.settle > 0) { this.settle -= dt; return false; }
    if (dt > STALL_S || dt <= 0) return false;
    const f = Math.min(dt, MAX_FRAME_S);
    this.acc += f;
    this.frames.push(f);
    if (this.acc < this.cfg.windowS) return false;
    const sorted = this.frames.sort((a, b) => a - b);
    const mean = (this.acc / sorted.length) * 1000, fast = sorted[Math.floor(sorted.length * 0.05)] * 1000;
    let n = sorted.length;
    while (n > 0 && sorted[n - 1] * 1000 > this.cfg.slowMs) n--;
    const slow = (sorted.length - n) / sorted.length;
    this.acc = 0;
    this.frames.length = 0;
    this.meanMs = mean;
    this.windows++;
    return this.decide(mean, fast, x, z, slow);
  }

  /** `fast`: the 5th percentile of the window's frame times, ms; `slow`: the share of them longer than `slowMs`. */
  private decide(mean: number, fast: number, x: number, z: number, slow = 0): boolean {
    const c = this.cfg;
    if (mean > c.overMs || slow > c.overSlow) { this.over++; this.under = 0; } else if (mean < c.underMs && slow < c.underSlow) { this.under++; this.over = 0; } else { this.over = this.under = 0; }
    if (this.trial !== null && this.t - this.trial > c.forgetS) { this.trial = null; this.backoff = 0; }
    if (this.over) return this.down(mean, fast, x, z);
    // At the floor and within budget: the fewer pixels did their work, and that descent needs no further look.
    if (this.scaleStep === SCALE_STEPS.length - 1) { this.descent = null; this.useless = 0; }
    if (this.under >= c.upWindows && this.t >= this.upBlocked) return this.up(mean);
    return false;
  }

  private down(mean: number, fast: number, x: number, z: number): boolean {
    const c = this.cfg, floor = SCALE_STEPS.length - 1;
    if (this.t < this.allLocked) return false;
    if (this.scaleStep === floor && this.descent) {
      const d = this.descent;
      this.descent = null;
      // Did little more than half the pixels make the frames any shorter than before the first step?
      const gain = (d.meanMs - mean) / d.meanMs;
      if (this.t - d.t <= c.sameTimeS && gain < c.noGain && gain > -0.15) {
        // Every frame equally slow too: the frame rate is capped, and nothing here would change that.
        if (this.detailStep === 0 && fast >= c.capMs && fast >= c.capFlat * mean) {
          this.scaleStep = 0;
          this.allLocked = this.t + this.lockFor();
          return this.changed(mean, 'capped');
        }
        // In the same place and soon after: pixels are not what limits this device.
        if (Math.hypot(x - d.x, z - d.z) <= c.samePlaceM) {
          this.scaleStep = 0;
          this.scaleLocked = this.t + this.lockFor();
          return this.changed(mean, 'not-pixels');
        }
      }
    }
    if (this.scaleStep < floor && this.t >= this.scaleLocked) {
      if (this.scaleStep === 0) this.descent = { meanMs: mean, x, z, t: this.t };
      this.scaleStep++;
    } else if (this.detailStep < DETAIL_STEPS.length - 1 && this.over >= c.detailWindows) {
      this.detailStep++;
    } else return false;
    if (this.trial !== null && this.t - this.trial <= c.failS) {
      // the last step up was wrong: wait before trying again, longer each time
      this.backoff = this.backoff ? Math.min(c.backoffMaxS, this.backoff * 2) : c.backoffS;
      this.upBlocked = this.t + this.backoff;
    }
    this.trial = null;
    return this.changed(mean, 'over');
  }

  /** Seconds to leave the render scale alone, this time. */
  private lockFor(): number {
    return Math.min(this.cfg.lockMaxS, this.cfg.lockS * 2 ** this.useless++);
  }

  private up(mean: number): boolean {
    if (this.detailStep > 0) this.detailStep--;
    else if (this.scaleStep > 0) this.scaleStep--;
    else return false;
    this.descent = null;
    this.trial = this.t;
    return this.changed(mean, 'headroom');
  }

  private changed(mean: number, why: Change['why']): boolean {
    this.log.push({ t: +this.t.toFixed(1), scale: this.scale, detail: this.detailStep, meanMs: +mean.toFixed(1), why });
    if (this.log.length > 200) this.log.shift();
    this.restart(this.cfg.settleS);
    return true;
  }

  /** Diagnostic (`?adaptforce=scaleStep,detailStep`): hold these steps and measure what they cost; no adaptation. */
  force(scaleStep: number, detailStep: number): void {
    this.forced = [Math.max(0, Math.min(SCALE_STEPS.length - 1, scaleStep | 0)), Math.max(0, Math.min(DETAIL_STEPS.length - 1, detailStep | 0))];
    [this.scaleStep, this.detailStep] = this.forced;
    this.enabled = false;
  }
}

/**
 * Whether adaptation starts on: `?adapt=0` / `?adapt=1` first, then the saved setting; otherwise on, except in an
 * automated browser (tests, screenshots and benchmarks must be repeatable; `?adapt=1` turns it on there).
 */
export function adaptStart(search: string, saved: string | null, automated: boolean): boolean {
  const q = new URLSearchParams(search).get('adapt');
  if (q !== null) return q !== '0';
  if (automated) return false;
  return saved !== '0';
}
