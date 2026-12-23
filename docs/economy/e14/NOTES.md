# E14 notes: lorry freight

Branch `lane-e14/lorry` (worktree `.claude/worktrees/e14-lorry`), cut from `39d24f92` (the local integration tip of
`night/city-realism-2`). A lane on boss, one session (Opus 5.5). Status: see the end of this file.

The finding it answers (E8b, `docs/economy/e8/NOTES.md`): no kind paid the later rate of section 3's curve, so five hours
of play earned RM 671 against the plan's RM 1,000-1,300, while the first hour (RM 126 against 150-200) must not rise much.

## The owner's two decisions (2026-12-13: "Follow your recommendations")

- **The cargo sites.** Pending (Kuching Port's Pending terminal), Senari and the Demak Laut industrial area all lie east
  of the data box (`DATA_BBOX` ends at 110.38 E; Senari is near 110.43 E), so none can be built or driven to. A haul from
  them is handed over where their real road comes into the map: "the road in from Pending, Jalan Pending" and "the road in
  from Senari and Demak Laut, Jalan Bako". The places on the map that are cargo places come beside them: OSM industrial
  land, Overture freight yards (the forwarders along Jalan Pending, the airport's cargo sheds) and factories.
- **The pricing.** The brief asked for a price "after the car/pickup tier". That cannot reach RM 1,000 by five hours: at
  the kapcai stage's RM 1.83 a minute kept, a lorry at RM 450 or more is not in hand before about 295 minutes, leaving no
  time to earn with it. So a used lorry at **RM 220**, bought next after the used kapcai (in hand at 169 min), and freight
  is allowed above the plan's 1.5x-the-median rule (planned about 2x, RM 4.3 a minute).

## What a player sees (flag `freight`, on by default; off with `?econ=0` or `?freight=0`)

- At about a third of the car dealers (`dealer.car.lorry` 0.35: 48 of 141), a **Lorry**, "Long and slow: carries freight
  from the yards", RM 220, listed first (the cheapest). It is a generic light cab-over lorry with a dropside deck: a flat
  cab with a big windscreen, a grille and lamps, mirrors, chassis rails, side guards, a fuel tank, mud flaps, a steel
  headboard and painted dropsides; the V5 kit and its materials, no new program.
- Driving it: about two thirds of the hatchback's pull (0-50 km/h in 5.6 s empty, 6.2 / 7.0 / 8.0 s with 2 / 4 / 6 pallets;
  78 km/h flat out, 73 with 6 pallets: computed with the game's physics on a flat, clear road), longer to stop, a
  slower and shorter lock, less grip in a bend; the chase camera sits back and up for its length. Fuel: a 30 km tank at
  RM 0.80 a km. Repairs x1.6, upgrades x1.5. It rents out at RM 5 a game day.
- It is too long for a home's parking place: the Vehicles app's home line says so, and "Bring it home" refuses it before
  any fee. The street never parks or hires a lorry (none stand at the kerb; a bought one is drawn by the life renderer's
  instanced meshes, built only once one is owned).
- Once a lorry is owned, the Jobs app's **More work** group gains **Lorry freight** ("Port roads, yards and factories · pay
  by the load"; the Jobs screen keeps its 7 rows on a 360x800 phone). Its screen: "Long hauls by the pallet...". Out of the
  lorry: "Freight is hauled in your lorry: drive it." (and without one, "buy one at a car dealer").
- Three hauls a screen: a short one (2-3 pallets), a middling one (3-5) and a long heavy one (4-6) that comes in from a port
  road when one is in reach. Each card reads, for example, "4 pallets · every knock costs the load · 3.8 km away · 5.6 km
  trip" and "RM 91.60 × load". Places by category and street only ("a factory, Jalan Pending", "a builders' merchant, Jalan Tun Razak"); a port
  road by the place it comes in from.
- At the yard: "Loaded: 4 pallets on the deck. Haul them to ...". The pallets stand on the deck (boxes at the end of the
  matte buffer, shown by its draw range: no new mesh, material or draw call); each takes 4 % of the pull and 3.5 % of the
  brakes. Every knock costs the load 10 % plus the blow's damage (cargo's rule), shown on the HUD line and the job card.
- At the drop-off, for example: "Freight delivered: RM 82.40, the load 90 % whole (of RM 91.60)." Wallet **Lorry freight**; levels and
  the streak as every kind (no tip: the par only says on time).

## How it works

- `tools/generate-world/build-freight.ts` -> `src/play/freightSites.json` (54 places, 2 kB): the port roads (the named
  road's end nearest the box's edge, walked in along it to the first point that the game's own route search both reaches
  from the city and leaves for it: 300 m in on Jalan Bako, 330 m on Jalan Pending, where the dual carriageways join), OSM
  industrial land, building sites, builders' merchants and markets, Overture freight yards, factories, warehouses and
  wholesalers (confidence 0.7: these categories are few, and each is moved onto a road), every place moved onto the
  nearest road of the main network a lorry can stop on (no alley, service road or living street), one per group within
  150 m. Three places that are not both reached from and left for the city by road are left out (one-way ends).
- `src/play/freight.ts`: the places, the bands, the fare (`fares.freight`: RM 17 + 11 a km, tapered above 5 km as every
  kind, + RM 6 a pallet), the offers (`freight.tries` pairs each; the drive to the yard at most 1.6x the band's reach by
  road, + 400 m), the gate (`freightBlock`), the loaded handling (`lorryLoadedSpec`).
- `missions.ts`: job kind `freight` (`isLoad`: cargo and freight pay their fare times the load's condition), the lorry's
  own par (`tips.freightPar`: 40 s + 1 s per 6 m), strict reading of a saved run (whole pallets 1-6, no dawn rate, its
  condition on the drop-off leg).
- Save v2: `freight` appended to the job counts (an older save reads 0); the lorry is an owned vehicle like any other
  (v1 saves never hold one). Ledger: `freight`, "Lorry freight".

## The balance (tools/dev/earn-rate.ts)

The simulated player is E5a's: offers from the six town places, three seeds each, at road-class speeds (the lorry at
`LORRY_PACE` 90 % of them: an assumption, from its 0-50 time against the hatch's), a crash in five jobs, repairs at the
lorry's factor, fuel per vehicle. The path (`progression` with `freight`): the used kapcai first, then the lorry, then
freight alone; the taxi and the pickup are bought out of the hauls.

| | before E14 (`earn-rate-before.json`) | after |
|---|---|---|
| freight a minute (gross / after repairs) | - | RM 4.70 / 4.56 (2.20x the 2.14 median of five) |
| fuel a minute in the lorry | - | RM 0.37 (8 %) |
| median haul | - | RM 91.60 for 5.6 km with a 3.8 km drive to the yard, 18 min (9-33) |
| hauls sampled | - | 50 on all 18 screens, 18 from the port roads (15 Pending, 3 Senari and Demak Laut) |
| minutes to the kapcai / lorry / taxi / pickup | 49 / - / 268 / 516 | 49 / 169 / 265 / 372 |
| earned in the first hour | RM 126 | RM 126 (unchanged: nothing is bought before 49 min) |
| earned by five hours | RM 671 | **RM 989** |

The unit tests pin these (`tests/unit/econ-e14-freight.test.ts`, ±10 %); E5a's path without the lorry is still pinned at
RM 671 in `economy-sim.test.ts`.

The full `earn-rate.ts` run under the bench lock (2026-12-23, `earn-rate-after.json`) gives the same figures. Against
`earn-rate-before.json` it changes only what follows from the lorry: no other job's rate moved. For the careful driver
(no crashes) five hours went from RM 706 to RM 1,116.

## Findings for the owner

- **Freight is 2.2x the median**, above the 1.5x rule by your choice: once a lorry is owned, nothing else comes
  close (the best other kinds, a courier run from a counter and a fare off the Sentral rank, pay RM 2.8 a minute; the kapcai
  stage RM 2.27, pickup cargo RM 1.88). A player who keeps the kapcai's mix earns less; the curve's later rate
  assumes the player hauls. Each RM 0.10 a minute of freight moves five hours by about RM 13 (measured: RM 4.70, 4.78 and 4.87 a minute gave RM 989, 999 and 1,011); say a rate and I will tune to it.
- **The house comes earlier on the lorry's path**: after the kapcai, the lorry, the taxi and the pickup, the house
  (RM 1,400) is bought at about 762 minutes, under the curve's 15-20 hours (900-1,200). After the kapcai alone it stays at
  929 minutes. Raising the house's price would fix it without touching the first five hours; not done (it is E8b's
  calibrated number).
- **A lorry at RM 220 is cheaper than the hatchback (RM 250).** It reads as an old used lorry; the dealer lists it first.
- **Four or five knocks can take a load to nothing, and the haul then pays RM 0** (cargo's existing rule, unchanged). A test
  robot that steers only by the road and ignores other cars delivered one load 33 % whole (RM 22.60 of 69.20) and another at 0 %.
  A person brakes for traffic, so this is worth feeling by hand rather than a number to trust.

## The traffic fix (`d9b85a4c`)

Traffic saw the player's vehicle as two circles covering about 2 m either side of its middle; the lorry is 3.3 m to the
bumper. In the unit test, drivers stopped 0.37-0.48 m behind it, and one crossing 3.6 m off its middle drove into its
tail. `bodyCircles` (`src/life/traffic.ts`) now gives a vehicle longer than the pickup three circles along its length, and
every driver stops more than 1 m clear. Every other vehicle keeps the same two circles.

## Checks (2026-12-23, after merging `claude/boss-e8` `641ed94f` in `d9a5993b`)

| Check | Result |
|---|---|
| Typecheck, production build | pass |
| Unit tests | 1007/1007 (one new: the traffic fix) |
| `econ-e14-freight.spec.ts` (desktop-1920) | 4/4. The haul: 3,655 m, 2 pallets, one planned knock, 76 % whole, RM 52.60 paid of 69.20. Its driven leg runs with traffic cleared: the test driver does not see other cars |
| `econ-e14-touch.spec.ts` (mobile-390) | 1/1 |
| Neighbouring desktop specs (18 files, 65 tests: dealer, fuel, workshop, home, rental, fines, save, Jobs) | 64 passed; `driving.spec.ts:731` read 24.65 fps against 25, and passed alone at 31.9 |
| Neighbouring touch specs (14 files, 18 tests) | 18/18 |
| After the traffic fix: both E14 specs, `m6-life`, `signals`, `street-cars` | pass, except `m6-life.spec.ts:119` (Low preset: two extra vehicle meshes, the saloon and the SUV). **It fails the same way on the base** (`claude/boss-e8`), so it is not E14's |
| Pinned job-kind lists (e3b, e4a, e4b, e11b) | no change needed: the freight level shows only once a lorry is owned |

The neighbouring groups ran before the traffic fix and were not all repeated after it. The full e2e suite was not run.
All of these ran while another program kept boss's CPU at 100 % (see the bench), which makes timing limits harder to meet.

## Bench, first set: three pairs on a loaded machine (2026-12-23 19:45-21:08)

Base `claude/boss-e8` (`D:/Projects/tomato-builds/boss-e8`) against this branch (`e14-merged`, game code of `d9b85a4c`), base
first in every pair, `--scenarios=A,B,E --runs=2`, medium, 1920x1080, Remote Desktop, `K3D_ANGLE=vulkan`, GTX 1650, lock
held. Raw: `D:/Projects/tomato-builds/bench-out/e14/`. Nobody owns a lorry in these scenarios, so this is the cost to
every player, not the cost of driving one.

**Weak evidence: an unrelated 12-process simulation filled every CPU core through all six runs.** The base's own work is about
10-13 ms a frame here against 3-4 ms for the same build the night before. Mean of three runs, base -> E14:

| Scenario | own work ms | own p99 ms | render ms | play ms | draw calls | max tris (k) |
|---|---|---|---|---|---|---|
| A stationary, cold | 10.09 -> 10.27 | 14.4 -> 13.8 | 8.56 -> 8.73 | 0.210 -> 0.227 | 265 -> 264 | 1160 -> 1162 |
| B Jalan China lane, cold | 9.98 -> 10.59 | 15.0 -> 15.6 | 8.31 -> 8.87 | 0.140 -> 0.143 | 265 -> 265 | 1347 -> 1345 |
| E central loop, cold | 9.71 -> 9.67 | 15.6 -> 15.2 | 8.23 -> 8.18 | 0.130 -> 0.133 | 238 -> 235 | 1208 -> 1175 |
| A stationary, warm | 12.57 -> 12.85 | 18.0 -> 17.3 | 11.27 -> 11.50 | 0.107 -> 0.123 | 371 -> 372 | 1370 -> 1377 |
| B Jalan China lane, warm | 12.68 -> 13.04 | 18.6 -> 18.2 | 11.12 -> 11.47 | 0.107 -> 0.107 | 365 -> 366 | 1444 -> 1437 |
| E central loop, warm | 9.75 -> 9.87 | 15.5 -> 15.4 | 8.32 -> 8.44 | 0.120 -> 0.120 | 237 -> 235 | 1191 -> 1196 |

- Draw calls within 1.3 % and triangles within 2.8 %; programs at ready 81 in both.
- **Own work in B was dearer in all three pairs, cold (0.4-0.8 ms) and warm (0.0-0.8 ms).** It is in the render call, with the
  same draw calls and triangles. One build differs from itself by up to 0.7 ms, and the order was never swapped, so this
  set cannot say whether it is real.
- Frame times and frames over 50 ms are not judged over Remote Desktop.

## Bench, second set: four pairs, order swapped (2026-12-23 22:34 to 2026-12-24)

Same builds and settings; E14 ran first in pairs 2 and 4. Raw: `D:/Projects/tomato-builds/bench-out/e14-clean/`. Other programs'
share of the CPU was logged through every run: under 1 % in pairs 1 and 2 and in pair 3's E14 run, but Python processes took
8 % in pair 3's base run and 12 % (E14) and 5 % (base) in pair 4. **So pairs 1 and 2 are the clean ones.** Own work, ms a frame:

| Scenario | pair 1 (clean) | pair 2 (clean) | pair 3 (base disturbed) | pair 4 (both disturbed) | mean of four |
|---|---|---|---|---|---|
| A stationary, cold | 2.80 -> 3.19 | 3.40 -> 3.16 | 3.80 -> 3.35 | 3.91 -> 2.97 | 3.48 -> 3.17 |
| B Jalan China lane, cold | 2.92 -> 3.68 | 3.54 -> 3.54 | 4.33 -> 3.40 | 3.62 -> 3.32 | 3.60 -> 3.49 |
| E central loop, cold | 2.70 -> 3.26 | 3.11 -> 3.16 | 4.36 -> 3.10 | 2.84 -> 3.71 | 3.25 -> 3.31 |
| A stationary, warm | 3.44 -> 3.76 | 3.83 -> 3.81 | 4.65 -> 3.84 | 4.14 -> 6.28 | 4.01 -> 4.42 |
| B Jalan China lane, warm | 3.51 -> 4.03 | 3.92 -> 3.95 | 4.37 -> 3.97 | 5.30 -> 5.01 | 4.28 -> 4.24 |
| E central loop, warm | 3.26 -> 3.16 | 3.17 -> 3.22 | 3.03 -> 3.22 | 3.57 -> 4.43 | 3.26 -> 3.51 |

- **No clear CPU cost found.** Pair 1 has E14 0.3-0.8 ms dearer in five of six scenarios; pair 2, in the other order, has them level
  (-0.24 to +0.05). Pair 1's base run is the fastest of the set; E14's three undisturbed runs (3.2-4.0 ms by scenario) sit where the
  same base build did the night before (3.1-3.9, `docs/boss/baseline.md`). The rise in B from the first set did not repeat.
- **A cost of a few tenths of a millisecond cannot be ruled out** with two clean pairs.
- Draw calls and triangles within 1 % and the play loop within 0.005 ms (means of four). Programs at ready 81 or 84 in both builds.
- Long frames: E14's pair 4 loop had 87 frames of own work over 16 ms and one of 341 ms, during the 12 % disturbance. Every other run
  had 0-2, with single worst frames up to 96 ms (E14) and 98 ms (base).
- Frame times and frames over 50 ms are not judged over Remote Desktop, so a GPU cost would show only as draw calls or triangles.

## Status

- Done: the lorry kind (`aff5aca0`); freight places, job kind, offers, pay, phone, HUD, toasts, flag, save, ledger; the
  sim's lorry stage and the balance in `economy.json` (`08e5b7a7`); the merge, the traffic fix and the checks above.
- Owed: a phone run (`adb devices` lists an STK-L22 over Wi-Fi, but it
  was asleep and locked: it needs unlocking with Chrome open); a person playing a haul.
