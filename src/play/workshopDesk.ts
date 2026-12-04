// E2b (PLAN_ECONOMY.md), flags `workshops` and `paint`: the workshop as the game shows it. Four times a second it looks
// whether the vehicle in use stands stopped in a mapped workshop's or spray shop's bay (services.json; the pattern of
// E2a's forecourt); there a button (and the key O) opens the phone's Workshop screen: a repair at the plan's price, the
// next tier of each upgrade, and paint. Away from a bay the phone's Vehicles app calls the mobile mechanic, dearer, who
// repairs the vehicle in use after a wait in real seconds. The rules and prices are workshop.ts's; this is the glue.
import type { Driving } from '../vehicle/Driving.ts';
import { KIND_WORD } from '../vehicle/Driving.ts';
import { formatRM } from './missions.ts';
import { describeService, SERVICE_KINDS } from './services.ts';
import type { ServicePlace, ServicePlaces } from './services.ts';
import type { Owned, Save2 } from './save2.ts';
import type { SpendCategory } from './ledger.ts';
import {
  bayAt, buyPaint, buyUpgrade, colourName, mechanicOrder, mechanicSeconds, mobileRepair, nextUpgrade, PAINT_COLOURS, paintPrice,
  PART_NAME, PARTS, servicesAt, STOCK, upgradeLine, workshopFor, workshopRepair, WORKSHOP_GROUPS,
} from './workshop.ts';
import type { Part } from './workshop.ts';

/** What the phone shows of workshops for the vehicle in use. */
export interface WorkshopView {
  /** The bay the vehicle stands in ("a car workshop, Jalan Padungan"), or null. */
  place: string | null;
  /** "Workshop" or "Spray shop". */
  title: string;
  /** The repair: at the bay's price (null: not in a bay that repairs, or nothing to repair), by the mobile mechanic. */
  repair: { damaged: boolean; here: string | null; mobile: string; mobileOk: boolean; why: string; coming: number | null; workshop: string; find: string } | null;
  /** The vehicle in use is one of the player's own (only those are upgraded and painted). */
  owned: boolean;
  /** The tiers fitted ("Engine 1 · Brakes 0 · Tyres 0"), '' for none. */
  line: string;
  /** In a bay that upgrades: each part's tier and the next one's price (null at the top). */
  upgrades: { part: Part; name: string; tier: number; price: string | null; value: number | null; ok: boolean }[] | null;
  /** In a bay that paints: the colours on the card. */
  paint: { price: string; ok: boolean; colours: { name: string; hex: number; current: boolean }[] } | null;
}

export interface DeskHost {
  driving: Driving;
  touch: boolean;
  book(): Save2;
  money(): number;
  debit(category: SpendCategory, amount: number): boolean;
  save(): boolean;
  toast(text: string, seconds?: number): void;
  playing(): boolean;
  /** The mapped places (null while they load: asking loads them). */
  places(): ServicePlaces | null;
  /** The Fill up button is showing (the workshop button gives way to it). */
  atPumps(): boolean;
  refreshPhone(): void;
  openPhone(): void;
}

/** Below this speed (m/s) the vehicle stands in the bay. */
const STOPPED = 0.5;

export class WorkshopDesk {
  /** The bay the vehicle in use stands stopped in (checked four times a second), or null. */
  bay: ServicePlace | null = null;
  private baySaid: ServicePlace | null = null;
  /** Real seconds of play until the mobile mechanic has repaired the vehicle; 0: none called. */
  mechanicLeft = 0;
  /** What the mechanic was called for (`serial` then) and was paid. */
  private mechanicFor = -1;
  private mechanicPaid = 0;
  private mechanicKind = '';
  /** Bumped by Play whenever the vehicle in use becomes another (a mechanic called for one does not repair the next). */
  serial = 0;
  private acc = 0;
  private readonly btn: HTMLButtonElement;
  private shown = '';
  private readonly host: DeskHost;
  /** The flags: `workshops` (repairs, the mechanic, upgrades) and `paint`. */
  readonly repairs: boolean;
  readonly paints: boolean;

