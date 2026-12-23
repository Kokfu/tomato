# Kuching 3D

A browser open world of the real city of **Kuching, Sarawak, Malaysia**. Roads, building footprints, the Sarawak
River, bridges, parks and landmark positions are generated from OpenStreetMap; where OpenStreetMap has no building,
machine-detected footprints from Overture Maps (Microsoft, Google) are added; terrain comes from the Copernicus 30 m DEM.

It is a static site (TypeScript + Three.js + Vite). There is no backend and no map API at runtime.

The map covers 1.476-1.584 N, 110.315-110.380 E (about 6.9 x 11.8 km, 1,242 chunks), from Petra Jaya's southern edge
to Kuching International Airport.

## What you can do

- **Walk** the real street network as one of six characters, starting on the Kuching Waterfront.
- **Drive:** take the car by Jalan China, or any parked car, kapcai motorbike, taxi or pickup placed round the city.
- **Work:** open the phone (T) for food deliveries and taxi fares between mapped places, follow the GPS, get paid,
  repair your vehicle. The phone opens on up to six apps (Jobs, Vehicles, Map, Wallet, Home, Camera); the Wallet lists
  money in and out by kind. How to earn and spend is in [Earning and spending money](#earning-and-spending-money).
  Progress, and where you last stood, is saved in this browser.
- **See the city live:** a passing day with lit streets at night, occasional tropical rain, traffic keeping left,
  stopping at traffic lights that change colour on the same clock, giving way on roundabouts, and walkers.
- **Drive real Kuching roads (night 2):** kerbed roundabout islands, splitter islands and give-way lines, grass medians
  with palms and twin-arm lamps on the dual carriageways, widths from mapped lane counts, the Satok suspension bridge,
  and signal poles with working heads at 68 mapped and 14 inferred junctions.
- **Visit hand-built places:** Jalan China, Carpenter Street, Main Bazaar and the Waterfront, India Street,
  Jalan Gambier, the Square Tower and Old Courthouse, Plaza Merdeka's entrance, Jalan Padungan with its cat statues
  and gate, the City Mosque and the floating mosque.
- **Visit the south:** drive from the Waterfront to The Spring (all round, with its two car parks), Vivacity Megamall,
  Saradise's shop-office blocks and Kuching International Airport (terminal kerb, control tower, car park, and a fenced
  airfield with plain white aircraft). Footprints and roads are mapped; most of the forms, heights, colours and parked
  cars are approximate.
- **Everywhere else:** typed generic Kuching buildings, kerbs, drains, lane markings, lamps, trees and humid haze.
  Most of that detail is inferred, not mapped: see [Limitations](docs/LIMITATIONS.md).

Night 1 (what changed, measurements, known issues): [docs/night/REPORT.md](docs/night/REPORT.md).
Night 2 (trust and roads): [docs/night2/REPORT.md](docs/night2/REPORT.md). Every night-2 road change can be switched off
with `?roads=0`, `?signals=0` or `?inferredSignals=0` ([docs/FLAGS.md](docs/FLAGS.md)).
Performance and the map to the south (`PLAN_SOUTH.md`): [docs/south/REPORT.md](docs/south/REPORT.md).

## Quick start

```bash
npm install
npm run dev
```

Open http://localhost:3000 (or http://kuching.duckdns.org:3000 via port forwarding) and press **Start Exploring**. The generated map data is committed
under `public/data/kuching/`, so the app runs without fetching anything.

## Controls

| Desktop | Action |
|---|---|
| W A S D / arrow keys | Move (relative to the camera) |
| Shift | Run |
| Space | Jump |
| E / Enter | Inspect the nearest known shop or place |
| Mouse (click the view to capture, or drag) | Look around |
| Mouse wheel | Camera distance |
| V | First / third person |
| M | Map (set a GPS destination) |
| T | Phone: Jobs, Vehicles, Map, Wallet, save (since N1-M7; apps since E0) |
| Esc | Pause / release the mouse |

