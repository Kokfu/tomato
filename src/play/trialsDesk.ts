// E7 (PLAN_ECONOMY.md), flag `trials`: time trials as the game shows them. The phone's Time trials screen lists the
// three courses (trials.ts); at a course's start, stopped at the wheel, the player pays the entry and the course is
// closed to the traffic (Traffic.close, through the host) for the count-down and the run. The beacon stands over the
// next checkpoint and the GPS points at it; the ghost of the best run drives beside the player as one parked-vehicle
// instance (Play puts `ghost` in the list LifeRender draws). A finished run pays each medal once and is saved with its
// ghost; leaving the vehicle, running out of time or stopping on the phone ends it with nothing paid. The rules are
// trials.ts's; money, saving, the beacon, the GPS and the traffic are Play's. This is the glue.
import type { Driving } from '../vehicle/Driving.ts';
import type { RouteGraph } from '../ui/Router.ts';
import { formatDistance } from '../ui/Router.ts';
import type { ParkedDraw } from '../life/LifeRender.ts';
import { tuning } from './economy.ts';
import { formatRM } from './missions.ts';
import { DRIVE_TO_KIND } from './parked.ts';
import {
  buildCourse, clock, COURSES, ghostAt, MEDAL_NAME, medalOf, packGhost, prizeFor, recordRun, sample, startRun, stepRun,
} from './trials.ts';
import type { Course, CourseBook, CourseId, Medal, Run } from './trials.ts';

/** The ghost's paint: a pale silver-blue, unlike any traffic paint. */
export const GHOST_PAINT = 0xcfe6f5;
/** The ghost is not drawn while it is this close to the player's vehicle (the two bodies would cut through each other). */
const GHOST_GAP = 3.2;

/** What the phone's Time trials screen shows. */
export interface TrialsView {
  /** The Jobs app's row: "3 closed courses · medals 1 of 9" / "Running: Round Padang Merdeka · 0:42.3". */
  line: string;
  /** The rule: entry, medals, closing. */
  rule: string;
  courses: {
    id: CourseId; name: string; blurb: string;
    /** "1.3 km · 2 laps · 5 checkpoints" */
    size: string;
    /** "Gold 2:02 · Silver 2:29 · Bronze 3:11" */
    times: string;
    /** "Best 2:14.3 · silver" / "No run yet" */
    best: string;
    /** "Next prize: gold RM 40.00" / "All medals won: a gold again pays RM 2.00" */
    prize: string;
    /** "here" at the start, else how far it is ("1.2 km") */
    at: string;
    /** May it be started now (else why not). */
    canStart: boolean; why: string;
  }[];
  /** The run under way, if any. */
  running: { id: CourseId; name: string; time: string; checkpoint: string } | null;
  /** True while the road map (and so the courses) loads. */
  loading: boolean;
  /** The entry ("RM 5.00"). */
  entry: string;
}

export interface TrialsHost {
  driving: Driving;
  /** The player's car at the wheel, else the walker. */
  position(): { x: number; y: number; z: number };
  /** The drive graph, once loaded (null before); `load` starts loading it. */
  graph(): RouteGraph | null;
  load(): void;
  book(): { courses: Record<string, CourseBook> };
  money(): number;
  pay(amount: number): boolean;
  win(amount: number): void;
  save(): boolean;
  toast(text: string, seconds?: number): void;
  /** A job or another activity is in hand. */
  busy(): boolean;
  /** Keep the traffic off these edges (null: open them again). */
  closeRoads(edges: readonly number[] | null): void;
  /** The beacon over the next checkpoint (null: none), and the GPS to it. */
  mark(at: { x: number; z: number } | null): void;
  route(at: { x: number; z: number; name: string } | null): void;
  /** The run's state changed (the phone and the HUD redraw). */
  changed(): void;
}

export class TrialsDesk {
  private courses: Course[] | null = null;
  run: Run | null = null;
  private course: Course | null = null;
  /** The ghost to draw now (null: none), one object moved in place. */
  ghost: ParkedDraw | null = null;
  /** The ghost went on or off since Play last looked (it rebuilds the list LifeRender draws). */
  ghostChanged = false;
  private readonly ghostPose: ParkedDraw = { id: -7007, kind: 0, x: 0, y: 0, z: 0, heading: 0, pitch: 0, paint: GHOST_PAINT, damage: 0 };
  private readonly pose = { x: 0, y: 0, z: 0, heading: 0 };
  private said = -1;
  /** Finished runs this session, with what each paid (tests). */
  readonly results: { id: CourseId; time: number; medal: Medal; paid: number; best: boolean }[] = [];
  private host: TrialsHost;

  constructor(host: TrialsHost) { this.host = host; }

  /** The courses on the drive graph (built once, when it has loaded). */
  list(): Course[] | null {
    if (this.courses) return this.courses;
    const g = this.host.graph();
    if (!g) { this.host.load(); return null; }
    this.courses = COURSES.map((d) => buildCourse(g, d)).filter((c): c is Course => !!c);
    return this.courses;
  }