  constructor(host: DeskHost, repairs: boolean, paints: boolean) {
    this.host = host;
    this.repairs = repairs;
    this.paints = paints;
    const b = document.createElement('button');
    b.id = 'workshop-open';
    b.type = 'button';
    b.className = 'panel hidden';
    b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); host.openPhone(); });
    document.getElementById('hud')!.append(b);
    this.btn = b;
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'KeyO' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement | null)?.closest?.('input,textarea')) return;
      if (this.bay && host.playing()) host.openPhone();
    });
  }

  /** Each frame of play: the bay four times a second, and the mechanic's countdown in real seconds. */
  update(dt: number): void {
    if ((this.acc += dt) >= 0.25) { this.acc = 0; this.step(); }
    if (this.mechanicLeft > 0 && (this.mechanicLeft -= dt) <= 0) { this.mechanicLeft = 0; this.mechanicArrives(); }
  }

  /** The damage to save for the vehicle in use: a mechanic on the way saves it as repaired (what was paid for is not lost). */
  savedDamage(damage: number): number {
    return this.mechanicLeft > 0 && this.mechanicFor === this.serial ? 0 : damage;
  }

  private what(p: ServicePlace | null) {
    const s = p ? servicesAt(p.group, this.host.driving.kind) : { repair: false, upgrade: false, paint: false };
    return { repair: this.repairs && s.repair, upgrade: this.repairs && s.upgrade, paint: this.paints && s.paint };
  }

  private step(): void {
    const d = this.host.driving;
    let at: ServicePlace | null = null;
    if (d.active && d.placed && Math.abs(d.car.speed) < STOPPED) {
      const s = this.host.places();
      if (s) {
        const list: ServicePlace[] = [];
        for (const g of WORKSHOP_GROUPS) for (const p of s.byGroup.get(g) ?? []) list.push(p);
        at = bayAt(list, d.kind, d.car.x, d.car.z);
        if (at) { const w = this.what(at); if (!w.repair && !w.paint) at = null; }
      }
    }
    if (at !== this.bay) {
      this.bay = at;
      if (at && at !== this.baySaid) {
        this.baySaid = at;
        const w = this.what(at), does = w.repair ? 'repairs and upgrades' : 'paint';
        this.host.toast(`In the bay of ${describeService(at)}: ${this.host.touch ? 'tap Workshop' : 'press O'} for ${does}.`, 4);
      }
      this.host.refreshPhone();
    }
    this.showButton();
  }

  /** The Workshop button: shown in a bay (not over the Fill up button); only touched when it changes. */
  private showButton(): void {
    const w = this.bay && !this.host.atPumps() ? this.what(this.bay) : null;
    const text = !w ? '' : w.repair ? 'Workshop' : 'Spray shop';
    if (text === this.shown) return;
    this.shown = text;
    const b = this.btn;
    b.classList.toggle('hidden', !text);
    document.getElementById('hud')?.classList.toggle('at-workshop', !!text);
    b.innerHTML = '';
    if (!text) return;
    const k = document.createElement('kbd');
    k.textContent = 'O';
    b.append(k, `${w!.repair ? SERVICE_KINDS.car_workshop.icon : SERVICE_KINDS.paint.icon} ${text}`);
    b.setAttribute('aria-label', text);
  }

  /** The owned vehicle in use (its saved entry), or null for a hired or borrowed one. */
  private mine(): Owned | null {
    const s = this.host.book();
    return s.using ? s.owned.find((o) => o.id === s.using) ?? null : null;
  }

  private stopped(): boolean {
    const d = this.host.driving;
    return d.active && Math.abs(d.car.speed) < STOPPED;
  }

  private done(text: string): string {
    const saved = this.host.save();
    this.host.refreshPhone();
    return saved ? text : `${text} Storage unavailable: kept in this tab.`;
  }

  // ---- repairs ------------------------------------------------------------------------------------------------------

  /** Repair the vehicle in use in the bay, at the workshop's price. Returns what to say. */
  repairHere(): string {
    const d = this.host.driving;
    if (!this.bay || !this.what(this.bay).repair || !this.stopped()) return `Stop in the bay of ${workshopFor(d.kind) === 'moto_workshop' ? 'a motorcycle' : 'a car'} workshop to have it repaired there.`;
    if (this.mechanicLeft > 0) return `The mechanic you called is on the way: about ${Math.ceil(this.mechanicLeft)} s.`;
    const cost = workshopRepair(d.kind, d.damage);
    if (cost <= 0) return `Your ${KIND_WORD[d.kind]} needs no repair.`;
    if (!this.host.debit('repair', cost)) return `The repair costs ${formatRM(cost)}; you have ${formatRM(this.host.money())}.`;
    d.repair();
    return this.done(`Repaired at the workshop for ${formatRM(cost)}.`);
  }

  /** Call the mobile mechanic to the vehicle in use: paid now, repaired after a wait in real seconds. */
  callMechanic(): string {
    const d = this.host.driving, price = mobileRepair(d.kind, d.damage), word = KIND_WORD[d.kind];
    const why = mechanicOrder(d.kind, d.damage, this.host.money(), this.mechanicLeft > 0);
    if (why === 'pending') return `A mechanic is already on the way: about ${Math.ceil(this.mechanicLeft)} s.`;
    if (why === 'none') return `Your ${word} needs no repair.`;
    if (why === 'money' || !this.host.debit('repair', price)) return `The mobile mechanic charges ${formatRM(price)}; you have ${formatRM(this.host.money())}.`;
    this.mechanicLeft = mechanicSeconds();
    this.mechanicFor = this.serial;
    this.mechanicPaid = price;
    this.mechanicKind = word;
    return this.done(`A mechanic is on the way to your ${word} (${formatRM(price)}): about ${Math.ceil(this.mechanicLeft)} s.`);
  }

  /** The mechanic has come: the vehicle in use is repaired, if it is still the one called for (otherwise the money comes back). */
  private mechanicArrives(): void {
    const d = this.host.driving;
    if (this.mechanicFor !== this.serial) {
      // (the money back, as income would count it as earned: the spending is taken back out of both ledgers instead)
      this.host.toast(`The mechanic found no ${this.mechanicKind} of yours waiting and left; ${formatRM(this.mechanicPaid)} refunded.`, 4.5);
      this.refund(this.mechanicPaid);
    } else {
      d.repair();
      this.host.toast(`The mechanic has repaired your ${KIND_WORD[d.kind]}.`, 3.5);
    }
    this.mechanicPaid = 0;
    this.host.save();
    this.host.refreshPhone();
  }

  /** Set by Play: puts a refund back in the wallet and out of the spending ledgers. */
  refund: (amount: number) => void = () => undefined;

  // ---- upgrades and paint -------------------------------------------------------------------------------------------

  /** Fit the next tier of a part to the owned vehicle in use, in the bay; `shown` the price the phone showed. */
  upgrade(part: Part, shown: number): string {
    const d = this.host.driving, s = this.host.book();
    if (!this.bay || !this.what(this.bay).upgrade || !this.stopped()) return 'Stop in a workshop bay to have it upgraded.';
    const r = buyUpgrade(s, s.using, part, shown, (price) => this.host.debit('upgrades', price));
    if (!r.ok) return r.reason === 'notOwned' ? 'Upgrades are for your own vehicles: this one is not yours.' : r.reason === 'top' ? `${PART_NAME[part]}: the top tier is fitted.` : r.reason === 'changed' ? 'The price has changed: look again.' : 'There is not enough in your wallet.';
    const o = this.mine()!;
    d.setVehicle(d.kind, d.paint, d.damage, d.fuel, o.upgrades);
    return this.done(`${PART_NAME[part]} tier ${o.upgrades[part]} fitted for ${formatRM(r.price)}.`);
  }

  /** Paint the owned vehicle in use a colour of the card, in a bay that paints. */
  repaint(hex: number): string {
    const d = this.host.driving, s = this.host.book();
    if (!this.bay || !this.what(this.bay).paint || !this.stopped()) return 'Stop in the bay of a spray shop or workshop to have it painted.';
    // (the colour it has now, as the save will have it: the vehicle in use carries its paint)
    const o = this.mine();
    if (o) o.paint = d.paint;
    const r = buyPaint(s, s.using, hex, (price) => this.host.debit('paint', price));
    if (!r.ok) return r.reason === 'notOwned' ? 'Paint is for your own vehicles: this one is not yours.' : r.reason === 'same' ? 'It is that colour already.' : r.reason === 'unknown' ? 'That colour is not on the card.' : `A paint job costs ${formatRM(paintPrice())}; you have ${formatRM(this.host.money())}.`;
    d.setVehicle(d.kind, hex, d.damage, d.fuel, d.upgrades);
    return this.done(`Painted ${colourName(hex).toLowerCase()} for ${formatRM(r.price)}.`);
  }

  // ---- the phone ----------------------------------------------------------------------------------------------------

  view(): WorkshopView {
    const d = this.host.driving, money = this.host.money(), w = this.what(this.bay), o = this.mine();
    const upgrades = o?.upgrades ?? STOCK;
    let repair: WorkshopView['repair'] = null;
    if (this.repairs) {
      const here = workshopRepair(d.kind, d.damage), mobile = mobileRepair(d.kind, d.damage);
      const why = mechanicOrder(d.kind, d.damage, money, this.mechanicLeft > 0);
      repair = {
        damaged: here > 0, here: w.repair && here > 0 ? formatRM(here) : null, workshop: formatRM(here),
        mobile: formatRM(mobile), mobileOk: why === 'ok', why: why === 'money' ? 'Not enough money: finish a job first.' : '',
        coming: this.mechanicLeft > 0 ? Math.ceil(this.mechanicLeft) : null, find: workshopFor(d.kind),
      };
    }
    return {
      place: this.bay ? describeService(this.bay) : null,
      title: w.repair ? 'Workshop' : 'Spray shop',
      repair, owned: !!o, line: upgradeLine(upgrades),
      upgrades: w.upgrade ? PARTS.map((part) => {
        const next = nextUpgrade(d.kind, upgrades, part);
        return { part, name: PART_NAME[part], tier: upgrades[part], price: next ? formatRM(next.price) : null, value: next?.price ?? null, ok: !!o && !!next && money + 1e-9 >= next.price };
      }) : null,
      paint: w.paint ? {
        price: formatRM(paintPrice()), ok: !!o && money + 1e-9 >= paintPrice(),
        colours: PAINT_COLOURS.map((c) => ({ ...c, current: c.hex === d.paint })),
      } : null,
    };
  }
}