### Driving

A yellow car waits at the mouth of Jalan China, just off Jalan Main Bazaar. Other vehicles stand parked beside service
roads (three kinds more 30 m from that car). Walk up to one and press **E**.

| Desktop | Action |
|---|---|
| E | Get in / get out (the vehicle must be stopped) |
| W | Accelerate |
| S | Brake, then reverse |
| A / D | Steer |
| Space | Handbrake |
| H | Horn |
| Mouse / wheel | Rotate the chase camera / camera distance |
| R | Put the vehicle back on the last valid road position |
| P | OP fly mode (the vehicle brakes to a stop while it is on) |

**Flag this spot** (desktop, walking, driving or flying): **F** marks a view that does not match the real place, with a
note; **L** lists the flags and sends them to the project in one go. See [docs/flags/README.md](docs/flags/README.md).

On touch devices: left joystick to move, drag anywhere else to look, pinch to zoom, **RUN** toggles running, **JUMP**
jumps; on-screen buttons drive, sound the horn and open the phone. Key bindings live in `KEY_BINDINGS` in
`src/player/Input.ts`.

## Earning and spending money

Money is game ringgit (RM). Every price, fare and tip is invented, in one file (`src/play/economy.json`); see
[LIMITATIONS.md](LIMITATIONS.md) for what is real and what is not. Progress is saved in this browser (`k3d.save2`).
The phone (**T**) is the hub. Its home is a grid of apps: **Jobs**, **Vehicles**, **Map**, **Wallet**, then **Home** and
**Camera** (each with its own switch). The Wallet lists money in and out by kind, this session and in all.
Many jobs lock until a number of jobs are done; the phone shows what each lock needs.

### Earning

| Source | How it works | Pay |
|---|---|---|
| Deliveries | Jobs app: food from a mapped restaurant to a home, shop or office, by any vehicle or on foot; a tip for arriving inside the par time | RM 3.60 + 3.10 a km |
| Taxi fares | Jobs app, in a taxi (hired or owned) | RM 4.40 + 3.50 a km |
| E-hail rides | Jobs app, in any car (not the kapcai); the offer shows its surge (rain, night, rush hour, near hotels and malls), fixed when shown | RM 3.50 + 2.80 a km, times x1.0 to x2.0 |
| Kapcai express | After 5 jobs: short hot-food runs from the old town's food places, by kapcai only, for a tip inside a tight par | RM 4 + 3.00 a km, tip up to 60 % |
| Pickup cargo | After 5 jobs: loads (1 to 4 units) from hardware shops, markets and freight yards, by pickup; knocks cost the load's condition; a dawn market run 05:00-08:00 pays x1.3 | RM 6 + 3.50 a km + RM 2 a unit |
| Lorry freight | Once you own a lorry (Jobs app, More work): hauls of 1 to 6 pallets from the port roads, yards and factories to warehouses, building sites, builders' merchants and markets; knocks cost the load's condition | RM 17 + 11 a km + RM 6 a pallet |
| Courier rounds | After 15 jobs: 3 to 5 parcels from a post office or parcel depot, dropped in any order; a round bonus if the last drop is in time | RM 4.20 a drop + 3.10 a km, bonus 25 % |
| Airport | A car with a boot at the Arrival Hall kerb: a taxi queue at fixed zone fares; transfers from hotels to the Departure Hall, the sunset cruise and the fountain show, with a deadline | zone fares RM 15 / 24 / 33 |
| Kuching Sentral | Buses arrive at the bus station: passengers to taman homes on the taxi meter, an airport shuttle, parcels from the bus parcel counter | meter, 30 % tip, x1.1 at dawn |
| Tours | After 10 passenger rides at 4.5 stars: a hotel, three public landmarks, a stop in view of each | RM 6 + 1 a km + 4 a stop + 4, tip up to 30 % |
| Regulars | A place delivered to three times offers a contract: one order each game day for five game days | delivery fare x1.1, RM 10 once at the end |
| City calendar | Real-date events: a ride to or from a running event gets a further surge, its streets close to traffic and to your GPS, the Food Fair and crowd rides home add jobs | x1.25 on top of the surge |
| Durian season | 1 Nov to 31 Dec: a durian load from a fruit seller or market to a home or restaurant, never a hotel; it bruises like all cargo | cargo fare |
| Tambang ferry | On foot beside a moored tambang at one of nine mapped jetties: E (or tap the prompt) takes the helm; carry 1 to 6 passengers to a jetty across the river | RM 1.50 a passenger |
| Time trials | Jobs app: three closed courses on named roads, entry RM 5; the course is closed to traffic while you run it | first bronze / silver / gold RM 5 / 10 / 20, a repeat gold RM 2 |
| Photo hunt | Camera app and its viewfinder (**C** is the shutter): photograph the 27 public landmarks, each from the right distance, in view and in line of sight | RM 5 the first time; sets RM 20 once |
| Renting out a vehicle | At a mapped car rental office, the Vehicles app rents out an owned vehicle that is not the one in use (two at most) | RM 1 to 5 a game day, 3 % wear a day |

