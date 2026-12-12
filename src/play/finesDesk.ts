// E8a (PLAN_ECONOMY.md E8): fines in play, between the pure rules (fines.ts), the traffic's signals, the clock and the
// phone. No three.js, no DOM: Play hands it what it needs (the save, the drive graph and the lights of the traffic, the
// vehicle in use).
//
// - Four times a second while a vehicle is driven, the watcher reads where it is and which way it goes; a red light run
//   or a run against a one-way street issues a summons (a toast; the Wallet app lists it). Nothing is watched on foot,
//   during a time trial (a closed course), or before the traffic and its signals have loaded (with `?life=0` there are
//   no lights to run, and no summons at all).
// - A game day starting (Play.passDay, E5b's game-day counter: with `?home=0` there is none, so fines are off too) says
//   which summonses have just doubled.
// - Paid on the phone (Wallet, or at a dealer, which sells nothing while one is unpaid).
import { formatRM } from './missions.ts';
import type { Save2 } from './save2.ts';
import { tuning } from './economy.ts';
import { FINE_TITLE, FineWatch, daysLeft, isLate, issue, newlyLate, owedOn, payFines, totalOwed } from './fines.ts';
import type { FineRoads, FineSample, LightAt } from './fines.ts';

export interface FinesHost {
  book(): Save2;
  /** The traffic's drive graph and its lights (null until the traffic has loaded). */
  roads(): { roads: FineRoads; light: LightAt } | null;
  /** The vehicle in use, when one is driven (null on foot). */
  vehicle(): FineSample | null;
  /** A time trial is under way (its course is closed: no fines there). */
  suspended(): boolean;
  toast(text: string, seconds: number): void;
  /** Take the money for summonses (false when the wallet is short). */
  debit(amount: number): boolean;
  refreshPhone(): void;
  save(): void;
}

export interface FinesView {
  /** The Wallet app's line ("1 summons · RM 15.00"; '' for none). */
  line: string;
  rule: string;
  list: { index: number; title: string; street: string; when: string; owed: string; value: number; late: boolean }[];
  /** Everything owed (null for none). */
  all: { owed: string; value: number } | null;
}

const CHECK = 0.25;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 'es'}`;

export class FinesDesk {
  private watch: FineWatch | null = null;
  private roads: FineRoads | null = null;
  private acc = 0;
  private readonly host: FinesHost;

  constructor(host: FinesHost) {
    this.host = host;
  }

  update(dt: number): void {
    if ((this.acc += dt) < CHECK) return;
    const step = this.acc;
    this.acc = 0;
    const r = this.host.roads();
    if (!r) return;
    if (r.roads !== this.roads) { this.roads = r.roads; this.watch = new FineWatch(r.roads, r.light); }
    const v = this.host.vehicle(), w = this.watch!;
    if (!v || this.host.suspended()) { w.reset(); return; }
    const got = w.step(v, step);
    if (!got) return;
    const s = this.host.book(), f = issue(s, got.kind, got.street);
    if (!f) return;
    const F = tuning('fines'), where = f.street ? `, ${f.street}` : '';
    this.host.toast(`Summons: ${FINE_TITLE[f.kind].toLowerCase()}${where}. ${formatRM(f.amount)}: pay it on the phone (Wallet) within ${F.dueDays} game days, or it doubles.`, 7);
    this.host.save();
    this.host.refreshPhone();
  }

  /** A game day has started (`Save2.day` counts it already). Returns what to add to the day's toast ('' for nothing). */
  dayStarted(): string {
    const s = this.host.book(), late = newlyLate(s);
    if (!late.length) return '';
    const owed = late.reduce((t, f) => t + owedOn(f, s.day), 0);
    return `${late.length === 1 ? 'A summons was' : `${late.length} summonses were`} not paid in time: now ${formatRM(owed)}.`;
  }

  /** What is owed now (0 for nothing): a dealer sells nothing while it is more than 0. */
  owed(): number {
    return totalOwed(this.host.book());
  }

  view(): FinesView {
    const s = this.host.book(), F = tuning('fines');
    const list = s.fines.map((f, index) => {
      const left = daysLeft(f, s.day), late = isLate(f, s.day), owed = owedOn(f, s.day);
      const when = late ? `Not paid in time: doubled from ${formatRM(f.amount)}`
        : left === 0 ? 'Pay today, or it doubles at midnight' : `Pay within ${left} game day${left === 1 ? '' : 's'}, or it doubles`;
      return { index, title: FINE_TITLE[f.kind], street: f.street || 'a street of Kuching', when, owed: formatRM(owed), value: owed, late };
    });
    const total = totalOwed(s);
    return {
      line: list.length ? `${plural(list.length, 'summons')} · ${formatRM(total)}` : '',
      rule: `A red light ${formatRM(F.redLight)}, against a one-way street ${formatRM(F.oneWay)}; doubled when not paid within ${F.dueDays} game days. No dealer sells you a vehicle while one is unpaid.`,
      list, all: list.length ? { owed: formatRM(total), value: total } : null,
    };
  }

  /** Pay summons `index` (-1: all of them) at the amount the phone showed. Returns what the phone says. */
  pay(index: number, shown: number): string {
    const s = this.host.book();
    const r = payFines(s, index, shown, (p) => this.host.debit(p));
    if (!r.ok) {
      return r.reason === 'money' ? 'There is not enough in your wallet.' : r.reason === 'changed' ? 'The amount has changed: look again before paying.' : 'Nothing to pay.';
    }
    this.host.save();
    return `${r.count === 1 ? 'Summons' : `${r.count} summonses`} paid: ${formatRM(r.paid)}.${s.fines.length ? '' : ' Nothing more is owed.'}`;
  }
}
