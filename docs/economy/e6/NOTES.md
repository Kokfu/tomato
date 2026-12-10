# E6a notes: courier rounds

E6 runs as three sessions: **E6a** (courier rounds: the several-stop job, legs routed one at a time, the round bonus;
these notes), **E6b** (the photo hunt, `NOTES-e6b.md`) and **E6c** (the tour guide, `NOTES-e6c.md`). The food-court
stack and the tapau runner were E6a's "if there is time" extras: **skipped** (below).

## E6a: courier rounds

Branch `claude/econ-e6a-courier-bf79c0` (worktree `econ-e6a-courier-bf79c0`), from `night/city-realism-2` at
`e470a470` (E11 merged). Status: **DONE** in `752528f0` (local; not merged or pushed). One session.

**What a player sees** (flag `courier`, on by default; off with `?econ=0` or `?courier=0`; it also needs `services`,
as the depots and drops are services.json's)
- The Jobs app gains an eighth row, **Courier rounds**: "3-5 parcels, any order · any vehicle". Under 15 jobs done the
  row and the screen say "Opens after 15 jobs done: N to go." and offers nothing.
- The **Courier rounds** screen: the rule ("Collect 3-5 parcels at a post office or depot (or the bus parcel counter at
  Kuching Sentral) and hand them over in any order: the GPS leads to the nearest drop left, or pick the next one on the
  job card. RM 3.50 a drop + RM 2.60 a km of the round, paid at each drop; every parcel handed over inside the round's
  time pays a 25 % round bonus. Give up part-way and the drops made stay paid."), then up to three rounds, one from each
  of the three nearest depots within 3 km, with 3, 4 and 5 parcels: "a post office or depot, Jalan Padungan" / "to 3
  drops: a hotel, Jalan Abell · an office, Jalan Bukit Mata Kuching · a block of flats, Jalan Ban Hock" / "3 parcels,
  any order · RM 7.00 a drop · round bonus RM 5.30 inside 10:53 · 670 m away · 4.04 km round" / "RM 21.00 + bonus".
  With `sentral` on, the bus parcel counter at Kuching Sentral is a depot too.
- Taken (any vehicle, or on foot): "Courier round accepted: 3 parcels. Collect them at X." At the depot: "3 parcels
  collected. Hand them over in any order: the GPS leads to the nearest, Y. Round bonus inside 10:53." The HUD's job line
  ends "· 0 of 3 handed over".
- The phone's job card lists the drops: done ones ticked ("✓ a hotel, Jalan Abell"), the next one marked ("Next: the GPS
  leads here"), the others as rows "Go here next": a tap sends the GPS there ("Next drop: X. The GPS leads there.").
- At any drop left (not only the one the GPS leads to): "Parcel 1 of 3 handed over: RM 7.00. 2 left: the GPS leads to
  the nearest, Z." Paid at once (Wallet line "Courier rounds"), the cash sound.
- The last drop: "Round done: 3 parcels, RM 21.00 + RM 5.30 round bonus." (or a smaller bonus with "(late)" or
  "(bumps)"), then the standing line as after any job.
- Given up part-way (the phone's Give up): "Round given up after 1 of 3 drops: the RM 7.00 paid for them is yours, with
  no round bonus. The other parcels go back to the depot." Given up before the pick-up: "Round given up: the parcels go
  back to the depot."
- No company is named anywhere: a depot is "a post office or depot", the Sentral counter "the bus parcel counter", the
  drops by kind and street.

**Rules** (`src/play/courier.ts`, pure; the glue in `Play.ts`; numbers in `economy.json` `courier`, prices
`fares.courier`, the unlock `unlocks.courierJobs`)
- Sources: services.json `courier` places (26 mapped post offices and parcel depots) plus `PARCEL_COUNTERS` (E11b's one
  counter at Kuching Sentral) when `sentral` is on. Drops: `COURIER_TO` = flats, terrace (homes), office, shop, stay
  (hotels), care (clinics), school.
- Offers: the three nearest sources within `nearM` (3 km), one round each, sized `dropsMin`, `dropsMin + 1`, `dropsMax`
  (3, 4, 5). Drops are drawn in a ring `dropMinM`-`dropMaxM` (200-1,200 m) from the depot, at least `spacingM` (200 m)
  apart; the round is planned depot -> nearest drop -> nearest left (straight-line nearest neighbour, then each leg by
  road), every leg at least 80 m, the whole at most `roundMaxM` (7 km); `tries` (8) draws a depot, then it is skipped.
- Fare: `perDrop` x drops + `perKm` x the planned round's paid km (the delivery's long-trip taper), fixed when offered:
  RM 3.50 a drop + RM 2.60 a km. Paid in equal shares at each drop (the last drop takes the rounding).
- The round's time: drops x `tips.par.seconds` (25 s) + trip / `tips.par.metresPerSecond` (7 m/s), from the pick-up.
  The round bonus is `roundBonus` (25 %) of the fare inside it, falling linearly to nothing at twice it, and
  `tips.perCrash` (20 %) of it less for each collision over the whole round. The streak does not raise it (not a tip);
  levels raise the fare as for any kind (`levelOffer`).
- Legs: at the pick-up the GPS goes to the nearest drop (by straight line from the car); after each drop, to the nearest
  left; the job card's "Go here next" overrides it. An arrival at **any** drop left hands its parcel over (the stops are
  snapped to the road once per job).
