// E5a (PLAN_ECONOMY.md), flag `dealer`: the dealer as the game shows it. Four times a second it looks whether the player
// stands on a mapped car or motorcycle dealer's forecourt (on foot, or in a vehicle stopped there; services.json, the
// rule of E2b's workshop bays); there a button (and the key B) opens the phone's Dealer screen: the dealer's stock with
// prices, each bought by two taps. The rules and the purchase are dealer.ts's; handing the vehicle over on the forecourt
// is Play's (`buyAtDealer`). This is the glue.
import type { Driving } from '../vehicle/Driving.ts';
import { formatRM } from './missions.ts';
import { buyPrice, fleetFull } from './ownership.ts';
import { describeService, SERVICE_KINDS } from './services.ts';
import type { ServicePlace, ServicePlaces } from './services.ts';
import type { Save2 } from './save2.ts';
import type { DriveKind } from '../vehicle/VehiclePhysics.ts';
import { DEALER_GROUPS, forecourtOf, notStockedAt, stockAt } from './dealer.ts';
import { getFlags } from '../flags.ts';

/** E14: the lorry is sold only with lorry freight on (`?freight=0`: the game before it). */
const sold = (kind: DriveKind): boolean => kind !== 'lorry' || getFlags().freight;

/** What the phone shows of the dealer the player stands at. */
export interface DealerView {
  /** The forecourt the player stands on ("a car dealer, Jalan Pending"), or null away from one. */
  place: string | null;
  /** "Car dealer" or "Motorcycle dealer". */
  title: string;
  /** Its stock, cheapest first: `ok` when it can be bought now, else `why` not. */
  stock: { kind: DriveKind; name: string; price: string; value: number; detail: string; ok: boolean; why: string }[];
  /** "Not in stock here: taxi, SUV. Other car dealers have them." ('' when it has every kind of its group). */
  missing: string;
  /** The fleet is at its ceiling. */
  full: boolean;
  /** E8a: unpaid summonses, which stop every sale here until paid (null for none). */
  summons?: { owed: string; value: number } | null;
}

export interface DealerHost {
  driving: Driving;
  touch: boolean;
  /** Where the player stands (on foot) or the vehicle in use is (at the wheel). */
  position(): { x: number; z: number };
  book(): Save2;
  money(): number;
  /** E8a: what is owed in unpaid summonses (0 for none, or with fines off): no dealer sells while it is more than 0. */
  summons(): number;
  toast(text: string, seconds?: number): void;
  playing(): boolean;
  /** The mapped places (null while they load: asking loads them). */
  places(): ServicePlaces | null;
  /** Another forecourt button is showing (the pumps', the workshop's): the dealer's gives way to it. */
  busy(): boolean;
  refreshPhone(): void;
  openPhone(): void;
  name(kind: DriveKind): string;
  detail(kind: DriveKind): string;
}

/** Below this speed (m/s) a vehicle stands on the forecourt. */
const STOPPED = 0.5;

export class DealerDesk {
  /** The forecourt the player stands on (checked four times a second), or null. */
  forecourt: ServicePlace | null = null;
  private said: ServicePlace | null = null;
  private acc = 0;
  private shown = '';
  private readonly btn: HTMLButtonElement;
  private readonly host: DealerHost;

  constructor(host: DealerHost) {
    this.host = host;
    const b = document.createElement('button');
    b.id = 'dealer-open';
    b.type = 'button';
    b.className = 'panel hidden';
    b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); host.openPhone(); });
    document.getElementById('hud')!.append(b);
    this.btn = b;
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'KeyB' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement | null)?.closest?.('input,textarea')) return;
      if (this.forecourt && host.playing()) host.openPhone();
    });
  }

  /** Each frame of play: the forecourt four times a second. */
  update(dt: number): void {
    if ((this.acc += dt) >= 0.25) { this.acc = 0; this.step(); }
  }

  /** On foot, or at the wheel of a vehicle standing still. */
  stopped(): boolean {
    const d = this.host.driving;
    return !d.active || Math.abs(d.car.speed) < STOPPED;
  }

  /** Look again now (a test, or after a purchase). */
  step(): void {
    let at: ServicePlace | null = null;
    if (this.stopped()) {
      const s = this.host.places();
      if (s) {
        const list: ServicePlace[] = [];
        for (const g of DEALER_GROUPS) for (const p of s.byGroup.get(g) ?? []) list.push(p);
        const { x, z } = this.host.position();
        at = forecourtOf(list, x, z);
      }
    }
    if (at !== this.forecourt) {
      this.forecourt = at;
      if (at && at !== this.said) {
        this.said = at;
        this.host.toast(`On the forecourt of ${describeService(at)}: ${this.host.touch ? 'tap Dealer' : 'press B'} for its stock.`, 4);
      }
      this.host.refreshPhone();
    }
    this.showButton();
  }

  /** The Dealer button: shown on a forecourt (not over the pumps' or the workshop's button); only touched when it changes. */
  private showButton(): void {
    const text = this.forecourt && !this.host.busy() ? 'Dealer' : '';
    if (text === this.shown) return;
    this.shown = text;
    const b = this.btn;
    b.classList.toggle('hidden', !text);
    document.getElementById('hud')?.classList.toggle('at-dealer', !!text);
    b.innerHTML = '';
    if (!text) return;
    const k = document.createElement('kbd');
    k.textContent = 'B';
    b.append(k, `${SERVICE_KINDS[this.forecourt!.group].icon} ${text}`);
    b.setAttribute('aria-label', text);
  }

  view(): DealerView {
    const p = this.forecourt, money = this.host.money(), full = fleetFull(this.host.book()), owed = this.host.summons();
    const summons = owed > 0 ? { owed: formatRM(owed), value: owed } : null;
    if (!p) return { place: null, title: 'Dealer', stock: [], missing: '', full, summons };
    const car = p.group === 'car_dealer';
    const stock = stockAt(p).filter(sold).map((kind) => {
      const value = buyPrice(kind), afford = money + 1e-9 >= value;
      return {
        kind, name: this.host.name(kind), price: formatRM(value), value, detail: this.host.detail(kind),
        ok: afford && !full && !summons,
        why: summons ? `Pay your summons first (${summons.owed}).` : full ? 'Your garage is full.' : afford ? '' : `You have ${formatRM(money)}.`,
      };
    });
    const gone = notStockedAt(p).filter(sold).map((k) => this.host.name(k).toLowerCase().replace('suv', 'SUV'));
    return {
      place: describeService(p), title: car ? 'Car dealer' : 'Motorcycle dealer', stock, full, summons,
      missing: gone.length ? `Not in stock here: ${gone.join(', ')}. Other ${car ? 'car' : 'motorcycle'} dealers have ${gone.length > 1 ? 'them' : 'it'}.` : '',
    };
  }
}
