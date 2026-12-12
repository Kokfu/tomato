// E0 (PLAN_ECONOMY.md): every price and rate of the economy, read from economy.json (bundled at build time, so no extra
// download) and checked when it is loaded: each value must be present, a finite number and inside its range, and a key
// the game does not know is an error (a misspelt price would otherwise be silently ignored). The unit test runs the same
// check, so a bad edit fails there first. Pure (no three.js, no DOM). All prices are invented (docs/LIMITATIONS.md).
import raw from './economy.json' with { type: 'json' };
import { getFlags } from '../flags.ts';

/** One number between two limits. */
interface Num { readonly num: readonly [number, number] }
/** Three numbers, one per upgrade tier, each larger than the one before (prices, or E2b's handling factors). */
interface Tiers { readonly tiers: readonly [number, number] }
interface Group { readonly [key: string]: Num | Tiers | Group }
type Values<S> = { readonly [K in keyof S]: S[K] extends Num ? number : S[K] extends Tiers ? readonly [number, number, number] : Values<S[K]> };

const num = (lo: number, hi: number): Num => ({ num: [lo, hi] });
const tiers = (lo: number, hi: number): Tiers => ({ tiers: [lo, hi] });
/** An everyday price in ringgit, and a large one (vehicles, a house). */
const price = num(0.05, 500), big = num(1, 100_000);
const factor = num(1, 5), share = num(0, 1), count = num(1, 100), hour = num(0, 24), stars = num(1, 5);

const fare = { base: price, perKm: price };
const par = { seconds: num(0, 600), metresPerSecond: num(1, 50) };
const tank = { rangeKm: num(1, 1000), perKm: price };

