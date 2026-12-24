// E13 (PLAN_ECONOMY.md E13): the regulars in play, between the pure rules (regulars.ts), the clock and the phone. No
// three.js, no DOM: Play hands it what it needs (the save, the clock, the job sites and the road, its own `accept`).
//
// - Deliveries are counted by place as they are paid (a courier round's at each drop); the place's third offers a
//   contract, said in a toast once the pay has been read, and answered on the phone (Jobs, More work, Regulars).
// - A game day starting (Play.passDay, E5b's game-day counter: the clock passing midnight in play, or a night slept
//   through; with `?home=0` there is no game-day counter, so the regulars are off too) ends the contracts whose day was missed and puts each one's job of the day
//   on the Regulars screen, where one tap takes it as a delivery (any vehicle, or on foot).
// - A contract's job paid counts its day; the last pays the retainer, once.
import { describeSite } from './sites.ts';
import type { Site } from './sites.ts';
import { formatRM } from './missions.ts';
import type { Job, Offer } from './missions.ts';
import type { Save2 } from './save2.ts';
import { tuning } from './economy.ts';
import { acceptContract, contractDone, contractJob, declineContract, delivered, due, newDay, pickSource, propose } from './regulars.ts';
import type { Contract } from './regulars.ts';

export interface RegularsHost {
  book(): Save2;
  toast(text: string, seconds: number): void;
  /** The retainer, paid in. */
  credit(amount: number): void;
  /** The job sites (jobs.json), null until loaded. */
  sites(): readonly Site[] | null;
  /** Road metres between two points, null without a road (or before the road map has loaded). */
  road(ax: number, az: number, bx: number, bz: number): number | null;
  /** Where the player is. */
  position(): { x: number; z: number };
  /** Why a job cannot be taken now ('' when it can): a job in hand, a time trial under way. */
  busy(): string;
  /** Take an offer as a job (Play.accept); true when it is now the job in hand. */
  take(offer: Offer): boolean;
  rand(): number;
  taper: boolean;
  refreshPhone(): void;
  save(): void;
}