- **Abandoned part-way** (decided): the drops made stay paid (they were paid as they were made), no bonus; the round
  does not count as a job done, towards the courier level or the 15-job counts; the streak ends, as for any job given up
  with the order aboard; no rating (no passenger rode). Gentle: no fine, no fail screen.
- Unlock: `unlocks.courierJobs` (15 jobs done of any kind), any vehicle or on foot. Not rated (`rated()` excludes it).
- Job kind `courier` (was already in save v2's `JOB_NAMES` and the ledger's `INCOME`, label "Courier rounds"; the
  existing story and envelope rewards that already credited `courier` stay on that line).
- **Save** (decided): no new top-level field. A round in hand saves its `drops` (on the offer), `done` (one flag a drop)
  and `next`; `readJob` reads them strictly: only a courier job may carry them, 1-12 valid sites, a `done` of the wrong
  length reads as none done, all done reads as no job, a bad `next` as the first drop left. Old saves (no courier job)
  load as before (unit-tested).

**Prices: why not the plan's** (`economy.json` `fares.courier`; the plan's table said RM 2.50 a drop + 1.50 a km)
- At 2.50 / 1.50 the sim's rounds paid **1.13 RM a minute, 0.56x** the median of the five (2.0) and 0.63x a delivery:
  a round is a delivery's work three to five times over (three to five stops of 10 s, the legs between) for under half
  the km rate. Tighter geometry (drops nearer the depot and each other) only reached 1.23-1.25.
- Tried (with the 200 / 1,200 / 200 m geometry): 3.00 / 2.60 -> 1.76; 3.50 / 2.40 -> 1.83; 4.00 / 2.20 -> 1.91;
  **3.50 / 2.60 -> 1.90**. Chosen: 3.50 / 2.60, the km rate at the delivery's own 2.60, so a round pays like the
  deliveries it replaces plus the drop money, and the bonus on top.

**Numbers: courier rounds against the other kinds** (`node tools/dev/earn-rate.ts docs/economy/e6/earn-rate.json`, the
`courier` block; day, level 0; each drop a 10 s stop, `DROP_STOP`)

| RM per real minute | rate | vs median of the five (2.0) |
|---|---|---|
| delivery / taxi / e-hail / express / cargo | 1.79 / 2.03 / 2.00 / 2.67 / 1.88 | |
| courier rounds (54 from six old-town and Padungan screens; median approach 1,749 m, round 4.9 km, fare RM 26.40) | **1.90** (best 3.04, worst 1.00; 1.73 after repairs) | 0.95x (1.06x a delivery) |
| 3 / 4 / 5 parcels (18 each) | 1.99 / 1.79 / 1.93 | |
| rounds from the Sentral counter (33, at the counter: no approach) | **2.37** (round 5.95 km, fare RM 28.60) | 1.19x |

- All 54 rounds finished inside the round's time at the sim's pace (the bonus in full).
- Income shares (an hour split evenly between the three source groups, courier rounds one of the deliveries group):
  deliveries, express and courier 36.6 %, fares 31.0 %, cargo 32.4 % (target 35 / 35 / 25); courier 29.9 % of its group.
- Progression (E5a's ladder, a courier round one of each stage's jobs once unlocked): kapcai 144 -> 133 min, taxi
  815 -> 800, pickup 1,569 -> 1,543; earned in hour 1 RM 114 -> 114, hour 5 RM 609 -> 602; the hatchback's net 1.25 ->
  1.35 a minute.
