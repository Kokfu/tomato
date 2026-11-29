// N1-M7: the phone. A small phone-shaped menu for play: the wallet, the job in hand, job offers (food deliveries and
// taxi fares), the garage, saving, and shortcuts to the GPS, the map and the pause menu. Opened with T or the phone
// button of the HUD; while it is open the game runs on but the controls are let go, as with the full map.
// E0: with the economy (`apps`), the home screen is a grid of apps (Jobs, Vehicles, Map, Wallet), each a screen of its
// own, so that the later apps still fit a small phone; without it (`?econ=0`) it is the one list of N1-M7.
// E1a (`places`): the Map app has "Find the nearest...", a grid of the kinds of place; a tap routes the GPS to the
// nearest of that kind by road.
// E1b (`hire`): a vehicle on hire shows its meter on the home screen and in the Vehicles app.
// DOM and text only: what the buttons do lives in src/play/Play.ts.
import type { JobKind } from '../play/missions.ts';

export interface OfferView { id: number; from: string; to: string; meta: string; fare: string }

/** One side of the Wallet (earned, or spent): its categories and its total, this session and in all. */
export interface WalletSide { rows: { id: string; label: string; session: string; all: string }[]; session: string; all: string }

export interface PhoneStatus {
  wallet: { income: WalletSide; spending: WalletSide };
  money: string;
  /** The job in hand: a title ("Food delivery"), what to do now, and where. */
  job: { title: string; step: string; place: string; pay: string } | null;
  vehicle: {
    name: string; driving: boolean; damage: number; repair: string | null; canRepair: boolean;
    /** E1b: the meter of a hired vehicle (running while it is driven); null for the player's own or without hire. */
    hire?: { kind: string; owed: string; time: string; rate: string } | null;
    /** What the Vehicles app says about taking vehicles. */
    note?: string;
  };
  /** Finished jobs, by kind, and everything earned. */
  stats: string;
  /** Why taxi fares cannot be taken now (not in a taxi), or '' when they can. */
  taxiBlock: string;
  /** A parked taxi is known nearby: metres to it. */
  taxiNear: number | null;
}

export interface PhoneHost {
  /** E0: the home screen is a grid of apps. */
  apps: boolean;
  canOpen(): boolean;
  onOpenChange(open: boolean): void;
  status(): PhoneStatus;
  offers(kind: JobKind): Promise<OfferView[]>;
  accept(id: number): void;
  cancelJob(): void;
  showRoute(): void;
  findTaxi(): void;
  /** E1a: "Find the nearest..." is on the Map app. */
  places: boolean;
  /** E1a: the kinds of place, with how far the nearest is ('' while the places load). */
  placeKinds(): { group: string; title: string; icon: string; sub: string }[];
  /** E1a: route the GPS to the nearest of a kind; resolves to null when routed, else why not. */
  findNearest(group: string): Promise<string | null>;
  repair(): void;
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

type Screen = 'home' | JobKind | 'garage' | 'jobs' | 'map' | 'wallet' | 'find';

export class Phone {
  open = false;
  private host: PhoneHost;
  private root: HTMLElement;
  private body: HTMLElement;
  private title: HTMLElement;
  private money: HTMLElement;
  private back: HTMLButtonElement;
  private screen: Screen = 'home';
  private note = '';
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
    this.back.addEventListener('click', () => this.show(this.host.apps && (this.screen === 'delivery' || this.screen === 'taxi') ? 'jobs' : this.screen === 'find' ? 'map' : 'home'));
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
    if (open) { this.note = ''; this.show('home'); }
  }

  /** Called every frame (cheap): the phone closes itself when it may not be open (menus, the map, OP mode). */
  update(): void {
    if (this.open && !this.host.canOpen()) this.toggle(false);
  }

  /** Redraw what is on screen (the job changed, money came in). */
  refresh(): void {
    // (not the find screen: a search may be under way on it, and nothing on it shows money or the job)
    if (this.open && this.screen !== 'find') this.show(this.screen);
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
    const meter = el('div', 'ph-place', h.owed);
    meter.id = 'ph-meter';
    card.append(el('b', '', `${h.kind} on hire`), meter, el('div', 'ph-sub', `${h.time} at ${h.rate} · ${st.vehicle.driving ? 'the meter is running' : 'stopped while you are out'}`));
    return card;
  }

