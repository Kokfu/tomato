// E1a (PLAN_ECONOMY.md): the places where money can be spent or picked up, as the game reads them from
// public/data/kuching/services.json (written by tools/generate-world/build-services.ts, which imports the types below).
// Pure: no three.js, no DOM. A place is told by its category and the mapped street it stands on ("a petrol station,
// Jalan Tun Razak"); no business name, brand or house number is in the file or shown.
//
// What the game does with them: a grid lookup of the places near the player, four times a second, for the minimap's
// icons; and "Find the nearest..." on the phone, which takes the nearest few in a straight line and keeps the one that
// is nearest by road (a road route is never shorter than the straight line, so the search stops early).

/** Service groups, in the order stored in services.json. */
export const SERVICE_GROUPS = [
  'fuel', 'car_workshop', 'moto_workshop', 'paint', 'car_dealer', 'moto_dealer', 'clothes', 'flats', 'terrace', 'cargo', 'courier', 'jetty',
  // E3a: shopping malls and department stores, for the e-hail surge near them (not findable, no minimap icon)
  'mall',
  // E3c: mapped bus stops, where people wait for a ride in a downpour (not findable, no minimap icon)
  'bus_stop',
  // E4b: mapped marketplaces (also in `cargo`), where the dawn market run loads (not findable, no minimap icon)
  'market',
  // E8b: mapped car rental offices, where an owned vehicle is rented out (findable and on the minimap with `rental` only)
  'car_rental',
] as const;
export type ServiceGroup = (typeof SERVICE_GROUPS)[number];

/**
 * services.json: `sites` holds [x, z, group index, street index] per place (whole metres; street index into
 * `streets`, -1 when no named public road is near).
 */
export interface ServicesFile { v: 1; groups: readonly string[]; streets: string[]; sites: number[] }

/** How each kind is shown: the phone's list, the label of one place, and its minimap icon. */
export interface ServiceKind {
  group: ServiceGroup;
  /** On the phone's "Find the nearest..." list. */
  title: string;
  /** One place of the kind, before its street: "a petrol station". */
  one: string;
  icon: string;
  /** Minimap icon disc colour. */
  color: string;
}

export const SERVICE_KINDS: Record<ServiceGroup, ServiceKind> = {
  fuel: { group: 'fuel', title: 'Petrol station', one: 'a petrol station', icon: '⛽', color: '#d9534f' },
  car_workshop: { group: 'car_workshop', title: 'Car workshop', one: 'a car workshop', icon: '\u{1F527}', color: '#5b7c99' },
  moto_workshop: { group: 'moto_workshop', title: 'Motorcycle workshop', one: 'a motorcycle workshop', icon: '\u{1F529}', color: '#5b7c99' },
  paint: { group: 'paint', title: 'Spray and detailing', one: 'a spray and detailing shop', icon: '\u{1F3A8}', color: '#9b59b6' },
  car_dealer: { group: 'car_dealer', title: 'Car dealer', one: 'a car dealer', icon: '\u{1F697}', color: '#2e86c1' },
  moto_dealer: { group: 'moto_dealer', title: 'Motorcycle dealer', one: 'a motorcycle dealer', icon: '\u{1F6F5}', color: '#2e86c1' },
  clothes: { group: 'clothes', title: 'Clothes shop', one: 'a clothes shop', icon: '\u{1F455}', color: '#c0398a' },
  flats: { group: 'flats', title: 'Block of flats', one: 'a block of flats', icon: '\u{1F3E2}', color: '#7f8c8d' },
  terrace: { group: 'terrace', title: 'Terrace houses', one: 'terrace houses', icon: '\u{1F3D8}️', color: '#7f8c8d' },
  cargo: { group: 'cargo', title: 'Hardware, market, freight', one: 'a hardware shop, market or freight yard', icon: '\u{1F4E6}', color: '#b9770e' },
  courier: { group: 'courier', title: 'Post and courier', one: 'a post office or courier depot', icon: '✉️', color: '#b9770e' },
  jetty: { group: 'jetty', title: 'Jetty', one: 'a jetty', icon: '⛴️', color: '#1f8a70' },
  mall: { group: 'mall', title: 'Shopping mall', one: 'a shopping mall', icon: '\u{1F6CD}\u{FE0F}', color: '#2874a6' },
  bus_stop: { group: 'bus_stop', title: 'Bus stop', one: 'a bus stop', icon: '\u{1F68F}', color: '#16a085' },
  market: { group: 'market', title: 'Market', one: 'a market', icon: '\u{1F96C}', color: '#b9770e' },
  car_rental: { group: 'car_rental', title: 'Car rental office', one: 'a car rental office', icon: '\u{1F511}', color: '#2e86c1' },
};

/**
 * The kinds on the phone's list and on the minimap, in the order shown. Terrace streets are left out: they are inferred
 * from building shapes, not mapped, and are only homes (E5). Malls are left out too: they raise the e-hail surge (E3a)
 * and send out rides at closing time (E3c); so are bus stops (E3c: ride requests in a downpour).
 */
export const FINDABLE: readonly ServiceGroup[] = ['fuel', 'car_workshop', 'moto_workshop', 'paint', 'car_dealer', 'moto_dealer', 'clothes', 'cargo', 'courier', 'flats', 'jetty'];

/** One place. `i` is its index in the file's order (stable: tests and the minimap's goal). */
export interface ServicePlace { i: number; x: number; z: number; group: ServiceGroup; street: string }

export interface ServicePlaces { places: ServicePlace[]; byGroup: Map<ServiceGroup, ServicePlace[]> }