Skill and rating: every taxi fare and ride moves the passenger rating (4.5 to start). Below 4.0 stars the offers are
short; every 10 clean jobs of a kind raise that kind's pay by 4 % (up to 20 %); three clean jobs in a row raise the
tips. After the 5-km mark every kind pays two thirds a km. E-hail hot spots (bus stops in a downpour, malls at 22:00)
send short bursts of ride requests.

### Spending

| Sink | How it works | Price |
|---|---|---|
| Hire | The vehicles parked round the city are for hire; the Jalan China hatchback is the player's own and free | RM 2 to unlock, RM 0.30 a minute driven (taxi RM 0.45) |
| Fuel | Every vehicle has a tank and a gauge; at empty it crawls at 8 km/h. Fill up (**U** or the button) within 30 m of a mapped petrol station, or order a can by phone | a hatch tank (20 km) about RM 8; a can RM 8 plus a wait |
| Repairs | Stopped near a mapped workshop, the Workshop button (**O**) opens its screen; elsewhere the phone calls a mobile mechanic | RM 5 + 26 x damage (kapcai x0.5, pickup and SUV x1.2, lorry x1.6); mechanic x1.5 + RM 10 |
| Upgrades and paint | In the Workshop, for owned vehicles: engine, brakes and tyres in three tiers; eight solid colours | engine 60 / 150 / 350, brakes 40 / 100 / 220, tyres 50 / 120 / 260 (lorry x1.5); paint RM 35 |
| Dealer | Within 30 m of a mapped car or motorcycle dealer, the Dealer button (**B**) opens its stock; up to 8 vehicles owned | kapcai RM 80, lorry 220, hatchback 250, saloon 350, taxi 400, pickup 450, SUV 700 |
| Home | Within 40 m of a block of flats or a terrace street, the Home app rents a room or a terrace house, or buys one; rent falls due each game day (a night slept or midnight passing), and the home gives parking, a place to sleep and where the game restarts | room RM 3, terrace house RM 5 a game day (after 21 days of rent on time), buy RM 1,400 |
| Fines | A summons for running a red light (turns on red too) or driving against a one-way street, paid in the Wallet; it doubles once if not paid within 2 game days, and an unpaid one stops the dealer | RM 15 and RM 10 |

### Switches

`?econ=0` turns the whole economy off (night 2's phone and save, and night 2's fares). Each system also has its own
switch, named for it: `hire`, `fuel`, `workshops`, `paint`, `ride`, `rating`, `hotspots`, `express`, `cargo`, `dealer`,
`home`, `airportJobs`, `sentral`, `courier`, `photo`, `tour`, `trials`, `events`, `durian`, `regulars`, `fines`,
`rental`, `ferry`, `freight` and `services` (the places to spend on, the minimap icons and "Find the nearest..."), for example
`?ferry=0`. Fines, rental and regulars need the Home flags. All are listed in [docs/FLAGS.md](docs/FLAGS.md).

