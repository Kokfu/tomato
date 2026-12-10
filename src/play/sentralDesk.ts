// E11b (PLAN_ECONOMY.md E11), flag `sentral`: Kuching Sentral as the game shows it. Four times a second it moves the
// bus board on (buses come in in real seconds of play), puts each bus's passengers at the taxi rank for a while
// (sentral.ts `passengersOf`, homes drawn by a straight line: no route search here), tells a player at the wheel of a
// car nearby that a bus is in, and lets the passengers go once they have waited long enough. The phone's Kuching
// Sentral screen shows them as offers, priced on the road when it opens (Play `sentralOffers`). The rules are
// sentral.ts's; jobs, routes and money are Play's. This is the glue, and what the phone's screen shows.
import type { Driving } from '../vehicle/Driving.ts';
import { formatDistance } from '../ui/Router.ts';
import { tuning } from './economy.ts';
import { formatRM } from './missions.ts';
import type { Offer } from './missions.ts';
import type { Site } from './sites.ts';
import {
  arrive, boardLines, buses, clockLeft, hasBoot, isDawn, passengersOf, RANK, schedule, shuttleFare, stillWaiting,
} from './sentral.ts';
import type { Bus, Buses, Waiting } from './sentral.ts';

/** What the phone's Kuching Sentral screen shows. */
export interface SentralView {
  /** The bus board: buses to come, and the passengers of those in still waiting. */
  board: { id: number; from: string; when: string; in: boolean }[];
  /** The rule: "Bus passengers to the tamans on the meter ...". */
  rule: string;
  /** The dawn rate's line, while it applies to buses coming in ('' outside it). */
  dawn: string;
  /** Why the passengers cannot be taken now ('' when they can). */
  block: string;
  /** How far the rank is ("8.4 km", "here"). */
  rank: string;
  /** The Jobs app's row: "2 passengers waiting · 1:40 left" / "Next bus from Sibu in 2:10". */
  line: string;
  /** Passengers waiting now. */
  waiting: number;
}

export interface SentralHost {
  driving: Driving;
  /** The player's car at the wheel, else the walker. */
  position(): { x: number; y: number; z: number };
  /** Real seconds of play. */
  time(): number;
  /** The game hour (0..24). */
  hour(): number;
  rand(): number;
  /** A job is in hand. */
  busy(): boolean;
  toast(text: string, seconds?: number): void;
  /** The tamans' homes (services.json's flats and terraces), or null while they are not loaded (Play loads them). */
  homes(): readonly Site[] | null;
  /** A second passed: the phone's board updates in place. */
  boardTick(): void;
  /** Passengers came or went: the phone's Sentral screen, if open with no job in hand, is drawn again. */
  changed(): void;
}

export class SentralDesk {
  readonly buses: Buses = buses();
  /** Bus passengers waiting at the rank for a taxi. */
  waiting: Waiting[] = [];
  private acc = 1;
  private nextWaiting = 1;
  private shownSecond = -1;

  private readonly host: SentralHost;

  // (a plain field, not a parameter property: the unit tests run this file under Node's type stripping)
  constructor(host: SentralHost) { this.host = host; }

  update(dt: number): void {
    if ((this.acc += dt) < 0.25) return;
    this.acc = 0;
    this.step();
  }

  /** Four times a second: the board, the buses that came in, the passengers who gave up waiting. */
  step(): void {
    const h = this.host, now = h.time();
    schedule(this.buses, now, h.hour(), () => h.rand());
    const came = arrive(this.buses, now);
    const before = this.waiting.length;
    this.waiting = stillWaiting(this.waiting, now);
    let changed = this.waiting.length !== before;
    for (const bus of came) if (this.busIn(bus)) changed = true;
    if (changed) h.changed();
    const second = Math.floor(now);
    if (second !== this.shownSecond || changed) { this.shownSecond = second; h.boardTick(); }
  }

  /** A bus came in: its passengers wait at the rank (none while the homes are not loaded: Play loads them at once). */
  busIn(bus: Bus): boolean {
    const h = this.host, homes = h.homes();
    if (!homes) return false;
    const list = passengersOf(bus, homes, h.hour(), h.time(), () => h.rand(), this.nextWaiting);
    if (!list.length) return false;
    this.nextWaiting += list.length;
    this.waiting.push(...list);
    const d = h.driving, p = h.position();
    if (d.active && hasBoot(d.kind, true) && !h.busy() && Math.hypot(p.x - RANK.x, p.z - RANK.z) <= tuning('sentral').nearM) {
      h.toast(`The bus from ${bus.from} is in at Kuching Sentral: ${list.length} passenger${list.length === 1 ? ' wants' : 's want'} a taxi${list.some((w) => w.dawn) ? `, at the dawn rate x${tuning('fares').sentral.dawnFactor}` : ''}. Phone, Jobs, Kuching Sentral.`, 5);
    }
    return true;
  }

  /** Take the passenger of this offer off the rank: false when they have gone (waited too long, or taken). */
  take(o: Offer): boolean {
    const now = this.host.time(), i = this.waiting.findIndex((w) => w.until > now && w.bus === o.bus && w.to.x === o.to.x && w.to.z === o.to.z && !!w.shuttle === !!o.shuttle);
    if (i < 0) return false;
    this.waiting.splice(i, 1);
    return true;
  }

  view(): SentralView {
    const h = this.host, now = h.time(), d = h.driving, p = h.position(), f = tuning('fares').sentral;
    const waiting = stillWaiting(this.waiting, now), next = this.buses.buses[0], far = Math.hypot(RANK.x - p.x, RANK.z - p.z);
    const block = h.busy() ? 'Finish the job in hand first.' : !d.active ? 'Bus passengers and their bags ride in a car with a boot: get into a car first.' : !hasBoot(d.kind, true) ? 'Bags and a kapcai do not mix: bus passengers ride in a car with a boot.' : '';
    const left = waiting.length ? Math.max(...waiting.map((w) => w.until)) - now : 0;
    const hour = (x: number) => `${String(Math.floor(x)).padStart(2, '0')}:${String(Math.round((x % 1) * 60)).padStart(2, '0')}`;
    return {
      board: boardLines(this.buses, waiting, now),
      rule: `Long-distance buses come in from the towns of Sarawak. Their passengers want a taxi home to the tamans, on the taxi meter, in any car with a boot; one may fly on, on the airport shuttle (${formatRM(shuttleFare())} fixed, to the Departure Hall). They wait ${clockLeft(tuning('sentral').waitSeconds)} at the rank. Buses in from ${hour(f.dawnFromHour)} to ${hour(f.dawnToHour)}: fares x${f.dawnFactor}.`,
      dawn: isDawn(h.hour()) ? `Dawn: the overnight buses' fares are x${f.dawnFactor} until ${hour(f.dawnToHour)}` : '',
      block, rank: far < 60 ? 'here' : formatDistance(far), waiting: waiting.length,
      line: (waiting.length ? `${waiting.length} passenger${waiting.length === 1 ? '' : 's'} waiting · ${clockLeft(left)} left` : next ? `Next bus from ${next.from} in ${clockLeft(next.arrives - now)}` : 'Bus passengers to the tamans')
        + (block && !h.busy() ? ' · needs a car with a boot' : ''),
    };
  }
}
