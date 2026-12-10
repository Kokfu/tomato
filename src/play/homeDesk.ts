// E5b (PLAN_ECONOMY.md), flag `home`: the home as the game shows it. Four times a second it looks which block of flats
// or terrace street the player stands at (services.json; on foot, or stopped at the wheel) and whether that is the
// player's own home; pays owed rent as soon as the wallet can; and each frame it watches the game clock pass midnight
// (a game day: the rent falls due). The rules are home.ts's; finding the parking places, moving vehicles and the clock
// are Play's. This is the glue, and what the phone's Home app shows.
import type { Driving } from '../vehicle/Driving.ts';
import { formatRM } from './missions.ts';
import { describeService } from './services.ts';
import type { ServicePlace, ServicePlaces } from './services.ts';
import type { Save2 } from './save2.ts';
import { atHome, doorOf, houseGate, HOME_GROUPS, owedDays, parkingOf, rentOf, settleRent, sleepFrom, tierOf } from './home.ts';
import { tuning } from './economy.ts';

/** One way to take the home the player stands at: rent it, or (terrace houses) buy it. */
export interface HomeOffer { how: 'rent' | 'buy'; label: string; price: string; value: number; detail: string; ok: boolean; why: string }

/** What the phone's Home app shows. */
export interface HomeView {
  /** The player's home, or null: none yet. */
  mine: {
    /** "A room" / "A terrace house" / "Your terrace house" */
    title: string;
    /** "a block of flats, Jalan Song Kheng Hai" */
    place: string;
    /** "1.2 km" or "here" */
    far: string;
    /** "RM 6.00 a game day · paid to day 12" / "Yours: no rent" / "2 days owed: RM 12.00 …" */
    rent: string;
    owed: boolean;
    here: boolean;
    /** An owned house (no rent). */
    owned: boolean;
    /** "Parking: 1 place · your kapcai is there" */
    parking: string;
  } | null;
  /** "Day 12 · 21:40" */
  clock: string;
  /** The block of flats or terrace street the player stands at (not their own home), with its offers. */
  here: { place: string; group: 'flats' | 'terrace'; offers: HomeOffer[] } | null;
  /** Sleeping: possible now, else why not ('' with no home). */
  sleep: { ok: boolean; why: string; wake: string };
  /** The terrace house's gate ("Terrace houses: 5 of 21 days of rent paid on time"), '' once open. */
  gate: string;
  /** Said once, after the landlord let the home go. */
  note: string;
}

export interface HomeHost {
  driving: Driving;
  touch: boolean;
  position(): { x: number; z: number };
  book(): Save2;
  money(): number;
  pay(amount: number): boolean;
  toast(text: string, seconds?: number): void;
  /** The mapped places (null while they load: asking loads them). */
  places(): ServicePlaces | null;
  refreshPhone(): void;
  /** The game hour now (0..24). */
  hour(): number;
  /** The clock runs on its own (not frozen by a setting or a test). */
  clockRuns(): boolean;
  /** A job is in hand. */
  busy(): boolean;
  /** A game day passed: what it brought (Play says it and saves). */
  dayPassed(): void;
}

/** Below this speed (m/s) a vehicle stands at a door. */
const STOPPED = 0.5;
const two = (n: number) => String(Math.floor(n)).padStart(2, '0');
export const clockText = (hour: number): string => `${two(hour)}:${two((hour % 1) * 60)}`;

export class HomeDesk {
  /** The block of flats or terrace street the player stands at (checked four times a second), or null. */
  door: ServicePlace | null = null;
  /** The player stands at their own home's door. */
  home = false;
  /** Said once on the Home app after the landlord let the home go. */
  note = '';
  private said: ServicePlace | null = null;
  private acc = 0;
  private lastHour = -1;
  private readonly host: HomeHost;

  constructor(host: HomeHost) {
    this.host = host;
  }

  /** Each frame of play: midnight, and four times a second the door and owed rent. */
  update(dt: number): void {
    const h = this.host.hour();
    // (a game day: the running clock passing midnight; a jump of the clock by a setting or a test is not one)
    if (this.lastHour >= 23 && h < 1 && h < this.lastHour && this.host.clockRuns()) this.host.dayPassed();
    this.lastHour = h;
    if ((this.acc += dt) >= 0.25) { this.acc = 0; this.step(); }
  }

  /** The clock was moved on purpose (sleeping): midnight is not counted again. */
  clockSet(hour: number): void { this.lastHour = hour; }

  stopped(): boolean {
    const d = this.host.driving;
    return !d.active || Math.abs(d.car.speed) < STOPPED;
  }

