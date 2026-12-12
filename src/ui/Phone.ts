// N1-M7: the phone. A small phone-shaped menu for play: the wallet, the job in hand, job offers (food deliveries and
// taxi fares), the garage, saving, and shortcuts to the GPS, the map and the pause menu. Opened with T or the phone
// button of the HUD; while it is open the game runs on but the controls are let go, as with the full map.
// E0: with the economy (`apps`), the home screen is a grid of apps (Jobs, Vehicles, Map, Wallet), each a screen of its
// own, so that the later apps still fit a small phone; without it (`?econ=0`) it is the one list of N1-M7.
// E1a (`places`): the Map app has "Find the nearest...", a grid of the kinds of place; a tap routes the GPS to the
// nearest of that kind by road.
// E1b (`hire`): a vehicle on hire shows its meter on the home screen and in the Vehicles app.
// E5b (`home`): a fifth app, Home (renting, buying, sleeping, the way home); "Bring it home" in the Vehicles app.
// E11a (`airportJobs`): a Jobs row, Airport: the taxi queue at the Arrival Hall, the arrivals board, deadline transfers.
// E11b (`sentral`): a Jobs row, Kuching Sentral: the bus board and the bus passengers waiting at the taxi rank.
// E6a (`courier`): a Jobs row, Courier rounds; a round in hand lists its drops on the job card, each one pickable next.
// E7 (`trials`): a Jobs row, Time trials: the three closed courses, their medal times and bests, start and stop.
// DOM and text only: what the buttons do lives in src/play/Play.ts.
import type { JobKind } from '../play/missions.ts';
import type { WorkshopView } from '../play/workshopDesk.ts';
import type { DealerView } from '../play/dealerDesk.ts';
import type { HomeView } from '../play/homeDesk.ts';
import type { AirportView } from '../play/airportDesk.ts';
import type { SentralView } from '../play/sentralDesk.ts';
import type { TourView } from '../play/tourDesk.ts';
import type { TrialsView } from '../play/trialsDesk.ts';
import type { RegularsView } from '../play/regularsDesk.ts';
import type { FinesView } from '../play/finesDesk.ts';
import { STAMP_REWARD, type Stamp } from '../play/passport.ts';
import { VERSES, verseText, type VerseBook } from '../play/streetVerse.ts';
import { echoes } from '../play/streetEcho.ts';
type StampView = Stamp & { distance: number; nearby: boolean; collected: boolean; observed: boolean };

export interface OfferView { id: number; from: string; to: string; meta: string; fare: string; /** E3c: a hot spot's request */ hot?: boolean }

/** One side of the Wallet (earned, or spent): its categories and its total, this session and in all. */
export interface WalletSide { rows: { id: string; label: string; session: string; all: string }[]; session: string; all: string }

export interface PhoneStatus {
  wallet: { income: WalletSide; spending: WalletSide };
  money: string;
  /** The job in hand: a title ("Food delivery"), what to do now, and where. */
  job: { title: string; step: string; place: string; pay: string; /** E6c: a tour on its way to a stop: "Skip this stop" */ skip?: boolean; /** E6a: a courier round's drops: made, and the one the GPS leads to. */ drops?: { place: string; done: boolean; next: boolean }[] } | null;
  vehicle: {
    name: string; driving: boolean; damage: number; repair: string | null; canRepair: boolean;
    /** E1b: the meter of a hired vehicle (running while it is driven); null for the player's own or without hire. */
    hire?: { kind: string; owed: string; time: string; rate: string; /** Street cars: what buying it costs ("RM 650.00"), null when it cannot be bought. */ buy?: string | null; /** Lent by a friendly driver: no meter. */ borrowed?: boolean } | null;
    /** What the Vehicles app says about taking vehicles. */
    note?: string;
    /**
     * E2a: the tank of the vehicle in use ("Fuel 62%", "about 12 km left"); `fill`: the price of filling it, while it stands
     * at the pumps; the can by phone: its price, whether it may be ordered (else why not), and seconds until one comes.
     */
    fuel?: { text: string; level: 'empty' | 'low' | 'ok'; km: string; fill: string | null; can: string; canOk: boolean; canWhy: string; coming: number | null } | null;
    /** E2b: the workshop bay, the mobile mechanic, upgrades and paint (null with `?workshops=0&paint=0`). */
    workshop?: WorkshopView | null;
    /** E5a: the dealer's forecourt the player stands on, and its stock (null with `?dealer=0`). */
    dealer?: DealerView | null;
  };
  /** Finished jobs, by kind, and everything earned. */
  stats: string;
  /** Why taxi fares cannot be taken now (not in a taxi), or '' when they can. */
  taxiBlock: string;
  /** A parked taxi is known nearby: metres to it. */
  taxiNear: number | null;
  /** E3a: e-hail rides (null with `?ride=0`): why they cannot be taken now ('' when they can), and the surge of the weather and hour now ('' for none). */
  /**
   * E4a: kapcai express runs (null with `?express=0`): why they cannot be taken now ('' when they can), the old-town
   * district the player is in ('' outside it), and how far the nearest parked kapcai is (null: none, or no need).
   */
  express?: { block: string; district: string; kapcaiNear: number | null } | null;
  /**
   * E4b: pickup cargo (null with `?cargo=0`): why it cannot be taken now ('' when it can), the dawn market run's note
   * ('' outside its window), and how far the nearest parked pickup is (null: none, or no need).
   */
  cargo?: { block: string; dawn: string; pickupNear: number | null } | null;
  /** E14: lorry freight (null with `?freight=0`, and until the player owns a lorry): why it cannot be hauled now ('' when it can). */
  freight?: { block: string } | null;
  ride?: { block: string; /** on foot, and the player's vehicle is a car ("Walk to my vehicle") */ toCar: boolean; surge: string; /** a short ride in the rain at most this ("x1.4") */ shortCap: string; /** E3c: a burst of requests at hot spots now ("Mall closing time: 4 requests, 1:52 left"; '' for none) */ hot?: string } | null;
  /**
   * E3b (null with `?rating=0`): the passenger rating ("4.5"; `short`: below `shortBelow`, short offers only and the
   * surge at most `lowCap`; `near`: nearer pick-ups), the skill level of each kind (`bonus` "+8 %", clean jobs to the
   * `next` level) and the streak of clean jobs (`streakOn`: the next clean job's tip is `streakTip` higher).
   */
  standing?: {
    rating: string; short: boolean; near: boolean; shortBelow: string; lowCap: string;
    levels: { kind: JobKind; name: string; level: number; bonus: string; next: number }[];
    streak: number; streakOn: boolean; streakTip: string; streakJobs: number;
  } | null;
  /** E5b: the Home app (null with `?home=0`). */
  home?: HomeView | null;
  /** E11a: the Airport screen, a Jobs row (null with `?airportJobs=0`). */
  airport?: AirportView | null;
  /** E11b: the Kuching Sentral screen, a Jobs row (null with `?sentral=0`). */
  sentral?: SentralView | null;
  /** E6a: courier rounds, a Jobs row: why they cannot be taken yet ('' when they can), the row's line, the rule. */
  courier?: { block: string; line: string; rule: string } | null;
  /** E6c: the Tours screen, a Jobs row (null with `?tour=0`). */
  tour?: TourView | null;
  /** E7: the Time trials screen, a Jobs row (null with `?trials=0`). */
  trials?: TrialsView | null;
  /** E13: the Regulars screen, in the More work group (null with `?regulars=0`). */
  regulars?: RegularsView | null;
  /** E8a: unpaid summonses, on the Wallet app (null with `?fines=0`). */
  fines?: FinesView | null;
}

import type { AdventureView } from './AdventureView.ts';

import { blocks, type plateOrders } from '../play/studio.ts';

export interface PhoneHost {
  plates():ReturnType<typeof plateOrders>;
  pullProof(left:string,right:string,type:string[]):string;
  soundBeat(pitch:number):void;
  echoBest(place:string):number|undefined;
  finishEcho(place:string,taps:number[]):string;
  hasPrint():boolean;
  buyPrint():string;
  studies(): {key:string; place:string; caption:string}[];
  light():string;
  observeLight(id:string,choice:number):string;
  fleet(): { stock:{name:string; price:number; detail:string}[]; kind:string; owned:{id:string; name:string; selected:boolean; /** E5a: where it stands ("Jalan Padungan · 340 m") */ where?:string; /** E5b: "bring it home" (null: no home, at home, or being driven) */ home?:{fee:string; value:number; ok:boolean; why:string} | null; /** E8b: rented out (take it back), or rent it out at the office the player stands at (null: neither) */ rental?:{rented:boolean; label:string; line:string; ok:boolean; why:string} | null}[]; price:number|null; affordable:boolean; full?:boolean; /** E5a: vehicles are bought at dealers */ dealer?:boolean };
  locateOwned(id:string):void;
  /** Street cars: bring an owned vehicle to a kerb near the player; returns what to say. */
  callOwned(id:string):string;
  /** E8b: rent an owned vehicle out at the car rental office the player stands at; take a rented-out one back. Each returns what to say. */
  rentOut?(id:string):string;
  takeBack?(id:string):string;
  /** E5a: buy a vehicle of this kind at the dealer the player stands at, at the price shown; returns what to say. */
  buyDealer?(kind:string,price:number):string;
  /** E8a: pay summons `index` (-1: all) at the amount shown; returns what to say. */
  payFines?(index: number, shown: number): string;
  /** E5b: bring an owned vehicle home for the fee shown; rent or buy the home the player stands at; sleep; the way home. */
  bringHome?(id:string,fee:number):string;
  takeHome?(how:'rent'|'buy',price:number):string;
  sleep?():string;
  goHome?():void;
  /** Street cars: parked vehicles shown on the minimap (null: not offered). */
  mapCars():boolean|null;
  setMapCars(on:boolean):void;
  buyHire(price:number,kind:string):string;
  profile(): { career:ReturnType<typeof import('../play/profile.ts').careerProfile>; finishes:ReturnType<typeof import('../play/profile.ts').finishes>; paint:number; owned:boolean; days:number; best?:number };
  paint(id:string):string;
  daily(): { day:string; joined:boolean; stops:{id:string; name:string; done:boolean; here:boolean}[] };
  dailyVisit(day:string,id:string):string;
  precision(): { active: boolean; ready: boolean; best?: number; message: string };
  precisionAction(): void;
  encounters(): { id: string; title: string; detail: string; stop: string; actions: { id: string; label: string }[] }[];
  meet(id: string, action: string): string;
  passport(): StampView[];
  passportAction(id: string, action: 'route' | 'collect' | 'observe' | 'fold', answer?: string): string;
  verse(): VerseBook;
  discardVerse(): boolean;
  findVehicle(): void;
  adventure?(): AdventureView | null;
  adventureAction?(id: string): string;
  /** E0: the home screen is a grid of apps. */
  apps: boolean;
  canOpen(): boolean;
  onOpenChange(open: boolean): void;
  status(): PhoneStatus;
  offers(kind: JobKind): Promise<OfferView[]>;
  accept(id: number, soup?: boolean): void;
  cancelJob(): void;
  showRoute(): void;
  findTaxi(): void;
  /** E4a: a walking route to the nearest parked kapcai. */
  findKapcai?(): void;
  /** E4b: a walking route to the nearest parked pickup. */
  findPickup?(): void;
  /** E11a: the GPS (or a walking route) to the Arrival Hall kerb. */
  toKerb?(): void;
  /** E11b: the GPS (or a walking route) to the taxi rank at Kuching Sentral. */
  toSentral?(): void;
  /** E6a: the GPS to this drop of the courier round in hand next. */
  courierNext?(i: number): void;
  /** E6c: skip a tour's next stop (it pays nothing, and the bonus for all is lost). */
  skipStop?(): void;
  /** E6b: the photo hunt's album and sets (null: off); the viewfinder; directions to a landmark not yet photographed. */
  camera?(): import('../play/photoDesk.ts').CameraView | null;
  openCamera?(): void;
  routePhoto?(id: string): void;
  /** A touch screen (the camera's hint names no key). */
  touch?: boolean;
  /** E7: start or stop a time trial (each returns what to say), and the GPS to a course's start. */
  trialStart?(id: string): string;
  trialStop?(): string;
  /** E13: yes or no to a regular's contract offer, and take today's order of a contract (each returns what to say). */
  regularsAccept?(): string;
  regularsDecline?(): string;
  regularsTake?(id: number): string;
  toTrial?(id: string): void;
  /** E1a: "Find the nearest..." is on the Map app. */
  places: boolean;
  /** E1a: the kinds of place, with how far the nearest is ('' while the places load). */
  placeKinds(): { group: string; title: string; icon: string; sub: string }[];
  /** E1a: route the GPS to the nearest of a kind; resolves to null when routed, else why not. */
  findNearest(group: string): Promise<string | null>;
  repair(): void;
  /** E2a: fill the tank at the pumps; order a can of fuel. Each returns what to say. */
  fillUp(): string;
  orderCan(): string;
  /** E2b: repair in the bay; call the mobile mechanic; fit the next tier of a part (at the price shown); paint. Each returns what to say. */
  repairHere?(): string;
  callMechanic?(): string;
  upgrade?(part: string, price: number): string;
  repaint?(hex: number): string;
  /** Returns false when the progress could not be stored. */
  save(): boolean;
  openGps(): void;
  openMap(): void;
  pause(): void;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

/** The line under an owned vehicle: whether it is in use, and (E5a) where it stands. */
function ownedSub(o: { selected: boolean; where?: string }): string {
  if (o.where === undefined) return o.selected ? 'Current vehicle' : 'Walk to this vehicle to switch';
  return o.selected ? `Current vehicle · ${o.where}` : `${o.where} · walk to it to switch`;
}

// ('home' is the phone's own home screen; the E5b Home app is 'house')
/** The E6/E7 integration: the Jobs rows that sit on the "More work" screen when two or more are on (`Phone.grouped`). */
const WORK = ['airport', 'sentral', 'tour', 'trials', 'regulars', 'freight'] as const;

type Screen = 'press' | 'shops' | 'home' | JobKind | 'garage' | 'jobs' | 'map' | 'wallet' | 'find' | 'adventure' | 'passport' | 'verse' | 'nearby' | 'daily' | 'profile' | 'studies' | 'echo' | 'activities' | 'workshop' | 'dealer' | 'house' | 'camera' | 'trials' | 'work' | 'regulars';

export class Phone {
  open = false;
  private host: PhoneHost;
  private root: HTMLElement;
  private body: HTMLElement;
  private title: HTMLElement;
  private money: HTMLElement;
  private back: HTMLButtonElement;
  private screen: Screen = 'home';
  private pressOrder = 0;
  private pressType:string[] = [];
  private stampId = '';
  private nearbyChild: Screen | null = null;
  private note = '';
  /** Street cars: the hire card's "Buy this one" opens the Vehicles app with the confirmation already asked. */
  private confirmBuy = false;
  /** E2b: the upgrade waiting for its second tap, and the colour picked on the paint card. */
  private confirmPart = '';
  private pickedPaint: number | null = null;
  /** E5a: the dealer's vehicle waiting for its second tap. */
  private confirmDeal = '';
  /** E5b: renting or buying waiting for its second tap. */
  private confirmHome = '';
  private token = 0;
  /** E1a: how many times the find screen has redrawn itself while the places load. */
  private findWaits = 0;
  readonly button: HTMLButtonElement;