const SPEC = {
  fares: {
    delivery: fare, taxi: fare, ride: fare, express: fare,
    cargo: { ...fare, perLoadUnit: price, dawnFactor: factor, dawnFromHour: hour, dawnToHour: hour },
    // (E14: lorry freight, by road distance and the pallets carried)
    freight: { ...fare, perPallet: price },
    courier: { perDrop: price, perKm: price, roundBonus: share, dropsMin: count, dropsMax: count },
    tour: { base: price, perStop: price, stops: count },
    // (E11a: the Arrival Hall queue's fixed fare by zone, and the deadline transfers' on-time bonuses)
    airport: { zoneA: price, zoneB: price, zoneC: price, onTimeDeparture: price, onTimeShow: price },
    // (E11b: the fixed fare of the airport shuttle from Kuching Sentral, and the dawn rate of a bus passenger's meter fare)
    sentral: { shuttle: price, dawnFactor: factor, dawnFromHour: hour, dawnToHour: hour },
    // E3a: above `fromKm` of trip the rate a km falls to `rate` of itself, for every kind (owner, 2026-11-29)
    taper: { fromKm: num(0.5, 100), rate: num(0.1, 1) },
  },
  tips: { delivery: share, taxi: share, ride: share, express: share, tour: share, airport: share, sentral: share, perCrash: share, par, expressPar: par, freightPar: par },
  // E3a: the e-hail surge (src/play/rides.ts): rain by its strength from `rainFrom`, the hours (a window may wrap past
  // midnight), near a hotel or mall within `nearM`; a ride of `shortKm` or less in the rain at most `rainShortCap`
  surge: {
    rain: factor, night: factor, rush: factor, nearHotelsAndMalls: factor, max: factor,
    rainFrom: share, rainShortCap: factor, shortKm: num(0.1, 50), nearM: num(10, 2000), step: num(0.01, 0.5),
    nightFrom: hour, nightTo: hour, morningRushFrom: hour, morningRushTo: hour, eveningRushFrom: hour, eveningRushTo: hour,
  },
  // E3b: the passenger rating (src/play/rating.ts): what a ride or fare moves it by, the harsh stop at the drop-off
  // (`harshBrake` m/s^2 from `harshFrom` m/s within `harshM` of the stop), and how it shapes offers: short ones only
  // below `shortOffersBelow` with the surge held to `lowSurgeCap`, nearer pick-ups from `nearFrom` (`nearAtMax` of the
  // reach at the top rating). Below `shortOffersBelow` the short offers' pick-ups are `lowNearMin`-`lowNearMax` metres off
  // (the requests nearer drivers passed on), so a low rating costs time on the unpaid approach
  rating: {
    start: stars, min: stars, max: stars, shortOffersBelow: stars, lowNearMin: num(0, 5000), lowNearMax: num(50, 5000), lowSurgeCap: factor, nearFrom: stars, nearAtMax: num(0.2, 1),
    clean: num(0, 1), late: num(0, 2), perCrash: num(0, 2), harshStop: num(0, 2), harshBrake: num(1, 30), harshFrom: num(0.5, 30), harshM: num(5, 200),
  },
  // E3b: skill levels per job kind (a level for every `jobsPerLevel` clean jobs, `perLevel` more pay each, up to
  // `maxLevel`) and the streak (after `streakJobs` clean jobs in a row, the tip `streakTip` higher)
  skill: { jobsPerLevel: count, perLevel: num(0, 0.2), maxLevel: num(0, 20), streakJobs: count, streakTip: num(0, 1) },
  // E3c: e-hail hot spots (src/play/hotspots.ts). In a downpour (rain above `downpourRain`) people wait at the `stops`
  // nearest mapped bus stops within `stopM` of the player, one request each, for trips of `downpourTripMin`-`Max` road
  // metres, on the phone for `downpourSeconds` real seconds (once a shower; where no stop is near, looked for again every
  // `retrySeconds`). At `closingHour` the `malls` nearest within `mallM` send `closingMin`-`Max` requests between them
  // (`closingTripMin`-`Max` road metres) for `closingSeconds` real seconds, at a closing surge of `closing` (in place of
  // the near-a-mall factor, inside surge.max). `tries`: destinations tried a request. A hot spot more than
  // `approachStretch` times its reach away by road sends nothing (a stop across the river)
  // E4a: the kapcai express (src/play/express.ts): a run's kapcai route uses at least `laneM` metres of service road or
  // alley; `tries`: pairs of places tried an offer
  express: { laneM: num(0, 5000), tries: count },
  // E4b: pickup cargo (src/play/cargo.ts). A load is 1 to `maxUnits` units; each unit takes `engineLoss` of the engine's
  // pull and `brakeLoss` of the brakes (VEHICLE_SPECS multipliers, as the upgrades). Every knock on the way costs the load
  // `knock` of its condition plus `perDamage` times the damage the blow does the pickup (crash.ts `damageFrom`). `tries`:
  // pairs of places tried an offer. The dawn market run: a market within `dawnNearM` (straight line) to a restaurant
  // `dawnTripMin`-`dawnTripMax` from it
  cargo: {
    maxUnits: num(1, 8), engineLoss: num(0, 0.15), brakeLoss: num(0, 0.15), knock: share, perDamage: num(0, 5), tries: count,
    dawnNearM: num(100, 20_000), dawnTripMin: num(80, 20_000), dawnTripMax: num(80, 20_000),
  },
  // E14: lorry freight (src/play/freight.ts). A load is 1 to `maxPallets` pallets; each takes `engineLoss` of the lorry's
  // pull and `brakeLoss` of its brakes (as cargo's units on a pickup); a knock costs it as it costs cargo (`cargo.knock`,
  // `perDamage`). `tries`: pairs of places tried an offer
  freight: { maxPallets: num(1, 8), engineLoss: num(0, 0.15), brakeLoss: num(0, 0.15), tries: count },
  hotspots: {
    downpourRain: share, stopM: num(50, 10_000), stops: count, downpourSeconds: num(5, 1200), downpourTripMin: num(80, 20_000), downpourTripMax: num(80, 20_000), retrySeconds: num(0.25, 600),
    closingHour: hour, closing: factor, mallM: num(50, 20_000), malls: count, closingMin: count, closingMax: count, closingSeconds: num(5, 1200),
    closingTripMin: num(80, 20_000), closingTripMax: num(80, 20_000), tries: count, approachStretch: num(1, 10),
  },
  airport: {
    zoneAKm: num(0.5, 50), zoneBKm: num(0.5, 50), zoneCKm: num(0.5, 50), weightA: share, weightB: share, weightC: share, stretch: num(1, 5), tries: count,
    flightSeconds: num(10, 3600), flightSpread: num(0, 0.9), nightFlights: num(1, 10), nightFrom: hour, nightTo: hour, paxMin: count, paxMax: count, board: count, landedSeconds: num(0, 600),
    queueMin: num(0, 20), queueMax: num(0, 20), returnSeconds: num(0, 3600),
    deadlinePace: num(1, 50), deadlineExtra: num(0, 600), cruiseFrom: hour, cruiseTo: hour, fountainFrom: hour, fountainTo: hour,
    hotelM: num(50, 20_000), showTripMin: num(80, 20_000), showTripMax: num(80, 20_000),
  },
  // E11b: Kuching Sentral (src/play/sentral.ts). A long-distance bus every `busSeconds` real seconds (give or take
  // `busSpread`; `nightBuses` times fewer from `nightFrom` to `nightTo`), `board` on the bus board, each with
  // `paxMin`-`paxMax` passengers who want a taxi home and wait `waitSeconds` for one: homes `tripMin`-`tripMax` road metres
  // from the rank (straight lines from `tripMin / stretch`; `tries` homes a passenger), or, for at most one of each bus at
  // `shuttleShare`, the airport shuttle. A bus's arrival is told to a player in a car within `nearM`; the rank is reached
  // within `rankM`. Bus parcels: within `parcelM` of the counter, one parcel among the delivery offers, to a home, office
  // or shop `parcelTripMin`-`parcelTripMax` road metres away
  sentral: {
    busSeconds: num(10, 3600), busSpread: num(0, 0.9), nightBuses: num(1, 10), nightFrom: hour, nightTo: hour, paxMin: count, paxMax: count, board: count,
    waitSeconds: num(10, 1200), tripMin: num(80, 20_000), tripMax: num(80, 20_000), stretch: num(1, 5), tries: count, shuttleShare: share,
    nearM: num(50, 20_000), rankM: num(5, 200), parcelM: num(50, 20_000), parcelTripMin: num(80, 20_000), parcelTripMax: num(80, 20_000),
  },
  // E6a: courier rounds (src/play/courier.ts). Rounds start at the depots within `nearM` of the player (straight line),
  // their drops `dropMinM`-`dropMaxM` from the depot and at least `spacingM` from each other, the whole round at most
  // `roundMaxM` by road; `tries` sets of drops tried a round
  courier: { nearM: num(100, 20_000), dropMinM: num(50, 20_000), dropMaxM: num(100, 20_000), spacingM: num(0, 5000), roundMaxM: num(500, 50_000), tries: count },
  fuel: {
    hatch: tank, kapcai: tank, pickup: tank, taxi: tank, saloon: tank, suv: tank, lorry: tank,
    lowShare: num(0.01, 0.9), limpKmh: num(2, 30), forecourtM: num(5, 120), hireMin: share, hireMax: share,
    can: { share: num(0.05, 1), factor: factor, fee: price, seconds: num(0, 600) },
  },
  repair: {
    base: price, perDamage: price, minDamage: share, kapcaiFactor: num(0.1, 5), pickupFactor: num(0.1, 5), suvFactor: num(0.1, 5), lorryFactor: num(0.1, 5),
    mobileFactor: factor, mobileFee: price, mobileSeconds: num(0, 600), bayM: num(5, 120),
  },
  upgrades: {
    engine: tiers(1, 5000), brakes: tiers(1, 5000), tyres: tiers(1, 5000), kapcaiFactor: num(0.1, 5), lorryFactor: num(0.1, 5),
    // E2b: what each tier multiplies in VEHICLE_SPECS (engine: `engine`; topSpeed: `maxSpeed`; brakes: `brake`; tyres: `lateralGrip`)
    effect: { engine: tiers(1, 2), topSpeed: tiers(1, 2), brakes: tiers(1, 2), tyres: tiers(1, 2) },
  },
  paint: { vehicle: price, outfitMin: price, outfitMax: price },
  hire: { unlock: price, perMinute: price, taxiPerMinute: price },
  vehicles: { usedKapcai: big, hatch: big, pickup: big, taxi: big, saloon: big, suv: big, lorry: big, borrowTip: price, fleetMax: num(1, 32) },
  // E5a: the dealer (src/play/dealer.ts). Stopped (or on foot) within `forecourtM` of a mapped car or motorcycle dealer,
  // its stock is on the phone. Each kind is stocked by a share of the dealers of its group (1: every one), chosen by the
  // place's index, so a dealer always has the same stock; the prices are `vehicles`'
  dealer: {
    forecourtM: num(5, 120),
    car: { hatch: share, saloon: share, taxi: share, pickup: share, suv: share, lorry: share },
    moto: { kapcai: share },
  },
  // E5b: a home (src/play/home.ts). Rent a game day of a room and of a terrace house, the price of buying one, and the
  // parking places of each. At a block of flats or terrace street within `doorM` of its mapped point; after
  // `graceDays` game days of rent owed the landlord lets the place go; sleeping (from `bedHour`, through the night)
  // wakes at `wakeHour`; bringing a vehicle
  // home costs `bringBase` + `bringPerKm` a km (straight line)
  home: {
    roomPerDay: price, housePerDay: price, house: big, roomParking: count, houseParking: count,
    doorM: num(5, 200), graceDays: count, wakeHour: num(4, 12), bedHour: num(12, 24), bringBase: price, bringPerKm: price,
  },
  // E8a: fines (src/play/fines.ts). A red light's and a one-way street's fine, doubled (`lateFactor`, once) when not paid
  // within `dueDays` game days. A light counts once it has been red `redGrace` s, at `minSpeed` m/s or more; a run
  // against a one-way street after `oneWayMetres`; never more than one summons in `cooldown` s
  fines: { redLight: price, oneWay: price, lateFactor: factor, dueDays: count, redGrace: num(0, 10), minSpeed: num(0.5, 20), oneWayMetres: num(5, 500), cooldown: num(0, 600) },
  // E6b: the photo hunt (src/play/photo.ts): a landmark, a set of them, a small set (`nightShots` landmarks shot at night,
  // `nightFrom`-`nightTo`, `rainShots` in rain of `rainFrom` or more); a landmark counts within `frameDeg` (plus its own
  // size) of the frame's centre and no nearer than `nearM` (each landmark's farthest is in photo.ts)
  photo: { landmark: price, artwork: price, setBonus: price, smallSetBonus: price, nightShots: count, rainShots: count, nightFrom: hour, nightTo: hour, rainFrom: share, frameDeg: num(2, 60), nearM: num(0, 50) },
  // E7: time trials (src/play/trials.ts). Medal times are a course's length at `bronzePace` / `silverPace` / `goldPace` m/s;
  // a run over `limitFactor` times the bronze time is over. Checkpoints every `checkpointM` or so, passed within `reachM`;
  // a run starts within `startM` of the start after a `countdown`; the ghost is sampled `ghostHz` a second, at most `ghostMax`
  trials: {
    entry: price, bronze: price, silver: price, gold: price, repeatGold: price,
    bronzePace: num(2, 40), silverPace: num(2, 40), goldPace: num(2, 40), limitFactor: num(1.1, 5),
    checkpointM: num(50, 2000), reachM: num(4, 40), startM: num(5, 100), countdown: num(0, 10), ghostHz: num(1, 30), ghostMax: num(10, 5000),
  },
  // E12a: the city's calendar (src/play/events.ts). A ride to or from a running event's place (within `placeM`) is
  // surged `factor` more, inside the surge's caps; Food Fair deliveries pay the delivery fare times `factor`. Within
  // `reachM` of the event, up to `fairOffers` Food Fair deliveries while it runs and `crowdOffers` crowd rides home in
  // the `crowdHours` after it ends, to places `tripMin`-`tripMax` metres from it (straight line; `tries` draws an offer)
  events: { factor, placeM: num(50, 2000), reachM: num(200, 20000), crowdHours: num(0.25, 6), fairOffers: num(0, 5), crowdOffers: num(0, 5), tripMin: num(100, 10000), tripMax: num(200, 20000), tries: count },
  // E12b: durian season (src/play/durian.ts). One more cargo offer: a durian load of `units` from a fruit seller or a
  // market within `nearM` of the player, to a home or a restaurant `tripMin`-`tripMax` metres from it; pay as cargo
  durian: { units: num(1, 4), nearM: num(200, 20000), tripMin: num(100, 10000), tripMax: num(200, 20000) },
  ferry: { perPassenger: price, passengersMin: count, passengersMax: count },
  // E6c: the tour guide (src/play/tour.ts). Up to `offers` tours from hotels within `hotelM` of the player; a tour
  // visits `fares.tour.stops` landmarks within `sightM` of its hotel, no two within `apartM`, on a loop of `tripMin`-
  // `tripMax` road metres (`tries` draws a hotel). Its fare is `fares.tour.base` + `perKm` a km of the loop (tapered),
  // `fares.tour.perStop` a stop made and `allStops` when every stop was made. A stop is made by standing within `reachM`
  // of the tour stop, slower than `stopSpeed` m/s, for `stopSeconds`; the par allows `stopSlack` more a stop. The stops
  // (tourStops.json, tools/dev/tour-stops.ts) are `minView`-`maxView` metres from their landmark (`maxViewFar` for the
  // big ones seen across the river)
  tour: {
    offers: count, hotelM: num(50, 20_000), sightM: num(100, 20_000), apartM: num(0, 2000), tripMin: num(80, 50_000), tripMax: num(80, 50_000), tries: count,
    perKm: price, allStops: price, stopSeconds: num(1, 60), stopSlack: num(0, 120), reachM: num(4, 60), stopSpeed: num(0.1, 3),
    minView: num(5, 500), maxView: num(20, 1000), maxViewFar: num(20, 1000),
  },
  upkeep: { roadTax: price, daysPerWeek: count },
  unlocks: { expressJobs: count, cargoJobs: count, courierJobs: count, tourRating: stars, tourRides: count, tourPhotos: count, houseWeeksRentPaid: count },
  // E13: regulars (src/play/regulars.ts). The `deliveries`-th delivery to one mapped place offers a contract: a delivery
  // each game day for `days` game days at the normal fare x `fareFactor`, from a restaurant `fromMinM`-`fromMaxM` from
  // the place (`tries` draws), and a `retainer` when every day is done; at most `maxOpen` contracts at once
  regulars: { deliveries: num(2, 20), days: num(2, 30), fareFactor: factor, retainer: price, maxOpen: num(1, 5), fromMinM: num(50, 20_000), fromMaxM: num(100, 20_000), tries: count },
  // E8b: renting out an owned vehicle (src/play/rental.ts). Listed at a mapped car rental office (within `officeM`), it
  // earns its kind's price at each midnight and gains `wear` damage a game day (never past `maxWear`); at most
  // `maxListed` at once
  rental: {
    kapcai: price, hatch: price, saloon: price, taxi: price, pickup: price, suv: price, lorry: price,
    wear: num(0, 0.2), maxWear: num(0, 1), maxListed: num(1, 8), officeM: num(5, 200),
  },
  // E8b: night 2's fares, tips and repair price. With `?econ=0` (night 2's game) these replace the economy's own, so
  // the balance pass may retune the economy without changing that game (E0: "changes no behaviour")
  night2: {
    fares: { delivery: fare, taxi: fare },
    tips: { delivery: share, taxi: share, perCrash: share, par },
    repair: { base: price, perDamage: price, minDamage: share },
  },
} satisfies Group;