  /** The job in hand, with its route and the way to give it up. */
  private jobCard(job: NonNullable<PhoneStatus['job']>): HTMLElement {
    const card = el('div', 'ph-job');
    card.id = 'ph-job';
    card.append(el('b', '', job.title), el('div', 'ph-step', job.step), el('div', 'ph-place', job.place), el('div', 'ph-sub', job.pay));
    const btns = el('div', 'ph-btns');
    btns.append(this.row('Show the route', '', 'ph-route', () => { this.host.showRoute(); this.toggle(false); }), this.row('Give up the job', '', 'ph-cancel', () => { this.host.cancelJob(); this.note = 'Job given up.'; this.show(this.screen); }));
    card.append(btns);
    return card;
  }

  private jobRows(st: PhoneStatus): HTMLButtonElement[] {
    return [
      this.row('Food delivery', 'Collect an order, take it to the customer. Any vehicle.', 'ph-delivery', () => this.show('delivery'), true),
      this.row('Taxi fares', st.taxiBlock || 'Collect a passenger, drive them there.', 'ph-taxi', () => this.show('taxi')),
    ];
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

  private damageLine(st: PhoneStatus): string {
    return st.vehicle.damage >= 0.02 ? `damage ${Math.round(st.vehicle.damage * 100)}%` : 'no damage';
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
      app('ph-app-jobs', '\u{1F4BC}', 'Jobs', st.job ? 'One in hand' : 'Delivery, taxi', 'jobs'),
      app('ph-garage', '\u{1F697}', 'Vehicles', st.vehicle.hire ? `On hire · ${st.vehicle.hire.owed}` : this.damageLine(st), 'garage'),
      app('ph-app-map', '\u{1F5FA}\u{FE0F}', 'Map', this.host.places ? 'Map, GPS, places' : 'Map and GPS', 'map'),
      app('ph-app-wallet', '\u{1F45B}', 'Wallet', st.money, 'wallet'),
    );
    const foot = el('div', 'ph-btns');
    foot.append(this.saveRow(''), this.pauseRow());
    this.body.append(grid, foot);
    this.noteLine();
  }

  /** E0: money earned and spent by category, this session and in all. */
  private walletScreen(st: PhoneStatus): void {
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
    if (screen === 'jobs') {
      this.title.textContent = 'Jobs';
      if (st.job) body.append(this.jobCard(st.job));
      else body.append(...this.jobRows(st));
      body.append(el('div', 'ph-note', st.stats));
      this.noteLine();
      return;
    }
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
    if (screen === 'garage') {
      this.title.textContent = this.host.apps ? 'Vehicles' : 'Garage';
      const v = st.vehicle, hire = this.hireCard(st);
      if (hire) body.append(hire);
      body.append(el('div', 'ph-step', v.name), el('div', 'ph-sub', v.damage >= 0.02 ? `Damage ${Math.round(v.damage * 100)}%. A badly damaged vehicle is slow.` : 'No damage.'));
      if (v.repair) {
        const b = this.row(`Repair for ${v.repair}`, v.canRepair ? 'Done on the spot.' : 'Not enough money: finish a job first.', 'ph-repair', () => { this.host.repair(); this.show('garage'); }, true);
        b.disabled = !v.canRepair;
        body.append(b);
      }
      body.append(el('div', 'ph-note', v.note ?? 'Any parked car, kapcai, taxi or pickup can be taken: walk up to it.'));
      return;
    }
    // job offers
    this.title.textContent = screen === 'taxi' ? 'Taxi fares' : 'Food delivery';
    if (st.job) { body.append(el('div', 'ph-note', 'Finish or give up the job in hand first.')); return; }
    if (screen === 'taxi' && st.taxiBlock) {
      body.append(el('div', 'ph-note', st.taxiBlock));
      if (st.taxiNear !== null) body.append(this.row('Show the way to a taxi', `About ${Math.max(10, Math.round(st.taxiNear / 10) * 10)} m`, 'ph-find-taxi', () => { this.host.findTaxi(); this.toggle(false); }, true));
      return;
    }
    const wait = el('div', 'ph-note', 'Looking for jobs near you…');
    body.append(wait);
    void this.host.offers(screen).then((list) => {
      if (token !== this.token || !this.open) return;
      wait.remove();
      if (!list.length) { body.append(el('div', 'ph-note', 'No jobs near here just now. Try again somewhere else.')); return; }
      for (const o of list) {
        const b = el('button', 'ph-offer');
        b.type = 'button';
        b.dataset.id = String(o.id);
        b.append(el('span', 'ph-from', o.from), el('span', 'ph-to', `to ${o.to}`), el('span', 'ph-sub', o.meta), el('span', 'ph-fare', o.fare));
        b.addEventListener('click', (e) => { e.stopPropagation(); this.host.accept(o.id); this.toggle(false); });
        body.append(b);
      }
    }, () => { if (token === this.token) wait.textContent = 'Job data could not be loaded.'; });
  }
}