  constructor(host: PhoneHost) {
    this.host = host;
    this.button = el('button', 'icon-btn', '\u{1F4F1}');
    this.button.id = 'btn-phone';
    this.button.type = 'button';
    this.button.title = host.apps ? 'Phone: jobs, vehicles, wallet (T)' : 'Phone: jobs, garage, save (T)';
    this.button.setAttribute('aria-label', 'Phone');
    this.button.addEventListener('click', (e) => { e.stopPropagation(); this.button.blur(); this.toggle(); });
    document.getElementById('topbar')!.prepend(this.button);

    this.root = el('div', 'hidden');
    this.root.id = 'phone';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-label', 'Phone');
    const head = el('div', 'ph-head');
    this.back = el('button', 'ph-back', '‹');
    this.back.type = 'button';
    this.back.setAttribute('aria-label', 'Back');
    this.back.addEventListener('click', () => {
      this.note = '';
      if (this.screen === 'verse') this.show('passport');
      else if (this.screen === 'press') this.show('nearby');
      else if (this.screen === this.nearbyChild) {
        this.nearbyChild = null;
        this.show('nearby');
      }
      // (the E6/E7 integration: a screen of the "More work" group goes back to it; that screen goes back to Jobs)
      else if (this.host.apps && (WORK as readonly string[]).includes(this.screen) && this.grouped()) this.show('work');
      else if (this.host.apps && (this.screen === 'trials' || this.screen === 'work' || this.screen === 'regulars')) this.show('jobs');
      else if (this.host.apps && (this.screen === 'delivery' || this.screen === 'taxi' || this.screen === 'ride' || this.screen === 'express' || this.screen === 'cargo' || this.screen === 'airport' || this.screen === 'sentral' || this.screen === 'courier' || this.screen === 'tour' || this.screen === 'freight')) this.show('jobs');
      else this.show(this.screen === 'find' ? 'map' : this.screen === 'workshop' || this.screen === 'dealer' ? 'garage' : 'home');
      this.confirmHome = '';
    });
    this.title = el('b', 'ph-title', 'Phone');
    this.money = el('span', 'ph-money');
    this.money.id = 'ph-money';
    const close = el('button', 'ph-close', '✕');
    close.type = 'button';
    close.title = 'Close (T)';
    close.setAttribute('aria-label', 'Close phone');
    close.addEventListener('click', () => this.toggle(false));
    head.append(this.back, this.title, this.money, close);
    this.body = el('div', 'ph-body');
    this.root.append(head, this.body);
    for (const type of ['pointerdown', 'wheel', 'touchstart', 'click'] as const) this.root.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
    // (on the page itself, not in the HUD: it must lie above the touch controls)
    document.body.append(this.root);

    window.addEventListener('keydown', (e) => {
      if (e.code !== 'KeyT' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement | null)?.closest?.('input,textarea')) return;
      if (this.open || this.host.canOpen()) this.toggle();
    });
  }

  toggle(force?: boolean): void {
    const open = force ?? !this.open;
    if (open === this.open || (open && !this.host.canOpen())) return;
    this.open = open;
    this.root.classList.toggle('hidden', !open);
    this.button.classList.toggle('on', open);
    this.host.onOpenChange(open);
    if (open) { this.note = ''; this.nearbyChild = null; this.confirmHome = ''; this.show('home'); }
  }

  /** E2b: open the phone on a screen (the Workshop button). */
  openAt(screen: 'workshop' | 'dealer'): void {
    if (!this.open) this.toggle(true);
    if (!this.open) return;
    this.note = '';
    this.confirmPart = '';
    this.pickedPaint = null;
    this.confirmDeal = '';
    this.show(screen);
  }

  /** Called every frame (cheap): the phone closes itself when it may not be open (menus, the map, OP mode). */
  update(): void {
    if (this.open && !this.host.canOpen()) this.toggle(false);
  }

  /** Redraw what is on screen (the job changed, money came in). */
  refresh(): void {
    // (not the find screen: a search may be under way on it, and nothing on it shows money or the job)
    if (!this.open || this.screen === 'find') return;
    if (this.screen === 'delivery' || this.screen === 'taxi' || this.screen === 'ride' || this.screen === 'express' || this.screen === 'cargo' || this.screen === 'airport' || this.screen === 'sentral' || this.screen === 'courier' || this.screen === 'tour' || this.screen === 'freight') {
      const status = this.host.status();
      if (!status.job) { this.money.textContent = status.money; return; }
    }
    this.show(this.screen);
  }

  /**
   * E5a: the owned vehicles' place lines changed (the street names have loaded): only those lines change in place, as
   * for the meter, so a purchase waiting for its confirmation on the Vehicles screen is not dropped by a redraw.
   */
  placesTick(): void {
    if (!this.open || this.screen !== 'garage' || !this.host.apps) return;
    for (const o of this.host.fleet().owned) {
      const sub = this.body.querySelector(`#ph-owned-${CSS.escape(o.id)} .ph-sub`);
      if (sub) sub.textContent = ownedSub(o);
    }
  }

  /**
   * E11a: a second passed at the airport: the board's countdowns and the queue's line change in place (a redraw would
   * drop the transfers listed below them), and the Jobs app's Airport row.
   */
  boardTick(): void {
    if (!this.open || (this.screen !== 'airport' && this.screen !== 'jobs' && this.screen !== 'work' && this.screen !== 'sentral')) return;
    const st = this.host.status(), a = st.airport, b = st.sentral;
    if (this.screen === 'jobs' || this.screen === 'work') {
      // (E11b: and the Kuching Sentral row)
      const sub = this.body.querySelector('#ph-airport .ph-sub'), bus = this.body.querySelector('#ph-sentral .ph-sub');
      if (sub && a) sub.textContent = a.line;
      if (bus && b) bus.textContent = b.line;
      return;
    }
    if (this.screen === 'sentral') {
      if (!b) return;
      this.body.querySelector('#ph-buses')?.replaceWith(this.busBoard(b));
      const r = this.body.querySelector('#ph-to-sentral .ph-sub');
      if (r) r.textContent = this.rankSub(b);
      return;
    }
    if (!a) return;
    this.body.querySelector('#ph-board')?.replaceWith(this.board(a));
    const q = this.body.querySelector('#ph-queue');
    if (q) q.textContent = a.queue;
    const k = this.body.querySelector('#ph-to-kerb .ph-sub');
    if (k) k.textContent = this.kerbSub(a);
  }

  /** E11a: the arrivals board ("From Kuala Lumpur · lands in 1:40"). */
  private board(a: AirportView): HTMLElement {
    const b = el('div', 'ph-note ph-board');
    b.id = 'ph-board';
    b.append(el('b', '', 'Arrivals'));
    for (const f of a.board) {
      const line = el('div', `ph-flight${f.landed ? ' landed' : ''}`, `From ${f.from} · ${f.when}`);
      line.dataset.id = String(f.id);
      b.append(line);
    }
    return b;
  }
  /** E11b: the bus board ("From Sibu · arrives in 2:10", "From Miri · in · 2 waiting for a taxi · 1:40 left"). */
  private busBoard(v: SentralView): HTMLElement {
    const b = el('div', 'ph-note ph-board');
    b.id = 'ph-buses';
    b.append(el('b', '', 'Buses'));
    for (const x of v.board) {
      const line = el('div', `ph-flight${x.in ? ' landed' : ''}`, `From ${x.from} · ${x.when}`);
      line.dataset.id = String(x.id);
      b.append(line);
    }
    return b;
  }
  private rankSub(v: SentralView): string { return v.rank === 'here' ? 'You are at the rank' : `The taxi rank · ${v.rank}`; }

  /** E11b: bus passengers came to the rank or went: the Sentral screen, if open with no job in hand, is drawn again. */
  sentralChanged(): void {
    if (this.open && this.screen === 'sentral' && !this.host.status().job) this.show('sentral');
  }

  private kerbSub(a: AirportView): string { return a.kerb === 'here' ? 'You are at the kerb' : `Kuching International Airport · ${a.kerb}`; }

  /** E3c: a burst of hot-spot requests began or ended: the rides screen, if open with no job in hand, is drawn again. */
  hotChanged(): void {
    if (this.open && this.screen === 'ride' && !this.host.status().job) this.show('ride');
  }

  /**
   * The hire meter stepped. Only its figures change in place: a redraw every few seconds would drop a purchase waiting
   * for its confirmation, or a game under way on the screen.
   */
  meterTick(): void {
    if (!this.open) return;
    const st = this.host.status();
    this.money.textContent = st.money;
    const card = this.hireCard(st);
    if (!card) return;
    this.body.querySelector('#ph-hire')?.replaceWith(card);
    const sub = this.screen === 'home' && this.host.apps ? this.body.querySelector('#ph-garage .ph-sub') : null;
    if (sub) sub.textContent = this.vehicleSub(st);
  }