export type Economy = Values<typeof SPEC>;

function inRange(v: unknown, [lo, hi]: readonly [number, number], path: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) throw new Error(`economy.json: ${path} must be a number from ${lo} to ${hi}, not ${JSON.stringify(v)}`);
  return v;
}

function read(spec: Num | Tiers | Group, v: unknown, path: string): unknown {
  if ('num' in spec) return inRange(v, (spec as Num).num, path);
  if ('tiers' in spec) {
    if (!Array.isArray(v) || v.length !== 3) throw new Error(`economy.json: ${path} must be a list of three prices`);
    const list = v.map((x, i) => inRange(x, (spec as Tiers).tiers, `${path}[${i}]`));
    if (!(list[0] < list[1] && list[1] < list[2])) throw new Error(`economy.json: ${path} must rise from tier to tier`);
    return Object.freeze(list);
  }
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error(`economy.json: ${path} is missing`);
  const o = v as Record<string, unknown>, group = spec as Group;
  for (const key of Object.keys(o)) if (!Object.hasOwn(group, key)) throw new Error(`economy.json: ${path}.${key} is not a known value`);
  return Object.freeze(Object.fromEntries(Object.entries(group).map(([key, s]) => [key, read(s, o[key], `${path}.${key}`)])));
}

/** A tuning value checked and frozen. Throws, naming the value, on anything missing, unknown or out of range. */
export function parseEconomy(data: unknown): Economy {
  const e = read(SPEC, data, 'economy') as Economy;
  const check = (ok: boolean, what: string) => { if (!ok) throw new Error(`economy.json: ${what}`); };
  const { fares, surge, rating, trials, ferry, paint, unlocks, fuel } = e;
  check(fares.cargo.dawnFromHour < fares.cargo.dawnToHour, 'the dawn market run must end after it begins');
  check(e.cargo.dawnTripMin < e.cargo.dawnTripMax, 'cargo.dawnTripMin must be less than dawnTripMax');
  check(e.cargo.maxUnits * Math.max(e.cargo.engineLoss, e.cargo.brakeLoss) <= 0.5, 'a full load may take at most half the engine or the brakes');
  check(fares.courier.dropsMin <= fares.courier.dropsMax, 'a courier round has at least as many drops at most as at least');
  check(e.courier.dropMinM < e.courier.dropMaxM, 'courier.dropMinM must be less than dropMaxM');
  check(fares.courier.dropsMax <= 12, 'a courier round has at most 12 drops (a saved round is read with up to 12)');
  check([surge.rain, surge.night, surge.rush, surge.nearHotelsAndMalls].every((f) => f <= surge.max), 'no single surge factor may pass surge.max');
  check(surge.rainShortCap <= surge.max, 'surge.rainShortCap must not pass surge.max');
  check(surge.morningRushFrom < surge.morningRushTo && surge.morningRushTo <= surge.eveningRushFrom && surge.eveningRushFrom < surge.eveningRushTo, 'the morning rush must come before the evening rush, each ending after it begins');
  check(rating.min <= rating.start && rating.start <= rating.max, 'the starting rating must lie between rating.min and rating.max');
  check(unlocks.tourRating <= rating.max, 'the tour rating cannot be above rating.max');
  check(rating.min <= rating.shortOffersBelow && rating.shortOffersBelow <= rating.nearFrom && rating.nearFrom < rating.max, 'rating.shortOffersBelow and rating.nearFrom must lie between rating.min and rating.max, in that order');
  check(rating.lowNearMin < rating.lowNearMax, 'rating.lowNearMin must be less than lowNearMax');
  check(rating.lowSurgeCap <= surge.max, 'rating.lowSurgeCap must not pass surge.max');
  check(e.skill.maxLevel * e.skill.perLevel <= 0.5, 'skill levels may add at most half the pay');
  const hot = e.hotspots;
  check(hot.downpourTripMin < hot.downpourTripMax && hot.closingTripMin < hot.closingTripMax, 'each hot spot trip range must run from short to long');
  check(hot.closingMin <= hot.closingMax, 'hotspots.closingMin must not pass closingMax');
  check(hot.closing <= surge.max, 'the closing surge must not pass surge.max');
  check(hot.downpourRain >= surge.rainFrom, 'a downpour is rain that already raises the surge (hotspots.downpourRain >= surge.rainFrom)');
  check(trials.bronze <= trials.silver && trials.silver <= trials.gold, 'medals must pay more the better they are');
  check(trials.bronzePace < trials.silverPace && trials.silverPace < trials.goldPace, 'a better medal must need a faster pace (trials.bronzePace < silverPace < goldPace)');
  check(ferry.passengersMin <= ferry.passengersMax, 'ferry.passengersMin must not pass passengersMax');
  check(paint.outfitMin <= paint.outfitMax, 'paint.outfitMin must not pass outfitMax');
  check(fuel.hireMin <= fuel.hireMax, 'fuel.hireMin must not pass hireMax');
  check(fuel.can.share + fuel.lowShare <= 1, 'a fuel can must fit in a tank that is low');
  check(e.home.roomPerDay <= e.home.housePerDay && e.home.roomParking <= e.home.houseParking, 'a room may not cost more a day, nor park more, than a terrace house');
  const air = e.airport, zones = fares.airport;
  check(air.zoneAKm < air.zoneBKm && air.zoneBKm < air.zoneCKm, 'the airport zones must run outward: zoneAKm < zoneBKm < zoneCKm');
  check(zones.zoneA <= zones.zoneB && zones.zoneB <= zones.zoneC, 'an airport zone farther out may not cost less');
  check(air.weightA + air.weightB + air.weightC > 0, 'at least one airport zone must be drawn (weightA + weightB + weightC > 0)');
  check(air.paxMin <= air.paxMax && air.queueMin <= air.queueMax, 'airport.paxMin and queueMin must not pass paxMax and queueMax');
  check(air.cruiseFrom < air.cruiseTo && air.fountainFrom < air.fountainTo, 'each transfer window must end after it begins');
  check(air.cruiseTo <= 17.5 && air.fountainTo <= 20.5, 'the cruise leaves at 17:30 and the fountain show starts at 20:30: no transfer is offered after them');
  check(air.showTripMin < air.showTripMax, 'airport.showTripMin must be less than showTripMax');
  const sen = e.sentral, bus = fares.sentral;
  check(sen.paxMin <= sen.paxMax, 'sentral.paxMin must not pass paxMax');
  check(sen.tripMin < sen.tripMax && sen.parcelTripMin < sen.parcelTripMax, 'each Sentral trip range must run from short to long');
  check(bus.dawnFromHour < bus.dawnToHour, 'the dawn bus fares must end after they begin');
  check(bus.shuttle <= zones.zoneA, 'the airport shuttle from Kuching Sentral may not cost more than the airport queue\'s zone A fare');
  const tour = e.tour;
  check(tour.tripMin < tour.tripMax, 'tour.tripMin must be less than tripMax');
  check(tour.minView < tour.maxView && tour.maxView <= tour.maxViewFar, 'tour stops: minView < maxView <= maxViewFar');
  check(e.photo.smallSetBonus <= e.photo.setBonus, 'a night or rain set may not pay more than a set of landmarks');
  check(e.regulars.fromMinM < e.regulars.fromMaxM, 'regulars.fromMinM must be less than fromMaxM');
  check(Number.isInteger(e.regulars.deliveries) && Number.isInteger(e.regulars.days) && Number.isInteger(e.regulars.maxOpen), 'regulars.deliveries, days and maxOpen are whole numbers');
  check(Number.isInteger(e.rental.maxListed), 'rental.maxListed is a whole number');
  check(Math.max(...Object.values(e.dealer.car)) === 1 && Math.max(...Object.values(e.dealer.moto)) === 1, 'every dealer must stock at least one kind (a share of 1 in dealer.car and dealer.moto)');
  return e;
}

const ECONOMY = parseEconomy(raw);

/** The tuning file as night 2's game reads it: its `night2` numbers in place of the economy's own. */
export function night2Of(e: Economy): Economy {
  const n = e.night2;
  return Object.freeze({ ...e, fares: Object.freeze({ ...e.fares, ...n.fares }), tips: Object.freeze({ ...e.tips, ...n.tips }), repair: Object.freeze({ ...e.repair, ...n.repair }) });
}
const NIGHT2 = night2Of(ECONOMY);

/** On a page with `?econ=0`: night 2's game. (Without a page, as in the unit tests and tools, the economy's own numbers.) */
function night2Game(): boolean {
  const loc = (globalThis as { location?: { search?: unknown } }).location;
  return typeof loc?.search === 'string' && !getFlags().econ;
}

/** One section of the tuning file: `tuning('fares').taxi.perKm`. With `?econ=0`, night 2's fares, tips and repairs. */
export function tuning<K extends keyof Economy>(section: K): Economy[K] {
  return (night2Game() ? NIGHT2 : ECONOMY)[section];
}