- **Findings for E8:** rounds sit at the median (0.95x) and a little over a delivery (1.06x), so they neither break the
  ladder nor stand out; the round bonus is a quarter on top in the sim, and with crashes or a slow round it falls. From
  the Sentral counter they pay 1.19x (no approach: the counter is where the player starts). The 4-drop round pays least
  (1.79): its drops happen to spread wider. Not tuned further: E8 owns the balance.

**Food-court stack and tapau runner: skipped.** Neither has data to stand on: jobs.json and services.json have no food
courts or hawker centres as places (the food pick-ups are one `food` group, with no food court told apart), and a stack of food orders from one
court needs those courts first. Left for a later session with a data step (a `food_court` group in services.json).

**Tests**
- Unit (`tests/unit/econ-e6a-courier.test.ts`, 11): the sources (26 depots, the counter with `sentral`); no courier
  company in the code's or the data's text (`courier.ts`, `Phone.ts`, `Play.ts`, `economy.json`, `missions.ts`,
  `sites.ts`); pricing against the delivery; real-map offers from the Waterfront (3, 4 and 5 drops, spacing, legs, trip
  cap); **the Done-when**: a three-drop round handed over out of order, paid per drop and its bonus; the bonus late and
  with crashes; abandoned part-way; save (`readJob`, `parseSave2`, old saves, bad `done` / `next`); the unlock; the
  flag; the tuning checks. `economy-sim.test.ts` +2: every screen has rounds, all on time, at least 30 counter rounds;
  the rate within 0.75-1.25x the median, pinned 1.90, counter 2.37. `economy.test.ts`: the section list gains `courier`.
- e2e `tests/e2e/econ-e6a.spec.ts` (desktop, 3): **the Done-when** in a hatchback with 15 jobs done: three offers of
  3 / 4 / 5 parcels, the 3-drop round taken, the pick-up, the third drop picked on the job card and handed over first, a reload
  mid-round (the round, its drops and the next drop survive), the rest handed over, each drop's pay, the round bonus,
  the Wallet line; given up after one drop of four (paid for it, no bonus, not counted); under 15 jobs the block line
  and no offers; `?courier=0` no row.
- e2e `tests/e2e/econ-e6a-touch.spec.ts` (mobile-390, mobile-360): the Jobs row and the Courier rounds screen by taps,
  nothing wider than the phone upright, sideways and at 375x812; the 5-drop round by a tap, collected, the HUD line, no
  overlap; the job card's five drop rows each at least 38 px; drop 4 picked by a tap; no company; no new shader program.
- Screens: `shots/mobile-360-jobs-courier.png` (the Jobs screen, eight rows), `shots/mobile-360-courier.png` (the
  offers), `shots/mobile-360-courier-round.png` (the job card).

**Results** (2026-12-11)
- `npm run typecheck` clean; `npm test` **864/864** (econ-e6a-courier 11/11, economy-sim +2, economy.test's section
  list).
- e2e: **econ-e6a 3/3** (desktop-1920), **econ-e6a-touch 2/2** (mobile-390, mobile-360), each run again after the
  last source change.
- Regressions (the host was busy: three other economy sessions ran their own e2e and benches at the same time, CPU
  about 50 %, 33 node and Edge processes):
  - touch: every `econ-*-touch` spec plus `m7-play-touch`, `touch` and `touch-drive`, mobile-390 and mobile-360:
    **54/54** (19.6 min), and **54/54** again (16.9 min) after the Jobs-screen fix below.
  - desktop: `econ-e0` to `econ-e5b`, `econ-e6a`, `econ-e11a`, `econ-e11b`, `gameplay`, `driving`, `ui`,
    `garage-purchase`, `street-cars`, `m7-play`, `gps`: **76/82** in one run of 1.2 h (E11b's took 27 min). Rerun alone:
    `econ-e3c`, `gps` and `econ-e5b` pass. `econ-e11a`'s queue and kapcai tests (the airport streams in late:
    "Loading the next area…" replaces the toast, or `atKerb` / `ready` time out) and `gameplay`'s "chunks stream in"
    (a real-time 1.7 km walk that overran its 300 s) failed again, and **fail the same way on base `e470a470`** (a
    `git archive` copy run the same way): the host's load, not E6a. After the Jobs-screen fix `econ-e6a` and `ui` ran
    again: 7/7.
  - The pinned levels lists were updated for `courier` before the run (`econ-e3b`'s standing line, `econ-e3b-touch`'s
    standing and profile lines, `econ-e4a`'s `?express=0` and `econ-e4b`'s `?cargo=0` levels).
  - The ui, gps and touch specs rewrote tracked PNGs in `docs/screenshots/`: restored with `git checkout`.
