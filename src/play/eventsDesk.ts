// E12a (PLAN_ECONOMY.md): the city's calendar, glued to the game. Once a second it asks events.ts which events run at
// the page's date (calendar.ts `pageCalendar`: `?date=` for tests, the fixed date in an automated browser, else today in
// Kuching) and the game hour; when the set of closures changes it closes and opens their streets for the ambient traffic
// (E7's `Traffic.close('event:<id>', edges)` / `open`) and for every route search (Router `block` / `unblock`, on each
// drive graph it is given: the game's and the traffic's are two copies of one file). Play asks it for the event surge of
// a ride, the Food Fair's deliveries and the crowd's rides home.
import type { RouteGraph } from '../ui/Router.ts';
import { pageCalendar } from '../world/icons/calendar.ts';
import { closingEvents, closureEdges, crowdEvents, eventOffers, eventOrder, runningEvents, toOrFrom } from './events.ts';
import type { EventOfferOptions, EventPlace } from './events.ts';
import type { Offer } from './missions.ts';
import { tuning } from './economy.ts';
import type { Site } from './sites.ts';

/** What the desk needs from the game. */
export interface EventsHost {
  /** The game hour, 0..24. */
  hour(): number;
  /** The drive graphs loaded so far (the game's for the GPS and offers, the traffic's). */
  graphs(): (RouteGraph | null | undefined)[];
  /** The ambient traffic, when there is one. */
  traffic(): { close(id: string, edges: readonly number[]): number; open(id: string): void } | null | undefined;
  /** Closures changed: a job in hand gets its route again. */
  changed(): void;
  toast(text: string, seconds: number): void;
}

export class EventsDesk {
  /** The page's date (YYYY-MM-DD). */
  readonly date: string;
  /** The events running now (for the surge), their closures in force, the crowds going home. */
  running: EventPlace[] = [];
  closing: EventPlace[] = [];
  crowds: EventPlace[] = [];
  private clock = 1;
  private key = '';
  private readonly edgesOf = new Map<string, number[]>();
  private readonly applied = new WeakMap<RouteGraph, string>();
  private trafficKey = '';
  private announced = new Set<string>();

  private readonly host: EventsHost;

  constructor(host: EventsHost, date = pageCalendar().date) {
    this.host = host;
    this.date = date;
  }

  /** Once a second (and at once on the first call). */
  update(dt: number): void {
    this.clock += dt;
    if (this.clock < 1) return;
    this.clock = 0;
    this.refresh();
  }

  /** Read the calendar now and apply its closures where they are not yet. */
  refresh(): void {
    const hour = this.host.hour();
    this.running = runningEvents(this.date, hour);
    this.crowds = crowdEvents(this.date, hour);
    const closing = closingEvents(this.date, hour), key = closing.map((e) => e.id).join(',');
    const changed = key !== this.key;
    this.closing = closing;
    this.key = key;
    let applied = false;
    for (const g of this.host.graphs()) if (g && this.applied.get(g) !== key) { this.apply(g); applied = true; }
    const t = this.host.traffic();
    if (t && this.trafficKey !== key) {
      const g = this.host.graphs().find((x) => !!x);
      if (g) {
        for (const id of this.trafficKey.split(',').filter(Boolean)) t.open(`event:${id}`);
        for (const e of closing) t.close(`event:${e.id}`, this.edges(g, e));
        this.trafficKey = key;
      }
    }
    if (changed && applied) this.host.changed();
    for (const e of [...this.running, ...this.crowds]) {
      const tag = `${e.id}:${this.crowds.includes(e) ? 'crowd' : 'on'}`;
      if (this.announced.has(tag)) continue;
      this.announced.add(tag);
      this.host.toast(this.announceText(e, this.crowds.includes(e)), 5);
    }
  }

  /** "Kuching Festival Food Fair until 23:00: ..." */
  private announceText(e: EventPlace, crowd: boolean): string {
    const f = `x${tuning('events').factor}`;
    if (crowd) return `${cap(e.name)} is over: its crowd wants rides home (Phone: E-hail rides, ${f}).`;
    const shut = this.closing.includes(e) ? ' Its streets are closed: the GPS goes round.' : '';
    return `${cap(e.name)} is on: rides to and from it pay ${f}${e.fair ? '; Food Fair deliveries on the phone' : ''}.${shut}`;
  }

  /** The drive-graph edges an event closes (worked out once). */
  edges(g: RouteGraph, e: EventPlace): number[] {
    let list = this.edgesOf.get(e.id);
    if (!list) { list = closureEdges(g, e); this.edgesOf.set(e.id, list); }
    return list;
  }

  /** Every edge closed now (tests, the debug hook). */
  closedEdges(): number[] {
    const g = this.host.graphs().find((x) => !!x);
    return g ? [...new Set(this.closing.flatMap((e) => this.edges(g, e)))] : [];
  }

  private apply(g: RouteGraph): void {
    for (const id of g.blockedIds) if (id.startsWith('event:')) g.unblock(id);
    for (const e of this.closing) g.block(`event:${e.id}`, this.edges(g, e));
    this.applied.set(g, this.key);
  }

  /** The event a ride is to or from, while one runs. */
  rideEvent(o: Offer): EventPlace | null {
    return toOrFrom(o, this.running);
  }

  /** E13: a regular's contract order, with the event surge when it is to or from a running event (events.ts eventOrder). */
  contractOrder(o: Offer): Offer {
    return eventOrder(o, this.running);
  }

  /** The Food Fair's deliveries (while it runs, within reach). */
  fairOffers(to: readonly Site[], x: number, z: number, o: EventOfferOptions): Offer[] {
    const fair = this.running.find((e) => e.fair);
    return fair ? eventOffers('delivery', fair, to, x, z, tuning('events').fairOffers, o) : [];
  }

  /** The crowd's rides home (in the hour after a parade, the regatta, the countdown), before their surge. */
  crowdOffers(homes: readonly Site[], x: number, z: number, o: EventOfferOptions): Offer[] {
    const out: Offer[] = [];
    for (const e of this.crowds) out.push(...eventOffers('ride', e, homes, x, z, tuning('events').crowdOffers, { ...o, nextId: o.nextId + out.length }));
    return out;
  }
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
