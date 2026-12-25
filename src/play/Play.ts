// N1-M7: the play loop. Money, jobs, the vehicles standing parked for the player to take, what happens when the driven
// vehicle hits something, the horn, the phone and saved progress. The pure parts (jobs, parking places, box tests,
// the saved value) live beside this file and are unit-tested; this is the glue to the game.
// Flag `m7` (on by default; `?m7=0` = the N1-M6 game: one car, nothing to earn, nothing collides with the traffic).
// E0, flag `econ` (on by default): progress is saved as version 2 (save2.ts) with a ledger shown by the phone's Wallet,
// and the player starts where they last stood. `?econ=0` plays and saves as N1-M7 did (save.ts).
// E1a, flag `services` (off with `?econ=0`): the places to spend on (services.json) as minimap icons near the player,
// and "Find the nearest..." on the phone, which sets a GPS route to the nearest of a kind by road.
// E1b, flag `hire` (off with `?econ=0`): the vehicles parked by the rule are for hire (hire.ts): taking one pays the
// unlock fee, a meter runs while it is driven and stops when the player gets out; the player's own vehicles are free.
// E2a, flag `fuel` (off with `?econ=0`): every vehicle has its own tank (fuel.ts), emptied by the distance driven; an
// empty tank crawls; stopped on a petrol station's forecourt (services.json) the tank is filled for its price (U, or the
// Fill up button); the phone can have a can brought, dearer, after a short wait in real seconds.
// E2b, flags `workshops` and `paint` (off with `?econ=0`): stopped in a mapped workshop's bay, the vehicle is repaired at the
// plan's price, and an owned one upgraded (VEHICLE_SPECS multipliers) and painted (workshopDesk.ts, workshop.ts); away from
// one, the phone's mobile mechanic repairs it, dearer, after a wait in real seconds.
import * as THREE from 'three';
import type { WorldManager } from '../world/WorldManager.ts';
import type { StreetCar } from '../world/streetCars.ts';
import type { PlayerController } from '../player/PlayerController.ts';
import type { Minimap } from '../ui/Minimap.ts';
import type { Life } from '../life/Life.ts';
import type { JobPlayer } from '../life/jobPeople.ts';
import type { Landmark } from '../world/types.ts';
import { CHUNK_SIZE, DATA_ROOT } from '../world/config.ts';
import { withDataVersion } from '../version.ts';
import { worldToGeo } from '../world/GeoProjection.ts';
import { loadRouteGraph, isStoppingEdge, formatDistance } from '../ui/Router.ts';
import type { RouteGraph } from '../ui/Router.ts';
import { nearestDrivable } from '../vehicle/RoadQuery.ts';
import { ENTER_RANGE, KIND_NAME, KIND_WORD } from '../vehicle/Driving.ts';
import type { Driving } from '../vehicle/Driving.ts';
import type { DriveKind } from '../vehicle/VehiclePhysics.ts';
import { CAR_START, DRIVE_KINDS } from '../vehicle/VehiclePhysics.ts';
import { KIND, SIZE, rng } from '../life/traffic.ts';
import type { Obstacle, Vehicle } from '../life/traffic.ts';
import { PAINTS, TAXI_PAINT } from '../life/LifeRender.ts';
import type { ParkedDraw } from '../life/LifeRender.ts';
import { Phone } from '../ui/Phone.ts';
import { begin, cancel, respond } from './adventure.ts';
import { whichCat } from './whichCat.ts';
import { parseChallenge } from './challenge.ts';
import { adventureView } from '../ui/AdventureView.ts';
import { CAT_COLUMN } from '../world/district/padungan.ts';
import { whichCatStop } from './whichCatStops.ts';
import { canStamp, collectStamp, recordObservation, stamps } from './passport.ts';
import { foldLine } from './streetVerse.ts';
import { availableEncounters, encounters, meet, questionActions } from './encounters.ts';
import { beginStop, scoreStop, type StopRun } from './precisionStop.ts';
import { CHINA } from '../v5/geo.ts';
import { dailyStops, malaysiaDay, visitDaily } from './daily.ts';
import { plateOrders, pullProof } from './studio.ts';
import { careerProfile, finishes } from './profile.ts';
import { tuning } from './economy.ts';
import { collectStudy, lightAt, studies } from './lightStudy.ts';
import { echoes, echoScore } from './streetEcho.ts';
import type { OfferView, PhoneStatus } from '../ui/Phone.ts';
import { Sfx } from './Sfx.ts';
import { boxOverlap, closingSpeed, damageFrom, repairCost } from './crash.ts';
import type { Box } from './crash.ts';
import { DRIVE_TO_KIND, candidates, fits, parkingSpots } from './parked.ts';
import type { Pose, Stand } from './parked.ts';
import { arrive, arrived, claimStarter, fareFor, formatRM, goalOf, LANE_ALONG, makeOffers, passengers, parTime, sen, startJob, starterOpen } from './missions.ts';
import type { Job, JobKind, Offer, Payout } from './missions.ts';
import { bonusText, harshBrake, isClean, levelBonus, levelOf, levelOffer, nextRating, nextStreak, rated, shortOnly, starsText, surgeCap, toNextLevel } from './rating.ts';
import type { BrakeSample } from './rating.ts';
import { describeSite, isPublicLandmark, setPlaceWords, sitesOf } from './sites.ts';
import { PlaceWords } from './placeWords.ts';
import type { JobsFile, Site } from './sites.ts';
import { loadSave, writeSave } from './save.ts';
import type { SavedVehicle } from './save.ts';
import { currentVehicle, freshSave2, loadProgress, migrateV1, setCurrentVehicle, toV1, writeSave2 } from './save2.ts';
import type { Hire, Owned, Save2, Walker } from './save2.ts';
import { borrowable, borrowedKind, borrowTip, canTip } from './borrow.ts';
import { CALL, chooseSpot, kerbPoses, ruleSpots } from './callCar.ts';
import { buyHired, buyPrice, fleetFull, hirePurchasePrice } from './ownership.ts';
import { WorkshopDesk } from './workshopDesk.ts';
import { DealerDesk } from './dealerDesk.ts';
import { AirportDesk } from './airportDesk.ts';
import { DEADLINE_WORD, KERB, TRANSFER_TITLE, clockLeft, hasBoot, onDepartureDeck, passengerOffer, secondsLeft, transferOffers } from './airport.ts';
import type { Flight } from './airport.ts';
import { SentralDesk } from './sentralDesk.ts';
import { HOME_GROUPS, PARCELS, RANK, parcelOffer, requestOffer } from './sentral.ts';
import { PhotoDesk } from './photoDesk.ts';
import { buyAtDealer, whereLine } from './dealer.ts';
import { HomeDesk } from './homeDesk.ts';
import { holdStop, nextStop, sightsOf, skipStop, tourMost, tourOffers } from './tour.ts';
import type { Sight } from './tour.ts';
import { ridesDone, stopToast, tourStep, tourView } from './tourDesk.ts';
import type { TourView } from './tourDesk.ts';
// (E7: time trials on closed courses)
import { TrialsDesk } from './trialsDesk.ts';
import { FerryDesk } from './ferryDesk.ts';
import { EventsDesk } from './eventsDesk.ts';
import { countsForRegulars, durianOffer, durianSeason, fruitSellers } from './durian.ts';
import { pageCalendar } from '../world/icons/calendar.ts';
import { RegularsDesk } from './regularsDesk.ts';
import { FinesDesk } from './finesDesk.ts';
import { canRentOut, payRentals, rentOut, rentPerDay, RENT_OUT_WHY, takeBack } from './rental.ts';
import { bringFee, bringHome, fitsHome, freePlaces, homePlaceOf, newDay, parkingOf, sleepFrom, takeHome, tierOf } from './home.ts';
import { STOCK } from './workshop.ts';
import type { Part, Upgrades } from './workshop.ts';
import { burn, canOrder, canPrice, canSeconds, fillCost, fillUp, forecourtAt, foundTank, fuelLevel, fuelText, kmLeft, pourCan, STOPPED_TO_FILL } from './fuel.ts';
import { canHire, hirePrice, meterOwed, meterView, perMinute, unlockFee } from './hire.ts';
import { emptyLedger, incomeRows, recordIncome, recordSpending, refundSpending, spendingRows, totalIncome, totalSpending } from './ledger.ts';
import type { IncomeCategory, LedgerRow, SpendCategory } from './ledger.ts';
import { getFlags } from '../flags.ts';
import { FINDABLE, SERVICE_KINDS, ServiceGrid, describeService, nearestByRoad, nearestStraight, parseServices } from './services.ts';
import type { ServiceGroup, ServicePlace, ServicePlaces } from './services.ts';
import { canCarry, surgeFor, surgeLabel, surgeOffer, surgeText } from './rides.ts';
import { districtOf, expressBlock, inOldTown, makeExpressOffers } from './express.ts';
import { cargoBlock, conditionAfter, conditionText, isDawn, makeCargoOffers } from './cargo.ts';
import { freightBlock, freightPlaces, makeFreightOffers } from './freight.ts';
import type { FreightFile, FreightPlaces } from './freight.ts';
import freightFile from './freightSites.json' with { type: 'json' };
import type { CargoPlaces } from './cargo.ts';
import { COURIER_TO, abandoned, courierBlock, dropPay, dropsDone, dropsLeft, handOver, makeCourierOffers, maxBonus, paidSoFar, roundTime, startRound } from './courier.ts';
import type { CourierPlaces } from './courier.ts';
import { PARCEL_COUNTERS } from './sentral.ts';
import type { CargoGroup } from './sites.ts';
import { HOT_WORD, burst, burstRequests, hotClock, hotOffers, hotStep, live, spotSite, spotsNear, takeRequest, timeLeft, tried } from './hotspots.ts';
import type { Burst, HotKind } from './hotspots.ts';

/** A vehicle standing parked: one placed by the rule (`key`), or one the player left behind (`owned`: their own). */
export interface Parked extends ParkedDraw {
  drive: DriveKind; key: string | null; chunk: string | null; owned?: string | null;
  /** Street cars: a borrowed vehicle the player left standing (they still have its keys: taking it again is free). */
  borrowed?: boolean;
  /** E2a: its tank, 0..1 (a vehicle placed by the rule: part full, fixed per place). */
  fuel: number;
  /** N3-M1 (`takecars`): a parked car of a hand-built street, drawn and walled with its street until it is taken. */
  street?: StreetCar;
}

/** Street cars: the kinds the Vehicles app lists as for sale (bought by hiring one and buying it), and what it says of each. */
const BUYABLE: readonly DriveKind[] = ['kapcai', 'hatch', 'saloon', 'taxi', 'pickup', 'suv'];
const KIND_DETAIL: Record<DriveKind, string> = {
  hatch: 'Small and easy to park', kapcai: 'Narrow and quick off the mark', taxi: 'Carries fare-paying passengers', pickup: 'Heavier road handling',
  saloon: 'Roomy and smooth on the highway', suv: 'Tall, sure-footed off the tarmac', lorry: 'Long and slow: carries freight from the yards',
};
/** E5a: what a dealer's screen says of each kind (the taxi is sold with its permit). */
const DEALER_DETAIL: Record<DriveKind, string> = { ...KIND_DETAIL, kapcai: 'Used, narrow and quick off the mark', taxi: 'With its permit: take taxi fares in it, no hire' };

/** Street cars: whether the minimap shows the parked vehicles near the player (default on). */
const MAP_CARS_KEY = 'k3d.mapCars';
function readMapCars(): boolean {
  try { return localStorage.getItem(MAP_CARS_KEY) !== '0'; } catch { return true; }
}

export interface PlayHost {
  world: WorldManager;
  player: PlayerController;
  driving: Driving;
  minimap: Minimap;
  life: Life | null;
  baseUrl: string;
  touch: boolean;
  toast(text: string, seconds?: number): void;
  /** True while the game is being played (started, not paused, no menu, map or OP mode). */
  playing(): boolean;
  /** Menus and panels that the phone must not cover. */
  canOpenPhone(): boolean;
  onPhone(open: boolean): void;
  openGps(): void;
  openMap(): void;
  pause(): void;
  prepare(o: THREE.Object3D): void;
  /** E6b: the game's camera (the phone camera frames what it sees). */
  camera?: THREE.Camera;
}

const JOB_ID = 'job-goal', TAXI_ID = 'job-taxi', SERVICE_ID = 'service-goal';
/** E7: the GPS target of a time trial's start or next checkpoint. */
const TRIAL_ID = 'trial-goal';
/** E1a: minimap icons are shown for places within this distance (m), at most NEAR_MAX of them, nearest first. */
const NEAR_R = 400, NEAR_MAX = 24;
/** E1a: "Find the nearest..." routes to at most this many of the nearest in a straight line, one a frame. */
const FIND_ROUTES = 6;
/** E1a: after services.json fails to load, the minimap's lookup asks for it again only after this many seconds. */
const SERVICES_RETRY = 30;
/** N3-M1: the job list waits at most this long for the places' mapped words (ms). */
const WORDS_WAIT = 1500;
/** N3-M1: so many characters of a place fit on one line of the phone's job card, upright. */
const CARD_LINE = 38;
const JOB_TITLE: Record<JobKind, string> = { delivery: 'Food delivery', taxi: 'Taxi fare', ride: 'E-hail ride', express: 'Kapcai express', cargo: 'Pickup cargo', airport: 'Airport fare', sentral: 'Bus passenger', courier: 'Courier round', tour: 'Tour', freight: 'Lorry freight' };
/** E3b: the harsh stop is measured over windows of at least this many game seconds (rating.ts `harshBrake`). */
const BRAKE_WINDOW = 0.2;
/** E3b: each kind's skill, as the toasts and the phone name it ("Ride level 2"). */
const SKILL_NAME: Record<JobKind, string> = { delivery: 'Delivery', taxi: 'Taxi', ride: 'Ride', express: 'Express', cargo: 'Cargo', airport: 'Airport', sentral: 'Sentral', courier: 'Courier', tour: 'Tour', freight: 'Freight' };
/** Parked vehicles become walls for the walking player within this distance; the driven vehicle tests boxes within `HIT`. */
const WALLS = 6, WALL_RANGE = 14, HIT = 9;
/** N3-M1: a hand-built street's parked car is offered from this close (m): nearer than the others, so that E in the five-foot way behind the row still opens the shop. */
const STREET_REACH = 1.5;
/** Street cars: a borrowed vehicle left standing is forgotten beyond this distance (m) from the player. */
const BORROWED_KEEP = 250;

export class Play {
  money = 0;
  job: Job | null = null;
  readonly parked: Parked[] = [];
  readonly sfx = new Sfx();
  readonly phone: Phone;
  /** Progress as last loaded or saved (`money` above is the wallet in play). */
  readonly book: Save2;
  /** Money in and out since the page was loaded. */
  readonly session = emptyLedger();
  /** Where a saved game stands the player at the start (null: the usual start). */
  readonly resume: Walker | null;
  private readonly econ = getFlags().econ;
  private readonly adventureOn = this.econ && getFlags().m5;
  private readonly sharedClues = parseChallenge(location.hash);
  private invited = false;
  private stopRun: StopRun | null = null;
  private stopMessage = '';
  private readonly stops: ReturnType<typeof stamps>;
  private lastStreetArea = '';
  private streetHints = new Set<string>();
  private atWrongCat = false;
  /** Offers last shown by the phone. */
  offersShown: Offer[] = [];
  /** Collisions that did damage, and the hardest blow (tests and diagnostics). */
  crashes = 0;
  hardest = 0;
  /** Jobs finished this session, with what each paid. */
  readonly paid: { kind: JobKind; total: number; tip: number; /** E4b: a load's condition at the drop-off */ condition?: number }[] = [];
  /** Street cars: vehicles called to the player this session, and traffic vehicles borrowed (tests). */
  called = 0;
  borrowed = 0;
  /** Street cars: a stopped traffic vehicle within reach whose driver E would ask to lend it (none while a parked one is in reach). */
  nearTraffic: Vehicle | null = null;
  /** The parked vehicle within reach of the walking player (E takes it), if any. */
  near: Parked | null = null;
  private host: PlayHost;
  private wallet: HTMLElement;
  private moneyEl: HTMLElement;
  private jobEl: HTMLElement;
  private beacon: THREE.Mesh;
  private beaconAt: { x: number; z: number } | null = null;
  /** The roadside point nearest the place the job is heading for (null: none within 160 m, or no job). */
  private goalStop: { x: number; z: number } | null = null;
  /** The job's GPS requests, one after another: the minimap drops a request made while one is still loading (E11b). */
  private routing: Promise<unknown> = Promise.resolve();
  private time = 0;
  private tick = 0;
  private scanned = new Map<string, number>();
  private taken = new Set<string>();
  /** N3-M1 (`takecars`): the hand-built streets' parked cars, as vehicles to take; not in `parked`: their street draws them and stops a vehicle. */
  readonly kerbCars: Parked[] = [];
  private streetSeen = -1;
  private mapDraw: Parked[] = [];
  private walled = 0;
  /** Which parked vehicle each wall `park0..` stands for (0 = none). */
  private wallIds: number[] = new Array(WALLS).fill(0);
  /** The chunk whose parking places are being tested, a few a frame. */
  private pending: { key: string; cx: number; cz: number; list: Stand[]; next: number; standing: Stand[]; made: Parked[] } | null = null;
  /** The list of parked vehicles changed: what is drawn must be worked out again now. */
  private stale = true;
  private nextParkedId = 1;
  private lastHit = -10;
  private lastThump = -1;
  private hornHeld = false;
  private hornKey = false;
  private hornTouch = false;
  private sites: Site[] | null = null;
  private graph: RouteGraph | null = null;
  private loading: Promise<void> | null = null;
  private rand = rng((Date.now() & 0x7fffffff) || 1);
  private nextOffer = 1;
  private wasDriving = false;
  private hinted = false;
  private obstacles: Obstacle[] = [];
  private shownMoney = '';
  private shownJob = '';
  private draw: Parked[] = [];
  private readonly servicesOn = getFlags().services;
  /** E1a: the places to spend on, once services.json has loaded (null before, and always with the flag off). */
  services: ServicePlaces | null = null;
  private serviceGrid: ServiceGrid | null = null;
  private servicesLoading: Promise<ServicePlaces> | null = null;
  private serviceAcc = 1;
  /** When (game time) the place data last failed to load: the 4 Hz lookup asks again only after SERVICES_RETRY s. */
  private servicesFailed = -Infinity;
  /** E1a: the places near the player (minimap icons), worked out four times a second. */
  readonly nearPlaces: ServicePlace[] = [];
  /** E1a: the place "Find the nearest..." last routed to. */
  serviceGoal: ServicePlace | null = null;
  private finding = false;
  private readonly hireOn = getFlags().hire;
  /** E3a: e-hail rides in any car (`?ride=0`: off). */
  private readonly rideOn = getFlags().ride;
  /** E4a: kapcai express runs in the old town (`?express=0`: off). */
  private readonly expressOn = getFlags().express;
  /** E4b: pickup cargo (`?cargo=0`: off). */
  private readonly cargoOn = getFlags().cargo;
  /** E3b: the passenger rating shapes offers; skill levels per kind; streaks (`?rating=0`: off, E3a's game). */
  private readonly ratingOn = getFlags().rating;
  /** E3b: the vehicle's last sample on a rated drop-off leg, for the harsh stop (game seconds). */
  private brake: (BrakeSample & { t: number }) | null = null;
  /** E3a: the job places that raise the ride surge as hotels (jobs.json `stay`), picked out once. */
  private hotels: Site[] | null = null;
  /** E4b: where cargo runs start and end (made on the first cargo offers, once the places have loaded). */
  private cargoPlaces: CargoPlaces | null = null;
  /** E14: lorry freight (`?freight=0`: off), and its places (src/play/freightSites.json), read on the first offers. */
  private readonly freightOn = getFlags().freight;
  private freightAt: FreightPlaces | null = null;
  // E6a: courier rounds (several drops in any order, each leg routed on its own). Needs services (the depots and homes)
  private readonly courierOn = getFlags().courier && getFlags().services;
  private courierPlaces: CourierPlaces | null = null;
  /** E6a: the roadside stop of each drop of the round in hand (any drop left is reached there), and the job they are of. */
  private dropStops: ({ x: number; z: number } | null)[] = [];
  private dropStopsOf: Job | null = null;
  /** E3c: e-hail hot spots (bus stops in a downpour, malls at closing time; `?hotspots=0`: off). Rides must be on. */
  private readonly hotOn = getFlags().hotspots && getFlags().ride;
  private readonly hotClock = hotClock();
  /** E3c: the bursts of ride requests on the phone now (at most one of each kind; tests read them). */
  bursts: Burst[] = [];
  private hotBusy = false;
  /** E3c: closing time came while another burst was being made: it is made next. */
  private closingDue = false;
  /** E1b: the hire price of each kind, as the take prompt shows it (worked out once, not every frame). */
  private readonly prices = Object.fromEntries(DRIVE_KINDS.map((k) => [k, hirePrice(k)])) as Record<DriveKind, string>;
  /** Street cars: what the take prompt says over the price ("Hire this saloon"), worked out once. */
  private readonly hireLabels = Object.fromEntries(DRIVE_KINDS.map((k) => [k, `Hire this ${KIND_WORD[k]}`])) as Record<DriveKind, string>;
  /** Street cars: the borrow prompt's words and price, worked out once. */
  private readonly borrowLabels = Object.fromEntries(DRIVE_KINDS.map((k) => [k, `Ask to borrow this ${KIND_WORD[k]}`])) as Record<DriveKind, string>;
  private readonly borrowPrice = `${formatRM(borrowTip())} tip · no meter`;
  /** Street cars: the parked vehicles near the player are shown on the minimap (the Vehicles app turns it off; kept per browser). */
  private mapCars = readMapCars();
  /** E1b: what the meter of the hire in progress has run up so far (taken, or let go while the wallet was empty). */
  private meterTaken = 0;
  private meterAcc = 0;
  private meterDry = false;
  /** E1b: the player's own vehicles left standing somewhere in a saved game, put back once their ground has loaded. */
  private restore: Owned[] = [];
  // E2a: the tank (fuel.ts)
  private readonly fuelOn = getFlags().fuel;
  private fuelAcc = 0;
  /** The car's odometer when fuel was last burnt. */
  private odoSeen = 0;
  /** The forecourt the vehicle in use stands stopped on (checked four times a second), or null. */
  pumps: ServicePlace | null = null;
  private pumpsSaid: ServicePlace | null = null;
  /** Real seconds of play until the fuel can ordered by phone is poured in; 0: none on its way. */
  canLeft = 0;
  private fillBtn: HTMLButtonElement | null = null;
  // E2b: workshops (repairs, the mobile mechanic, upgrades) and paint
  private readonly workshopsOn = getFlags().workshops;
  readonly desk: WorkshopDesk | null = null;
  // E5a: the dealer (buying on a mapped dealer's forecourt, where each owned vehicle stands). Needs hire (the owned list
  // and its parked vehicles) and services (the mapped dealers)
  private readonly dealerOn = getFlags().dealer && getFlags().hire && getFlags().services;
  readonly dealer: DealerDesk | null = null;
  // E5b: a home (renting a room or a terrace house, rent by the game day, sleeping, starting at home, buying the house,
  // "bring it home"). Needs hire (the owned vehicles standing about) and services (the mapped flats and terraces)
  private readonly homeOn = getFlags().home && getFlags().hire && getFlags().services;
  readonly homeDesk: HomeDesk | null = null;
  // E11a: work at the airport (the Arrival Hall taxi queue, the arrivals board, deadline transfers). `airportJobs`, not
  // S3c's `airport` (the terminal's look)
  private readonly airportOn = getFlags().airportJobs;
  readonly airportDesk: AirportDesk | null = null;
  private airportSecond = -1;
  // E11b: work at Kuching Sentral (bus passengers to the tamans' homes, the airport shuttle, bus parcels). Needs services
  // (the homes)
  private readonly sentralOn = getFlags().sentral && getFlags().services;
  readonly sentralDesk: SentralDesk | null = null;
  private sentralHomes: Site[] | null = null;
  // E6c: the tour guide (a tourist from a hotel to three landmarks, a stop in view of each, and back)
  private readonly tourOn = getFlags().tour;
  private tourSights: Sight[] | null = null;
  /** Play time of the last step of a tour's stop (the hold is counted in real seconds between steps). */
  private tourClock = 0;
  // E6b: the photo hunt (the Camera app, its viewfinder, the photo check, the album). Needs the game's camera
  private readonly photoOn = getFlags().photo;
  readonly photoDesk: PhotoDesk | null = null;
  // E7: time trials on closed courses (the traffic keeps off a running course; the ghost of the best run)
  private readonly trialsOn = getFlags().trials;
  readonly trialsDesk: TrialsDesk | null = null;
  /** E9: the tambang river ferry (a boat moored at each mapped jetty; at the helm the car stays parked). */
  readonly ferry: FerryDesk | null = null;
  // E12a: the city's calendar (event surges, closed streets, Food Fair deliveries, crowd rides home); E12b: durian runs
  readonly eventsDesk: EventsDesk | null = null;
  private readonly durianOn = getFlags().durian;
  private durianSellers: Site[] | null = null;
  // E13: regulars: a place delivered to three times offers a contract (regulars.ts, regularsDesk.ts)
  private readonly regularsOn = getFlags().regulars && this.homeOn; // (E5b's game-day counter: no Home, no regulars)
  readonly regularsDesk: RegularsDesk | null = null;
  // E8a: fines: a red light or a one-way street run sends a summons, paid on the phone (fines.ts, finesDesk.ts)
  private readonly finesOn = getFlags().fines && this.homeOn; // (E5b's game-day counter: no Home, no fines)
  readonly finesDesk: FinesDesk | null = null;
  // E8b: renting out an owned vehicle at a car rental office (rental.ts); paid at each game day's start
  private readonly rentalOn = getFlags().rental && this.homeOn; // (E5b's game-day counter: no Home, no rental)
  /** The kinds of place on the minimap and the Find app (E8b: car rental offices with `rental` only). */
  private readonly findable: readonly ServiceGroup[] = this.rentalOn ? [...FINDABLE, 'car_rental'] : FINDABLE;
  /** E7: the list LifeRender draws as parked: `draw`, with the trial's ghost first while it is shown. */
  private lifeDraw: ParkedDraw[] = [];
  private trialAcc = 0;
  /** E5a: the mapped street (or old-town district) of a place, by 10 m cell: worked out once, when the owned list shows it. */
  private readonly placeNames = new Map<string, string>();
  private shownFill = '';
  private box: Box = { x: 0, z: 0, heading: 0, half: 1, hw: 1 };
  private other: Box = { x: 0, z: 0, heading: 0, half: 1, hw: 1 };

