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
  finished by touch" half of E4's Done when.
- E8: express's 1.33x the median; whether the par should be tighter (see the finding); repairs (27 % of delivery pay at a
  crash in five jobs, from E2b) also cut express to 2.06.
- EP: the phone check of the express screen and a ridden run (deferred: no phone in this session).
