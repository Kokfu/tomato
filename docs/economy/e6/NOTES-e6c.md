# E6c notes: the tour guide

E6 runs as parallel sessions: **E6a** (courier rounds), **E6b** (the photo hunt) and **E6c** (the tour guide, this file;
a separate file so the three notes do not conflict).

Branch `claude/econ-e6c-tour-58f4df` (worktree `econ-e6c-tour-58f4df`), from `night/city-realism-2` at `e470a470`
(E11b merged). Status: **DONE** in `3a9e6049` (local; not merged or pushed). One session.

## What a player sees (flag `tour`, on by default; off with `?econ=0` or `?tour=0`)

- The Jobs app has a row **Tours**: "Three landmarks and back · any car", or "· needs a car", or, until it opens,
  "Locked · after 10 passenger rides (3 so far)" / "... a rating of 4.5 ★ (4.2 now)".
- The **Tours** screen: the rule ("A tourist at a hotel near you: three of the town's landmarks, and back to the hotel.
  At each, stop where the GPS ends, in view of it, and stand still 5 s while they take photographs. RM 4.00 a stop,
  RM 4.00 more for all three, and a tip for a smooth ride on time. A stop can be skipped from the job card: it pays
  nothing."), then up to two tours: "a hotel, Jalan Main Bazaar" / "to Textile Museum, Padang Merdeka, St. Joseph's
  Cathedral, and back" / "3 stops in view · RM 4.00 a stop, RM 4.00 for all · 1.07 km away · 4.12 km trip" /
  "up to RM 26.10 + tip". A hotel is named by its category and mapped street only, never by name.
- Taken: "Tour accepted. Collect the tourist at a hotel, Jalan X: then A, B, C, and back." At the hotel: "Tourist
  aboard with their camera. First stop: A. Stop where the GPS ends and stand still 5 s for the photographs." The HUD's
  job line: "Tour: take to A · stop 1 of 3"; the beacon over a tour stop is yellow (the job beacon recoloured, no new
  material).
- At the stop: "In view of A: the tourist takes photographs. Stand still 5 s." then "Photographs taken at A (1 of 3
  stops): RM 4.00. Next: B." The GPS goes on to the next stop; after the third, back to the hotel.
- The job card: "Stop 2 of 3: stop in view of" / B / "RM 10.10 + RM 4.00 a stop (1 of 3 made) + RM 4.00 for all +
  tip", and a third button **Skip this stop** ("No pay for it, and no bonus for all"): "Skipped B: no pay for that
  stop, and no bonus for all 3. Next: C."
- Paid at the hotel: "Tour paid: RM 26.10, 3 of 3 stops, with RM 4.00 for all 3 + RM 7.80 tip. Rating 4.6 ★." (or
  "..., 2 of 3 stops, no bonus ..."). Wallet: "Tours". Profile stats "· 1 tours ·"; a Tour level among the levels.
- Screens: `shots/mobile-360-jobs-tour.png`, `shots/mobile-360-tours.png`, `shots/mobile-360-tour-job.png` (and the
  mobile-390 ones).

## Rules (`src/play/tour.ts`, pure; `tourDesk.ts` the phone's words; numbers in `economy.json` `tour`, prices `fares.tour`, tip `tips.tour`)

- **Hotels**: jobs.json's `stay` places (Overture `hotel lodging guest_house hostel motel resort inn bed_and_breakfast`,
  the group E3a's surge and E11a's transfers use) within `hotelM` 1,500 m of the player, straight line. Never named
  (no hotel name is verified in a photograph of its lot): "a hotel, Jalan X".
- **Sights**: the public landmarks (`isPublicLandmark`) of kinds civic, worship, museum, park, bridge and the public
  monuments (`TOUR_KINDS`), not the streets (Main Bazaar, Carpenter Street, India Street, Jalan Gambier, Jalan Padungan:
  driven along, not looked at from a point) and never a business (malls, markets, the food court). 22 sights, all with
  tour stops; the M5 hero places among them (the Waterfront, Square Tower, the Old Courthouse, Fort Margherita, the Cat
  Statue, the City Mosque, the Floating Mosque, Tua Pek Kong).
