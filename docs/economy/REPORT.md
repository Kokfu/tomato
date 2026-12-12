# The economy line: report (E0 to E13, E8, E9)

Written for milestone E10 on 2026-12-13, from the recorded notes only. Nothing was benched, simulated or played for
this report: every number is quoted from the notes of the milestone named, and "not measured" means no note has it.
Plan: `PLAN_ECONOMY.md`. What the player can do: the README's "Earning and spending money". What is invented or
approximate: [LIMITATIONS.md](../../LIMITATIONS.md) (short) and [docs/LIMITATIONS.md](../LIMITATIONS.md) (per feature).

**Where each number comes from.**

- **Earn rates** are from `tools/dev/earn-rate.ts` and `tests/unit/economy-sim.test.ts`: a simulated player taking real
  offers from six places of the real map at road-class speeds (about 8 m/s), a crash in every fifth job, fuel and rent
  paid. They were produced on the laptop and, for E8b, on boss; they depend on the map and the code, not on the GPU, so
  the host does not change them. They are a model, not a played hour.
- **Desktop frame times** in milestones E0 to E13 were measured on the **laptop** (Intel UHD, Edge headless, 1920x1080,
  `drive-bench.ts`), as the notes for EM, E1a, E6b, E6c, E7, E13 and the E6/E7 integration say; the notes for the others
  do not restate the host, and are of the same period and method. Laptop p95 values of 22-35 ms are not comparable with
  boss's. **Boss** (GTX 1650, Chrome, Windows 10) numbers are E8a, E9 and the baseline (`docs/boss/baseline.md`).
