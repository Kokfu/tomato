// E11a (PLAN_ECONOMY.md E11), flag `airportJobs`: the airport as the game shows it. Four times a second it moves the
// arrivals board on (flights land in real seconds of play), looks whether the player's car stands at the Arrival Hall
// kerb, puts a car with a boot in the taxi queue (a kapcai is refused, once a visit), and lets each landed flight's
// passengers take the cars at the front: when one is left for the player, Play makes the fare (airport.ts
// `passengerOffer`) and starts it. The rules are airport.ts's; jobs, routes and money are Play's. This is the glue, and
// what the phone's Airport screen shows.
import type { Driving } from '../vehicle/Driving.ts';
import { formatDistance } from '../ui/Router.ts';
import { tuning } from './economy.ts';
import { formatRM } from './missions.ts';
import {
  arrivals, atArrivalKerb, boardLines, clockLeft, hasBoot, joinQueue, KERB, land, schedule, serve, zoneFare,
} from './airport.ts';
import type { Arrivals, Flight, Queue } from './airport.ts';

/** What the phone's Airport screen shows. */
export interface AirportView {
  /** The taxi queue now: "In the taxi queue: 2 cars ahead." */
  queue: string;
  /** Why the queue cannot be joined now ('' when it can, or the player is in it). */
  block: string;
  /** The arrivals board: flights to come and just landed. */
  board: { id: number; from: string; when: string; landed: boolean }[];
  /** "Zone A (up to 4 km) RM 13.00 · B (4-7 km) RM 21.00 · C (7-10.5 km) RM 29.00" */
  fares: string;
  /** How far the kerb is ("9.4 km", "here"). */
  kerb: string;
  /** The Jobs app's row: "Taxi queue and transfers · next flight in 1:40" */
  line: string;
  /** At the head of the queue on return, until this many real seconds from now ('' when not). */
  head: string;
  /** In the queue now. */
  inQueue: boolean;
}

export interface AirportHost {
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
  /** A passenger of this flight takes the player's car: Play makes and starts the fare (false: none could be made). */
  passenger(flight: Flight): Promise<boolean>;
  /** The board's countdown moved on (a second passed): the phone updates it in place. */
  boardTick(): void;
}

/** Below this speed (m/s) a car stands in the queue. */
const STOPPED = 1;

export class AirportDesk {
  readonly arrivals: Arrivals = arrivals();
  /** The player's place in the taxi queue (null: not in it). */
  queue: Queue | null = null;
  /** After a zone A fare: back by this play time, the player rejoins at the head of the queue. */
  headUntil = -Infinity;
  /** At the kerb now (checked four times a second). */
  atKerb = false;
  private acc = 1;
  private refused = false;
  private serving = false;
  private shownSecond = -1;

  constructor(private readonly host: AirportHost) {}

  update(dt: number): void {
    if ((this.acc += dt) < 0.25) return;
    this.acc = 0;
    this.step();
  }

  /** Four times a second: the board, the kerb, the queue. */
  step(): void {
    const h = this.host, now = h.time(), d = h.driving, p = h.position();
    schedule(this.arrivals, now, h.hour(), () => h.rand());
    const landed = land(this.arrivals, now);
    const kerb = (this.atKerb = atArrivalKerb(p.x, p.y, p.z));
    if (!kerb) this.refused = false;
    // (the queue is left by driving off the kerb, getting out, or taking a job some other way)
    if (this.queue && !this.serving && (!kerb || !hasBoot(d.kind, d.active) || h.busy())) {
      this.queue = null;
      if (!h.busy()) h.toast('You left the taxi queue at the Arrival Hall.', 3);
    }
    if (kerb && d.active && !hasBoot(d.kind, true)) {
      if (!this.refused) h.toast('Two suitcases do not fit on a kapcai: the taxi queue is for cars with a boot.', 4);
      this.refused = true;
    } else if (kerb && hasBoot(d.kind, d.active) && !h.busy() && !this.queue && Math.abs(d.car.speed) < STOPPED) {
      this.queue = joinQueue(now, this.headUntil, () => h.rand());
      const next = this.arrivals.flights[0];
      h.toast(`${this.queue.ahead ? `You joined the taxi queue at the Arrival Hall: ${this.queue.ahead} car${this.queue.ahead === 1 ? '' : 's'} ahead.` : 'You are at the head of the taxi queue at the Arrival Hall.'}${next ? ` Next flight: from ${next.from}, lands in ${clockLeft(next.lands - now)}.` : ''}`, 5);
    }
    if (this.queue && !this.serving) for (const f of landed) {
      if (serve(this.queue, f.pax)) { void this.take(f); break; }
      h.toast(`A flight from ${f.from} landed: its passengers took the cars ahead. ${this.queue.ahead} car${this.queue.ahead === 1 ? '' : 's'} ahead now.`, 4);
    }
    const second = Math.floor(now);
    if (second !== this.shownSecond || landed.length) { this.shownSecond = second; h.boardTick(); }
  }

  /** The car at the front gets a passenger of this flight. */
  private async take(f: Flight): Promise<void> {
    this.serving = true;
    try {
      const ok = await this.host.passenger(f);
      if (ok) this.queue = null;
      else this.host.toast(`A flight from ${f.from} landed, but no passenger could be placed: you stay at the head of the queue.`, 4);
    } finally {
      this.serving = false;
    }
  }

  /** A zone A fare was paid: back at the kerb within `returnSeconds`, the player goes to the head of the queue. */
  zoneAPaid(): void { this.headUntil = this.host.time() + tuning('airport').returnSeconds; }

  view(): AirportView {
    const h = this.host, now = h.time(), d = h.driving, p = h.position(), q = this.queue, next = this.arrivals.flights[0];
    const a = tuning('airport'), far = Math.hypot(KERB.x - p.x, KERB.z - p.z);
    const block = q ? '' : h.busy() ? 'Finish the job in hand first.' : !d.active ? 'The queue is for cars with a boot: get into a car first.' : !hasBoot(d.kind, true) ? 'Two suitcases do not fit on a kapcai: the queue is for cars with a boot.' : '';
    const head = now <= this.headUntil ? clockLeft(this.headUntil - now) : '';
    return {
      queue: q ? (q.ahead ? `In the taxi queue at the Arrival Hall: ${q.ahead} car${q.ahead === 1 ? '' : 's'} ahead. The cars move up as flights land.` : 'At the head of the taxi queue: the next flight\'s passenger is yours.')
        : this.atKerb && !block ? 'At the Arrival Hall kerb: stop to join the taxi queue.'
        : `Taxi queue at the Arrival Hall: stop at the kerb in a car with a boot to join it.${head ? ` Back within ${head} and you go to its head.` : ''}`,
      block,
      board: boardLines(this.arrivals, now),
      fares: `Fixed fares from the kerb: zone A (up to ${a.zoneAKm} km) ${formatRM(zoneFare('A'))} · B (${a.zoneAKm}-${a.zoneBKm} km) ${formatRM(zoneFare('B'))} · C (${a.zoneBKm}-${a.zoneCKm} km) ${formatRM(zoneFare('C'))}, plus a tip. After a zone A fare, come back within ${clockLeft(a.returnSeconds)} for the head of the queue.`,
      kerb: far < 60 ? 'here' : formatDistance(far),
      line: (q ? (q.ahead ? `In the queue · ${q.ahead} ahead` : 'In the queue · at the head') : block && !h.busy() ? 'Needs a car with a boot' : 'Taxi queue and transfers')
        + (next ? ` · next flight in ${clockLeft(next.lands - now)}` : ''),
      head, inQueue: !!q,
    };
  }
}
