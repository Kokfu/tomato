# Kuching 3D: economy plan (more ways to earn, things worth buying)

**Goal.** Night 1's play loop (`docs/night/m7/NOTES.md`) pays for deliveries and taxi fares, and the money buys one thing: a
repair. This plan gives the player GTA-style reasons to earn (jobs that use what each vehicle is good at, and that only Kuching
has) and things worth spending on (fuel, workshops, paint, vehicles of their own, a home), with prices in one data file, a save
that carries today's progress forward, and every system behind a `?flag=0` switch.

**Rules.** The rules, budgets and close-out of `PLAN.md`, as amended by `PLAN_N2.md`, apply unchanged, plus:
- Branch `night/economy-1`, created from the last commit of night 2 (`night/city-realism-2`). Results in
  `docs/economy/<milestone>/`, the report in `docs/economy/REPORT.md`. Where a skill says `night/city-realism-1` or `docs/night/`,
  read these names. Commit locally only; never push, deploy, touch `main`, delete branches or rewrite history.
- **Places by category or by a name OpenStreetMap or Overture maps, never invented.** As in N1-M7, the default label is the
  category and the mapped street ("a petrol station, Jalan Tun Razak"); landmarks by their mapped names. No invented business
  names, brands, logos or house numbers. Prices, fares, customers and passengers are invented and say so in LIMITATIONS.
- **No real-money purchases, loot boxes, gambling or betting** (no paid entry with a random prize, no wagers on races), no loans
  or investments. **No weapons, theft or violence against people.** Fines come as a summons on the phone, never a chase.
- Pure logic in unit-tested modules beside `src/play/` (no three.js, no DOM), glue in `Play.ts`; DOM in `src/ui/`.
- Every system has its own flag in `src/flags.ts`, and `?econ=0` turns them all off at once (= night 2's game, N1-M7's loop).
- Everything works by touch at 360 to 390 px wide and at 375x812; nothing new overlaps the HUD (the `overlaps()` check of
  `m7-play-touch.spec.ts`).
- **All tuning numbers in one file**, `src/play/economy.json` (below). No price or rate is written anywhere else in code.

## 1. Where the loop stands (measured 2026-11-26 on `0155c77`)

Played through the real UI with the project's Playwright harness (Edge, GPU): one food delivery and one taxi fare on desktop
(1366x768, keyboard and mouse) and on a 375x812 touch window (taps only), the route driven by the e2e route driver (capped at
9 m/s, blind to traffic), then 73 offers sampled from six places (Waterfront, India Street, Cat Statue, City Mosque, Old
Courthouse, Fort Margherita), three seeds each.

| Run | Job | Offer | Driving (game s) | Paid |
|---|---|---|---|---|
| desktop | delivery, a restaurant on Jalan Ewe Hai to a hotel | 150 m away, 500 m trip, RM 4.30 + tip | 22 + 61 | RM 5.70 (tip RM 1.40) |
| desktop | taxi, St. Thomas' Cathedral to a hotel on Jalan Main Bazaar | 930 m away, 850 m trip, RM 6.70 + tip | 124 + 127 | RM 8.70 (tip RM 2.00) |
| 375x812 touch | delivery (same seed, same offer), all by taps | 150 m away, 500 m trip, RM 4.30 + tip | about 33 s of real time on the road | RM 5.30 (tip RM 1.00; the blind driver hit traffic, damage 28 %) |
| 375x812 touch | taxi | not measured | | |

The 375x812 fare was not measured: in the first run the probe hung after the delivery, at the step that leaves the car by
touch and walks to the taxi; a rerun hung at the first tap on the phone. Neither was traced to the game (the probe was new and
stopped by hand); the existing `m7-play-touch.spec.ts` covers a whole delivery by touch, and no e2e test plays a fare by touch.
E0's tests close that gap. In the desktop fare the walk to the taxi was skipped (the walker was stood beside it).

**What earns.** Two jobs from the phone. A delivery pays RM 3 + 2.60 a road km (any vehicle, or on foot); a taxi fare RM 4 +
3.20 a km (the taxi only). The tip is up to 40 % (30 % for a passenger) inside a par time of 25 s + 1 s per 7 m, gone at twice
it, and a fifth less for each collision. Sampled offers: deliveries RM 4.40 to 23.00 (median 7.10), fares RM 4.80 to 28.40
(median 9.10); median 1.0 km to the pick-up (unpaid) and 1.6 km of trip.

**How fast money comes in.** A careful human driving 8 m/s on average with 25 s for stops and menus earns about **RM 1.70 a real
minute on deliveries and RM 2.10 on fares** (best offers RM 2.50 and 3.50, worst 1.20): **RM 100 to 125 an hour**. The game
clock runs 45 s a game hour by day and 20 s at night (`SECONDS_PER_HOUR`, a day is 13 min 25 s), so that is **RM 0.02 to 0.03
per in-game minute by day** (RM 1.30 to 1.60 a game hour; at night RM 0.60 to 0.70 a game hour), or about **RM 25 a game day**.
Two consequences: any price tied to the clock (rent, road tax, surge hours) must be set per game day or per game hour, not per
minute; and night is only 27 % of play (3 min 40 s of each day), so a night surge is a short treat, not a schedule.

**What costs.** A repair: RM 8 + 52 x damage (RM 8 to 60), from the phone, anywhere. A hard hit at 10 m/s is about RM 23. That
is the only sink. In a session without crashes money only grows.

**What a player has nothing to spend on.** Everything else. Vehicles are free (walk up and take any of the rule-parked ones),
there is no fuel, no workshop, no upgrade, no paint, no vehicle or place of one's own, no clothes, no food. The wallet is a
score. And the vehicles' differences do not pay: the kapcai's pull and narrow body, the pickup's bed and the taxi's meter change
nothing about which jobs exist or what they pay, except that fares need the taxi.

**Seen while playing.** The phone and the three offers read well on both sizes. 40 % of a job's driving is the unpaid approach
(median 1.0 km against a 1.6 km trip). The money HUD and the toasts are clear. At 375x812 the phone's offer list already
fills the space between the minimap and the driving controls: a home screen of more job kinds and shops will not fit as one
list.

## 2. Ideas, Kuching first

Each: what the player does / why it is fun / real-map data (counts inside the map box, 1.535-1.580 N, 110.315-110.380 E, from
`data-src/osm` fetched 2026-11-14/15 and Overture 2026-10-21) / code it builds on / phone cost / effort.

### Earn

**E-hailing with surge** (keep). Any car (hatch, and the saloon and SUV once owned) takes ride requests on the phone; the taxi
keeps its own work and a better rate. Fares rise with **rain** (by its strength), **night**, the **morning and evening rush**
and **demand near hotels and malls**, capped at x2; the surge shows on the offer before it is taken. A star rating (on time, no
collision, no harsh braking at the drop-off) decides which offers come. Fun: the world's weather and clock start to matter,
and "it is raining, go out and drive" is a real Kuching feeling. Data: 66 mapped hotels, 17 malls, the 33 landmarks, the job
sites of `jobs.json`. Code: `missions.ts` (a third `JobKind`, fares from tuning), `ENV`/`dayCycle.ts` weather and hour, the
phone. Phone cost: none (numbers). **S.**