- A p95 difference under 1 ms is noise on both hosts (the notes' rule).

## 1. What each milestone added

| Milestone | What it added | Commit |
|---|---|---|
| E0 | Tuning file `economy.json`, ledger and Wallet, save v2 (`k3d.save2`) with migration from v1, the phone as a grid of apps, master flag `econ` and one flag per system, the earn-rate script | `82bc3cc` |
| EM | The south line merged before E1; `services.json` generator, 913 places (flag `places` renamed `services`) | `5e8324e`, `0f4e1ee` |
| E1a | Places to spend on: minimap icons by kind, "Find the nearest..." with the GPS | `8df1be7` |
| E1b | Hire (unlock fee and a meter) and own (the Jalan China hatchback is free) | `5859166` |
| E2a | Fuel: a tank per vehicle, the empty-tank crawl, filling at a station, a can by phone | `0932f3d` |
| E2b | Workshops (repairs, mobile mechanic), upgrades as multipliers, paint | `4a07222` |
| E3a | E-hail rides, surge (rain, night, rush, hotels and malls), the 5 km taper for every kind | `03f2436` |
| E3b | Passenger rating, skill levels, streaks | `e49fe4d` |
| E3c | Hot spots: bus stops in a downpour, mall closing bursts | `781f899` |
| E4a | Kapcai express in the old town | `678ef4d6` |
| E4b | Pickup cargo, load condition, the dawn market run | `afbd5586` |
| E5a | The dealer: buying vehicles at mapped dealers | `cff13240` |
| E5b | A home: rent a room or a terrace house, sleep, buy | `de365936` |
| E11a | Airport: Arrival Hall queue at zone fares, transfers | `0c8e43ba` |
| E11b | Kuching Sentral: bus bursts, the airport shuttle, bus parcels | `f047db5d` |
| E6a | Courier rounds | `752528f0` |
| E6b | Photo hunt (Camera app, viewfinder, line-of-sight test) | `72e76fde` |
| E6c | Tour guide | `3a9e6049` |
| E7 | Time trials on closed courses, `Traffic.close` / `open` | `9e63b1a5` |
| E6 + E7 | Integrated on one branch, merged | `54bc24d0`, merged `23bb8a2a` |
| E13 | Regulars: five-day contracts | `a7407ce1` |
| E12a | City calendar: event surge, closed streets, Food Fair and crowd jobs | `960de403` |
| E12b | Durian season runs | `1bb5ee5d` (E12 close-out `6ce1af37`, merged `39d3ce2a`) |
| E8a | Fines: red light and one-way summonses | `6a0a8830` (bench `f7a9ede8`) |
| E8b | Renting out a vehicle, and the balance pass (`economy.json` only, night 2's numbers kept for `?econ=0`) | `a958a62f` |
| E9 | The tambang river ferry | `afc3a946` (notes `8f33dad1`) |
| Lanes merged | Lane 1 (boss baselines, whole-city `data-src`, 11 fruit sellers, `econ-e6c` bump fix) / lane 2 (E8) / lane 3 (E9) | `4bad0181` / `abc7d02a` / `262bd818` |
| E10 | These documents | this branch (`lane-e10/docs`) |
| EP | One phone check of the whole economy line | not done |

Flags: every system above has one (list in `docs/FLAGS.md`, code `ECON_SYSTEMS` in `src/flags.ts`); `?econ=0` turns all
off. Not built: clothes (flag reserved), road tax (a number in `economy.json`, nothing charges it), the food-court stack
and the tapau runner, the night-market pitch.

## 2. The measured earnings curve

### Rates a minute by job kind (simulated, RM a minute, own vehicle, no hire)

The milestone notes compare each kind with a **median of RM 1.90 a minute**; E8b's own median of five kinds was 2.0
before its pass and 2.14 after. The plan's rule: no kind above 1.5x the median.

| Kind | Rate, as the milestone left it | Source |
|---|---|---|
| Delivery | 1.68 (E0), 1.78-1.79 (E3 on); 1.37 on a hired kapcai | E0, E1b, E3 |
| Taxi fare | 1.98 (E0), 2.02-2.03 (E3 on); 1.50 in a hired taxi | E0, E1b, E3 |
| E-hail ride | 2.00 (4.5 stars, level 0, median surge x1.31) | E3a, E3b |
| Kapcai express | 2.67 (1.33x) | E4a |
| Pickup cargo | 1.88 (0.94x); dawn run 1.73 (markets are 3-5 km out) | E4b |
| Airport queue | 1.98 (1.02x); as a loop with the empty drive back 1.15 (0.59x); transfers 1.63 | E11a |
| Sentral rank | 2.58 (1.29x); dawn 3.09 (1.55x, over the rule); as a loop 1.32 (0.66x); shuttle 2.89; counter parcels 2.66 | E11b |
| Courier round | 1.90 (0.95x); from the Sentral counter 2.37 | E6a |
| Photo hunt | 2.71 driven to each (1.36x) to 3.75 shot from the band (1.88x); one-off RM 235 | E6b |
| Tour | 2.30 (1.15x); 1.62 with one stop skipped | E6c |
| Regulars | 1.31 (0.69x) from the town places, 1.53 with the retainer; 1.86 / 2.17 with a delivery-like approach: the approach decides | E13 |
| Events and durian | Food Fair deliveries 1.10x, crowd rides home 1.29x, durian loads 0.76x | E12 |
| Time trials | the nine medals (RM 210 at 10 / 20 / 40) were 8.3 % of 20 hours' earnings | E7 |
| Tambang | 2.70 (1.42x) for a perfect helmsman; 2.39 (1.26x) with 15 s lost a crossing; 2.15 (1.13x) with 30 s | E9 |

The HANDOFF summary just before E8 (2026-12-11), in multiples of the RM 1.90 median: express 1.41x, Sentral rank 1.36x,
tours 1.21x, crowd rides home 1.29x, Sentral dawn 1.55x, photo from the band 1.88x; below it airport loop 0.61x,
Sentral loop 0.69x, durian 0.76x, regulars 0.69-1.14x.

### Earnings by hours played, against the plan's curve (E8b, boss, 2026-12-12)

| Played | Plan: earned in total | Before E8b | After E8b |
|---|---|---|---|
| 10 minutes | RM 20-30 | not measured separately | not measured separately |
| 1 hour | RM 150-200 | RM 114 | **RM 126** (short) |
| 5 hours | RM 1,000-1,300 | RM 609 | **RM 671** (short: 67 % of the low end) |
| 15-20 hours | RM 4,000+ | not measured | not measured |

For 15-20 hours no note gives a total: E6b and E7 quote shares of "20 hours' earnings" that imply different totals
(about RM 3,900 and RM 2,500), so neither is used.

| Measure | Plan | Before E8b | After E8b |
|---|---|---|---|
| Rate, delivery / taxi / median of five kinds | | 1.79 / 2.03 / 2.0 | 2.14 / 2.23 / 2.14 |
| Rate, first stage (hatch: deliveries, rides) | about RM 2 a minute | 1.90 | 2.07 |
| Rate with the kapcai (the first hour) | RM 2.5-3 a minute (+/-25 %) | 2.15 | 2.27 |
| Used kapcai bought | by 60 min | 144 min | 49 min |
| Taxi bought (after the kapcai) | by about 300 min | 815 min | 268 min |
| Pickup bought (after the taxi) | | 1,569 min | 516 min |
| Terrace house bought (after the kapcai) | 900-1,200 min | 4,538 min | 929 min |
| Repairs, share of delivery pay (a crash in five jobs) | 5-15 % | 27 % | 13 % |
| Room's rent, share of the hatch's kept rate | | 0.36 | 0.14 |
| Medals, three tries a course | | 4.8 a minute (2.4x) | 1.75 a minute (0.8x) |
| Express against the median | | 1.34x | 1.25x |
| Sentral dawn fares from the rank | under 1.5x | 1.54x | 1.44x |
| Airport queue / Sentral rank as loops | | 0.57x / 0.66x | 0.61x / 0.67x |

What E8b changed (all in `economy.json`): delivery fares +20 % (RM 3.60 + 3.10 a km), taxi +10 % (4.40 + 3.50),
courier 4.20 + 3.10, airport zones 15 / 24 / 33, repairs RM 5 + 26 x damage, vehicles about -55 % (kapcai 80, hatch
250, pickup 450, taxi 400, saloon 350, SUV 700), home 3 / 5 / 1,400, trial medals 5 / 10 / 20, Sentral dawn x1.1, and
renting out (RM 1 to 3.50 a game day). Tried and taken back: ride fares +20 % (rides then paid more than taxis) and
cargo +20 % (its share rose to 34 % against 25 %).

### Income shares by source

| Source group | Plan | E3a (rides on) | E4a | E4b | E8b before | **E8b after** |
|---|---|---|---|---|---|---|
| Deliveries + express + courier | 35 % | 47 % (deliveries only) | 52.5 % (with express) | 36.4 % | 36.3 % | **38.1 %** |
| Taxi, ride and other fares | 35 % | 53 % | 47.5 % | 32.9 % | 27.8 % | **28.2 %** |
| Cargo + tours (and tambang) | 25 % | not built | not built | 30.7 % (cargo) | 35.8 % | **33.7 %** |
| Photo hunt and medals (one-off) | 5 % | | | | | about 13 % of 20 hours (E8b, finding 3) |

The earlier columns are mixes of the kinds that existed at each milestone and are not strictly comparable; the last two
are the full line (E8b). The tambang, regulars, events and durian were not placed in a share by any note.

### Where the money goes (sinks), as measured

| Sink | Plan | Measured | Source |
|---|---|---|---|
| Fuel | 8-10 % | RM 0.18 a minute in the hatch (10.6 % of deliveries), 0.20 in the taxi (10.3 % of fares), 0.09 on a kapcai | E2a |
| Repairs | 5-15 % | 27 % of delivery pay before E8b, 13 % after | E2b, E8b |
| Hire | 0-15 % | 19 % of delivery pay on a hired kapcai, 24 % of fares in a hired taxi (1.37 against 1.70, 1.50 against 1.98 a minute) | E1b |
| Rent | 10-15 % | the room's rent 36 % of the hatch's kept rate before E8b, 14 % after | E5b, E8b |
| Fines | 0-5 % | not simulated (behaviour; the script drives no red lights) | E8a |

### Open findings (balance)

1. Earnings by five hours stay short (RM 671 against RM 1,000-1,300): hours two to five of the curve need RM 3.5-4 a
   minute and no kind pays that (the best stage is about RM 2.3 gross; levels add at most 20 %). Raising every fare by half
   would meet it but bring the purchases two to three times sooner than the curve.
2. The income shares hardly moved: cargo and tours 34 % (plan 25 %), fares 28 % (plan 35 %). The airport queue and the
   Sentral rank are held down as loops (0.61x, 0.67x), mostly the empty drive back.
3. Photos and medals are about 13 % of 20 hours' earnings against the plan's 5 %.
4. The tambang is the kind nearest the 1.5x rule (1.42x of the RM 1.90 median in E9's note; its RM 2.70 against E8b's
   RM 2.14 median would be about 1.26x, by arithmetic only, not measured).
5. Rental: only four offices are mapped, none in the old town.
6. Carried from E4a: the kapcai express par cannot be "beatable only through the back lanes" (kapcai routes are as long
   as car routes in the old town), so the kapcai-only rule holds it.

## 3. Performance

Rule used in every note: a p95 change under 1 ms is noise; alternating pairs of base and candidate builds; flag off / on
pairs on one build when the means disagree.

**Laptop** (Intel UHD, Edge headless, desktop 1920x1080, `drive-bench.ts` scenarios A stationary and B Jalan China lane,
medium quality). p95 in ms, as each note states it (mean or median of the pairs; two figures are the two pairs).

| Milestone | Base | Candidate | Verdict recorded |
|---|---|---|---|
| E0 (emulated phone, Low, 4x CPU) | 59.8 fps, p95 18.4 (A cold) | 59.8 fps, p95 18.3 | no slowdown; JS +14.4 kB (+5.6 kB gzipped) |
| EM | `3d33197`: 24.75 (median of 8) | 24.55 | no cost |
| E1a | `ce2286a`: 25.7 (quiet pairs) | 24.9 | no cost |
| E1b | `2e9f7c7`: 40.7 | 35.6 | no measurable cost (a noisy host) |
| E2a | `27ab0c9`: A 22.7-26.1 | A 23.0-25.6 | no measurable change |
| E2b | `36b9973`: A 26.1 / 29.4, B 32.7 / 31.7 | A 25.3 / 25.7, B 28.2 / 27.8 | no measurable cost |
| E3a | `87e9d8b`: A 33.0 / 30.5 | A 26.0 / 31.9 | no measurable cost (6-8 ms swing either way) |
| E3b | `0263062`: A 27.3 / 28.8 | A 27.6 / 26.8 | no measurable cost |
| E3c | `85894c1`: median A 46.3, B 42.3 | A 30.7, B 41.8 | no consistent direction (another session's shots on the GPU); a quiet-machine pair still owed |
| E4a | `bc75fbd7`: A 27.1, B 29.9 | A 26.7, B 28.0 | no measurable cost |
| E4b | `918ae702`: A 27.3, B 28.5 | A 28.3, B 30.0 | **A +1.0, B +1.6 ms**, cause not shown; E5a's base of the same code ran B at 28.0, read as host drift |
| E5a | `a378be7b`: A 27.7, B 28.0 | A 27.5, B 28.0 | no measurable cost |
| E5b | `6874fbc6`: A cold 28.6, B cold 29.6 | A cold 29.9, B cold 28.7 | **A cold +1.3 ms** in the quiet set, not explained; no cost found over ten runs |
| E11a | `febc23fa`: A 29.9, B 30.3 | A 28.6, B 29.8 | no measurable cost; flag off / on pairs disagree in sign |
| E11b | `29d8b402`: A 28.1, B 31.6 (host about 47 % busy) | A 31.3, B 33.7 | means disagree; flag pairs 27.6 off / 28.8 on (A), 31.0 / 28.0 (B): no cost found |
| E6a | `e470a470`: A 24.8, B 24.8 | A 23.3, B 24.4 | no cost found |
| E6b | `e470a470`, quiet runs only | | -0.2 to +0.3 ms: no cost found |
| E6c | `e470a470` | | host at 89-91 % CPU, p95 80-350 ms: **not usable**; a rerun on a quiet host is owed |
| E7 | `e470a470`: A 24.2, B 25.5 | A 25.3, B 25.1 | flag pairs 23.1 / 22.5 (A), 23.9 / 24.2 (B): no cost found |
| E6 + E7 integration | `e470a470` | `76511d65` | rounds: -0.1, +0.8, +3.5, +3.5 (one slow run), then +0.8, +0.5: no measurable cost |
| E13 | `76511d65` | head | flag off / on: -0.5, -0.6, +0.2, +0.8: no measurable cost |
| E12 | `23bb8a2a`: A 29.3, B 28.8 | A 30.7, B 31.3 | base / head +1.4 / +2.5; off / on pairs +1.2 / +0.5; no measurable cost; phone not measured |
| E8b | | | not benched (no rendering change: 4 more minimap places) |

**Boss** (GTX 1650, Chrome, Windows 10; `docs/boss/baseline.md`, build `d8436b16`, 2026-12-12). Desktop on the console
is vsync-held at 17.8 ms median and 18.1 ms p95 in every scenario, so p95 only moves once a frame costs about 17 ms;
compare render ms a frame, draw calls, triangles, hitches. (Over Remote Desktop the cap is 31.6 ms; those rows are
superseded.)

| Boss baseline | Median / p95 ms | Render ms a frame | Draw calls | Max triangles (k) |
|---|---|---|---|---|
| Desktop A stationary, cold (Medium) | 17.8 / 18.1 | 2.42-2.64 | 263 | 1149-1153 |
| Desktop B Jalan China lane, cold | 17.8 / 18.1 | 2.39-2.65 | 264 | 1313-1337 |
| Desktop E central loop, cold | 17.9 / 18.1 | 2.34-2.78 | 233 | 1154-1160 |
| Desktop A / C / E, Low, cold (the phone's settings) | 17.1-17.4 / 18.0-18.1 | 1.36-1.75 | 132-160 | 594-690 |
| Phone (HUAWEI Y9 Prime, Low, full resolution) A, cold | 30.3 / 35.2 | | | |
| Phone C block loop, cold | 18.5 / 34.3 | | | |
| Phone E central loop, cold | 16.8 / 22.3 | | | |

| Boss milestone check | Method | Result |
|---|---|---|
| E8a fines (`6a0a8830` against `d8436b16`) | 3 alternating pairs, scenarios A, B, E, Chrome, over Remote Desktop (frame-time columns not valid; render ms, calls, heap are) | no measurable change; `play` +0.01 ms a frame at most; render -0.25 to +0.23 ms; same calls and triangles |
| E9 (`afc3a946`) phone, scenario E, ferry on against `?ferry=0` | 2 runs a side, Low, full resolution | median 16.8 both; p95 22.3-22.4 both; programs 72 at the end of both: no cost |
| E9 desktop on the console, Medium, E cold and warm | 2 invocations a side | p95 18.1 (vsync-held) both; render ms within 0.1-0.2; +1 to +3 draw calls with the ferry (one instanced mesh); play 0.01 ms a frame: no cost |

Items the notes carry to EP (the phone check): E4b route B +1.6 ms, E5b route A +1.3 ms, E12 flags on / off route A
+1.2 ms p95; E3c and E6c quiet-machine pairs. None is proven to be a real cost.

**Tests at each close** (unit, as recorded): E0 350, EM 417, E1a 424, E1b 434, E2a 567 of 569 (2 need `data-src`),
E2b 583, E3a 599, E3b 617, E4a 780, E5a 805, E5b 819, E11a 835, E11b 851, E6a 864, E6b 862, E13 926, E8a 961 of 963
(2 need `data-src`), E8b 972, E9 963 (its own branch). E8b's full e2e run on boss: 340 passed, 8 failed, 2 skipped; of
the 8, four were fixed (a price pin in `econ-e0`, and three screens read before the street's vehicles were placed) and
three (`driving:448`, `econ-e3a:106`, `m6-life:119`) passed alone or also fail on the base. Tests that fail on the base
too, from `HANDOFF.md`: `m6-life:119`, `econ-e11a:29`, `character-p5:67`, occasionally the e11a toast, the m7-play
bump and the e4a GPS race (`econ-e6c:37` was fixed by lane 1).

## 4. Open findings and the owner's questions

Not done: **EP**, the one phone check of the whole economy line, with nothing else running (CLAUDE.md lane table). Until it
is done, the only real-phone numbers are boss's baseline and E9's on / off pair. This E10 changed documents only and ran
no e2e or bench.

For the owner to decide:

1. **Play it on a real phone** and say whether money comes too slowly or too fast. The model says the first hour is
   RM 126 (plan RM 150-200) and the later rate about RM 2.3 a minute (plan RM 3.5-4).
2. **The late rate:** a better-paid late kind, or larger level bonuses (E8b's options), or accept the curve as it is.
   Raising all fares would bring purchases two to three times sooner.
3. **Photos and medals** at about 13 % of earnings against 5 %: cut further (the hunt then pays less than work) or keep.
4. **The tambang:** keep RM 1.50 a passenger (1.42x for a perfect helmsman) or lower it (RM 1.30 gives 1.23x); whether
   it should become a drivable vehicle kind (E9 decision 1: much more code in hire, fuel, workshops, dealer, home and
   save, for no gameplay change); whether passengers should walk aboard instead of sitting as bench figures.
5. **Car rental offices:** lower the confidence floor to add Overture's unconfirmed listings (only four now, none in
   the old town).
6. **Clothes and road tax** are tuned or reserved but not built: build them, or drop them from the plan.
7. **Merging and pushing** the economy line: the lanes are merged into `night/city-realism-2` locally; pushing needs the
   owner's word (CLAUDE.md).
8. Desktop pairs on a quiet host are still owed for E3c and E6c (and the three carried readings above), best done with
   EP.