  courseOf(id: string): Course | null { return this.list()?.find((c) => c.id === id) ?? null; }

  private recordOf(id: CourseId): CourseBook | undefined { return this.host.book().courses[id]; }

  /** Why this course cannot be started now ('' when it can). */
  private why(c: Course): string {
    const d = this.host.driving;
    if (this.run) return 'A trial is under way.';
    if (this.host.busy()) return 'Finish or give up the job in hand first.';
    if (!d.active) return 'Trials are driven: get into a vehicle first.';
    const p = d.car;
    if (Math.hypot(p.x - c.start.x, p.z - c.start.z) > tuning('trials').startM) return 'Drive to the start first.';
    if (Math.abs(p.speed) > 2) return 'Stop at the start line first.';
    if (this.host.money() < tuning('trials').entry) return `The entry is ${formatRM(tuning('trials').entry)}: there is not enough in your wallet.`;
    return '';
  }

  view(): TrialsView {
    const t = tuning('trials'), list = this.list(), p = this.host.position();
    let medals = 0;
    for (const id of Object.keys(this.host.book().courses)) medals += this.host.book().courses[id].paid;
    const r = this.run, c = this.course;
    const running = r && c ? { id: c.id, name: c.name, time: r.countdown > 0 ? `starts in ${Math.ceil(r.countdown)}` : clock(r.t), checkpoint: `checkpoint ${Math.min(r.next + 1, c.checkpoints.length)} of ${c.checkpoints.length}` } : null;
    return {
      line: running ? `Running: ${running.name} · ${running.time}` : `${COURSES.length} closed courses · medals ${medals} of ${COURSES.length * 3}`,
      rule: `Entry ${formatRM(t.entry)} a run, paid at the start. The course is closed to traffic while you run it. Medals pay once each: bronze ${formatRM(t.bronze)}, silver ${formatRM(t.silver)}, gold ${formatRM(t.gold)}; a gold again pays ${formatRM(t.repeatGold)}. The ghost of your best run drives with you.`,
      loading: !list,
      entry: formatRM(t.entry),
      running,
      courses: (list ?? []).map((c) => {
        const rec = this.recordOf(c.id), paid = rec?.paid ?? 0, why = this.why(c), d = Math.hypot(p.x - c.start.x, p.z - c.start.z);
        const next = paid >= 3 ? `All medals won: a gold again pays ${formatRM(t.repeatGold)}` : `Next prize: ${MEDAL_NAME[paid + 1]} ${formatRM([0, t.bronze, t.silver, t.gold][paid + 1])}`;
        return {
          id: c.id, name: c.name, blurb: c.def.blurb,
          size: `${formatDistance(c.length)} · ${c.def.laps > 1 ? `${c.def.laps} laps` : 'one way'} · ${c.checkpoints.length} checkpoints`,
          times: `Gold ${clock(c.times.gold).replace(/\.0$/, '')} · Silver ${clock(c.times.silver).replace(/\.0$/, '')} · Bronze ${clock(c.times.bronze).replace(/\.0$/, '')}`,
          best: rec?.best != null ? `Best ${clock(rec.best)}${paid ? ` · ${MEDAL_NAME[paid]}` : ''}` : 'No run yet',
          prize: next,
          at: d <= t.startM ? 'here' : formatDistance(d),
          canStart: !why, why,
        };
      }),
    };
  }

  /** The GPS to a course's start. */
  toStart(id: string): void {
    const c = this.courseOf(id);
    if (c) this.host.route({ x: c.start.x, z: c.start.z, name: `${c.name}: the start` });
  }

  /** Start a course (from the phone): the entry, the closing, the count-down. Returns what to say. */
  start(id: string): string {
    const c = this.courseOf(id);
    if (!c) return 'The courses are still loading.';
    const why = this.why(c);
    if (why) return why;
    if (!this.host.pay(tuning('trials').entry)) return `The entry is ${formatRM(tuning('trials').entry)}: there is not enough in your wallet.`;
    const d = this.host.driving;
    this.run = startRun(c, d.kind, d.car.x, d.car.z);
    this.course = c;
    this.said = -1;
    this.host.closeRoads(c.edges);
    this.host.mark(c.checkpoints[0]);
    this.host.route({ ...c.checkpoints[0], name: `${c.name}: checkpoint 1` });
    this.host.changed();
    const said = `${c.name}: the course is closed to traffic. Entry ${formatRM(tuning('trials').entry)} paid. Wait for Go.`;
    this.host.toast(said, 3);
    return said;
  }

  /** Stop the run under way (from the phone). */
  stop(): string { return this.end('Trial stopped. The course is open to traffic again.'); }

