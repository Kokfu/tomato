# E8a: fines (notes)

PLAN_ECONOMY.md E8, first half (E8b, rental income and the balance pass, is below). Branch `claude/econ-e8a-fines`, cut
from `night/city-realism-2` at `d8436b16`. Built on a second PC (Node 24, no Edge: every e2e ran in Chrome with
`K3D_CHANNEL=chrome`).

## What it does

- Flag `fines` (on; needs the Home flags, as regulars: E5b's game-day counter). Off with `?fines=0`, `?econ=0`,
  `?home=0`, `?hire=0` or `?services=0`.
- **Red light**: four times a second while a vehicle is driven, `FineWatch` (`src/play/fines.ts`) snaps it to the drive
  graph (7 m, within 40 degrees of the road's direction) and keeps the last check on a road into a signal junction. When
  the vehicle is next seen on another road at that node, the light counts if it had been red `redGrace` (1 s) at that
  last check and is still red, at `minSpeed` (2 m/s) or more. As for the traffic, a junction's box is entered once: its
  other nodes are no lights of their own. A turn on red counts (owner, 2026-12-12).
- **One way**: nose first against a one-way public street (not `service`, not a back lane) for `oneWayMetres` (20 m);
  reversing never counts; one summons per run against the flow (1.5 s the right way ends a run).
- At most one summons in `cooldown` (20 s); nothing during a time trial; nothing without the traffic (`?life=0`): the
  lights are read from it by `Traffic.signalAt` (new, public: aspect, seconds red, junction id).
- A summons: a toast ("Summons: red light, Jalan ...: RM 15.00: pay it on the phone (Wallet) within 2 game days, or it
  doubles."), save v2 `fines` (`street` added to `Fine`, read strictly, at most 100), the Wallet app's line ("RM ... ·
  1 summons") and the Wallet screen: each summons with its Pay button, Pay all for more than one, the rule. Ledger
  "Fines".
- Late: on the game day after its due days it doubles, once (`isLate`, `owedOn`); the day's toast says so.
- Dealer: `buyAtDealer(..., summons)` refuses with `summons` before any money; the Dealer screen greys its stock ("Pay
  your summons first (RM ...).") and offers Pay it / Pay all on the spot.
- New numbers in `economy.json` `fines`: `redGrace`, `minSpeed`, `oneWayMetres`, `cooldown` (validated in
  `economy.ts`).

## Checks

| Check | Result |
|---|---|
| typecheck | clean |
| unit (`npm test`) | 961/963: 15 new in `econ-e8a-fines.test.ts` (one on the real drive graph); the 2 failures need `data-src` (not on this PC), as on the base |
| e2e `econ-e8a` (desktop) | 3/3: green run no summons, red run one on the approach's street, paid on the Wallet; a late (doubled) summons blocks the dealer, paid there, kapcai bought; `?fines=0` none |
| e2e `econ-e8a-touch` | 2/2 (mobile-390, mobile-360): the Wallet's summonses fit upright, sideways and at 375x812, paid by taps, HUD no overlaps |
| regressions | 25/25: econ-e0 (+touch), econ-e5a (+touch), econ-e5b (+touch), econ-e13 (+touch), signals, m7-play-touch |
| production build | builds |
| bench | **no measurable change** (boss, Chrome, GTX 1650, 2026-12-12): see below |

## Bench (boss, 2026-12-12)

Production builds of the base (`d8436b16`) and of E8a (`6a0a8830`), 3 alternating pairs (base, E8a, base, E8a, ...),
`drive-bench.ts --scenarios=A,B,E --runs=2` on port 4180 under the bench lock, `K3D_CHANNEL=chrome`, medium quality.
Boss is steered over RDP, which caps Chrome at ~31.6 ms a frame, so median and p95 are not valid here (lane 1's
`docs/boss/baseline.md`); the columns below are. Means of the 3 pairs:

| Scenario | render ms/frame base / E8a | play ms/frame | avg calls | max tris K | peak heap MB | frames > 50 ms |
|---|---|---|---|---|---|---|
| A stationary cold | 2.79 / 2.54 | 0.08 / 0.09 | 263 / 263 | 1162 / 1160 | 210 / 210 | 0 / 0 |
| B Jalan China cold | 2.72 / 2.79 | 0.03 / 0.04 | 265 / 265 | 1328 / 1330 | 130 / 132 | 0 / 0 |
| E central loop cold | 2.50 / 2.64 | 0.03 / 0.03 | 237 / 234 | 1152 / 1156 | 176 / 205 | 2 / 0 |
| A stationary warm | 3.41 / 3.64 | 0.02 / 0.03 | 372 / 370 | 1362 / 1360 | 156 / 162 | 0 / 0 |
| B Jalan China warm | 3.48 / 3.54 | 0.02 / 0.03 | 364 / 364 | 1434 / 1434 | 128 / 124 | 0 / 0 |
| E central loop warm | 2.40 / 2.57 | 0.02 / 0.03 | 234 / 236 | 1160 / 1156 | 191 / 197 | 0 / 0 |

- The fines check shows in `play` as +0.01 ms a frame at most.
- Calls and triangles are the same: E8a draws nothing new. The render differences (-0.25 to +0.23 ms) go both ways,
  and the pair-to-pair spread is as large (A cold, E8a: 2.10 to 2.77).
- E cold peak heap: base 163/163/201, E8a 208/206/202. Warm E is level (base 194/183/197, E8a 195/198/198). This is a
  peak of a garbage-collected sawtooth, and base run 3 reaches the same height. It is noted for EP, not taken as a cost.
- Raw output: `D:/Projects/tomato-builds/bench-out/e8a/` (not tracked).

## For E8b and the owner

- Fines are behaviour: the plan's 0-5 % share of sinks is not simulated (`earn-rate.ts` drives no red lights).
- The light is judged at the junction's first node (no stop lines in the data), so a car that stops past the line and
  then goes on red is fined only if it had not reached the node.
- Unit coverage of the red light rule is on a small synthetic road; the real junction is covered by the e2e only.

## Unfair one-way fines, fixed 2026-12-22 (branch `claude/boss-e8`)

- **Fault:** a vehicle is matched to the nearest road's centre line. On a narrow divided road, a car keeping to the lane
  beside the median is nearer the opposite carriageway's line, so legal driving was read as "against a one-way street".
  Driving every one-way public street of the shipped graph with the flow, in five lane positions, was fined on 112 of
  3,471 streets (Batu Tiga Underpass, Jalan Tabuan, Jalan McDougall, Jalan Badruddin, Jalan Stutong; none on Jalan
  Padungan).
- **Fix** (`fines.ts` `legalBeside`, `LEGAL_M` 5 m): a run does not count while a road that may be driven the vehicle's way
  lies within 5 m. Now 0 of 3,471.
- **Still caught:** the wrong way down the 1,608 one-way streets of 60 m or more is fined on 1,607 at the centre line, 1,581
  on the left half and 1,603 on the right half (before: 1,608 / 1,608 / 1,606). The check costs about 9 us (it was 4), four
  times a second.
- **Not checked:** the repaired Padungan gate lanes. `fix/map-fidelity-night-20261216` is not on origin and was not on this
  PC. The new unit test reads whatever `drive-graph.json` ships, so it covers those lanes once that branch is merged.
- **New tests:** unit: the whole-map check above; the desk on foot and in a time trial. e2e: no summons for walking or
  flying through a red light, or for stopping at the line and going on green; one summons survives a page reload.

# E8b: rental income and the balance pass (notes)

PLAN_ECONOMY.md E8, second half. Branch `claude/econ-e8b-rental`, cut from `claude/econ-e8a-fines` (`f7a9ede8`) with
`night/city-realism-2`'s `99dcdec3` (CLAUDE.md) merged in. Built on boss (lane 2); e2e in Chrome (`K3D_CHANNEL=chrome`).

## Renting out a vehicle (IDEAS_ROUND2 idea 14; owner, 2026-11-29: allowed)

- Flag `rental` (on; needs the Home flags, like fines and regulars: E5b's game-day counter). Off with `?rental=0`,
  `?econ=0`, `?home=0`, `?hire=0` or `?services=0`.
- Car rental offices are a new `services.json` group, `car_rental` (OpenStreetMap `amenity=car_rental`; Overture
  `car_rental_service`), appended after the markets, so every older place keeps its index. The generator kept 4 of the
  41 listings (the confidence floor of 0.75 drops most of Overture's 36): Jalan Tun Ahmad Zaidi Adruce, the airport's
  Arrival Hall, Lorong Stutong 1A, Jalan Sekama. With `rental` they are on the minimap and the Find app ("Car rental
  office"); without it, as before. The rebuilt file differed from the tracked one in one flats site by 3 m (data drift
  in the rebuilt `data-src`): that value was put back, so the only change is the new group.
- At an office (within `rental.officeM`, 30 m) the Vehicles app has "Rent out the Saloon · RM 2.50 a game day" under
  each owned vehicle that is not the one in use; at most `maxListed` (2) at once. The office collects it wherever it
  stands: it leaves the world (not drawn, not restored after a reload).
- At each game day's start (`Play.passDay`) each rented-out vehicle pays its kind's price (Wallet: "Vehicles rented
  out") and gains `wear` (3 %) damage, never past `maxWear` (50 %). The day's toast: "Rental: RM 2.50 for your vehicle
  rented out."
- "Take the Saloon back" (free, on foot, from anywhere) parks it at a safe kerb near the player (`callOwned`'s kerb
  search); with no safe kerb it stays rented out. While rented out its row says "Rented out · RM 2.50 a game day" and it
  has no "bring it here / home" rows.
- Save v2: an owned vehicle's `rented` (the game day it was rented out), read strictly: never the vehicle in use, never
  after today.
- `src/play/rental.ts` (pure rules), `Play.ts` (office, rows, rent out, take back, the day's pay), `Phone.ts` (rows
  `#ph-rentout-<id>`, `#ph-takeback-<id>`), `ledger.ts` (income `rental`), `economy.json` `rental`.

## The balance pass

The simulated player (`tools/dev/earn-rate.ts` through `tests/unit/economy-sim.test.ts`: real offers from six places at
road-class speeds, a crash in five jobs, fuel and rent paid) against section 3's curve.

**`?econ=0` keeps night 2's numbers in their own section (owner, 2026-12-12: "follow your recommendations").**
`?econ=0` plays night 2's game from the same file, and E0's test pins its delivery and taxi fares, tips and repair
price, so at first none of them could move. Those numbers are now kept in `economy.json` `night2` (validated like the
rest). `tuning()` returns them in place of the economy's own only on a page with `?econ=0` (no page, as in the unit
tests and tools: the economy's own). E0's test now runs on that path, and a new test checks that only `?econ=0` reads
`night2`. This is the one code change of the balance pass (`src/play/economy.ts`); every number is still in
`economy.json`.

| Change | From | To | Why |
|---|---|---|---|
| `fares.delivery` | RM 3 + 2.60 a km | 3.60 + 3.10 (+20 %) | the curve's first rates; deliveries were 1.79 a minute against about 2 |
| `fares.taxi` | RM 4 + 3.20 a km | 4.40 + 3.50 (+10 %) | the fares' share; at +20 % Sentral's rank at dawn passed 1.5x the median |
| `fares.courier` | RM 3.50 a drop + 2.60 a km | 4.20 + 3.10 | a drop again pays 0.9-1.4 deliveries of its length (E6a's rule) |
| `fares.airport` zones | A 13, B 21, C 29 | 15, 24, 33 | the loop fell to 0.54x when the median rose; zone C stays under the meter at 10.5 km |
| `repair` | RM 8 + 52 x damage | 5 + 26 | repairs took 27 % of delivery pay at a crash in five jobs; the plan says 5-15 % |
| `vehicles` | kapcai 180, hatch 650, pickup 1,100, taxi 1,000, saloon 900, SUV 1,800 | 80, 250, 450, 400, 350, 700 | the curve's purchases: a used kapcai in the first hour, a taxi by about five |
| `home` | room 6, house rent 10, house 4,500 | 3, 5, 1,400 | rent took a third of what a minute keeps; the house came at 4-5x the plan |
| `trials` medals | 10 / 20 / 40 | 5 / 10 / 20 | three tries a course paid 2.4x the median kind while being won |
| `fares.sentral.dawnFactor` | 1.2 | 1.1 | dawn fares from the rank were 1.54x the median, over the 1.5x rule |
| `rental` (new) | | kapcai 1, car / saloon / taxi 2.50, pickup / SUV 3.50 a game day | half the idea's, as vehicles now cost about half: two SUVs rented out would otherwise add 40 % to a working minute |

Tried and taken back: ride fares +20 % (rides then paid more than taxis, against E3a's "ride < taxi x1.1", and rain
bursts passed E3c's 1.5x the median); cargo +20 % (its share went to 34 % against 25 %).

| Measure (2026-12-12) | Curve (section 3) | Before | After |
|---|---|---|---|
| Rates a minute: delivery / taxi / median of five kinds | | 1.79 / 2.03 / 2.0 | 2.14 / 2.23 / 2.14 |
| Rate, first stage (hatch: deliveries, rides) | about RM 2 a minute | 1.90 | 2.07 |
| Rate with the kapcai (the first hour) | RM 2.5-3 a minute (±25 %) | 2.15 | 2.27 |
| Repairs, share of delivery pay (a crash in five jobs) | 5-15 % | 27 % | 13 % |
| Earned in the first hour | RM 150-200 | 114 | 126 |
| Earned by five hours | RM 1,000-1,300 | 609 | 671 (**short**) |
| Used kapcai bought | by 60 min | 144 min | 49 min |
| Taxi bought (after the kapcai) | by about 300 min | 815 min | 268 min |
| Pickup bought (after the taxi) | | 1,569 min | 516 min |
| Room's rent, share of the hatch's kept rate | | 0.36 | 0.14 |
| Terrace house bought (after the kapcai) | 900-1,200 min | 4,538 min | 929 min |
| Medals, three tries a course | | 4.8 / min (2.4x) | 1.75 / min (0.8x) |
| Express against the median | | 1.34x | 1.25x |
| Sentral dawn fares from the rank | under 1.5x the median | 1.54x | 1.44x |
| Airport queue / Sentral rank as loops | | 0.57x / 0.66x | 0.61x / 0.67x |
| Income shares (deliveries+express+courier / fares / cargo+tours) | 35 / 35 / 25 | 36.3 / 27.8 / 35.8 | 38.1 / 28.2 / 33.7 |

`tests/unit/economy-sim.test.ts` now checks the curve where it is met (purchase times, the first two rates, the
house) and keeps pinned findings where it is not (earnings by five hours; the airport and Sentral loops; the shares).

## Findings for the owner

1. **Earnings by five hours stay short (RM 671 against 1,000-1,300).** Hours two to five of the curve need RM 3.5-4 a
   minute, and no kind pays that: the best stage is RM 2.3 gross (levels add at most 20 %). Raising every fare by half
   would meet it, but it would also bring the purchases two or three times sooner than the curve. The purchases are on
   time; the later rate is a design question (a better-paid late kind, or larger level bonuses).
2. **The income shares hardly move** (cargo and tours 34 % against 25 %; fares 28 % against 35 %). The fares' share is
   held down by the airport queue as a loop (0.61x) and the Sentral rank as a loop (0.67x), both mostly the empty drive
   back. Raising taxi fares further puts Sentral's dawn over 1.5x the median.
3. **Photographs** pay RM 235 once at 1.36x the median while being hunted: with the halved medals, photos and medals are
   about 13 % of 20 hours' earnings against the plan's 5 %. Left as they are: cutting them further makes the hunt pay
   less than work.
4. Rental: only 4 offices are mapped, none in the old town. Lowering the confidence floor for this group would add
   Overture's unconfirmed listings.

## Checks

All in Chrome (`K3D_CHANNEL=chrome`) on boss, 2026-12-12.

- `npm run typecheck` clean; `npm test` 972/972 (8 new rental tests, the `night2` test; the 2 tests that need
  `data-src` pass with lane 1's full build linked in); `npm run build` (to `D:/Projects/tomato-builds/e8b`) clean.
- New specs: `econ-e8b` 2/2 (desktop-1920), `econ-e8b-touch` at mobile-390 and mobile-360 2/2.
- Full suite, after the balance pass: 340 passed, 8 failed, 2 skipped (1.1 h). Of the 8:
  - `econ-e0:9` priced the mobile mechanic by night 2's formula with the economy on: now from `economy.json`; passes
    (2/2 alone, with the `?econ=0` test beside it).
  - `econ-e4a:73`, `econ-e4a-touch:81`, `econ-e4b-touch:88`: the screen was read before the street's parked vehicles
    were placed (a dump showed none at all in the failing run, the same eight on E8b and the base in a passing one; the
    touch tests also fail on the base). They now wait for the parked kapcai or pickup: 3/3 and 8/8 alone.
  - `driving:448` (a toast race; passed alone), `econ-e3a:106` (two data requests aborted on reload: fails the same
    way on the base checkout), `m6-life:119` (fails on the base, HANDOFF.md).
- The first full run (before the pins were updated) had 17 failures; the 6 price and Find-list pins it showed were
  updated (`econ-e1a`, `econ-e11b`, `econ-e5a`, `econ-e5b`, `garage-purchase`, `street-cars`) and pass in the second.
- Not benched: no rendering change (4 more places on the minimap and the Find list).
- A slip: from 17:57 to 18:02 some single specs ran while lane 1 held the bench lock (its desktop re-run from 17:48);
  those runs were only diagnostic and were all run again after the lock was released.