  constructor(host: PlayHost) {
    this.host = host;
    this.stops = stamps(host.world.manifest.spawn);
    // saved progress: money, jobs done, and the vehicle the player had (put back where it was left)
    if (this.econ) {
      const { save, migrated } = loadProgress();
      this.book = save;
      if (migrated) writeSave2(save);
    } else {
      const old = loadSave();
      this.book = old ? migrateV1(old) : freshSave2();
    }
    this.money = this.book.money;
    // (E5b: with a home, the game starts at its door)
    const home = this.homeOn ? this.book.home : null;
    this.resume = home ? { x: home.x, y: home.y, z: home.z, heading: home.heading } : this.econ ? this.book.walker : null;
    if (this.hireOn) {
      if (this.book.hire) this.meterTaken = meterOwed(this.book.hire.kind, this.book.hire.minutes);
      // (E8b: a vehicle rented out is the office's: it is not in the world)
      this.restore = this.book.owned.filter((o) => o.id !== this.book.using && o.rented === undefined);
    }
    const mine = currentVehicle(this.book);
    if (mine) {
      host.driving.setVehicle(mine.kind, mine.paint, mine.damage, mine.fuel, this.book.hire ? STOCK : this.upgradesOf(this.book.using));
      if (mine.at) host.driving.start = { ...mine.at };
    }

    // N3-M1: a saved vehicle may stand where a hand-built street's parked car was taken from: that car is left out
    const saved = [host.driving.start, ...this.book.owned.map((o) => (o.id === this.book.using ? null : o.at))].filter((a) => !!a);
    host.world.streetCars?.makeWay((c) => saved.some((a) => !!boxOverlap({ x: a.x, z: a.z, heading: a.heading, half: 1.8, hw: 0.7 }, c)));

    const hud = document.getElementById('hud')!;
    this.wallet = document.createElement('div');
    this.wallet.id = 'wallet';
    this.wallet.className = 'panel';
    this.wallet.setAttribute('aria-label', 'Money and job');
    this.moneyEl = document.createElement('b');
    this.moneyEl.id = 'wallet-money';
    this.jobEl = document.createElement('span');
    this.jobEl.id = 'wallet-job';
    this.wallet.append(this.moneyEl, this.jobEl);
    hud.append(this.wallet);
    if (this.fuelOn) {
      host.driving.useFuel();
      this.odoSeen = host.driving.car.odometer;
      // the pumps: a button while the vehicle stands on a forecourt (and the key U)
      const b = document.createElement('button');
      b.id = 'fuel-fill';
      b.type = 'button';
      b.className = 'panel hidden';
      b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); this.host.toast(this.fill(), 4); });
      hud.append(b);
      this.fillBtn = b;
      window.addEventListener('keydown', (e) => {
        if (e.code !== 'KeyU' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement | null)?.closest?.('input,textarea')) return;
        if (this.pumps && this.host.playing()) this.host.toast(this.fill(), 4);
      });
    }

    // E2b: the workshop bay and its button (O), the mobile mechanic
    if (this.workshopsOn || getFlags().paint) {
      this.desk = new WorkshopDesk({
        driving: host.driving, touch: host.touch, book: () => this.book, money: () => this.money,
        debit: (category, amount) => this.debit(category, amount), save: () => this.save(), toast: (t, sec) => host.toast(t, sec),
        playing: () => host.playing(),
        places: () => {
          if (!this.services && !this.servicesLoading && this.time - this.servicesFailed >= SERVICES_RETRY) void this.loadServices().catch(() => undefined);
          return this.services;
        },
        atPumps: () => this.shownFill !== '' && this.shownFill !== '?',
        refreshPhone: () => { if (this.phone.open) this.phone.refresh(); },
        openPhone: () => this.phone.openAt('workshop'),
      }, this.workshopsOn, getFlags().paint);
      this.desk.refund = (amount) => this.refund('repair', amount);
    }

    // E5a: the dealer's forecourt and its button (B)
    if (this.dealerOn) {
      this.dealer = new DealerDesk({
        driving: host.driving, touch: host.touch, book: () => this.book, money: () => this.money,
        summons: () => this.finesDesk?.owed() ?? 0,
        position: () => (host.driving.active ? host.driving.car : host.player.position),
        toast: (t, sec) => host.toast(t, sec), playing: () => host.playing(),
        places: () => {
          if (!this.services && !this.servicesLoading && this.time - this.servicesFailed >= SERVICES_RETRY) void this.loadServices().catch(() => undefined);
          return this.services;
        },
        busy: () => (this.shownFill !== '' && this.shownFill !== '?') || !!this.desk?.bay,
        refreshPhone: () => { if (this.phone.open) this.phone.refresh(); },
        openPhone: () => this.phone.openAt('dealer'),
        name: (kind) => KIND_NAME[kind], detail: (kind) => DEALER_DETAIL[kind],
      });
    }

    // E5b: the home: the door the player stands at, rent at midnight, owed rent
    if (this.homeOn) {
      this.homeDesk = new HomeDesk({
        driving: host.driving, touch: host.touch, book: () => this.book, money: () => this.money,
        position: () => (host.driving.active ? host.driving.car : host.player.position),
        pay: (amount) => this.debit('home', amount),
        toast: (t, sec) => host.toast(t, sec),
        places: () => {
          if (!this.services && !this.servicesLoading && this.time - this.servicesFailed >= SERVICES_RETRY) void this.loadServices().catch(() => undefined);
          return this.services;
        },
        refreshPhone: () => { if (this.phone.open) this.phone.refresh(); },
        hour: () => host.world.hour,
        clockRuns: () => host.world.timeMode === 'auto',
        busy: () => !!this.job,
        dayPassed: () => { const t = this.passDay(); if (t) host.toast(t, 5); },
      });
    }
    if (this.airportOn) {
      this.airportDesk = new AirportDesk({
        driving: host.driving,
        position: () => (host.driving.active ? host.driving.car : host.player.position),
        time: () => this.time, hour: () => host.world.hour, rand: () => this.rand(),
        busy: () => !!this.job, toast: (t, sec) => host.toast(t, sec),
        passenger: (f) => this.airportPassenger(f),
        boardTick: () => this.phone.boardTick(),
      });
    }
    if (this.sentralOn) {
      this.sentralDesk = new SentralDesk({
        driving: host.driving,
        position: () => (host.driving.active ? host.driving.car : host.player.position),
        time: () => this.time, hour: () => host.world.hour, rand: () => this.rand(),
        busy: () => !!this.job, toast: (t, sec) => host.toast(t, sec),
        homes: () => this.homesOf(),
        boardTick: () => this.phone.boardTick(),
        changed: () => this.phone.sentralChanged(),
      });
    }
    const cam = host.camera;
    if (this.photoOn && cam) {
      const eye = new THREE.Vector3(), dir = new THREE.Vector3();
      this.photoDesk = new PhotoDesk({
        landmarks: () => host.world.landmarks.landmarks,
        ground: (x, z) => host.world.height.sample(x, z),
        ray: (ox, oy, oz, dx, dy, dz) => host.world.collision.sightLine(ox, oy, oz, dx, dy, dz),
        view: () => { cam.getWorldPosition(eye); cam.getWorldDirection(dir); return { eye, dir }; },
        position: () => (host.driving.active ? host.driving.car : host.player.position),
        hour: () => host.world.hour, rain: () => host.world.weather.rain,
        album: () => this.book.album,
        credit: (amount) => this.credit('photo', amount),
        save: () => this.save(),
        canUse: () => host.canOpenPhone() && !this.phone.open,
        route: (t) => void host.minimap.routeTo(this.target(`photo-${t.id}`, t.name, t.x, t.z), host.driving.active ? 'drive' : 'walk'),
        touch: host.touch,
        toast: (t, sec) => host.toast(t, sec),
      });
    }

    if (this.trialsOn) {
      this.trialsDesk = new TrialsDesk({
        driving: host.driving,
        position: () => (host.driving.active ? host.driving.car : host.player.position),
        graph: () => this.graph ?? host.life?.traffic?.g ?? null,
        load: () => { void this.load().catch(() => undefined); },
        book: () => this.book, money: () => this.money,
        pay: (amount) => this.debit('trials', amount), win: (amount) => this.credit('trials', amount),
        save: () => this.save(), toast: (t, sec) => host.toast(t, sec),
        busy: () => !!this.job || !!this.stopRun || !!this.ferry?.active,
        closeRoads: (edges) => { const t = host.life?.traffic; if (!t) return; if (edges) t.close('trial', edges); else t.open('trial'); },
        mark: (at) => this.trialMark(at),
        route: (at) => this.trialRoute(at),
        changed: () => { this.showJob(); if (this.phone.open) this.phone.refresh(); },
      });
    }
    if (getFlags().ferry) {
      this.ferry = new FerryDesk({
        world: host.world, player: host.player, driving: host.driving, camera: host.camera as THREE.PerspectiveCamera,
        rand: () => this.rand(),
        paid: (amount) => { this.credit('ferry', amount); this.book.jobs.ferry++; this.sfx.cash(); this.save(); },
        toast: (t, sec) => host.toast(t, sec),
        mark: (at) => this.trialMark(at),
        changed: () => this.showJob(),
        busy: () => (this.job ? 'Finish or give up the job in hand first.' : this.trialsDesk?.run ? 'Finish or stop the time trial first.' : this.stopRun ? 'Finish the stopping practice first.' : ''),
        prepare: (o) => host.prepare(o),
      });
    }
    if (getFlags().events) {
      this.eventsDesk = new EventsDesk({
        hour: () => host.world.hour,
        graphs: () => [this.graph, host.life?.traffic?.g],
        traffic: () => host.life?.traffic,
        changed: () => { if (this.job) this.route(); },
        toast: (t, sec) => host.toast(t, sec),
      });
    }
    if (this.regularsOn) {
      this.regularsDesk = new RegularsDesk({
        book: () => this.book,
        toast: (t, sec) => host.toast(t, sec),
        credit: (amount) => this.credit('delivery', amount),
        sites: () => this.sites,
        road: (ax, az, bx, bz) => { const g = this.graph; return g ? g.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: (e) => isStoppingEdge(g, e) })?.length ?? null : null; },
        position: () => (host.driving.active ? host.driving.car : host.player.position),
        busy: () => (this.job ? 'Finish or give up the job in hand first.' : this.trialsDesk?.run ? 'Finish or stop the time trial first.' : ''),
        // (E12: a contract order to or from a running city event gets its surge, events.ts eventOrder)
        take: (o) => { const q = this.eventsDesk?.contractOrder(o) ?? o; this.accept(q); return this.job?.offer === q; },
        rand: () => this.rand(), taper: this.econ,
        refreshPhone: () => { if (this.phone.open) this.phone.refresh(); },
        save: () => { this.save(); },
      });
    }
    if (this.finesOn) {
      this.finesDesk = new FinesDesk({
        book: () => this.book,
        roads: () => { const t = host.life?.traffic; return t ? { roads: t.g, light: (n, e) => t.signalAt(n, e) } : null; },
        vehicle: () => { const d = host.driving; return d.active && d.placed ? { x: d.car.x, z: d.car.z, heading: d.car.heading, vf: d.car.vf } : null; },
        suspended: () => !!this.trialsDesk?.run,
        toast: (t, sec) => host.toast(t, sec),
        debit: (amount) => this.debit('fines', amount),
        refreshPhone: () => { if (this.phone.open) this.phone.refresh(); },
        save: () => { this.save(); },
      });
    }

    // the marker over the place a job is heading for (the same kind of material as the car's marker: no new program)
    this.beacon = new THREE.Mesh(
      new THREE.ConeGeometry(0.75, 1.7, 4).rotateX(Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x35d6c2, fog: false, depthTest: false, transparent: true, opacity: 0.92 }),
    );
    this.beacon.renderOrder = 50;
    this.beacon.visible = false;
    this.beacon.name = 'job-beacon';
    host.world.scene.add(this.beacon);

    this.phone = new Phone({
      apps: this.econ,
      soundBeat: pitch => this.sfx.streetTap(pitch),
      echoBest: place => this.book.trials['echo:'+place],
      finishEcho: (place,taps) => {
        const pattern = echoes.find(e => e.place===place);
        if (!pattern || !this.meeting().here(place)) return 'Return to the landmark to play.';
        const key = 'echo:'+place, previous = this.book.trials[key] ?? 0;
        const score = echoScore(pattern.gaps,taps);
        this.book.trials[key] = Math.max(score,previous);
        const first = previous<75 && score>=75;
        if (first) this.credit('tour',3);
        const saved = this.save();
        return score+'/100 · '+(score<75 ? 'Listen for the different pauses and try again.' : first ? 'Echo collected · +RM 3.' : 'Echo matched.')+(saved ? '' : ' Record held in this tab.');
      },
      plates: () => plateOrders(this.book.passport.stamps,this.book.photos),
      pullProof: (left,right,type) => {
        if (!this.meeting().here('bazaar')) return 'Visit the Main Bazaar studio counter.';
        const before = this.book.photos.length;
        const message = pullProof(this.book.passport.stamps,this.book.photos,left,right,type);
        return this.book.photos.length !== before && !this.save() ? message+' · Kept in this tab.' : message;
      },
      hasPrint: () => this.book.photos.includes('print:river'),
      buyPrint: () => {
        if (!this.meeting().here('bazaar')) return 'Visit the Main Bazaar studio counter.';
        if (this.book.photos.includes('print:river')) return 'River ink is already in your collection.';
        if (!this.debit('souvenirs',4)) return 'River ink costs RM 4.';
        this.book.photos.push('print:river');
        return this.save() ? 'River ink collected. Your observation postcards now carry the studio imprint.' : 'River ink collected in this tab.';
      },
      studies: () => studies(this.book.photos),
      light: () => lightAt(host.world.hour,host.world.weather.rain),
      observeLight: (id,choice) => {
        if (!this.meeting().here(id)) return 'Stand at the viewpoint to record it.';
        const result = collectStudy(this.book.photos,id,lightAt(host.world.hour,host.world.weather.rain),choice);
        if (!result.added) return 'This view is already in your collection.';
        const reward = result.first ? tuning('photo').landmark : 0;
        if (reward) this.credit('photo',reward);
        const saved = this.save();
        return 'View collected'+(reward ? ' · +RM '+reward : '')+(saved ? '.' : ' in this tab.');
      },
      fleet: () => ({
        owned:this.book.owned.map((o,i,all) => {
          // (two of one kind are told apart by their order: "Car", "Car 2")
          const same = all.slice(0,i).filter(q => q.kind === o.kind).length;
          const name = KIND_NAME[o.kind]+(same ? ' '+(same+1) : '');
          if (o.rented !== undefined) return { id:o.id, name, selected:false, where:undefined, home:null, rental:this.rentalRow(o, name) };
          return { id:o.id, name, selected:o.id===this.book.using, where:this.dealerOn || this.homeOn ? this.whereOwned(o) : undefined, home:this.homeRow(o), rental:this.rentalRow(o, name) };
        }),
        stock: this.hireOn ? BUYABLE.map(kind => ({ name:KIND_NAME[kind], price:buyPrice(kind), detail:KIND_DETAIL[kind] })) : [],
        kind:host.driving.kind, price:this.purchasePrice(), affordable:this.money >= (this.purchasePrice() ?? Infinity),
        full: fleetFull(this.book), dealer: this.dealerOn,
      }),
      mapCars: () => (this.hireOn ? this.mapCars : null),
      setMapCars: (on) => {
        this.mapCars = on;
        try { localStorage.setItem(MAP_CARS_KEY, on ? '1' : '0'); } catch { /* storage unavailable: this session only */ }
        this.stale = true;
      },
      callOwned: id => this.callOwned(id),
      rentOut: id => this.rentOutOwned(id),
      takeBack: id => this.takeBackOwned(id),
      buyDealer: (kind, price) => this.buyDealer(kind, price),
      payFines: (index, shown) => this.finesDesk?.pay(index, shown) ?? '',
      bringHome: (id, fee) => this.bringHome(id, fee),
      takeHome: (how, price) => this.takeHome(how, price),
      sleep: () => this.sleep(),
      goHome: () => this.goHome(),
      locateOwned: id => {
        const o = this.book.owned.find(v => v.id === id);
        if (!o || o.rented !== undefined) return;
        const p = this.book.using === id ? this.vehicleNow() : o.at ?? CAR_START;
        void host.minimap.routeTo(this.target('owned-'+id,KIND_NAME[o.kind],p.x,p.z),'walk');
      },
      buyHire: (expectedPrice,expectedKind) => {
        // street cars: ownership.ts decides; the money is taken once, and only when every check has passed
        if (this.movingCar()) return 'Stop your hired vehicle to buy it.';
        if (!this.hireOn) return 'Nothing on hire to buy.';
        const d = host.driving;
        // (the hire's place brought up to date first; with nothing on hire there is nothing to buy, and none is made)
        if (this.book.hire) setCurrentVehicle(this.book, null, this.vehicleNow());
        const r = buyHired(this.book, { price: expectedPrice, kind: expectedKind }, { kind: d.kind, paint: d.paint, damage: d.damage }, (price) => this.debit('vehicles', price));
        if (!r.ok) return r.reason === 'money' ? 'There is not enough in your wallet.' : r.reason === 'full' ? `You own ${tuning('vehicles').fleetMax} vehicles already: that is as many as you can keep.` : r.reason === 'nothing' ? 'Nothing on hire to buy.' : 'The price has changed: look again before buying.';
        this.phone.meterTick();
        return this.save() ? `${KIND_NAME[d.kind]} bought for ${formatRM(r.price)}. It is yours; the hire meter has stopped.` : 'Vehicle purchased in this tab. Storage unavailable.';
      },
      profile: () => ({
        career: careerProfile(this.book), finishes: finishes(this.book), paint:host.driving.paint, owned:!!this.book.using,
        days:Object.values(this.book.daily).filter(mask => mask===3).length, best:this.book.trials.precision,
      }),
      paint: id => {
        const finish = finishes(this.book).find(f => f.id === id && f.value >= f.target);
        if (!finish || !this.book.using || this.movingCar()) return 'Park your own vehicle to apply this finish.';
        const d = host.driving;
        d.setVehicle(d.kind,finish.paint,d.damage,d.fuel,d.upgrades);
        return this.save() ? finish.colour+' applied.' : 'Finish applied in this tab.';
      },
      daily: () => {
        const day = malaysiaDay(), mask = this.book.daily[day] ?? 0;
        return { day, joined:Object.hasOwn(this.book.daily,day), stops: dailyStops(day).map((id,i) => ({
          id, name:this.stops.find(p => p.id === id)!.name, done:!!(mask & (1<<i)), here:this.meeting().here(id),
        })) };
      },
      dailyVisit: (day,id) => {
        if (id === 'join' && day === malaysiaDay() && !Object.hasOwn(this.book.daily,day)) {
          this.book.daily[day] = 0;
          return this.save() ? 'Daily walk started.' : 'Daily walk started in this tab.';
        }
        if (!this.meeting().here(id)) return 'Stop at the landmark to check in.';
        const result = this.dailyStamp(day,id);
        if (!result.changed) return 'The daily page has been refreshed.';
        const saved = this.save();
        return (result.reward ? 'Both stops visited · +RM 4.' : 'Visit recorded.')+(saved ? '' : ' Progress held in this tab.');
      },
      precision: () => ({
        active: !!this.stopRun, ready: !this.job && host.driving.active && !!beginStop(host.driving.car,this.crashes),
        best: this.book.trials.precision, message: this.stopMessage,
      }),
      precisionAction: () => {
        if (this.stopRun) { this.endStop('Practice cancelled.'); return; }
        if (this.job || !host.driving.active) return;
        this.stopRun = beginStop(host.driving.car,this.crashes);
        if (!this.stopRun) return;
        const [x,z] = CHINA.toWorld(this.stopRun.mark,0);
        this.beaconAt = { x,z };
        this.beacon.visible = true;
        this.phone.toggle(false);
        host.toast('Jalan China practice · stop beneath the marker and hold for one second.',6);
      },
      encounters: () => this.streetRequests(),
      meet: (id, action) => {
        if (action === 'route') {
          const request = this.streetRequests().find(e => e.id === id);
          if (request) {
            const stop = this.stops.find(s => s.id === request.stop)!;
            void host.minimap.routeTo(this.target('encounter-goal',stop.name,stop.at.x,stop.at.z),host.driving.active ? 'drive' : 'walk');
          }
          return '';
        }
        const result = meet(this.book.encounters,id,action,this.meeting());
        if (result.changed && host.minimap.nav?.target.id === 'encounter-goal') host.minimap.clearRoute();
        if (result.reward) this.credit(id === 'visitor' || id === 'guide' ? 'tour' : id === 'proof' || id === 'second-look' ? 'stories' : 'courier',result.reward);
        if (result.changed && !this.save()) return result.message+' · Progress held in this tab.';
        return result.message;
      },
      adventure: () => this.adventureOn ? adventureView(this.book.adventure, this.movingCar(), this.sharedClues, location.href) : null,
      adventureAction: id => this.adventureAction(id),
      passport: () => {
        if (!this.adventureOn) return [];
        const { position, speed } = this.passportPose();
        return this.stops.map(s => ({
          ...s, distance: Math.round(Math.hypot(s.at.x-position.x,s.at.z-position.z)),
          nearby: canStamp(s, position, speed), collected: this.book.passport.stamps.includes(s.id),
          observed: this.book.passport.notes.includes(s.id),
        })).sort((a,b) => a.distance-b.distance);
      },
      passportAction: (id, action, answer) => this.passportAction(id, action, answer),
      verse: () => this.book.passport.verse,
      discardVerse: () => {
        this.book.passport.verse.draft = [];
        return this.save();
      },
      findVehicle: () => {
        const v = this.vehicleNow();
        void this.host.minimap.routeTo(this.target('parked-vehicle', KIND_NAME[v.kind], v.x, v.z), 'walk');
      },
      canOpen: () => host.canOpenPhone(),
      onOpenChange: (open) => host.onPhone(open),
      status: () => this.status(),
      offers: (kind) => this.offers(kind).then((list) => list.map((o) => this.view(o))),
      accept: (id,soup) => { const o = this.offersShown.find((q) => q.id === id); if (o) this.accept(soup && !o.via && this.econ && o.kind === 'delivery' ? {...o,soup:true} : o); },
      cancelJob: () => this.cancelJob(),
      showRoute: () => this.route(),
      findTaxi: () => this.findTaxi(),
      findKapcai: () => this.findTaxi('kapcai'),
      findPickup: () => this.findTaxi('pickup'),
      toKerb: () => this.toKerb(),
      toSentral: () => this.toSentral(),
      courierNext: (i) => this.courierNext(i),
      skipStop: () => this.skipTourStop(),
      camera: () => this.photoDesk?.view() ?? null,
      openCamera: () => this.photoDesk?.open(),
      routePhoto: (id) => this.photoDesk?.routeTo(id),
      touch: host.touch,
      trialStart: (id) => this.trialsDesk?.start(id) ?? '',
      trialStop: () => this.trialsDesk?.stop() ?? '',
      toTrial: (id) => this.trialsDesk?.toStart(id),
      regularsAccept: () => this.regularsDesk?.accept() ?? '',
      regularsDecline: () => this.regularsDesk?.decline() ?? '',
      regularsTake: (id) => this.regularsDesk?.take(id) ?? '',
      places: this.servicesOn,
      placeKinds: () => this.placeKinds(),
      findNearest: (group) => this.findNearest(group as ServiceGroup),
      repair: () => this.repair(),
      repairHere: () => this.desk?.repairHere() ?? '',
      callMechanic: () => this.desk?.callMechanic() ?? '',
      upgrade: (part, price) => this.desk?.upgrade(part as Part, price) ?? '',
      repaint: (hex) => this.desk?.repaint(hex) ?? '',
      fillUp: () => this.fill(),
      orderCan: () => this.orderCan(),
      save: () => this.save(),
      openGps: () => host.openGps(),
      openMap: () => host.openMap(),
      pause: () => host.pause(),
    });

    // the horn: H while driving (and the HORN button on touch)
    window.addEventListener('keydown', (e) => { if (e.code === 'KeyH' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) this.hornKey = true; });
    window.addEventListener('keyup', (e) => { if (e.code === 'KeyH') this.hornKey = false; });
    window.addEventListener('blur', () => { this.hornKey = this.hornTouch = false; });
    const hornBtn = document.getElementById('btn-horn');
    if (hornBtn) {
      const opts = { passive: false } as AddEventListenerOptions;
      hornBtn.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); this.hornTouch = true; }, opts);
      const up = (e: Event) => { e.preventDefault(); this.hornTouch = false; };
      hornBtn.addEventListener('touchend', up, opts);
      hornBtn.addEventListener('touchcancel', up, opts);
      hornBtn.addEventListener('mousedown', () => { this.hornTouch = true; });
      window.addEventListener('mouseup', () => { this.hornTouch = false; });
    }
    // getting out: a place inside a parked vehicle's outline is not free (their walls are down while driving)
    host.driving.spotTaken = (x, z) => this.draw.some((q) => this.reach(q, x, z) < 0.45);
    this.job = this.book.activeJob;
    // (N3-M1: the regulars' places in words, for the notes of a new day)
    const reg = this.book.regulars, kept = reg ? [...reg.open, ...(reg.offer ? [reg.offer] : [])].flatMap((c) => [c.place, c.from]) : [];
    if (kept.length) void this.wordsFor(kept);
    if (this.job) void this.load().then(() => { if (this.job) this.route(); })
      .catch(() => host.toast('Job restored. Open Jobs to retry directions.',4));
    this.showMoney();
    this.showJob();
    if (this.servicesOn) host.minimap.services = { near: this.nearPlaces, goal: null, goalId: SERVICE_ID };
    // (the place the player stands is worth keeping: with the economy, a page that is hidden, left or reloaded saves.
    // Only as it goes out of sight: closing a tab that was already hidden writes nothing, so an old tab cannot put its
    // progress over a newer one's.)
    if (this.econ) document.addEventListener('visibilitychange', () => { if (document.hidden && this.time > 0) this.save(); });
  }

  /** Totals shown by tests and the phone. */
  get stats(): { delivery: number; taxi: number; ride: number; express: number; cargo: number; airport: number; sentral: number; courier: number; tour: number; ferry: number; freight: number; earned: number } {
    return { delivery: this.book.jobs.delivery, taxi: this.book.jobs.taxi, ride: this.book.jobs.ride, express: this.book.jobs.express, cargo: this.book.jobs.cargo, airport: this.book.jobs.airport, sentral: this.book.jobs.sentral, courier: this.book.jobs.courier, tour: this.book.jobs.tour, ferry: this.book.jobs.ferry, freight: this.book.jobs.freight, earned: this.book.earned };
  }

  /** Money in, entered in both ledgers. */
  credit(category: IncomeCategory, amount: number): void {
    this.money = sen(this.money + amount);
    this.book.earned = sen(this.book.earned + amount);
    recordIncome(this.book.ledger, category, amount);
    recordIncome(this.session, category, amount);
    this.showMoney(true);
  }

  /** Money out, entered in both ledgers. False (and nothing taken) when there is not enough. */
  debit(category: SpendCategory, amount: number, flash = true): boolean {
    if (!(amount > 0) || this.money < amount) return false;
    this.money = sen(this.money - amount);
    this.book.spent = sen(this.book.spent + amount);
    recordSpending(this.book.ledger, category, amount);
    recordSpending(this.session, category, amount);
    this.showMoney(flash);
    return true;
  }

  /** The player's vehicle as it stands (before its area has loaded: where it was saved, or where it starts). */
  private vehicleNow(): SavedVehicle & { fuel: number } {
    const d = this.host.driving, at = d.placed ? d.car : d.start;
    return { kind: d.kind, x: at.x, z: at.z, heading: at.heading, damage: d.damage, paint: d.paint, fuel: d.fuel };
  }

  /** Where a saved game should stand the player: here on foot, or beside the vehicle being driven. */
  private walkerNow(): Walker | null {
    const { player, driving, world } = this.host;
    // (E9: at a tambang's helm, ashore at the nearest jetty)
    if (this.ferry?.active) return this.ferry.ashore();
    if (!driving.active) { const p = player.position; return { x: p.x, y: p.y, z: p.z, heading: player.heading }; }
    const spot = driving.besideSpot(), car = driving.car;
    if (!spot) return null;
    return { x: spot[0], y: world.collision.groundAt(spot[0], spot[1], car.y + 0.6).h, z: spot[1], heading: Math.atan2(car.x - spot[0], car.z - spot[1]) };
  }

  /** After the first click: audio may start. */
  unlock(): void {
    this.sfx.unlock();
  }

  private heard(v: Vehicle): void {
    const p = this.host.player.position;
    this.sfx.honk(Math.hypot(v.x - p.x, v.z - p.z), v.kind === KIND.kapcai);
  }

  /** The same job offers for the same seed and place (tests). */
  seed(n: number): void {
    this.rand = rng(n);
  }

  // ---- parked vehicles --------------------------------------------------------------------------------------------

  private get budget(): number { return this.host.life?.active ? this.host.life.budget.parked : 0; }

  /** Is a vehicle of `kind` at `p` clear of walls, water, other carriageways and steep or roofed ground? */
  private clear(p: Pose, kind: DriveKind): boolean {
    const { world } = this.host, c = world.collision, size = SIZE[DRIVE_TO_KIND[kind]];
    const fx = Math.sin(p.heading), fz = Math.cos(p.heading), a = size.half, b = size.hw;
    const h = world.height.sample(p.x, p.z);
    const dataAt = (cx: number, cz: number) => world.chunks.dataAt(cx, cz);
    for (const [u, v] of [[0, 0], [a, 0], [-a, 0], [a, b], [a, -b], [-a, -b], [-a, b]]) {
      const x = p.x + fx * u + fz * v, z = p.z + fz * u - fx * v;
      if (!c.isLoaded(x, z) || c.inWater(x, z)) return false;
      const g = c.groundAt(x, z, h + 0.6);
      if (g.deck || Math.abs(g.h - h) > 0.35) return false;
      if (c.insideBuilding(x, z, h + 0.3, false)) return false;
      if (v === 0) {
        const r = nearestDrivable(dataAt, x, z, 0, 9);
        if (r && r.dist < r.width / 2 - 0.05) return false;
      }
    }
    return !c.boxContact(p.x, p.z, fx, fz, a + 0.35, b + 0.2, h);
  }

  /** Work out the vehicles of one more chunk near the player, and forget those of chunks that were unloaded. */
  private scan(px: number, pz: number): void {
    const { world } = this.host, c = world.collision;
    const cx0 = Math.floor(px / CHUNK_SIZE), cz0 = Math.floor(pz / CHUNK_SIZE);
    for (const key of this.scanned.keys()) {
      const [cx, cz] = key.split('_').map(Number);
      if (world.chunks.dataAt(cx, cz)) continue;
      this.scanned.delete(key);
      for (let i = this.parked.length - 1; i >= 0; i--) if (this.parked[i].chunk === key) this.parked.splice(i, 1);
      this.stale = true;
    }
    let best: [number, number] | null = null, bd = Infinity;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const cx = cx0 + dx, cz = cz0 + dz, key = `${cx}_${cz}`;
      if (this.scanned.has(key) || !world.chunks.dataAt(cx, cz)) continue;
      // (walls of the neighbours must be known too: a vehicle near the chunk's edge is tested against them)
      const x0 = cx * CHUNK_SIZE, z0 = cz * CHUNK_SIZE;
      let ready = world.chunks.isReady(x0 + CHUNK_SIZE / 2, z0 + CHUNK_SIZE / 2);
      for (const [ox, oz] of [[-6, -6], [CHUNK_SIZE + 6, -6], [-6, CHUNK_SIZE + 6], [CHUNK_SIZE + 6, CHUNK_SIZE + 6]]) {
        const nx = Math.floor((x0 + ox) / CHUNK_SIZE), nz = Math.floor((z0 + oz) / CHUNK_SIZE);
        if (world.manifest.chunks.includes(`${nx}_${nz}`) && !c.isLoaded(x0 + ox, z0 + oz)) ready = false;
      }
      if (!ready) continue;
      const d = Math.hypot(x0 + CHUNK_SIZE / 2 - px, z0 + CHUNK_SIZE / 2 - pz);
      if (d < bd) { bd = d; best = [cx, cz]; }
    }
    if (!best) return;
    const [cx, cz] = best, key = `${cx}_${cz}`, data = world.chunks.dataAt(cx, cz)!;
    // the places are tested a few a frame (`settleSome`): testing a whole chunk at once is a long frame on a phone
    this.scanned.set(key, 0);
    this.pending = { key, cx, cz, list: candidates(parkingSpots(data, PAINTS.length), cx, cz), next: 0, standing: [], made: [] };
  }

  /** Test the next few candidate places of the chunk being worked out; when all are done its vehicles appear. */
  private settleSome(max: number): void {
    const job = this.pending;
    if (!job) return;
    if (!this.host.world.chunks.dataAt(job.cx, job.cz)) { this.pending = null; this.scanned.delete(job.key); return; }
    const deadline = performance.now() + 1.5;
    for (let n = 0; n < max && job.next < job.list.length; n++) {
      if (n > 0 && performance.now() >= deadline) break;
      const c = job.list[job.next++];
      if (fits(job.standing, c) && this.clear(c, c.kind)) {
        job.standing.push(c);
        if (!this.taken.has(c.key)) {
          job.made.push(this.make(c.kind, c.kind === 'taxi' ? TAXI_PAINT : PAINTS[(c.tint * 5 + 1) % PAINTS.length], 0, c.x, c.z, c.heading, c.key, job.key));
        }
      }
    }
    if (job.next < job.list.length) return;
    this.pending = null;
    const car = this.host.driving;
    let n = 0;
    for (const p of job.made) {
      if (p.key && this.taken.has(p.key)) continue;
      if (this.streetGone(p)) continue;
      // (not on top of the player's own vehicle, wherever that stands, nor of one the player left standing)
      if (car.placed && Math.hypot(p.x - car.car.x, p.z - car.car.z) < 6) continue;
      if (this.hireOn && this.parked.some((q) => !q.key && Math.hypot(p.x - q.x, p.z - q.z) < 6)) continue;
      this.parked.push(p);
      n++;
    }
    this.scanned.set(job.key, n);
    this.stale = true;
  }

  private make(drive: DriveKind, paint: number, damage: number, x: number, z: number, heading: number, key: string | null, chunk: string | null, at?: number): Parked {
    // (`at`: the height it stands at, for a vehicle left on a bridge deck; otherwise it stands on the ground)
    const c = this.host.world.collision, h = at ?? this.host.world.height.sample(x, z);
    const y = c.isLoaded(x, z) ? c.groundAt(x, z, h + 0.6).h : h;
    const fx = Math.sin(heading) * 1.2, fz = Math.cos(heading) * 1.2;
    const pitch = c.isLoaded(x + fx, z + fz) && c.isLoaded(x - fx, z - fz) ? Math.atan2(c.groundAt(x + fx, z + fz, y + 0.8).h - c.groundAt(x - fx, z - fz, y + 0.8).h, 2.4) : 0;
    // (E2a: a vehicle placed by the rule is part full, the same at the same place; callers set the tank of any other)
    return { id: this.nextParkedId++, kind: DRIVE_TO_KIND[drive], drive, x, y: y + 0.03, z, heading, pitch, paint, damage, key, chunk, fuel: key ? foundTank(key) : 1 };
  }

  /** N3-M1: follow the list of the hand-built streets' parked cars (src/world/streetCars.ts). */
  private syncStreet(): void {
    const cars = this.host.world.streetCars;
    if (!cars || cars.version === this.streetSeen) return;
    this.streetSeen = cars.version;
    const had = new Map(this.kerbCars.map((p) => [p.key, p]));
    this.kerbCars.length = 0;
    for (const c of cars.list) {
      this.kerbCars.push(had.get(c.key) ?? { id: this.nextParkedId++, kind: DRIVE_TO_KIND[c.drive], drive: c.drive, x: c.x, y: c.y, z: c.z, heading: c.heading, pitch: 0, paint: c.paint, damage: 0, key: c.key, chunk: null, fuel: foundTank(c.key), street: c });
    }
  }

  /** N3-M1: true where a hand-built street's parked car stood that has been taken (nothing else appears in its place). */
  private streetGone(p: { x: number; z: number; heading: number; kind: number }): boolean {
    const cars = this.host.world.streetCars;
    if (!cars?.taken.size) return false;
    const me = { x: p.x, z: p.z, heading: p.heading, half: SIZE[p.kind].half, hw: SIZE[p.kind].hw };
    for (const c of cars.taken.values()) if (boxOverlap(me, c)) return true;
    return false;
  }

  /** Distance from a point to a parked vehicle's outline (0 inside). */
  private reach(p: { x: number; z: number; heading: number; kind: number }, x: number, z: number): number {
    const s = Math.sin(p.heading), c = Math.cos(p.heading), size = SIZE[p.kind];
    const dx = x - p.x, dz = z - p.z;
    return Math.hypot(Math.max(0, Math.abs(dx * s + dz * c) - size.half), Math.max(0, Math.abs(dx * c - dz * s) - size.hw));
  }

  /** True when E would take a parked vehicle (the player's own vehicle, when in reach too, comes first). */
  canTake(): boolean {
    return (!!this.near || !!this.nearTraffic) && !this.host.driving.active;
  }

  /**
   * The player takes the parked vehicle within reach: it becomes the player's vehicle where it stands, and the vehicle
   * the player had until now stays behind, parked, where it was left. The caller then gets in (Driving.enter).
   */
  take(): boolean {
    const p = this.near, d = this.host.driving;
    if (!p && this.nearTraffic && !d.active) return this.borrow(this.nearTraffic);
    if (!p || d.active) return false;
    const i = p.street ? this.kerbCars.indexOf(p) : this.parked.indexOf(p);
    if (i < 0) return false;
    // E1b: a vehicle that is not the player's own is hired: the unlock fee first, or it stays where it is
    // (street cars: a borrowed vehicle the player left standing is still lent to them: free again)
    const hired = this.hireOn && !p.owned && !p.borrowed, wasHire = this.hireOn ? this.book.hire : null;
    if (hired && !canHire(this.money, p.drive)) {
      this.host.toast(`Hiring this ${KIND_WORD[p.drive]} costs ${formatRM(unlockFee(p.drive))}; you have ${formatRM(this.money)}. Earn it with a delivery first (the phone).`, 4);
      return false;
    }
    if (p.street) { this.kerbCars.splice(i, 1); this.host.world.streetCars?.take(p.street); } else this.parked.splice(i, 1);
    if (p.key) this.taken.add(p.key);
    this.leaveBehind();
    d.setVehicle(p.drive, p.paint, p.damage, p.fuel, this.upgradesOf(p.owned));
    if (this.desk) this.desk.serial++;
    d.adopt(p.x, p.z, p.heading);
    setCurrentVehicle(this.book, p.owned ?? null, this.vehicleNow());
    if (p.borrowed && this.book.hire) this.book.hire.borrowed = true;
    if (hired && this.book.hire) {
      const fee = unlockFee(p.drive), bike = p.drive === 'kapcai';
      this.debit('hire', fee);
      this.book.hire.minutes = 0;
      this.meterTaken = 0;
      this.meterAcc = 0;
      this.meterDry = false;
      this.host.toast(`${KIND_NAME[p.drive]} hired for ${formatRM(fee)}. The meter runs at ${formatRM(perMinute(p.drive))} a minute while you ${bike ? 'ride' : 'drive'} it, and stops when you get ${bike ? 'off' : 'out'}.`, 4.5);
    } else if (p.borrowed) this.host.toast(`Back in the borrowed ${KIND_WORD[p.drive]}: still no meter.`, 3);
    else if (wasHire && !this.book.hire) this.host.toast(`The ${KIND_WORD[wasHire.kind]}'s hire has ended. Your own ${KIND_WORD[p.drive]} costs nothing.`, 3);
    this.near = null;
    this.clearWalls();
    // (the taken vehicle must not be drawn as a parked one for another frame, under the player's own model)
    this.stale = true;
    const at = this.draw.indexOf(p);
    if (at >= 0) this.draw.splice(at, 1);
    return true;
  }

  /**
   * Street cars, step 3: bring one of the player's own vehicles to a safe kerb near them (callCar.ts). Free. On foot
   * only; the vehicle moves only to a place that passed every test, so with none it stays where it was. Returns what
   * the phone says.
   */
  callOwned(id: string): string {
    const d = this.host.driving, o = this.book.owned.find((v) => v.id === id);
    if (!this.hireOn || !o) return 'That vehicle is not yours.';
    if (o.rented !== undefined) return `Your ${KIND_WORD[o.kind]} is rented out: take it back first.`;
    if (d.active) return 'Get out first, then call your vehicle.';
    const { world, player } = this.host, p = player.position, c = world.collision;
    if (!c.isLoaded(p.x, p.z)) return 'Wait for the street to load, then try again.';
    const using = id === this.book.using;
    const now = using ? (d.placed ? d.car : null) : this.parked.find((q) => q.owned === id) ?? null;
    if (now && Math.hypot(now.x - p.x, now.z - p.z) <= CALL.max * 0.5) return `Your ${KIND_WORD[o.kind]} is already close by.`;
    const spot = this.kerbSpot(p.x, p.z, o.kind, id);
    if (!spot) return `No safe kerb near here for your ${KIND_WORD[o.kind]}: it stays where it is. Try from a street with a car park or a back lane.`;
    if (using) d.adopt(spot.x, spot.z, spot.heading);
    else {
      for (let i = this.parked.length - 1; i >= 0; i--) if (this.parked[i].owned === id) this.parked.splice(i, 1);
      const r = this.restore.findIndex((q) => q.id === id);
      if (r >= 0) this.restore.splice(r, 1);
      const q = this.make(o.kind, o.paint, o.damage, spot.x, spot.z, spot.heading, null, null);
      q.owned = id;
      q.fuel = o.fuel;
      this.parked.push(q);
      o.at = { x: spot.x, z: spot.z, heading: spot.heading };
    }
    this.stale = true;
    this.called++;
    const far = Math.round(Math.hypot(spot.x - p.x, spot.z - p.z));
    void this.host.minimap.routeTo(this.target('owned-' + id, KIND_NAME[o.kind], spot.x, spot.z), 'walk');
    const saved = this.save();
    return `Your ${KIND_WORD[o.kind]} is parked at the kerb ${far} m away (free).${saved ? '' : ' Storage unavailable: kept in this tab.'}`;
  }

  // ---- E8b: renting out an owned vehicle (rental.ts) -----------------------------------------------------------------

  /** The car rental office the player stands at (within `rental.officeM`), or null. */
  private rentalOffice(): ServicePlace | null {
    if (!this.rentalOn) return null;
    const { x, z } = this.host.player.position, r = tuning('rental').officeM;
    return this.nearPlaces.find((p) => p.group === 'car_rental' && Math.hypot(p.x - x, p.z - z) <= r) ?? null;
  }

  /** The Vehicles app's rental row for one owned vehicle (null: rental off, or nothing to offer for it here). */
  private rentalRow(o: Owned, name: string): { rented: boolean; label: string; line: string; ok: boolean; why: string } | null {
    if (!this.rentalOn) return null;
    const per = `${formatRM(rentPerDay(o.kind))} a game day`;
    if (o.rented !== undefined) {
      const why = this.host.driving.active ? `Get ${this.host.driving.kind === 'kapcai' ? 'off' : 'out'} first: it is brought to the kerb near you.` : '';
      return { rented: true, label: `Take the ${name} back`, line: `Rented out · ${per}`, ok: !why, why: why || 'Free · parked at the nearest safe kerb' };
    }
    const office = this.rentalOffice();
    if (!office) return null;
    const r = canRentOut(this.book, o.id, true);
    return { rented: false, label: `Rent out the ${name} · ${per}`, line: '', ok: r.ok, why: r.ok ? `Paid each game day; it comes back a little worn · ${describeService(office)}` : RENT_OUT_WHY[r.reason] };
  }

  /** Rent an owned vehicle out at the office the player stands at: the office collects it. Returns what the phone says. */
  rentOutOwned(id: string): string {
    const o = this.book.owned.find((v) => v.id === id);
    if (!o) return RENT_OUT_WHY.none;
    const r = rentOut(this.book, id, this.rentalOffice() !== null);
    if (!r.ok) return RENT_OUT_WHY[r.reason];
    for (let i = this.parked.length - 1; i >= 0; i--) if (this.parked[i].owned === id) this.parked.splice(i, 1);
    const k = this.restore.findIndex((q) => q.id === id);
    if (k >= 0) this.restore.splice(k, 1);
    this.stale = true;
    const saved = this.save();
    return `Your ${KIND_WORD[o.kind]} is rented out: ${formatRM(r.perDay)} at the start of each game day, and it comes back a little worn. Take it back from the Vehicles app.${saved ? '' : ' Storage unavailable: kept in this tab.'}`;
  }

  /** A game day started: the rented-out vehicles' pay (credited) and wear. Returns what to say ('' for none rented out). */
  private rentalDay(): string {
    if (!this.rentalOn) return '';
    const r = payRentals(this.book);
    if (!r.count) return '';
    this.credit('rental', r.total);
    return `Rental: ${formatRM(r.total)} for ${r.count === 1 ? 'your vehicle' : `your ${r.count} vehicles`} rented out.`;
  }

  /** Take a rented-out vehicle back to a safe kerb near the player (free); with no safe kerb it stays rented out. */
  takeBackOwned(id: string): string {
    const o = this.book.owned.find((v) => v.id === id), d = this.host.driving;
    if (!o || o.rented === undefined) return 'That vehicle is not rented out.';
    if (d.active) return `Get ${d.kind === 'kapcai' ? 'off' : 'out'} first: it is brought to the kerb near you.`;
    const since = o.rented;
    takeBack(this.book, id);
    const said = this.callOwned(id);
    if (this.parked.some((q) => q.owned === id)) return said.replace(/^Your (\S+) is parked/, 'Your $1 is back, parked');
    o.rented = since;
    return `${said.replace(/: it stays where it is\./, ': it stays at the rental office.')}`;
  }

  /**
   * A safe place for a vehicle of `kind` near (x, z) (callCar.ts): of every place of the parking rule in the 3x3 chunks
   * round it and the kerbs of the nearest carriageway, the nearest 4-70 m away that is clear ground (`clear`), not on
   * the player, not within 5.6 m of another vehicle nor of the vehicle in use. `id`: the owned vehicle being moved (its
   * own old place does not count against it), null for a vehicle that is not in the world yet. Null when none passes.
   */
  private kerbSpot(x: number, z: number, kind: DriveKind, id: string | null, avoid: readonly Pose[] = []): Pose | null {
    const { world, player } = this.host, p = player.position, d = this.host.driving;
    const using = id !== null && id === this.book.using;
    // the places to try: every place of the parking rule round the point, and the kerbs of the nearest carriageway
    const poses: Pose[] = [];
    const cx0 = Math.floor(x / CHUNK_SIZE), cz0 = Math.floor(z / CHUNK_SIZE);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const data = world.chunks.dataAt(cx0 + dx, cz0 + dz);
      if (data) poses.push(...ruleSpots(parkingSpots(data, PAINTS.length, true), kind));
    }
    const road = nearestDrivable((cx, cz) => world.chunks.dataAt(cx, cz), x, z, 0, CALL.kerbReach);
    if (road && !road.bridge) poses.push(...kerbPoses(road, kind));
    const size = SIZE[DRIVE_TO_KIND[kind]];
    return chooseSpot(poses, x, z, (q) => {
      // (not on the player, not on another vehicle, not on the player's vehicle in use; E14: two long bodies, such as a
      // lorry and a pickup, need more than the cars' 5.6 m between their middles)
      const gap = (half: number) => Math.max(5.6, size.half + half + 0.3);
      for (const r of this.parked) if ((id === null || r.owned !== id) && Math.hypot(r.x - q.x, r.z - q.z) < gap(SIZE[r.kind].half)) return false;
      for (const r of avoid) if (Math.hypot(r.x - q.x, r.z - q.z) < gap(size.half)) return false;
      if (!using && d.placed && Math.hypot(d.car.x - q.x, d.car.z - q.z) < gap(d.car.spec.halfLen)) return false;
      const s = Math.sin(q.heading), co = Math.cos(q.heading), ex = p.x - q.x, ez = p.z - q.z;
      if (Math.abs(ex * s + ez * co) < size.half + 1 && Math.abs(ex * co - ez * s) < size.hw + 1) return false;
      return this.clear(q, kind);
    });
  }

  /**
   * E5a: buy a vehicle of `kind` on the dealer's forecourt the player stands on, at the price the phone showed
   * (dealer.ts `buyAtDealer`: every check before the money is taken). It is handed over at the nearest safe kerb of the
   * forecourt (`kerbSpot`, found before paying: with none, nothing is charged), joins the owned list there, and a
   * walking route is set to it. The vehicle in use stays the one in use. Returns what the phone says.
   */
  buyDealer(kind: string, shown: number): string {
    const desk = this.dealer, d = this.host.driving;
    if (!desk) return 'There is no dealer here.';
    desk.step();
    const place = desk.forecourt;
    if (!place) return 'Stand on a dealer\'s forecourt to buy there.';
    if (!desk.stopped()) return 'Stop on the forecourt first.';
    const want = (DRIVE_KINDS as readonly string[]).includes(kind) ? (kind as DriveKind) : null;
    const spot = want ? this.kerbSpot(place.x, place.z, want, null) : null;
    const paint = want === 'taxi' ? TAXI_PAINT : PAINTS[(place.i * 7 + this.book.owned.length * 5 + 6) % PAINTS.length];
    const r = buyAtDealer(this.book, place, { kind, price: shown }, spot, paint, (price) => this.debit('vehicles', price), this.finesDesk?.owed() ?? 0);
    if (!r.ok) {
      return r.reason === 'summons' ? `Pay your summons first (${formatRM(this.finesDesk?.owed() ?? 0)}): no dealer sells you a vehicle while one is unpaid.`
        : r.reason === 'money' ? 'There is not enough in your wallet.' : r.reason === 'full' ? `You own ${tuning('vehicles').fleetMax} vehicles already: that is as many as you can keep.`
        : r.reason === 'room' ? 'No free place on the forecourt just now: nothing was charged. Try again in a moment.' : r.reason === 'stock' ? 'This dealer does not sell that.' : 'The price has changed: look again before buying.';
    }
    const o = this.book.owned.find((v) => v.id === r.id)!, at = o.at!;
    const q = this.make(o.kind, o.paint, 0, at.x, at.z, at.heading, null, null);
    q.owned = o.id;
    q.fuel = 1;
    this.parked.push(q);
    this.stale = true;
    const p = this.host.player.position, far = Math.round(Math.hypot(at.x - p.x, at.z - p.z));
    if (!d.active) void this.host.minimap.routeTo(this.target('owned-' + o.id, KIND_NAME[o.kind], at.x, at.z), 'walk');
    const saved = this.save();
    const then = d.active ? `Get ${d.kind === 'kapcai' ? 'off' : 'out'} and walk to it to switch.` : 'The GPS walks you to it.';
    const permit = o.kind === 'taxi' ? ' Its permit comes with it: take taxi fares in it, with no hire.' : '';
    return `${KIND_NAME[o.kind]} bought for ${formatRM(r.price)}. Your ${KIND_WORD[o.kind]} is parked ${far} m away, on the forecourt. ${then}${permit}${saved ? '' : ' Storage unavailable: kept in this tab.'}`;
  }

  /** E5b: where an owned vehicle stands now (the one in use where it is; a parked one where it is drawn; else its saved place). */
  private ownedAt(o: Owned): Pose {
    const d = this.host.driving;
    if (o.id === this.book.using) { const v = d.placed ? d.car : this.vehicleNow(); return { x: v.x, z: v.z, heading: v.heading }; }
    const q = this.parked.find((r) => r.owned === o.id);
    return q ? { x: q.x, z: q.z, heading: q.heading } : o.at ?? CAR_START;
  }

  /** E5b: the Vehicles app's "Bring it home" for one owned vehicle (null: no home, or it is there, or it is being driven). */
  private homeRow(o: Owned): { fee: string; value: number; ok: boolean; why: string } | null {
    const h = this.homeOn ? this.book.home : null;
    if (!h || (o.id === this.book.using && this.host.driving.active)) return null;
    const at = this.ownedAt(o);
    if (homePlaceOf(this.book, { at }) >= 0) return null;
    const value = bringFee(Math.hypot(at.x - h.x, at.z - h.z)), free = freePlaces(this.book, o.id).length > 0;
    if (!fitsHome(o.kind)) return { fee: formatRM(value), value, ok: false, why: `A ${KIND_WORD[o.kind]} is too long for your home's parking place: it stays where you leave it.` };
    const ok = free && this.money + 1e-9 >= value;
    return { fee: formatRM(value), value, ok, why: !free ? `Your home's parking ${h.parking.length > 1 ? 'places are' : 'place is'} taken.` : ok ? '' : `You have ${formatRM(this.money)}.` };
  }

  /**
   * E5b, "bring it home" (E5a's hook; home.ts `bringHome`): an owned vehicle fetched to a free parking place of the home
   * for a fee by distance (`shown`: the fee the phone showed). The vehicle in use (on foot) is taken off the street and
   * stands at home once that ground has loaded, as a parked one does. Returns what the phone says.
   */
  bringHome(id: string, shown: number | null = null): string {
    const d = this.host.driving, o = this.book.owned.find((v) => v.id === id);
    if (!o) return 'That vehicle is not yours.';
    if (o.rented !== undefined) return `Your ${KIND_WORD[o.kind]} is rented out: take it back first.`;
    if (!this.homeOn || !this.book.home) return 'You have no home to bring it to yet.';
    const using = id === this.book.using;
    if (using && d.active) return `Get ${d.kind === 'kapcai' ? 'off' : 'out'} first: it is brought home without you.`;
    const r = bringHome(this.book, id, this.ownedAt(o), shown, (fee) => this.debit('home', fee));
    if (!r.ok) {
      return r.reason === 'tooLong' ? `A ${KIND_WORD[o.kind]} is too long for your home's parking place.` : r.reason === 'already' ? `Your ${KIND_WORD[o.kind]} is at home already.` : r.reason === 'full' ? 'Your home\'s parking is taken: move a vehicle off it first.'
        : r.reason === 'money' ? 'There is not enough in your wallet.' : r.reason === 'changed' ? 'The fee has changed: look again.' : 'You have no home to bring it to yet.';
    }
    if (using) d.stow(r.at);
    else {
      for (let i = this.parked.length - 1; i >= 0; i--) if (this.parked[i].owned === id) this.parked.splice(i, 1);
      const k = this.restore.findIndex((q) => q.id === id);
      if (k >= 0) this.restore.splice(k, 1);
      // (put back at home once its ground has loaded, as a vehicle of a saved game is)
      this.restore.push(o);
    }
    this.stale = true;
    const saved = this.save();
    return `Your ${KIND_WORD[o.kind]} has been brought home for ${formatRM(r.fee)}: it stands in your home's parking place.${saved ? '' : ' Storage unavailable: kept in this tab.'}`;
  }

  /**
   * E5b: up to `n` parking places for a home round the door (x, z): the safe kerbs of "call your car" (sized for the
   * largest car, else a hatchback), each clear of the others.
   */
  private homeParking(x: number, z: number, n: number): Pose[] {
    const out: Pose[] = [];
    for (let k = 0; k < n; k++) {
      const spot = this.kerbSpot(x, z, 'suv', null, out) ?? this.kerbSpot(x, z, 'hatch', null, out);
      if (!spot) break;
      out.push({ x: spot.x, z: spot.z, heading: spot.heading });
    }
    return out;
  }

  /**
   * E5b: rent (or buy) the home the player stands at, at the price the phone showed (home.ts `takeHome`: every check
   * before the money). The door is where the player stands (beside the vehicle, at the wheel); the parking places are
   * found now, while the street is loaded. Returns what the phone says.
   */
  takeHome(how: 'rent' | 'buy', shown: number): string {
    const desk = this.homeDesk;
    if (!desk) return 'Homes are off.';
    desk.step();
    const place = desk.door;
    if (!place) return 'Stand at a block of flats or terrace houses to rent there.';
    if (!desk.stopped()) return 'Stop first.';
    const door = this.walkerNow();
    if (!door) return 'Stop first.';
    const tier = tierOf(place.group);
    const same = this.book.home?.site === place.i;
    const parking = tier && !same ? this.homeParking(door.x, door.z, parkingOf(tier)) : [];
    const r = takeHome(this.book, place, how, shown, door, parking, (p) => this.debit('home', p));
    if (!r.ok) {
      return r.reason === 'money' ? 'There is not enough in your wallet.' : r.reason === 'owner' ? 'You own a house: you need no other home.'
        : r.reason === 'same' ? 'This is your home already.' : r.reason === 'gate' ? 'A terrace house needs three game weeks of rent paid on time first.'
        : r.reason === 'parking' ? 'No safe parking place here just now: nothing was charged. Try again in a moment.'
        : r.reason === 'changed' ? 'The price has changed: look again.' : 'There is no home to take here.';
    }
    desk.note = '';
    desk.step();
    this.stale = true;
    const saved = this.save();
    const what = r.owned ? 'The terrace house is yours: no more rent.' : `${r.tier === 'room' ? 'A room' : 'A terrace house'} rented: ${formatRM(r.price)} paid for today, then ${formatRM(r.price)} each game day at midnight.`;
    const left = r.left ? ` Your vehicles at the old place stay where they stand.` : '';
    return `${what} The game starts here now. Park on its ${parkingOf(r.tier) > 1 ? `${parkingOf(r.tier)} places` : 'place'}, or bring a vehicle home from the Vehicles app.${left}${saved ? '' : ' Storage unavailable: kept in this tab.'}`;
  }

  /** E5b: a game day passed (midnight in play, or a night slept through): the rent, then saved. Returns what to say ('' for nothing). */
  private passDay(): string {
    const r = newDay(this.book, (p) => this.debit('home', p));
    const day = `Day ${this.book.day + 1}`;
    // (E13: the regulars' contracts: a missed day ends one, today's orders are on the phone)
    const regulars = [this.regularsDesk?.dayStarted() ?? '', this.finesDesk?.dayStarted() ?? '', this.rentalDay()].filter(Boolean).join(' ');
    const rent = r.kind === 'paid' ? `${day}: rent paid, ${formatRM(r.rent)}.`
      : r.kind === 'owed' ? `${day}: the rent (${formatRM(r.rent)}) could not be paid. ${r.days} day${r.days > 1 ? 's' : ''} owed: paid as soon as your wallet can; after ${tuning('home').graceDays} the landlord lets your home go.`
      : r.kind === 'lost' ? `The landlord has let your ${r.tier === 'room' ? 'room' : 'house'} go after ${r.days} days of unpaid rent. Nothing more is owed, and your vehicles stay where they stand. Rent another home from the phone's Home app.`
      : '';
    const text = [rent || (regulars ? `${day}.` : ''), regulars].filter(Boolean).join(' ');
    if (r.kind === 'lost' && this.homeDesk) this.homeDesk.note = text;
    this.save();
    if (this.phone.open) this.phone.refresh();
    return text;
  }

  /** E5b: sleep at home: the clock moves to the morning (home.ts `sleepFrom`; past midnight a game day passes). */
  sleep(): string {
    const desk = this.homeDesk, w = this.host.world;
    if (!desk) return '';
    desk.step();
    const v = desk.view().sleep;
    if (!v.ok) return v.why || 'You have no home yet.';
    const { wake, nextDay } = sleepFrom(w.hour);
    w.setTime(w.timeMode, wake);
    desk.clockSet(wake);
    const day = nextDay ? this.passDay() : '';
    if (!nextDay) this.save();
    return `You slept until ${String(wake).padStart(2, '0')}:00.${day ? ` ${day}` : ''}`;
  }

  /** E5b: the GPS (at the wheel) or a walking route to the home's door. */
  goHome(): void {
    const h = this.book.home, d = this.host.driving;
    if (!h) return;
    void this.host.minimap.routeTo(this.target('home', 'Home', h.x, h.z), d.active ? 'drive' : 'walk');
  }

  /** E5a: where an owned vehicle stands, for the owned list: its street (or old-town district) and how far it is. */
  private whereOwned(o: Owned): string {
    const p = this.host.player.position, d = this.host.driving;
    const at = o.id === this.book.using ? (d.placed ? d.car : this.vehicleNow()) : this.parked.find((q) => q.owned === o.id) ?? o.at ?? CAR_START;
    if (o.id === this.book.using && d.active) return this.placeName(at.x, at.z) || 'You are in it';
    const line = whereLine(this.placeName(at.x, at.z), Math.hypot(at.x - p.x, at.z - p.z));
    return this.homeOn && homePlaceOf(this.book, { at }) >= 0 ? `At home · ${line}` : line;
  }

  /** The mapped street a point is on (the GPS's names), else its old-town district, else ''; kept by 10 m cell. */
  private placeName(x: number, z: number): string {
    const key = `${Math.round(x / 10)}_${Math.round(z / 10)}`, known = this.placeNames.get(key);
    if (known !== undefined) return known;
    const g = this.graph;
    if (!g) {
      // (the road graph loads on first use; the list's place lines are filled in once it has, in place)
      void this.load().then(() => this.phone.placesTick()).catch(() => undefined);
      return '';
    }
    const snap = g.snap(x, z, 80, undefined, (e) => isStoppingEdge(g, e) && !!g.nameOf(e))[0];
    const name = (snap && g.nameOf(snap.edge)) || (inOldTown({ x, z }) ? districtOf({ x, z }) : '');
    if (this.placeNames.size > 256) this.placeNames.clear();
    this.placeNames.set(key, name);
    return name;
  }

  /**
   * The vehicle the player had until now stays behind, parked, where it was left (a vehicle from a saved game whose area
   * has not loaded yet stays where it was saved). No more than three that are not the player's own are left about.
   */
  private leaveBehind(): void {
    this.burnFuel();
    const d = this.host.driving, old = this.vehicleNow(), wasBorrowed = !!(this.hireOn && this.book.hire?.borrowed);
    setCurrentVehicle(this.book, this.book.using, old);
    const behind = this.make(old.kind, old.paint, old.damage, old.x, old.z, old.heading, null, null, d.placed ? d.car.y : undefined);
    behind.owned = this.book.using;
    behind.fuel = old.fuel;
    if (wasBorrowed && !behind.owned) behind.borrowed = true;
    this.parked.push(behind);
    // (no more than three vehicles are left about: the one furthest away goes. E1b: never one of the player's own)
    const left = this.parked.filter((q) => !q.key && !(this.hireOn && q.owned));
    if (left.length > 3) {
      const { x, z } = this.host.player.position;
      left.sort((a, b) => Math.hypot(b.x - x, b.z - z) - Math.hypot(a.x - x, a.z - z));
      this.parked.splice(this.parked.indexOf(left[0]), 1);
    }
  }

  /**
   * Street cars, step 5: ask the driver of a stopped traffic vehicle within reach to lend it (borrow.ts). Checked again
   * now; the vehicle leaves the traffic in this same step and becomes the player's where it stands, same kind and paint,
   * for a small tip and no meter. Its driver walks off (is simply gone). The caller then gets in (Driving.enter).
   */
  private borrow(v: Vehicle): boolean {
    const d = this.host.driving, traffic = this.host.life?.traffic, c = this.host.world.collision;
    this.nearTraffic = null;
    if (!this.hireOn || !traffic || d.active) return false;
    const why = borrowable(v);
    if (why !== 'ok') {
      this.host.toast(why === 'taxi' ? 'The taxi driver is on shift and cannot lend the taxi.' : why === 'bumped' ? 'The driver is a little shaken just now: give them a moment.' : 'It is moving off: ask a driver who has stopped.', 3);
      return false;
    }
    const tip = borrowTip();
    if (!canTip(this.money)) {
      this.host.toast(`Borrowing it means a ${formatRM(tip)} tip for the driver; you have ${formatRM(this.money)}. Earn it with a delivery first (the phone).`, 4);
      return false;
    }
    // (only where the ground under it is the one it stands on: never under a deck, which the car would be put on top of)
    if (!c.isLoaded(v.x, v.z) || Math.abs(c.groundAt(v.x, v.z, 1e6).h - v.y) > 0.6) {
      this.host.toast('Not here: ask a driver stopped on open road.', 3);
      return false;
    }
    if (!traffic.remove(v)) return false;
    const kind = borrowedKind(v), paint = v.kind === KIND.taxi ? TAXI_PAINT : PAINTS[v.tint % PAINTS.length];
    this.leaveBehind();
    // (E2a: its tank as its driver left it: part full, the same for the same traffic vehicle)
    d.setVehicle(kind, paint, 0, foundTank(`traffic:${v.id}`));
    if (this.desk) this.desk.serial++;
    d.adopt(v.x, v.z, v.heading);
    setCurrentVehicle(this.book, null, this.vehicleNow());
    const h = this.book.hire!;
    h.minutes = 0;
    h.borrowed = true;
    this.debit('hire', tip);
    this.meterTaken = 0; this.meterAcc = 0; this.meterDry = false;
    this.borrowed++;
    this.host.toast(`"Sure, take it, I'll walk from here." The driver takes a ${formatRM(tip)} tip, hands you the keys and strolls off. No meter; buy it from the phone if you like it.`, 5);
    this.near = null;
    this.clearWalls();
    this.stale = true;
    return true;
  }

  /** N3-M1: what the minimap shows: the vehicles drawn as parked, and as many of the hand-built streets' own, nearest first. */
  private onMap(draw: Parked[], most: number, px: number, pz: number): Parked[] {
    if (!this.kerbCars.length || most <= 0) return draw;
    const far = (q: Parked) => Math.hypot(q.x - px, q.z - pz), out = this.mapDraw;
    out.length = 0;
    for (const q of this.kerbCars) if (Math.abs(q.x - px) < 170 && Math.abs(q.z - pz) < 170) out.push(q);
    if (out.length > most) { out.sort((a, b) => far(a) - far(b)); out.length = most; }
    out.push(...draw);
    return out;
  }

  /** Street cars: the stopped traffic vehicle nearest the walking player within reach that may be borrowed, if any. */
  private findBorrowable(px: number, py: number, pz: number): Vehicle | null {
    const traffic = this.host.life?.traffic;
    if (!traffic) return null;
    let best: Vehicle | null = null, bd = ENTER_RANGE;
    for (const v of traffic.vehicles) {
      if (Math.abs(v.x - px) > 8 || Math.abs(v.z - pz) > 8 || Math.abs(v.y - py) > 2) continue;
      const d = this.reach(v, px, pz);
      if (d <= bd && borrowable(v) === 'ok') { bd = d; best = v; }
    }
    return best;
  }

  /** E1b: the meter takes what it has run up since the last step; with an empty wallet it lets that step go. */
  private runMeter(h: Hire): void {
    const owed = meterOwed(h.kind, h.minutes);
    if (owed <= this.meterTaken + 1e-9) return;
    const step = sen(owed - this.meterTaken);
    this.meterTaken = owed;
    if (this.debit('hire', step, false)) this.meterDry = false;
    else if (!this.meterDry) {
      this.meterDry = true;
      this.host.toast('Your wallet is empty: the hire company lets the meter run unpaid until you earn again.', 4);
    }
    this.phone.meterTick();
  }

  // ---- fuel (E2a) -------------------------------------------------------------------------------------------------

  /** Burn the fuel for the distance driven since the last call; warn once as the tank runs low, and as it runs dry. */
  private burnFuel(): void {
    const d = this.host.driving, odo = d.car.odometer, metres = odo - this.odoSeen;
    this.odoSeen = odo;
    if (!this.fuelOn || !(metres > 0)) return;
    const before = d.fuel, after = burn(d.kind, before, metres);
    if (after === before) return;
    d.setFuel(after);
    const was = fuelLevel(before), now = fuelLevel(after), word = KIND_WORD[d.kind];
    if (now === 'empty' && was !== 'empty') {
      this.host.toast(`Out of fuel: your ${word} crawls. Fill up at a petrol station, or order a can from the phone (Vehicles).`, 5);
      this.phone.refresh();
    } else if (now === 'low' && was === 'ok') {
      this.host.toast(`Fuel low: about ${Math.max(1, Math.round(kmLeft(d.kind, after)))} km left. Phone → Vehicles finds the nearest petrol station.`, 4.5);
    }
  }

  /**
   * Four times a second: burn the fuel, and see whether the vehicle in use stands stopped on a petrol station's
   * forecourt (a short list: the mapped stations of services.json, loaded on first need).
   */
  private stepFuel(): void {
    this.burnFuel();
    const d = this.host.driving;
    let at: ServicePlace | null = null;
    if (d.active && d.placed && Math.abs(d.car.speed) < STOPPED_TO_FILL) {
      const s = this.services;
      if (s) at = forecourtAt(s.byGroup.get('fuel') ?? [], d.car.x, d.car.z);
      else if (!this.servicesLoading && this.time - this.servicesFailed >= SERVICES_RETRY) void this.loadServices().catch(() => undefined);
    }
    if (at !== this.pumps) {
      this.pumps = at;
      if (at && at !== this.pumpsSaid && fillCost(d.kind, d.fuel) > 0) {
        this.pumpsSaid = at;
        this.host.toast(`At the pumps: ${this.host.touch ? 'tap Fill up' : 'press U'} to fill the tank (${formatRM(fillCost(d.kind, d.fuel))}).`, 4);
      }
      if (this.phone.open) this.phone.refresh();
    }
    this.showFill();
  }

  /** The Fill up button: shown while the vehicle stands at the pumps with room in its tank; only touched when it changes. */
  private showFill(): void {
    const b = this.fillBtn;
    if (!b) return;
    const d = this.host.driving, cost = this.pumps && d.active ? fillCost(d.kind, d.fuel) : 0;
    const text = cost <= 0 ? '' : this.money + 1e-9 >= cost ? `Fill up · ${formatRM(cost)}` : this.money >= 0.1 ? `Fill ${formatRM(Math.floor(this.money * 10 + 1e-6) / 10)} of ${formatRM(cost)}` : `Fill up · ${formatRM(cost)} · no money`;
    if (text === this.shownFill) return;
    this.shownFill = text;
    b.classList.toggle('hidden', !text);
    document.getElementById('hud')?.classList.toggle('at-pumps', !!text);
    b.disabled = this.money < 0.1;
    b.innerHTML = '';
    if (!text) return;
    const k = document.createElement('kbd');
    k.textContent = 'U';
    b.append(k, `⛽ ${text}`);
    b.setAttribute('aria-label', text);
  }

  /** Fill the tank at the pumps (U, the Fill up button, the phone). Returns what to say. */
  fill(): string {
    if (!this.fuelOn) return '';
    this.burnFuel();
    const d = this.host.driving;
    if (!d.active || !this.pumps || this.movingCar()) return 'Stop on a petrol station forecourt to fill up.';
    if (fillCost(d.kind, d.fuel) <= 0) return 'The tank is full.';
    const r = fillUp(d.kind, d.fuel, this.money);
    if (r.cost <= 0 || !this.debit('fuel', r.cost)) return 'There is not enough in your wallet for fuel.';
    d.setFuel(r.fuel);
    this.shownFill = '?';
    this.showFill();
    const saved = this.save();
    this.phone.refresh();
    return `${r.fuel >= 1 ? 'Filled up' : `Filled to ${fuelText(r.fuel).replace('Fuel ', '')}`} for ${formatRM(r.cost)}.${saved ? '' : ' Storage unavailable: kept in this tab.'}`;
  }

  /** Order a can of fuel by phone for the vehicle in use: paid now, poured in after a short wait. Returns what to say. */
  orderCan(): string {
    if (!this.fuelOn) return '';
    this.burnFuel();
    const d = this.host.driving, price = canPrice(d.kind), word = KIND_WORD[d.kind];
    const why = canOrder(d.kind, d.fuel, this.money, this.canLeft > 0);
    if (why === 'pending') return `A can is already on its way: ${Math.ceil(this.canLeft)} s.`;
    if (why === 'full') return `Your ${word} has fuel enough to reach a petrol station: a can is for a low tank.`;
    if (why === 'money' || !this.debit('fuel', price)) return `A can costs ${formatRM(price)}; you have ${formatRM(this.money)}.`;
    this.canLeft = canSeconds();
    this.save();
    return `A can of fuel is on its way to your ${word} (${formatRM(price)}): about ${Math.ceil(this.canLeft)} s.`;
  }

  /** The can has come: poured into the vehicle in use (wherever it stands). */
  private canArrives(): void {
    const d = this.host.driving;
    d.setFuel(pourCan(d.fuel));
    this.shownFill = '?';
    this.host.toast(`The fuel can has come and is in your ${KIND_WORD[d.kind]}'s tank: ${fuelText(d.fuel).toLowerCase()}. Enough to reach a petrol station.`, 4.5);
    this.save();
    this.phone.refresh();
  }


  /** E1b: the player's own vehicles that a saved game left standing somewhere, put back once their ground has loaded. */
  private restoreOwned(): void {
    const c = this.host.world.collision;
    for (let i = this.restore.length - 1; i >= 0; i--) {
      const o = this.restore[i], at = o.at ?? CAR_START;
      if (!c.isLoaded(at.x, at.z)) continue;
      this.restore.splice(i, 1);
      if (this.parked.some((q) => q.owned === o.id)) continue;
      // (a vehicle placed by the rule that has come to stand there gives way to it)
      for (let j = this.parked.length - 1; j >= 0; j--) { const r = this.parked[j]; if (r.key && Math.hypot(r.x - at.x, r.z - at.z) < 6) this.parked.splice(j, 1); }
      const q = this.make(o.kind, o.paint, o.damage, at.x, at.z, at.heading, null, null);
      q.owned = o.id;
      q.fuel = o.fuel;
      this.parked.push(q);
      this.stale = true;
    }
  }

  private clearWalls(): void {
    for (let i = 0; i < this.walled; i++) { this.host.world.collision.setDynamicWall(`park${i}`, null); this.wallIds[i] = 0; }
    this.walled = 0;
  }

  // ---- collisions and the horn ------------------------------------------------------------------------------------

  /** After the driven vehicle has moved this frame: push it out of other vehicles and count the damage. */
  afterDrive(): void {
    const d = this.host.driving, car = d.car, spec = car.spec;
    if (!d.active) return;
    if (car.impact > 0) this.hit(car.impact, null, null);
    // (N3-M4: a kerb or a drain is only heard: no crash, no damage, nothing off a load)
    if (car.bump > 0.5 && this.time - this.lastThump > 0.11) { this.lastThump = this.time; this.sfx.thump(Math.min(1, car.bump / 5)); }
    const me = this.box, other = this.other;
    me.heading = car.heading; me.half = spec.halfLen; me.hw = spec.halfWid;
    const traffic = this.host.life?.active ? this.host.life.traffic : null;
    if (traffic) for (const v of traffic.vehicles) {
      if (Math.abs(v.x - car.x) > HIT || Math.abs(v.z - car.z) > HIT || Math.abs(v.y - car.y) > 2.5) continue;
      const size = SIZE[v.kind];
      me.x = car.x; me.z = car.z;
      other.x = v.x; other.z = v.z; other.heading = v.heading; other.half = size.half; other.hw = size.hw;
      const o = boxOverlap(me, other);
      if (!o) continue;
      // (a driver who has given up waiting edges past at walking pace, through whatever is in the way: the player's
      // vehicle is pushed aside, but that is not a collision; only the player's own speed counts against such a one)
      const edging = v.past > 0 || v.ghost > 0;
      const speed = closingSpeed(o, car.vx, car.vz, edging ? 0 : Math.sin(v.heading) * v.v, edging ? 0 : Math.cos(v.heading) * v.v);
      car.shove(o.px, o.pz);
      this.hit(speed, v, null);
    }
    for (const p of this.parked) {
      if (Math.abs(p.x - car.x) > HIT || Math.abs(p.z - car.z) > HIT || Math.abs(p.y - car.y) > 2.5) continue;
      const size = SIZE[p.kind];
      me.x = car.x; me.z = car.z;
      other.x = p.x; other.z = p.z; other.heading = p.heading; other.half = size.half; other.hw = size.hw;
      const o = boxOverlap(me, other);
      if (!o) continue;
      const speed = closingSpeed(o, car.vx, car.vz, 0, 0);
      car.shove(o.px, o.pz);
      this.hit(speed, null, p);
    }
  }

  private hit(speed: number, ambient: Vehicle | null, parked: Parked | null): void {
    if (ambient && speed > 0.8) this.host.life?.traffic?.bump(ambient, speed);
    if (speed < 1.5 || this.time - this.lastHit < 0.3) return;
    this.lastHit = this.time;
    this.sfx.crash(speed);
    const dmg = damageFrom(speed), d = this.host.driving;
    if (dmg <= 0) return;
    this.crashes++;
    this.hardest = Math.max(this.hardest, speed);
    const before = d.damage, after = d.hurt(dmg);
    if (parked) parked.damage = Math.min(1, parked.damage + dmg);
    if (this.job?.stage === 'dropoff') this.job.crashes++;
    // (E4b: a knock costs the load in the bed a share of its condition, and so of its pay)
    // (E14: and the pallets on a lorry's deck)
    const load = this.job?.stage === 'dropoff' && ((this.job.offer.kind === 'cargo' && d.kind === 'pickup') || (this.job.offer.kind === 'freight' && d.kind === 'lorry')) ? this.job : null;
    if (load) { load.condition = conditionAfter(load.condition ?? 1, dmg); this.showJob(); }
    if (before < 1 && after >= 1) this.host.toast(`Your ${KIND_WORD[d.kind]} is wrecked: it limps. Repair it from the phone, or take another vehicle.`, 4);
    else if (before < 0.5 && after >= 0.5) this.host.toast('Badly damaged: it is losing power. The phone has a garage.', 3.5);
    else if (load) this.host.toast(`The load took a knock: ${conditionText(load.condition ?? 1)} of it is whole. It pays by what arrives.`, 2.5);
    else if (this.job?.stage === 'dropoff') this.host.toast(this.job.offer.soup ? 'The laksa spilled. Finish the delivery to earn the base fare.' : this.job.offer.kind !== 'delivery' ? 'Careful: the passenger tips less after a bump.' : 'Careful: a shaken order means a smaller tip.', 2.2);
  }

  private honk(): void {
    const d = this.host.driving, car = d.car, life = this.host.life;
    const hx = Math.sin(car.heading), hz = Math.cos(car.heading);
    life?.traffic?.honk(car.x, car.z, hx, hz);
    life?.walkers?.startle(car.x, car.z, hx, hz, car.spec.halfWid);
  }

  // ---- jobs -------------------------------------------------------------------------------------------------------

  /** Load the job places and the road graph (first use only). */
  private load(): Promise<void> {
    this.loading ??= (async () => {
      const base = `${this.host.baseUrl}${DATA_ROOT}`;
      const ver = this.host.world.manifest.hash || undefined;
      const [graph, file] = await Promise.all([
        loadRouteGraph(withDataVersion(`${base}/drive-graph.json`, ver)),
        fetch(withDataVersion(`${base}/jobs.json`, ver)).then((r) => { if (!r.ok) throw new Error(`jobs.json ${r.status}`); return r.json() as Promise<JobsFile>; }),
      ]);
      const stopping = (e: number) => isStoppingEdge(graph, e);
      const sites = sitesOf(file);
      // the game's public landmarks are places too (called by their mapped names; not the malls, markets and food
      // courts among them), where a public road passes within 150 m
      for (const l of this.host.world.landmarks.landmarks) if (isPublicLandmark(l) && graph.snap(l.x, l.z, 150, undefined, stopping).length) sites.push({ x: l.x, z: l.z, group: 'landmark', name: l.name });
      this.graph = graph;
      this.sites = sites;
    })();
    this.loading.catch(() => { this.loading = null; });
    return this.loading;
  }

  // ---- places to spend on (E1a) -----------------------------------------------------------------------------------

  /** services.json, fetched once with the build's data hash (it is in `computeDataHash`, vite.config.ts). */
  private loadServices(): Promise<ServicePlaces> {
    this.servicesLoading ??= (async () => {
      const r = await fetch(withDataVersion(`${this.host.baseUrl}${DATA_ROOT}/services.json`));
      if (!r.ok) throw new Error(`services.json ${r.status}`);
      const s = parseServices(await r.json());
      this.services = s;
      this.serviceGrid = new ServiceGrid(s.places.filter((p) => this.findable.includes(p.group)));
      return s;
    })();
    this.servicesLoading.catch((e) => { console.warn('Place data unavailable:', e); this.servicesLoading = null; this.servicesFailed = this.time; });
    return this.servicesLoading;
  }

  /** Four times a second: which places stand near the player (the minimap draws their icons). */
  private lookNear(x: number, z: number): void {
    if (!this.serviceGrid) {
      // (a failed fetch is asked again now and then, not four times a second)
      if (!this.servicesLoading && this.time - this.servicesFailed >= SERVICES_RETRY) void this.loadServices().catch(() => undefined);
      return;
    }
    this.serviceGrid.near(x, z, NEAR_R, this.nearPlaces, NEAR_MAX);
  }

  /** The phone's list of kinds, each with how far the nearest is in a straight line (once the places are loaded). */
  private placeKinds(): { group: string; title: string; icon: string; sub: string }[] {
    const { x, z } = this.host.player.position, s = this.services;
    if (!s) void this.loadServices().catch(() => undefined);
    return this.findable.map((group) => {
      const k = SERVICE_KINDS[group], list = s?.byGroup.get(group) ?? [];
      const near = s ? nearestStraight(list, x, z, 1)[0] : undefined;
      return { group, title: k.title, icon: k.icon, sub: !s ? '' : near ? `about ${formatDistance(Math.max(10, Math.round(near.d / 10) * 10))}` : 'none mapped' };
    });
  }

  /**
   * "Find the nearest...": of the nearest few of a kind in a straight line, the one nearest by road, and a GPS route
   * to it. Routes are searched one a frame, only now (a phone action). Resolves to null when routed, else why not.
   */
  async findNearest(group: ServiceGroup): Promise<string | null> {
    if (!this.servicesOn || this.finding) return 'Still looking…';
    const kind = SERVICE_KINDS[group];
    this.finding = true;
    try {
      let s: ServicePlaces;
      try { [s] = await Promise.all([this.loadServices(), this.load()]); } catch { return 'Place data could not be loaded.'; }
      const g = this.graph!, p = this.host.player.position, x0 = p.x, z0 = p.z;
      const stopping = (e: number) => isStoppingEdge(g, e);
      const cands = nearestStraight(s.byGroup.get(group) ?? [], x0, z0, FIND_ROUTES);
      const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
      let first = true;
      const found = await nearestByRoad(cands, async (c) => {
        // (one route a frame: the first now, the rest after the next frames)
        if (!first) await frame();
        first = false;
        return g.route(x0, z0, c.place.x, c.place.z, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping })?.length ?? null;
      }, FIND_ROUTES);
      if (!found) return cands.length ? `No ${kind.title.toLowerCase()} can be reached by road from here.` : `No ${kind.title.toLowerCase()} is mapped.`;
      const place = found.best.place, name = describeService(place);
      // (the GPS plans its own route to the place: in the next frame)
      await frame();
      if (this.host.minimap.services) this.host.minimap.services.goal = place;
      const nav = await this.host.minimap.routeTo(this.target(SERVICE_ID, name, place.x, place.z));
      if (!nav) return 'The GPS is busy: try again.';
      this.serviceGoal = place;
      // (the GPS starts a drive route only near a road: off it, it says why and points the way)
      // (E5a: at a dealer's forecourt its stock is on the phone)
      const then = this.dealerOn && (group === 'car_dealer' || group === 'moto_dealer') ? ` On its forecourt, ${this.host.touch ? 'tap Dealer' : 'press B'} for its stock.` : '';
      this.host.toast(nav.route ? `GPS: ${name}, ${formatDistance(found.length)} by road.${then}` : `GPS: ${name}. ${nav.reason || 'No road route from here yet.'}${then}`, 4);
      return null;
    } finally {
      this.finding = false;
    }
  }

  /** The mapped street a place stands on (the name of the nearest public carriageway), worked out when it is shown. */
  private street(s: Site): void {
    if (s.street !== undefined || s.group === 'landmark' || !this.graph) return;
    const g = this.graph, snap = g.snap(s.x, s.z, 80, undefined, (e) => isStoppingEdge(g, e) && !!g.nameOf(e))[0];
    s.street = snap ? g.nameOf(snap.edge) ?? '' : '';
  }

  // ---- N3-M1 (flag `jobpeople`): places by their mapped category, a person at each end of a job -----------------------

  private readonly folkOn = getFlags().jobpeople;
  private words: PlaceWords | null = null;

  /** The mapped words of these places, at most `WORDS_WAIT` ms (later they are there for the next look). */
  private async wordsFor(sites: Site[]): Promise<void> {
    if (!this.folkOn) return;
    if (!this.words) {
      // (the place files of the map's signs, fetched once for both)
      const index = this.host.world.chunks.places, words = this.words = new PlaceWords(async (k) => { await index.fetchChunk(k); return index.inChunk(k); });
      setPlaceWords((s) => words.of(s));
    }
    await Promise.race([this.words.load(sites), new Promise((ok) => setTimeout(ok, WORDS_WAIT))]);
  }

  /** A place on the phone's job card, which has one line for it: without its street where a long name fills the line. */
  private cardPlace(s: Site): string {
    const all = describeSite(s);
    return this.folkOn && s.street && all.length > CARD_LINE && this.words?.of(s)?.name ? describeSite({ ...s, street: undefined }) : all;
  }

  private sitesOfOffer(o: Offer): Site[] { return [o.from, o.to, ...(o.via ? [o.via] : []), ...(o.drops ?? [])]; }

  /** Someone rides along (not a parcel or an order). */
  private carries(o: Offer): boolean { return !o.parcel && (o.kind === 'taxi' || o.kind === 'ride' || o.kind === 'airport' || o.kind === 'sentral' || o.kind === 'tour'); }

  /** The player as the people of a job see them. */
  private folkPlayer(): JobPlayer {
    const { driving, player } = this.host, car = driving.active ? driving.car : null, h = car?.heading ?? 0;
    return {
      x: player.position.x, z: player.position.z, driving: !!car,
      car: car ? { x: car.x, z: car.z, hx: Math.sin(h), hz: Math.cos(h), vx: Math.sin(h) * car.speed, vz: Math.cos(h) * car.speed, halfLen: car.spec.halfLen, halfWid: car.spec.halfWid } : null,
    };
  }

  private folkY(): number { const { driving, player } = this.host; return driving.active ? driving.car.y : player.position.y; }

  /** The figure of a job's passenger (the same one gets in and out), or of who hands over. */
  private folkLook(job: Job): number { return 13 + (Math.abs(Math.round(job.offer.from.x * 31 + job.offer.from.z * 17 + job.offer.to.x * 7)) % 9973) + (job.stage === 'pickup' ? 0 : job.offer.via && job.firstDone ? 1 : this.carries(job.offer) ? 0 : 5 + (job.next ?? 0)); }

  /** Four times a second: who waits where the job goes next. */
  private stepFolk(job: Job | null, stop: { x: number; z: number } | null): void {
    const folk = this.host.life?.jobPeople;
    if (!folk) return;
    if (!job || !stop || nextStop(job)) { folk.goal(null); return; }
    const goal = goalOf(job), rides = this.carries(job.offer), up = job.stage === 'pickup';
    folk.goal({
      key: `${job.offer.id}|${job.stage}|${goal.x}|${goal.z}`, stop, place: { x: goal.x, z: goal.z }, look: this.folkLook(job),
      // (a passenger is dropped where nobody waits; two share a taxi)
      wait: !rides ? 1 : !up ? 0 : job.offer.via ? 2 : 1,
    });
  }

  /** Up to three offers of one kind from where the player is, their places in words. */
  async offers(kind: JobKind): Promise<Offer[]> {
    const list = await this.offersOf(kind);
    if (this.folkOn && list.length) await this.wordsFor(list.flatMap((o) => this.sitesOfOffer(o)));
    return list;
  }

  private async offersOf(kind: JobKind): Promise<Offer[]> {
    if (kind === 'ride' && !this.rideOn) return [];
    if (kind === 'express') return this.expressOffers();
    if (kind === 'cargo') return this.cargoOffers();
    if (kind === 'freight') return this.freightOffers();
    if (kind === 'airport') return this.airportOffers();
    if (kind === 'sentral') return this.sentralOffers();
    if (kind === 'courier') return this.courierOffers();
    if (kind === 'tour') return this.tourOffers();
    await this.load();
    // (E3a: the malls that raise the ride surge are in services.json; without it, hotels alone count)
    if (kind === 'ride' && !this.services && this.time - this.servicesFailed >= SERVICES_RETRY) await this.loadServices().catch(() => null);
    const g = this.graph!, p = this.host.player.position;
    const stopping = (e: number) => isStoppingEdge(g, e);
    // (E3b: the passenger rating shapes the offers of the kinds it rates: short ones only below 4.0, nearer pick-ups
    // from 4.5 up, and below 4.0 a ride's surge held low)
    const rating = this.ratingOn && rated(kind) ? this.book.rating : undefined;
    const list = makeOffers(kind as Exclude<JobKind, 'airport' | 'sentral' | 'courier' | 'tour'>, this.sites!, p.x, p.z, {
      rand: this.rand, nextId: this.nextOffer, taper: this.econ, rating,
      road: (ax, az, bx, bz) => g.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping })?.length ?? null,
    });
    if (kind === 'ride') {
      // E3a: the surge of each ride is fixed now, from the weather and hour of this moment and its pick-up's neighbours
      const now = { rain: this.host.world.weather.rain, hour: this.host.world.hour };
      this.hotels ??= this.sites!.filter((s) => s.group === 'stay');
      const malls = this.services?.byGroup.get('mall') ?? [];
      // (E12a: a ride to or from a running city event's place takes the event surge too, and in the hour after a parade,
      // the regatta or the countdown its crowd's rides home come first)
      const ev = this.eventsDesk;
      if (ev) list.unshift(...ev.crowdOffers(this.homesOf() ?? [], p.x, p.z, {
        rand: this.rand, nextId: this.nextOffer + list.length, taper: this.econ,
        road: (ax, az, bx, bz) => g.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping })?.length ?? null,
      }));
      for (const o of list) surgeOffer(o, now, this.hotels, malls, rating === undefined ? undefined : surgeCap(rating), false, !!o.event || !!ev?.rideEvent(o));
      // E3c: the requests waiting at hot spots come first, priced now as every ride is (the rating's gate, the surge of
      // this moment; the level below)
      this.bursts = this.bursts.filter((b) => live(b, this.time));
      if (this.hotOn && this.bursts.length) {
        list.unshift(...hotOffers(this.bursts, {
          nextId: this.nextOffer + list.length, ...now, hotels: this.hotels, malls, rating,
          approach: (s) => g.route(p.x, p.z, s.x, s.z, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping })?.length ?? null,
        }));
      }
    }
    if (this.econ && kind === 'taxi' && list.length) {
      for (const [i, offer] of list.entries()) offer.passenger = i % 2 ? 'rafi' : 'mei';
      if (list.length === 1) list.push({ ...list[0], id: this.nextOffer + 1, passenger: 'rafi' });
      if (this.book.jobs.taxi >= 2) {
        const long = list[list.length - 1];
        list.push({ ...long, id: this.nextOffer + list.length, passenger: 'inez', fare: sen(long.fare + 5) });
      }
    }
    if (this.econ && kind === 'delivery' && list.length >= 2) {
      const [short, other] = list;
      const leg = (a: Site,b: Site) => g.route(a.x,a.z,b.x,b.z,{maxSnapStart:160,maxSnap:160,endEdge:stopping})?.length;
      for (const priority of ['hot','fragile'] as const) {
        const hot = priority === 'hot';
        const via = hot ? short.to : other.to, to = hot ? other.to : short.to;
        const firstLeg = hot ? short.trip : leg(short.from,via), lastLeg = leg(via,to);
        if (!firstLeg || !lastLeg || lastLeg < 80) continue;
        const trip = firstLeg + lastLeg;
        list.push({ ...short, id:this.nextOffer+list.length, via, to, priority, firstLeg, trip, fare:sen(fareFor(kind,trip)+4) });
      }
    }
    if (this.econ && kind === 'taxi' && list.length >= 2) {
      const [short, next] = list;
      const extension = g.route(short.to.x,short.to.z,next.to.x,next.to.z,{maxSnapStart:160,maxSnap:160,endEdge:stopping})?.length;
      if (extension && extension >= 80) {
        const trip = short.trip+extension;
        list.push({...short, passenger:undefined, via:short.to, to:next.to, trip, firstLeg:short.trip,
          fare:sen(fareFor('taxi',trip)+3), id:this.nextOffer+list.length});
      }
    }
    // E11b: within reach of Kuching Sentral, a bus parcel from its parcel counter comes first among the deliveries (after
    // the two-order rounds were made from the others)
    if (this.sentralOn && kind === 'delivery' && Math.hypot(p.x - PARCELS.x, p.z - PARCELS.z) <= tuning('sentral').parcelM) {
      const homes = this.homesOf(), parcel = parcelOffer(p.x, p.z, homes ? [...this.sites!, ...homes] : this.sites!, {
        rand: this.rand, nextId: this.nextOffer + list.length,
        road: (ax, az, bx, bz) => g.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping })?.length ?? null,
      });
      if (parcel) list.unshift(parcel);
    }
    // E12a: while the Food Fair runs, deliveries out of its stalls come first (homes, offices, hotels, clinics, schools)
    if (this.eventsDesk && kind === 'delivery') {
      const homes = this.homesOf() ?? [], to = [...homes, ...this.sites!.filter((x) => x.group !== 'food' && x.group !== 'worship' && x.group !== 'sight')];
      list.unshift(...this.eventsDesk.fairOffers(to, p.x, p.z, {
        rand: this.rand, nextId: this.nextOffer + list.length, taper: this.econ,
        road: (ax, az, bx, bz) => g.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping })?.length ?? null,
      }));
    }
    // A short starter commission follows the same physical lane as precision practice.
    const laneStop = (along:number,name:string):Site => {
      const [x,z] = CHINA.toWorld(along,0);
      return {x,z,group:'landmark',name};
    };
    const from = laneStop(LANE_ALONG[0],'Jalan China · Main Bazaar end');
    const approach = Math.hypot(p.x-from.x,p.z-from.z);
    if (this.econ && kind !== 'ride' && approach < 120 && starterOpen(this.book.trials,kind)) {
      const via = laneStop(LANE_ALONG[1],'Jalan China · middle frontage'), to = laneStop(LANE_ALONG[2],'Jalan China · Carpenter end');
      list.push({id:this.nextOffer+list.length,starter:true,kind,from,via,to,approach,trip:66,firstLeg:33,
        priority:kind === 'delivery' ? 'hot' : undefined, fare:kind === 'delivery' ? 5 : 6});
    }
    // E3b: the player's level of this kind raises every fare but the once-a-day starter's (after the surge: the level
    // is pay on top of it, never part of it)
    if (this.ratingOn) { const level = levelOf(this.book.clean[kind]); for (const o of list) if (!o.starter) levelOffer(o, level); }
    this.nextOffer += list.length;
    for (const o of list) { this.street(o.from); this.street(o.to); }
    this.offersShown = list;
    return list;
  }

  /**
   * E4a: up to three kapcai express runs from where the player is (none until they unlock, or off a kapcai). The kapcai
   * route profile is searched only here and for the GPS of a run in hand.
   */
  private async expressOffers(): Promise<Offer[]> {
    if (!this.expressOn || this.expressView().block) return [];
    await this.load();
    const g = this.graph!, p = this.host.player.position, stopping = (e: number) => isStoppingEdge(g, e);
    const opts = { maxSnapStart: 250, maxSnap: 160, endEdge: stopping };
    const list = makeExpressOffers(this.sites!, p.x, p.z, {
      rand: this.rand, nextId: this.nextOffer, taper: this.econ,
      kapcai: (ax, az, bx, bz) => {
        const r = g.route(ax, az, bx, bz, { ...opts, profile: 'kapcai' });
        if (!r) return null;
        let lanes = 0;
        for (let i = 0; i < r.segEdge.length; i++) if (r.segEdge[i] >= 0 && g.typeOf(r.segEdge[i]) === 'service') lanes += r.cum[i + 1] - r.cum[i];
        return { length: r.length, lanes };
      },
      car: (ax, az, bx, bz) => g.route(ax, az, bx, bz, opts)?.length ?? null,
    });
    if (this.ratingOn) { const level = levelOf(this.book.clean.express); for (const o of list) levelOffer(o, level); }
    this.nextOffer += list.length;
    for (const o of list) { this.street(o.from); this.street(o.to); }
    this.offersShown = list;
    return list;
  }

  /**
   * E4b: up to three pickup cargo runs from where the player is (and in the dawn window a dawn market run first); none
   * until they unlock, or out of a pickup. The sources and the homes are services.json's, the shops and restaurants
   * jobs.json's.
   */
  private async cargoOffers(): Promise<Offer[]> {
    if (!this.cargoOn || this.cargoView().block) return [];
    await this.load();
    const s = this.services ?? (this.time - this.servicesFailed >= SERVICES_RETRY ? await this.loadServices().catch(() => null) : null);
    if (!s) return [];
    const g = this.graph!, p = this.host.player.position, stopping = (e: number) => isStoppingEdge(g, e);
    this.cargoPlaces ??= {
      sources: this.servicesAs(s, 'cargo'), markets: this.servicesAs(s, 'market'),
      drops: [...this.servicesAs(s, 'flats'), ...this.servicesAs(s, 'terrace'), ...this.sites!.filter((x) => x.group === 'shop' || x.group === 'food')],
    };
    const list = makeCargoOffers(this.cargoPlaces, p.x, p.z, {
      rand: this.rand, nextId: this.nextOffer, taper: this.econ, hour: this.host.world.hour,
      road: (ax, az, bx, bz) => g.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping })?.length ?? null,
    });
    // E12b: in durian season one more offer: a durian load from a fruit seller or a market to a home or restaurant
    if (this.durianOn && durianSeason(pageCalendar().date)) {
      this.durianSellers ??= [...fruitSellers(), ...this.cargoPlaces.markets];
      const d = durianOffer(this.durianSellers, this.cargoPlaces.drops, p.x, p.z, {
        rand: this.rand, nextId: this.nextOffer + list.length, taper: this.econ,
        road: (ax, az, bx, bz) => g.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping })?.length ?? null,
      });
      if (d) list.push(d);
    }
    if (this.ratingOn) { const level = levelOf(this.book.clean.cargo); for (const o of list) levelOffer(o, level); }
    this.nextOffer += list.length;
    for (const o of list) { this.street(o.from); this.street(o.to); }
    this.offersShown = list;
    return list;
  }

  /**
   * E6a: up to three courier rounds (3, 4 and 5 parcels) from the post offices and depots nearest the player (and the
   * bus parcel counter at Kuching Sentral, with Sentral work on); none until they unlock. Each round's legs are searched
   * once, in the GPS's order, to price it; the level of courier work raises the fare (and so the bonus).
   */
  private async courierOffers(): Promise<Offer[]> {
    if (!this.courierOn || this.courierView().block) return [];
    await this.load();
    const s = this.services ?? (this.time - this.servicesFailed >= SERVICES_RETRY ? await this.loadServices().catch(() => null) : null);
    if (!s) return [];
    const g = this.graph!, p = this.host.player.position, stopping = (e: number) => isStoppingEdge(g, e);
    this.courierPlaces ??= {
      sources: [...this.servicesAs(s, 'courier'), ...(this.sentralOn ? PARCEL_COUNTERS : [])],
      drops: [...this.servicesAs(s, 'flats'), ...this.servicesAs(s, 'terrace'), ...this.sites!.filter((x) => COURIER_TO.includes(x.group))],
    };
    const list = makeCourierOffers(this.courierPlaces, p.x, p.z, {
      rand: this.rand, nextId: this.nextOffer, taper: this.econ,
      road: (ax, az, bx, bz) => g.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping })?.length ?? null,
    });
    if (this.ratingOn) { const level = levelOf(this.book.clean.courier); for (const o of list) levelOffer(o, level); }
    this.nextOffer += list.length;
    for (const o of list) { this.street(o.from); for (const d of o.drops ?? []) this.street(d); }
    this.offersShown = list;
    return list;
  }

  /** E6a: why courier rounds cannot be taken now ('' when they can), the Jobs row's line, and the rule. */
  private courierView(): NonNullable<PhoneStatus['courier']> {
    const done = Object.values(this.book.jobs).reduce((s, n) => s + n, 0), block = courierBlock(done), c = tuning('fares').courier;
    return {
      block, line: block || `${c.dropsMin}-${c.dropsMax} parcels, any order · any vehicle`,
      rule: `Collect ${c.dropsMin}-${c.dropsMax} parcels at a post office or depot${this.sentralOn ? ' (or the bus parcel counter at Kuching Sentral)' : ''} and hand them over in any order: the GPS leads to the nearest drop left, or pick the next one on the job card. ${formatRM(c.perDrop)} a drop + ${formatRM(c.perKm)} a km of the round, paid at each drop; every parcel handed over inside the round's time pays a ${Math.round(c.roundBonus * 100)} % round bonus. Give up part-way and the drops made stay paid.`,
    };
  }

  /** E6a: the GPS to another drop of the round in hand (one not yet made), picked on the phone's job card. */
  private courierNext(i: number): void {
    const job = this.job;
    if (!job || job.offer.kind !== 'courier' || job.stage !== 'dropoff' || job.done?.[i] !== false || job.next === i) return;
    job.next = i;
    this.save();
    this.route();
    this.showJob();
    this.host.toast(`Next drop: ${describeSite(goalOf(job))}. The GPS leads there.`, 3);
    this.phone.refresh();
  }

  /** E4b: the places of a services.json group as job places (their mapped street already known). */
  /**
   * E11a: deadline transfers from hotels near the player (the Departure Hall at any hour, the sunset cruise and the
   * fountain show before they begin). The level of airport work raises their fare, not the on-time bonus.
   */
  private async airportOffers(): Promise<Offer[]> {
    if (!this.airportOn) return [];
    await this.load();
    const g = this.graph!, p = this.host.player.position, stopping = (e: number) => isStoppingEdge(g, e);
    const list = transferOffers(this.sites!, p.x, p.z, this.host.world.hour, {
      rand: this.rand, nextId: this.nextOffer,
      road: (ax, az, bx, bz) => g.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping })?.length ?? null,
    });
    if (this.ratingOn) { const level = levelOf(this.book.clean.airport); for (const o of list) levelOffer(o, level); }
    this.nextOffer += list.length;
    for (const o of list) this.street(o.from);
    this.offersShown = list;
    return list;
  }

  /**
   * E11a: a landed flight's passenger for the car at the head of the taxi queue: a place in town at its zone's fixed
   * fare, aboard at once (the queue is at the kerb), and the GPS to the drop-off. False when no place could be made.
   */
  private async airportPassenger(f: Flight): Promise<boolean> {
    await this.load();
    const d = this.host.driving;
    if (this.job || !d.active || !hasBoot(d.kind, true)) return false;
    const g = this.graph!, stopping = (e: number) => isStoppingEdge(g, e);
    const o = passengerOffer(f, this.sites!, {
      rand: this.rand, nextId: this.nextOffer++,
      road: (ax, az, bx, bz) => g.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping })?.length ?? null,
    });
    if (!o || this.job) return false;
    if (this.ratingOn) levelOffer(o, levelOf(this.book.clean.airport));
    this.street(o.to);
    if (this.stopRun) this.endStop('Practice ended when the passenger got in.');
    // (the passenger is at the kerb, by the car: aboard now, and the trip's clock starts)
    this.job = { offer: o, stage: 'dropoff', time: 0, crashes: 0, harsh: false };
    this.save();
    this.route();
    const secs = Math.round(parTime(o.trip) / 5) * 5;
    this.host.toast(`A passenger from ${f.from} with two suitcases: to ${describeSite(o.to)}. Zone ${o.zone}, fixed fare ${formatRM(o.fare)} + tip; full tip inside ${secs} s.`, 6);
    this.showJob();
    this.phone.refresh();
    return true;
  }

  /**
   * E11b: the bus passengers waiting at the rank at Kuching Sentral, as offers: each one's trip looked up on the road
   * once (kept with the passenger), the approach from the player now. The level of the work raises their fares.
   */
  private async sentralOffers(): Promise<Offer[]> {
    const desk = this.sentralDesk;
    if (!desk) return [];
    await this.load();
    const g = this.graph!, p = this.host.player.position, stopping = (e: number) => isStoppingEdge(g, e);
    const road = (ax: number, az: number, bx: number, bz: number) => g.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping })?.length ?? null;
    const now = this.time, waiting = desk.waiting.filter((w) => w.until > now), list: Offer[] = [];
    const approach = waiting.length ? road(p.x, p.z, RANK.x, RANK.z) : null;
    for (const w of waiting) {
      if (w.trip === undefined) w.trip = road(RANK.x, RANK.z, w.to.x, w.to.z);
      const o = requestOffer(w, approach, w.trip, this.nextOffer + list.length);
      if (o) list.push(o);
    }
    if (this.ratingOn) { const level = levelOf(this.book.clean.sentral); for (const o of list) levelOffer(o, level); }
    this.nextOffer += list.length;
    for (const o of list) this.street(o.to);
    this.offersShown = list;
    return list;
  }

  /**
   * E6c: tours from the hotels near the player (jobs.json's `stay` places), each to three landmarks with tour stops and
   * back; the loop's legs searched on the road (tour.ts `makeTour`). The level of the work raises the fare.
   */
  private async tourOffers(): Promise<Offer[]> {
    if (!this.tourOn) return [];
    await this.load();
    const g = this.graph!, p = this.host.player.position, stopping = (e: number) => isStoppingEdge(g, e);
    this.tourSights ??= sightsOf(this.host.world.landmarks.landmarks);
    const list = tourOffers(this.sites!, this.tourSights, p.x, p.z, {
      rand: this.rand, nextId: this.nextOffer,
      road: (ax, az, bx, bz) => g.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping })?.length ?? null,
    });
    if (this.ratingOn) { const level = levelOf(this.book.clean.tour); for (const o of list) levelOffer(o, level); }
    this.nextOffer += list.length;
    for (const o of list) this.street(o.from);
    this.offersShown = list;
    return list;
  }

  /** E6c: the Tours row and screen: the unlock (passenger rides, the rating, and with E6b the landmarks photographed), a car, and the rule. */
  private tourViewNow(): TourView {
    const d = this.host.driving;
    return tourView(ridesDone(this.book.jobs), this.ratingOn ? this.book.rating : null, canCarry(d.kind, d.active), d.active && d.kind === 'kapcai', this.photoOn ? this.book.album.shots.length : null);
  }

  /** E6c, four times a second on a tour's way: the hold at its next stop, in view of the landmark. */
  private stepTourStop(job: Job): void {
    const stop = nextStop(job)!, d = this.host.driving, p = d.active ? d.car : this.host.player.position;
    const dt = Math.min(1, Math.max(0, this.time - this.tourClock));
    this.tourClock = this.time;
    // (the tourist is in the car: out of it, or in no car, nothing is held)
    const near = canCarry(d.kind, d.active) ? Math.hypot(stop.x - p.x, stop.z - p.z) : Infinity;
    const hold = holdStop(job, dt, near, d.active ? d.car.speed : 0);
    if (hold === 'start') this.host.toast(`In view of ${stop.name}: the tourist takes photographs. Stand still ${tuning('tour').stopSeconds} s.`, 3);
    if (hold !== 'done') return;
    this.host.toast(stopToast(job, true, stop.name ?? 'the landmark'), 4);
    this.afterTourStop();
  }

  /** E6c: the phone's "Skip this stop": on to the next stop (or back to the hotel), with no pay for this one. */
  private skipTourStop(): void {
    const job = this.job, stop = job ? nextStop(job) : null;
    if (!job || !stop || !skipStop(job)) return;
    this.host.toast(stopToast(job, false, stop.name ?? 'the landmark'), 4);
    this.afterTourStop();
  }

  private afterTourStop(): void {
    this.brake = null;
    this.beacon.visible = false; this.beaconAt = null; this.goalStop = null;
    this.save();
    this.route();
    this.showJob();
    this.phone.refresh();
  }

  /** E6c: the job card's pay line for a tour ("RM 13.80 + RM 4.00 a stop (1 of 3 made) + RM 4.00 for all + tip"). */
  private tourPayText(job: Job): string {
    const n = job.offer.stops?.length ?? 0, f = tuning('fares').tour, t = tuning('tour');
    const passed = job.stage === 'dropoff' ? job.at ?? 0 : 0, seen = job.stage === 'dropoff' ? job.seen ?? 0 : 0;
    return `${formatRM(job.offer.fare)} + ${formatRM(f.perStop)} a stop${passed ? ` (${seen} of ${n} made)` : ''}${passed > seen ? ' · no bonus' : ` + ${formatRM(t.allStops)} for all`} + tip`;
  }

  /** E6c: the toast when a tour is paid. */
  private tourPaid(job: Job, pay: Payout, extras: string, standing: string): string {
    const n = job.offer.stops?.length ?? 0, seen = job.seen ?? 0, all = n > 0 && seen === n;
    return `Tour paid: ${formatRM(pay.fare)}${extras ? ` (${extras})` : ''}, ${seen} of ${n} stops${all ? `, with ${formatRM(tuning('tour').allStops)} for all ${n}` : ', no bonus'}${pay.tip > 0 ? ` + ${formatRM(pay.tip)} tip${pay.streak > 0 ? ` (streak ${bonusText(pay.streak)})` : ''}` : ', no tip'}. ${standing || 'The phone has more jobs.'}`;
  }

  /** E11b: the tamans' homes (services.json's flats and terraces) as job places; null while services.json loads. */
  private homesOf(): Site[] | null {
    if (this.sentralHomes) return this.sentralHomes;
    const s = this.services;
    if (!s) {
      if (!this.servicesLoading && this.time - this.servicesFailed >= SERVICES_RETRY) void this.loadServices().catch(() => undefined);
      return null;
    }
    return (this.sentralHomes = HOME_GROUPS.flatMap((g) => this.servicesAs(s, g as CargoGroup)));
  }

  /** E11b: the GPS (at the wheel) or a walking route to the taxi rank at Kuching Sentral. */
  private toSentral(): void {
    void this.host.minimap.routeTo(this.target('sentral-rank', 'the taxi rank, Kuching Sentral', RANK.x, RANK.z), this.host.driving.active ? 'drive' : 'walk');
  }

  /** E11a: the GPS (at the wheel) or a walking route to the Arrival Hall kerb. */
  private toKerb(): void {
    void this.host.minimap.routeTo(this.target('airport-kerb', 'the Arrival Hall kerb', KERB.x, KERB.z), this.host.driving.active ? 'drive' : 'walk');
  }

  /**
   * E14: up to three freight hauls from where the player is, from the port roads, yards and factories to warehouses,
   * building sites, builders' merchants and markets; none without a lorry of the player's own at the wheel.
   */
  private async freightOffers(): Promise<Offer[]> {
    if (!this.freightOn || this.freightView().block) return [];
    await this.load();
    const g = this.graph;
    if (!g) return [];
    const p = this.host.player.position, stopping = (e: number) => isStoppingEdge(g, e);
    this.freightAt ??= freightPlaces(freightFile as FreightFile);
    const list = makeFreightOffers(this.freightAt, p.x, p.z, {
      rand: this.rand, nextId: this.nextOffer, taper: this.econ,
      road: (ax, az, bx, bz) => g.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping })?.length ?? null,
    });
    if (this.ratingOn) { const level = levelOf(this.book.clean.freight); for (const o of list) levelOffer(o, level); }
    this.nextOffer += list.length;
    this.offersShown = list;
    return list;
  }

  /** E14: why freight cannot be hauled now ('' when it can): a lorry of the player's own, at its wheel. */
  private freightView(): NonNullable<PhoneStatus['freight']> {
    const d = this.host.driving;
    return { block: freightBlock(this.book.owned.some((o) => o.kind === 'lorry'), d.active && d.kind === 'lorry') };
  }

  private servicesAs(s: ServicePlaces, group: CargoGroup): Site[] {
    return (s.byGroup.get(group) ?? []).map((q) => ({ x: q.x, z: q.z, group, street: q.street }));
  }

  /** E4b: why cargo runs cannot be taken now ('' when they can), the dawn market run, and the way to a pickup. */
  private cargoView(): NonNullable<PhoneStatus['cargo']> {
    const d = this.host.driving, done = Object.values(this.book.jobs).reduce((s, n) => s + n, 0);
    const inPickup = d.active && d.kind === 'pickup', block = cargoBlock(done, inPickup);
    const c = tuning('fares').cargo;
    return {
      block, dawn: isDawn(this.host.world.hour) ? `Dawn market run: x${c.dawnFactor} until ${String(c.dawnToHour).padStart(2, '0')}:00` : '',
      pickupNear: !block || inPickup || done < tuning('unlocks').cargoJobs ? null : this.taxiNear('pickup'),
    };
  }

  /** E4b: the load in the pickup's bed now: the units of a cargo run on its drop-off leg, in the pickup; else none. */
  private syncLoad(): void {
    const job = this.job, d = this.host.driving;
    // (E14: the pallets of a freight run on the lorry's deck)
    const units = job && job.stage === 'dropoff' && ((job.offer.kind === 'cargo' && d.kind === 'pickup') || (job.offer.kind === 'freight' && d.kind === 'lorry')) ? job.offer.units ?? 1 : 0;
    if (d.load !== units) d.setLoad(units);
  }

  /** E4a: why express runs cannot be taken now ('' when they can), the district the player is in, and the way to a kapcai. */
  private expressView(): NonNullable<PhoneStatus['express']> {
    const d = this.host.driving, b = this.book, done = Object.values(b.jobs).reduce((s, n) => s + n, 0);
    const onKapcai = d.active && d.kind === 'kapcai', p = this.host.player.position;
    const block = expressBlock(done, onKapcai);
    return { block, district: inOldTown(p) ? districtOf(p) : '', kapcaiNear: !block || onKapcai || done < tuning('unlocks').expressJobs ? null : this.taxiNear('kapcai') };
  }

  private view(o: Offer): OfferView {
    // (E6a: a courier round: its drops listed, the pay a drop and the bonus with its time)
    if (o.kind === 'courier') {
      const n = o.drops?.length ?? 0;
      return {
        id: o.id, from: describeSite(o.from), to: `${n} drops: ${(o.drops ?? []).map((d) => describeSite(d)).join(' · ')}`,
        meta: `${n} parcels, any order · ${formatRM(dropPay(o, 0))} a drop · round bonus ${formatRM(maxBonus(o))} inside ${clockLeft(roundTime(o))} · ${o.level ? `Level ${o.level}: ${bonusText(levelBonus(o.level))} pay · ` : ''}${formatDistance(o.approach)} away · ${formatDistance(o.trip)} round`,
        fare: `${formatRM(o.fare)} + bonus`,
      };
    }
    const hot = o.hot ? this.bursts.find((b) => b.kind === o.hot) : undefined;
    return {
      id: o.id, from: describeSite(o.from), to: o.kind === 'tour' ? `${o.stops!.map((x) => x.name).join(', ')}, and back` : o.via ? describeSite(o.via)+' → '+describeSite(o.to) : describeSite(o.to),
      meta: (o.kind === 'tour' ? `${o.stops!.length} stops in view · ${formatRM(tuning('fares').tour.perStop)} a stop, ${formatRM(tuning('tour').allStops)} for all · ` : '') + (o.kind === 'sentral' ? `The bus from ${o.bus} · ${this.sentralLeft(o)} · ${o.shuttle ? 'airport shuttle, fixed fare · ' : `${o.dawn ? `dawn x${tuning('fares').sentral.dawnFactor} · ` : ''}on the meter · `}` : '') + (o.parcel ? 'Bus parcel · ' : '') + (o.transfer ? `${DEADLINE_WORD[o.transfer]} ${clockLeft(o.deadline ?? 0)} after the pick-up · on time ${formatRM(o.bonus ?? 0)} more · ${o.zone ? `zone ${o.zone} fixed fare · ` : 'on the meter · '}` : '') + (hot ? `${HOT_WORD[hot.kind]} · ${timeLeft(hot, this.time)} left · ` : '') + (o.starter ? 'Once a day · ' : '') + (o.kind === 'ride' ? (o.surge && o.surge > 1 ? `Surge ${surgeText(o.surge, o.surgeWhy ?? [])} · ` : 'No surge · ') : '') + (o.level ? `Level ${o.level}: ${bonusText(levelBonus(o.level))} pay${o.surge && o.surge > 1 ? ', not part of the surge' : ''} · ` : '') + (o.kind === 'express' ? `Back lanes ${formatDistance(o.lanes ?? 0)} · full tip inside ${Math.round(parTime(o.trip, 'express'))} s · ` : '') + (o.event && o.kind === 'delivery' ? `Food Fair x${tuning('events').factor} · ` : '') + (o.event && o.kind === 'ride' ? 'Crowd going home · ' : '') + (o.kind === 'cargo' ? `${o.durian ? 'Durian season · bruises: every knock costs pay · ' : ''}${o.dawn ? `Dawn market run x${tuning('fares').cargo.dawnFactor} · ` : ''}Load ${o.units ?? 1} unit${o.units === 1 ? '' : 's'} · ` : '') + (o.kind === 'freight' ? `${o.units ?? 1} pallet${o.units === 1 ? '' : 's'} · every knock costs the load · ` : '') + (o.passenger ?passengers[o.passenger]+' · ' : o.via && o.kind === 'taxi' ? 'Shared taxi · two passenger stops · RM 4 clean-run tip · ' : o.via ? 'Two orders · '+(o.priority === 'hot' ? 'Hot lunch first for punctuality' : 'Glass jars first for safe handling')+' · ' : '') + `${formatDistance(o.approach)} away · ${formatDistance(o.trip)} trip`,
      fare: o.kind === 'tour' ? `up to ${formatRM(tourMost(o))} + tip` : o.kind === 'cargo' || o.kind === 'freight' ? `${formatRM(o.fare)} × load` : o.transfer ? `${formatRM(o.fare)} + ${formatRM(o.bonus ?? 0)} on time` : `${formatRM(o.fare)} + tip`,
      ...(o.hot ? { hot: true } : {}),
    };
  }

  accept(o: Offer): void {
    if (this.ferry?.active) { this.host.toast('Step ashore from the tambang first.', 3); return; }
    if (this.trialsDesk?.run) { this.host.toast('Finish or stop the time trial first.', 3); return; }
    if (o.kind === 'taxi' && !(this.host.driving.active && this.host.driving.kind === 'taxi')) {
      this.host.toast('Get back into the taxi to take this fare.', 3);
      return;
    }
    if (o.kind === 'ride' && !canCarry(this.host.driving.kind, this.host.driving.active)) {
      this.host.toast(this.rideBlock(), 3);
      return;
    }
    // (E4a: an express run is taken on a kapcai, once unlocked)
    if (o.kind === 'express' && (!this.expressOn || this.expressView().block)) {
      this.host.toast(this.expressOn ? this.expressView().block : 'Kapcai express is off.', 3);
      return;
    }
    // (E4b: a cargo run is taken in a pickup, once unlocked)
    if (o.kind === 'cargo' && (!this.cargoOn || this.cargoView().block)) {
      this.host.toast(this.cargoOn ? this.cargoView().block : 'Pickup cargo is off.', 3);
      return;
    }
    // (E14: freight is hauled in the player's own lorry)
    if (o.kind === 'freight' && (!this.freightOn || this.freightView().block)) {
      this.host.toast(this.freightOn ? this.freightView().block : 'Lorry freight is off.', 3);
      return;
    }
    // (E11a: a traveller and their luggage go in a car with a boot)
    if (o.kind === 'airport' && (!this.airportOn || !hasBoot(this.host.driving.kind, this.host.driving.active))) {
      this.host.toast(this.airportOn ? (this.host.driving.active ? 'Two suitcases do not fit on a kapcai: a transfer needs a car with a boot.' : 'A transfer needs a car with a boot: get into one first.') : 'Airport work is off.', 3);
      return;
    }
    // (E11b: a bus passenger and their bags go in a car with a boot; they may have gone from the rank)
    if (o.kind === 'sentral') {
      if (!this.sentralDesk || !hasBoot(this.host.driving.kind, this.host.driving.active)) {
        this.host.toast(this.sentralDesk ? (this.host.driving.active ? 'Bags and a kapcai do not mix: bus passengers ride in a car with a boot.' : 'Bus passengers ride in a car with a boot: get into one first.') : 'Kuching Sentral work is off.', 3);
        return;
      }
      if (this.job) return;
      if (!this.sentralDesk.take(o)) {
        this.host.toast('That passenger has gone: they found another taxi.', 3);
        this.phone.sentralChanged();
        return;
      }
    }
    // (E6a: courier rounds once unlocked; any vehicle, or on foot)
    if (o.kind === 'courier' && (!this.courierOn || this.courierView().block)) {
      this.host.toast(this.courierOn ? this.courierView().block : 'Courier rounds are off.', 3);
      return;
    }
    // (E6c: a tourist rides in a car, once tours are open)
    if (o.kind === 'tour' && (!this.tourOn || this.tourViewNow().block)) {
      this.host.toast(this.tourOn ? this.tourViewNow().block : 'Tours are off.', 3);
      return;
    }
    if (o.starter && !starterOpen(this.book.trials, o.kind)) return;
    // (E3c: a hot spot's request is gone once its burst has run out, though the phone may still show it)
    if (o.hot && !this.bursts.some((b) => live(b, this.time) && b.requests.some((r) => r.from === o.from && r.to === o.to))) {
      this.host.toast('That request has gone: the passenger found another way.', 3);
      this.phone.hotChanged();
      return;
    }
    if (this.stopRun) this.endStop('Practice ended when you took the job.');
    if (this.job) return;
    this.job = startRound(startJob(o));
    // (E3c: a hot spot's request, once taken, is no longer waiting there)
    if (o.hot) takeRequest(this.bursts, o);
    this.save();
    this.route();
    const where = describeSite(o.from);
    this.host.toast(o.kind === 'courier' ? `Courier round accepted: ${o.drops?.length ?? 0} parcels. Collect them at ${where}.` : o.kind === 'tour' ? `Tour accepted. Collect the tourist at ${where}: then ${o.stops!.map((x) => x.name).join(', ')}, and back.` : o.kind === 'sentral' ? `${o.shuttle ? 'Airport shuttle' : 'Fare'} accepted. Collect the passenger off the bus from ${o.bus}: ${where}.` : o.parcel ? `Parcel accepted. Collect it at ${where}.` : o.transfer ? `${TRANSFER_TITLE[o.transfer]} accepted. Collect the traveller: ${where}. ${DEADLINE_WORD[o.transfer]} ${clockLeft(o.deadline ?? 0)} after the pick-up.` : o.kind === 'cargo' ? `Cargo booked: ${o.units ?? 1} unit${o.units === 1 ? '' : 's'}${o.durian ? ' of durians' : ''}${o.dawn ? ' for the dawn market run' : ''}. Load it at ${where}.` : o.kind === 'express' ? `Express order accepted. Collect it: ${where}. The GPS takes the back lanes.` : o.kind === 'taxi' ? `Fare accepted. Collect the passenger: ${where}.` : o.kind === 'ride' ? `Ride accepted${o.surge && o.surge > 1 ? ` at ${surgeLabel(o.surge)}` : ''}. Collect the passenger: ${where}.` : `Order accepted. Collect it: ${where}.`, 4);
    this.showJob();
  }

  cancelJob(): void {
    const job = this.job;
    if (!job) return;
    this.host.life?.jobPeople?.cancel(job.stage === 'dropoff' && this.carries(job.offer) && this.host.driving.active && Math.abs(this.host.driving.car.speed) < 2.5, this.folkPlayer(), this.folkY(), this.folkLook(job));
    this.job = null;
    // (E6a: a round given up part-way: the drops made stay paid, no bonus, the other parcels go back to the depot)
    if (job.offer.kind === 'courier') {
      const a = abandoned(job);
      this.host.toast(a.done ? `Round given up after ${a.done} of ${a.of} drops: the ${formatRM(a.paid)} paid for them is yours, with no round bonus. The other parcels go back to the depot.` : 'Round given up: the parcels go back to the depot.', 4.5);
    }
    // E3b: giving up with the passenger or order aboard ends the streak, and a passenger rates it as a late ride (with
    // its collisions and a harsh stop), so it is no way out of a bad rating
    if (this.ratingOn && job.stage === 'dropoff') {
      this.book.streak = 0;
      if (rated(job.offer.kind)) {
        const was = this.book.rating;
        this.book.rating = nextRating(was, { onTime: false, crashes: job.crashes, harsh: !!job.harsh });
        this.host.toast(`The passenger got out early: rating ${starsText(this.book.rating)} ★${shortOnly(this.book.rating) && !shortOnly(was) ? ` · short offers only until ${starsText(tuning('rating').shortOffersBelow)}` : ''}.`, 3.5);
      }
    }
    this.brake = null;
    this.save();
    if (this.host.minimap.nav?.target.id === JOB_ID) this.host.minimap.clearRoute();
    this.beacon.visible = false; this.beaconAt = null; this.goalStop = null;
    this.showJob();
  }

  private target(id: string, name: string, x: number, z: number): Landmark {
    const [lat, lon] = worldToGeo(x, z);
    return { id, name, kind: 'job', lat, lon, x, z };
  }

  private wordsOfJob: Job | null = null;

  /** Point the GPS (or the walking route, on foot) at the place the job is heading for. */
  route(): void {
    const job = this.job;
    if (!job) return;
    if (!this.graph) {
      void this.load().then(() => { if (this.job === job) this.route(); }).catch(() => this.host.toast('Directions unavailable. Try Show the route again.',4));
      return;
    }
    // (N3-M1: a job loaded with the game, or taken elsewhere than in the list: its places in words when they are there)
    if (this.folkOn && this.wordsOfJob !== job) {
      this.wordsOfJob = job;
      void this.wordsFor(this.sitesOfOffer(job.offer)).then(() => { if (this.job === job) this.showJob(); });
    }
    const goal = goalOf(job), g = this.graph;
    const snap = g ? g.snap(goal.x, goal.z, 160, undefined, (e) => isStoppingEdge(g, e))[0] : undefined;
    this.goalStop = snap ? { x: snap.x, z: snap.z } : null;
    // (E4a: an express run's GPS shows the kapcai's route, through the back lanes)
    // (E11b: a pick-up that is reached at once, as at the taxi rank at Kuching Sentral, asks for the drop-off's route
    // while the pick-up's is still loading; queued, the drop-off's comes last instead of being dropped)
    const name = `${job.stage === 'pickup' ? 'pick-up' : nextStop(job) ? 'tour stop' : 'drop-off'}: ${describeSite(goal)}`;
    const go = () => (this.job === job ? this.host.minimap.routeTo(this.target(JOB_ID, name, goal.x, goal.z), this.host.driving.active ? 'drive' : 'walk', job.offer.kind === 'express' ? 'kapcai' : undefined) : null);
    this.routing = this.routing.then(go, go);
  }

  /** A walking route to the nearest parked taxi (E4a: or kapcai). */
  private findTaxi(kind: 'taxi' | 'kapcai' | 'pickup' = 'taxi'): void {
    const { x, z } = this.host.player.position;
    let best: Parked | null = null, bd = Infinity;
    for (const p of this.parked) { const d = Math.hypot(p.x - x, p.z - z); if (p.drive === kind && d < bd) { bd = d; best = p; } }
    for (const p of this.kerbCars) { const d = Math.hypot(p.x - x, p.z - z); if (p.drive === kind && d < bd) { bd = d; best = p; } }
    if (best) void this.host.minimap.routeTo(this.target(TAXI_ID, `a parked ${kind}`, best.x, best.z), 'walk');
  }

  private taxiNear(kind: 'taxi' | 'kapcai' | 'pickup' = 'taxi'): number | null {
    const { x, z } = this.host.player.position;
    let bd = Infinity;
    for (const p of this.parked) if (p.drive === kind) bd = Math.min(bd, Math.hypot(p.x - x, p.z - z));
    for (const p of this.kerbCars) if (p.drive === kind) bd = Math.min(bd, Math.hypot(p.x - x, p.z - z));
    return bd === Infinity ? null : bd;
  }

  /** Four times a second: has the job's place been reached? */
  private stepJob(): void {
    const job = this.job;
    if (!job || !this.graph) return;
    const { driving, player, minimap } = this.host, goal = goalOf(job);
    const currentNav = minimap.nav;
    const nav = currentNav?.target.id === JOB_ID && currentNav.target.x === goal.x && currentNav.target.z === goal.z ? currentNav : null;
    const p = player.position;
    // The place is reached at the roadside: where the GPS route ends, or (on foot, or with the GPS pointed elsewhere)
    // the nearest point of a public road to it. The marker stands there, not over a building.
    const at = this.goalStop ?? goal;
    if (!this.beaconAt || this.beaconAt.x !== at.x || this.beaconAt.z !== at.z) {
      this.beaconAt = { x: at.x, z: at.z };
      (this.beacon.material as THREE.MeshBasicMaterial).color.setHex(job.stage === 'pickup' ? 0x35d6c2 : nextStop(job) ? 0xffc640 : 0xff5fd2);
    }
    this.beacon.visible = Math.hypot(at.x - p.x, at.z - p.z) < 400;
    this.stepFolk(job, this.goalStop);
    // (E6c: a tour's stop is made by standing still in view of its landmark, not by arriving)
    if (nextStop(job)) { this.stepTourStop(job); return; }
    const speed = driving.active ? driving.car.speed : player.speed;
    // (E6a: on a courier round, any drop left is reached, whichever the GPS is on)
    if (job.offer.kind === 'courier' && job.stage === 'dropoff') { this.stepRound(job, p, speed, nav?.stop ?? null); return; }
    const reach = job.offer.passenger === 'inez' || (job.offer.passenger === 'rafi' && job.stage === 'pickup') ? 6 : 14;
    if (!arrived(p.x, p.z, speed, goal, nav?.stop ?? null, reach) && !arrived(p.x, p.z, speed, goal, this.goalStop, reach)) return;
    if (job.offer.kind === 'taxi' && !(driving.active && driving.kind === 'taxi')) {
      this.host.toast('Passengers ride in the taxi: bring the taxi here.', 2.5);
      return;
    }
    if (job.offer.kind === 'ride' && !canCarry(driving.kind, driving.active)) {
      this.host.toast('The passenger rides in a car: bring a car here.', 2.5);
      return;
    }
    if (job.offer.kind === 'airport' && !hasBoot(driving.kind, driving.active)) {
      this.host.toast('The traveller and their luggage ride in a car with a boot: bring one here.', 2.5);
      return;
    }
    if (job.offer.kind === 'sentral' && !hasBoot(driving.kind, driving.active)) {
      this.host.toast('The passenger and their bags ride in a car with a boot: bring one here.', 2.5);
      return;
    }
    if (job.offer.kind === 'tour' && !canCarry(driving.kind, driving.active)) {
      this.host.toast('The tourist rides in a car: bring a car here.', 2.5);
      return;
    }
    // (E11a: the Departure Hall is up on the deck; the arrival lanes run below it; E11b: the shuttle's too)
    if ((job.offer.transfer === 'departure' || job.offer.shuttle) && job.stage === 'dropoff' && !onDepartureDeck(p.x, driving.active ? driving.car.y : player.position.y, p.z)) return;
    if (job.offer.kind === 'express' && !(driving.active && driving.kind === 'kapcai')) {
      this.host.toast('An express order goes by kapcai: bring the kapcai here.', 2.5);
      return;
    }
    if (job.offer.kind === 'cargo' && !(driving.active && driving.kind === 'pickup')) {
      this.host.toast(job.stage === 'pickup' ? 'Cargo goes in a pickup: bring the pickup here.' : 'The load is in the pickup: bring the pickup here.', 2.5);
      return;
    }
    if (job.offer.kind === 'freight' && !(driving.active && driving.kind === 'lorry')) {
      this.host.toast(job.stage === 'pickup' ? 'Freight goes on your lorry: bring the lorry here.' : 'The pallets are on the lorry: bring the lorry here.', 2.5);
      return;
    }
    // (N3-M1: they get in, get out, or hand over: seen only)
    this.host.life?.jobPeople?.done(!this.carries(job.offer) ? 'hand' : job.stage === 'pickup' ? 'in' : 'out', this.folkPlayer(), this.folkY());
    const pay = arrive(job, this.ratingOn ? this.book.streak : 0);
    if (!pay) {
      this.save();
      // collected: now to the customer
      this.route();
      if (job.offer.transfer) {
        this.host.toast(`Traveller aboard with their luggage. Take them to ${describeSite(goalOf(job))}. ${DEADLINE_WORD[job.offer.transfer]} in ${clockLeft(job.offer.deadline ?? 0)}: on time pays ${formatRM(job.offer.bonus ?? 0)} more.`, 5);
        this.showJob();
        return;
      }
      if (job.offer.kind === 'courier') {
        const n = job.offer.drops?.length ?? 0;
        this.host.toast(`${n} parcels collected. Hand them over in any order: the GPS leads to the nearest, ${describeSite(goalOf(job))}. Round bonus inside ${clockLeft(roundTime(job.offer))}.`, 5);
        this.showJob();
        return;
      }
      if (job.offer.kind === 'tour') {
        this.tourClock = this.time;
        this.host.toast(`Tourist aboard with their camera. First stop: ${describeSite(goalOf(job))}. Stop where the GPS ends and stand still ${tuning('tour').stopSeconds} s for the photographs.`, 5);
        this.showJob();
        return;
      }
      if (job.offer.kind === 'freight') {
        const n = job.offer.units ?? 1;
        this.host.toast(`Loaded: ${n} pallet${n === 1 ? '' : 's'} on the deck. Haul them to ${describeSite(goalOf(job))}. The lorry pulls and brakes heavier, and every knock costs the load.`, 4.5);
        this.syncLoad();
        this.showJob();
        return;
      }
      const to = describeSite(goalOf(job)), secs = job.offer.kind === 'express' ? Math.round(parTime(job.offer.trip, 'express')) : Math.round(parTime(job.offer.trip) / 5) * 5;
      this.host.toast(job.offer.via ? (job.offer.kind === 'taxi' ? (job.firstDone ? 'First passenger alighted' : 'Both passengers aboard') : job.firstDone ? 'First order delivered' : 'Both orders collected')+' · Next stop '+to : job.offer.soup ? `Laksa collected. Deliver to ${to}. Take your time and keep the bowl steady.` : job.offer.passenger ? passengers[job.offer.passenger]+' · Drive to '+to : job.offer.kind === 'cargo' ? `Loaded: ${job.offer.units ?? 1} unit${job.offer.units === 1 ? '' : 's'} in the bed. Take it to ${to}. The pickup pulls and brakes heavier, and every knock costs the load.` : job.offer.kind === 'express' ? `Order collected, still hot. Ride the back lanes to ${to}. Full tip inside ${secs} s.` : job.offer.kind === 'sentral' ? `Passenger aboard with their bags. Take them to ${to}${job.offer.shuttle ? ' for their flight' : ''}. Full tip inside ${secs} s.` : job.offer.kind !== 'delivery' ? `Passenger aboard. Take them to ${to}. Full tip inside ${secs} s.` : job.offer.parcel ? `Parcel collected from the counter. Deliver it to ${to}. Full tip inside ${secs} s.` : `Order collected. Deliver it to ${to}. Full tip inside ${secs} s.`, 4.5);
      this.syncLoad();
      this.showJob();
      return;
    }
    this.job = null;
    this.syncLoad();
    this.credit(job.offer.kind, pay.total);
    this.book.jobs[job.offer.kind]++;
    // (E13: a delivery counted at its place, which may offer a contract; a contract's order counts its day)
    // (E12b: not a durian load: the season's fruit is no regular's order, durian.ts countsForRegulars)
    if (countsForRegulars(job.offer)) this.regularsDesk?.paid(job);
    // (claimed when paid, so a round given up can be taken again the same day)
    if (job.offer.starter) claimStarter(this.book.trials, job.offer.kind);
    if (job.offer.passenger) {
      this.book.trials.taxiTip = Math.max(this.book.trials.taxiTip ?? 0, pay.tip);
      // (E3a's rule, kept with `?rating=0`: only a named passenger rates)
      if (!this.ratingOn) this.book.rating = Math.min(5, Math.max(1, this.book.rating + (job.crashes ? -0.1 : 0.1)));
    }
    const standing = this.ratingOn ? this.score(job, pay) : '';
    this.brake = null;
    this.paid.push({ kind: job.offer.kind, total: pay.total, tip: pay.tip, ...(job.offer.kind === 'cargo' || job.offer.kind === 'freight' ? { condition: job.condition ?? 1 } : {}) });
    if (minimap.nav?.target.id === JOB_ID) minimap.clearRoute();
    this.beacon.visible = false; this.beaconAt = null; this.goalStop = null;
    this.sfx.cash();
    const extras = [job.offer.surge && job.offer.surge > 1 ? `surge ${surgeLabel(job.offer.surge)}` : '', job.offer.level ? `level ${bonusText(levelBonus(job.offer.level))}` : ''].filter(Boolean).join(', ');
    // (E11a: after a zone A fare from the queue, the head of the queue waits for the player's return)
    if (job.offer.kind === 'airport' && job.offer.zone === 'A' && !job.offer.transfer) this.airportDesk?.zoneAPaid();
    if (job.offer.transfer) this.host.toast(`${TRANSFER_TITLE[job.offer.transfer]} paid: ${formatRM(pay.fare)}${extras ? ` (${extras})` : ''}${pay.onTime ? ` + ${formatRM(pay.tip)} on time` : ', late: no on-time bonus'}. ${standing || 'The phone has more jobs.'}`, standing ? 6 : 5);
    else if (job.offer.kind === 'airport') this.host.toast(`Airport fare paid: zone ${job.offer.zone} ${formatRM(pay.fare)}${extras ? ` (${extras})` : ''}${pay.tip > 0 ? ` + ${formatRM(pay.tip)} tip${pay.streak > 0 ? ` (streak ${bonusText(pay.streak)})` : ''}` : ', no tip'}.${job.offer.zone === 'A' ? ` Back at the Arrival Hall within ${clockLeft(tuning('airport').returnSeconds)}: the head of the queue.` : ''} ${standing || ''}`.trim(), 6);
    else if (job.offer.kind === 'tour') this.host.toast(this.tourPaid(job, pay, extras, standing), standing ? 6 : 5);
    else if (job.offer.kind === 'sentral') this.host.toast(`${job.offer.shuttle ? 'Airport shuttle paid' : 'Bus passenger fare paid'}: ${formatRM(pay.fare)}${job.offer.dawn ? ` (dawn x${tuning('fares').sentral.dawnFactor})` : ''}${extras ? ` (${extras})` : ''}${pay.tip > 0 ? ` + ${formatRM(pay.tip)} tip${pay.streak > 0 ? ` (streak ${bonusText(pay.streak)})` : ''}` : ', no tip'}. ${standing || 'The phone has more jobs.'}`, standing ? 6 : 5);
    else if (job.offer.kind === 'freight') this.host.toast(`Freight delivered: ${formatRM(pay.total)}, the load ${conditionText(job.condition ?? 1)} whole${(job.condition ?? 1) < 1 ? ` (of ${formatRM(job.offer.fare)})` : ''}${extras ? ` (${extras})` : ''}. ${standing || 'The phone has more jobs.'}`, standing ? 6 : 5);
    else if (job.offer.kind === 'cargo') this.host.toast(`Cargo delivered: ${formatRM(pay.total)}${job.offer.dawn ? ' (dawn market run)' : ''}, the load ${conditionText(job.condition ?? 1)} whole${(job.condition ?? 1) < 1 ? ` (of ${formatRM(job.offer.fare)})` : ''}${extras && !job.offer.dawn ? ` (${extras})` : ''}. ${standing || 'The phone has more jobs.'}`, standing ? 6 : 5);
    else this.host.toast(`${job.offer.kind === 'taxi' ? 'Fare paid' : job.offer.kind === 'ride' ? 'Ride paid' : job.offer.kind === 'express' ? 'Express delivered' : job.offer.parcel ? 'Parcel delivered' : 'Delivered'}: ${job.offer.passenger ? (job.crashes ? 'Bumpy ride · ' : 'Comfortable ride · ') : ''}${formatRM(pay.fare)}${extras ? ` (${extras})` : ''}${pay.tip > 0 ? ` + ${formatRM(pay.tip)} tip${pay.streak > 0 ? ` (streak ${bonusText(pay.streak)})` : ''}` : ', no tip'}. ${standing || 'The phone has more jobs.'}`, standing ? 6 : 5);
    this.showJob();
    this.save();
    this.phone.refresh();
  }

  /**
   * E6a: a courier round's drop-off leg, four times a second: a parcel is handed over at any drop left (at its roadside
   * stop, or where the GPS route to it ends), and paid; the GPS then leads to the nearest drop left, a leg at a time.
   * The last drop pays the round bonus and ends the round.
   */
  private stepRound(job: Job, p: { x: number; z: number }, speed: number, navStop: { x: number; z: number } | null): void {
    const g = this.graph!;
    if (this.dropStopsOf !== job) {
      this.dropStopsOf = job;
      this.dropStops = (job.offer.drops ?? []).map((d) => { const s = g.snap(d.x, d.z, 160, undefined, (e) => isStoppingEdge(g, e))[0]; return s ? { x: s.x, z: s.z } : null; });
    }
    const at = dropsLeft(job).find((i) => {
      const d = job.offer.drops![i];
      return arrived(p.x, p.z, speed, d, this.dropStops[i], 14) || (i === job.next && arrived(p.x, p.z, speed, d, navStop, 14));
    });
    if (at === undefined) return;
    // (N3-M1: who takes the parcel waits at the drop the GPS is on)
    const n = job.offer.drops!.length, met = at === (job.next ?? 0), r = handOver(job, at);
    if (!r) return;
    if (met) this.host.life?.jobPeople?.done('hand', this.folkPlayer(), this.folkY());
    this.credit('courier', r.pay);
    this.regularsDesk?.dropped(job.offer.drops![at], job);
    this.sfx.cash();
    if (!r.last) {
      this.save();
      this.route();
      const left = n - dropsDone(job);
      this.host.toast(`Parcel ${dropsDone(job)} of ${n} handed over: ${formatRM(r.pay)}. ${left} left: the GPS leads to the nearest, ${describeSite(goalOf(job))}.`, 4.5);
      this.showJob();
      this.phone.refresh();
      return;
    }
    // (the last parcel: the round bonus, the round counted as a courier job done, and the level and streak as any job)
    const pay = r.last;
    this.job = null;
    if (pay.tip > 0) this.credit('courier', pay.tip);
    this.book.jobs.courier++;
    const standing = this.ratingOn ? this.score(job, pay) : '';
    this.paid.push({ kind: 'courier', total: pay.total, tip: pay.tip });
    if (this.host.minimap.nav?.target.id === JOB_ID) this.host.minimap.clearRoute();
    this.beacon.visible = false; this.beaconAt = null; this.goalStop = null;
    const late = !pay.onTime, extras = job.offer.level ? ` (level ${bonusText(levelBonus(job.offer.level))})` : '';
    this.host.toast(`Round done: ${n} parcels, ${formatRM(pay.fare)}${extras}${pay.tip > 0 ? ` + ${formatRM(pay.tip)} round bonus${late || job.crashes ? ` (${[late ? 'late' : '', job.crashes ? `${job.crashes} bump${job.crashes === 1 ? '' : 's'}` : ''].filter(Boolean).join(', ')})` : ''}` : ', no round bonus'}. ${standing || 'The phone has more jobs.'}`, standing ? 6 : 5);
    this.showJob();
    this.save();
    this.phone.refresh();
  }

  /**
   * E3b: a harsh stop near a passenger's drop-off. Looked at every frame, but measured over windows of at least
   * `BRAKE_WINDOW` game seconds, so the rate it sees does not depend on the frame rate (a stop at 15 fps is caught as
   * at 60). The second after a collision is not braking.
   */
  private watchBrake(): void {
    const job = this.job, driving = this.host.driving;
    if (!job || !this.ratingOn || job.stage !== 'dropoff' || !rated(job.offer.kind) || !driving.active) { this.brake = null; return; }
    const car = driving.car, prev = this.brake;
    if (prev && this.time - prev.t < BRAKE_WINDOW) return;
    const now = { v: car.speed, x: car.x, z: car.z, t: this.time }, goal = goalOf(job), at = this.goalStop ?? goal;
    const toStop = Math.min(Math.hypot(at.x - car.x, at.z - car.z), Math.hypot(goal.x - car.x, goal.z - car.z));
    if (prev && !job.harsh && this.time - this.lastHit > 1 && harshBrake(prev, now, now.t - prev.t, toStop)) {
      job.harsh = true;
      this.host.toast('Harsh stop: the passenger noticed. Slow down earlier for a gentle stop.', 2.5);
    }
    this.brake = now;
  }

  /**
   * E3b: what a finished job does to the player's standing: a clean job (on time, no collision on the drop-off leg)
   * counts towards its kind's level and the streak, and a passenger rates the ride. Returns what the toast says of it.
   */
  private score(job: Job, pay: Payout): string {
    const b = this.book, kind = job.offer.kind, clean = isClean(pay.onTime, job.crashes), before = levelOf(b.clean[kind]);
    if (clean) b.clean[kind] = Math.min(b.jobs[kind], b.clean[kind] + 1);
    b.streak = nextStreak(b.streak, clean);
    const parts: string[] = [];
    if (rated(kind)) {
      const was = b.rating;
      b.rating = nextRating(was, { onTime: pay.onTime, crashes: job.crashes, harsh: !!job.harsh });
      const why = [pay.onTime ? '' : 'late', job.crashes ? 'a bump' : '', job.harsh ? 'a harsh stop' : ''].filter(Boolean);
      parts.push(`Rating ${starsText(b.rating)} ★${why.length ? ` (${why.join(', ')})` : ''}`);
      if (shortOnly(b.rating) && !shortOnly(was)) parts.push(`short offers only until ${starsText(tuning('rating').shortOffersBelow)}`);
      else if (!shortOnly(b.rating) && shortOnly(was)) parts.push('longer offers again');
    }
    const after = levelOf(b.clean[kind]);
    if (after > before) parts.push(`${SKILL_NAME[kind]} level ${after}: ${bonusText(levelBonus(after))} pay`);
    else if (clean && b.streak === tuning('skill').streakJobs) parts.push(`streak of ${b.streak}: the next clean job tips ${bonusText(tuning('skill').streakTip)}`);
    return parts.length ? parts.join(' · ') + '.' : '';
  }

  /** E3b: the rating, the levels and the streak, as the phone shows them (null with `?rating=0`). */
  private standingView(): PhoneStatus['standing'] {
    if (!this.ratingOn) return null;
    const b = this.book, kinds: JobKind[] = ['delivery', 'taxi', ...(this.rideOn ? ['ride' as const] : []), ...(this.expressOn ? ['express' as const] : []), ...(this.cargoOn ? ['cargo' as const] : []), ...(this.airportOn ? ['airport' as const] : []), ...(this.sentralOn ? ['sentral' as const] : []), ...(this.courierOn ? ['courier' as const] : []), ...(this.tourOn ? ['tour' as const] : []), ...(this.freightOn && this.book.owned.some((o) => o.kind === 'lorry') ? ['freight' as const] : [])];
    const { streakJobs, streakTip } = tuning('skill');
    return {
      rating: starsText(b.rating), short: shortOnly(b.rating), near: b.rating > tuning('rating').nearFrom,
      levels: kinds.map((k) => { const level = levelOf(b.clean[k]), next = toNextLevel(b.clean[k]); return { kind: k, name: SKILL_NAME[k], level, bonus: level ? bonusText(levelBonus(level)) : '', next }; }),
      streak: b.streak, streakOn: b.streak >= streakJobs, streakTip: bonusText(streakTip), streakJobs,
      lowCap: surgeLabel(tuning('rating').lowSurgeCap), shortBelow: starsText(tuning('rating').shortOffersBelow),
    };
  }

  // ---- money, the garage, saving ----------------------------------------------------------------------------------

  /** E2b: the upgrades of an owned vehicle (none for a hired or borrowed one, or with `?workshops=0`). */
  private upgradesOf(id: string | null | undefined): Readonly<Upgrades> {
    // (read from the save, not the desk: the saved vehicle is set up before the desk exists)
    return (this.workshopsOn && id && this.book.owned.find((o) => o.id === id)?.upgrades) || STOCK;
  }

  /** E2b: money spent that comes back (a mechanic who found no vehicle): into the wallet, out of both spending ledgers. */
  private refund(category: SpendCategory, amount: number): void {
    if (!(amount > 0)) return;
    this.money = sen(this.money + amount);
    this.book.spent = sen(Math.max(0, this.book.spent - amount));
    refundSpending(this.book.ledger, category, amount);
    refundSpending(this.session, category, amount);
    this.showMoney(true);
  }

  private repair(): void {
    const d = this.host.driving, cost = repairCost(d.damage);
    if (!this.debit('repair', cost)) return;
    d.repair();
    this.host.toast(`Repaired for ${formatRM(cost)}.`, 2.5);
    this.save();
  }

  /** Store the progress. False when the browser would not keep it (the game carries on). */
  save(): boolean {
    const s = this.book;
    s.activeJob = this.job;
    s.money = this.money;
    this.burnFuel();
    const now = this.vehicleNow();
    // (E2a: a can on its way is saved as poured in: a reload before it comes does not lose what was paid for it)
    if (this.canLeft > 0) now.fuel = pourCan(now.fuel);
    // (E2b: and a mechanic on the way as come)
    if (this.desk) now.damage = this.desk.savedDamage(now.damage);
    setCurrentVehicle(s, s.using, now);
    if (!this.econ) return writeSave(toV1(s));
    s.walker = this.walkerNow();
    return writeSave2(s);
  }

  private status(): PhoneStatus {
    const d = this.host.driving, job = this.job, cost = this.desk?.repairs ? 0 : repairCost(d.damage);
    const inTaxi = d.active && d.kind === 'taxi';
    const h = this.hireOn ? this.book.hire : null, mine = this.book.owned[0];
    return {
      money: formatRM(this.money),
      job: job && job.offer.kind === 'courier' ? this.roundCard(job) : job ? {
        title: job.offer.via ? (job.offer.kind === 'taxi' ? 'Shared taxi shuttle' : 'Two-order kitchen round') : job.offer.soup ? 'Laksa delivery' : job.offer.transfer ? TRANSFER_TITLE[job.offer.transfer] : this.jobTitle(job.offer),
        step: job.offer.kind === 'tour' && job.stage === 'dropoff' ? tourStep(job) : job.stage === 'pickup' ? (job.offer.kind === 'cargo' ? 'Load the pickup at' : job.offer.kind === 'freight' ? 'Load the lorry at' : job.offer.kind !== 'delivery' && job.offer.kind !== 'express' ? 'Collect the passenger' : 'Collect the order') : job.offer.kind === 'cargo' ? 'Carry the load to' : job.offer.kind === 'freight' ? 'Haul the pallets to' : job.offer.kind === 'express' ? 'Ride the order to' : job.offer.kind !== 'delivery' ? 'Drive the passenger to' : 'Deliver the order to',
        place: this.cardPlace(goalOf(job)),
        ...(nextStop(job) ? { skip: true } : {}),
        pay: job.offer.kind === 'tour' ? this.tourPayText(job) : job.offer.transfer ? `${formatRM(job.offer.fare)} + ${formatRM(job.offer.bonus ?? 0)} on time${job.stage === 'dropoff' ? ` · ${this.deadlineText(job)}` : ` · ${DEADLINE_WORD[job.offer.transfer]} ${clockLeft(job.offer.deadline ?? 0)} after the pick-up`}` : job.offer.kind === 'airport' ? `Zone ${job.offer.zone} · ${formatRM(job.offer.fare)} + tip` : job.offer.kind === 'sentral' ? `${formatRM(job.offer.fare)} + tip · ${job.offer.shuttle ? 'shuttle, fixed fare' : `on the meter${job.offer.dawn ? `, dawn x${tuning('fares').sentral.dawnFactor}` : ''}`}` : job.offer.soup ? formatRM(job.offer.fare)+(job.crashes ? ' · bowl spilled' : ' + spill-free tip') : job.offer.kind === 'freight' ? `${formatRM(job.offer.fare)} × load${job.stage === 'dropoff' ? ` · load ${conditionText(job.condition ?? 1)}` : ''}` : job.offer.kind === 'cargo' ? `${formatRM(job.offer.fare)} × load${job.stage === 'dropoff' ? ` · load ${conditionText(job.condition ?? 1)}` : ''}${job.offer.dawn ? ' · dawn market run' : ''}` : `${formatRM(job.offer.fare)} + tip${job.offer.surge && job.offer.surge > 1 ? ` · surge ${surgeLabel(job.offer.surge)}` : ''}`,
      } : null,
      vehicle: {
        name: `${KIND_NAME[d.kind]}${d.active ? '' : ' (parked)'}`, driving: d.active, damage: d.damage, repair: cost > 0 ? formatRM(cost) : null, canRepair: this.money >= cost,
        hire: h ? { kind: KIND_NAME[h.kind], ...meterView(h.kind, h.minutes), buy: this.purchasePrice() !== null ? formatRM(this.purchasePrice()!) : null, borrowed: !!h.borrowed } : null,
        note: this.hireOn ? `${mine ? `Your own ${KIND_WORD[mine.kind]} costs nothing. ` : ''}Other parked vehicles are for hire: walk up to one. ${this.prices.kapcai} (a taxi ${formatRM(perMinute('taxi'))} a minute), only while you drive it.` : undefined,
        fuel: this.fuelOn ? this.fuelView() : null,
        workshop: this.desk?.view() ?? null,
        dealer: this.dealer?.view() ?? null,
      },
      stats: `${this.stats.delivery} deliveries · ${this.stats.taxi} fares${this.rideOn ? ` · ${this.stats.ride} rides` : ''}${this.expressOn ? ` · ${this.stats.express} express` : ''}${this.cargoOn ? ` · ${this.stats.cargo} cargo` : ''}${this.airportOn ? ` · ${this.stats.airport} airport` : ''}${this.sentralOn ? ` · ${this.stats.sentral} Sentral` : ''}${this.courierOn ? ` · ${this.stats.courier} courier` : ''}${this.tourOn ? ` · ${this.stats.tour} tours` : ''}${this.stats.freight ? ` · ${this.stats.freight} freight` : ''} · ${formatRM(this.stats.earned)} earned`,
      wallet: this.walletView(),
      taxiBlock: inTaxi ? '' : this.host.life ? 'Fares are driven in a taxi: get into one first.' : 'Fares are driven in a taxi, and no vehicles stand parked with ?life=0.',
      taxiNear: inTaxi ? null : this.taxiNear(),
      standing: this.standingView(),
      express: this.expressOn ? this.expressView() : null,
      cargo: this.cargoOn ? this.cargoView() : null,
      // (E14: only once the player owns a lorry)
      freight: this.freightOn && this.book.owned.some((o) => o.kind === 'lorry') ? this.freightView() : null,
      ride: this.rideOn ? { block: canCarry(d.kind, d.active) ? '' : this.rideBlock(), toCar: !d.active && canCarry(d.kind, true), surge: this.surgeNow(), shortCap: surgeLabel(tuning('surge').rainShortCap), hot: this.hotOn ? this.hotNow() : '' } : null,
      home: this.homeDesk?.view() ?? null,
      airport: this.airportDesk?.view() ?? null,
      sentral: this.sentralDesk?.view() ?? null,
      tour: this.tourOn ? this.tourViewNow() : null,
      courier: this.courierOn ? this.courierView() : null,
      trials: this.trialsDesk?.view() ?? null,
      regulars: this.regularsDesk?.view() ?? null,
      fines: this.finesDesk?.view() ?? null,
    };
  }

  /** E6a: the job card of a courier round: the drop the GPS leads to, the pay so far, and every drop (pick the next). */
  private roundCard(job: Job): NonNullable<PhoneStatus['job']> {
    const n = job.offer.drops?.length ?? 0, k = dropsDone(job), t = roundTime(job.offer);
    const clock = job.stage === 'pickup' ? `inside ${clockLeft(t)} of the pick-up` : job.time <= t ? `${clockLeft(t - job.time)} left` : `late by ${clockLeft(job.time - t)}`;
    return {
      title: 'Courier round',
      step: job.stage === 'pickup' ? `Collect ${n} parcels at` : `Hand over parcel ${k + 1} of ${n} at`,
      place: this.cardPlace(goalOf(job)),
      pay: `${formatRM(dropPay(job.offer, 0))} a drop · ${formatRM(paidSoFar(job))} paid of ${formatRM(job.offer.fare)} · round bonus ${formatRM(maxBonus(job.offer))} (${clock})`,
      ...(job.stage === 'dropoff' ? { drops: (job.offer.drops ?? []).map((d, i) => ({ place: this.cardPlace(d), done: !!job.done?.[i], next: i === job.next })) } : {}),
    };
  }

  /** E11b: what a job of a kind is called, a bus parcel and the airport shuttle by their own names. */
  private jobTitle(o: Offer): string {
    return o.regular !== undefined ? 'A regular\'s order' : o.parcel ? 'Bus parcel' : o.shuttle ? 'Airport shuttle' : JOB_TITLE[o.kind];
  }

  /** E11b: how long a bus passenger still waits at the rank ("1:20 left", "gone"). */
  private sentralLeft(o: Offer): string {
    const now = this.time, w = this.sentralDesk?.waiting.find((x) => x.until > now && x.bus === o.bus && x.to.x === o.to.x && x.to.z === o.to.z);
    return w ? `${clockLeft(w.until - now)} left` : 'gone';
  }

  /** E11a: a transfer's countdown on the drop-off leg ("Check-in closes in 4:10", "late by 0:12"). */
  private deadlineText(job: Job): string {
    const left = secondsLeft(job.offer.deadline ?? 0, job.time);
    return left >= 0 ? `${DEADLINE_WORD[job.offer.transfer!]} in ${clockLeft(left)}` : `late by ${clockLeft(-left)}: no on-time bonus`;
  }

  /** E3c, four times a second: let bursts run out, and start one when the clock or the rain says one is due. */
  private stepHot(): void {
    const w = this.host.world, n = this.bursts.length;
    this.bursts = this.bursts.filter((b) => live(b, this.time));
    if (this.bursts.length !== n) this.phone.hotChanged();
    const kind = hotStep(this.hotClock, { t: this.time, hour: w.hour, rain: w.weather.rain });
    // (closing time is not lost while a downpour's burst is being made; a downpour due is simply asked again)
    if (kind === 'closing') this.closingDue = true;
    if (this.hotBusy) return;
    if (this.closingDue) { this.closingDue = false; void this.startBurst('closing'); }
    else if (kind === 'downpour') void this.startBurst('downpour');
  }

  /**
   * E3c: a burst of ride requests at the hot spots near the player: the bus stops in a downpour, the malls at closing
   * time (services.json). None when no hot spot is near or no request can be made there.
   */
  private async startBurst(kind: HotKind): Promise<void> {
    this.hotBusy = true;
    let made = false;
    try {
      await this.load();
      const s = this.services ?? (!this.servicesLoading && this.time - this.servicesFailed < SERVICES_RETRY ? null : await this.loadServices().catch(() => null));
      if (!s || !this.graph || !this.sites) return;
      const h = tuning('hotspots'), p = this.host.player.position, g = this.graph, downpour = kind === 'downpour';
      const spots = spotsNear(s.byGroup.get(downpour ? 'bus_stop' : 'mall') ?? [], p.x, p.z, downpour ? h.stopM : h.mallM, downpour ? h.stops : h.malls).map(spotSite);
      const stopping = (e: number) => isStoppingEdge(g, e);
      const road = (ax: number, az: number, bx: number, bz: number) => g.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: stopping })?.length ?? null;
      const requests = burstRequests(kind, spots, this.sites, {
        rand: this.rand, rating: this.ratingOn ? this.book.rating : undefined, road, approach: (s) => road(p.x, p.z, s.x, s.z),
      });
      if (!requests.length) return;
      made = true;
      this.bursts = [...this.bursts.filter((b) => b.kind !== kind), burst(kind, requests, this.time)];
      const n = requests.length, secs = downpour ? h.downpourSeconds : h.closingSeconds;
      const left = secs >= 90 ? `${Math.round(secs / 60 * 2) / 2} minutes` : `${Math.round(secs)} seconds`;
      // (told only to a player at the wheel of a car with no job in hand: the phone's rides list has them for anyone else)
      if (!this.job && canCarry(this.host.driving.kind, this.host.driving.active)) {
        this.host.toast(downpour
          ? `Pouring: people at ${n === 1 ? 'a bus stop' : `${n} bus stops`} near you want a ride, for ${left}. Phone: E-hail rides.`
          : `The malls are closing: ${n} ride request${n === 1 ? '' : 's'} near you for ${left}, closing surge ${surgeLabel(h.closing)}. Phone: E-hail rides.`, 5);
      }
      this.phone.hotChanged();
    } finally {
      tried(this.hotClock, kind, made, this.time);
      this.hotBusy = false;
    }
  }

  /** E3c: the burst on the phone now, for the ride row ("Mall closing time: 4 requests, 1:52 left"; '' for none). */
  private hotNow(): string {
    const b = this.bursts.filter((q) => live(q, this.time)).sort((q, r) => q.until - r.until)[0];
    if (!b) return '';
    let n = this.bursts.reduce((sum, q) => sum + (live(q, this.time) ? q.requests.length : 0), 0);
    // (below 4.0 stars only one is shown: hotspots.ts `hotOffers`)
    if (this.ratingOn && shortOnly(this.book.rating)) n = Math.min(n, 1);
    return `${HOT_WORD[b.kind]}: ${n} request${n === 1 ? '' : 's'}, ${timeLeft(b, this.time)} left`;
  }

  /** E3a: why rides cannot be taken now. */
  private rideBlock(): string {
    const d = this.host.driving;
    return d.active && d.kind === 'kapcai' ? 'Rides need a car: a kapcai has no room for a passenger and their bags.' : 'Rides are driven in a car: get into one first (your own, one on hire or one borrowed).';
  }

  /** E3a: the surge the weather and the hour give rides now, before the places near a pick-up ("x1.6 · rain, night"). */
  private surgeNow(): string {
    const s = surgeFor({ rain: this.host.world.weather.rain, hour: this.host.world.hour, trip: Infinity, cap: this.ratingOn ? surgeCap(this.book.rating) : undefined });
    return s.factor > 1 ? surgeText(s.factor, s.why) : '';
  }

  /** E2a: the tank as the phone shows it, with filling (at the pumps) and the can. */
  private fuelView(): NonNullable<PhoneStatus['vehicle']['fuel']> {
    const d = this.host.driving, f = d.fuel, km = kmLeft(d.kind, f), cost = this.pumps && d.active ? fillCost(d.kind, f) : 0;
    const why = canOrder(d.kind, f, this.money, this.canLeft > 0);
    return {
      text: fuelText(f), level: fuelLevel(f), km: f <= 0 ? 'empty: it crawls' : `about ${km < 1 ? Math.max(0.1, km).toFixed(1) : Math.round(km)} km left`,
      fill: cost > 0 ? formatRM(cost) : null, can: formatRM(canPrice(d.kind)), canOk: why === 'ok',
      canWhy: why === 'full' ? 'For a low tank only.' : why === 'money' ? 'Not enough money: finish a job first.' : '',
      coming: this.canLeft > 0 ? Math.ceil(this.canLeft) : null,
    };
  }

  private walletView(): PhoneStatus['wallet'] {
    const all = this.book.ledger, now = this.session;
    const view = (rows: LedgerRow[]) => rows.map((r) => ({ id: r.id, label: r.label, session: formatRM(r.session), all: formatRM(r.all) }));
    return {
      income: { rows: view(incomeRows(now, all)), session: formatRM(totalIncome(now)), all: formatRM(totalIncome(all)) },
      spending: { rows: view(spendingRows(now, all)), session: formatRM(totalSpending(now)), all: formatRM(totalSpending(all)) },
    };
  }

  private showMoney(flash = false): void {
    const text = formatRM(this.money);
    if (text !== this.shownMoney) { this.shownMoney = text; this.moneyEl.textContent = text; }
    if (flash) { this.wallet.classList.remove('flash'); void this.wallet.offsetWidth; this.wallet.classList.add('flash'); }
  }

  private movingCar(): boolean {
    const d = this.host.driving;
    return d.active && Math.abs(d.car.speed) > 0.5;
  }

  private purchasePrice(): number | null {
    return this.hireOn ? hirePurchasePrice(this.book) : null;
  }

  private endStop(message: string): void {
    this.stopRun = null;
    this.stopMessage = message;
    this.beaconAt = null;
    this.beacon.visible = false;
    this.host.toast(message,6);
    this.phone.refresh();
  }

  private passportPose() {
    const { driving, player } = this.host;
    return driving.active ? { position: driving.car, speed: driving.car.speed } : { position: player.position, speed: player.speed };
  }

  private meeting(forHint = false) {
    const { position, speed } = this.passportPose();
    const hour=this.host.world.hour;
    return { wet: this.host.world.weather.rain >= 0.25, evening:hour>=17 && hour<23, now: Date.now(),
      hasStudy:(id:string) => studies(this.book.photos).some(s => s.place===id), here: (id: string) => {
      const stop = this.stops.find(p => p.id === id);
      return !!stop && canStamp(stop, position, forHint ? 0 : speed);
    } };
  }

  private streetRequests() {
    const s = this.book.encounters, m = this.meeting(), a = s.active;
    const offers = a ? encounters.filter(e => e.id === a.id) : availableEncounters(s,m);
    return offers.map(e => {
      const route = e.routes.find(r => r.id === a?.route);
      const stop = this.stops.find(p => p.id === (route && a ? route.stops[a.step] : e.origin))!;
      const actions: { id: string; label: string }[] = [];
      if (!a) actions.push({ id: 'accept', label: 'Hear them out' });
      else if (m.here(stop.id)) {
        if (route && e.study && !m.hasStudy(e.study)) actions.push({ id:'study', label:'Choose a line for the picture' });
        else if (route && e.questions?.[stop.id]) {
          const q = e.questions[stop.id];
          actions.push(...questionActions(e.id,stop.id,a.step,q));
        }
        else if (route) actions.push({ id: 'deliver-'+a.step, label: 'Hand over at '+stop.name });
        else for (const r of e.routes) actions.push({ id: r.id, label: r.label+(e.id === 'visitor' ? '' : ' · RM '+r.pay) });
      } else actions.push({ id: 'route', label: 'Directions to '+stop.name });
      if (a) actions.push({ id: 'cancel', label: 'Leave this request' });
      const detail = route && m.here(stop.id) && e.questions?.[stop.id] ? e.questions[stop.id].prompt : route ? 'Next handoff · '+stop.name+' · RM '+route.pay+' on completion' : e.voice;
      return { id: e.id, title: e.title, detail, stop: stop.id, actions };
    });
  }

  private passportAction(id: string, action: 'route' | 'collect' | 'observe' | 'fold', answer?: string): string {
    const stamp = stamps(this.host.world.manifest.spawn).find(s => s.id === id);
    if (!stamp || !this.adventureOn) return 'This stamp is unavailable.';
    const { driving, minimap } = this.host;
    if (action === 'route') {
      const goal = driving.active && id === 'great-cat' ? whichCatStop('meeting',true,this.host.world.manifest.spawn)! : stamp.at;
      void minimap.routeTo(this.target('passport-'+id,stamp.name,goal.x,goal.z),driving.active ? 'drive' : 'walk').then(nav => {
        if (!nav?.route) this.host.toast('Try the route from a nearby street.',4);
        else if (driving.active && id === 'waterfront') this.host.toast('Park near Main Bazaar and walk to the promenade.',5);
      });
      return '';
    }
    const { position, speed } = this.passportPose();
    if (!canStamp(stamp, position, speed)) return 'Stop within '+(stamp.reach ?? 25)+' m of the landmark.';
    let message: string;
    if (action === 'fold') {
      const book = this.book.passport;
      if (!book.stamps.includes(id) || (answer !== '0' && answer !== '1') || !foldLine(book.verse,id,Number(answer))) return 'Choose a different stamped stop.';
      message = book.verse.draft.length ? 'Line folded. Choose another stop.' : 'Your postcard is open.';
    } else if (action === 'observe') {
      if (!recordObservation(this.book.passport,stamp,position,speed,answer ?? '')) return 'Look again, then try another answer.';
      message = 'Cat field note recorded.';
    } else {
      const reward = collectStamp(this.book.passport,stamp,position,speed);
      if (!reward) return 'Already stamped.';
      this.credit('tour',reward);
      if (minimap.nav?.target.id === 'passport-'+id) minimap.clearRoute();
      message = stamp.name+' stamped · +'+formatRM(reward);
    }
    const daily = this.dailyStamp(malaysiaDay(),id);
    if (daily.changed) message += daily.reward ? ' · Daily complete +RM 4' : ' · Daily visit recorded';
    return this.save() ? message : message+' · Storage unavailable. Progress is held in this tab.';
  }

  private dailyStamp(day: string, id: string) {
    const result = visitDaily(this.book.daily,day,id);
    if (result.reward) this.credit('tour',result.reward);
    return result;
  }

  private get objective() {
    const run = this.book.adventure.run;
    return run && this.adventureOn ? whichCat.objectives[run.step] : null;
  }

  private adventureGoal(driving: boolean) {
    const step = this.objective;
    return step ? whichCatStop(step.id, driving, this.host.world.manifest.spawn) : null;
  }

  private clearAdventureRoute(): void {
    if (this.host.minimap.nav?.target.id === 'adventure-goal') this.host.minimap.clearRoute();
  }

  private adventureAction(id: string): string {
    const j = this.book.adventure, step = this.objective;
    if (!this.adventureOn) return '';
    if (id === 'gps' && step?.place) {
      const goal = this.adventureGoal(this.host.driving.active)!;
      void this.host.minimap.routeTo(this.target('adventure-goal',step.place,goal.x,goal.z)).then(nav => {
        if (this.objective !== step) this.clearAdventureRoute();
        else if (!nav?.route) this.host.toast('GPS could not find a route from here. Try from a nearby street.',4);
      });
      return '';
    }
    if (id === 'start' && !j.run) {
      if (this.movingCar()) return 'Park first to accept the invitation.';
      const run = begin(j);
      if (this.sharedClues) run.requestedClues = [...this.sharedClues];
    } else if (id === 'dismiss' && !j.run) j.dismissed = true;
    else if (id === 'cancel' && j.run) { cancel(j); this.clearAdventureRoute(); }
    else if (step && (step.replies?.some(r => r.id === id) || step.hints?.some(h => h.id === id))) {
      return this.advanceAdventure(step.id,id);
    } else return '';
    this.showJob();
    return this.save() ? '' : 'Storage unavailable. Progress is held in this tab.';
  }

  private advanceAdventure(expected: string, action: string): string {
    const before = this.objective;
    const result = respond(whichCat,this.book.adventure,expected,action);
    if (!result.changed) return result.message;
    if (result.reward) { this.credit('courier',result.reward); this.sfx.cash(); }
    const next = this.objective;
    const message = [result.reward ? `Envelope run +RM ${result.reward}.` : '', next?.title ?? 'Adventure complete!'].filter(Boolean).join(' ');
    if (before !== next) { this.atWrongCat = false; this.clearAdventureRoute(); }
    const saved = this.save();
    this.showJob();
    if (!saved) this.host.toast('Storage unavailable. Adventure progress is held in this tab.',5);
    else if (before !== next) this.host.toast(message + ' · Open your phone',5);
    this.phone.refresh();
    return result.message || (before !== next ? message : '');
  }

  private stepAdventure(): void {
    const j = this.book.adventure, d = this.host.driving;
    // Announce only upon entering another street area or when rain starts. All offer details are evaluated on interaction.
    const pos = d.active ? d.car : this.host.player.position;
    const hour=this.host.world.hour;
    const area = Math.floor(pos.x/24)+','+Math.floor(pos.z/24)+','+(this.host.world.weather.rain >= 0.25)+','+(hour>=17 && hour<23);
    if (area !== this.lastStreetArea && this.time > 10) {
      this.lastStreetArea = area;
      if (!this.book.encounters.active && !j.run && !this.job) {
        const m = this.meeting(true);
        const offer = availableEncounters(this.book.encounters,m).find(e => !this.streetHints.has(e.id));
        if (offer) {
          this.streetHints.add(offer.id);
          this.host.toast(offer.title+' · Phone → Nearby activities',5);
        }
      }
    }
    if (!this.invited && !j.run && !j.last && !j.dismissed && !d.active && !this.job && this.time >= 4) {
      this.invited = true;
      this.host.toast('Tap the phone for Nearby activities. Stamp the Waterfront or take the Which Cat? envelope run.',6);
    }
    const step = this.objective;
    if (!step?.place) return;
    const p = d.active ? d.car : this.host.player.position, goal = this.adventureGoal(d.active)!;
    if (step.id === 'meeting') {
      const nearColumn = arrived(p.x,p.z,d.active ? Math.abs(d.car.speed) : this.host.player.speed,CAT_COLUMN,null,18);
      if (nearColumn && !this.atWrongCat) this.host.toast('“That’s the Cat Column! Keep going east along Padungan.”',5);
      this.atWrongCat = nearColumn;
    }
    // A switched GPS profile can still end at the other approach. Both the
    // landmark and its verified roadside stop count, including after parking.
    const speed = d.active ? Math.abs(d.car.speed) : this.host.player.speed;
    if (this.host.world.collision.isLoaded(p.x,p.z) &&
        arrived(p.x, p.z, speed, goal, this.adventureGoal(!d.active))) {
      this.advanceAdventure(step.id,d.active ? 'drive' : 'walk');
    }
  }

  /** E7: the beacon over a trial's next checkpoint (gold), or none. */
  private trialMark(at: { x: number; z: number } | null): void {
    if (!at) { if (!this.job && !this.stopRun) { this.beacon.visible = false; this.beaconAt = null; } return; }
    this.beaconAt = { x: at.x, z: at.z };
    (this.beacon.material as THREE.MeshBasicMaterial).color.setHex(0xffc23d);
    this.beacon.visible = true;
  }

  /** E7: the GPS to a trial's start or next checkpoint (null: drop a trial's route). */
  private trialRoute(at: { x: number; z: number; name: string } | null): void {
    const { minimap, driving } = this.host;
    if (!at) { if (minimap.nav?.target.id === TRIAL_ID) minimap.clearRoute(); return; }
    const go = () => minimap.routeTo(this.target(TRIAL_ID, at.name, at.x, at.z), driving.active ? 'drive' : 'walk');
    this.routing = this.routing.then(go, go);
  }

  private showJob(): void {
    const job = this.job;
    const trial = this.trialsDesk?.hud() ?? this.ferry?.hud();
    const text = trial ? trial : !job ? (this.objective?.title ?? '') : `${job.offer.transfer ? TRANSFER_TITLE[job.offer.transfer] : this.jobTitle(job.offer)}: ${job.stage === 'pickup' ? 'collect at' : 'take to'} ${describeSite(goalOf(job))}${(job.offer.kind === 'cargo' || job.offer.kind === 'freight') && job.stage === 'dropoff' ? ` · load ${conditionText(job.condition ?? 1)}` : ''}${job.offer.transfer && job.stage === 'dropoff' ? ` · ${this.deadlineText(job)}` : ''}${job.offer.kind === 'courier' && job.stage === 'dropoff' ? ` · ${dropsDone(job)} of ${job.offer.drops?.length ?? 0} handed over` : ''}${nextStop(job) ? ` · stop ${(job.at ?? 0) + 1} of ${job.offer.stops!.length}` : ''}`;
    if (text !== this.shownJob) { this.shownJob = text; this.jobEl.textContent = text; this.wallet.classList.toggle('has-job', !!text); }
  }

  // ---- the frame --------------------------------------------------------------------------------------------------

  /**
   * Once a frame, before the walking or driving step. `running`: the game is being played (not paused, started).
   * `inputOn`: the controls are live (no menu, map, phone or panel is open).
   */
  update(dt: number, running: boolean, inputOn: boolean): void {
    const { driving, player, world, life } = this.host;
    this.phone.update();
    if (!running) { if (this.hornHeld) { this.hornHeld = false; this.sfx.hornOff(); } return; }
    this.time += dt;
    const p = player.position;
    // E1b: the hire meter runs while the hired vehicle is driven (the money is taken in steps, four checks a second)
    const hired = this.hireOn ? this.book.hire : null;
    if (hired && driving.active && !hired.borrowed) {
      hired.minutes += dt / 60;
      if ((this.meterAcc += dt) >= 0.25) { this.meterAcc = 0; this.runMeter(hired); }
    }
    if (this.job?.stage === 'dropoff') this.job.time += dt;
    // E2a: the tank and the pumps, four times a second; a can on its way counts down in real seconds of play
    if (this.fuelOn) {
      if ((this.fuelAcc += dt) >= 0.25) { this.fuelAcc = 0; this.stepFuel(); }
      if (this.canLeft > 0 && (this.canLeft -= dt) <= 0) { this.canLeft = 0; this.canArrives(); }
    }
    // E2b: the workshop bay, four times a second; the mobile mechanic's countdown in real seconds
    this.desk?.update(dt);
    // E5a: the dealer's forecourt, four times a second
    this.dealer?.update(dt);
    // E5b: the home: midnight (the rent), the door and owed rent four times a second
    this.homeDesk?.update(dt);
    // E13: the regulars (midnight with ?home=0, a toast held back)
    this.regularsDesk?.update(dt);
    // E8a: red lights and one-way streets, four times a second while a vehicle is driven
    this.finesDesk?.update(dt);
    // E11a: the arrivals board and the taxi queue, four times a second; a transfer's countdown on the HUD each second
    this.airportDesk?.update(dt);
    // E11b: the bus board and the passengers at the rank at Kuching Sentral, four times a second
    this.sentralDesk?.update(dt);
    // E6b: the viewfinder's hint, four times a second while it is open (no ray: the line of sight waits for the shutter)
    this.photoDesk?.update(dt);
    // E12a: the calendar's events once a second (their closures for the traffic and the GPS)
    this.eventsDesk?.update(dt);
    // E9: the tambang (the board prompt, the jetty visit, the boats drawn)
    this.ferry?.update(dt, inputOn);
    // E7: the time trial under way (its clock, the checkpoints, the ghost), and its line on the HUD ten times a second
    const trials = this.trialsDesk;
    if (trials) {
      trials.update(dt);
      if (trials.ghostChanged) { trials.ghostChanged = false; this.stale = true; }
      if (trials.run && (this.trialAcc += dt) >= 0.1) { this.trialAcc = 0; this.showJob(); }
    }
    if (this.job?.offer.transfer && this.job.stage === 'dropoff' && Math.floor(this.job.time) !== this.airportSecond) { this.airportSecond = Math.floor(this.job.time); this.showJob(); }
    // E4b: the load in the pickup's bed follows the job and the vehicle (a number compared a frame)
    if (this.cargoOn || this.freightOn) this.syncLoad();
    // E1a: the places near the player, four times a second (a grid lookup; nothing else of the places runs a frame)
    if (this.servicesOn && (this.serviceAcc += dt) >= 0.25) { this.serviceAcc = 0; this.lookNear(p.x, p.z); }

    // the horn
    const want = (this.hornKey || this.hornTouch) && driving.active && inputOn;
    if (want !== this.hornHeld) {
      this.hornHeld = want;
      if (want) { this.sfx.hornOn(driving.kind === 'kapcai'); this.honk(); } else this.sfx.hornOff();
    }

    // getting in and out: the first time at a wheel, say where the jobs are
    if (driving.active !== this.wasDriving) {
      this.wasDriving = driving.active;
      if (driving.active) this.clearWalls();
      else if (hired && !hired.borrowed) {
        // (the step reached since the last check is taken now, so the meter shown is the meter paid)
        this.runMeter(hired);
        const m = meterView(hired.kind, hired.minutes);
        this.host.toast(`Meter stopped at ${m.owed} (${m.time}). It runs again when you ${hired.kind === 'kapcai' ? 'ride' : 'drive'} on.`, 3);
        this.phone.refresh();
      }
      if (driving.active && !this.hinted && !this.job && this.stats.delivery + this.stats.taxi + this.stats.ride === 0) {
        this.hinted = true;
        this.host.toast(this.host.touch ? 'Tap the phone button for delivery and taxi jobs.' : 'Press T for the phone: delivery and taxi jobs.', 4.5);
      }
    }

    // the parked vehicles: which exist, which are drawn, which block the walker, which one E would take
    const budget = this.budget;
    this.tick++;
    if (this.adventureOn && inputOn && this.tick % 15 === 0 && this.host.canOpenPhone()) this.stepAdventure();
    if (budget > 0) { if (this.pending) this.settleSome(3); else if (this.tick % 12 === 0) this.scan(p.x, p.z); }
    if (budget <= 0 && this.scanned.size) {
      // (nothing can be drawn just now, e.g. while a new preset's meshes are built: the rule-placed vehicles are worked
      // out again afterwards; those the player left behind are kept)
      for (let i = this.parked.length - 1; i >= 0; i--) if (this.parked[i].key) this.parked.splice(i, 1);
      this.scanned.clear(); this.pending = null; this.clearWalls(); this.draw.length = 0; this.stale = true;
    }
    if (life) {
      // (an ambient driver's horn is heard from where the vehicle is)
      if (life.traffic && !life.traffic.onHorn) life.traffic.onHorn = (v) => this.heard(v);
      // (which are drawn, and which stand in the traffic's way, is worked out five times a second and when the list changes)
      if (this.tick % 12 === 1 || this.stale) {
        this.stale = false;
        // street cars: a borrowed vehicle the player left goes once it is well out of the way (never one of their own)
        for (let i = this.parked.length - 1; i >= 0; i--) {
          const q = this.parked[i];
          if (q.borrowed && !q.owned && Math.hypot(q.x - p.x, q.z - p.z) > BORROWED_KEEP) this.parked.splice(i, 1);
        }
        const draw = this.draw;
        draw.length = 0;
        if (budget > 0) {
          for (const q of this.parked) if (Math.abs(q.x - p.x) < 170 && Math.abs(q.z - p.z) < 170) draw.push(q);
          if (draw.length > budget) { draw.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); draw.length = budget; }
        }
        // (E7: the ghost of the best run is drawn first, as one more parked vehicle; it is not in `draw`, so it is no
        // one's to take, hire or bump into)
        const ghost = this.trialsDesk?.ghost;
        if (ghost) { this.lifeDraw.length = 0; this.lifeDraw.push(ghost, ...draw); }
        life.parked = ghost ? this.lifeDraw : draw;
        // street cars: the minimap draws the same list (no scan of its own)
        this.syncStreet();
        this.host.minimap.vehicles = this.hireOn && this.mapCars ? this.onMap(draw, budget, p.x, p.z) : null;
        // vehicles the player left standing are in the traffic's way like the player's own
        const obs = this.obstacles;
        let n = 0;
        for (const q of this.parked) {
          if (q.key || Math.abs(q.x - p.x) > 200 || Math.abs(q.z - p.z) > 200) continue;
          for (let k = -1; k <= 1; k += 2) {
            const o = obs[n] ?? (obs[n] = { x: 0, z: 0, r: 0, vx: 0, vz: 0 });
            const half = SIZE[q.kind].half * 0.5;
            o.x = q.x + Math.sin(q.heading) * half * k; o.z = q.z + Math.cos(q.heading) * half * k; o.r = q.kind === KIND.kapcai ? 0.5 : 1; n++;
          }
        }
        obs.length = n;
        life.extraObstacles = obs;
      }
    }
    if (this.restore.length && this.tick % 12 === 5) this.restoreOwned();
    let near: Parked | null = null;
    // (E9: at the tambang's helm the walker rides in the boat: no vehicle on the bank is in reach)
    const helm = !!this.ferry?.active;
    if (!driving.active && !helm) {
      const c = world.collision;
      let k = 0, best = ENTER_RANGE;
      const wall = this.wallIds;
      for (const q of this.draw) {
        if (Math.abs(q.x - p.x) > WALL_RANGE || Math.abs(q.z - p.z) > WALL_RANGE) continue;
        const d = this.reach(q, p.x, p.z);
        if (d <= best && Math.abs(q.y - p.y) < 2) { best = d; near = q; }
        if (k >= WALLS) continue;
        // (a parked vehicle does not move: its wall is written once, not every frame)
        if (wall[k] !== q.id) {
          wall[k] = q.id;
          const s = SIZE[q.kind], hx = Math.sin(q.heading), hz = Math.cos(q.heading), a = s.half, e = s.hw;
          c.setDynamicWall(`park${k}`, [
            q.x + hx * a + hz * e, q.z + hz * a - hx * e, q.x + hx * a - hz * e, q.z + hz * a + hx * e,
            q.x - hx * a - hz * e, q.z - hz * a + hx * e, q.x - hx * a + hz * e, q.z - hz * a - hx * e,
          ], q.y + (q.kind === KIND.kapcai ? 1.0 : 1.3));
        }
        k++;
      }
      for (let i = k; i < this.walled; i++) { c.setDynamicWall(`park${i}`, null); wall[i] = 0; }
      this.walled = k;
      if (budget > 0) {
        best = Math.min(best, STREET_REACH);
        for (const q of this.kerbCars) {
          if (Math.abs(q.x - p.x) > 6 || Math.abs(q.z - p.z) > 6 || Math.abs(q.y - p.y) >= 2) continue;
          const d = this.reach(q, p.x, p.z);
          if (d < best) { best = d; near = q; }
        }
      }
    }
    this.near = near;
    // street cars: with no parked vehicle in reach, a stopped traffic vehicle whose driver may be asked (looked for
    // three times a second among the few traffic vehicles; dropped at once if it moves off)
    if (near || driving.active || helm || !this.hireOn || !life?.active || !life.traffic) this.nearTraffic = null;
    else if (this.tick % 3 === 0) this.nearTraffic = this.findBorrowable(p.x, p.y, p.z);
    else if (this.nearTraffic && borrowable(this.nearTraffic) !== 'ok') this.nearTraffic = null;
    const nt = near ? null : this.nearTraffic;
    // (the player's own vehicle, when it is in reach too, is what E gets into)
    driving.nearKind = !inputOn ? null : near ? near.drive : nt ? borrowedKind(nt) : null;
    driving.nearPrice = !inputOn ? null : near ? (this.hireOn && !near.owned && !near.borrowed ? this.prices[near.drive] : null) : nt ? this.borrowPrice : null;
    driving.nearLabel = !inputOn ? null : near ? (driving.nearPrice ? this.hireLabels[near.drive] : null) : nt ? this.borrowLabels[borrowedKind(nt)] : null;

    if (this.stopRun) {
      if (!driving.active) this.endStop('Practice ended when you left the vehicle.');
      else if (inputOn) {
        const score = scoreStop(this.stopRun,driving.car,this.crashes,dt);
        if (score) {
          this.book.trials.precision = Math.max(score.total,this.book.trials.precision ?? 0);
          const saved = this.save();
          this.endStop(score.total+'/100 · position '+score.accuracy+'/60, alignment '+score.straight+'/20, control '+score.control+'/20.'+(saved ? '' : ' Record held in this tab.'));
        }
      }
    }
    if (this.job) this.watchBrake();
    if (this.job && this.tick % 15 === 0) this.stepJob();
    if (this.hotOn && this.tick % 15 === 7) this.stepHot();
    if (this.job || this.stopRun || this.trialsDesk?.run || this.ferry?.crossing) {
      if (this.beacon.visible && this.beaconAt) {
        const b = this.beaconAt, c = world.collision;
        const y = c.isLoaded(b.x, b.z) ? c.groundAt(b.x, b.z, 1e6).h : world.height.sample(b.x, b.z);
        this.beacon.position.set(b.x, y + 4.2 + Math.sin(this.time * 2.4) * 0.25, b.z);
        this.beacon.rotation.y = this.time * 1.5;
      }
    }
  }

  setSound(on: boolean): void { this.sfx.setEnabled(on); }
}