  /** Look again now (a test, or after taking a home). */
  step(): void {
    const s = this.host.book(), { x, z } = this.host.position();
    // owed rent is paid, late, as soon as the wallet can
    if (owedDays(s) > 0 && settleRent(s, (p) => this.host.pay(p)) > 0) {
      this.host.toast(owedDays(s) ? `Rent paid, late. Still owed: ${owedDays(s)} day${owedDays(s) > 1 ? 's' : ''}.` : 'Owed rent paid: your home is paid up.', 3);
      this.host.refreshPhone();
    }
    let at: ServicePlace | null = null;
    if (this.stopped()) {
      const places = this.host.places();
      if (places) {
        const list: ServicePlace[] = [];
        for (const g of HOME_GROUPS) for (const p of places.byGroup.get(g) ?? []) list.push(p);
        at = doorOf(list, x, z);
      }
    }
    const home = atHome(s, x, z) && this.stopped();
    if (at !== this.door || home !== this.home) {
      const arrived = home && !this.home;
      this.door = at;
      this.home = home;
      if (arrived) this.host.toast(`Home. ${this.host.touch ? 'Open the phone' : 'Press T'}: the Home app lets you sleep until ${two(tuning('home').wakeHour)}:00.`, 3.5);
      else if (at && !home && at !== this.said && !this.host.driving.active && (!s.home || s.home.site !== at.i)) {
        this.said = at;
        const t = tierOf(at.group) === 'room' ? 'rooms to let' : 'houses to let and for sale';
        this.host.toast(`${describeService(at)}: ${t}. The phone's Home app has the rent.`, 3.5);
      }
      this.host.refreshPhone();
    }
  }

  view(): HomeView {
    const s = this.host.book(), h = s.home, money = this.host.money(), { x, z } = this.host.position();
    const places = this.host.places();
    const clock = `Day ${s.day + 1} · ${clockText(this.host.hour())}`;
    const gate = houseGate(s);
    const gateText = gate.ok ? '' : `Terrace houses: ${gate.paid} of ${gate.need} game days of rent paid on time (three game weeks).`;
    let mine: HomeView['mine'] = null;
    if (h) {
      const site = places?.places.find((p) => p.i === h.site);
      const metres = Math.hypot(h.x - x, h.z - z), owed = owedDays(s), rent = rentOf(h.tier);
      const here = metres <= tuning('home').doorM;
      const parked = s.owned.filter((o) => h.parking.some((p) => o.at && Math.hypot(p.x - o.at.x, p.z - o.at.z) <= 3)).length;
      mine = {
        title: h.owned ? 'Your terrace house' : h.tier === 'room' ? 'A room, rented' : 'A terrace house, rented',
        place: site ? describeService(site) : h.tier === 'room' ? 'a block of flats' : 'terrace houses',
        far: here ? 'here' : metres < 1000 ? `${Math.round(metres / 10) * 10} m` : `${(metres / 1000).toFixed(1)} km`,
        rent: h.owned ? 'Yours: no rent.' : owed
          ? `${owed} day${owed > 1 ? 's' : ''} of rent owed: ${formatRM(owed * rent)}. Paid as soon as your wallet can; after ${tuning('home').graceDays} the landlord lets it go.`
          : `${formatRM(rent)} a game day, taken at midnight · paid up`,
        owed: owed > 0, here, owned: h.owned,
        parking: `Parking: ${h.parking.length} place${h.parking.length > 1 ? 's' : ''} · ${parked ? `${parked} of your vehicles there` : 'empty'}`,
      };
    }
    const sl = sleepFrom(this.host.hour());
    const sleep = !h ? { ok: false, why: '', wake: '' }
      : this.host.driving.active ? { ok: false, why: 'Get out at home first.', wake: '' }
      : !this.home ? { ok: false, why: 'Sleep at home: go to its door first.', wake: '' }
      : this.host.busy() ? { ok: false, why: 'Finish or cancel the job in hand first.', wake: '' }
      : !sl.ok ? { ok: false, why: `Too early to sleep: from ${two(sl.bed)}:00, through the night.`, wake: '' }
      : { ok: true, why: '', wake: sl.nextDay ? 'Wake at 07:00 tomorrow (a game day passes).' : 'Wake at 07:00 this morning.' };
    let here: HomeView['here'] = null;
    const p = this.door;
    if (p && (!h || h.site !== p.i || !h.owned)) {
      const tier = tierOf(p.group)!, offers: HomeOffer[] = [];
      const same = !!h && h.site === p.i;
      const why = (value: number, needsGate: boolean) =>
        h?.owned ? 'You own a house: you need no other home.' : needsGate && !gate.ok ? `Needs ${gate.need} game days of rent paid on time: ${gate.paid} so far.` : money + 1e-9 < value ? `You have ${formatRM(money)}.` : '';
      if (!same) {
        const v = rentOf(tier), w = why(v, tier === 'house');
        offers.push({
          how: 'rent', label: tier === 'room' ? 'Rent a room here' : 'Rent this terrace house', price: formatRM(v), value: v,
          detail: `${formatRM(v)} a game day, the first now · ${parkingOf(tier)} parking place${parkingOf(tier) > 1 ? 's' : ''}${h ? ' · you move out of your old home' : ''}`,
          ok: !w, why: w,
        });
      }
      if (tier === 'house') {
        const v = tuning('home').house, w = why(v, true);
        offers.push({ how: 'buy', label: 'Buy this terrace house', price: formatRM(v), value: v, detail: 'Yours for good: no more rent · 2 parking places', ok: !w, why: w });
      }
      if (offers.length) here = { place: describeService(p), group: p.group as 'flats' | 'terrace', offers };
    }
    return { mine, clock, here, sleep, gate: gateText, note: this.note };
  }
}