**Kapcai express in the old town** (keep; takes over N3-M4's second job). Short, hot food runs inside the old town (Main
Bazaar, Carpenter Street, Jalan China, India Street's edges, Jalan Gambier, Padungan) with a par time only a kapcai can beat,
using **back lanes and service roads** the car route avoids, for a bigger tip. Fun: weaving the hand-built streets, the best
part of the city. Data: 202 mapped `service=alley` ways, the old-town food sites of `jobs.json`. Code: `missions.ts` bands and
par, a kapcai profile in `src/ui/Router.ts` that may use service roads (cost factors per kind), `parked.ts` for the kapcai.
Phone cost: one more route profile, searched only when offers are made. **M.**

**Pickup cargo** (keep; the other half of N3-M4's second job). Loads from hardware stores, markets and freight yards to homes,
shops and restaurants; a loaded pickup pulls and brakes worse; every knock costs the load a share of its value. A dawn market
run (05:00 to 08:00 game time) from the mapped markets to food places pays more. Fun: a heavy, careful drive, the opposite of the
kapcai. Data: 12 `shop=hardware` + 2 `doityourself`, 3 `amenity=marketplace` (all named), 14 Overture `freight_and_cargo_service`,
the `jobs.json` destinations. Code: `missions.ts`, `VEHICLE_SPECS` (engine and brake scaled by load), `crash.ts`. Phone cost:
none; a load drawn in the bed is a few triangles in the pickup's own mesh. **M.**

**Courier round** (keep). Three to five parcels from a courier depot or post office, delivered in any order the player picks;
paid per drop, with a bonus for finishing the round inside its time. Fun: route planning, and a reason to learn the streets.
Data: 4 `amenity=post_office`, 8 Overture `shipping_center` + 14 `freight_and_cargo_service`, the `jobs.json` destinations.
Code: `missions.ts` (a job with several stops), the GPS, the beacon. Phone cost: the leg routes are searched one at a time as
each drop is made, never all at once. **M.**

**Tour guide** (keep). Collect tourists at a hotel, take them to three public landmarks, stop where they can see each one for
a photograph, and bring them back. Paid per stop, tipped for a smooth ride. Fun: it sends the player to the hand-built hero
places, the game's strongest asset. Data: the 33 landmarks (the public ones, `isPublicLandmark`), 66 hotels, 22
`tourism=attraction`, 6 viewpoints. Code: `missions.ts`, `sites.ts`, the photo check below. Phone cost: none. **M.**

**Photo hunt** (keep). The phone has a camera: frame a landmark or a mapped public artwork from close enough, in view and not
behind a wall, and it is collected, paid once, with sets (the old town, places of worship, the cat statues, a night shot, a
shot in rain). Fun: exploring on foot and at sunset; cheap. Data: the public landmarks, 16 named `tourism=artwork` (the cat
statues among them), 6 viewpoints. Code: the landmark list (`world.landmarks`), the camera, a line-of-sight test against the collision world. Phone
cost: a test when the shutter is pressed; no image is stored. **S.**

**Time trials on closed courses** (keep, reshaped; street races cut). Three or four courses on real streets (the Waterfront
roads, round Padang Merdeka, Padungan to the Cat Statue), each closed to the ambient traffic while it runs, with checkpoints, a
small entry fee and medals with a one-off prize per medal; the best run is replayed as a ghost. Fun: mastery of each vehicle.
Data: the drive graph's named roads. Code: `traffic.ts` (keep its vehicles off the course's edges), the beacon for checkpoints,
one parked-vehicle instance for the ghost (no draw call). Phone cost: none at rest; the ghost is one instance. **M.**
*Cut:* races against AI drivers (the traffic AI follows lanes and cannot race; it would be L) and anything styled as illegal
street racing; the owner can ask for it later.

**Tambang river ferry** (keep, last). Take the small wooden tambang across the Sarawak River between the mapped jetties, with
passengers who pay per crossing; at dusk the river is the city's best view. Fun: no other game has it; a calm job between
drives. Data: 9 mapped `amenity=ferry_terminal` jetties on both banks (Pangkalan Haji Omar, Pangkalan Panjang, Jetty Kampong
Tanjung, Pangkalan Sg Bedil, Batu Jetty, Pangkalan Sapi, Boyan-Gersik Jetty, Fort Margherita Jetty, Gersik Jetty); no
`route=ferry` is mapped, so crossings are drawn jetty to jetty. Code: a new `DriveKind` on water (the collision world's `inWater`,
the river surface height), a boat built in code with the V5 kit like `CarModel` (no download), the passengers of N3-M1. Phone
cost: one instanced mesh for boats (+1 draw call when in view), no new program if it uses the kit's materials. **L.**

**Pasar malam stall** (cut for now). A stall would need a place: OpenStreetMap maps no night market in the box (one gift shop has
it in its name) and only 3 marketplaces; it also needs crowds (N3-M1) and a new kind of play (stock and selling). Revisit when
the owner maps a night market, or as a later plan.

### Spend

**Fuel at mapped petrol stations** (keep). Each vehicle has a tank (a kapcai's lasts long and costs little); drive onto a
station's forecourt, stop, and fill up by touch or key. Low fuel warns and the GPS finds the nearest station; an empty tank
limps at walking pace (never stranded), and the phone can call for a can at a premium. Fun: light, it puts the real stations
on the map and gives the drive a rhythm. Data: 18 `amenity=fuel` forecourt outlines + 29 nodes in OSM (de-duplicated), 43
Overture `gas_station`. Code: `Driving`/`VehiclePhysics` (a fuel number, power at empty), a place grid lookup at 4 Hz. Phone
cost: none. **S.**

**Workshops: repairs and upgrades** (keep; takes over N3-M4's "damage costs money to repair"). The repair moves to mapped
workshops at the formula's price; the phone's garage becomes a mobile mechanic who comes to you at a premium. Three tiers each of
engine (pull, top speed), brakes and tyres (grip), per vehicle, saved. Motorcycle workshops for the kapcai. Fun: the vehicle gets
better because of the work done. Data: 32 `shop=car_repair`, 10 `motorcycle_repair`, 4 `tyres`, 17 `car_parts` in OSM; 111
Overture `automotive_repair`, 19 `motorcycle_repair`, 21 `tire_dealer_and_repair`. Code: `VEHICLE_SPECS` multiplied by the
upgrade factors, `crash.ts` `repairCost`. Phone cost: none. **M.**

**Paint** (keep). Solid colours at a spray or detailing shop, per vehicle, saved. The body is already painted by material
colour, so this is a number, not a program. Data: 43 Overture `auto_detailing`, mapped workshops. Code: `Driving.setVehicle`
paint, `LifeRender` paint for a vehicle left parked. Phone cost: none. **S.**

**Hire and own** (new; keep). Today any rule-parked vehicle can be taken for free, which reads as theft and leaves nothing to buy.
Instead: the hatch in Jalan China is the player's own; the rule-parked vehicles are **for hire by the hour**, unlocked from the
phone (the starter taxi becomes "a taxi for hire"). Owning a vehicle ends its hire
cost. Fun: the first purchase is a real goal and changes what the player can earn. Data: 10 Overture `car_rental_service` for
flavour only; no new data needed. Code: `Play.take()`, `parked.ts`. Phone cost: none. **S.** Owner decision (open question 2).

**Buying vehicles at a dealer** (keep). Car and motorcycle dealers sell the four kinds plus the **saloon and SUV, whose bodies
the traffic already draws** (`src/v5/vehicles.ts`); a used kapcai first, a taxi with its permit later. Owned vehicles are
listed on the phone, stand where they were left or at home, and can be fetched to the player's home for a fee. Data: 20
`shop=car`, 6 `shop=motorcycle` in OSM; 138 Overture `auto_dealer`, 5 `used_auto_dealer`, 18 `motorcycle_dealer`. Code:
`VEHICLE_SPECS` (two new kinds), `CarModel` (built from the same kit bodies), `save.ts`. Phone cost: two more kit bodies in the
driven model (built on first use, ~1,500 triangles each). **M.**

**A home: rent a room, then buy a house** (keep). Rent a room in a mapped block of flats, later a terrace house with a car porch,
and at last buy one. The home is where the game starts, where it saves, where owned vehicles are kept (one in a room's
car park, two at a terrace house) and where the player sleeps to the next morning. Rent is due per game day while playing.
Data: 22 `building=apartments`, 20 named `landuse=residential` areas (the tamans), the buildings classifier's terrace type. Code:
`save.ts`, `Driving.start`, the world clock. Phone cost: none. **M.**

**Fines, once traffic lights work** (keep, after night 2's N2-M3). Running a red light at a signal junction, or driving against
a one-way street, sends a summons to the phone; pay it within two game days or it doubles; an unpaid summons stops a purchase at
a dealer. No police, no chase. Data: night 2's signal junctions and one-way roads. Code: N2-M3's signal state, the drive graph.
Phone cost: a test at 4 Hz against the junction the car is in. **S.**

**Clothes** (keep, small, last). Recolour the chosen character's clothes at a mapped clothes shop. Data: 15 `shop=clothes`
in OSM, 75 Overture `clothing_store` + 28 `fashion_boutique`. Code: the character picker's materials (to check: whether the six
shipped characters have separate clothing materials; if not, this is cut). Phone cost: none. **S** if the materials allow it.

**Food at kopitiams** (cut). Hunger is a chore and the game has no interiors or people at tables yet. 201 Overture
`coffee_shop` places exist; a kopitiam stop can come back with N3-M1's people as a place to pick up regular customers.

**Parking fees** (cut). Paying to stand still is a chore, and only 75 car parks are mapped. A home car park covers keeping a
vehicle safe.

### Top five, and why

1. **E-hailing with surge**: the cheapest change with the biggest feel, because the weather and the clock already exist.
2. **Hire and own, with a dealer**: turns the wallet into a goal and fixes the "free car" problem.
3. **Workshops, upgrades and paint**: spending that the player can feel on the next drive.
4. **Kapcai express and pickup cargo**: the vehicles' differences start to pay (and N3-M4's second job is done once).
5. **Photo hunt and tour guide**: send the player to the hero places, the part of the game that is closest to real.

The tambang is the most Kuching idea of all, but it is the only L, so it comes last, after the rest is proven.

## 3. The economy model

### Sources and sinks (target shares in an hour of mid-game play)

| Sources | Share | Sinks | Share |
|---|---|---|---|
| deliveries, kapcai express, courier rounds | 35 % | fuel | 8-10 % |
| e-hail and taxi fares (surge on top) | 35 % | repairs (crash-dependent) | 5-15 % |
| pickup cargo, tours, tambang | 25 % | hire (until vehicles are owned) | 0-15 % |
| photo hunt and time-trial medals (one-off) | 5 % | rent | 10-15 % |
| | | fines (behaviour-dependent) | 0-5 % |
| | | the goals: upgrades, paint, vehicles, a house, clothes | the rest |

Upkeep (fuel, rent, a small road tax per owned vehicle per game week) keeps money meaningful after the big purchases.

### Prices (game ringgit; starting values, all in `economy.json`)

Small, everyday prices stay lifelike in size; big ones (vehicles, a house) are **compressed so a purchase takes hours, not
years** (open question 1). No real price is claimed; LIMITATIONS will say they are invented.

| Item | Price |
|---|---|
| Delivery / taxi fare | as today: RM 3 + 2.60 a km / RM 4 + 3.20 a km (**E8b: RM 3.60 + 3.10 / 4.40 + 3.50**; `?econ=0` keeps night 2's, from `night2`) |
| E-hail ride | RM 3.50 + 2.80 a km, x1.0 to x2.0 surge (rain up to x1.6, night x1.2, rush x1.3, near hotels and malls x1.15) |
| Kapcai express | RM 4 + 3.00 a km, tip up to 60 % inside a par of 15 s + 1 s per 9 m |
| Pickup cargo | RM 6 + 3.50 a km + RM 2 per load unit, times the load's condition; dawn market run x1.3 |
| Courier round | RM 2.50 a drop + 1.50 a km, round bonus 25 % on time (built at RM 3.50 + 2.60 in E6a; **E8b: RM 4.20 + 3.10**) |
| Tour (3 stops) | RM 12 + 4 a stop, tip up to 30 % |
| Tambang crossing | RM 1.50 a passenger, 1 to 6 passengers |
| Photo | RM 5 a landmark, RM 3 an artwork, set bonus RM 20 |
| Time trial | entry RM 5; first bronze / silver / gold RM 10 / 20 / 40 (**E8b: RM 5 / 10 / 20**); a repeat gold RM 2 |
| Fuel | per km of range: a hatch tank (20 km at RM 0.40) about RM 8, a kapcai (14 km at RM 0.20) about RM 3, a pickup (16 km at RM 0.60) about RM 10 |
| Repair | RM 8 + 52 x damage at a workshop (kapcai x0.5, pickup x1.2); mobile mechanic x1.5 + RM 10 (**E8b: RM 5 + 26**; `?econ=0` keeps night 2's) |
| Upgrades (engine / brakes / tyres, tiers 1-3) | RM 60-150-350 / 40-100-220 / 50-120-260 (kapcai x0.5) |
| Paint | RM 35 a solid colour |
| Hire | RM 2 to unlock + RM 0.30 a minute driven (taxi RM 0.45); the meter stops when the vehicle is left |
| Vehicles | used kapcai RM 180; pickup RM 1,100; taxi with permit RM 1,000; saloon RM 900; SUV RM 1,800 (**E8b: RM 80; 450; 400; 350; 700**, a hatch RM 250) |
| Home | a room RM 6 a game day (one parking place); a terrace house RM 10 a game day (two); buy a terrace house RM 4,500 (**E8b: RM 3; 5; 1,400**) |
| Renting out a vehicle (E8b) | a game day: kapcai RM 1, car, saloon or taxi RM 2.50, pickup or SUV RM 3.50; 3 % wear a day; two at once |
| Fines | red light RM 15, against a one-way RM 10; doubled after two game days |
| Clothes | RM 15 to 40 an outfit colour |
| Road tax | RM 2 per owned vehicle per game week (7 game days, about 94 minutes of play) |

### Progression curve (what a player can afford)

A simulated player in a unit test (`tests/unit/economy-sim.test.ts`: jobs from the tuning file at 8 m/s, a crash every fifth
job, fuel and rent paid) must land within ±25 % of these, so a tuning edit cannot break the curve without a failing test.

| Played | Earned (total) | Rate then | Can afford |
|---|---|---|---|
| 10 minutes | RM 20-30 (4-5 jobs) | RM 2 a minute | fuel, a repair, a paint job soon after; the first hire of a kapcai or the taxi |
| 1 hour | RM 150-200 | RM 2.5-3 a minute (e-hail, surge, express) | a used kapcai (RM 180) or tier-1 upgrades; a room |
| 5 hours | RM 1,000-1,300 | RM 3.5-4 a minute (better offers by rating, cargo, tours) | a saloon or a taxi, tier-2 upgrades, a terrace house to rent |
| 15-20 hours | RM 4,000+ | | buy the terrace house; an SUV; tier 3 |

### Unlocks

Never more than one gate per thing, and every gate is shown on the phone with what it needs.

| Unlock | Needs |
|---|---|
| Deliveries, e-hail (in the own hatch), photo hunt | from the start |
| Taxi fares | a taxi, hired or owned (as today) |
| Kapcai express | a kapcai, hired or owned, and 5 jobs done |
| Pickup cargo | a pickup, hired or owned, and 5 jobs done |
| Courier rounds | 15 jobs done |
| Tour guide | 4.5 stars after 10 rides, and 5 landmarks photographed |
| Longer and surge-boosted offers | the star rating (below 4.0: short offers only) |
| Tier-2 / tier-3 upgrades | tier 1 / 2 on that vehicle |
| Terrace house | 3 game weeks of rent paid on time |
| Time trials | from the start; each course once its streets have been driven |
| Tambang | visit a jetty |

### All tuning numbers in one data file

`src/play/economy.json`, imported at build time (no extra download; `node --test` reads it with an import attribute), with
sections `fares`, `tips`, `surge`, `rating`, `fuel`, `repair`, `upgrades`, `paint`, `hire`, `vehicles`, `home`, `fines`,
`photo`, `trials`, `ferry`, `upkeep`, `unlocks`. `src/play/economy.ts` validates it on load (every price a finite number in its
range; the unit test fails on a bad edit) and exposes typed getters. `missions.ts`'s `fareFor`, `parTime`, `payout` and
`crash.ts`'s `repairCost` read from it (today's numbers become the file's first values, so behaviour does not change in E0).
The map data for places to spend goes in a second, generated file, `public/data/kuching/services.json` (positions, category
group and street index only, no names, like `jobs.json`; ~20-30 kB, fetched with `jobs.json` when the phone is first opened).

### Save format v2, and migration

- A new key, **`k3d.save2`**, holding `{ v: 2, ... }`. The v1 key `k3d.save` is read once for migration and never written by
  the economy, so an older build (or `?econ=0`, which keeps using v1 exactly as today) can never overwrite v2 progress, and v2
  can never break an older build.
- v2 adds: `spent` and a ledger by category; jobs done by kind; the star rating; `owned` vehicles (`id`, `kind`, `paint`,
  `upgrades`, `fuel`, `damage`, where it stands, or `home`); the vehicle being driven and any hire in progress; the `home` (its
  site, tier, rented or owned, paid up to which game day); the game day count; photos taken; trial bests; fines; outfit colours;
  and **the walking player's position** (this takes over N3-M1's "save the walking position too" item).
- Migration v1 -> v2 (pure, unit-tested on real v1 values, damaged values and the empty case): money, earned and the two job
  counts carry over; v1's vehicle becomes an owned vehicle where it was left (the hatch, or, as a gift, whatever kind the
  player had taken), with its paint and damage; a full tank; no home yet. A damaged v1 value gives a fresh v2 (as today).
- `parseSave` stays strict: nothing in a saved value is trusted; unknown fields are dropped; every number has a range.

## 4. Milestones

| # | Milestone | Model | Status | Commit | Result |
|---|---|---|---|---|---|
| E0 | Core: tuning file, ledger, save v2 with migration, flags, baseline | Sonnet Medium | DONE | `82bc3cc` | `economy.json`, ledger, `k3d.save2` with v1 migration, `?econ=0`, phone apps and Wallet. Baseline RM 1.68 (delivery) and 1.98 (taxi) a minute. Unit 350/350, E0 e2e 6/6, regression 19/20 (flake also on `eb521e8`); phone at 60 fps as night 2, no new shader compiles (`docs/economy/e0/`) |
| EM | Merge the south line (S2 + icons rounds 2-5, `3d33197`) before E1; bring in the `services.json` generator and regenerate it on the big map | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `5e8324e` (merge), `0f4e1ee` (services) | Merged as one commit; E0's reserved economy flag `places` renamed `services` (N3-M2's `places` is a world flag). `services.json` 913 places, 23.6 kB (was 429). Unit 417/417, full e2e 185/185 (econ-* 6/6, m7-play with `?econ=0` 3/3); desktop bench A against `3d33197`: p95 median 24.55 vs 24.75 ms, no cost. Phone check deferred to EP (`docs/economy/em/`) |
| E1 | Places to spend on the map, and hire and own | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `8df1be7` (E1a), `5859166` (E1b) | Both sub-milestones done: places as minimap icons and "Find the nearest..." (E1a); hire and own (E1b) (`docs/economy/e1/`) |
| E1a | *proposed split:* `services.json` in the game (shared types in `src/play/`, versioned fetch), minimap icons by kind, "Find the nearest..." with GPS | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `8df1be7` | Flag `services`: 913 places read with the build's data hash; icons of eleven kinds on the minimap (up to 24 within 400 m, a grid lookup at 4 Hz); the Map app's "Find the nearest..." routes the GPS by road ("a petrol station, Jalan ..."). Earn rate unchanged. Unit 424/424, targeted e2e 17/17 ; desktop bench A against `ce2286a`: p95 median of the quiet pairs 24.9 vs 25.7 ms, no cost. Phone deferred to EP (`docs/economy/e1/`) |
| E1b | *proposed split:* hire and own: the rule-parked vehicles hired (unlock fee, meter), the Jalan China hatch owned | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `5859166` | Flag `hire`: the prompt says "Hire Kapcai, RM 2.00 + RM 0.30 a minute"; the fee is taken on taking it, a meter (10 sen at a time) runs while it is driven and stops off it; the phone shows the meter; the own hatch is free and comes back after a reload. Earn rate: deliveries 1.70 own / 1.37 on a hired kapcai, fares 1.98 / 1.50 in a hired taxi. Unit 434/434, full e2e 200/200 (targeted runs: two set-up hangs and one `?econ=0` horn flake passed on re-run); desktop bench A against `2e9f7c7`: no measurable cost (a noisy laptop: p95 medians 40.7 base, 35.6 E1b; `play` 0.02-0.1 ms a frame on both, same draw calls and programs). Phone deferred to EP (`docs/economy/e1/`) |
| E2 | Fuel, workshops, upgrades and paint | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `0932f3d` (E2a), `4a07222` (E2b) | Both sub-milestones done: fuel (E2a); workshops, the mobile mechanic, upgrades and paint (E2b) (`docs/economy/e2/`) |
| E2a | *proposed split:* fuel: a tank per vehicle, the empty-tank limp, filling at a forecourt, the can by phone | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `0932f3d` | Flag `fuel`: a tank for every vehicle of all six kinds, owned (up to 8), on hire, borrowed, parked for hire (35-75 % full); burnt by the metres driven; a gauge, "FUEL LOW" from 15 %, at empty a crawl at 8 km/h (never stranded); Fill up (button, U or phone) within 30 m of a mapped petrol station, to 10 sen, no debt (Wallet: Fuel); a can by phone for a low tank (RM 8 for a hatch, 20 real seconds). Earn rate: fuel RM 0.18 a minute in the hatch (10.6 % of deliveries), 0.20 in the taxi (10.3 % of fares), 0.09 on a kapcai. Unit 567/569 (2 known worktree-only), targeted e2e econ-e2a 5/5, econ-e2a-touch 2/2, regressions 29/29; desktop bench A and B against `27ab0c9`: no measurable cost, 87 programs both. Phone deferred to EP (`docs/economy/e2/`) |
| E2b | *proposed split:* workshops (repair at the formula, the mobile mechanic), upgrades as `VEHICLE_SPECS` multipliers, paint | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `4a07222` | Flags `workshops`, `paint`: stopped within 30 m of a mapped car workshop (motorcycle workshop for the kapcai), a Workshop button (O) opens the phone's Workshop: repair at RM 8 + 52 x damage (kapcai x0.5, pickup and SUV x1.2), engine / brakes / tyres tiers 1-3 at the plan's prices as `VEHICLE_SPECS` multipliers (`upgrades.effect`), eight solid colours at RM 35 (spray shops paint only); away from one, a mobile mechanic by phone (x1.5 + RM 10, 30 real seconds). Owned vehicles only for upgrades and paint (up to 8, any kind, kept in save v2, no new field); hired and borrowed ones repaired, never changed. Tier-1 engine: 0-50 km/h 3.60 -> 3.25 s in Jalan China (x1.108 for 1.08). Sim: fuel 10.6 % in band; workshop repairs 27 % of delivery pay at a crash in five jobs (plan 5-15 %; 11.7 % at one in ten), left for E8. Unit 583/583, e2e econ-e2b 4/4, econ-e2b-touch 2/2, regressions 41/41 (econ-e0's repair step moved to the mechanic); desktop bench A/B against `36b9973`: no measurable cost, 87 programs both. Phone deferred to EP (`docs/economy/e2/`) |
| E3 | E-hailing with surge, and the star rating (+ e-hail hot spots, skill levels and streaks: IDEAS_ROUND2 ideas 4-6) | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `781f899` | E3a rides and surge `03f2436`, E3b rating, levels and streaks `e49fe4d`, E3c hot spots `781f899`. Ride at 4.5 stars, level 0: 2.00 RM/min (delivery 1.79, taxi 2.03); income 44.4 : 55.6 with the hot spots. Phone check for all three left for EP. Notes `docs/economy/e3/NOTES.md` |
| E3a | *proposed split:* rides and surge: the `ride` kind, surge from rain, hour and hotels and malls (short rain rides capped at x1.4), the long-trip taper above 5 km for every kind, `earn-rate.ts` at road-class speeds | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `03f2436` | Flag `ride`: E-hail rides, a third Jobs row on the phone, in any car the player has (own hatch / saloon / SUV, hired or borrowed, hired pickup or taxi; not the kapcai, not on foot). Fare RM 3.50 + 2.80/km x a surge fixed on the offer: rain 1 + 0.6 x strength, night x1.2 or rush x1.3, a pick-up within 150 m of a hotel (279) or mall (42, new `mall` group in services.json, not findable) x1.15; x1.0-x2.0 in 0.05 steps; rides of 2 km or less in the rain at most x1.4 (owner). Tip 15 %, Wallet "E-hail rides". Long-trip taper for every kind: above 5 km two thirds a km (`?econ=0` keeps night 2's fares). Sim at road-class speeds (8.2-8.4 m/s): delivery 1.78, taxi 2.02, ride 2.00 RM/min (median surge x1.31); income deliveries 47 % : fares 53 % (ride 26.4, taxi 26.6), inside the plan's 35 : 35 ±25 %; short rain rides 1.12x the median; Waterfront-airport taxi 2.66 -> 2.30 tapered. Unit 599/599, e2e econ-e3a 3/3, econ-e3a-touch 2/2 x2 sizes, regressions 36/36; desktop bench A/B against `87e9d8b`: no measurable cost, 87 programs both. Review: rides now count for City regular / reputation / the first-job hint. Rating, levels, streaks left for E3b; hot spots for E3c. Phone deferred to EP (`docs/economy/e3/`) |
| E3b | *proposed split:* the star rating and how it shapes offers; skill levels per kind (+4 % a level, at most +20 %) and streaks, counted in `economy-sim.test.ts` | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `e49fe4d` | Flag `rating`: every taxi fare and ride moves the passenger rating (4.5 start; clean +0.05, late -0.1, collision -0.2 each, harsh stop -0.1: 7 m/s² from 36 km/h within 30 m of the drop-off; giving up with the passenger aboard rated late); deliveries not rated. Below 4.0: one short offer, its pick-up 250-700 m off, ride surge at most x1.2; from 4.5 nearer pick-ups (70 % reach at 5.0). Levels: one per 10 clean jobs of a kind, +4 % on the fare (after the surge, "not part of the surge"), up to +20 %; streak: after 3 clean jobs in a row each clean job's tip +20 %. Save v2 `clean` + `streak` (older saves count their jobs as clean). Phone: standing line on Jobs, rating note on taxi/ride screens, levels in the profile; home screen unchanged. Sim: level 0 at 4.5 stars 1.79 / 2.03 / 2.00 RM/min (delivery / taxi / ride), income 47 : 53 inside the plan's 50 : 50 ±25 %; level 5 2.15 / 2.44 / 2.40; best of each screen 3.9 stars 1.95 / 1.84, 4.5 2.22 / 2.24, 5.0 2.70 / 2.44 (taxi / ride). Unit 617/617, e2e econ-e3b 3/3, econ-e3b-touch 2/2 x2 sizes, regressions 27/27 (+147/148 of a partial full desktop run); desktop bench A/B against `0263062`: no measurable cost, 87 programs both. Phone deferred to EP (`docs/economy/e3/`) |
| E3c | *proposed split:* hot spots: people at mapped bus stops in a downpour, mall closing bursts at 22:00 (bursts in real seconds, never a standing surge) | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `781f899` | Flag `hotspots` (rides must be on): when the rain passes 0.5 the three mapped bus stops nearest the player (1.2 km in a line, 2.4 km by road) each send a ride request for 90 real seconds, trips 0.5-2 km so the rain surge is the x1.4 short-ride cap, once a shower; when the clock passes 22:00 the two nearest malls send 3-4 requests for 120 real seconds, trips 0.8-3.2 km, closing surge x1.25 in place of near-a-mall inside `surge.max` (x1.5 on a dry night, RM 13.70 for 2 km). Priced when shown; the rating's gate (below 4.0 one short request, surge <= x1.2) and levels apply; no kapcai. Toast at the wheel, the Jobs ride row "Mall closing time: 4 requests, 1:52 left", requests first on the rides screen, a gone request refused. Data: services.json group `bus_stop`, 42 stops from the S2 `street.json` (1,024 places; the 982 old ones identical at the same index). Pure rules in `src/play/hotspots.ts`, tuning `economy.json` `hotspots`. Sim: downpour 2.70, closing 2.56 RM/min against a plain ride's 2.00; a session +0.45 RM/min; income 44.4 : 55.6 (47 : 53 without), inside 50 : 50 ±25 %. Unit 633/633, e2e econ-e3c 3/3, econ-e3c-touch 2/2 x2 sizes (7/7 again after the review fixes), regressions 22/22; desktop bench 3 pairs against `85894c1` on a shared GPU: no consistent direction, 87 programs, no compiles. Phone deferred to EP (`docs/economy/e3/`) |
| E4 | Kapcai express and pickup cargo | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `678ef4d6` (E4a), `afbd5586` (E4b) | Both sub-milestones done: kapcai express (E4a) and pickup cargo (E4b); N3-M4's second job is done here (`docs/economy/e4/`) |
| E4a | *proposed split:* kapcai express: old-town sites, the kapcai route profile with service roads and alleys, the short par | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `678ef4d6` | Flag `express`: a fourth Jobs row, Kapcai express: short hot food runs from the old town's food places (six boxes: Jalan Gambier, India Street's edges, Main Bazaar, Carpenter Street, Jalan China, Padungan) to homes, offices, schools, clinics and shops, by kapcai only (own or hired, both stops), open after 5 jobs; offered only from inside the old town and only for runs whose kapcai route takes >= 20 m of service road or alley and is no longer than the car's. Fare RM 4 + 3.00/km, tip 60 % inside 15 s + 1 s per 9 m; Wallet "Kapcai express"; no save field. Kapcai profile in `Router.ts` (alleys = flag 16 on 763 edges of `drive-graph.json`, cost 1; service 1.05; main roads dearer), searched only for express offers and the express job's GPS. Finding (E8 / owner): the par cannot be "beatable only through the back lanes": kapcai routes are as long as car routes in the old town (ratio 1.00) and a kapcai on the car route beats the par, so the kapcai-only rule keeps it. Sim: express 2.67 RM/min at the measured 9 m/s (1.33x the median; delivery 1.79, taxi 2.03, ride 2.00), income 52.5 : 47.5. e2e: a 525 m run with 347 m of alleys ridden in 48.2 s of a 73.4 s par, paid fare + full tip; by touch at mobile-390/-360. Unit 780/780, e2e econ-e4a 3/3, econ-e4a-touch 2/2 x2 sizes, regressions 44/44 desktop + 36/36 touch (E3b specs now expect express in the standing line); desktop bench A/B against `bc75fbd7`: no measurable cost, 87 programs, no compiles. Phone deferred to EP (`docs/economy/e4/`) |
| E4b | *proposed split:* pickup cargo: load units, handling by load, the load's condition, the dawn market run | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `afbd5586` | Flag `cargo`: a fifth Jobs row, Pickup cargo: loads from services.json's 82 hardware shops, markets and freight yards to homes (flats, terrace streets), shops and restaurants, by pickup only (own, hired or borrowed, both stops), open after 5 jobs. RM 6 + 3.50/km + RM 2 a unit (1-4 by band), times the load's condition, no tip. Loaded: engine -6 % and brakes -5 % a unit (`loadedSpec` on top of the upgrades; 0-50 km/h 4.68 -> 5.13 s at 1 unit), the load drawn in the bed by the draw range of the bed's own mesh (no material, draw call or program); every knock costs 10 % + the blow's damage (76 % after 6 m/s), shown on the HUD job line and the phone's job card. Dawn market run 05:00-08:00: from a market (new services.json group `market`, 5, appended; 1,029 places, older ones unchanged) to a restaurant at x1.3, first on the list. Save v2: no new field (a cargo job's `units`, `dawn`, `condition` read strictly; old saves load). Sim: cargo 1.88 RM/min (0.94x the median of five; delivery 1.79, taxi 2.03, ride 2.00, express 2.67), dawn run 1.73/min (markets 3-5 km out: finding for E8), income deliveries+express : fares : cargo 36.4 : 32.9 : 30.7 (plan 36.8 : 36.8 : 26.3). e2e: a run with a 6 m/s knock, the drop-off leg driven for real (1,679 m), paid RM 10.60 = 13.90 x 0.76; by touch at mobile-390/-360. Desktop bench, 3 pairs: p95 A +1.0, B +1.6 ms by the means, the same draw list and `play` ms (flagged: above the 1 ms line on B, cause not shown). Phone deferred to EP (`docs/economy/e4/`) |
| E5 | The dealer and a home | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `cff13240`, `de365936` | Split in two: E5a the dealer, E5b a home (rows below; `docs/economy/e5/NOTES.md`) |
| E5a | *proposed split, cut down 2026-12-04:* the dealer: buying at a mapped car or motorcycle dealer's forecourt without hiring first (its stock on the phone there, the vehicle handed over on the forecourt), the used kapcai at motorcycle dealers and the taxi with its permit; owned vehicles on the phone with where each stands; "bring it home" for a fee once E5b has a home. Already done by street cars (`docs/street-cars/NOTES.md`): the saloon and SUV as drivable kinds, buying the vehicle on hire or borrowed, the owned list with walk-to and the free "call your car", up to 8 vehicles | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `cff13240` | Flag `dealer`: on foot or stopped within 30 m of a mapped dealer (141 car, 15 motorcycle), a Dealer button (B) opens its stock on the phone; motorcycle dealers sell the used kapcai (RM 180), car dealers the hatchback (all) and the saloon, taxi with its permit, pickup and SUV by a fixed share of the dealers; bought by two taps, every check before the money, handed over new at the nearest safe kerb of the forecourt, in the owned list (up to 8); an owned taxi takes fares with no hire; the owned list says where each stands (street or district, distance). No save field (`owned[].at` was kept). "Bring it home" is a hook for E5b. Progression: kapcai 144 min, taxi 815, pickup 1,569 (2.4-2.7x the curve; finding for E8). Unit 805/805, e2e econ-e5a 3/3, touch 2/2; regressions desktop 54/54 + 21/21, touch 42/42; bench A 27.7/27.5, B 28.0/28.0 ms p95: no cost (`docs/economy/e5/NOTES.md`) |
| E5b | *proposed split:* a home: rent a room or a terrace house, rent per game day, sleeping, starting at home, buying the house | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `de365936` | Flag `home`: within 40 m of a mapped block of flats (52) or terrace street (278), the phone's fifth app, Home, rents a room (RM 6 a game day, 1 parking place) or a terrace house (RM 10, 2) or buys one (RM 4,500), two taps, every check before the money; terrace houses after 21 game days of rent paid on time. A game day = the running clock passing midnight in play, or a night slept; rent taken then, owed when the wallet is short, paid late when it can, the home let go after 3 owed days (no fail screen, no debt). Sleep at home from 20:00 to 07:00. A reload starts at the home's door; "Bring it home" (E5a's hook) RM 4 + RM 1 a km to the home's parking places. Save v2 `home` + `rentOnTime`, older saves read as no home. Progression: room 5 min, terrace 287 (both on the curve), the house 4,538 min after the kapcai (4-5x the curve; rent 36 % of the hatch's keep: finding for E8). Unit 819/819, e2e econ-e5b 4/4 + touch 2/2; regressions touch 58/58, desktop 69/71 (e4a's known route race; e5a's own two races, also on the base, fixed in its spec: 15/15); bench: no cost found (A cold +1.3 ms in the quiet pairs, B -0.9, the same calls, programs and `play` time; extra runs on a busy host inconclusive) |
| E11 | Airport and Kuching Sentral (IDEAS_ROUND2 ideas 1-3) | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | E11a `0c8e43ba`, E11b `f047db5d` | Done as two sessions, E11a (the airport) and E11b (Kuching Sentral): see their rows and `docs/economy/e11/NOTES.md` |
| E11a | *proposed split:* the airport: the Arrival Hall queue with fixed zone fares and the arrivals board; deadline transfers in real seconds (the Departure Hall, the sunset cruise, the fountain show) | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `0c8e43ba` | Flag `airportJobs` (S3c owns `airport`): in a car with a boot (all but the kapcai, refused with one line) stopped at the Arrival Hall kerb, a counted taxi queue (1-3 cars ahead); flights land every 150 s of play (half as often at night) with 2-4 passengers who take the cars ahead first, then the player's, at the fixed fare of the drop-off's zone by road (A to 4 km RM 13, B to 7 km RM 21, C to 10.5 km RM 29) plus the airport tip; after zone A the head of the queue waits 4:00. The Jobs app's sixth row and the Airport screen: queue, arrivals board by place of origin only (never an airline), zone fares, and deadline transfers from a hotel within 1.2 km to the Departure Hall (zones B-C, zone fare), the 17:30 sunset cruise or the 20:30 fountain show (meter), counted in real seconds from the pick-up (road m / 9 + 60 s): on time +RM 5 / +RM 4, late no bonus and -0.1 star, no fail screen; drop-offs at mapped places' road points. No save field (`airport` in save v2's job counts, old saves read 0). Sim: queue fares 1.98 RM/min (1.02x the median), the loop driven back empty 1.15 (0.59x), transfers 1.63 (0.83x), zone C out + Departure Hall back 1.83; finding for E8. Unit 835/835, e2e econ-e11a 4/4 + touch 2/2; regressions touch 56/60, desktop 72/75, all failures pinned lists gaining `airport` (updated; reruns 13/13 + 6/6); bench: no cost found (`docs/economy/e11/NOTES.md`) |
| E11b | *proposed split:* Kuching Sentral: bus-arrival bursts to taman homes on the meter, x1.2 at dawn, the airport shuttle fare, bus-parcel counters as a courier source | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `f047db5d` | Flag `sentral`: buses come in at the mapped Kuching Sentral (OSM node 4394277355; the taxi rank on the airport road in front of it, 2.4 km north of the Arrival Hall) every 180 s of play (half as often 23:00-05:00), by town only ("the bus from Sibu"), never a bus company; each brings 2-3 passengers who wait 2:30 at the rank for a taxi home to the flats and terrace streets 1-7 km away, on the taxi meter plus a 30 % tip, in any car with a boot (kapcai refused); a bus in from 05:00 to 08:00 pays x1.2. A quarter of the buses bring one airport shuttle passenger: RM 9 fixed to the Departure Hall deck (meter RM 11.30, zone A RM 13). Within 3 km the delivery list opens with a bus parcel from the parcel counter at the delivery fare (`PARCEL_COUNTERS`, E6's hook). New job kind `sentral` (level, ledger "Kuching Sentral", save v2 job count; no save field). The Jobs app's Kuching Sentral row and screen with the bus board. Fixed a GPS race: a pick-up reached at once lost its drop-off route (`Play.route` queues requests). Sim: rank fares 2.58 RM/min (1.29x the median), dawn 3.09 (1.55x, over the 1.5x rule), the loop driven back empty 1.32 (0.66x), shuttle 2.89, parcels at the counter 2.66, after a fare 0.99; progression slower with Sentral (taxi 815 -> 897 min); findings for E8. Unit 851/851, e2e econ-e11b 4/4 + touch 2/2; regressions touch 60/62 (the e3b-touch levels pin, updated; rerun 6/6), desktop 79/79; bench: no cost found (`docs/economy/e11/NOTES.md`) |
| E6 | Courier rounds, photo hunt and tour guide (+ food-court stack and tapau runner if there is time) | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | E6a `752528f0`, E6b `72e76fde`, E6c `3a9e6049`; together with E7 on `claude/econ-e6-e7-integration-8f3d19` | Done in three parts (rows E6a-E6c), run side by side with E7 from `e470a470` and merged together on the integration branch (`docs/economy/integration-e6-e7/NOTES.md`). The food-court stack and the tapau runner were left out (no time in any part). |
| E6a | *proposed split:* courier rounds: the several-stop job, legs routed one at a time, the round bonus (+ the food-court stack and the tapau runner if there is time) | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `752528f0` | Flag `courier`: after 15 jobs done, the Jobs app's Courier rounds row offers up to three rounds from the nearest post offices or parcel depots within 3 km (services.json's 26 `courier` places, plus the Sentral bus parcel counter with `sentral` on), 3, 4 and 5 parcels for homes, offices, shops, hotels, clinics and schools 200-1,200 m away; any vehicle or on foot. Handed over in any order, one GPS leg at a time to the nearest drop left or the one picked on the phone's job card. RM 3.50 a drop + RM 2.60 a km (the plan's 2.50 + 1.50 paid 0.56x the median), paid at each drop; a 25 % round bonus with the last drop inside the round's time. Given up part-way: the drops made stay paid, no bonus, not counted. Job kind `courier` (already in save v2 and the ledger); a round in hand saves its drops; no new save field. The food-court stack and the tapau runner are skipped (no food-court data). Fixed in passing: the Jobs screen squeezed its rows over each other (now whole, one line each, still no scroll). Sim: rounds 1.90 RM/min (0.95x the median, 1.06x a delivery), from the Sentral counter 2.37 (1.19x); findings for E8. Unit 864/864, e2e econ-e6a 3/3 + touch 2/2; regressions touch 54/54, desktop 76/82 under a busy host (the 3 that failed again also fail on base `e470a470`); bench: no cost found (`docs/economy/e6/NOTES.md`) |
| E6b | *proposed split:* the photo hunt: the phone camera, the distance and line-of-sight test, sets | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `72e76fde` | Flag `photo`: the phone's sixth app, Camera (the album, the sets, the five nearest landmarks not yet photographed with Directions), and a viewfinder over the game (subject and distance four times a second, no ray; shutter button or C; close). A shot collects one of the 27 public landmarks within its distance band (by size, to 600 m: Fort Margherita, the Astana and the DUN from the Waterfront count), within 18 degrees of the frame plus its size, and in line of sight (three rays against buildings only, `CollisionWorld.sightLine`, new, on the shutter only). RM 5 the first time, nothing after; sets RM 20 once (old town, worship, across the river, museums), RM 10 for 3 night or 2 rain shots. Save v2 field `album` (not the reserved `photos`, which Gameplay-04 fills); older saves read empty. Reusable `inView(target, eye, dir, ray?, frameDeg?)` in photo.ts for E6c and the wedding shoot. Sideways the six apps make two compact rows of three (six in a row overflowed six earlier touch specs). Sim: the hunt 2.71 RM/min driven to each (1.36x the median) to 3.75 shot from the band (1.88x, over the 1.5x rule), one-off RM 235 (6 % of 20 hours); findings for E8; artworks and the cat-statue set wait for artwork places. Unit 862/862, e2e econ-e6b 3/3 + touch 2/2; regressions touch 68/68, desktop 80/82 (econ-e11a toast and m7-play bump fail on base too); bench: no cost found (`docs/economy/e6/NOTES-e6b.md`) |
| E6c | *proposed split:* the tour guide: a hotel, three public landmarks, a stop in view of each | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `3a9e6049` | Flag `tour`: the Jobs app's Tours row (locked until 10 passenger rides and 4.5 ★) offers up to two tours from the mapped hotels (`stay`, by category and street only) within 1.5 km: three of 22 public landmarks (civic, worship, museums, parks, bridges, monuments; no streets or businesses) within 2.5 km, 150 m apart, the shortest loop of 2-9 km, back to the same hotel, any car (kapcai refused). At each, the GPS ends at a precomputed tour stop in view of it (`tools/dev/tour-stops.ts` -> `src/play/tourStops.json`: stopping roads 20-220 m away, 450 m for the far sights shown from the town's bank, a clear line past the chunk building footprints, reachable both ways); stand still (< 0.8 m/s, within 16 m) 5 s for the photographs, or skip the stop from the job card. Paid RM 6 + RM 1 a km + RM 4 a stop + RM 4 for all three + a 30 % tip: 2.30 RM a minute (1.15x the median), 1.62 with one skipped. A tour survives a reload through the saved job (stops, the next stop, stops made; no new save field). Notes `docs/economy/e6/NOTES-e6c.md`. |
| E13 | Regulars (IDEAS_ROUND2 idea 9): regular customers and contracts | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `a7407ce1` | Flag `regulars` (needs the Home flags: E5b's game-day counter). Paid deliveries are counted by mapped place (food, express and cargo customers, each courier drop); the third to one place offers a contract (a toast, then the Jobs app's Regulars row in the More work group, which now holds five): an order each game day for 5 game days from one restaurant 300-1,500 m away, at the delivery fare x1.1 plus the delivery tip, each paid before the next game day starts; RM 10 retainer once when all five are done; a missed day ends it with nothing charged; at most 2 at once; an unanswered offer is withdrawn after its next day. No new job kind (a contract's order is a delivery with `regular: id`); save v2 `regulars` (counts, contracts, offer; read strictly). Jobs stays at 7 rows at 360x800. Sim (finding for E8): from the town places RM 1.31/min at x1.1 (0.69x the 1.90 median), 1.53 with the retainer (0.81x); with a delivery-like approach 1.86 / 2.17 (0.98x / 1.14x): the approach decides it. Unit 926/926; e2e E13 2 desktop + 2 touch; full suite 316/332 with every failure checked against base (one was E13's, fixed: `?home=0` no longer counts days; e6c:37 and e11a:29 race on base too); bench: no measurable cost (flag off/on within 0.8 ms). `docs/economy/e13/NOTES.md` |
| E7 | Time trials on closed courses | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `9e63b1a5` | Flag `trials`: three courses built from named roads of the drive graph (Round Padang Merdeka, two laps, 1.34 km; The Waterfront roads, 1.23 km; Padungan to the Cat Statue, 0.98 km), on the Jobs app's Time trials row and screen; stopped at a start in a vehicle, RM 5 entry, a 3 s count-down; while running the course's edges are closed to the ambient traffic by a reusable `Traffic.close(id, edges)` / `open(id)` (vehicles on it leave, none spawns or turns onto it, those at its ends hold; E12's hook); checkpoints with the beacon and GPS; medals at 8 / 10 / 12.5 m/s pay once (RM 10 / 20 / 40, a first gold every tier, a gold again RM 2); the best run's ghost is one parked-vehicle instance; save v2 `courses` (best, medal, runs, splits, ghost) with migration. e2e asserts no ambient vehicle on the course on any frame of two runs. Findings for E8: the nine medals (RM 210) are 8.3 % of 20 hours' earnings (plan 5 % with photos); a road-speed run wins silver. `docs/economy/e7/NOTES.md` |
| E12 | The city's calendar (IDEAS_ROUND2 ideas 11-12): event surges, closures and event jobs, durian runs | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `960de403`, `1bb5ee5d`, close-out `6ce1af37`, E13 merged in `184811dc` | In two commits (E12a, E12b) on `claude/econ-e12-calendar-f5393a`, from `23bb8a2a`, then `night/city-realism-2` at `a6ca5926` (E13) merged in; local, not merged into night/city-realism-2. Bench: no measurable cost. A contract order to or from an event gets its surge; durian loads never count toward a contract. Findings for E8: Food Fair deliveries 1.10x the RM 1.90 median, rides at the fair 1.02x with the event (0.93x without), crowd rides home 1.29x, durian loads 0.76x (sellers are few: 3.9 km to the load). `docs/economy/e12/NOTES.md` |
| E12a | Events: the event surge at the event's place, its closed streets out of routes and traffic (E7's exclusion), Food Fair deliveries and crowd rides home | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `960de403` | Flag `events`: the icons' calendar (`calendar.ts` EVENTS) on the real date (`?date=` for tests; the automated date has none) at the game hour. A ride to or from a running event's place (400 m) is surged x1.25 more inside the x2 and rating caps ("city event"); its closed streets (drive-graph names inside the event's footprint, at the closure's hours: the countdown's four old-town streets 16:00-02:00, the Christmas parade's loop 19:00-21:00, and others) are out of every route search (new `RouteGraph.block`) and of the traffic (`Traffic.close('event:<id>')`); within 3.5 km of the Food Fair two deliveries from its stalls at x1.25 come first; in the hour after the parade, the regattas and the countdown two crowd rides home. The Food Fair publishes no closure, so the closure specs drive New Year's Eve. No new job kind, row or save field. `docs/economy/e12/NOTES.md` |
| E12b | Durian season runs on top of E4b's cargo (hotels refuse them) | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `1bb5ee5d` | Flag `durian`: 1 Nov-31 Dec the cargo list ends with a 3-unit durian load from a fruit seller (8 OSM greengrocers and Overture farmers' markets, `src/play/fruitSellers.json`, by category only) or a mapped market to a home or restaurant, never a hotel; priced and bruised as all cargo (a 6 m/s knock: 76 % of the fare). The automated date is in the season: `econ-e4b.spec` runs with `?durian=0`. `docs/economy/e12/NOTES.md` |
| E8 | Fines, and the balance pass (+ rental income, balance with everything) | Sonnet Medium | DONE (E8a, E8b) |  |  |
| E8a | *proposed split:* fines: red-light and one-way summons, paying, doubling when late, blocking a purchase | Opus 5.5 (owner's session) | DONE | branch `claude/econ-e8a-fines` | Flag `fines` (needs the Home flags): four times a second at the wheel the vehicle is snapped to the drive graph; passing a signal junction's first node while its approach has been red >= 1 s and still is, at >= 2 m/s, sends a red light summons (RM 15; a turn on red too); 20 m nose first against a one-way public street a one-way summons (RM 10); one in 20 s at most, none in a time trial or with `?life=0` (`Traffic.signalAt`, new). Toast, Wallet line and screen (Pay, Pay all), doubled once after 2 game days, the dealer refuses (and offers to pay) while one is unpaid. Save v2 `fines` gains `street`. Unit 961/963 (15 new; 2 need data-src), e2e econ-e8a 3/3 + touch 2/2, regressions 25/25 (Chrome: no Edge on this PC); bench on boss (Chrome, 3 alternating build pairs): no measurable change. 2026-12-22 (`claude/boss-e8`): legal driving beside a narrow median was fined as one-way on 112 streets; now on none (whole-map unit test), wrong-way runs still caught. `docs/economy/e8/NOTES.md` |
| E8b | *proposed split:* renting out an owned vehicle; the balance pass over every job kind, retuning `economy.json` only | Opus 5.5 (lane 2, boss) | DONE | branch `claude/econ-e8b-rental` | Flag `rental` (needs the Home flags): a new `car_rental` group (4 offices, appended); rent out an owned vehicle (not the one in use, two at most) at an office for RM 1-3.50 a game day and 3 % wear; taken back free to a kerb. Balance pass: night 2's fares, tips and repair price moved to `economy.json` `night2` (read only with `?econ=0`; owner, 2026-12-12); delivery +20 %, taxi +10 %, courier, airport zones, repairs RM 5 + 26 (13 % of pay), vehicles about -55 %, home 3 / 5 / 1,400, medals halved, Sentral dawn x1.1. Purchases and the house now on the curve; earnings by five hours (RM 671), the shares and the loops stay findings. Unit 972/972; e2e econ-e8b 2/2 + touch 2/2; full suite 340 passed (the rest base failures or races fixed in the specs). `docs/economy/e8/NOTES.md` |
| E9 | Tambang river ferry | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | `afc3a946` | Lane 3 on boss, branch `lane3/e9-ferry` (local). Flag `ferry`: a tambang moored at each of the nine mapped jetties (moorings and boarding places generated on the shipped collision, `tools/generate-world/build-jetties.ts` -> `src/play/jetties.json`); E or the prompt takes the helm while the car stays parked; 1-6 passengers board for one of the 3 nearest jetties across (900 m) and pay RM 1.50 each alongside it (Wallet "River ferry", `jobs.ferry`); the next board for the way back; ashore only at a jetty. Not a `DriveKind` (it would have to be excluded from hire, fuel, workshops, dealer, home and the saved vehicle): its own controllable, `FerryDesk`, steered by the car's keys and touch pedals; `BoatBody` keeps the whole hull on loaded water under no deck below 4.5 m. One instanced mesh drawn with the traffic's program (no new program). Earnings 1.42x the median for a perfect helmsman (under the 1.5x rule; finding for E8b). Phone E on/off: 16.8 / 22.3-22.4 ms p95 both ways, no cost; desktop on the console: render and calls within noise, +1-3 calls. Unit 963/963; e2e 2 desktop + 1 touch (a whole crossing by touch pedals). `docs/economy/e9/NOTES.md` |
| E10 | Docs and report | Sonnet Medium | DONE | 588e16c7, merged 7c2a6f1e | 2026-12-13, branch `lane-e10/docs`. README "Earning and spending money", `LIMITATIONS.md` (economy: invented prices, inferred places, simplifications, open balance findings), `docs/economy/REPORT.md` (each milestone, the measured earnings curve, income shares, the perf table with laptop and boss numbers marked, open findings and the owner's questions); `docs/FLAGS.md` checked, every economy flag is listed, no change. Documents only: no e2e or bench run. The full e2e is a separate session's |
| E14 | Lorry freight: the lorry as a vehicle kind (dealer, fuel, workshop, rental, save v2; too long for a home), freight hauls from the port roads, yards and factories to warehouses, building sites, builders' merchants and markets, and the balance pass that brings five hours near RM 1,000 | Opus 5.5 (lane on boss) | CHECKED, not merged | `aff5aca0`, `08e5b7a7`, `d9a5993b` (merge of `claude/boss-e8`), `d9b85a4c` (traffic sees the whole lorry) | 2026-12-23. Branch `lane-e14/lorry` from `39d24f92`, local. Flag `freight`. Sim: freight RM 4.70/min (2.20x the 2.14 median, over the 1.5x rule by the owner's choice); the lorry (RM 220) bought after the kapcai at 169 min; first hour RM 126 (unchanged), five hours RM 989 (was 671). `earn-rate-after.json` confirms these. Unit 1007/1007; E14 e2e desktop 4/4, touch 1/1; neighbouring specs pass (one fps limit passed alone; `m6-life.spec.ts:119` fails on the base too). Bench: no clear CPU cost (two clean pairs, a few tenths of a ms not ruled out), draw calls and triangles level. Owed: a phone run, a person playing a haul. `docs/economy/e14/NOTES.md` |
| EM2 | Merge S3a-S4 (the rest of the south line), at the first milestone boundary after the south line reports S4 DONE | Opus 5.5 High (plan said Fable; a coordinator-started session cannot run above Opus) | DONE | (the merge-all commit, see `git log -- docs/merge-all`) | Done by the owner's "merge everything": the economy line (E1b tip `2d13e6d`) merged into the south line's tip (`f46c4c9`: S3a-S4, roundabouts S0/S1, the map grown to 1,316 chunks) as one merge commit. Only conflict: `src/flags.ts` and its test (both lines' flags kept). `services.json` regenerated on the grown map: 940 places, 24.5 kB (was 913); the new west column and north row have places. Unit 458/458, `data:validate` 11/11, build clean, full e2e 200/200 in Edge on a fresh port; spot check of the malls, Saradise, the airport, hire and minimap icons on the production build. Phone not used: EP stays open (`docs/merge-all/NOTES.md`) |
| EP | One phone check of the whole economy line, after the south chain is finished | Opus 5.6 (plan said Sonnet 5.5 Medium) | PARTLY DONE: virtual phone checked, REAL PHONE OWED |  | 2026-12-24, on a virtual phone by the owner's choice (30 Hz, so only late frames and script time compare; says nothing about a real phone). Home, Jobs, Vehicles, Wallet and Lorry freight fit and answer touches at 360x800 and 375x812. Two rounds: no added stutter, tip against baseline or economy on against `?econ=0`; `play` 0.1-0.3 ms a frame higher with it on. Lorry with 6 pallets driven, no clear cost against the hatch. Two small layout faults noted. Real-phone series ready to run (`docs/economy/ep/NOTES.md`) |

Rows are in run order (section 5). A *proposed split* row replaces its parent when the coordinator starts it: each
sub-milestone is its own session, chained on the previous branch, with its own section in the parent's `NOTES.md`; the
parent is DONE when its last sub-milestone is. A milestone without split rows runs as one session.

Every "Done when" is an e2e test that runs on `desktop-1920` and on `mobile-390` (by touch, with the HUD overlap check); a
drive to a far place is done once per milestone with the route driver, and the rest of a test stands the vehicle at the goal
with `placeCar`, as the taxi test does, to keep each test under three minutes. Each closes with `kuching-milestone` (with the
names above), phone budget against the economy baseline, and a check that no shader program is compiled by any new action.

**E0. Core.** `src/play/economy.json` + `economy.ts` (validated getters), a ledger in `src/play/ledger.ts` (earned and spent by
category), save v2 + migration, the `econ` master flag and one flag per later system, a Wallet screen on the phone (earned and
spent by category this session and in all). The phone's home becomes a grid of apps (Jobs, Vehicles, Map, Wallet, and later
Camera and Home), each a screen of its own, so it fits 360x800 with every later system in it. Measure the baseline: the production build of night 2's end, three phone pairs on
scenarios A, C and E, and the earning rate with the script used for section 1. The simulated-player test exists and checks
today's curve. **Done when:** a v1 save put in localStorage loads with the same money and vehicle and is written back under
`k3d.save2`; `?econ=0` plays as night 2 and leaves `k3d.save2` alone; the Wallet screen shows a paid job under its category.

**E1. Places to spend, and hire and own.** `tools/generate-world/build-services.ts` (`npm run data:services`) writes
`services.json` from OSM and Overture: petrol stations, car and motorcycle workshops, spray and detailing shops, car and
motorcycle dealers, clothes shops, blocks of flats and terrace streets for homes, cargo sources, courier depots, jetties;
de-duplicated between the two sources, each within 60 m of a public road, labelled by category and street. Minimap icons by
kind (shown near the player only), "Find the nearest..." on the phone with GPS. The rule-parked vehicles become hired: the
prompt shows the price, the phone shows the meter; the Jalan China hatch is owned. **Done when:** "Find the nearest petrol
station" routes to a mapped one; hiring the starter kapcai takes the unlock fee and the meter runs while it is driven and
stops when it is left; the owned hatch costs nothing.

**E2. Fuel, workshops, upgrades and paint.** A fuel number per vehicle and the empty-tank limp; filling at a forecourt; repairs
at workshops at the formula's price, the phone's mobile mechanic at a premium; upgrades (engine, brakes, tyres; three tiers)
as multipliers on `VEHICLE_SPECS`; paint. All saved per vehicle. **Takes over N3-M4's "vehicle damage builds up and costs
money to repair".** **Done when:** after a drive the tank is lower; at a station the tank fills and the money drops by the
price; a workshop repair costs less than the mobile mechanic; a tier-1 engine raises the measured 0-50 km/h time by the factor
in the file; a repainted vehicle keeps its colour after a reload.

**E3. E-hailing with surge, and the rating.** A third job kind (`ride`) for any car, fares and surge from the tuning file; surge
from `world.weather` and the hour, and from the pick-up's distance to mapped hotels and malls; the star rating and how it
shapes offers; the offer shows the surge. Also: the unpaid approach is shortened by preferring nearer pick-ups as the rating
grows. **Done when:** with `__k3d.setRain('on', 1)` and a night hour the offers show a surge above x1.5 and a ride pays fare x
surge; a collision on the way lowers the rating; a 3.9-star player gets only short offers.

**E4. Kapcai express and pickup cargo.** **Takes over N3-M4's "a second job type that uses the vehicle differences"**, and its
Done when. Express: old-town sites, a kapcai route profile that may use service roads and alleys, the short par. Cargo: load
units, handling by load, the load's condition, the dawn market run. **Done when:** an express run is finished by kapcai inside
its par on a route that uses at least one service road; a cargo run is finished by pickup and a knock on the way lowers the pay
by the condition lost; on the emulated phone both are taken and finished by touch.

**E5. The dealer and a home.** Dealer screens (on the phone, at a dealer's forecourt), the saloon and SUV as drivable kinds,
owned vehicles on the phone (where each stands; "bring it home" for a fee); renting a room or a terrace house at a mapped
place, rent per game day while playing, sleeping to the next morning, the game starting at home; buying the house. **Done
when:** a kapcai is bought, is in the owned list after a reload and costs no hire; with a room rented, a reload starts at the
home; a game day passing takes the rent; sleeping moves the clock to 07:00.

**E6. Courier rounds, photo hunt and tour guide.** A job with several stops (any order, legs routed one at a time); the phone
camera (aim, distance and line-of-sight test, sets); the tour (hotel, three public landmarks, a stop in view of each).
**Done when:** a three-drop round is paid per drop and its bonus; a landmark photographed from a valid place pays once and a
second shot pays nothing; one from behind a building is refused; a tour with three stops is paid.

**E7. Time trials.** Three courses from named roads, closed to ambient traffic while running (traffic keeps off the course's
edges and those waiting at its ends hold), checkpoints with the beacon, medals and prizes, the ghost of the best run as one
parked-vehicle instance. **Done when:** a course is finished through every checkpoint, a medal is paid once, the best time
survives a reload, and no ambient vehicle enters the course during the run.

**E8. Fines and the balance pass.** Red-light and one-way summons from night 2's signals and road rules, paid on the phone,
doubling when late, blocking a purchase when unpaid. Then the balance pass: replay section 1's measuring script with the new
jobs, compare with the curve, retune `economy.json` only, and log each change. **Done when:** driving through a red light at
a signal junction issues one summons and paying clears it; the simulated-player test passes with the final numbers; the measured
rate is within the curve's band at 10 minutes and 1 hour.

**E9. Tambang river ferry.** A boat `DriveKind` (water physics on the river surface, banks as walls), a boat built in code from
the kit, the nine jetties as stops, passengers who pay per crossing (people from N3-M1 if it has run, otherwise the stop marker).
**Done when:** the player boards a tambang at a jetty, crosses to the opposite bank's jetty and is paid; the boat cannot leave
the water; on the emulated phone it is steered by the touch pedals; the phone budget holds at the Waterfront (scenario E).

**E11. Airport and Kuching Sentral.** (IDEAS_ROUND2 ideas 1-3; after E5, because it needs a car with a boot.) A queue at the
Arrival Hall kerb, an arrivals board on the phone ("a flight from Kuala Lumpur lands in 1:40": place names only, never an
airline), a passenger with luggage for the car at the front, fares fixed by zone (A up to 4 km, B 4-7 km, C 7-10.5 km), back
to the head of the queue after a zone-A fare; deadline transfers to the Departure Hall, the 17:30 sunset cruise and the 20:30
fountain show, counted down in real seconds; Kuching Sentral bus bursts ("the bus from Sibu") to taman homes on the meter,
x1.2 from 05:00 to 08:00 game time, and bus-parcel counters as courier sources. **Done when:** in a car with a boot at the
Arrival Hall kerb the queue takes the player and a landed flight gives a fare at its zone's fixed price, and a kapcai is
refused; a transfer reached inside its real-second deadline pays the on-time bonus, a late one pays without it and costs 0.1
star (no fail screen); a Sentral burst offers 2-3 fares to taman homes on the meter; no airline or bus company name appears.

**E12. The city's calendar.** (IDEAS_ROUND2 ideas 11-12; after E7, whose "keep traffic off these edges" it reuses.) While a
calendar event runs (on the real date; `?date=` is for tests only), rides to and from its place pay x1.25 inside the x2 cap,
its closed streets are taken out of routes and traffic, and event work is offered (Food Fair deliveries, crowd rides home
after a parade). In durian season pickup cargo has a second source: durian loads from fruit sellers to homes and restaurants,
never to hotels. **Done when:** with `?date=` on a Food Fair day, at its hours, rides there show the event surge and Food Fair
deliveries are offered; the event's closed streets are in no route and no ambient vehicle drives them; on the automated
browser's date (no event) the offers are as before; a durian load is never offered to a hotel, and a knock lowers its pay by
the condition lost.

**E13. Regulars.** (IDEAS_ROUND2 idea 9; after E6, using its courier sites, and E5's game-day counter.) After three
deliveries to the same mapped place, it may offer a contract: one job at the start of each game day for five game days, done
before the next day starts, at the normal fare x1.1, and a RM 10 retainer when all five are done; a missed day ends it with
nothing charged; at most two at once; saved in v2. **Done when:** a third delivery to one place offers a contract; its job
appears at the start of the next game day; five days done pay the retainer once; a missed day ends the contract without a
charge; an open contract survives a reload.

**E10. Docs and report.** README (how to earn and spend), LIMITATIONS (invented prices and fares, category labels, the
inferred items), `docs/FLAGS.md`, `docs/economy/REPORT.md` with the measured curve and the perf table; full e2e in the background.

**Owner, not agent:** play it on a real phone and say whether money comes too slow or too fast; answer the open questions.

## 5. Sequencing

**Run order (2026-11-29; the owner: "follow your recommendations").** EM -> E1 -> E2 -> E3 (+ e-hail hot spots, skill
levels and streaks) -> E4 -> E5 -> E11 -> E6 (+ food-court stack and tapau runner if there is time) -> E13 -> E7 -> E12 -> E8
(+ rental income, balance with everything) -> E9 -> E10. **EM2** (merge S3a-S4) goes in at the first milestone boundary after
the south line reports S4 DONE, wherever in this order that falls. **EP** (one phone check of the whole line) comes last,
after the south chain is finished. The cut line moves: E0-E5 + E11 is "the economy on the whole map"; E6 onwards can move or
drop one at a time. The rest of this section is the plan's first reasoning (2026-11-26) for running after night 2.

Run after night 2, on `night/economy-1` from night 2's last commit. **Why not earlier:**
- **N2-M2 regenerates the chunk data and the drive graph** (roundabouts, dual carriageways, widths). Every fare is a road
  distance and every par time follows from it, so each price measured now would move; `jobs.json` and the new `services.json`
  snap places to roads within 60 m, so the place lists change; the trial courses are lists of road edges and would point at
  edges that no longer exist; the rule-parked places (hire) depend on road types and widths.
- **N2-M3 makes the lights work and the GPS keep the road rules.** Fines (E8) cannot exist without it; waiting at red lights
  changes trip times, so the tips' par times and the e-hail and express pars would be tuned to roads without lights and
  feel unfair afterwards; the route profiles of E4 must keep the same one-way and roundabout rules.
- **N2-M0 sets the baseline and the data hash.** The economy's phone budget is measured against night 2's end, and its new data
  file must carry night 2's `?v=` hash. Before N2-M0b's LOD and V5 hide, the old town (the express's home) is the heaviest place.
- **The same files**: `Play.ts`, `Phone.ts`, `flags.ts`, `Router.ts` and `traffic.ts` are touched by night 2; running both at
  once would mean merging them by hand.

**And night 3:** E2 and E4 take over N3-M4's repair and second-job items, and E0's save v2 takes over N3-M1's walking position.
When this plan's milestones are DONE, mark those items in `PLAN_N3.md` as "done in `PLAN_ECONOMY.md` E<k>" so nothing is built
twice. Everything else in night 3 is untouched; its "a person at every job pick-up and drop-off" works for every job kind here
because all of them stop at the same kind of `Site`. If night 3 runs first instead, E2 and E4 shrink to what N3-M4 left.

## How the work runs (the owner's rules, 2026-11-29)

a. **One new session per milestone**, never carried on into the next. A milestone with clearly separate parts is split into
   sub-milestones (E3a, E3b, ...), each a new session chained on the previous branch, each with its own section in the
   NOTES. About one day's work for one coherent change per session.
b. **Every session watches its own context.** At about 60 % it stops starting new work, commits what is safe, writes
   `NOTES.md` with exactly what is done, what is left and the pitfalls, and reports "context handoff". The coordinator then
   starts a fresh session for the rest from the same branch. Never run until the context is compacted in the middle of a task.
c. **Sonnet 5.5** for pure test runs, benches, re-pinning tests, docs and status updates. Wide code searches and file sweeps
   go to Explore subagents, so the session's own context keeps only the conclusions.
d. **Sharing the PC with the south chain.** Never use the phone (no adb, no `phone-bench.sh`, no port 4196): the phone cost
   is checked once, in EP. Desktop benches are compared against a baseline run back to back on the same host, and 1 ms of
   p95 or less is noise. Kill only the vite and Playwright processes your own session started. Never touch the south
   worktrees or branches, `night/city-realism-2` or `main`.

## 6. Risks

- **Phone performance.** Rules: no new shader program (markers use the beacon's material, the ghost and owned vehicles are
  parked-vehicle instances, the boat uses the kit's materials; e2e-checked); no per-frame work beyond a 4 Hz place lookup on a
  grid; route searches only on a phone action and never more than one a frame (offers today cost 5-29 ms unthrottled; express
  and courier add route profiles and legs, so they are spread over frames and measured at 4x CPU); `services.json` under 30 kB,
  fetched with `jobs.json`. The tambang is the one new draw call. Budget: `PLAN.md` as amended by `PLAN_N2.md` against night 2's
  end, measured with the on/off method of M7 (`?econ=0` in one page) because the bench pairs have not been conclusive.
- **Save compatibility.** New key, one-way migration, v1 left untouched; a damaged value gives a fresh save, never a crash;
  unit tests on real v1 values. Risk: a player who plays `?econ=0` after migrating sees their v1 progress, not v2: documented.
  localStorage is per device and lost with site data, as today.
- **Scope.** Eleven milestones are more than one night. The cut line: E0 to E5 is the economy (earn more ways, spend on fuel,
  workshops, vehicles and a home); E6 to E9 are extras that can move to a second night or be dropped one by one without
  breaking the rest. The tambang (L) is last on purpose.
- **Balance.** Inflation once everything is bought (upkeep and the house keep money meaningful); a dominant job (the
  simulated-player test reports the rate of each job kind, and no kind may pay more than 1.5x the median per minute); grind
  (no unlock needs more than about an hour of the job before it). All in one file, so the owner can tune it.
- **Honesty.** Prices, fares, customers and the surge are invented; places are real only by category or mapped name. Brands on
  petrol stations and dealers are mapped names, but the default label stays the category (open question 3).
- **Test time.** Job e2e tests take 2 to 7 minutes with the blind route driver; one full drive per milestone, `placeCar` for the
  rest, and the full suite in the background.

## Open questions for the owner

**Answered 2026-11-26: "go with defaults".** Each question below takes the plan's default: (1) lifelike small prices and
compressed big ones, as in the price table; (2) rule-parked vehicles become hired, the Jalan China hatch is owned; (3) category
labels, mapped names only for landmarks; (4) economy after night 2 and before night 3, so building starts on
`night/economy-1` from night 2's last commit once `PLAN_N2.md` is DONE; (5) closed-course time trials only; (6) fines for red
lights and one-way streets only. The questions are kept below for the record.

1. **Prices:** lifelike small prices and compressed big ones (a used kapcai about an hour of play), as above? Or all prices
   lifelike with higher pay, or all compressed?
2. **Hire instead of taking:** may the rule-parked vehicles become hired by the hour (the hatch stays the player's own)? It
   removes the "take any car" freedom of night 1 but gives the dealer its point.
3. **Names:** keep category labels ("a petrol station, Jalan Tun Razak"), or show the mapped name where OpenStreetMap or
   Overture has one (which includes fuel and car brands)?
4. **Order with night 3:** economy first (as this plan assumes, taking over N3-M4's job and repair items) or night 3 first?
5. **Time trials:** are closed-course time trials enough, or do you later want races against AI drivers?
6. **Fines:** red lights and one-way only, or also speeding (only 28 roads have a mapped limit)?

## Decision log
(one line each: date-time, milestone, decision, reason)
- 2026-11-26 plan: pasar malam stall, kopitiam food and parking fees cut; street races reshaped as closed-course time trials;
  reason: no mapped night market, hunger and paid parking are chores, and the traffic AI cannot race.
- 2026-11-26 plan: save v2 under a new key `k3d.save2`, v1 read once and never written; reason: an older build or `?econ=0`
  can never overwrite or misread the new progress.
- 2026-11-26 owner: "go with defaults" for all six open questions (see that section); building waits for night 2's end,
  as section 5 requires. Night 2 was at N2-M0a (uncommitted) when this was decided.
- 2026-11-26 plan: section 1's 375x812 fare probe: its rerun hung because the night-2 session started editing source in the
  same checkout at 23:43, so Vite reloaded the page; the first run's hang (23:28) came before those edits and was the
  probe's own touch step for leaving the car.
- 2026-11-26 plan: tuning in `src/play/economy.json` bundled at build time, map places in a generated `services.json`; reason:
  no extra download for numbers, and the place data follows the `jobs.json` pattern (positions and groups, no names).
- 2026-11-28 E0: master flag `econ` with one reserved flag per later system; `?econ=0` keeps night 2's phone and v1 save, and
  `?m7=0` means no economy at all.
- 2026-11-28 E0: with the economy on, progress is also saved when the page is hidden (not on `pagehide`, so an old hidden tab
  cannot overwrite newer progress when it closes).
- 2026-11-28 E0: money already spent in a v1 save (earned less money) is entered in the ledger as "Before the Wallet"; the
  star rating starts at 4.5. The ride tip, surge hours and taxi, saloon and SUV fuel are not priced in the plan and are left
  out of `economy.json` until their milestones.
- 2026-11-28 E0: `m7-play.spec.ts` now runs with `?econ=0` (night 2's phone); the economy's specs are `econ-*`, and the touch
  play spec runs with the economy on. On the touch layout the exit button is `#btn-exit`, not `#speedo-exit`.
- 2026-11-28 E0: no city tour (nothing in the world looks different); phone screens are in `docs/economy/e0/shots`.
- 2026-11-29 owner: follow your recommendations (IDEAS_ROUND2 question 1): merge the south line before E1. Its S2 + icons
  tip is merged now (EM); S3a-S4 come later as EM2, at the first milestone boundary after the south line reports S4 DONE.
- 2026-11-29 owner: follow your recommendations (question 2): keep the clock (45 s a game hour by day); flights, buses and
  deadlines use real-second timers.
- 2026-11-29 owner: follow your recommendations (question 3): boards may name places ("a flight from Kuala Lumpur", "the bus
  from Sibu"); no airline or bus company names.
- 2026-11-29 owner: follow your recommendations (question 4): above 5 km the per-km rate falls to two thirds for every job
  kind; `earn-rate.ts` measures at road-class speeds.
- 2026-11-29 owner: follow your recommendations (question 5): renting out an owned vehicle is allowed (folded into E8); the
  night-market pitch stays out for now.
- 2026-11-29 owner: follow your recommendations (question 6): events follow the real date; `?date=` stays for testing only.
- 2026-11-29 owner: follow your recommendations (question 7): short rain rides are capped at x1.4, under the 1.5x rule.
- 2026-11-29 owner: new milestones E11 (airport and Kuching Sentral), E12 (the city's calendar) and E13 (regulars), plus
  EM, EM2 and EP; the run order of section 5; the rules of "How the work runs". Milestones the plan gave to Fable run on
  Opus 5.5 High, because a coordinator-started session cannot run above Opus.
- 2026-11-29 EM: E0's reserved economy flag `places` is renamed `services`; reason: N3-M2 (merged from the south line)
  already uses `?places=` for the weakest places, a world flag that `?econ=0` must not switch off. Nothing read the
  reserved flag.
- 2026-11-29 EM: `services.json` is generated once, on the big map (S2's box), from S2's `data-src` caches: 913 places,
  23.6 kB. The Overture limit stays 0.75 (at 0.5 the file would be 29.5 kB, at the edge of the 30 kB budget).
- 2026-11-29 EM: the e2e suite uses the south line's per-checkout port (5200-5999, hashed from the checkout's path, a fresh
  server every run); E0's `PUBLIC_PORT=5174` is gone from `playwright.config.ts`.
- 2026-11-29 E1a: "Find the nearest..." is a screen of the Map app, not a fifth app on the home grid; reason: it is a GPS
  action, and the grid of four apps keeps its fit on a 360 px phone and sideways.
- 2026-11-29 E1a: terrace streets are neither listed nor drawn; reason: they are inferred from building shapes, not mapped,
  and are homes (E5). The eleven other groups are all findable, blocks of flats included.
- 2026-11-29 E1a: `services.json` is fetched once the game runs (not when the phone first opens, as section 3 said), with
  `withDataVersion` (the build hash, which covers the file); reason: the minimap icons need it near the start. 8.9 kB gzipped.
  `jobs.json` keeps the manifest hash it had (not this milestone's change).
- 2026-11-29 E1a: icons for at most 24 places within 400 m, drawn on the 2D minimap canvas (one small canvas per kind; no
  WebGL); the GPS's goal larger with a ring. Not on the full map yet.
- 2026-11-29 E1a: the nearest by road is the shortest road route among the six nearest in a straight line, searched one a
  frame and stopped early once the straight line is no shorter than the best road; the GPS then plans its own route.
- 2026-11-29 E1a: kinds are labelled "a petrol station", "a car workshop", "a motorcycle workshop", "a spray and detailing
  shop", "a car dealer", "a motorcycle dealer", "a clothes shop", "a hardware shop, market or freight yard", "a post office
  or courier depot", "a block of flats", "a jetty", then the mapped street.
- 2026-11-29 E1b: hire prices were already in `economy.json` (E0: `hire.unlock` 2, `perMinute` 0.30, `taxiPerMinute`
  0.45); nothing added. The same fee for every kind; the pickup hires at the kapcai's rate a minute (the plan prices
  only the taxi apart).
- 2026-11-29 E1b: the meter counts real minutes at the wheel (not game minutes, not while paused or out of the
  vehicle) and takes its money in 10-sen steps, because the wallet and the save are kept to 10 sen; at RM 0.30 a minute
  that is a step every 20 s, without the wallet's flash.
- 2026-11-29 E1b: getting back on the same hired vehicle costs no new fee; taking any other vehicle ends the hire, and
  the hired one is left standing, for hire again. The player's own vehicles never cost anything.
- 2026-11-29 E1b: with an empty wallet the meter lets its steps go unpaid and says so once (no debt is kept: the plan
  allows no loans); without the fee in the wallet a vehicle cannot be hired. Reason: money never goes below zero, and a
  player who has spent everything can still drive back to work.
- 2026-11-29 E1b: with hire on, the player's own vehicles that a save left standing are put back after a reload, and
  are never the one removed when more than three vehicles are left about (closes E0's known issue).
- 2026-11-29 E1b: a saved value with no readable hire and no readable vehicle in use now puts the player at the wheel
  of their first owned vehicle (it used to give the default hatch beside the owned one, which hire would then have
  metered). A save from E1a or `?hire=0` that holds a taken vehicle loads as a hire already under way: no fee, the meter
  from then on.
- 2026-12-01 EM2 (owner: "merge everything, commit then push"): the economy line is merged into the south line's tip
  (`f46c4c9`) rather than the other way round, so one commit holds both lines; map data is the south line's grown map, and
  `services.json` is regenerated on it (940 places). The phone check stays in EP.
- 2026-12-04 E2a: taxi, saloon and SUV tanks priced (the plan priced only the hatch, kapcai and pickup): taxi 20 km at
  RM 0.45 a km (RM 9 a tank), saloon 22 km at RM 0.45 (RM 9.90), SUV 18 km at RM 0.60 (RM 10.80); reason: a taxi and a
  saloon drink like a hatch with a bigger engine, an SUV like the pickup.
- 2026-12-04 E2a: an empty tank caps the speed at 8 km/h, forward and back, and does not cut the engine's pull; reason: a
  first version also cut the pull to 35 %, and an empty hatch on grass then stood still (stranded), which the plan forbids.
- 2026-12-04 E2a: the forecourt is anywhere within 30 m of a petrol station's mapped point in `services.json`, stopped
  (under 0.5 m/s); reason: the file has points, not forecourt outlines. Filling is the whole tank, or what the wallet holds
  in 10-sen steps (no debt); by the Fill up button, U, or the phone at the pumps.
- 2026-12-04 E2a: the can is for a low or empty tank only (15 % or less), one at a time: a quarter tank at 1.5 times the
  pump price plus RM 5 (RM 8 for a hatch), poured in 20 real seconds later; a game saved while it is on its way saves the
  tank as if poured (no countdown in the save). Reason: a can is for reaching a petrol station, not a cheaper way to fill.
- 2026-12-04 E2a: vehicles for hire and borrowed traffic cars are 35-75 % full, fixed per parking place or traffic car
  (a hash of its key), so the same vehicle has the same tank every time; the tank of a vehicle on hire is kept in
  `hire.fuel` and goes with it when it is bought. Save v2 already had the fields: no migration.
- 2026-12-04 E2a: the tank burns by the metres the body moved (`VehicleBody.odometer`), so placing a vehicle (reset, a
  test, the free "call your car") burns nothing.
- 2026-12-04 E2a: fuel per minute of work lands at 10.6 % of delivery pay in the hatch and 10.3 % of fares in the taxi,
  a little above section 3's 8-10 %; left as it is until upkeep (E2b) and the simulated player settle the shares together.
- 2026-12-04 E5a (cut down by the E2a session, as asked): street cars (merged `9ef9f67`) already made the saloon and SUV
  drivable, buying the vehicle on hire or borrowed, the owned list with "call your car", and up to 8 vehicles; E5a keeps
  buying at a mapped dealer without hiring first, the used kapcai and the taxi permit, where each owned vehicle stands,
  and "bring it home" once E5b has a home.
- 2026-12-04 E2b: one session, not split (workshops and repair, then upgrades and paint, fitted in one).
- 2026-12-04 E2b: a bay is anywhere within 30 m (`repair.bayM`) of a mapped workshop's point, stopped at the wheel, as
  E2a's forecourt; cars at car workshops, the kapcai at motorcycle workshops (the plan's "motorcycle workshops for the
  kapcai"); spray and detailing shops paint any kind. Every mapped car workshop does repairs, all upgrades and paint.
- 2026-12-04 E2b: the SUV repairs at the pickup's x1.2 (`repair.suvFactor`; the plan priced only the kapcai and pickup apart);
  the taxi and saloon at the hatch's. The hatch's workshop price is the old phone repair's, unchanged.
- 2026-12-04 E2b: the mobile mechanic is paid when called and repairs the vehicle in use 30 real seconds later
  (`repair.mobileSeconds`), one at a time; if the vehicle in use has changed by then the money comes back; a game saved
  during the wait saves the vehicle as repaired (as E2a's can). With `?workshops=0` the phone repairs at once, as before.
- 2026-12-04 E2b: upgrades multiply `VEHICLE_SPECS` by `upgrades.effect` (engine x1.08/1.16/1.25 on the pull and
  x1.03/1.06/1.10 on the top speed; brakes x1.1/1.2/1.3; tyres x1.06/1.12/1.2 on cornering grip), never `power`. The
  measured 0-50 km/h gain is a little above the engine factor (flat road 1.3-1.7 % at tier 1, Jalan China 2.6 %), because
  the rolling resistance and slope do not grow with the engine; the tests hold it within 2.5 % (flat) and 4 % (street).
- 2026-12-04 E2b: upgrades and paint are for the owned vehicle in use only; a hired or borrowed one is repaired but never
  upgraded or painted, and drives stock even when an owned vehicle of its kind is upgraded. An upgrade asks once to
  confirm; paint is picked, then confirmed. Eight solid colours (the first car's yellow among them), RM 35.
- 2026-12-04 E2b: save v2 needed no new field (`owned[].upgrades` and `paint` exist since E0, tiers read as whole numbers
  0-3); an E2a-era save loads as stock vehicles. With `?workshops=0` saved upgrades are kept but not applied.
- 2026-12-04 E2b: the simulated player (crash in five jobs, a workshop repair each time) spends 27 % of delivery pay and
  23 % of fares on repairs, above section 3's 5-15 % (11.7 % / 10.1 % at a crash in ten jobs); fuel 10.6 % / 10.3 % is
  inside 8-10 % ±25 %. The repair formula is the owner's price table, so it is left for E8's balance pass and the owner.
- 2026-12-04 E3a: one session. The surge multiplies its causes: rain 1 + 0.6 x its strength (nothing below 0.1), the night
  (20:00-06:00) x1.2 or the rush (07:00-09:00, 17:00-19:00) x1.3, a pick-up within 150 m of a hotel or mall x1.15; held to
  x1.0-x2.0 in steps of 0.05 (0.1 steps would show the plan's x1.15 as x1.1). Hours, steps and the near distance are in
  `economy.json` `surge`; the plan priced only the factors. Reason: full rain at night is x1.9 (E3's "above x1.5"), and
  every cause stacked reaches the cap.
- 2026-12-04 E3a: the owner's x1.4 for short rain rides caps the whole surge (not only the rain's factor) of a ride of
  2 km of road or less while it rains; reason: the rule is about the 1.5x dominance limit, and night or a mall on top of
  the rain would pass it. 2 km is idea 4's 0.5-2 km bus-stop trip. Measured: short rides at x1.4 earn RM 2.24 a minute
  against the median kind's 2.00 (1.12x; at x1.6 2.56, 1.28x).
- 2026-12-04 E3a: a ride's tip is up to 15 % of the surged fare (`tips.ride`, not priced in the plan), on the taxi's
  par and collision rules; reason: with it a ride over a game day earns about what a taxi fare does (RM 2.00 against
  2.02 a minute), the taxi keeping the better rate a kilometre as the plan says.
- 2026-12-04 E3a: rides in any car: the hatch, saloon, SUV, pickup and taxi, owned, on hire or borrowed; not the kapcai
  (no room for a passenger and bags) and not on foot. Accepting and both stops need one, as a taxi fare needs a taxi.
- 2026-12-04 E3a: hotels are `jobs.json`'s `stay` places (279: every mapped kind of lodging); malls are a new
  `services.json` group `mall` (OSM `shop=mall|department_store`, Overture `shopping_mall|shopping_center|department_store`,
  one place per 120-150 m): 42 malls, not findable and not on the minimap. The file was regenerated from the merge-all
  worktree's `data-src` (the main checkout's is pre-S2 and gives 599 places); the 940 old places are byte-for-byte the same
  (982 now, 25.5 kB).
- 2026-12-04 E3a: the long-trip taper is `fares.taper` (from 5 km, rate 0.6667) for every kind with the economy on;
  `?econ=0` keeps night 2's fares. On the Waterfront-airport trip (9.4 km, 11.1 m/s) a taxi fare falls from RM 2.66 to
  2.30 a minute (1.32x to 1.14x the town taxi rate).
- 2026-12-04 E3a: `earn-rate.ts` drives at three fifths of the route driver's road speeds by class (trunk 80 ... residential
  30 km/h); the old-town samples then average 8.2-8.4 m/s, so E0's 8 m/s curve holds unchanged. Income at equal time on
  deliveries and on fares (ride and taxi half each): 47 % / 53 % (section 3's 35 % : 35 %, i.e. 50 : 50).
- 2026-12-04 E3a: the star rating is untouched (E3b): rides neither raise nor lower it, and every rating gets every offer.
- 2026-12-05 E3b: every passenger job (taxi fares, rides, the shared taxi, the starter) moves the rating; deliveries do
  not (their customer does not ride). A clean job +0.05; late -0.1; each collision on the drop-off leg -0.2 (at most
  three); a harsh stop -0.1 (`rating`). Reason: a player who crashes once in five jobs (the simulated player) stays at the
  starting 4.5, a careful one climbs to 5 in ten jobs, and 3.9 is back to 4.0 in two clean jobs.
- 2026-12-05 E3b: the harsh stop is braking at 7 m/s^2 or more from 10 m/s (36 km/h) within 30 m of the drop-off,
  measured every frame over windows of 0.2 s or more (so not tied to the frame rate); a jump further than the speed explains (a placed car, a reload) and the second after a
  collision are not braking. Reason for 10 m/s: the keyboard brake is all or nothing (about 11 m/s^2), so from the first
  try's 6 m/s nearly every keyboard stop at the marker counted (the review); now slamming it on from speed at the door
  counts, an ordinary stop from 30 km/h does not. A harsh stop costs the rating only, not the level or the streak.
- 2026-12-05 E3b: giving up a job with the passenger or order aboard ends the streak, and a passenger rates it as a late
  ride (with its collisions and a harsh stop): giving up is no way out of a bad rating. Giving up before the pick-up is
  free. A collision with no passenger aboard does not end the streak.
- 2026-12-05 E3b: below 4.0 stars the short band alone, and its pick-ups **250-700 m away** (`lowNearMin`/`lowNearMax`,
  not priced in the plan). Reason: the simulated player showed short offers pay as well a minute as the average (the far
  band's unpaid approach costs more than its trip earns), so "short offers only" by itself cost nothing; with the far
  pick-ups a 3.9-star player earns 1.84-1.95 RM/min against 2.22-2.24 for a 4.5-star player taking the best of three.
  A ride's surge is held to x1.2 below 4.0. From 4.5 up the pick-ups come nearer (each band's reach to 70 % at 5.0).
  Rating applies to taxi fares and rides only.
- 2026-12-05 E3b: skill levels multiply the fare when the offer is made (after the surge, never part of it; the offer
  says "Level 2: +8 % pay, not part of the surge"); the once-a-day starter is not levelled. A save from before E3b has
  no clean-job counts: its jobs count as clean (they were not measured), so a regular keeps the level their work earned.
- 2026-12-05 E3b: the streak's +20 % tip is paid on every clean job once three clean jobs are in a row (the 4th, 5th,
  ...), until a late job or a collision ends it; IDEAS_ROUND2's "the fourth job's tip" read as the streak's start.
- 2026-12-05 E3c: closing time's x1.25 takes the place of the near-a-mall x1.15 (a closing request's pick-up is at the
  mall), so a dry night's closing request is x1.2 x 1.25 = **x1.5**, IDEAS_ROUND2's priced example ("2 km at night x1.2
  x closing x1.25: RM 13.70"); stacking all three gave x1.75 (about 1.5x the median rate). Rain still multiplies it,
  inside `surge.max` and the short-ride rain cap.
- 2026-12-05 E3c: a hot spot more than **twice its reach away by road** (`hotspots.approachStretch`: 2.4 km for a bus
  stop, 6 km for a mall) sends no request. Reason: the simulated player at Fort Margherita got the old town's stops and
  malls from across the river, 10 km by road; those requests paid 0.4-0.7 RM/min and pulled the hot spots' rate below a
  plain ride's (1.56 / 1.73 against 2.00). With the limit: 2.70 (downpour) and 2.56 (closing), 1.35x and 1.28x the median.
- 2026-12-05 E3c: once a shower and once an evening. A downpour's burst comes when the rain first passes 0.5 and the next
  only after the rain has stopped (below `surge.rainFrom`); closing time only on a forward step of the clock of under an
  hour across 22:00, so `?time=`, the settings and the tests' `setTime` past 22:00 start nothing. A burst stays 90 s
  (downpour) or 120 s (closing) of real play; a request taken leaves it. Not in plan: the downpour's 90 s, reach (1.2 km,
  3 stops) and the closing burst's reach (3 km, 2 malls) and trips (0.8-3.2 km).
- 2026-12-05 E3c: the rating's gate on a burst: below 4.0 a burst has one request, a short trip (the short band's, by
  road), and the surge is held to x1.2; it is shown beside the one ordinary short offer, so a 3.9-star player sees two
  short offers during a burst. Levels are paid on top as on every ride. Only a player at the wheel of a car is told by a
  toast (the walking specs and tours see no new toast); the requests are on the phone for anyone.
- 2026-12-10 E4a: **"a par only a kapcai on the back lanes can beat" is kept by rule, not by the clock.** Measured in the
  game, a kapcai's route through the old town is as long as the car's (ratio 1.00 median, 1.18 at the 99th percentile:
  the 202 mapped alleys are short links, not shortcuts across blocks), the alleys ride slower than the streets, and a
  kapcai on the car route beats the plan's par (15 s + 1 s per 9 m) everywhere; a car on the car route beats it on short
  runs too. So: both stops need the kapcai (a car never earns an express fare), only runs whose kapcai route takes at
  least 20 m of service road or alley and is no longer than the car's are offered, and the par is the plan's. Tightening
  the par, or alleys that win on time, is a question for E8 and the owner (`docs/economy/e4/NOTES.md`).
- 2026-12-10 E4a: the old town is six boxes (Jalan Gambier, India Street's edges, Main Bazaar, Carpenter Street, Jalan
  China, Padungan); offers only while the player is inside one, both stops inside the old town. Not in plan: the three
  bands (pick-up 0-400 / 100-700 / 200-1000 m, trips 150-450 / 400-800 / 700-1300 m), `express.laneM` 20 m and
  `express.tries` 8. Kapcai route costs per road class (motorway 1.6 ... residential 1, service 1.05, alley 1) are a
  profile of `Router.ts`, searched only for express offers and an express job's GPS; every other route is the car's.
- 2026-12-10 E4a: express pays 2.67 RM/min in the sim at the kapcai's measured 9 m/s in the old town (1.33x the median of
  delivery 1.79, taxi 2.03, ride 2.00); income with it 52.5 : 47.5. Left as built for E8 (the brief: balance problems
  are findings, other kinds untouched).
- 2026-12-10 E4b: cargo sources are services.json's `cargo` group; homes are its `flats` and `terrace` places (jobs.json has
  no homes), shops and restaurants jobs.json's. The markets of the dawn run are a new group `market` appended to
  services.json (OSM `amenity=marketplace`, Overture `public_market`; also still in `cargo`): every older place keeps its
  index. On a job a source is "a supplier" (the full kind did not fit the phone's job card at 390 px).
- 2026-12-10 E4b: a cargo run pays its fare times the load's condition and no tip; a knock costs 10 % + 1 x the blow's
  damage (`cargo` section of economy.json); a load takes 6 % of the engine and 5 % of the brakes a unit (at most 4).
  Cargo is not rated (no passenger). The dawn rate is fixed when the offer is made and a taken run has no game-clock
  deadline (the owner's real-second rule, 2026-11-29: this one needs none).
- 2026-12-10 E4b: cargo pays 1.88 RM/min in the sim (0.94x the median of the five kinds); the dawn market run 1.73, as the
  five mapped markets are 3-5 km from the old town. Left as built for E8 (balance problems are findings).
- 2026-12-10 E5a: a dealer's forecourt is the rule of E2b's workshop bays (the nearest mapped dealer within a radius of
  its point), with its own number, `dealer.forecourtM` (30 m, as the bays); unlike a bay it counts on foot too, so a
  first kapcai can be bought by a player who walked there. The phone opens from a Dealer button (key B) on the forecourt
  and from the Vehicles app's "Open the ... dealer" row.
- 2026-12-10 E5a: stock by dealer: a motorcycle dealer sells the used kapcai; every car dealer the hatchback, and the
  saloon, taxi, pickup and SUV each at a share of the dealers (0.8, 0.5, 0.6, 0.4 in `dealer.car`), chosen by a hash of
  the place's index, so a dealer always shows the same stock (141 car dealers: 119 saloon, 61 taxi, 80 pickup, 56 SUV).
  Prices are the plan's, the same at every dealer (`vehicles`); the screen names the kinds a dealer lacks.
- 2026-12-10 E5a: the bought vehicle is handed over new (no damage, full tank, no upgrades) at the nearest safe kerb
  of the forecourt, found with "call your car"'s tests **before** the money is taken (with none, nothing is charged); the
  vehicle in use stays in use, and on foot the GPS walks the player to the new one. Paint: the traffic's palette by
  place, the taxi in its red.
- 2026-12-10 E5a: the taxi's permit is part of its price; an owned taxi takes fares with no hire, and the fares' one
  gate stays "be in a taxi" (section 3's unlocks). No further gate is added.
- 2026-12-10 E5a: where each owned vehicle stands needs no save field: save v2 has kept `owned[].at` since E0 (and the
  vehicle in use through `setCurrentVehicle`). The owned list shows the GPS's street name at the vehicle (else the
  old-town district) and the distance, worked out when the list is drawn and kept by 10 m cell.
- 2026-12-10 E5a: "bring it home" is a hook only (`dealer.ts` `bringHome`, `Play.bringHome`: "no home yet"), for E5b.
- 2026-12-10 E5a: the progression in the sim (`earn-rate.ts` `progression`): a used kapcai after 144 minutes of play,
  a taxi after 815, a pickup after 1,569 (a careful player with no crashes: 101, 575, 1,109); RM 114 earned in the first
  hour (on the curve, at its lower edge), RM 609 by five hours (the curve: 1,000-1,300). The curve's later rates (RM
  3.5-4 a minute) are not reached by any kind yet, and repairs at a crash in five jobs take about a quarter of the pay.
  Not tuned: a finding for E8.
- 2026-12-10 E5b: a home is a mapped place: a room at a block of flats (services.json `flats`), a terrace house at a
  terrace street (`terrace`), within 40 m of its point (`home.doorM`), taken on the phone's fifth app, Home (two taps, as
  the dealer). The door is where the player stood when taking it; a reload starts there. Its parking places (one, two)
  are found then with "call your car"'s kerb search and kept in the save; with none, nothing is charged.
- 2026-12-10 E5b: a game day is the running clock passing midnight in play, or a night slept through; a jump of the
  clock by the settings or a test hook is not one. The game hour is still not saved (a reload starts at the usual hour).
  Rent falls due then, the first day paid on taking the home.
- 2026-12-10 E5b: rent the wallet cannot pay is owed, not refused: owed days are paid late (not on time) as soon as the
  wallet can, and after 3 owed days (`home.graceDays`) the landlord lets the home go, with no fail screen and no debt kept;
  the vehicles stay where they stand. Reason: the plan's "gentle" rule; a player is never stuck owing.
- 2026-12-10 E5b: the terrace house's gate (section 3: three game weeks of rent paid on time) counts days paid on time in
  all, not in a row, and applies to renting and to buying a terrace house; moving gives up the old home.
- 2026-12-10 E5b: sleeping only at night (20:00-07:00, `home.bedHour` / `wakeHour`), at home, on foot, with no job in hand;
  reason: sleeping by day would turn RM 6 naps into the 21 days that open terrace houses.
- 2026-12-10 E5b: "bring it home" costs RM 4 + RM 1 a km straight line (`home.bringBase`, `bringPerKm`; the plan names
  no fee); a vehicle is "at home" while it stands on one of the home's places (no flag in the save).
- 2026-12-10 E5b: save v2 `home` became `{ site, x, y, z, heading, tier, owned, paidTo, parking }`, plus `rentOnTime`;
  the reserved shape from E0 (written by no build) reads as no home yet, as does a damaged value.
- 2026-12-10 E5b: the sim (`earn-rate.ts` `homeProgression`): a room affordable after 5 minutes, terrace houses open
  after 287 (201 sleeping every night), both on the curve; the house after 4,538 minutes (76 h) following the kapcai,
  against 15-20 h. The room's rent is RM 0.45 a real minute, 36 % of what the hatch stage keeps (the plan: rent 10-15 %).
  Not tuned: a finding for E8.
- 2026-12-10 E11a: the flag is `airportJobs` (`?airportJobs=0`, in ECON_SYSTEMS so `?econ=0` turns it off): S3c already
  owns `airport` for the terminal's visuals.
- 2026-12-10 E11a: a car with a boot is every drivable kind but the kapcai (hatchback, saloon, SUV, taxi, and the pickup,
  whose bed carries the luggage); the kapcai is refused at the kerb with one line, and cannot take a transfer.
- 2026-12-10 E11a: zone fares RM 13 / 21 / 29 for A (to 4 km) / B (4-7) / C (7-10.5), about the taxi meter's fare at
  the middle of B and C (RM 21.10 at 5.5 km, 28.00 at 8.75) and above it in A (10.40 at 2 km: a short fare still pays for
  the wait), so queue fares run at the earn-rate median (1.98 a minute, 1.02x); airport tip 15 %.
- 2026-12-10 E11a: the on-time bonus is RM 5 for the Departure Hall and RM 4 for the shows, paid in place of a tip
  and not raised by the streak; a transfer's traveller is at a hotel within 1.2 km. (The first values, RM 3 and 1.8 km,
  left transfers further under the median in the sim.) The Departure Hall only for trips in zones B and C, at the zone fare.
- 2026-12-10 E11a: the queue is counted, not drawn (1-3 cars ahead on joining; parked taxis at the kerb are a visual
  follow-up), and a landed flight's passenger is the player's with no tap: being in the queue is the acceptance.
- 2026-12-10 E11a: deadlines run in real seconds of play from the pick-up (road metres / 9 + 60 s); the game clock only
  decides which transfers are offered (the cruise 12:00-17:30, the show 17:30-20:30).
- 2026-12-10 E11a: the drop-offs are mapped places' road points: the Departure Hall at the top of its ramp (the covered
  deck is a bridge edge, where no route ends), the cruise at Jalan Main Bazaar by the jetty's gate (node 4227733033 is
  on the pontoon, 38 m off), the fountain show at Jalan Main Bazaar nearest the "Water and Lightshow" (196 m, in the river).
- 2026-12-10 E11a: the sim (`earn-rate.ts` `airport`): queue fares 1.98 a minute (1.02x the median), but the loop with
  the empty drive back 1.15 (0.59x; 43 % of the time driving back); transfers 1.63 (0.83x, all on time); a zone C fare
  out and a Departure Hall transfer back 1.83. Not tuned: a finding for E8.
- 2026-12-10 E11a: no save field: `airport` joined save v2's `JOB_NAMES` (older saves read 0), and a saved job in hand
  keeps its zone, flight, transfer, deadline and bonus.
- 2026-12-11 E11b: the flag is `sentral` (`?sentral=0`, in ECON_SYSTEMS so `?econ=0` turns it off; it also needs
  `services`, as the homes are services.json's). Bus passengers are a new job kind `sentral`, not taxi fares: their own
  level, streak, stat count, ledger line ("Kuching Sentral") and save v2 job count; no new save field.
- 2026-12-11 E11b: Kuching Sentral is the mapped bus station node 4394277355; the taxi rank is the nearest stopping road
  point, on the airport road 57 m from it (2.45 km by road to the Arrival Hall kerb, 1.52 km back, 2.41 km to the
  Departure Hall). Buses are named by their town only (Sarawak towns, Pontianak, Bandar Seri Begawan); the parcel
  counter is "the bus parcel counter", never a company's counter from the place data. A unit test and the e2e scan the
  code and the phone for the companies' names.
- 2026-12-11 E11b: "taman homes" are services.json `flats` and `terrace` (the game data has no named residential
  areas): a passenger's home is drawn 1-7 km away when the bus comes in, priced on the taxi meter of the road trip with
  the taxi's 30 % tip share, in any car with a boot (E11a's rule). Buses every 180 s of play, 2-3 passengers who wait
  150 s; the dawn rate x1.2 is fixed when the bus comes in (05:00-08:00 game time) and applies to the meter only.
- 2026-12-11 E11b: the airport shuttle is Sentral -> the Departure Hall at a fixed RM 9 (road 2.27-2.41 km: the meter
  would be RM 11.30, E11a's zone A RM 13), one passenger on a quarter of the buses; `economy.ts` refuses a shuttle
  dearer than zone A. The other way needs nothing new: Sentral is zone A from the airport queue (1.5 km), RM 13.
- 2026-12-11 E11b: bus parcels are delivery offers (`parcel: true`) from the counter, within 3 km of it, to a home,
  office, shop, hotel, clinic or school 0.6-3.5 km away, at the delivery fare; they count as deliveries.
  `PARCEL_COUNTERS` and `parcelOffer` (sentral.ts) are the hook for E6's courier.
- 2026-12-11 E11b: the sim (`earn-rate.ts` `sentral`): rank fares 2.58 a minute (1.29x the median of five, 2.0; a bus
  is nearly always in by day), at dawn 3.09 (1.55x: over the 1.5x rule); the loop driven back empty 1.32 (0.66x, 49 %
  of its time the drive back), at dawn 1.58; the shuttle 2.89; parcels 2.66 at the counter, 0.99 driven back for them
  after a fare. With the Sentral loop as one of each ladder stage's jobs, progression is slower (kapcai 144 -> 157 min,
  taxi 815 -> 897, pickup 1,569 -> 1,706). Income shares 37.8 / 30.4 / 31.8; Sentral 18.4 % of fares. Not tuned: E8.
- 2026-12-11 E11b: fixed in passing: `Minimap.routeTo` drops a request made while another loads, so a job whose pick-up
  is reached at once (the rank) kept the GPS on the pick-up; `Play.route()` now queues its requests.
- 2026-12-11 E11 DONE (E11a `0c8e43ba`, E11b `f047db5d`).
- 2026-12-11 E6a: the flag is `courier` (`?courier=0`, already in ECON_SYSTEMS so `?econ=0` turns it off; it also needs
  `services`, as the depots and drops are services.json's). Job kind `courier` (already in save v2's `JOB_NAMES` and the
  ledger's `INCOME`, "Courier rounds"): its own level, stat count and Wallet line; not rated (no passenger); unlocked at
  15 jobs done, any vehicle or on foot.
- 2026-12-11 E6a: a round is 3, 4 or 5 parcels (one offer of each from the three nearest sources within 3 km): the 26
  services.json `courier` places plus E11b's Sentral parcel counter (with `sentral` on). Drops are homes (flats,
  terrace), offices, shops, hotels, clinics and schools 200-1,200 m from the depot, 200 m apart; the round is planned
  depot -> nearest -> nearest left by road, at most 7 km. Any order: the GPS leads to the nearest drop left (or the one
  picked on the phone's job card), one leg at a time, and an arrival at any drop left hands its parcel over.
- 2026-12-11 E6a: prices RM 3.50 a drop + RM 2.60 a km (the plan's table said 2.50 + 1.50): at the plan's prices the sim
  paid 1.13 a minute, 0.56x the median of five; 3.50 / 2.60 pays 1.90 (0.95x, 1.06x a delivery). Paid in equal shares
  at each drop. The round bonus, 25 % of the fare, is paid with the last drop inside the round's time (25 s a drop +
  the round at 7 m/s), falls to nothing at twice it and loses 20 % a collision, over the whole round; the streak does
  not raise it.
- 2026-12-11 E6a: a round given up part-way keeps the drops made (paid as made), gets no bonus, does not count as a job
  done or towards the level, and ends the streak (as any job given up with the order aboard). No fine.
- 2026-12-11 E6a: no new save field: a round in hand saves its drops (on the offer), `done` and `next`, read strictly
  (`readJob`); older saves load as before.
- 2026-12-11 E6a: the food-court stack and the tapau runner are skipped: jobs.json and services.json have no food courts
  or hawker centres told apart (one `food` group); they need a data step first.
- 2026-12-11 E6a: the sim (`earn-rate.ts` `courier`): rounds 1.90 a minute (3 / 4 / 5 parcels 1.99 / 1.79 / 1.93, all
  on time), from the Sentral counter 2.37 (1.19x, no approach). Income shares 36.6 / 31.0 / 32.4 (courier 29.9 % of the
  deliveries group); progression a little faster (kapcai 144 -> 133 min, taxi 815 -> 800, pickup 1,569 -> 1,543). Not
  tuned further: E8.
- 2026-12-11 E6a: fixed in passing: the phone's Jobs screen flex-shrank its rows below their content to avoid scrolling
  (already a 4 px overlap at seven rows; 16 px at eight). With the courier row on, the rows keep their size, sit a little
  tighter and clamp each subtitle to one line; still no scroll at 360x800. No room for a ninth row: E6b, E6c and E7
  need a decision (scroll, or group the rows) before adding one.
- 2026-12-11 E6a DONE (`752528f0`).
- 2026-12-11 E6c: the tour stop (decided): stand within 16 m of the tour stop, slower than 0.8 m/s, for 5 s of play in a
  row; moving or leaving starts it again; the par allows 20 s more a stop. A stop can be skipped from the job card (no
  pay for it, no bonus for all three), so a stop that cannot be reached never holds the tour.
- 2026-12-11 E6c: "in view of each" without a camera: `tools/dev/tour-stops.ts` chooses up to 3 stops a sight offline
  (stopping roads, not bridge decks or trunk roads, 20-220 m from the landmark, 450 m for the Astana, Fort Margherita,
  the DUN and the two bridges, scored to the town's bank), with a flat line of sight past the chunk building footprints
  (no heights, trees or hero-place kits: errs towards "not in view"), into `src/play/tourStops.json`; the unit test checks
  each again and that it is reachable both ways. E6b's `inView` could later replace the offline check at the stop.
- 2026-12-11 E6c: the tour returns to the hotel it started from (no separate drop-off); hotels are named by category and
  street only; sights are the public landmarks of kinds civic/worship/museum/park/bridge/landmark (22), never a street or
  a business.
- 2026-12-11 E6c: a tour in progress survives a reload in the saved job (save v2 `activeJob`): the offer's stops, `at`
  (the next stop) and `seen` (stops made), read strictly; the 5 s hold is not kept. No new save field (`tour` was already
  in `JOB_NAMES` and the ledger).
- 2026-12-11 E6c: the unlock counts 10 passenger rides (taxi, ride, airport, Sentral, tour) and 4.5 ★ (while rating is
  on); "5 landmarks photographed" waits for E6b's photo count (`unlocks.tourPhotos`, add it to `tourLock` at E6b's merge).
- 2026-12-11 E6c: priced against the median: the plan's RM 12 base paid 3.0 a minute (1.5x); now RM 6 + RM 1 a km +
  RM 4 a stop + RM 4 for all three + a 30 % tip: 2.30 (1.15x, kept for the rating gate), one stop skipped 1.62 (0.81x).
  With tours the third source group is 33.0 % (target 25 %) and progression is faster (kapcai 144 -> 122 min, taxi
  815 -> 751, pickup 1,569 -> 1,461). Not tuned: E8.
- 2026-12-11 E6c: a Tours screen costs 10 route searches (median, 30 at most; ~0.85 ms each on the desktop), once a
  screen; no mesh, material or shader program (the job beacon is recoloured yellow at a tour stop).
- 2026-12-11 E6c DONE (`3a9e6049`).
- 2026-12-11 E6b: the album is a save v2 field of its own (`album`: shots, night, rain, sets paid), not the reserved
  `photos`, which Gameplay-04's light studies and studio prints already fill with their own keys; older saves read an
  empty album.
- 2026-12-11 E6b: the photo targets are the 27 public landmarks (`isPublicLandmark`), each with a hand-rounded size and
  a distance band (`SIZE` in photo.ts), so the classic shots count (Fort Margherita, the Astana and the DUN from the
  Waterfront); the line of sight is three rays against buildings only (`CollisionWorld.sightLine`, new: every chunk the
  shot crosses), cast only on the shutter.
- 2026-12-11 E6b: prices kept at the plan's (RM 5 a landmark, RM 20 a set of landmarks); the night and rain sets are
  small sets (3 and 2 shots, RM 10, `photo.smallSetBonus`). The plan's artworks (RM 3) and cat-statue set wait for the
  artworks to become places in the game data. Findings for E8: the hunt pays 1.36-1.88x the median while it lasts
  (one-off, RM 235 in all, 6 % of 20 hours).
- 2026-12-11 E6b: the reusable check is `inView(target, eye, dir, ray?, frameDeg?)` in `src/play/photo.ts` (E6c's stops,
  the wedding shoot); `album.shots.length` is "landmarks photographed" for the tour's gate.
- 2026-12-11 E6b DONE (`72e76fde`, branch `claude/econ-e6b-photo-65c57b`, local, not merged).
- 2026-12-11 E7: courses: Round Padang Merdeka (Jalan Barrack, Jalan Pearl, Jalan Tun Abang Haji Openg, two laps),
  The Waterfront roads (Jalan Gambier, Jalan Main Bazaar, Jalan Tunku Abdul Rahman), Padungan to the Cat Statue (the
  primary Jalan Padungan and Jalan Abell: the secondary carriageways east of the Cat are dead-end chains in the graph).
- 2026-12-11 E7: section 4's unlock "each course once its streets have been driven" is not built: all three open from
  the start (it needs a record of streets driven, a save field and per-frame bookkeeping for one gate). A first medal
  above those paid pays every tier up to it; the entry is never paid back.
- 2026-12-11 E7: the closure is `Traffic.close(id, edges)` / `open(id)` / `isClosed(e)` / `closed` / `intrusions`
  (counters per edge and node, null with no closure); E12 uses its own ids. Documented in `docs/economy/e7/NOTES.md`.
- 2026-12-11 E7: medal paces 8 / 10 / 12.5 m/s (first build 7 / 9 / 11: the e2e driver's 13 m/s cruise won gold).
  The sim (`earn-rate.ts` `trials`): road speeds win silver on every course, the roads' limits gold; the nine medals
  (RM 210) pay 10.70 a minute won in one run a course (5.35x the median), 4.80 in three tries (2.4x), and are 8.3 % of
  what the path earns in 20 hours (section 3: photos and medals 5 %). A gold again is -RM 3 a run. Not tuned: E8.
- 2026-12-11 E7 DONE (`9e63b1a5`).
- 2026-12-11 E6/E7 integration (`claude/econ-e6-e7-integration-8f3d19`, from `e470a470`): E6c, E6a, E6b and E7 merged in that order
  (conflicts 0 / 45 / 10 / 23 hunks); job kinds kept in save2's `JOB_NAMES` order (… sentral, courier, tour).
- 2026-12-11 integration: with all four flags on the Jobs app had ten rows; the 360x800 body holds eight. Smallest fix:
  Airport, Kuching Sentral, Tours and Time trials go under one **More work** row (id `ph-more-work`, its sub-line lists
  them) when two or more of them are on; with one on, that row stays inline after Ride. Row ids are unchanged; Back from
  one of them returns to More work, then Jobs. Jobs has seven rows and fits upright on mobile-360/390 and desktop.
- 2026-12-11 integration: E6c's tour unlock gets its photo gate now that E6b is in: with `photo` on, a tour needs
  `unlocks.tourPhotos` (5) landmarks in the album as well as 10 rides and 4.5 ★; with `photo` off the gate is left out.
- 2026-12-11 integration, the combined sim (`earn-rate.ts` `combined`), findings for E8: median of the nine repeatable
  kinds RM 1.90/min; express 1.41x, Sentral rank 1.36x and tour 1.21x it, the airport and Sentral loops 0.61x and 0.69x.
  Income shares 36.3 / 27.8 / 35.8 % (deliveries+express+courier / fares / cargo+tours) against section 3's 35 / 35 / 25:
  tours push the third group 10.8 points over and fares are 7.2 under. The one-offs (photo sets RM 235, medals RM 210)
  are 17.7 % of 20 hours' earnings against the plan's 5 %. Courier and tours bring the kapcai 23 min sooner, the taxi
  61 and the pickup 106. Not tuned: E8.
- 2026-12-11 E12: done as the proposed split, E12a `960de403` (events) and E12b `1bb5ee5d` (durians), on
  `claude/econ-e12-calendar-f5393a` from `23bb8a2a`, in parallel with E13. No new job kind: Food Fair deliveries are
  deliveries, crowd rides are rides, durian loads are cargo (offers carry `event` / `durian`).
- 2026-12-11 E12a: closures reach routing through a new `RouteGraph.block(id, edges)` / `unblock(id)` (no route uses or
  ends on a blocked edge; one may start on one), and the traffic through E7's `Traffic.close('event:<id>', edges)`. The
  Food Fair has no published road closure, so none is modelled; the closure checks use the New Year countdown (Borneo
  Post 27 Dec 2025). Approximate entries are listed in `events.ts` and the notes (the 2026 parade date, the Niti Daun
  march, the Car Free Morning roads, the processions closed for their whole hours).
- 2026-12-11 E12a: a start or destination whose only way out is a closed street has no route while it lasts (offers are
  not made there). Not built: a fallback through the closed street.
- 2026-12-11 E12, findings for E8 (`earn-rate.ts` `calendar`, against the RM 1.90 median): Food Fair deliveries RM 2.09
  a minute (1.10x), rides offered at the fair 1.93 with the event surge (1.02x; 1.76 without), crowd rides home 2.45
  (1.29x), durian loads 1.45 (0.76x: 13 sources, a 3.9 km median drive to the load). Not tuned.
- 2026-12-11 E12 close-out: regression 320 passed / 7 failed. Each failure is base or load: `m6-life:119` and
  `econ-e11a:29` fail on `23bb8a2a` too, `character-p5:67` fails 2 of 3 on base, and the rest passed on rerun.
  Desktop bench: base/head means differed by +1.4 / +2.5 ms p95. Six flag off/on pairs then gave +1.2 / +0.5 ms, with
  single runs swinging 10 ms both ways, and the `play` and `life` slices are equal in every run: no measurable cost. The
  New Year's Eve night (closures on) costs nothing against a plain night.
- 2026-12-11 E12 x E13: `night/city-realism-2` at `a6ca5926` merged into the E12 branch (`184811dc`), both sides kept.
  A regular's contract order to or from a running event's place gets the event x1.25 on the contract fare, inside
  `surge.max` x the plain delivery fare (`events.ts` `eventOrder`, applied when the order is taken). A durian load never
  counts toward a regulars contract (`durian.ts` `countsForRegulars`); the contract's orders are food deliveries, and
  the durian run is the season's one-off. After the merge: typecheck clean, unit 948/948,
  the E12 / E13 / E6-E7 integration specs pass (an E12a touch race, also on the pre-merge commit, fixed in the spec:
  the pick-up at the fair can happen within a frame of taking the job).
- 2026-12-12 owner, E8a (answers to the plan shown before code): fines need the Home flags (E5b's game-day counter), the
  same rule as regulars; a turn on red is fined like any red light run, listed in LIMITATIONS (no junction's "left turn
  with care" sign is mapped); an unpaid summons blocks the dealer only (not the house, upgrades or paint); an overdue
  summons doubles once, not again every 2 game days.
- 2026-12-12 E8a: the summons is judged at the junction's first node (the box rule of N2-M3's traffic), not at a
  stop line (none is in the data); a light counts once it has been red 1 s and is still red when passed, so the all-red
  second and a light turning green as the car crosses are never fined. A one-way run counts after 20 m nose first
  against the flow, so corner cuts, junction overlaps and reversing never do. The detection numbers are in
  `economy.json` `fines` beside the prices. The lights are read from the traffic (`Traffic.signalAt`, new): with
  `?life=0` there are none, and nothing is fined.
- 2026-12-12 E8b (owner asleep; built on the 2026-11-29 answer that renting out is allowed): a vehicle is rented out at
  a mapped car rental office (a new `services.json` group, appended), never the one in use, two at most; the office
  collects it wherever it stands; it pays at each game day's start and comes back 3 % worn a day; taken back free to a
  kerb near the player. Needs the Home flags (E5b's game-day counter), as fines and regulars.
- 2026-12-12 owner, E8b ("follow your recommendations"): night 2's delivery and taxi fares, tips and repair price move to
  `economy.json` `night2`, read only with `?econ=0` (E0 holds), so the economy's own may be retuned; photos and medals
  stay as they are.
- 2026-12-12 E8b balance pass: delivery fares +20 %, taxi +10 %, courier to RM 4.20 + 3.10, airport zones 15 / 24 / 33,
  repairs RM 5 + 26 (13 % of pay), vehicle prices (kapcai 80, hatch 250, pickup 450, taxi 400, saloon 350, SUV 700), the
  home (room 3, house rent 5, house 1,400), the medals halved (5 / 10 / 20), Sentral's dawn x1.1, rental at half the
  idea's prices. Purchases and repairs now meet the curve; earnings by five hours (RM 671), the shares, the two loops
  and the photographs stay findings (`docs/economy/e8/NOTES.md`).
- 2026-12-13 E14 (owner: "Follow your recommendations"): the cargo sites. Pending, Senari and the Demak Laut industrial
  area all lie east of the data box, so a haul from them is handed over where their real road comes into the map (the
  road in from Pending, Jalan Pending; the road in from Senari and Demak Laut, Jalan Bako), beside the mapped cargo
  places on the map (industrial land, freight yards, factories). The ports themselves are not built.
- 2026-12-13 E14 (owner: "Follow your recommendations"): the pricing. A used lorry at RM 220, bought next after the
  used kapcai (cheaper than the hatchback: the brief's "after the car/pickup tier" could not reach five hours' RM 1,000,
  as a lorry at RM 450 or more is not in hand before about 295 minutes); freight is allowed above the 1.5x-the-median
  rule (planned about RM 4.3 a minute, 2x). Tuned to RM 4.70 (2.20x) to bring five hours to RM 989.