  private row(label: string, sub: string, id: string, fn: () => void, primary = false): HTMLButtonElement {
    const b = el('button', `ph-row${primary ? ' primary' : ''}`);
    b.type = 'button';
    b.id = id;
    b.append(el('span', 'ph-label', label));
    if (sub) b.append(el('span', 'ph-sub', sub));
    b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); fn(); });
    return b;
  }

  /** E1b: the hire meter: what it has run up, for how long, and whether it runs now. */
  private hireCard(st: PhoneStatus): HTMLElement | null {
    const h = st.vehicle.hire;
    if (!h) return null;
    const card = el('div', 'ph-job ph-hire');
    card.id = 'ph-hire';
    const meter = el('div', 'ph-place', h.borrowed ? 'No meter' : h.owed);
    meter.id = 'ph-meter';
    // street cars: buy the one on hire straight from its card (the Vehicles app asks to confirm). A small button on the
    // meter's line, so the card is no taller (upright, the home screen only just fits); not beside a job card, and the
    // stylesheet drops it on short (sideways) screens: the Vehicles app has the same button.
    const line = el('div', 'ph-hire-line');
    line.append(meter);
    if (h.buy && this.host.apps && this.screen !== 'garage' && !st.job) {
      const buy = el('button', 'ph-chip', `Buy · ${h.buy}`);
      buy.type = 'button';
      buy.id = 'ph-hire-buy';
      buy.addEventListener('click', (e) => { e.stopPropagation(); buy.blur(); this.note = ''; this.confirmBuy = true; this.show('garage'); });
      line.append(buy);
    }
    if (h.borrowed) card.append(el('b', '', `${h.kind} borrowed`), line, el('div', 'ph-sub', 'Lent by a friendly driver for a tip. Leave it anywhere, or buy it.'));
    else card.append(el('b', '', `${h.kind} on hire`), line, el('div', 'ph-sub', `${h.time} at ${h.rate} · ${st.vehicle.driving ? 'the meter is running' : 'stopped while you are out'}`));
    return card;
  }

  /** The job in hand, with its route and the way to give it up. */
  private jobCard(job: NonNullable<PhoneStatus['job']>): HTMLElement {
    const card = el('div', 'ph-job');
    card.id = 'ph-job';
    card.append(el('b', '', job.title), el('div', 'ph-step', job.step), el('div', 'ph-place', job.place), el('div', 'ph-sub', job.pay));
    // (E6a: a courier round's drops: those made ticked, the one the GPS leads to marked, any other tapped to go there next)
    if (job.drops) {
      const list = el('div', 'ph-drops');
      list.id = 'ph-drops';
      job.drops.forEach((d, i) => {
        if (d.done) { const r = el('div', 'ph-sub', `✓ ${d.place}`); r.id = `ph-drop-${i}`; list.append(r); return; }
        const b = this.row(d.place, d.next ? 'Next: the GPS leads here' : 'Go here next', `ph-drop-${i}`, () => { this.host.courierNext?.(i); this.show(this.screen); });
        if (d.next) b.disabled = true;
        list.append(b);
      });
      card.append(list);
    }
    const btns = el('div', 'ph-btns');
    btns.append(this.row('Show the route', '', 'ph-route', () => { this.host.showRoute(); this.toggle(false); }), this.row('Give up the job', '', 'ph-cancel', () => { this.host.cancelJob(); this.note = 'Job given up.'; this.show(this.screen); }));
    // (E6c: a tour's next stop can be skipped: no pay for it, no bonus for all)
    if (job.skip && this.host.skipStop) btns.append(this.row('Skip this stop', 'No pay for it, and no bonus for all', 'ph-skip-stop', () => { this.host.skipStop!(); this.show(this.screen); }));
    card.append(btns);
    return card;
  }

  private jobRows(st: PhoneStatus): HTMLButtonElement[] {
    // (the E6/E7 integration: ten rows do not fit a 360x800 phone without scrolling, so the work tied to one place or one
    // activity, the airport, Kuching Sentral, tours and time trials, sits on a "More work" screen when two or more are on)
    const more = this.workRows(st), names = more.map((b) => b.querySelector('.ph-label')?.textContent ?? '');
    return [
      ...this.mainRows(st),
      ...(more.length >= 2 ? [this.row('More work', names.join(' · '), 'ph-more-work', () => this.show('work'))] : more),
    ];
  }

  /** Whether the airport, Kuching Sentral, tours and time trials sit on the "More work" screen (two or more of them on). */
  private grouped(st: PhoneStatus = this.host.status()): boolean {
    return WORK.filter((k) => !!st[k]).length >= 2;
  }

  /** The Jobs screen's own rows: the work found anywhere in town. */
  private mainRows(st: PhoneStatus): HTMLButtonElement[] {
    return [
      this.row('Food delivery', 'Collect an order, take it to the customer. Any vehicle.', 'ph-delivery', () => this.show('delivery'), true),
      this.row('Taxi fares', st.taxiBlock || 'Collect a passenger, drive them there.', 'ph-taxi', () => this.show('taxi')),
      ...(st.express ? [this.row('Kapcai express', st.express.block || (st.express.district ? `Old town back lanes · you are in ${st.express.district}` : 'Old town back lanes · ride to the old town'), 'ph-express', () => this.show('express'))] : []),
      ...(st.cargo ? [this.row('Pickup cargo', st.cargo.block || st.cargo.dawn || 'Hardware, markets, freight · a heavy, careful drive', 'ph-cargo', () => this.show('cargo'))] : []),
      ...(st.courier ? [this.row('Courier rounds', st.courier.line, 'ph-courier', () => this.show('courier'))] : []),
      ...(st.ride ? [this.row('E-hail rides', st.ride.block || (st.ride.hot ? `Any car · ${st.ride.hot}` : st.ride.surge ? `Any car · surge ${st.ride.surge} now` : 'Any car · no surge just now'), 'ph-ride', () => this.show('ride'))] : []),
    ];
  }

  /** The "More work" group (E11a, E11b, E6c, E7): each row keeps its own id whether grouped or not. */
  private workRows(st: PhoneStatus): HTMLButtonElement[] {
    return [
      ...(st.airport ? [this.row('Airport', st.airport.line, 'ph-airport', () => this.show('airport'))] : []),
      ...(st.sentral ? [this.row('Kuching Sentral', st.sentral.line, 'ph-sentral', () => this.show('sentral'))] : []),
      ...(st.tour ? [this.row('Tours', st.tour.line, 'ph-tour', () => this.show('tour'))] : []),
      ...(st.trials ? [this.row('Time trials', st.trials.line, 'ph-trials', () => { this.note = ''; this.show('trials'); })] : []),
      ...(st.regulars ? [this.row('Regulars', st.regulars.line, 'ph-regulars', () => { this.note = ''; this.show('regulars'); })] : []),
      // (E14: only once a lorry is owned; tied to one vehicle, so in the group: the Jobs screen keeps its 7 rows)
      ...(st.freight ? [this.row('Lorry freight', st.freight.block || 'Port roads, yards and factories · pay by the load', 'ph-freight', () => this.show('freight'))] : []),
    ];
  }

  /** E3b: "Passenger rating 4.5 ★ · Levels: delivery 1 (+4 %), taxi 0, rides 0 · Streak 2 of 3". */
  private standingNote(s: NonNullable<PhoneStatus['standing']>): HTMLElement {
    const levels = s.levels.map((l) => `${l.name.toLowerCase()} ${l.level}${l.bonus ? ` (${l.bonus})` : ''}`).join(', ');
    const streak = s.streakOn ? `Streak ${s.streak}: clean jobs tip ${s.streakTip}` : `Streak ${s.streak} of ${s.streakJobs}`;
    const n = el('div', 'ph-note', `Passenger rating ${s.rating} ★${s.short ? ' (short offers only)' : ''} · Levels: ${levels} · ${streak}`);
    n.id = 'ph-standing';
    return n;
  }

  private noteLine(): void {
    if (!this.note) return;
    const n = el('div', 'ph-note', this.note);
    n.id = 'ph-note';
    this.body.append(n);
  }

  private gpsRow(st: PhoneStatus): HTMLButtonElement {
    return this.row('GPS', st.vehicle.driving ? 'Destinations by road' : 'At the wheel only', 'ph-gps', () => { this.toggle(false); this.host.openGps(); });
  }

  private mapRow(label: string): HTMLButtonElement {
    return this.row(label, '', 'ph-map', () => { this.toggle(false); this.host.openMap(); });
  }

  private saveRow(sub: string): HTMLButtonElement {
    return this.row('Save game', sub, 'ph-save', () => { this.note = this.host.save() ? 'Saved on this device.' : 'Could not save: this browser blocks storage.'; this.show('home'); });
  }

  private pauseRow(): HTMLButtonElement {
    return this.row('Pause menu', '', 'ph-pause', () => { this.toggle(false); this.host.pause(); });
  }

  /** The Vehicles app's line on the home screen: an empty or low tank first (E2a), then the hire, then the damage. */
  private vehicleSub(st: PhoneStatus): string {
    const f = st.vehicle.fuel, h = st.vehicle.hire;
    if (f?.level === 'empty') return f.coming !== null ? `Out of fuel · can in ${f.coming} s` : 'Out of fuel';
    if (f?.level === 'low') return `${f.text} · low`;
    const m = st.vehicle.workshop?.repair?.coming;
    if (m != null) return `Mechanic in ${m} s`;
    return h ? (h.borrowed ? 'Borrowed' : `On hire · ${h.owed}`) : this.damageLine(st);
  }

  /** E2a: the tank of the vehicle in use, filling it at the pumps, a can by phone, and the GPS to a petrol station. */
  private fuelRows(st: PhoneStatus): HTMLElement[] {
    const f = st.vehicle.fuel;
    if (!f) return [];
    const out: HTMLElement[] = [];
    if (f.fill) out.push(this.row(`Fill up here · ${f.fill}`, 'You are at the pumps.', 'ph-fill', () => { this.note = this.host.fillUp(); this.show('garage'); }, true));
    if (f.coming !== null) {
      const c = el('div', 'ph-sub', `A fuel can is on its way: about ${f.coming} s.`);
      c.id = 'ph-can-coming';
      out.push(c);
    } else if (f.level !== 'ok') {
      const b = this.row(`Order a fuel can · ${f.can}`, f.canOk ? 'Brought to your vehicle in a few seconds; dearer than the pump.' : f.canWhy, 'ph-can', () => { this.note = this.host.orderCan(); this.show('garage'); });
      b.disabled = !f.canOk;
      out.push(b);
    }
    if (this.host.places && f.level !== 'ok') {
      out.push(this.row('Find the nearest petrol station', 'The GPS takes you there by road.', 'ph-find-fuel', () => {
        this.note = 'Looking for the nearest petrol station by road…';
        this.show('garage');
        const token = this.token;
        void this.host.findNearest('fuel').then((why) => {
          if (token !== this.token || !this.open) return;
          if (why === null) { this.note = ''; this.toggle(false); return; }
          this.note = why;
          this.show('garage');
        });
      }));
    }
    return out;
  }

  /** E2b: on the Vehicles app: the way into the workshop while in a bay, and the repair (there, or by the mobile mechanic). */
  private workshopRows(st: PhoneStatus): HTMLElement[] {
    const w = st.vehicle.workshop;
    if (!w) return [];
    const out: HTMLElement[] = [];
    if (w.place) out.push(this.row(`Open the ${w.title.toLowerCase()}`, w.place, 'ph-workshop', () => { this.note = ''; this.confirmPart = ''; this.pickedPaint = null; this.show('workshop'); }, true));
    out.push(...this.repairRows(w, 'garage'));
    return out;
  }

  /** E5a: on the Vehicles app, the way into the dealer's screen while on its forecourt. */
  private dealerRow(st: PhoneStatus): HTMLElement[] {
    const v = st.vehicle.dealer;
    if (!v?.place) return [];
    return [this.row(`Open the ${v.title.toLowerCase()}`, v.place, 'ph-dealer', () => { this.note = ''; this.confirmDeal = ''; this.show('dealer'); }, true)];
  }

  /** E5a: the Dealer screen, on a forecourt: its stock with prices; a tap asks, the second buys. */
  private dealerScreen(st: PhoneStatus): void {
    const v = st.vehicle.dealer, body = this.body;
    this.title.textContent = v?.place ? v.title : 'Dealer';
    if (!v?.place) {
      body.append(el('div', 'ph-note', 'Stand on the forecourt of a car or motorcycle dealer to see what it sells. Find the nearest on the Map app.'));
      this.noteLine();
      return;
    }
    body.append(el('div', 'ph-step', v.place));
    // (E8a: unpaid summonses stop every sale: paid here, the stock can be bought)
    body.append(...this.summonsRows(st, 'dealer'));
    for (const s of v.stock) {
      const confirm = this.confirmDeal === s.kind && s.ok;
      const b = this.row(confirm ? `Confirm: buy the ${s.name.toLowerCase().replace('suv', 'SUV')} · ${s.price}` : `${s.name} · ${s.price}`, s.ok ? s.detail : s.why, `ph-deal-${s.kind}`, () => {
        if (!confirm) { this.confirmDeal = s.kind; this.note = ''; this.show('dealer'); return; }
        // (one press buys: the button is off the moment it is pressed, and a stale price is refused by the game)
        b.disabled = true;
        this.confirmDeal = '';
        this.note = this.host.buyDealer?.(s.kind, s.value) ?? '';
        this.show('dealer');
      }, confirm);
      b.disabled = !s.ok;
      body.append(b);
    }
    const sub = v.full ? 'Your garage is full: you cannot buy another vehicle.' : v.missing;
    if (sub) { const m = el('div', 'ph-sub', sub); m.id = 'ph-deal-missing'; body.append(m); }
    this.noteLine();
  }

  /** E2b: the repair in the bay, or the mobile mechanic (and the GPS to the nearest workshop) away from one. */
  private repairRows(w: WorkshopView, back: Screen): HTMLElement[] {
    const r = w.repair;
    if (!r || !r.damaged) return [];
    if (r.here) return [this.row(`Repair here · ${r.here}`, `The mobile mechanic would charge ${r.mobile}.`, 'ph-repair-here', () => { this.note = this.host.repairHere?.() ?? ''; this.show(back); }, true)];
    if (r.coming !== null) {
      const c = el('div', 'ph-sub', `A mechanic is on the way: about ${r.coming} s.`);
      c.id = 'ph-mechanic-coming';
      return [c];
    }
    const b = this.row(`Call a mobile mechanic · ${r.mobile}`, r.mobileOk ? `Comes to you; a workshop charges ${r.workshop}.` : r.why, 'ph-mechanic', () => { this.note = this.host.callMechanic?.() ?? ''; this.show(back); });
    b.disabled = !r.mobileOk;
    const out: HTMLElement[] = [b];
    if (this.host.places) {
      const what = r.find === 'moto_workshop' ? 'motorcycle workshop' : 'car workshop';
      out.push(this.row(`Find the nearest ${what}`, 'The GPS takes you there by road.', 'ph-find-workshop', () => {
        this.note = `Looking for the nearest ${what} by road…`;
        this.show(back);
        const token = this.token;
        void this.host.findNearest(r.find).then((why) => {
          if (token !== this.token || !this.open) return;
          if (why === null) { this.note = ''; this.toggle(false); return; }
          this.note = why;
          this.show(back);
        });
      }));
    }
    return out;
  }

  /** E2b: the Workshop screen, in a bay: the repair, the next tier of each upgrade, and the paint card. */
  private workshopScreen(st: PhoneStatus): void {
    const w = st.vehicle.workshop, body = this.body;
    this.title.textContent = w?.place ? w.title : 'Workshop';
    if (!w?.place) {
      body.append(el('div', 'ph-note', 'Stop in the bay of a workshop or spray shop for repairs, upgrades and paint.'));
      this.noteLine();
      return;
    }
    const line = el('div', 'ph-sub', `${st.vehicle.name}${w.line ? ` · ${w.line}` : ''}`);
    line.id = 'ph-ws-line';
    body.append(el('div', 'ph-step', w.place), line, ...this.repairRows(w, 'workshop'));
    if (!w.owned && (w.upgrades || w.paint)) {
      const n = el('div', 'ph-note', 'Upgrades and paint are for your own vehicles: this one is not yours.');
      n.id = 'ph-ws-notyours';
      body.append(n);
    }
    if (w.upgrades) {
      body.append(el('h3', '', 'Upgrades'));
      for (const u of w.upgrades) {
        const confirm = this.confirmPart === u.part && u.price !== null && u.ok;
        const label = u.price === null ? `${u.name} · tier ${u.tier}, the top` : confirm ? `Confirm: ${u.name} tier ${u.tier + 1} · ${u.price}` : `${u.name} · tier ${u.tier + 1} · ${u.price}`;
        const b = this.row(label, `Fitted: tier ${u.tier} of 3`, `ph-up-${u.part}`, () => {
          if (!confirm) { this.confirmPart = u.part; this.note = ''; this.show('workshop'); return; }
          b.disabled = true;
          this.confirmPart = '';
          this.note = this.host.upgrade?.(u.part, u.value!) ?? '';
          this.show('workshop');
        }, confirm);
        b.disabled = !u.ok;
        body.append(b);
      }
    }
    if (w.paint) {
      body.append(el('h3', '', `Paint · ${w.paint.price}`));
      const card = el('div', 'ph-swatches');
      for (const c of w.paint.colours) {
        const sw = el('button', 'ph-swatch');
        sw.type = 'button';
        sw.id = `ph-paint-${c.hex.toString(16).padStart(6, '0')}`;
        sw.style.background = `#${c.hex.toString(16).padStart(6, '0')}`;
        sw.title = c.name;
        sw.setAttribute('aria-label', c.current ? `${c.name} (now)` : c.name);
        sw.setAttribute('aria-pressed', String(this.pickedPaint === c.hex));
        if (c.current) sw.classList.add('now');
        sw.addEventListener('click', (e) => { e.stopPropagation(); sw.blur(); this.pickedPaint = c.hex; this.note = ''; this.show('workshop'); });
        card.append(sw);
      }
      body.append(card);
      const pick = w.paint.colours.find((c) => c.hex === this.pickedPaint && !c.current);
      if (pick) {
        const b = this.row(`Paint it ${pick.name.toLowerCase()} · ${w.paint.price}`, w.paint.ok ? 'A solid colour; it stays after a reload.' : w.owned ? 'Not enough money: finish a job first.' : 'Only your own vehicles.', 'ph-paint-confirm', () => {
          b.disabled = true;
          this.pickedPaint = null;
          this.note = this.host.repaint?.(pick.hex) ?? '';
          this.show('workshop');
        }, true);
        b.disabled = !w.paint.ok;
        body.append(b);
      }
    }
    this.noteLine();
  }

  private damageLine(st: PhoneStatus): string {
    return st.vehicle.damage >= 0.02 ? `damage ${Math.round(st.vehicle.damage * 100)}%` : 'no damage';
  }

  /** E5b: the Home app: the player's home (rent, parking, sleeping, the way there), the home they stand at, finding one. */
  private houseScreen(st: PhoneStatus): void {
    const h = st.home, body = this.body;
    this.title.textContent = 'Home';
    if (!h) { body.append(el('div', 'ph-note', 'Homes are off.')); return; }
    const clock = el('div', 'ph-sub', h.clock);
    clock.id = 'ph-home-clock';
    body.append(clock);
    if (h.note) { const n = el('div', 'ph-note', h.note); n.id = 'ph-home-lost'; body.append(n); }
    const m = h.mine;
    if (m) {
      const card = el('div', 'ph-job');
      card.id = 'ph-home-mine';
      const rent = el('div', 'ph-sub', m.rent);
      rent.id = 'ph-home-rent';
      card.append(el('div', 'ph-place', m.title), el('div', 'ph-step', `${m.place} · ${m.far}`), rent, el('div', 'ph-sub', m.parking));
      body.append(card);
      const sleep = this.row('Sleep until 07:00', h.sleep.ok ? h.sleep.wake : h.sleep.why, 'ph-sleep', () => {
        sleep.disabled = true;
        this.note = this.host.sleep?.() ?? '';
        this.show('house');
      }, h.sleep.ok);
      sleep.disabled = !h.sleep.ok;
      body.append(sleep);
      if (!m.here) body.append(this.row('Go home', 'The GPS (or a walking route) to its door', 'ph-go-home', () => { this.host.goHome?.(); this.toggle(false); }));
    } else body.append(el('div', 'ph-note', 'No home yet. Rent a room in a block of flats, later a terrace house, and at last buy one. The game starts at home; you sleep there.'));
    if (h.here) {
      body.append(el('h3', '', h.here.place.charAt(0).toUpperCase() + h.here.place.slice(1)));
      for (const o of h.here.offers) {
        const confirm = this.confirmHome === o.how && o.ok;
        const b = this.row(confirm ? `Confirm: ${o.label.toLowerCase()} · ${o.price}` : `${o.label} · ${o.price}`, o.ok ? o.detail : o.why, `ph-take-${o.how}`, () => {
          if (!confirm) { this.confirmHome = o.how; this.note = ''; this.show('house'); return; }
          b.disabled = true;
          this.confirmHome = '';
          this.note = this.host.takeHome?.(o.how, o.value) ?? '';
          this.show('house');
        }, confirm);
        b.disabled = !o.ok;
        body.append(b);
      }
    }
    if (this.host.places && !m?.here) {
      const find = (group: 'flats' | 'terrace', label: string, sub: string, id: string) => this.row(label, sub, id, () => {
        this.note = 'Looking for the nearest by road…';
        this.show('house');
        const token = this.token;
        void this.host.findNearest(group).then((why) => {
          if (token !== this.token || !this.open) return;
          if (why === null) { this.note = ''; this.toggle(false); return; }
          this.note = why;
          this.show('house');
        });
      });
      if (!m?.owned && h.here?.group !== 'flats') body.append(find('flats', 'Find a block of flats', 'Rooms to let · the GPS takes you there', 'ph-find-flats'));
      if (h.here?.group !== 'terrace') body.append(find('terrace', 'Find terrace houses', h.gate || 'To let and for sale · the GPS takes you there', 'ph-find-terrace'));
    }
    this.noteLine();
  }

  /** E0: the grid of apps. */
  private appsHome(st: PhoneStatus): void {
    const app = (id: string, icon: string, label: string, sub: string, screen: Screen) => {
      const b = this.row(label, sub, id, () => { this.note = ''; this.show(screen); });
      b.className = 'ph-app';
      const i = el('span', 'ph-icon', icon);
      i.setAttribute('aria-hidden', 'true');
      b.prepend(i);
      return b;
    };
    if (st.job) this.body.append(this.jobCard(st.job));
    const hire = this.hireCard(st);
    if (hire) this.body.append(hire);
    const grid = el('div', 'ph-apps');
    grid.append(
      app('ph-app-jobs', '\u{1F4BC}', 'Jobs', st.job ? 'One in hand' : st.ride ? 'Delivery, rides, taxi' : 'Delivery, taxi', 'jobs'),
      app('ph-garage', '\u{1F697}', 'Vehicles', this.vehicleSub(st), 'garage'),
      app('ph-app-map', '\u{1F5FA}\u{FE0F}', 'Map', this.host.places ? 'Map, GPS, places' : 'Map and GPS', 'map'),
      app('ph-app-wallet', '\u{1F45B}', 'Wallet', st.fines?.line ? `${st.money} · ${st.fines.line.split(' · ')[0]}` : st.money, 'wallet'),
    );
    // E5b: the fifth app: three columns upright, five sideways (main.css)
    const h = st.home;
    if (h) {
      const a = app('ph-app-home', '\u{1F3E0}', 'Home', h.mine ? (h.mine.owed ? 'Rent owed' : h.mine.here ? `${h.mine.title} · here` : `${h.mine.title} · ${h.mine.far}`) : h.here ? 'Rent here' : 'Rent a room', 'house');
      a.classList.add('fifth');
      grid.append(a);
    }
    // E6b: the Camera app (the fifth app, or the sixth after Home: three columns upright, six sideways)
    const cam = this.host.camera?.();
    if (cam) {
      const c = app('ph-app-camera', '\u{1F4F7}', 'Camera', `${cam.taken} of ${cam.total} landmarks`, 'camera');
      c.classList.add(h ? 'sixth' : 'fifth');
      grid.append(c);
    }
    const foot = el('div', 'ph-btns');
    foot.append(this.saveRow(''), this.pauseRow());
    const activities = this.activities();
    if (activities.childElementCount) {
      this.body.append(activities);
      // (a job card and a hire card together leave no room upright: there the stylesheet shows this button instead)
      if (st.job && hire) foot.append(this.row('Activities', '', 'ph-more', () => { this.note = ''; this.show('activities'); }));
    }
    this.body.append(grid, foot);
    this.noteLine();
  }

  /** E6b: the Camera app: the viewfinder, the album's count, the sets and the nearest landmarks not yet photographed. */
  private cameraScreen(): void {
    this.title.textContent = 'Camera';
    const v = this.host.camera?.();
    if (!v) { this.body.append(el('p', 'ph-sub', 'The camera is off.')); return; }
    const sum = el('p', 'ph-step', `${v.taken} of ${v.total} landmarks photographed`);
    sum.id = 'ph-camera-sum';
    this.body.append(sum, this.row('Open the camera', this.host.touch ? 'Aim at a landmark, then press the shutter' : 'Aim at a landmark, then the shutter or C', 'ph-shoot', () => { this.toggle(false); this.host.openCamera?.(); }, true));
    const sets = el('div', 'ph-sets');
    sets.id = 'ph-sets';
    for (const s of v.sets) {
      const line = el('div', `ph-set${s.paid ? ' done' : ''}`);
      line.id = `ph-set-${s.id}`;
      line.append(el('span', 'ph-label', s.title), el('span', 'ph-sub', `${s.have} of ${s.need} · ${s.paid ? `${s.bonusText} paid` : `${s.bonusText} bonus`}`));
      sets.append(line);
    }
    this.body.append(sets);
    if (v.left.length) {
      this.body.append(el('p', 'ph-step', 'Not yet photographed'));
      for (const l of v.left) this.body.append(this.row(l.name, `${l.far} · Directions`, `ph-snap-${l.id}`, () => { this.host.routePhoto?.(l.id); this.toggle(false); }));
    } else this.body.append(el('p', 'ph-step', 'Every landmark is in the album.'));
    const rule = el('p', 'ph-sub', v.rule);
    rule.id = 'ph-camera-rule';
    this.body.append(rule);
    this.noteLine();
  }

  /** Gameplay-04: the buttons for what there is to do nearby (empty when there is nothing). */
  private activities(): HTMLElement {
    const story = this.host.adventure?.();
    const activities = el('div','ph-btns ph-activities');
    if (story) activities.append(this.row('Which Cat?', story.eyebrow === 'ENVELOPE DELIVERED' ? 'Adventure journal' : story.title === 'Which Cat?' ? 'A message from a friend' : story.title, 'ph-adventure', () => { this.note = ''; this.show('adventure'); }, true));
    const pages = this.host.passport();
    if (pages.length) {
      const next = pages.find(p => !p.collected);
      activities.prepend(this.row('Nearby activities', next ? next.name+' · '+next.distance+' m' : 'Revisit your discoveries', 'ph-nearby', () => { this.note = ''; this.show('nearby'); }, true));
      activities.append(this.row('Daily Kuching walk','Two landmarks · RM 4','ph-daily',() => { this.note=''; this.show('daily'); }));
      activities.append(this.row('Local businesses','Visitor desk and print studio','ph-shops',() => this.show('shops')));
      activities.append(this.row('Player profile','Achievements and vehicle finishes','ph-profile',() => { this.note=''; this.show('profile'); }));
      activities.append(this.row('Kuching Passport', next ? next.name+' · '+next.distance+' m' : 'Collection complete', 'ph-passport', () => { this.note=''; this.show('passport'); }));
    }
    return activities;
  }

  /** E0: money earned and spent by category, this session and in all. */
  private walletScreen(st: PhoneStatus): void {
    this.body.append(...this.summonsRows(st, 'wallet'));
    // (E8a: what paying a summons said)
    this.noteLine();
    const table = el('table', 'ph-ledger');
    table.id = 'ph-wallet';
    const line = (cls: string, cells: string[], tag: 'td' | 'th' = 'td') => {
      const tr = el('tr', cls);
      for (const c of cells) tr.append(el(tag, '', c));
      table.append(tr);
      return tr;
    };
    line('ph-cols', ['', 'This session', 'In all'], 'th');
    for (const [id, title, side, none] of [['income', 'Earned', st.wallet.income, 'Nothing earned yet.'], ['spending', 'Spent', st.wallet.spending, 'Nothing spent yet.']] as const) {
      line('ph-side', [title, side.session, side.all], 'th').dataset.side = id;
      for (const r of side.rows) line('', [r.label, r.session, r.all]).dataset.cat = `${id}:${r.id}`;
      if (!side.rows.length) { const td = el('td', 'ph-sub', none); td.colSpan = 3; const tr = el('tr'); tr.append(td); table.append(tr); }
    }
    this.body.append(table);
  }

  /**
   * E8a: the unpaid summonses, each with its Pay button (and Pay all for more than one), on the Wallet screen and on a
   * dealer's (which sells nothing until they are paid). One tap pays: the amount is the one shown, refused if it has changed.
   */
  private summonsRows(st: PhoneStatus, back: Screen): HTMLElement[] {
    const v = st.fines;
    if (!v?.all) return [];
    const out: HTMLElement[] = [];
    const pay = (b: HTMLButtonElement, index: number, value: number) => {
      // (one press pays: the button is off the moment it is pressed)
      b.disabled = true;
      this.note = this.host.payFines?.(index, value) ?? '';
      this.show(back);
    };
    const head = el('div', 'ph-step', back === 'wallet' ? 'Summonses' : `Unpaid summonses · ${v.all.owed}`);
    head.id = 'ph-summons-head';
    out.push(head);
    if (back === 'wallet') {
      for (const f of v.list) {
        const b = this.row(`Pay: ${f.title.toLowerCase()} · ${f.owed}`, `${f.street} · ${f.when}`, `ph-summons-${f.index}`, () => pay(b, f.index, f.value), f.late);
        out.push(b);
      }
    }
    if (v.list.length > 1 || back !== 'wallet') {
      const b = this.row(`Pay ${v.list.length > 1 ? 'all' : 'it'} · ${v.all.owed}`, back === 'wallet' ? 'Every summons at once' : 'No dealer sells you a vehicle while a summons is unpaid', 'ph-summons-all', () => pay(b, -1, v.all!.value), true);
      out.push(b);
    }
    if (back === 'wallet') { const r = el('div', 'ph-sub', v.rule); r.id = 'ph-summons-rule'; out.push(r); }
    return out;
  }

  /** E1a: the kinds of place; a tap looks for the nearest by road and routes the GPS there. */
  private findScreen(token: number): void {
    const grid = el('div', 'ph-kinds');
    grid.id = 'ph-kinds';
    const kinds = this.host.placeKinds();
    const note = el('div', 'ph-note', this.note || 'The GPS takes you to the nearest one by road.');
    note.id = 'ph-note';
    let busy = false;
    for (const k of kinds) {
      const b = this.row(k.title, k.sub, `ph-find-${k.group}`, () => {
        if (busy) return;
        busy = true;
        note.textContent = this.note = `Looking for the nearest ${k.title.toLowerCase()} by road…`;
        void this.host.findNearest(k.group).then((why) => {
          busy = false;
          if (token !== this.token || !this.open) return;
          if (why === null) { this.note = ''; this.toggle(false); return; }
          note.textContent = this.note = why;
        });
      });
      b.className = 'ph-kind';
      b.dataset.group = k.group;
      const i = el('span', 'ph-icon', k.icon);
      i.setAttribute('aria-hidden', 'true');
      b.prepend(i);
      grid.append(b);
    }
    this.body.append(grid, note);
    // (the distances are filled in once the places have loaded)
    if (kinds.length && !kinds[0].sub && this.findWaits++ < 20) setTimeout(() => { if (token === this.token && this.open && !busy) this.show('find'); }, 400);
  }

  private verseScreen(): void {
    this.title.textContent = 'Folded street verse';
    const book = this.host.verse(), pages = this.host.passport();
    const card = el('article','adv-letter passport-page');
    const poem = verseText(book);
    card.append(el('small','',poem ? 'POSTCARD FROM KUCHING' : 'POCKET NOTEBOOK'),el('h2','',poem ? 'Three stops in Kuching' : 'A city in three lines'));
    if (poem) {
      for (const line of poem.split('\n')) card.append(el('p','',line));
      card.append(el('small','',book.postcard.map(f => pages.find(p => p.id === f.place)?.name).join(' · ')));
    } else card.append(el('p','','Pick a line at three different stamped places. Each line stays folded until you open the finished postcard.'));
    this.body.append(card);
    this.noteLine();
    if (poem) this.body.append(this.row('Copy postcard','','ph-copy-verse',async () => {
      const text = 'Three stops in Kuching\n'+poem;
      try {
        await navigator.clipboard.writeText(text);
        if (this.open && this.screen === 'verse') { this.note='Postcard copied.'; this.show('verse'); }
      } catch {
        if (!this.open || this.screen !== 'verse') return;
        const field = el('textarea');
        field.readOnly = true;
        field.setAttribute('aria-label','Postcard text to copy');
        field.value = text;
        this.body.querySelector('#ph-copy-verse')?.replaceWith(field);
        field.focus();
        field.select();
      }
    }));
    this.body.append(el('div','ph-step',(poem ? 'Next postcard' : 'Your postcard')+' · '+book.draft.length+' / 3 lines folded'));
    const unused = pages.filter(p => Object.hasOwn(VERSES,p.id) && !book.draft.some(f => f.place === p.id));
    const stop = unused.find(p => p.nearby && p.collected);
    if (stop) {
      this.body.append(el('div','ph-sub',stop.name+' · Choose a line'));
      VERSES[stop.id].forEach((line,i) => this.body.append(this.row(line,'','ph-fold-'+i,() => {
        this.note = this.host.passportAction(stop.id,'fold',String(i));
        this.show('verse');
      })));
    } else if (unused.length) {
      const next = unused[0];
      this.body.append(this.row('Visit '+next.name,next.distance+' m · Open stamp page','ph-verse-next',() => {
        this.stampId=next.id; this.note=''; this.show('passport');
      }));
    }
    if (book.draft.length) this.body.append(this.row('Discard unfinished verse','','ph-verse-discard',() => {
      this.note = this.host.discardVerse() ? 'Draft discarded.' : 'Draft discarded in this tab. Storage unavailable.';
      this.show('verse');
    }));
  }

  private nearbyScreen(st: PhoneStatus): void {
    this.title.textContent = 'Nearby activities';
    this.noteLine();
    if (this.host.passport().some(p => p.id === 'bazaar' && p.nearby)) {
      this.body.append(this.row('Work the mirror press','Set two collected seals backwards to print a Kuching street pair.','ph-press',() => {
        this.pressType=[]; this.note=''; this.show('press');
      }));
      const owned = this.host.hasPrint();
      const print = this.row(owned ? 'River ink · collected' : 'Buy river ink · RM 4','Second Impression Studio · keep the imprint for all your observation postcards.','ph-river-ink',() => {
        this.note = this.host.buyPrint(); this.show('nearby');
      });
      print.disabled = owned;
      this.body.append(print);
    }
    for (const e of this.host.encounters()) {
      const card = el('article','adv-letter');
      card.append(el('h2','',e.title),el('p','',e.detail));
      for (const a of e.actions) card.append(this.row(a.label,'','ph-meet-'+e.id+'-'+a.id,() => {
        if (a.id === 'study') {
          this.nearbyChild='studies';
          this.note='';
          this.show('studies');
        } else if (a.id === 'route') {
          this.host.meet(e.id,'route');
          this.toggle(false);
        } else {
          this.note = this.host.meet(e.id,a.id);
          this.show('nearby');
        }
      }));
      this.body.append(card);
    }
    const open = (screen: Screen) => {
      this.nearbyChild = screen;
      this.note = '';
      this.show(screen);
    };
    const story = this.host.adventure?.();
    const active = story?.actions.some(action => action.id === 'cancel');
    if (st.job) this.body.append(this.jobCard(st.job));
    if (active && story) this.body.append(this.row('Continue Which Cat?', story.title, 'ph-near-story', () => open('adventure'), true));
    const pages = this.host.passport();
    const first = pages.find(p => !p.collected);
    this.body.append(this.row('Five-foot-way echoes','Listen at a landmark and tap back its rhythm','ph-echo',() => open('echo')));
    this.body.append(this.row('Two views of Kuching','Collect the light at two landmarks for a postcard','ph-studies',() => open('studies')));
    for (const p of pages) {
      const task = !p.collected ? 'First stamp +RM '+STAMP_REWARD
        : p.observation && !p.observed ? 'Stamped · field note to find' : 'Stamped';
      const lead = p === first ? (p.nearby ? 'Start here' : 'Nearest new stamp')+' · ' : '';
      this.body.append(this.row(p.name, lead+task+' · '+p.distance+' m', 'ph-near-'+p.id, () => {
        this.stampId = p.id;
        open('passport');
      }, p === first));
    }
    if (story && !active) {
      const replay = story.actions.some(action => action.id === 'start') && !!story.share;
      this.body.append(this.row('Which Cat?', replay ? 'Completed · replay or share' : 'Deliver an envelope · earn up to RM 22', 'ph-near-story', () => open('adventure')));
    }
    if (!st.job) this.body.append(this.row('Jobs', 'Choose a delivery or look for a taxi fare', 'ph-near-jobs', () => open('jobs')));
    const trial = this.host.precision();
    const card = el('article','adv-letter');
    card.append(el('h2','','Jalan China precision stop'),el('p','','In-game driving practice. Start parked on Jalan China. Stop under the marker for one second, parallel to the street. Keep under 25 km/h and avoid contact.'));
    if (trial.best !== undefined) card.append(el('p','','Personal best · '+trial.best+'/100'));
    if (trial.message) card.append(el('p','',trial.message));
    if (trial.active || trial.ready) card.append(this.row(trial.active ? 'Cancel practice' : 'Start practice','','ph-precision',() => {
      this.host.precisionAction();
      if (this.open) this.show('nearby');
    }));
    else card.append(this.row('Find my vehicle', 'Practice starts on Jalan China with no job active.', 'ph-practice-car', () => { this.host.findVehicle(); this.toggle(false); }));
    this.body.append(card);
  }

  private echoScreen(token:number): void {
    this.title.textContent = 'Five-foot-way echoes';
    this.noteLine();
    const pages=this.host.passport();
    for (const e of echoes) {
      const stop=pages.find(p => p.id===e.place)!;
      const best=this.host.echoBest(e.place);
      const card=el('article','adv-letter');
      card.append(el('small','',stop.name),el('h2','',e.title));
      if (best !== undefined) card.append(el('p','','Personal best · '+best+'/100'));
      if (!stop.nearby) {
        card.append(this.row('Directions',stop.distance+' m','ph-echo-route-'+e.place,() => { this.host.passportAction(e.place,'route'); this.toggle(false); }));
      } else {
        card.append(el('p','','Watch or listen to four knocks. Tap the same pauses back. Score 75 to collect the echo and earn RM 3 once.'));
        const lamp=el('div','echo-lamp','○ ○ ○ ○');
        const taps:number[]=[];
        const hit=this.row('Tap back','','ph-echo-tap',() => {
          taps.push(performance.now());
          lamp.textContent='● '.repeat(taps.length)+'○ '.repeat(4-taps.length);
          this.host.soundBeat(e.pitch);
          if (taps.length===4) {
            this.note=this.host.finishEcho(e.place,taps);
            this.show('echo');
          }
        });
        hit.disabled=true;
        let generation=0;
        const listen=this.row('Play the call','','ph-echo-listen',() => {
          const play=++generation;
          hit.disabled=true;
          taps.length=0;
          let elapsed=0;
          [0,...e.gaps].forEach((gap,i) => {
            elapsed+=gap;
            setTimeout(() => {
              if (play!==generation || !this.open || this.token!==token) return;
              lamp.textContent=Array.from({length:4},(_,n) => n===i ? '●' : '○').join(' ');
              this.host.soundBeat(e.pitch);
              if (i===3) { hit.disabled=false; hit.focus({preventScroll:true}); }
            },elapsed);
          });
        });
        card.append(lamp,listen,hit);
      }
      this.body.append(card);
    }
  }

  /** E13: the Regulars screen: a contract on offer (yes or no), each contract running with today's order, and the rule. */
  private regularsScreen(st: PhoneStatus): void {
    const body = this.body, v = st.regulars;
    this.title.textContent = 'Regulars';
    if (!v) { body.append(el('div', 'ph-note', 'Regulars are off.')); return; }
    this.noteLine();
    if (v.offer) {
      const card = el('div', 'ph-job');
      card.id = 'ph-reg-offer';
      card.append(el('b', '', `Offer: ${v.offer.place}`), el('div', 'ph-sub', v.offer.from), el('div', 'ph-place', v.offer.pay), el('div', 'ph-sub', v.offer.until));
      const btns = el('div', 'ph-btns');
      btns.append(this.row('Agree', 'The first order comes tomorrow', 'ph-reg-accept', () => { this.note = this.host.regularsAccept?.() ?? ''; this.show('regulars'); }, true),
        this.row('No, thanks', '', 'ph-reg-decline', () => { this.note = this.host.regularsDecline?.() ?? ''; this.show('regulars'); }));
      card.append(btns);
      body.append(card);
    }
    for (const c of v.contracts) {
      const card = el('div', 'ph-job');
      card.id = `ph-reg-${c.id}`;
      card.append(el('b', '', c.place), el('div', 'ph-sub', c.from), el('div', 'ph-place', `${c.progress} · ${c.pay}`));
      if (c.today === 'due') {
        if (st.job || v.busy) { const w = el('div', 'ph-sub', `Today's order is waiting. ${v.busy}`); w.id = `ph-reg-wait-${c.id}`; card.append(w); }
        else card.append(this.row("Take today's order", 'Before the next game day starts', `ph-reg-take-${c.id}`, () => {
          const said = this.host.regularsTake?.(c.id) ?? '';
          if (!said) { this.toggle(false); return; }
          this.note = said; this.show('regulars');
        }, true));
      } else { const w = el('div', 'ph-sub', c.today === 'soon' ? 'The first order comes when the next game day starts.' : "Today's order is done: the next comes tomorrow."); w.id = `ph-reg-when-${c.id}`; card.append(w); }
      body.append(card);
    }
    const rule = el('div', 'ph-note', v.rule);
    rule.id = 'ph-reg-rule';
    body.append(rule);
  }

  /** E7: the Time trials screen: the run under way, the rule, and each course with its medal times, best and start. */
  private trialsScreen(st: PhoneStatus): void {
    const body = this.body, v = st.trials;
    this.title.textContent = 'Time trials';
    if (!v) { body.append(el('div', 'ph-note', 'Time trials are off.')); return; }
    if (v.running) {
      const card = el('div', 'ph-job');
      card.id = 'ph-trial-run';
      card.append(el('b', '', v.running.name), el('div', 'ph-place', v.running.time), el('div', 'ph-sub', v.running.checkpoint));
      card.append(this.row('Stop the trial', 'The entry is not paid back', 'ph-trial-stop', () => { this.note = this.host.trialStop?.() ?? ''; this.show('trials'); }));
      body.append(card);
    }
    this.noteLine();
    if (v.loading) { body.append(el('div', 'ph-note', 'The courses load with the road map: one moment.')); setTimeout(() => { if (this.open && this.screen === 'trials') this.show('trials'); }, 800); return; }
    const rule = el('div', 'ph-note', v.rule);
    rule.id = 'ph-trials-rule';
    body.append(rule);
    for (const c of v.courses) {
      const card = el('div', 'ph-job ph-course');
      card.id = `ph-course-${c.id}`;
      card.append(el('b', '', c.name), el('div', 'ph-sub', c.blurb), el('div', 'ph-sub ph-size', c.size), el('div', 'ph-sub ph-times', c.times), el('div', 'ph-place ph-best', c.best), el('div', 'ph-sub ph-prize', c.prize));
      if (!v.running) {
        if (c.canStart) card.append(this.row(`Start · ${v.entry} entry`, 'The course closes to traffic for your run', `ph-trial-start-${c.id}`, () => {
          const said = this.host.trialStart?.(c.id) ?? '';
          if (this.host.status().trials?.running) { this.toggle(false); return; }
          this.note = said; this.show('trials');
        }, true));
        else if (c.at !== 'here') card.append(this.row('Go to the start', `${c.at} away`, `ph-trial-go-${c.id}`, () => { this.host.toTrial?.(c.id); this.toggle(false); }));
        else { const w = el('div', 'ph-sub ph-why', c.why); w.id = `ph-trial-why-${c.id}`; card.append(w); }
      }
      body.append(card);
    }
  }

  private show(screen: Screen): void {
    this.screen = screen;
    const st = this.host.status(), body = this.body;
    const token = ++this.token;
    this.money.textContent = st.money;
    this.back.classList.toggle('hidden', screen === 'home');
    body.textContent = '';
    if (screen === 'home') {
      this.title.textContent = 'Phone';
      if (this.host.apps) return this.appsHome(st);
      if (st.job) body.append(this.jobCard(st.job));
      else body.append(...this.jobRows(st));
      body.append(
        this.row('Garage', `${st.vehicle.name} · ${this.damageLine(st)}`, 'ph-garage', () => this.show('garage')),
        this.gpsRow(st),
        this.mapRow('Map'),
        this.saveRow(st.stats),
        this.pauseRow(),
      );
      this.noteLine();
      return;
    }
    if (screen === 'activities') {
      this.title.textContent = 'Activities';
      this.body.append(this.activities());
      return;
    }
    if (screen === 'nearby') return this.nearbyScreen(st);
    if (screen === 'camera') return this.cameraScreen();
    if (screen === 'echo') return this.echoScreen(token);
    if (screen === 'studies') {
      this.title.textContent = 'Two views of Kuching';
      const pages=this.host.passport(), views=this.host.studies();
      const latest=views.at(-1), prior=views.slice().reverse().find(v => v.place!==latest?.place);
      const name=(place:string) => pages.find(p => p.id===place)!.name;
      const card=el('article','adv-letter');
      card.append(el('small','','OBSERVATION POSTCARD'),el('h2','','Two views of Kuching'));
      const lines=[prior,latest].flatMap(v => v ? [name(v.place)+' · '+v.caption] : []);
      if (this.host.hasPrint()) {
        card.classList.add('studio-print');
        lines.push('≈  Second Impression Studio · Kuching');
      }
      for (const line of lines) card.append(el('p','',line));
      if (!prior) card.append(el('p','','Look around and choose a caption. Pair two different places to finish a postcard. Each new place earns RM 5.'));
      body.append(card);
      this.noteLine();
      if (prior) body.append(this.row('Copy observation postcard','','ph-copy-study',async () => {
        const text=['Two views of Kuching',...lines].join('\n');
        try { await navigator.clipboard.writeText(text); this.note='Postcard copied.'; }
        catch { this.note=text; }
        if (this.open && this.screen==='studies') this.show('studies');
      }));
      for (const p of pages) {
        if (p.nearby) {
          body.append(el('p','ph-step',p.name+' · '+this.host.light()));
          VERSES[p.id].forEach((line,i) => body.append(this.row(line,'Record this view','ph-study-'+p.id+'-'+i,() => {
            this.note=this.host.observeLight(p.id,i); this.show('studies');
          })));
        } else body.append(this.row(p.name,p.distance+' m · Directions','ph-view-'+p.id,() => { this.host.passportAction(p.id,'route'); this.toggle(false); }));
      }
      if (views.length) {
        const archive=el('details');
        archive.append(el('summary','',views.length+' collected views'));
        for (const v of views) archive.append(el('p','ph-sub',name(v.place)+' · '+v.caption));
        body.append(archive);
      }
      return;
    }
    if (screen === 'press') {
      this.title.textContent = 'Mirror press';
      const orders = this.host.plates(), pending = orders.filter(o => !o.printed);
      const order = pending[this.pressOrder % pending.length];
      this.noteLine();
      if (order) {
        const card = el('article','adv-letter');
        card.append(el('small','','INEZ’S PROOF ORDER'),el('h2','','Two streets on one sheet'),
          el('p','','On paper, from left to right: '+blocks[order.left].clue+' / '+blocks[order.right].clue+'.'),
          el('p','',this.pressType.length ? 'First block set: '+blocks[this.pressType[0]].seal+' · Choose the second.' : 'Ink transfers in reverse. Which block goes in first?'));
        body.append(card);
        for (const key of new Set(orders.map(o => o.left))) body.append(this.row(blocks[key].seal+'  '+blocks[key].name,'Set type','ph-type-'+key,() => {
          this.pressType.push(key);
          if (this.pressType.length === 2) {
            this.note=this.host.pullProof(order.left,order.right,this.pressType); this.pressType=[];
          }
          this.show('press');
        }));
        if (pending.length > 1) body.append(this.row('Choose another order','','ph-next-proof',() => {
          this.pressOrder++; this.pressType=[]; this.note=''; this.show('press');
        }));
      } else body.append(el('p','ph-step',orders.length ? 'Every pair is printed. New stamps add more orders.' : 'Stamp two different Passport pages to cut your first pair of blocks.'));
      for (const p of orders.filter(o => o.printed)) {
        const print=el('article',this.host.hasPrint() ? 'adv-letter studio-print' : 'adv-letter');
        print.append(el('h2','',blocks[p.left].seal+'   '+blocks[p.right].seal),el('p','',blocks[p.left].name+' / '+blocks[p.right].name));
        body.append(print);
      }
      return;
    }
    if (screen === 'shops') {
      this.title.textContent = 'Local businesses';
      this.noteLine();
      const pages = this.host.passport(), told = this.host.profile().career.stories;
      for (const [id,title,detail] of [
        ['waterfront','River Thread Walks',told.guide ? 'Completed · Mira has the sketch.' : 'Meet Mira and choose a sketch walk.'],
        ['bazaar','Second Impression Studio',(told.proof ? 'Completed · the missing half is found. ' : '')+'Print street souvenirs with Inez.'],
      ]) {
        const p = pages.find(p => p.id === id);
        if (!p) continue;
        const card = el('article','adv-letter');
        card.append(el('small','','FICTIONAL COMMISSION DESK'),el('h2','',title),el('p','',detail));
        card.append(this.row(p.nearby ? 'Visit desk' : 'Directions to '+p.name,p.distance+' m','ph-shop-'+id,() => {
          if (p.nearby) this.show('nearby');
          else { this.host.passportAction(id,'route'); this.toggle(false); }
        }));
        body.append(card);
      }
      return;
    }
    if (screen === 'profile') {
      this.title.textContent = 'Player profile';
      const p = this.host.profile();
      const card = el('article','adv-letter');
      card.append(el('small','','KUCHING DRIVER'),el('h2','',p.career.reputation),
        el('p','',p.career.completed+' activities completed · '+p.career.stamps+' places stamped'), el('p','',st.stats), el('p','',p.career.history), el('p','',p.career.next), el('p','',(st.standing?.rating ?? p.career.rating)+'/5 passenger rating · Best taxi tip RM '+p.career.taxiTip),el('p','',p.days+' daily walks complete · Precision best '+(p.best ?? '—')+'/100'));
      // E3b: the skill level of each kind, and what the next one needs
      if (st.standing) {
        const skills = el('p', '', st.standing.levels.map((l) => `${l.name} level ${l.level}${l.bonus ? ` (${l.bonus} pay)` : ''}${l.next ? `, ${l.next} clean to the next` : ', the top'}`).join(' · '));
        skills.id = 'ph-levels';
        card.append(skills);
      }
      body.append(card);
      this.noteLine();
      for (const f of p.finishes) {
        const ready = f.value >= f.target;
        const detail = ready ? (p.paint === f.paint && p.owned ? 'Applied' : 'Apply '+f.colour+' to your vehicle')
          : f.task+' · '+f.value+'/'+f.target+' · unlocks '+f.colour;
        const row = this.row(f.title,detail,'ph-finish-'+f.id,() => { this.note=this.host.paint(f.id); this.show('profile'); });
        row.disabled = !ready || !p.owned || p.paint===f.paint;
        body.append(row);
      }
      return;
    }
    if (screen === 'daily') {
      const { day,joined,stops } = this.host.daily();
      this.title.textContent = 'Daily Kuching walk';
      const code = 'KCH-WALK-1-'+day;
      body.append(el('p','ph-step',day+' · Malaysia time. Visit both landmarks in either order for RM 4.'));
      this.noteLine();
      const visit = (id:string) => { this.note=this.host.dailyVisit(day,id); this.show('daily'); };
      if (!joined) body.append(this.row('Join today’s walk','','ph-daily-join',() => visit('join'),true));
      for (const s of stops) {
        const b = this.row(s.name,s.done ? 'Visited' : s.here ? 'Check in here' : 'Show directions','ph-daily-'+s.id,() => {
          if (s.here) visit(s.id);
          else { this.host.passportAction(s.id,'route'); this.toggle(false); }
        });
        b.disabled = !joined || s.done;
        body.append(b);
      }
      if (stops.every(s => s.done)) body.append(el('p','ph-step','Walk complete · RM 4 received'));
      body.append(this.row('Copy daily challenge ID',code,'ph-daily-copy',async () => {
        try { await navigator.clipboard.writeText(code); this.note='Challenge ID copied.'; }
        catch { this.note=code; }
        if (this.open && this.screen === 'daily') this.show('daily');
      }));
      return;
    }
    if (screen === 'verse') return this.verseScreen();
    if (screen === 'passport') {
      this.title.textContent = 'Kuching Passport';
      const pages = this.host.passport(), selected = pages.find(p => p.id === this.stampId);
      const count = pages.filter(p => p.collected).length;
      const card = el('article','adv-letter passport-page');
      card.append(el('small','',count+' / '+pages.length+' STAMPS'), el('h2','',selected?.name ?? (count === pages.length ? 'Kuching Explorer' : 'Your city stamps')));
      card.append(el('p','',selected?.line ?? 'Visit a stop and open its page to stamp your book. Each first visit earns RM '+STAMP_REWARD+' for hire or repairs.'));
      const cats = pages.filter(p => p.observation);
      card.append(el('small','',cats.every(p => p.observed) ? 'City of Cats · field notes complete' : 'Cat field notes · '+cats.filter(p => p.observed).length+' / '+cats.length));
      body.append(card);
      this.noteLine();
      if (selected) {
        const s = selected;
        const act = (action: 'collect' | 'observe' | 'route', answer?: string) => {
          this.note = this.host.passportAction(s.id,action,answer);
          if (action === 'route') this.toggle(false);
          else this.show('passport');
        };
        if (!s.collected && s.nearby) body.append(this.row('Stamp this page','+RM '+STAMP_REWARD,'ph-stamp',() => act('collect'),true));
        if (s.collected) body.append(el('div','passport-seal',s.seal+'   STAMPED'));
        if (s.nearby && s.collected && s.observation && !s.observed) {
          body.append(el('p','ph-step',s.observation.question));
          s.observation.options.forEach((a,i) => body.append(this.row(a,'','ph-answer-'+i,() => act('observe',a))));
        }
        if (!s.nearby) body.append(this.row('Directions',s.distance+' m · stop within '+(s.reach ?? 25)+' m','ph-stamp-route',() => act('route'),true));
        body.append(this.row('All stamps','','ph-stamps',() => { this.stampId=''; this.note=''; this.show('passport'); }));
      } else for (const p of pages) {
        body.append(this.row(p.seal+'  '+p.name,(p.collected ? 'Stamped' : p.nearby ? 'Ready to stamp' : 'Undiscovered')+' · '+p.distance+' m','ph-page-'+p.id,() => {
          this.stampId=p.id; this.note=''; this.show('passport');
        }));
      }
      body.append(this.row('Folded street verse','Make a postcard at three stamped places.','ph-verse',() => { this.note=''; this.show('verse'); }));
      return;
    }
    if (screen === 'adventure') {
      const view = this.host.adventure?.();
      if (!view) return this.show('home');
      this.title.textContent = 'Adventure journal';
      const card = el('article', 'adv-letter');
      card.append(el('small','',view.eyebrow),el('h2','',view.title));
      for (const line of view.lines) card.append(el('p','',line));
      body.append(card);
      if (!view.lines.includes(this.note)) this.noteLine();
      for (const action of view.actions) {
        const button = this.row(action.label,'','adv-'+action.id,() => {
          this.note = this.host.adventureAction?.(action.id) ?? '';
          if (action.id === 'dismiss' || action.id === 'gps') this.toggle(false);
          else this.show('adventure');
        },action.id === 'start');
        button.disabled = !!action.disabled;
        body.append(button);
      }
      if (view.share) {
        const url = view.share;
        body.append(this.row('Copy challenge link', 'Invite someone to follow your two return clues.', 'adv-share', async () => {
          try {
            await navigator.clipboard.writeText(url);
            this.note = 'Challenge link copied.';
            if (this.open && this.screen === 'adventure') this.show('adventure');
          } catch {
            if (!this.open || this.screen !== 'adventure') return;
            const input = el('input');
            input.readOnly = true;
            input.setAttribute('aria-label','Challenge link to copy');
            input.value = url;
            body.querySelector('#adv-share')?.replaceWith(input);
            input.focus();
            input.select();
          }
        }));
      }
      return;
    }
    if (screen === 'work') {
      this.title.textContent = 'More work';
      if (st.job) body.append(this.jobCard(st.job));
      else body.append(...this.workRows(st));
      this.noteLine();
      return;
    }
    if (screen === 'jobs') {
      this.title.textContent = 'Jobs';
      if (st.job) body.append(this.jobCard(st.job));
      else body.append(...this.jobRows(st));
      if (st.standing) body.append(this.standingNote(st.standing));
      body.append(el('div', 'ph-note', st.stats));
      this.noteLine();
      return;
    }
    if (screen === 'trials') return this.trialsScreen(st);
    if (screen === 'regulars') return this.regularsScreen(st);
    if (screen === 'map') {
      this.title.textContent = 'Map';
      body.append(this.mapRow('Open the map'), this.gpsRow(st));
      if (this.host.places) body.append(this.row('Find the nearest…', 'Petrol, workshops, dealers and more, by road', 'ph-find', () => { this.note = ''; this.findWaits = 0; this.show('find'); }, true));
      return;
    }
    if (screen === 'find') {
      this.title.textContent = 'Find the nearest…';
      this.findScreen(token);
      return;
    }
    if (screen === 'wallet') {
      this.title.textContent = 'Wallet';
      this.walletScreen(st);
      return;
    }
    if (screen === 'workshop') {
      this.workshopScreen(st);
      return;
    }
    if (screen === 'dealer') {
      this.dealerScreen(st);
      return;
    }
    if (screen === 'house') {
      this.houseScreen(st);
      return;
    }
    if (screen === 'garage') {
      this.title.textContent = this.host.apps ? 'Vehicles' : 'Garage';
      const v = st.vehicle, hire = this.hireCard(st);
      if (this.host.apps && !v.driving) body.append(this.row('Walk to my vehicle',v.name,'ph-find-vehicle',() => { this.host.findVehicle(); this.toggle(false); }));
      if (hire) body.append(hire);
      const state = el('div', 'ph-sub', v.damage >= 0.02 ? `Damage ${Math.round(v.damage * 100)}%. A badly damaged vehicle is slow.` : 'No damage.');
      // E2a: the tank on the same line (no taller: upright, the Vehicles screen only just fits)
      if (v.fuel) { const g = el('span', `ph-fuel ph-fuel-${v.fuel.level}`, `${v.fuel.text} · ${v.fuel.km}`); g.id = 'ph-fuel'; state.append(' ', g); }
      body.append(el('div', 'ph-step', v.name), state);
      body.append(...this.dealerRow(st), ...this.fuelRows(st), ...this.workshopRows(st));
      if (this.host.apps) {
        const fleet = this.host.fleet();
        body.append(el('h3','','Owned vehicles'));
        body.append(this.row('Vehicle finishes','View earned colours and apply one while parked.','ph-garage-finishes',() => this.show('profile')));
        for (const o of fleet.owned) {
          // E8b: a vehicle rented out is not in the world: its line, and "take it back" (free, to a kerb near the player)
          if (o.rental?.rented) {
            const r = o.rental, row = this.row(o.name, r.line, 'ph-owned-'+o.id, () => undefined);
            row.disabled = true;
            body.append(row);
            const tb = this.row(r.label, r.why, 'ph-takeback-'+o.id, () => { tb.disabled = true; this.note = this.host.takeBack?.(o.id) ?? ''; this.show('garage'); });
            tb.disabled = !r.ok;
            body.append(tb);
            continue;
          }
          const row = this.row(o.name,ownedSub(o),'ph-owned-'+o.id,() => {
            this.host.locateOwned(o.id);
            this.toggle(false);
          });
          row.disabled = v.driving;
          body.append(row);
          // street cars: or have it brought here (free; on foot)
          if (!v.driving) body.append(this.row('Bring the '+o.name+' here','Free · parked at the nearest safe kerb','ph-call-'+o.id,() => { this.note = this.host.callOwned(o.id); this.show('garage'); }));
          // E5b: or home, for a fee
          if (o.home) {
            const hb = this.row('Bring the '+o.name+' home · '+o.home.fee, o.home.ok ? 'Parked on your home\'s place, wherever you are' : o.home.why, 'ph-bring-'+o.id, () => {
              hb.disabled = true;
              this.note = this.host.bringHome?.(o.id, o.home!.value) ?? '';
              this.show('garage');
            });
            hb.disabled = !o.home.ok;
            body.append(hb);
          }
          // E8b: at a car rental office, rent it out
          if (o.rental) {
            const r = o.rental, ro = this.row(r.label, r.why, 'ph-rentout-'+o.id, () => { ro.disabled = true; this.note = this.host.rentOut?.(o.id) ?? ''; this.show('garage'); });
            ro.disabled = !r.ok;
            body.append(ro);
          }
        }
        const dots = this.host.mapCars();
        if (dots !== null) {
          const t = this.row(dots ? 'Vehicles on the minimap: on' : 'Vehicles on the minimap: off','Blue: for hire nearby · green: your own','ph-map-cars',() => { this.host.setMapCars(!dots); this.show('garage'); });
          t.setAttribute('aria-pressed',String(dots));
          body.append(t);
        }
        if (fleet.stock.length) {
          const stock=el('details');
          stock.append(el('summary','','Available vehicles'),el('p','ph-sub',fleet.dealer ? 'Buy one at a car or motorcycle dealer (Find the nearest… on the Map app), or hire one and buy it.' : 'Hire the vehicle and park it to buy.'));
          for (const v of fleet.stock) stock.append(el('p','ph-sub',v.name+' · RM '+v.price+' · '+v.detail));
          body.append(stock);
        }
        if (fleet.price !== null) {
          const confirm = () => {
            // (one press buys: the row is gone the moment it is pressed, and a stale price is refused by the game)
            const ok = this.row('Confirm purchase · RM '+fleet.price,'Keep the '+v.name.replace(' (parked)','')+' and end the hire.','ph-confirm-hire',() => {
              ok.disabled = true;
              this.note=this.host.buyHire(fleet.price!,fleet.kind); this.show('garage');
            },true);
            buy.replaceWith(ok);
            body.append(this.row('Keep hiring','','ph-keep-hire',() => this.show('garage')));
          };
          const buy = this.row('Buy this '+v.name.replace(' (parked)','')+' · RM '+fleet.price,
            fleet.affordable ? 'Own this vehicle and end its hire meter.' : 'Earn more RM to buy this vehicle.','ph-buy-hire',confirm);
          buy.disabled = !fleet.affordable;
          body.append(buy);
          if (this.confirmBuy && fleet.affordable) confirm();
        } else if (st.vehicle.hire && fleet.full) body.append(el('div','ph-sub','Your garage is full: you cannot buy another vehicle.'));
        this.confirmBuy = false;
        this.noteLine();
      }
      if (v.repair) {
        const b = this.row(`Repair for ${v.repair}`, v.canRepair ? 'Done on the spot.' : 'Not enough money: finish a job first.', 'ph-repair', () => { this.host.repair(); this.show('garage'); }, true);
        b.disabled = !v.canRepair;
        body.append(b);
      }
      body.append(el('div', 'ph-note', v.note ?? 'Any parked car, kapcai, taxi or pickup can be taken: walk up to it.'));
      return;
    }
    // job offers
    this.title.textContent = screen === 'taxi' ? 'Taxi fares' : screen === 'ride' ? 'E-hail rides' : screen === 'express' ? 'Kapcai express' : screen === 'cargo' ? 'Pickup cargo' : screen === 'freight' ? 'Lorry freight' : screen === 'airport' ? 'Airport' : screen === 'sentral' ? 'Kuching Sentral' : screen === 'courier' ? 'Courier rounds' : screen === 'tour' ? 'Tours' : 'Food delivery';
    // E11a: the airport's board and queue come first, whatever is in hand; the transfers are the offers below
    if (screen === 'airport') {
      const a = st.airport;
      if (!a) { body.append(el('div', 'ph-note', 'Airport work is off.')); return; }
      const q = el('div', 'ph-note', a.queue);
      q.id = 'ph-queue';
      body.append(q);
      if (a.kerb !== 'here' && this.host.toKerb) body.append(this.row('Go to the Arrival Hall kerb', this.kerbSub(a), 'ph-to-kerb', () => { this.host.toKerb!(); this.toggle(false); }, !st.job));
      body.append(this.board(a));
      const fares = el('div', 'ph-note', a.fares);
      fares.id = 'ph-zones';
      body.append(fares);
      if (!st.job) {
        const t = el('div', 'ph-note', 'Transfers: a traveller at a hotel near you, against the clock in real seconds. On time pays a bonus; late pays without it and costs 0.1 star.');
        t.id = 'ph-transfers';
        body.append(t);
      }
    }
    // E11b: the bus board and the rule come first, whatever is in hand; the passengers waiting are the offers below
    if (screen === 'sentral') {
      const v = st.sentral;
      if (!v) { body.append(el('div', 'ph-note', 'Kuching Sentral work is off.')); return; }
      if (v.dawn) { const d = el('div', 'ph-note', v.dawn); d.id = 'ph-sentral-dawn'; body.append(d); }
      if (v.rank !== 'here' && this.host.toSentral) body.append(this.row('Go to Kuching Sentral', this.rankSub(v), 'ph-to-sentral', () => { this.host.toSentral!(); this.toggle(false); }, !st.job));
      body.append(this.busBoard(v));
      const r = el('div', 'ph-note', v.rule);
      r.id = 'ph-sentral-rule';
      body.append(r);
    }
    // E6c: how a tour works and pays comes first, whatever is in hand
    if (screen === 'tour') {
      if (!st.tour) { body.append(el('div', 'ph-note', 'Tours are off.')); return; }
      const r = el('div', 'ph-note', st.tour.rule);
      r.id = 'ph-tour-rule';
      body.append(r);
    }
    if (st.job) { body.append(el('div', 'ph-note', 'Finish or give up the job in hand first.')); return; }
    if (screen === 'tour' && st.tour?.block) { const b = el('div', 'ph-note', st.tour.block); b.id = 'ph-tour-block'; body.append(b); return; }
    // E6a: courier rounds open after their jobs; the rule comes before the rounds on offer
    if (screen === 'courier' && (!st.courier || st.courier.block)) { const b = el('div', 'ph-note', st.courier?.block || 'Courier rounds are off.'); b.id = 'ph-courier-block'; body.append(b); return; }
    if (screen === 'courier') { const n = el('div', 'ph-note', st.courier!.rule); n.id = 'ph-courier-rule'; body.append(n); }
    if (screen === 'sentral' && st.sentral?.block) { const b = el('div', 'ph-note', st.sentral.block); b.id = 'ph-sentral-block'; body.append(b); return; }
    if (screen === 'airport' && st.airport?.block) { const b = el('div', 'ph-note', st.airport.block); b.id = 'ph-airport-block'; body.append(b); return; }
    if (screen === 'taxi' && st.taxiBlock) {
      body.append(el('div', 'ph-note', st.taxiBlock));
      if (st.taxiNear !== null) body.append(this.row('Show the way to a taxi', `About ${Math.max(10, Math.round(st.taxiNear / 10) * 10)} m`, 'ph-find-taxi', () => { this.host.findTaxi(); this.toggle(false); }, true));
      return;
    }
    if (screen === 'ride' && (!st.ride || st.ride.block)) {
      body.append(el('div', 'ph-note', st.ride?.block || 'E-hail rides are off.'));
      if (st.ride?.toCar) body.append(this.row('Walk to my vehicle', st.vehicle.name, 'ph-ride-car', () => { this.host.findVehicle(); this.toggle(false); }, true));
      return;
    }
    // E4a: the express needs its unlock and a kapcai; its runs start in the old town
    if (screen === 'express' && (!st.express || st.express.block)) {
      body.append(el('div', 'ph-note', st.express?.block || 'Kapcai express is off.'));
      if (st.express?.kapcaiNear != null && this.host.findKapcai) body.append(this.row('Show the way to a kapcai', `About ${Math.max(10, Math.round(st.express.kapcaiNear / 10) * 10)} m`, 'ph-find-kapcai', () => { this.host.findKapcai!(); this.toggle(false); }, true));
      return;
    }
    // E4b: cargo needs its unlock and a pickup; the note says what a load does and when the dawn market run pays more
    if (screen === 'cargo' && (!st.cargo || st.cargo.block)) {
      body.append(el('div', 'ph-note', st.cargo?.block || 'Pickup cargo is off.'));
      if (st.cargo?.pickupNear != null && this.host.findPickup) body.append(this.row('Show the way to a pickup', `About ${Math.max(10, Math.round(st.cargo.pickupNear / 10) * 10)} m`, 'ph-find-pickup', () => { this.host.findPickup!(); this.toggle(false); }, true));
      return;
    }
    if (screen === 'cargo') {
      const n = el('div', 'ph-note', `${st.cargo!.dawn ? `${st.cargo!.dawn}, from the markets to restaurants. ` : ''}Pay by the load: the more units, the more pay, and every knock on the way costs the load a share of it.`);
      n.id = 'ph-cargo-note';
      body.append(n);
    }
    // E14: freight is hauled in the player's own lorry
    if (screen === 'freight' && (!st.freight || st.freight.block)) { const b = el('div', 'ph-note', st.freight?.block || 'Lorry freight is off.'); b.id = 'ph-freight-block'; body.append(b); return; }
    if (screen === 'freight') {
      const n = el('div', 'ph-note', 'Long hauls by the pallet: from the port roads, freight yards and factories to warehouses, building sites and markets. Every knock on the way costs the load a share of its pay.');
      n.id = 'ph-freight-note';
      body.append(n);
    }
    if (screen === 'express') {
      const n = el('div', 'ph-note', st.express!.district ? `Hot food, short runs: the GPS takes the kapcai through the back lanes. You are in ${st.express!.district}.` : 'Express runs start in the old town: Main Bazaar, Carpenter Street, Jalan China, India Street, Jalan Gambier or Padungan.');
      n.id = 'ph-express-note';
      body.append(n);
    }
    // E3b: what the passenger rating does to these offers
    if (st.standing && (screen === 'taxi' || screen === 'ride') && (st.standing.short || st.standing.near)) {
      const r = st.standing, note = el('div', 'ph-note', r.short
        ? `Rating ${r.rating} ★: short offers only${screen === 'ride' ? `, surge at most ${r.lowCap}` : ''}, until ${r.shortBelow}. On time, no bumps and a gentle stop raise it.`
        : `Rating ${r.rating} ★: pick-ups nearer to you.`);
      note.id = 'ph-rating';
      body.append(note);
    }
    if (screen === 'ride') {
      const surge = el('div', 'ph-note', st.ride!.surge ? `Surge now: ${st.ride!.surge}. A pick-up near a hotel or a mall pays a little more; a short ride in the rain at most ${st.ride!.shortCap}.` : 'No surge just now: rain, the night, the rush hours and pick-ups near hotels and malls raise the fare.');
      surge.id = 'ph-surge';
      body.append(surge);
      // E3c: a burst of requests at hot spots (they come first in the list below)
      if (st.ride!.hot) {
        const hot = el('div', 'ph-note', `${st.ride!.hot}: the first offers below.`);
        hot.id = 'ph-hot';
        body.append(hot);
      }
    }
    const wait = el('div', 'ph-note', 'Looking for jobs near you…');
    body.append(wait);
    void this.host.offers(screen).then((list) => {
      if (token !== this.token || !this.open) return;
      wait.remove();
      // (E3c: the note on a burst only when one of its requests is in the list)
      if (!list.some((o) => o.hot)) body.querySelector('#ph-hot')?.remove();
      if (!list.length) { body.append(el('div', 'ph-note', screen === 'airport' ? 'No traveller at a hotel near here needs a transfer just now.' : screen === 'sentral' ? 'No bus passenger is waiting at the rank just now: the next bus brings more.' : screen === 'courier' ? 'No post office or depot near here has a round just now: try nearer town.' : screen === 'tour' ? 'No tourist at a hotel near here wants a tour just now: try nearer the old town.' : 'No jobs near here just now. Try again somewhere else.')); return; }
      let soup = false;
      if (this.host.apps && screen === 'delivery') {
        const select = this.row('Carry a bowl of laksa','Full tip at any pace if you avoid collisions after pickup.','ph-soup',() => {
          soup = !soup;
          select.setAttribute('aria-pressed',String(soup));
          select.querySelector('.ph-label')!.textContent = soup ? '✓ Carrying laksa' : 'Carry a bowl of laksa';
        });
        select.setAttribute('aria-pressed','false');
        body.append(select);
      }
      for (const o of list) {
        const b = el('button', 'ph-offer');
        b.type = 'button';
        b.dataset.id = String(o.id);
        b.append(el('span', 'ph-from', o.from), el('span', 'ph-to', `to ${o.to}`), el('span', 'ph-sub', o.meta), el('span', 'ph-fare', o.fare));
        b.addEventListener('click', (e) => { e.stopPropagation(); this.host.accept(o.id,soup); this.toggle(false); });
        body.append(b);
      }
    }, () => { if (token === this.token) wait.textContent = 'Job data could not be loaded.'; });
  }
}