How the economy was built and measured: [docs/economy/REPORT.md](docs/economy/REPORT.md).

## Address-bar switches

Everything below is **on by default**; add the parameter to turn it off or to fix the time and weather
(combine with `&`, for example `?life=0&time=night`). Details: [docs/FLAGS.md](docs/FLAGS.md).

| Parameter | Effect |
|---|---|
| `?m7=0` | No play loop (vehicles to take, jobs, money, phone, collisions, save) |
| `?econ=0` | No economy: night 2's phone and version 1 save; the version 2 save is left alone |
| `?life=0` | No traffic or walkers (also removes the parked vehicles) |
| `?m5=0` | No hero places from night 1 |
| `?c1=0` | Earlier Upper China Street corner |
| `?v9=0` | Earlier Main Bazaar arcade |
| `?places=0` | Earlier Satok, The Spring front and City Mosque forecourt |
| `?nightlight=0` | No lamp, shop or headlight light on walls and people; rain not stopped by roofs |
| `?icons=0` | No Kuching icons (crocodiles, banana fritter cart, the Great Cat's outfits, haze) |
| `?malls=0` | The Spring and Vivacity Megamall as ordinary generated city (The Spring's earlier front stays) |
| `?saradise=0` | Saradise as ordinary generated city |
| `?airport=0` | The airport as ordinary generated city (no airfield, fence, terminal or aircraft) |
| `?adapt=0` | No adaptive quality: the chosen preset exactly (also a Settings box) |
| `?worker=0` | Chunks built on the main thread, without the Web Worker |
| `?lowmat=0` | Low preset: the old-town section with its full materials |
| `?lowcar=0` | Low preset: the player's car with its full materials |
| `?skylast=0` | Sky drawn first (the same picture, slower) |
| `?lifecull=0` | Traffic and walkers drawn even when out of view |
| `?ux1=0` | No controls quick guide |
| `?char=0` | Single earlier character, no picker |
| `?time=day` / `evening` / `night` / `auto` / `0`..`24` | Time of day |
| `?rain=off` / `on` / `auto` | Weather |
| `?render=v4` | The older rendering |

The night-1 atmosphere, ground, building and street work (M2 to M4) has no switch.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server on 0.0.0.0:3000 |
| `npm run build` | Static production build in `dist/` |
| `npm run preview` | Serve the production build on 0.0.0.0:3000 |
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit tests (Node) |
| `npm run test:e2e` | Playwright browser tests (gameplay, layouts, touch, production build) |
| `npm run data:fetch` | Download the OSM extract, the Overture buildings extract and the DEM tile into `data-src/` (cached) |
| `npm run data:build` | Regenerate `public/data/kuching/` from the cache |
| `npm run data:validate` | Compare generated assets with the OSM and Overture source geometry |
| `npm run data:all` | Fetch, build and validate |

Requirements: Node.js 24+ (the tools run TypeScript directly). The Overture step of
`data:fetch` additionally needs the `overturemaps` Python CLI (`pip install overturemaps`, Python
3.10+, either on PATH or in a virtual environment at `data-src/venv`); without it that step is
skipped with a message and the world is built from OpenStreetMap buildings only. Browser tests use the installed
Microsoft Edge by default; set `K3D_CHANNEL=chromium` after `npx playwright install chromium` to
use Playwright's browser instead.

## Refreshing the map data

`npm run data:streetscape` (shophouse rows, street furniture) and `npm run data:places` (shop
identities; reads `data/places-overrides.json`) can be run on their own after editing their inputs.

```bash
node tools/extract-map-data/fetch-osm.ts --force
node tools/extract-map-data/fetch-overture.ts --force
npm run data:build
npm run data:validate
```

(`npm run data:fetch -- --force` passes `--force` only to the last step, the DEM download.)

To cover a different or larger area, edit `DATA_BBOX` in `src/world/config.ts` first.

## Deploying

`npm run build` produces `dist/` with `index.html` as the entry point and relative asset paths, so
it can be hosted from any static host or sub-path (GitHub Pages, Netlify, Cloudflare Pages, S3,
nginx). Serve with gzip or brotli enabled; the JSON chunk files compress about 4x.

## Documentation

V2 (visual realism, shop identity, gameplay feel):

- [docs/V2_REPORT.md](docs/V2_REPORT.md): audit, before / after screenshots, measured performance, limitations, files changed
- [docs/STREETSCAPE.md](docs/STREETSCAPE.md): shophouse rows, materials, street furniture; what is mapped and what is inferred
- [docs/SHOP_IDENTITY.md](docs/SHOP_IDENTITY.md): business data model, sources, association rules, the `?admin=1` correction editor
- [docs/VEHICLES.md](docs/VEHICLES.md): integration points for future driving

Earlier documents:

- [Architecture](docs/ARCHITECTURE.md)
- [Geographic sources and licences](docs/GEOGRAPHIC_SOURCES.md)
- [Data coverage report](docs/DATA_COVERAGE.md)
- [Landmarks](docs/LANDMARKS.md)
- [Navigation and routing](docs/NAVIGATION.md)
- [Assets](docs/ASSETS.md)
- [Performance measurements](docs/PERFORMANCE.md)
- [Test results](docs/TEST_RESULTS.md)
- [Limitations](docs/LIMITATIONS.md)
- [Economy limitations](LIMITATIONS.md): invented prices, inferred places, simplifications
- [Economy report](docs/economy/REPORT.md): what each economy milestone added, the measured earnings and the cost
- [Feature flags](docs/FLAGS.md)
- [Roadmap](docs/DEVELOPMENT_ROADMAP.md)

## Attribution

- Map data (c) [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, ODbL 1.0.
- Additional machine-detected building footprints from the
  [Overture Maps Foundation](https://docs.overturemaps.org/attribution/) buildings theme
  (release 2026-10-21.0, ODbL 1.0): Microsoft
  [Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints)
  (ODbL as distributed by Overture) and [Google Open Buildings](https://sites.research.google/gr/open-buildings/)
  (CC BY 4.0). Details and the exact licence statements found are in
  [Geographic sources](docs/GEOGRAPHIC_SOURCES.md).
- Building heights (R1): [Google Open Buildings 2.5D Temporal Dataset](https://sites.research.google/gr/open-buildings/temporal)
  (2023), offered under CC BY 4.0 or ODbL and used here under **CC BY 4.0**; W. Sirko et al., "High-Resolution
  Building and Road Detection from Sentinel-2", arXiv:2310.11622, 2023.
- Trees (R2): [High Resolution Canopy Height Maps v2](https://registry.opendata.aws/dataforgood-fb-forestsv2/),
  Meta and World Resources Institute (WRI), **CC BY 4.0**; source imagery (c) Vantor. J. Brandt et al., "CHMv2:
  Improvements in Global Canopy Height Mapping using DINOv3", arXiv:2603.06382, 2026.
- Elevation: Copernicus DEM GLO-30, (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH
  2014-2018, provided under COPERNICUS by the European Union and ESA; all rights reserved.
- Three.js (MIT).

Building heights are estimates unless tagged in the source, many buildings are
machine-detected outlines of lower accuracy, their types guessed, and landmark models are approximations. See the limitations document before relying on any dimension.

## V3: Main Bazaar test district

A single high-fidelity district (Jalan Main Bazaar and the Waterfront) is described in `docs/V3_REPORT.md`: diagnosis, Google 3D Tiles feasibility, before/after screenshots, shop identity coverage, tests and measured performance.