- **A tour**: `fares.tour.stops` (3) sights within `sightM` 2,500 m of the hotel, no two within `apartM` 150 m of each
  other (so Square Tower and the Old Courthouse, 117 m apart, are never one tour's two stops), in the order of the
  shortest straight loop (the best of the six orders); at each, the tour stop nearest the way in; the loop's four road
  legs searched; kept when the loop is `tripMin`-`tripMax` 2-9 km. `tries` 4 draws a hotel; a draw whose straight loop
  cannot fit costs no search. Up to `offers` 2 tours a screen, one a hotel, from the nearest hotels drawn among.
- **Back to the hotel**: the drop-off is the hotel the tourist was collected at. (The scope allowed "the hotel or a
  drop-off"; the hotel keeps the loop a loop and the offer one place. A dinner drop-off is a later variant, as the
  wedding shoot below.)
- **The stop** (decided): stand within `reachM` 16 m of the tour stop, slower than `stopSpeed` 0.8 m/s, for
  `stopSeconds` **5 s** of play in a row (the hold is counted in real seconds between the four-a-second job steps, each
  step at most 1 s). Moving or leaving starts the hold again; out of the car nothing is held. 5 s: long enough to be a
  deliberate stop (a car stopped at a light near a stop, still for 5 s, does count, which is harmless), short enough not
  to bore; the par allows `stopSlack` 20 s more a stop for finding the place and pulling in.
- **Skip**: the job card's "Skip this stop" (tour.ts `skipStop`) passes the next stop with no pay. Without it a stop
  that cannot be reached (a closed road in a later night) would hold the tour; with it, the bonus for all three means
  something.
- **Pay** (missions.ts `payout`, the tour's branch): `fares.tour.base` RM 6 + `tour.perKm` RM 1 a km of the loop (the
  long-trip taper above 5 km, as every fare) = the offer's fare; + `fares.tour.perStop` RM 4 a stop made; + `tour.allStops`
  RM 4 when every stop was made; tip `tips.tour` 30 % of all that, falling to nothing between the tour's par and twice
  it, a share less each bump (`tips.perCrash`), raised by the streak as any tip. The par: `parTime(loop)` + 3 x (5 + 20)
  s. The skill level's share goes on the offer's fare (`levelOffer`). Rated (E3b) as any passenger: on time, no bumps
  and no harsh stop (a harsh stop near a tour stop counts, as near a drop-off) raise the rating.
- **Priced against the median** (owner's rule: no kind over 1.5x the median of the five): the plan's first prices
  (RM 12 + 4 a stop, no rate a km) paid **3.0 a minute (1.5x)** with RM 1.5 a km; the base came down to RM 6 and the rate
  a km to RM 1: **2.30 (1.15x)** with all three stops, **1.62 (0.81x)** with one skipped. The stop's price (RM 4) and the
  tip (30 %) are the plan's. 1.15x is kept on purpose: the tour guide is the one kind gated by the rating, and the
  plan's 5-hour rate (3.5-4 a minute) counts on "better offers by rating, cargo, tours".
- **The unlock** (section 3: "4.5 stars after 10 rides, and 5 landmarks photographed"): `unlocks.tourRides` (10) jobs
  of the passenger kinds (taxi, ride, airport, Sentral, tour: `RIDE_JOBS`) and, while `rating` is on,
  `unlocks.tourRating` (4.5). **The photographs are not counted**: E6b's photo hunt is built alongside; whoever merges
  E6b adds `unlocks.tourPhotos` (5) to `tourLock` (tourDesk.ts) once a photo count exists. Any car (`canCarry`, the
  rides' kinds); a kapcai is refused with one line.
- **A tour across a reload** (decided): kept. The job in hand is already saved (save v2 `activeJob`); a tour's offer
  carries its `stops` (three named landmark sites) and the job its `at` (the next stop's index, stops passed) and
  `seen` (stops made). `readJob` reads them strictly: stops only on a tour, one to `fares.tour.stops` of them, each a
  named landmark; on the drop-off leg `at` 0..stops and `seen` 0..`at`, both whole. The hold (`dwell`) is not kept: a
  reload starts it again. **No new save field**; `tour` was already in save v2's `JOB_NAMES` and the ledger's `INCOME`
  (E0 reserved them), so older saves read 0 tours.
- New job kind `tour` ("Tour", skill "Tour"): `JOB_KINDS`, a level, a streak, a stat count, the ledger line "Tours".

## "In view of each": the tour stops (`tools/dev/tour-stops.ts` -> `src/play/tourStops.json`)

- Offline, once (`node tools/dev/tour-stops.ts`; `--check` reports without writing). For each sight, candidates every
  6 m along the drive graph's stopping edges (public carriageways, not service roads or covered ways), not bridge
  decks, motorways or trunk roads, `minView` 20 m to `maxView` 220 m from the landmark's point (`maxViewFar` 450 m for
  `FAR_SIGHTS`: the Astana, Fort Margherita, the DUN, the Darul Hana Bridge, Satok Bridge).
- **Line of sight** (tour.ts `lineClear`): the segment from the stop to the landmark's point crosses no building
  footprint of the chunk files (outer rings, world metres). The landmark's own footprint and its grounds are not in the
  way: a footprint holding the point or within 20 m of it, and the line's last 20 m, are left out. Flat (no heights, no
  trees, no hand-built hero-place kit: M5's kits are not in the chunk footprints), so a low wall counts as a building:
  it errs towards "not in view".
- Scored by the view distance against 70 m (250 m for the far sights), +40 on a primary road, +15 on a secondary; the
  far sights also by the road metres from the old town (1/8 a metre), so they are shown from the town's bank as
  visitors see them: **Fort Margherita from Jalan Main Bazaar at 294 m**, the DUN from Main Bazaar at 335 m, the Astana
  from Jalan Gambier at 405 m, the Darul Hana Bridge from Main Bazaar at 248 m. (Without that, the tool chose kampung
  roads on the north bank, and no tour from an old-town hotel reached them inside 9 km: Fort Margherita never came.)
- Up to 3 stops a sight, 90 m apart, each a point where a GPS route ends (a snap at 160 m returns it within 1.5 m) and
  reachable by road from Jalan Main Bazaar and back. 22 of 22 sights have stops (21 with 3, the Hiang Thian Siang Ti
  Temple 2).
- `tests/unit/econ-e6c-tour.test.ts` checks every stored stop again: distance, the line of sight against the chunk
  footprints, a public sight, a stopping edge, no bridge or trunk road, reachable both ways.
- **E6b's `inView`** (the photo hunt's line-of-sight test against the collision world, at the shutter) could later
  replace the offline footprint check: at the stop, test the view from the car's camera to the landmark when the hold
  starts. Not done here (E6b is built in parallel, and the tour must not duplicate a camera).

## Numbers: tours against the other kinds (`node tools/dev/earn-rate.ts docs/economy/e6/earn-rate-e6c.json`, the `tour` block)

Day, level 0, the starting rating; tours from the hotels near each of the six places, ten seeds each (60 Tours
screens), the approach and the four legs at road-class speeds, each stop held 5 s + 8 s to slow down, pull in and move
off; the simulated player's 25 s a job for menus; a bump every fifth job.

| RM per real minute | rate | vs median of the five (2.0) |
|---|---|---|
| delivery / taxi / e-hail / express / cargo | 1.79 / 2.03 / 2.00 / 2.67 / 1.88 | |
| tours, all three stops (120 tours) | **2.30** (best 4.71, worst 1.09; after repairs 2.10) | 1.15x |
| tours, one stop skipped | **1.62** | 0.81x |

- Medians: the tour's fare RM 11.00 before the stops (RM 27 with them and the bonus), the loop 4.97 km, the approach
  872 m. Fuel RM 0.20 a minute in the hatchback (0.49 km a minute).
- Every screen had tours (60 of 60, two each). The sights on the 120 tours: the City Mosque 32, the Astana 30, Hiang
  Thian Siang Ti 25, the Waterfront 25, the Old Courthouse 23, Padang Merdeka 23, the Cat Statue 21, the DUN 21,
  St. Joseph's 21, Darul Hana 15, the Textile Museum 15, the Chinese History Museum 15, Reservoir Park 14, the Sarawak
  Museum 11, Tua Pek Kong 11, the Floating Mosque 11, St. Thomas' 11, Square Tower 10, the Borneo Cultures Museum 10,
  Fort Margherita 8, Satok Bridge 8. The Orchid Garden (north bank, 640 m from the river) never: its stops are on its
  own bank and its loops run long.
- **Phone cost**: a Tours screen costs 10 route searches (median; at most 30) when it opens, about 0.85 ms each on this
  desktop under Node (so 9 ms, 26 ms at worst; a phone several times that, once a screen, never per frame). Nothing is
  drawn: no mesh, material or shader program (the beacon is recoloured).
- Income shares (an hour split evenly between the three source groups, tours and cargo as the third, "pickup cargo,
  tours, tambang"): deliveries and express 35.2 %, fares 31.8 %, cargo and tours 33.0 % (target 35 / 35 / 25; without
  tours 36.4 / 32.9 / 30.7). Tours are 55 % of the third group's pay a minute.
- Progression (E5a's ladder, a tour as one of each stage's jobs in the hatchback, the unlock not modelled): kapcai
  144 -> 122 min, taxi 815 -> 751, pickup 1,569 -> 1,461; earned in hour 1 RM 114 -> 122, hour 5 RM 609 -> 637.
- **Findings for E8**: tours pay 1.15x with every stop (by choice: the rating gate); the bonus is worth making every
  stop (one skipped 0.81x). The third source group rises from 30.7 % to 33.0 %, further over its 25 % target, and
  progression gets faster (the ladder's tours ignore the unlock, so this overstates the first hours). Not tuned
  further: E8 owns the balance.

## Tests

- Unit (`tests/unit/econ-e6c-tour.test.ts`, 14): every tour stop in view (distance, the footprint line of sight, a
  public sight; no street or business; the hero places in); on a stopping road, no bridge or trunk road, reachable both
  ways; the far sights from the town's bank (Fort Margherita from Jalan Main Bazaar); `lineClear` on boxes; tours on the
  real map (three different landmarks 150 m apart, the loop in range, back to the hotel, never named); the Done-when (a
  tour with three stops paid its fare, every stop, the bonus and the tip); a skipped stop, a bump, a slow tour; the hold
  (moving or leaving restarts it; a fare has no stops); the phone's words and the unlock; the save (a tour kept across a
  reload, eight broken ones refused); save v2, the ledger and old saves; the flag; the tuning checks; route searches a
  screen. `economy-sim.test.ts` +2: tours from every place, the searches; the rate under 1.5x, pinned 2.30 and 1.62
  (+-25 %). `economy.test.ts`: the section list gains `tour`.
- e2e `tests/e2e/econ-e6c.spec.ts` (desktop, 4): the Done-when in the own hatchback on the Waterfront (the Tours row and
  screen, the offers' words and prices, the tourist collected, the job card and its skip button, three stops each held
  in view at the end of the GPS route, paid with the bonus and the tip, the Wallet line); a reload at the second stop
  (the tour back at stop 2 with one made), the second stop skipped from the job card, the third made, paid without the
  bonus; locked (no rides; a low rating) and on foot; `?tour=0`.
- e2e `tests/e2e/econ-e6c-touch.spec.ts` (mobile-390, mobile-360): the Tours row a full-size tap target, the Tours
  screen with nothing wider than the phone upright, sideways and at 375x812, a tour taken by a tap, the HUD clear, the
  job card's "Skip this stop" a full-size target that fits, a stop skipped by a tap and one made, no new shader program
  (by id: the count fell by one as the car crossed the town and a chunk's program was released, so a count alone failed).

## Results (2026-12-11)

- `npx tsc --noEmit` clean; `npm test` **867 of 867** (the 14 new tests and the 2 sim tests among them).
- e2e (one run, after the line-ending repair below): `econ-e6c.spec.ts` desktop 4 of 4; touch, every `*-touch.spec.ts`
  and `touch.spec.ts` on mobile-390 and mobile-360: **64 of 64** (25.6 min), `econ-e6c-touch` among them.
- Desktop regressions (econ-e0, e1a, e1b, e2a, e2b, e3a, e3b, e3c, e4a, e4b, e5a, e5b, e11a, e11b, e6c, gameplay, driving,
  ui, garage-purchase, street-cars, m7-play, gps; desktop-1920): **79 of 83** in 1.2 h on a busy host (E6b's and E7's
  e2e runs in Edge alongside, CPU 70-100 %). The four, rerun alone: `gps.spec.ts:85` and `m7-play.spec.ts:56` (an ambient
  car's halt after a bump) **passed**; `econ-e11a.spec.ts:27` (the queue head's 60 s timer read 1 s late, then on the
  rerun the "Loading the next area" toast in place of the queue toast) and `gameplay.spec.ts:234` (the 1.7 km run for
  chunk streaming, timed for 60 fps, past its 300 s) failed again, and **failed the same way on the base `e470a470`**
  (its `git archive`, same host, run straight after): load, not the tour. Neither touches a tour (no Tours screen, no
  tour job, nothing of the flag runs per frame without them).
- Bench (desktop, production builds, medium, `drive-bench` A and B, cold and warm, three pairs alternating base / E6c /
  E6c / base / E6c / base, base `e470a470` from `git archive`, port 4182, under `bench.lock`; `bench/e6c-*.txt`).
  **The host was busy throughout** (E6b's and E7's e2e in Edge; CPU 89 % at the start and 91 % at the end; an hour's
  wait for a quiet spell saw 35-100 %), so p95 is 80-350 ms where a quiet host gives 25-35:

  | p95 ms | base 1 | E6c 1 | E6c 2 | base 2 | E6c 3 | base 3 | mean base / E6c |
  |---|---|---|---|---|---|---|---|
  | A stationary cold | 123.5 | 87.7 | 108.2 | 90.0 | 118.9 | 98.2 | 103.9 / 104.9 |
  | B Jalan China lane cold | 92.4 | 166.7 | 163.8 | 181.6 | 137.2 | 109.4 | 127.8 / 155.9 |
  | A warm | 78.5 | 345.7 | 115.1 | 154.5 | 120.1 | 126.8 | 119.9 / 193.6 |
  | B warm | 88.7 | 144.9 | 132.6 | 145.5 | 145.8 | 124.2 | 119.5 / 141.1 |

  The means disagree (E6c higher, by far more than any change could explain: one 345.7), so flag pairs on the E6c build
  followed, off / on / on / off / on / off (`?tour=0`, `bench/e6c-flag-*.txt`, CPU per run in `bench/load-flags.txt`,
  45-100 %):

  | p95 ms, E6c build | off 1 | on 1 | on 2 | off 2 | on 3 | off 3 | mean off / on |
  |---|---|---|---|---|---|---|---|
  | A cold | 98.9 | 153.5 | 81.2 | 112.9 | 103.6 | 135.8 | 115.9 / 112.8 |
  | B cold | 91.1 | 121.1 | 87.0 | 85.5 | 84.4 | 142.1 | 106.2 / 97.5 |
  | A warm | 90.7 | 126.8 | 107.4 | 142.7 | 83.8 | 125.8 | 119.7 / 106.0 |
  | B warm | 93.6 | 114.9 | 79.6 | 114.5 | 103.3 | 91.1 | 99.7 / 99.3 |

  With the flag on, p95 is level or lower in all four columns. Draw calls 261-264 cold (317-330 warm) and 87-88 programs
  at ready in every run of both builds and both flag states, no compiles after ready. `play` is 0.04-0.64 ms a frame in
  every run but one: flag on 1, A cold, 3.94, from one 783 ms frame with 307 ms in `play` at 100 % CPU; the other five
  runs with tours on (E6c 1-3, on 2-3) are 0.35-0.51 there, and no tour code runs without a Tours screen open or a
  tour in hand (the bench has neither): read as the host's stall landing in `play`. **No cost found**, but this
  bench cannot resolve 1 ms; a rerun on a quiet host is owed (with the EP phone check).
- Bundle: `index` 1,736,676 -> 1,747,931 bytes (+11.3 kB: tour.ts, tourDesk.ts, the 22 sights' stops); the chunk worker
  +8 bytes (hash names).

## Pitfalls

- Python on Windows writes `\r\n` in text mode: three `open(p, 'w')` edits turned Play.ts, missions.ts, Phone.ts,
  economy.json and four more LF files into CRLF (a 6,000-line diff). Found by `git diff --stat`; the regression run then
  under way had to be stopped (rewriting source under a running e2e), the files written back as LF, and the run
  started again. Use the Edit tool, or `open(p, 'wb')` with bytes.
- `TaskStop` on a backgrounded Playwright run left its Playwright and Vite processes running (the memory's "vite
  survives TaskStop"): found by command line and stopped by PID tree.
- A tour stop is reached by holding still, not by arriving: `stepJob` hands a tour on its way to `stepTourStop` before
  the arrival test, so the stops never go through `arrive()` (which pays at the drop-off). `goalOf` gives the next stop,
  so the GPS, the beacon and E3b's harsh-stop watch follow the stops with no change of their own.
- The far sights' first stops chosen by view distance alone were on the north bank (kampung roads): every loop from the
  old town then crossed the river twice and broke the 9 km cap. Scored by road metres from the old town, they moved to
  Main Bazaar and Jalan Gambier.
- `savedSite` (readJob) adds `street: undefined` to a site: compare a read-back tour's stops through JSON.

## Left

- E6b's merge: count the photographs in the unlock (`tourPhotos`, 5) in `tourLock`; consider E6b's `inView` at the stop
  instead of the offline check.
- E8: the findings above (tours 1.15x; the third source group over its target; progression faster with tours).
- Idea 13, the pre-wedding shoot, as a tour variant (a couple and a photographer, three photo spots, a golden-light
  bonus): the tour's stops, hold and skip carry over; it needs E6b's camera for the framing.
- A dinner drop-off (a restaurant near the last stop) in place of the hotel, as a variant.
- EP: the phone check of the Tours screen and a tour by touch on the real phone (no phone in this session).