/** Read services.json strictly: a bad file is an error; a place of a group the game does not know is skipped. */
export function parseServices(file: unknown): ServicePlaces {
  const f = file as Partial<ServicesFile> | null;
  if (!f || f.v !== 1 || !Array.isArray(f.groups) || !Array.isArray(f.streets) || !Array.isArray(f.sites) || f.sites.length % 4 !== 0) {
    throw new Error('services.json: not a version 1 file');
  }
  const known = f.groups.map((g) => ((SERVICE_GROUPS as readonly string[]).includes(g) ? (g as ServiceGroup) : null));
  const places: ServicePlace[] = [];
  const byGroup = new Map<ServiceGroup, ServicePlace[]>();
  for (let k = 0; k < f.sites.length; k += 4) {
    const [x, z, g, s] = f.sites.slice(k, k + 4);
    if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isInteger(g) || !Number.isInteger(s)) throw new Error(`services.json: bad place ${k / 4}`);
    const group = known[g];
    if (!group) continue;
    const street = s >= 0 && s < f.streets.length && typeof f.streets[s] === 'string' ? f.streets[s] : '';
    const p: ServicePlace = { i: k / 4, x, z, group, street };
    places.push(p);
    let list = byGroup.get(group);
    if (!list) byGroup.set(group, (list = []));
    list.push(p);
  }
  return { places, byGroup };
}

/** "a petrol station, Jalan Tun Razak" (or "a petrol station" where no named public road is near). */
export function describeService(p: Pick<ServicePlace, 'group' | 'street'>): string {
  const one = SERVICE_KINDS[p.group].one;
  return p.street ? `${one}, ${p.street}` : one;
}

/**
 * A fixed grid over the places, for "which are near the player" four times a second. Built once; a query visits only
 * the cells inside its square and writes into arrays the caller keeps (no garbage per query).
 */
export class ServiceGrid {
  readonly cell: number;
  private x0 = 0;
  private z0 = 0;
  private cols = 0;
  private rows = 0;
  /** Places of cell c are `items[start[c] .. start[c + 1])`. */
  private start: Int32Array;
  private items: ServicePlace[];
  private dist: number[] = [];

  constructor(places: readonly ServicePlace[], cell = 200) {
    this.cell = cell;
    if (!places.length) { this.start = new Int32Array(1); this.items = []; return; }
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (const p of places) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
    this.x0 = minX; this.z0 = minZ;
    this.cols = Math.floor((maxX - minX) / cell) + 1;
    this.rows = Math.floor((maxZ - minZ) / cell) + 1;
    const n = this.cols * this.rows, count = new Int32Array(n + 1);
    const at = places.map((p) => this.cellOf(p.x, p.z));
    for (const c of at) count[c + 1]++;
    for (let c = 0; c < n; c++) count[c + 1] += count[c];
    this.start = count.slice();
    const fill = count.slice(0, n);
    this.items = new Array(places.length);
    places.forEach((p, k) => { this.items[fill[at[k]]++] = p; });
  }

  private cellOf(x: number, z: number): number {
    return Math.floor((z - this.z0) / this.cell) * this.cols + Math.floor((x - this.x0) / this.cell);
  }

  /**
   * The places within `r` metres of (x, z), nearest first, at most `max`, written into `out` (its old content is
   * replaced). Returns how many.
   */
  near(x: number, z: number, r: number, out: ServicePlace[], max = 24): number {
    out.length = 0;
    const d = this.dist;
    d.length = 0;
    if (!this.items.length) return 0;
    const c0 = Math.max(0, Math.floor((x - r - this.x0) / this.cell)), c1 = Math.min(this.cols - 1, Math.floor((x + r - this.x0) / this.cell));
    const r0 = Math.max(0, Math.floor((z - r - this.z0) / this.cell)), r1 = Math.min(this.rows - 1, Math.floor((z + r - this.z0) / this.cell));
    const r2 = r * r;
    for (let row = r0; row <= r1; row++) for (let col = c0; col <= c1; col++) {
      const c = row * this.cols + col;
      for (let k = this.start[c]; k < this.start[c + 1]; k++) {
        const p = this.items[k], dd = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
        if (dd > r2) continue;
        // (insertion into a short sorted list: a query finds a few dozen places at most)
        let j = out.length;
        if (j >= max && dd >= d[j - 1]) continue;
        if (j >= max) j--; else { out.push(p); d.push(dd); }
        while (j > 0 && d[j - 1] > dd) { out[j] = out[j - 1]; d[j] = d[j - 1]; j--; }
        out[j] = p; d[j] = dd;
      }
    }
    return out.length;
  }
}

/** The `k` places of a list nearest to (x, z) in a straight line, nearest first, each with that distance. */
export function nearestStraight(list: readonly ServicePlace[], x: number, z: number, k: number): { place: ServicePlace; d: number }[] {
  return list.map((place) => ({ place, d: Math.hypot(place.x - x, place.z - z) }))
    .sort((a, b) => a.d - b.d || a.place.i - b.place.i)
    .slice(0, k);
}

/**
 * Of candidates sorted by straight-line distance, the one nearest by road. `road` gives the road distance to one
 * (null: no road route), and is asked one candidate at a time (the caller may spread them over frames). As a road route
 * is never shorter than the straight line, the search stops at the first candidate whose straight-line distance is not
 * below the best road distance found. At most `maxRoutes` routes are asked for.
 */
export async function nearestByRoad<T extends { d: number }>(
  sorted: readonly T[], road: (c: T) => number | null | Promise<number | null>, maxRoutes = 8,
): Promise<{ best: T; length: number; routes: number } | null> {
  let best: T | null = null, length = Infinity, routes = 0;
  for (const c of sorted) {
    if (routes >= maxRoutes || c.d >= length) break;
    routes++;
    const len = await road(c);
    if (len !== null && Number.isFinite(len) && len < length) { best = c; length = len; }
  }
  return best ? { best, length, routes } : null;
}