export interface RegularsView {
  /** The Regulars row's line on the Jobs (More work) screen. */
  line: string;
  rule: string;
  offer: { place: string; from: string; pay: string; until: string } | null;
  contracts: { id: number; place: string; from: string; progress: string; pay: string; today: 'due' | 'done' | 'soon' }[];
  /** '' when today's job can be taken. */
  busy: string;
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export class RegularsDesk {
  private later: { text: string; at: number; seconds: number }[] = [];
  private clock = 0;
  private readonly host: RegularsHost;

  constructor(host: RegularsHost) {
    this.host = host;
  }

  private get state() { return this.host.book().regulars; }

  /** Each frame: a toast held back until the pay's toast has been read. */
  update(dt: number): void {
    this.clock += dt;
    if (this.later.length && this.later[0].at <= this.clock) {
      const t = this.later.shift()!;
      this.host.toast(t.text, t.seconds);
    }
  }

  private say(text: string, seconds = 6, delay = 4.5): void {
    this.later.push({ text, at: this.clock + delay, seconds });
  }

  /**
   * A game day has started (`Save2.day` counts it already). Returns what to add to the day's toast ('' for nothing):
   * contracts ended by a missed day, today's jobs, an offer withdrawn.
   */
  dayStarted(): string {
    const day = this.host.book().day, r = newDay(this.state, day), out: string[] = [];
    for (const c of r.missed) out.push(`${cap(describeSite(c.place, false))} has ended its contract: an order was missed. Nothing is charged.`);
    if (r.due.length) out.push(r.due.length === 1 ? `Your regular, ${describeSite(r.due[0].place, false)}, has today's order: Jobs, More work, Regulars.` : `Your ${r.due.length} regulars have today's orders: Jobs, More work, Regulars.`);
    if (r.withdrawn) out.push(`${cap(describeSite(r.withdrawn.place, false))} found someone else: its contract offer is withdrawn.`);
    if (out.length) { this.host.save(); this.host.refreshPhone(); }
    return out.join(' ');
  }

  /** A job was paid (all but a courier round, whose drops are counted by `dropped`). */
  paid(job: Job): void {
    const s = this.state, day = this.host.book().day, o = job.offer;
    if (o.regular !== undefined) {
      const r = contractDone(s, o.regular, day);
      if (r?.finished) {
        this.host.credit(r.retainer);
        this.say(`${cap(describeSite(r.contract.place, false))}: all ${r.contract.done} days done. Retainer paid: ${formatRM(r.retainer)}.`);
      } else if (r) this.say(`${cap(describeSite(r.contract.place, false))}: day ${r.contract.done} of ${tuning('regulars').days} done. The next order comes when the next game day starts.`, 5);
      this.host.save();
      return;
    }
    if (o.kind !== 'courier') this.dropped(o.to, job);
  }

  /** A delivery handed over at `place` (a courier round's: each drop). May bring a contract offer. */
  dropped(place: Site, job: Job): void {
    if (!delivered(this.state, place, job.offer.kind, job.offer.regular !== undefined)) return;
    const sites = this.host.sites();
    const src = sites && pickSource(place, sites, (ax, az, bx, bz) => this.host.road(ax, az, bx, bz), () => this.host.rand());
    if (!src) return;
    const o = propose(this.state, place, src.from, src.trip, this.host.book().day, this.host.taper);
    this.host.save();
    this.say(`${cap(describeSite(place, false))} would like you as its regular: an order each game day for ${tuning('regulars').days} days at ${formatRM(o.fare)}, and ${formatRM(tuning('regulars').retainer)} when all are done. Answer on the phone: Jobs, More work, Regulars.`, 7);
  }

  /** Yes to the offer waiting. Returns what to say. */
  accept(): string {
    const c = acceptContract(this.state, this.host.book().day);
    if (!c) return this.state.offer ? `At most ${tuning('regulars').maxOpen} contracts at once: finish one first.` : 'That offer is no longer open.';
    this.host.save();
    return `Contract agreed with ${describeSite(c.place, false)}: the first order comes when the next game day starts. Miss a day and it ends, with nothing charged.`;
  }

  /** No to the offer waiting. */
  decline(): string {
    if (!declineContract(this.state)) return '';
    this.host.save();
    return 'Offer declined: no hard feelings.';
  }

  /** Take today's job of contract `id`. Returns what to say ('' when taken). */
  take(id: number): string {
    const c = this.state.open.find((q) => q.id === id), day = this.host.book().day;
    if (!c || !due(c, day)) return 'There is no order from this regular today.';
    const busy = this.host.busy();
    if (busy) return busy;
    const p = this.host.position();
    const approach = this.host.road(p.x, p.z, c.from.x, c.from.z) ?? Math.hypot(c.from.x - p.x, c.from.z - p.z) * 1.3;
    return this.host.take(contractJob(c, 0, approach)) ? '' : 'The order could not be taken just now.';
  }

  private today(c: Contract, day: number): 'due' | 'done' | 'soon' {
    return due(c, day) ? 'due' : c.start > day ? 'soon' : 'done';
  }

  view(): RegularsView {
    const s = this.state, day = this.host.book().day, r = tuning('regulars');
    const dueN = s.open.filter((c) => due(c, day)).length;
    const line = dueN ? `${plural(dueN, 'order')} today from your regulars` : s.offer ? `A contract is on offer: ${describeSite(s.offer.place, false)}` : s.open.length ? `${plural(s.open.length, 'contract')} running` : `The same place ${r.deliveries} times: a contract`;
    return {
      line,
      rule: `Deliver to the same place ${r.deliveries} times and it may offer a contract: one order at the start of each game day for ${r.days} days, at the fare x${r.fareFactor}, done before the next day starts, and ${formatRM(r.retainer)} when all ${r.days} are done. A missed day ends it, with nothing charged. At most ${r.maxOpen} at once.`,
      offer: s.offer ? { place: describeSite(s.offer.place, false), from: `Orders from ${describeSite(s.offer.from, false)}`, pay: `${formatRM(s.offer.fare)} an order + tip · ${formatRM(r.retainer)} at the end`, until: s.offer.day < day ? 'Answer today' : 'Answer by the end of tomorrow' } : null,
      contracts: s.open.map((c) => ({
        id: c.id, place: describeSite(c.place, false), from: `Orders from ${describeSite(c.from, false)}`,
        progress: `${c.done} of ${r.days} days done`, pay: `${formatRM(c.fare)} an order + tip`, today: this.today(c, day),
      })),
      busy: this.host.busy(),
    };
  }
}