  private end(text: string, seconds = 4): string {
    if (!this.run) return '';
    this.run = null; this.course = null;
    this.setGhost(false);
    this.host.closeRoads(null);
    this.host.mark(null);
    this.host.route(null);
    this.host.toast(text, seconds);
    this.host.changed();
    return text;
  }

  private setGhost(on: boolean): void {
    const now = on ? this.ghostPose : null;
    if (now !== this.ghost) { this.ghost = now; this.ghostChanged = true; }
  }

  /** Each frame of play. */
  update(dt: number): void {
    const r = this.run, c = this.course;
    if (!r || !c) return;
    const d = this.host.driving;
    if (!d.active) { this.end('Trial abandoned: you left the vehicle. The course is open to traffic again.'); return; }
    const car = d.car;
    if (r.countdown > 0) {
      // (a false start: the count-down begins again)
      if (Math.hypot(car.x - c.start.x, car.z - c.start.z) > tuning('trials').startM + 6 || Math.hypot(car.x - r.px, car.z - r.pz) > 4) {
        r.countdown = tuning('trials').countdown; r.px = car.x; r.pz = car.z;
        this.host.toast('False start: wait for Go.', 2);
        this.said = -1;
        return;
      }
      r.countdown -= dt;
      const n = Math.ceil(r.countdown);
      if (n !== this.said) {
        this.said = n;
        this.host.toast(n > 0 ? `${c.name} · ${n}…` : 'Go!', n > 0 ? 1.1 : 1.5);
        if (n <= 0) { r.countdown = 0; r.px = car.x; r.pz = car.z; this.host.changed(); }
      }
      return;
    }
    const step = stepRun(r, c, car.x, car.z, dt);
    sample(r, car.x, car.z, car.y, car.heading);
    // the ghost of the best run, at the same time into its run
    const rec = this.recordOf(c.id), g = rec?.ghost;
    if (g && ghostAt(g, r.t, this.pose) && Math.hypot(this.pose.x - car.x, this.pose.z - car.z) > GHOST_GAP) {
      const q = this.ghostPose;
      q.kind = DRIVE_TO_KIND[g.kind]; q.x = this.pose.x; q.y = this.pose.y; q.z = this.pose.z; q.heading = this.pose.heading;
      this.setGhost(true);
    } else this.setGhost(false);
    if (step === 'checkpoint') {
      const i = r.next - 1, best = rec?.splits[i];
      const vs = best !== undefined ? ` (${r.t <= best ? '-' : '+'}${Math.abs(r.t - best).toFixed(1)} s on your best)` : '';
      this.host.toast(`Checkpoint ${r.next} of ${c.checkpoints.length} · ${clock(r.t)}${vs}`, 2.5);
      const cp = c.checkpoints[r.next];
      this.host.mark(cp);
      this.host.route({ ...cp, name: `${c.name}: ${r.next + 1 === c.checkpoints.length ? 'the finish' : `checkpoint ${r.next + 1}`}` });
      this.host.changed();
    } else if (step === 'finish') this.finish(r, c);
    else if (r.t > c.limit) this.end(`Out of time: ${c.name} is over at ${clock(c.limit)}. The course is open to traffic again.`);
  }

  private finish(r: Run, c: Course): void {
    const book = this.host.book().courses, before = book[c.id]?.paid ?? 0, old = book[c.id]?.best ?? null;
    const medal = medalOf(r.t, c.times), prize = prizeFor(medal, before);
    if (prize.amount > 0) this.host.win(prize.amount);
    const best = recordRun(book, c.id, r.t, medal, packGhost(r.kind, r.samples), r.splits);
    const saved = this.host.save();
    this.results.push({ id: c.id, time: Math.round(r.t * 10) / 10, medal, paid: prize.amount, best });
    const won = prize.repeat ? `Gold again: ${formatRM(prize.amount)}.` : prize.tiers.length ? `${prize.tiers.map((m) => MEDAL_NAME[m]).join(', ').replace(/^./, (s) => s.toUpperCase())} won: ${formatRM(prize.amount)}.` : medal ? `${MEDAL_NAME[medal].replace(/^./, (s) => s.toUpperCase())} again: that medal was paid already.` : 'No medal this time.';
    const record = best ? (old === null ? ' Your first time on this course.' : ` A new best, ${(old - r.t).toFixed(1)} s faster.`) : ` Best ${clock(old!)}.`;
    this.end(`${c.name}: ${clock(r.t)}. ${won}${record}${saved ? '' : ' Kept in this tab only.'}`, 6);
  }

  /** The HUD's line while a run is under way (null: none). */
  hud(): string | null {
    const r = this.run, c = this.course;
    if (!r || !c) return null;
    if (r.countdown > 0) return `Time trial: ${c.name} · starts in ${Math.ceil(r.countdown)}`;
    return `Time trial: ${c.name} · ${clock(r.t)} · checkpoint ${Math.min(r.next + 1, c.checkpoints.length)} of ${c.checkpoints.length}`;
  }
}
