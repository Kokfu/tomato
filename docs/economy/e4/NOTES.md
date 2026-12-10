# E4 notes: kapcai express and pickup cargo

E4 runs as two sessions: **E4a** (kapcai express: old-town sites, the kapcai route profile, the short par) and **E4b**
(pickup cargo: load units, handling by load, the load's condition, the dawn market run).

## E4a: kapcai express

Branch `claude/econ-e4a-express-205f03` (worktree `econ-e4a-express-205f03`), from `night/city-realism-2` at `bc75fbd7`.
Status: **DONE** at `678ef4d6` (local; not merged or pushed). One session.

**What a player sees** (flag `express`, on by default; off with `?econ=0` or `?express=0`)
- The Jobs app has a fourth row, after taxi and before rides: **Kapcai express**, "Old town back lanes · you are in
  Padungan" (or "· ride to the old town" outside it). Before 5 jobs done it says "Opens after 5 jobs done: N to go."; with
  no kapcai, "Express runs are ridden on a kapcai: hire one (walk up to a parked kapcai) or ride your own.", and its screen
  has **Show the way to a kapcai** (the GPS walks the player to the nearest parked kapcai).
- The express screen: a note ("Hot food, short runs: the GPS takes the kapcai through the back lanes. You are in
  Padungan.") and up to three offers. Each says "Back lanes 140 m · full tip inside 82 s · 300 m away · 600 m trip",
  "RM 5.80 + tip".
- Taken: "Express order accepted. Collect it: ... The GPS takes the back lanes." The GPS routes the job with the kapcai
  profile (alleys and service roads). Both stops need the kapcai ("An express order goes by kapcai: bring the kapcai
  here."). Collected: "Order collected, still hot. Ride the back lanes to ... Full tip inside 58 s." Paid: "Express
  delivered: RM 5.80 + RM 3.50 tip. ...". Wallet: "Kapcai express". The standing line and the profile count express jobs;
  skill levels and streaks work as for the other kinds (deliveries are not rated, nor is express).

**Rules** (`src/play/express.ts`, pure; numbers in `economy.json`)
- Old town: six boxes in world metres (Jalan Gambier, India Street's edges, Main Bazaar, Carpenter Street, Jalan China,
  Padungan). Offers are made only when the player is inside one; pick-ups are the `food` places of `jobs.json` inside the
  old town, drop-offs homes / offices / schools / clinics / shops (the delivery groups) inside it too.
- Three bands (near/short, middling, far): pick-up 0-400 m and trip 150-450 m; 100-700 and 400-800; 200-1000 and
  700-1300. `express.tries` (8) pairs a band before giving up.
- A back-lane run: the kapcai route takes at least `express.laneM` (20) metres of service road or alley, and is no longer
  than the car's route between the same stops. Other pairs are never offered.
- Fare RM 4 + 3.00 a km (`fares.express`), to ten sen. Tip up to 60 % (`tips.express`) inside a par of 15 s + 1 s per 9 m
  (`tips.expressPar`), then the delivery's taper. Unlock: a kapcai (own or hired) and 5 jobs done (`unlocks.expressJobs`).
- `readJob` refuses an express job with `via`, `starter` or `soup` (no old save has one) and keeps `lanes` when it is no
  longer than the trip. Save v2 already had `jobs.express` and `clean.express`: **no new field, no migration**.

**The kapcai route profile** (`src/ui/Router.ts`)
- `drive-graph.json` edges now carry flag 16 (`EDGE_ALLEY`) where most of the contracted edge's length is a
  `highway=service` + `service=alley` way: **763 edges** (of 25,390; 20,756 nodes) from the plan's "202 mapped alleys" (the
  ways are split at every junction). `tools/generate-world/build-graph.ts --drive` makes it; only flag bits changed in the
  file (the graph's shape and indices are the same as `bc75fbd7`'s).
- `RouteOptions.profile`: `'car'` (default, the costs of before) or `'kapcai'`: costs per road class x the edge's length,
  motorway 1.6, trunk 1.3, primary 1.15, secondary 1.1, tertiary 1.05, residential 1, service 1.05, alley 1
  (`KAPCAI_COST`, `KAPCAI_ALLEY_COST`), computed once on first use. One-way and roundabout rules are the car's. The profile
  is searched only when express offers are made and when an express job routes the GPS (`Minimap` `NavState.profile`).

**Numbers** (`node tools/dev/earn-rate.ts docs/economy/e4/earn-rate.json`)

| | RM a minute | after repairs |
|---|---|---|
| delivery (hatch) | 1.79 | |
| taxi | 2.03 | |
| e-hail ride (4.5 stars, level 0) | 2.00 | |
| **kapcai express** | **2.67** (1.33x the median; best screen 4.60, worst 1.69) | 2.06 |

- Express simulated at the kapcai's measured pace in the old town, **9 m/s** (`tests/e2e/express-pace.spec.ts`, run with
  `K3D_EXPRESS_PACE=1`; the earn-rate's road-class speeds would say 8.2-8.4), from six old-town places: 43 offers, all 18
  screens with offers, median 140 m of back lanes a run, fare RM 7.20 median, trip 1,055 m, approach 1,091 m; kapcai fuel
  RM 0.10 a minute.
- Income in an hour with express beside the others (plan: deliveries, express and courier 35 % : fares 35 %, i.e.
  50 : 50): **deliveries and express 52.5 % (delivery 21.1, express 31.4) : fares 47.5 % (taxi 23.9, ride 23.6)**, inside
  ±25 %. No courier yet (E7).
- Express pays the most a minute of the four kinds, under the 1.5x the test allows; it is the plan's "RM 2.5-3 a minute
  (e-hail, surge, express)" for the first hour. Not tuned: a balance question for E8.

**A finding for E8 / the owner: "a par only a kapcai on the back lanes can beat" is not physical here**
- The plan asks for a par "beatable only by a kapcai using the back lanes, never by a car on the car route". Measured
  in the game (express-pace spec, pure-pursuit driver at the old town's limits):
  - The kapcai's route is about as long as the car's in the old town: ratio 1.00 median, 1.18 at the 99th percentile over
    all old-town pairs. The mapped alleys are short links between streets, not shortcuts across blocks.
  - The alleys are slower to ride than the streets (narrow, bends, parked things, one pair stuck on a wall in an alley),
    and a kapcai on the car route reached 12 m/s, beating the plan's par everywhere. A car on the car route beats it too on
    the short runs (15 s of slack is a third of a 400 m run).
- So the rule is kept by the game's rules, not by the clock: both stops need the kapcai, so a car never earns an
  express fare; and only runs whose kapcai route takes the back lanes (>= 20 m, never longer than the car's) are offered.
  The par is the plan's (15 s + 1 s per 9 m): at the measured 9 m/s it leaves 15 s for the stops and the traffic, and the
  e2e run beat it by 25 s on a 525 m run with 347 m of alleys.
- If the owner wants the back lanes to *win* on time, the world would need either alleys that cut across blocks (data:
  the 202 mapped ones do not), or a par tighter than a street ride (then the back lanes would have to be faster to ride,
  which is a driving change, not an economy one).

**Tests**
- Unit: `tests/unit/econ-e4a-express.test.ts` (10: prices and par, the 60 % tip, old-town boxes, back-lane rule, unlock
  texts, the graph's 763 alleys, the profile's costs, the Padungan run takes alleys and keeps one-ways, offers in
  Padungan and Main Bazaar and none far away, `readJob`); `economy-sim.test.ts` +3 (offers on all 18 screens, the rate
  above delivery and at most 1.5x the median, income 50 : 50 ±25 %); `economy.test.ts` key order. Unit **780/780** (U1.4, the known flake, failed once while an
  e2e run loaded the machine and passed alone).
- e2e: `econ-e4a.spec.ts` (desktop, 3): the Padungan back-lane run ridden by the pure-pursuit driver on the kapcai
  (**525 m, 347 m of alleys, 48.2 s of a 73.4 s par, 0 impacts, paid RM 9.00 with the full tip**); the unlock and the
  kapcai rule (hatch refused, phone's texts); `?express=0` (three Jobs rows, no express, game as before).
  `econ-e4a-touch.spec.ts` (mobile-390 and mobile-360, 2): on the kapcai in Padungan the four rows and the standing line
  fit, an express offer is taken and finished by taps and paid fare + full tip, nothing overlaps the HUD, no new shader
  program; in the hatch the express screen shows the way to a parked kapcai. **econ-e4a 3/3** (the ridden run 6/6 on
  repeat, cold first run included), **econ-e4a-touch 2/2 at both sizes**. Regressions: desktop econ-e0 to econ-e3c,
  m7-play, gps, driving and econ-e4a **44/44**; touch econ-e0-touch to econ-e3c-touch, m7-play-touch and econ-e4a-touch
  at mobile-390 and mobile-360 **36/36**, after one change to old specs: E3b's standing line and the profile's levels
  now list express ("..., express 0", "Express level 0, 10 clean to the next"), so `econ-e3b.spec.ts` and
  `econ-e3b-touch.spec.ts` expect it.
- Bench (desktop, production builds, medium, `drive-bench` A and B cold, two pairs alternating base / E4a / E4a / base,
  base `bc75fbd7` from `git archive`, nothing else running; `bench/e4a-*.txt`):

  | p95 ms | base 1 | E4a 1 | E4a 2 | base 2 | median base / E4a |
  |---|---|---|---|---|---|
  | A stationary | 27.3 | 27.3 | 26.1 | 26.9 | 27.1 / 26.7 |
  | B Jalan China lane | 31.9 | 28.6 | 27.4 | 27.8 | 29.9 / 28.0 |

  No measurable cost (within 1 ms, or E4a faster). 263-264 draw calls, no compiles after ready in any run; 87 programs,
  88 in E4a's second run: one more shadow-depth variant already there at ready (81 against 80), before any express
  code runs, so start-up variance. `play` 0.04-0.12 ms a frame in both builds (no job in the bench). Bundle: JS +5.7 kB
  (+1.7 kB gzipped); `drive-graph.json` +0.8 kB (the flag bits). The phone check is left for EP (no phone in this
  session).

**Pitfalls**
- A flag kept in the graph's way attributes split chains and shifted every edge index: keep `alley` on the segments and
  set the flag on the contracted edge by majority of its length (the file is then the old graph with flag bits added).
- `drive-graph.json` is not covered by the data hash: a browser with the old file cached routes express jobs without the
  alleys (car-like routes; nothing breaks). A hard reload fixes it.
- In the e2e, `rideTo` parks the kapcai on the street nearest the stop: if that is the pick-up, the order is collected at
  once and `finishStage('pickup')` must be skipped.
- On the touch spec, count shader programs only after Padungan's chunks are built and drawn (`waitChunks` + 30 frames):
  counted at once after the teleport, one program of the streamed chunks shows up later (not express's).
- The express-pace spec is a calibration tool (skipped unless `K3D_EXPRESS_PACE=1`); it takes about 10 minutes.

**Left for E4b and later**
- E4b: pickup cargo (load units, handling by load, the load's condition, the dawn market run); the "both taken and
  finished by touch" half of E4's Done when. *(done: E4b below)*
- E8: express's 1.33x the median; whether the par should be tighter (see the finding); repairs (27 % of delivery pay at a
  crash in five jobs, from E2b) also cut express to 2.06.
- EP: the phone check of the express screen and a ridden run (deferred: no phone in this session).

## E4b: pickup cargo

Branch `claude/econ-e4b-cargo-4a5e67` (worktree `econ-e4b-cargo-4a5e67`), from `night/city-realism-2` at `918ae702` (E4a
merged). Status: **DONE** in `afbd5586` (local; not merged or pushed). One session. **E4 is DONE** with it.

**What a player sees** (flag `cargo`, on by default; off with `?econ=0` or `?cargo=0`)
- The Jobs app has a fifth row, after express and before rides: **Pickup cargo**, "Hardware, markets, freight · a heavy,
  careful drive" (05:00-08:00 game time: "Dawn market run: x1.3 until 08:00"). Before 5 jobs done: "Opens after 5 jobs
  done: N to go."; out of a pickup: "Cargo is carried in a pickup: hire one (walk up to a parked pickup) or drive your
  own.", and the screen has **Show the way to a pickup** (the GPS walks the player to the nearest parked pickup).
- The cargo screen: a note ("Pay by the load: the more units, the more pay, and every knock on the way costs the load a
  share of it.", led by the dawn line in its window) and up to three offers (four at dawn). Each says "Load 2 units ·
  1.1 km away · 1.7 km trip", "RM 13.90 × load"; a dawn one starts "Dawn market run x1.3 · ".
- Taken: "Cargo booked: 2 units. Load it at a supplier, Jalan Padungan." Both stops need the pickup ("Cargo goes in a
  pickup: bring the pickup here." / "The load is in the pickup: ..."). Loaded: "Loaded: 2 units in the bed. Take it to
  terrace houses, Jalan ... The pickup pulls and brakes heavier, and every knock costs the load." The boxes show in the
  bed; the HUD's job line ends "· load 100 %", as does the phone's job card. A knock: "The load took a knock: 76 % of it
  is whole. It pays by what arrives." Paid: "Cargo delivered: RM 10.60, the load 76 % whole (of RM 13.90)." Wallet:
  "Pickup cargo". The standing line and the profile count cargo ("cargo 0", "Cargo level 0"); levels and streaks as for
  the other kinds (a cargo run has no tip, so a streak adds nothing to it); cargo is not rated (no passenger).

**Rules** (`src/play/cargo.ts`, pure; numbers in `economy.json` `fares.cargo`, the new section `cargo`, `unlocks.cargoJobs`)
- Sources: services.json's `cargo` group (82: `shop=hardware` / `doityourself`, `amenity=marketplace`, Overture
  hardware, building supply, public market and freight places), named on a job "a supplier, <street>" (the long name
  wrapped the phone's job card at 390 px). Drop-offs: homes (services.json `flats` 52 and `terrace` 278: "a block of
  flats", "terrace houses"), and jobs.json's shops and restaurants. Job places can now be of these four groups
  (`Site.group`, `CARGO_LABEL` in `sites.ts`).
- Three bands (near / trip / units): 0-1200 m, 400-1500 m, 1-2 units; 0-2200, 1200-3000, 2-3; 300-3500, 2500-5000, 3-4.
  Wider than a delivery's: the sources are few. `cargo.tries` (8) pairs a band. A trip the road makes more than 2.5x its
  band's longest straight line is not offered (as every kind).
- Pay: `fares.cargo` RM 6 + 3.50 a km (tapered above 5 km) + RM 2 a unit (`cargoFare`), level on top (E3b), times the
  load's condition at the drop-off, no tip (`missions.ts` `payout`). The par (25 s + 1 s per 7 m) only says on time, for
  the clean count.
- The load's condition: 1 at the pick-up; every knock on the drop-off leg (`Play.hit`, the existing collision and damage
  event, so traffic, parked vehicles and walls) costs `cargo.knock` (0.10) + `cargo.perDamage` (1) x the blow's damage
  (`crash.ts` `damageFrom`): 0.76 left after a 6 m/s knock. Only while the load is in the pickup.
- Handling: `loadedSpec(spec, units)` scales the engine by 1 - 0.06 a unit and the brakes by 1 - 0.05 a unit, on top of
  `upgradedSpec` (top speed and grip unchanged); made once per spec and load. `Driving.setLoad(units)` applies it and the
  model's load; `Play.syncLoad` (a number compared a frame) sets it from the job: the units on a cargo run's drop-off leg
  in a pickup, else none, so it resets at the drop-off, on giving up and on leaving the pickup for another vehicle.
  Measured (e2e, `zeroToFifty` in Jalan China): 0-50 km/h 4.68 s empty, 5.13 s with 1 unit (+10 %).
- The load drawn: `CarModel` adds four boxes (a sack, a crate, timber, a crate; 10 triangles each, no underside) at the
  end of the pickup's matte (`wire`) buffer, which the bed floor and the roll bar already use, and shows 0-4 of them by
  that mesh's draw range: no new material, mesh, draw call or shader program (the touch spec counts the programs with a
  load in the bed). `vehicles.ts` `pickupBed()` gives the bed's floor (shared with the bed's own drawing).
- The dawn market run: from `fares.cargo.dawnFromHour` (5) to `dawnToHour` (8) game time, a run from a market
  (services.json's new `market` group) within `cargo.dawnNearM` (4 km) to a restaurant `dawnTripMin`-`Max`
  (600-5000 m) from it comes first, 2-4 units, at x`dawnFactor` (1.3) fixed on the offer. The window is three game hours
  (about 2 minutes by day): the rate is fixed when the offer is made and a taken run has **no game-clock deadline** (the
  owner's answer: deadlines in real seconds; this one needs none).
- Unlock: 5 jobs done (`unlocks.cargoJobs`) and a pickup at the wheel (own, hired or borrowed), `cargoBlock`.
- Save v2: no new top-level field. The job in hand (`activeJob`, read by `readJob`) may now be a cargo job, with
  `offer.units` (a whole 1-4, required for cargo, refused on any other kind), `offer.dawn` (true or absent) and
  `condition` (drop-off leg only; 0-1, whole when missing or bad). A save from before E4b has no cargo job and loads as
  before (`jobs.cargo` and `clean.cargo` were already in v2 since E0; unit test). `Play.paid` entries of cargo carry the
  condition (tests read it: the drive ends the job before they can).

**Data: services.json group `market`** (5 places, appended; 1,029 places, 26.4 kB)
- Rules in `tools/generate-world/services.ts`: OSM `amenity=marketplace` and Overture `public_market` go to `market` as
  well as `cargo`; de-duplication 60 m same source, 80 m across, 200 m by name (a market is an area). Not findable, no
  minimap icon. The 1,024 older places are identical, same index (checked decoded, street names included).
- Regenerated with the merge-all worktree's `data-src/osm` `kuching.json` + `pois.json` (copied, Dec 1) and S2's
  `street.json` (copied from `perf-south-s4-101265`), `data-src/overture` junctioned to the merge-all worktree (E3c's
  procedure). The main checkout's `data-src/osm` is the stale Nov 15 extract: do not regenerate from it.
- The five markets are all 3-5 km out of the old town (Jalan Menggris, Jalan Tong Wei Tah, Lorong Chong Kiun Kong 1,
  Jalan Setia Raja, one unnamed street); the plan's "3 named marketplaces" are OSM's 5 with the unnamed ones.

**Numbers** (`node tools/dev/earn-rate.ts docs/economy/e4/earn-rate.json`; the other kinds' numbers are unchanged)

| | RM a minute | after repairs |
|---|---|---|
| delivery (hatch) | 1.79 | |
| taxi | 2.03 | |
| e-hail ride (4.5 stars, level 0) | 2.00 | |
| kapcai express | 2.67 | 2.06 |
| **pickup cargo** | **1.88** (0.94x the median of the five; best screen 3.77, worst 1.13) | 1.64 |
| dawn market run (06:00) | 1.73 a minute, RM 37.30 median a run | 1.60 |

- Cargo at road-class speeds (8.3 m/s), from the six places, 48 offers on all 18 screens, median 2 units, fare RM 20.90,
  trip 3.1 km, approach 1.6 km; a knock every fifth run (6 m/s) costs that load 24 % of its pay. Pickup fuel RM 0.29 a
  minute (15 % of the pay; the plan's fuel 8-10 % of income is for the whole hour of all kinds).
- Income with cargo as section 3's third source (deliveries and express : fares : cargo; plan 35 : 35 : 25, i.e.
  36.8 : 36.8 : 26.3 of 95): **36.4 : 32.9 : 30.7**, inside ±25 % (tours and tambang are not in the game yet; when
  they are they share cargo's 25 %).

**Findings for E8 / the owner**
- The dawn market run pays more a run (x1.3, and longer runs: RM 37.30 median) but **less a minute** from the old town
  (1.73 against 1.88): the five mapped markets are all 3-5 km out, so the unpaid approach eats the bonus. Near a market
  (Stutong, at dawn) the run comes first on the phone, with no approach to speak of. Whether the approach should be shortened (a market's runs offered
  only near it, or the approach paid) is a balance question; not tuned.
- A loaded pickup's handling cost is felt mostly at 3-4 units (engine x0.82-0.76); at 1 unit it is +10 % on 0-50 km/h.
- Repairs: the sim's repair is the hatch's (no pickup x1.2), as for every kind; the knock's cost to the load (24 % of
  that run) comes on top of the repair.
- `rating.ts` `rated` is `kind !== 'delivery'`, so E4a's express runs *are* rated by the code, though E4a's notes say
  "nor is express". E4b keeps cargo out of the rating (`rated` false for cargo) and leaves express as the code has it:
  for the owner to decide.

**Tests**
- Unit: `tests/unit/econ-e4b-cargo.test.ts` (9: the price and taper, the dawn window, a knock and the pay, the loaded
  handling on top of upgrades, the unlock, services.json's markets appended, offers from Jalan Padungan, the dawn run
  near Stutong and none at noon, a saved cargo job and an old save); `economy-sim.test.ts` +4 (offers on all 18 screens,
  the knock's cost and 0.75-1.5x the median, dawn runs on every screen at x1.3, the income shares);
  `services.test.ts` and `play-services.test.ts` re-pinned (marketplace and public market also in `market`; 1,029
  places); `economy.test.ts` key order.
- e2e: `econ-e4b.spec.ts` (desktop, 3): a run in the own pickup from Jalan China: loaded at the source (the bed's draw
  range grows, engine and brakes scaled, 0-50 km/h slower), a 6 m/s knock (`play.hit`, as E3b's spec) to 76 %, the HUD and
  toast say so, the drop-off leg **driven for real** by the route driver (1,679 m, 0 impacts), paid RM 10.60 = RM 13.90
  x 0.76, unloaded after (spec and bed as before), Wallet "Pickup cargo"; the unlock and the pickup rule, then the dawn
  run by the Stutong market at 06:00 (first, from the market to a restaurant, x1.3); `?cargo=0` (no row, no offers, no
  count, no load, a cargo run refused). `econ-e4b-touch.spec.ts` (mobile-390 and mobile-360, 2): in the own pickup the
  five rows and the standing line fit, a run taken by taps, loaded (no new shader program), finished and paid its whole
  fare, nothing overlaps; in the hatch the cargo screen shows the way to a parked pickup.
- Old specs: E3b's standing line and the profile's levels now list cargo ("..., express 0, cargo 0", "Cargo level 0, 10
  clean to the next"): `econ-e3b.spec.ts` and `econ-e3b-touch.spec.ts` expect it.
- Unit **793/793**. e2e: **econ-e4b 3/3**, **econ-e4b-touch 2/2 at mobile-390 and mobile-360**. Regressions: desktop
  econ-e0 to econ-e4b, m7-play, gps and driving 45/47 in one 21-minute run: E4a's `?express=0` test expected the levels
  without cargo (spec updated), and E4a's ridden run once found no GPS route right after the kapcai, standing at the
  pick-up, collected the order (`minimap.nav` null; the earlier route was still busy); alone it passed 3 of 3 (the same
  525 m, 48.2 s, RM 9.00 as E4a's). Touch econ-e0-touch to econ-e4b-touch and m7-play-touch at both sizes **40/40**.

- Bench (desktop, production builds, medium, `drive-bench` A and B cold, three pairs in the order base / E4b / E4b /
  base / E4b / base, base `918ae702` from `git archive`; `bench/e4b-*.txt`, numbered by build):

  | p95 ms | base 1 | E4b 1 | E4b 2 | base 2 | E4b 3 | base 3 | mean base / E4b |
  |---|---|---|---|---|---|---|---|
  | A stationary | 28.6 | 28.3 | 28.6 | 26.3 | 28.0 | 27.1 | 27.3 / 28.3 |
  | B Jalan China lane | 29.4 | 31.4 | 28.9 | 28.3 | 29.8 | 27.7 | 28.5 / 30.0 |

  **Not clearly noise: A +1.0 ms, B +1.6 ms p95 by the means** (median frame +0.8 ms in both), above the 1 ms line on B,
  though one build's runs spread 2.5 ms (E4a's base runs spread 4 ms on B). Nothing in the scene changed: 263-264 draw
  calls, the same triangles (1,158-1,161 k on A, 1,321-1,332 k on B), 87 programs (88 in base 2), no compiles after
  ready in any run. The cargo code costs nothing a frame: `play` 0.03-0.13 ms in both builds (no job in the bench; the
  per-frame `syncLoad` is one comparison). The gap sits in `render` (6.3-7.0 base, 6.7-7.3 E4b: the CPU side of the
  draw calls) and the frame wait, the same draw list in both: host drift or code layout of the larger bundle, not shown
  either way. Left for the owner and EP: an A/B on the phone, where the 1 ms line matters more. Bundle: JS index
  1,672.44 -> 1,681.38 kB (+8.9 kB; gzip +2.8 kB); `services.json` +5 places.
**Pitfalls**
- The primary road nearest the Stutong market (about (3770, 4393)) is a one-way piece with no route out: every offer
  from there fails its road check and the list is empty. The dawn spec stands the pickup 150 m south (3700, 4500).
- A source label as long as the services kind ("a hardware shop, market or freight yard, Jalan ...") wrapped the phone's
  job card and made the upright home screen scroll by 5 px at 390 px: jobs say "a supplier".
- `driveRoute` ends with the job paid, so `play.job.condition` is gone when a test looks: cargo entries of `play.paid`
  carry the condition.
- The load is set from the job every frame (`syncLoad`), not at the events: a vehicle change (hire, borrow, the
  workshop's `setVehicle`) re-applies the loaded spec through `Driving.applyLoad`, which also runs in `setVehicle`.
- services.json must be regenerated from the merge-all worktree's OSM extract and S2's `street.json` (see Data above);
  check the old places decode identically before keeping the file.
- `node_modules` and `data-src/osm` (copied files), `data-src/overture` (junction) were set up in this worktree for the
  run; the junctions are removed at the end with `cmd /c rmdir`.

**Left**
- E8: the dawn market run's long approach (the markets are 3-5 km out); cargo's 0.94x the median; the pickup's fuel
  (15 % of cargo pay); repairs at the pickup's x1.2 in the sim; whether express should be rated (`rated`).
- E12b: durian season runs ride on this cargo (`makeCargoOffers` with another source list).
- EP: the phone check of the cargo screen, a loaded drive and the bed's load (deferred: no phone in this session).