- Bench (desktop, production builds, medium, `drive-bench` A and B, cold and warm, three pairs alternating base / E6a /
  E6a / base / E6a / base, base `e470a470` from `git archive`, port 4180 under the shared `bench.lock`, no other vite
  or Playwright process of this session running; host CPU 11-26 % at each run's start, other sessions idle on the
  bench by the lock but their e2e may have run; `bench/e6a-*.txt`):

  | p95 ms | base 1 | E6a 1 | E6a 2 | base 2 | E6a 3 | base 3 | mean base / E6a |
  |---|---|---|---|---|---|---|---|
  | A stationary cold | 26.1 | 23.0 | 24.2 | 25.8 | 22.6 | 22.6 | 24.8 / 23.3 |
  | B Jalan China lane cold | 26.1 | 24.4 | 23.9 | 24.3 | 24.8 | 23.9 | 24.8 / 24.4 |
  | A warm | 26.8 | 23.3 | 23.4 | 23.3 | 23.7 | 26.4 | 25.5 / 23.5 |
  | B warm | 24.0 | 25.8 | 24.6 | 28.2 | 23.7 | 26.8 | 26.3 / 24.7 |

  E6a is lower in all four columns (-0.4 to -2.0 ms): the means agree, so no flag pairs were run. `play` is 0.02-0.05
  ms a frame in every run of both builds; 263-264 draw calls cold (317-330 warm) in both; 87-88 programs at ready in
  both builds (88 in some runs of each, as E11 saw), no compiles after ready. **No cost found.** (A first bench was
  stopped after one run when the Jobs-screen fix changed the build; its lock was released at once.)
- Bundle: JS index 1,736.67 -> 1,747.13 kB (+10.5 kB; gzip 581.54 -> 584.33, +2.8 kB). No mesh, material or shader
  program: the parcels are phone text and GPS legs.
- The phone check is EP's: no phone in this session.

**Pitfalls**
- The phone's `.ph-body` is a flex column: a card taller than the others (a round's offer, a round's job card) was
  squeezed below its content and its fare line spilled onto the next card. `.ph-offer` (and the job card with drops)
  now has `flex-shrink: 0`; the body scrolls.
- **The Jobs screen was already squeezed** (found here, fixed for E6a): `.ph-body` is a flex column of at most 507 px
  on a 360x800 or 390x844 phone, and when the rows need more, flex shrinks them below their content, so a two-line
  subtitle spills onto the next row. At E11b's seven rows each two-line row was 55 of 59 px (Food delivery's line over
  Taxi fares); with the eighth row 43 of 59. `fits()` does not see it (the body does not scroll, each button's centre is
  itself). With the courier row on, the rows now keep their size (`flex-shrink: 0`), sit a little tighter (padding 4 px,
  gap 3 px) and clamp each subtitle to one line (the full text stays in the DOM): 44 px each, body 491/491, no scroll,
  no overlap (`?courier=0` keeps the old look). No room is left for a ninth row: a finding left in the shared notes for
  E6b, E6c and E7.
- The job card's drop rows first sat in `.ph-btns` (a flex row) and ran 27 px off a 360 px phone: they are a column
  (`.ph-drops`).
- After a move to the depot the world streams for a while: the touch spec's "no new shader program" baseline waits for
  the program count to hold over three 30-frame reads, else a late chunk adds one (seen once on mobile-360).
- The Wallet's session column after a reload counts from the reload: the e2e checks the session column against the
  money paid since then and the all-time column against all of it.
- A new job kind breaks every pinned levels list (`econ-e3b`'s standing line, `econ-e3b-touch`'s profile line, the
  levels lists in `econ-e4a`'s `?express=0` and `econ-e4b`'s `?cargo=0`): updated before the regression run.
- `missions.ts` imports `roundPayout` from `courier.ts`, which imports `missions.ts`: safe only because neither uses the
  other at module top level.

**Left**
- E8: the findings above (rounds 0.95x; the counter 1.19x; the 4-drop round lowest).
- EP: the phone check of the Courier rounds screen and the job card by touch on the real phone (no phone in this
  session).
- The food-court stack and the tapau runner (skipped: no food-court data).
- E13 (regulars) can reuse the courier drops (`COURIER_TO`) and depots.
- The parcels are not drawn (no box in the car or at the door): a visual follow-up.
