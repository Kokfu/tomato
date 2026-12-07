# E3 notes: e-hailing with surge, and the rating

E3 runs as three sessions: **E3a** (rides and surge, the long-trip taper, `earn-rate.ts` at road-class speeds), **E3b**
(the star rating, skill levels and streaks) and **E3c** (hot spots). All three are DONE, and with them E3.

## E3a: rides and surge

Branch `claude/econ-e3a-rides-50b30a` (worktree `econ-e3a-rides-50b30a`), from `night/city-realism-2` at `87e9d8b`.
Status: **DONE** at `03f2436` (local; not merged or pushed). One session.

**What a player sees** (flag `ride`, on by default; off with `?econ=0` or `?ride=0`)
- The phone's Jobs tile says "Delivery, rides, taxi"; the Jobs app has a third row, **E-hail rides**: "Any car · surge
  x1.9 · rain, night now" (or "Any car · no surge just now"). On foot it says "Rides are driven in a car: get into one
  first (your own, one on hire or one borrowed)" and the rides screen offers "Walk to my vehicle"; on a kapcai "Rides
  need a car: a kapcai has no room for a passenger and their bags."
- The rides screen: a note on the surge now, then up to three offers (near and short, middling, far and long) from
  mapped places (hotels, shops, restaurants, offices, clinics, places to visit, public landmarks) to mapped places. Each
  offer says its surge before it is taken: "Surge x1.9 · rain, night · 640 m away · 2.8 km trip", "RM 15.20 + tip"
  (or "No surge · ...").
- A ride is taken in any car the player has (own hatch, saloon or SUV, any of them on hire or borrowed, a hired pickup
  or taxi; not the kapcai, not on foot), both stops need it ("The passenger rides in a car: bring a car here."). The
  toasts and the job card read as a taxi fare's ("Collect the passenger", "Drive the passenger to"); the card's pay line
  adds "· surge x1.9"; the HUD says "E-hail ride: collect at ...". Paid: "Ride paid: RM 15.20 (surge x1.9) + RM 2.30 tip".
- Fare: RM 3.50 + 2.80 a km (`fares.ride`) times the surge, to ten sen; tip up to 15 % of that on the taxi's par and
  collision rules. Wallet: "E-hail rides". The surge is fixed on the offer: a change of weather or hour afterwards does
  not change the fare.
- **Surge** (`economy.json` `surge`, `src/play/rides.ts`): rain 1 + 0.6 x its strength (nothing below 0.1); the night
  (20:00-06:00) x1.2, or the rush (07:00-09:00, 17:00-19:00) x1.3; a pick-up within 150 m of a hotel (jobs.json `stay`,
  279) or a shopping mall (services.json `mall`, 42) x1.15 ("near a hotel" / "near a mall"); multiplied, held to
  x1.0-x2.0 in 0.05 steps; a ride of 2 km of road or less while it rains at most **x1.4** (owner). Examples: full rain at
  night x1.9 (x2.0 near a mall; x1.4 if short); `?time=evening` (17:36) x1.3; a dry day x1.0 (x1.15 by a hotel).
- **The long-trip taper** (every kind, with the economy on): above 5 km of trip each kilometre is paid at two thirds of
  the rate (`fares.taper`). Offers today rarely pass 5 km (the longest band is 1.2-3.2 km in a straight line); it matters
  for E11's airport and Sentral trips. `?econ=0` keeps night 2's fares.

**Changed**
- `src/play/rides.ts` (new, pure): `RIDE_KINDS` / `canCarry`, `rainFactor`, `isNight` / `isRush` / `inHours`, `surgeFor`
  (factor, why, capped), `surgeLabel` / `surgeText`, `nearPlace`, `rideFare`, `surgeOffer`, `expectedSurge` (the sim's
  surge over a game day: hours weighted by real time, rain 22 % of play at 0.8, the `Showers` weather).
- `src/play/missions.ts`: `JobKind` gains `ride` (`JOB_KINDS`); `FROM` / `TO` for rides; `paidKm` (the taper) in
  `fareFor(kind, trip, taper = true)`; `OfferOptions.taper`; `Offer.surge` / `surgeWhy`; `readJob` keeps a ride's surge
  (1 to the cap, only on a ride; a ride with a middle stop, starter or soup is refused; an older ride without a surge
  reads as x1).
- `src/play/economy.json` + `economy.ts`: `fares.taper`, `tips.ride`, the `surge` hours, `rainFrom`, `rainShortCap`,
  `shortKm`, `nearM`, `step`; checks that the short-ride cap is under the max and the rush hours are in order.
- `src/play/services.ts`, `tools/generate-world/services.ts`, `public/data/kuching/services.json`: the `mall` group (not in
  `FINDABLE`: no minimap icon, not in "Find the nearest..."). 982 places (940 before, unchanged), 25.5 kB.
- `src/play/Play.ts`: the `ride` flag; ride offers surged at the moment they are made (services.json loaded first, for
  the malls); no starter round for rides; accept / arrival need a car; the toasts, the job card, the stats line ("n
  rides"), `status().ride` (block, surge now, short cap).
- `src/ui/Phone.ts`: the E-hail rides row, screen, surge note, "Walk to my vehicle"; the Jobs tile's text; back / refresh
  for the new screen.
- `tools/dev/earn-rate.ts`: road-class speeds (`ROAD_SPEED`: 0.6 x the route driver's speeds by class), timed offers,
  rides at their expected surge, `incomeShares`, `longTrip` (Waterfront to the airport); `earn-rate.json` here.
- Tests: `tests/unit/econ-e3a-rides.test.ts` (11), `tests/unit/economy-sim.test.ts` (+5), `play-services.test.ts`
  (982 places, 42 malls, not findable); `tests/e2e/econ-e3a.spec.ts` (3, desktop), `tests/e2e/econ-e3a-touch.spec.ts`
  (2, mobile-390 / mobile-360), `tests/e2e/econ-e3a-helpers.ts`.
- Docs: `docs/FLAGS.md` (`ride`), `docs/LIMITATIONS.md` (rides and the surge), `PLAN_ECONOMY.md` (E3a row, decision log).

**The simulated player** (`node tools/dev/earn-rate.ts`, `earn-rate.json`; three seeds at six places, 45-46 offers a kind)

| kind | RM a minute | best / worst offer | median fare | median approach / trip | m/s driven | surge (median expected) |
|---|---|---|---|---|---|---|
| delivery | 1.78 | 3.18 / 1.31 | 7.30 | 958 / 1,663 m | 8.37 | |
| taxi | 2.02 | 3.22 / 1.23 | 9.40 | 870 / 1,694 m | 8.20 | |
| ride | 2.00 | 4.92 / 1.38 | 11.60 | 1,233 / 1,889 m | 8.23 | x1.31 |

- Road-class speeds: the old-town samples average 8.2-8.4 m/s, so E0's 8 m/s curve and its bands hold (deliveries
  1.70 -> 1.78, fares 1.98 -> 2.02 against E2b's flat-speed numbers).
- Income at equal time on the two sources of section 3 (deliveries; e-hail and taxi fares half each): **deliveries 47 %,
  fares 53 % (ride 26.4, taxi 26.6)**: the plan's 35 % : 35 % is 50 : 50 of these two, inside ±25 %.
- No kind above 1.5x the median (2.00): the highest is the taxi at 1.01x. Short rides (2 km or less, 27 of them) at the
  x1.4 cap: RM 2.24 a minute, 1.12x (x1.6 would be 2.56, 1.28x; x2.0 3.20, 1.6x).
- Long trip, Waterfront to the airport (9.39 km at 11.1 m/s, the median approach): a taxi fare RM 2.66 a minute untapered
  (1.32x the town taxi), **2.30 tapered** (1.14x); a ride without surge 2.06 -> 1.78.
- Sinks unchanged from E2b: fuel 10.6 % (hatch, deliveries) / 10.2 % (taxi); workshop repairs 27 % / 23 % at a crash in
  five jobs (left for E8).

**Checks**
- `npm run typecheck` clean; `npm test` 599/599 (11 new in `econ-e3a-rides`, 5 new in `economy-sim`).
- e2e `econ-e3a` 3/3 (desktop-1920): rain and night offers above x1.5 (short ones at x1.4), a ride paid fare x surge +
  15 % tip after the weather and hour changed, Wallet "E-hail rides"; a dry day x1.0 / x1.15; a bump on the drop-off leg
  costs the tip's share and dents the car; on foot and on a hired kapcai refused, a hired taxi rides, a ride survives a
  reload with its surge; `?ride=0`. `econ-e3a-touch` 2/2 on mobile-390 and mobile-360 (three job rows fit, offers 38 px+,
  nothing wider than the phone, no HUD overlap, a ride by taps; the upright home with job card + hire card fits at
  360x800, 390x844, 375x812; no shader program added by the phone, offers, job card or HUD).
- Regressions (desktop-1920 and mobile-390): `econ-e0/e1a/e1b/e2a/e2b` (+ touch), `street-cars`, `garage-purchase`,
  `m7-play` (+ touch): 36/36. After the review fixes: `econ-e3a`, `econ-e3a-touch`, `econ-e0`, `m7-play` again (see
  the Status row). No full e2e run. No phone (EP's).
- e2e fixes on the way: at the wheel the world streams round the vehicle, so `finishStage` moves the car first (E2b's
  `carTo`) instead of `finishJob`'s walker `loadAt` (timed out on far pick-ups); `setRain('on', 0.6)` keeps building
  towards full, so the hired-taxi check reads "x1.\d+ · rain", not x1.35; the own hatch in use is not in `play.parked`
  (`standByCar`, not `standBy({owned})`); a drive across town can free a district's program, so the touch spec checks
  the program count exactly after the phone work and "not more" after the drive.

**Performance** (desktop, production builds, medium, `drive-bench` scenarios A and B cold, two pairs alternating, base
`87e9d8b` from `git archive` (its `src` and `public` equal E2b's `4a07222`); `bench/*.txt`):

| p95 ms | base 1 | E3a 1 | base 2 | E3a 2 |
|---|---|---|---|---|
| A stationary | 33.0 | 26.0 | 30.5 | 31.9 |
| B Jalan China lane | 27.9 | 35.5 | 33.9 | 30.2 |

No measurable cost (medians: A 31.8 base / 29.0 E3a, B 30.9 / 32.9; the runs swing 6-8 ms either way). 87 shader
programs, 259 draw calls and no compiles in every run (the rides screen and the surge are DOM and numbers). Bundle: JS
+5.4 kB (+1.9 kB gzipped), CSS unchanged; services.json +3.1 kB (the malls). The bench builds came before the review
fixes below (profile counts, a retry guard and a phone condition: no drawing).

**Review** (one subagent read the diff; no important bugs). Fixed: rides did not count for the "City regular" finish,
the profile's `completed` (reputation) or the first-job hint (`profile.ts`, `Play.ts`); the rides screen fetched
services.json again at once after a failure (now behind `SERVICES_RETRY` like the other callers); "Walk to my vehicle"
showed on foot when the player's vehicle is a kapcai (now `status().ride.toCar`). Left: the surged fare is rounded twice
(the 10-sen base fare, then x surge), so it can be 10 sen off (base x surge) at some values, as the tests' own rule
does; a ride saved earlier still runs and pays under `?ride=0` (the stats line then hides the ride count).

**For E3b** (the star rating, skill levels, streaks; done in E3b, below)
- The rating is untouched by rides: `Play.stepJob` changes `book.rating` only for taxi fares with a named passenger
  (`offer.passenger`, +-0.1). E3b should make every passenger job (taxi and ride) move it: on time, no collision
  (`job.crashes`, counted on the drop-off leg), and "no harsh braking at the drop-off" (needs a braking measure; none
  exists yet).
- "Below 4.0: short offers only": `makeOffers` makes three bands (`BANDS`); a low rating can drop the second and third.
  "Longer and surge-boosted offers" by rating: the surge is in `surgeOffer`; a rating gate could hold it at x1.0 below a
  threshold. "Preferring nearer pick-ups as the rating grows" is in the plan's E3 text too.
- Skill levels: `book.jobs` counts per kind exist (save v2 `jobs.ride` already counted); a clean-job count per kind needs
  a new save field (v2 drops unknown fields, so add it to `parseSave2`). +4 % a level, at most +20 %, multiplies the
  fare in `payout` or at the offer; count it in `earningRate` (the sim) as the plan asks.
- Streaks: three on-time jobs in a row, the fourth tip +20 %; a collision ends it. `payout` has the tip.
- E3's Done-when left for E3b: "a collision on the way lowers the rating; a 3.9-star player gets only short offers".
- Keep the surge inside x2 with levels on top (levels multiply pay, not the surge: say so in the offer).

**For E3c** (hot spots; see also E3b's "For E3c" below)
- Bus stops: not in any data file yet. Add a group (OSM `highway=bus_stop`, `public_transport=platform`) to
  `services.json` the way E3a added `mall` (`tools/generate-world/services.ts` rules, not `FINDABLE`), generated from
  the merge-all worktree's `data-src` (`.claude/worktrees/merge-all-d96a07/data-src`; the main checkout's is pre-S2 and
  gives 599 places, not 940). Check the old places stay the same (E3a compared every old place).
- Downpour pick-ups: rain above 0.5; trips 0.5-2 km, which the x1.4 short-ride cap already covers (`surgeFor` caps any
  ride of `shortKm` or less in the rain). Not the kapcai (`canCarry` already says so).
- Mall closing at 22:00: the malls are `services.json` `mall` (42). A burst lives in real seconds (2 minutes), never a
  standing surge; the plan's closing x1.25 must stack inside `surge.max` (add it to `surgeFor`'s product, behind the
  cap). The cinemas (3 OSM `amenity=cinema`) are not in a data file.
- The world's hour: `host.world.hour`; the clock's `clockListeners` fire on the hour (IDEAS idea 5).
- Rides are offered by `Play.offers('ride')`; a burst could add offers to `offersShown` with its own pick-up.

**Pitfalls**
- Saving a source file while an e2e spec runs reloads the page (Vite): the first run of `econ-e3a` failed in `loadAt`
  with `__k3d` undefined after an edit to `missions.ts`.
- A function passed to `k3d()` is sent as text: a test's constants (`DAY_HOUR`) are not defined in the page.
- 1.15 / 0.05 is 22.999...: `surgeFor` rounds with a 1e-9 nudge; at 0.1 steps x1.15 showed as x1.1.
- `src/play/Play.ts`, `src/ui/Phone.ts` and `missions.ts` hold UTF-8 (·, …): a Python rewrite must open them with
  `encoding='utf-8'` (the default cp1252 fails on them). `tools/generate-world/services.ts` and `docs/LIMITATIONS.md`
  are CRLF.
- `node tools/generate-world/build-services.ts` reads `data-src/osm` and `data-src/overture` (the junctions): point them
  at the merge-all worktree only while generating, then back at the main checkout for the landmark unit tests.

## E3b: the rating, skill levels and streaks

Branch `claude/econ-e3b-rating-182db5` (worktree `econ-e3b-rating-182db5`), from `night/city-realism-2` at `0263062`.
Status: **DONE** at `e49fe4d` (local; not merged or pushed). One session.

**What a player sees** (flag `rating`, on by default; off with `?econ=0` or `?rating=0`, which is E3a's game)
- **The passenger rating** (1-5 stars, 4.5 to start) moves after every taxi fare and e-hail ride (the shared taxi and
  the starter too; deliveries are not rated): +0.05 for a clean job (on time, no collision on the drop-off leg, no harsh
  stop), -0.1 late, -0.2 for each collision (up to three), -0.1 for a harsh stop. The paid toast says it: "Ride paid: RM
  16.40 (surge x1.9, level +8 %) + RM 2.90 tip (streak +20 %). Rating 4.5 ★ · Ride level 2: +8 % pay." A bad one: "Rating
  4.3 ★ (a bump)". Crossing 4.0: "short offers only until 4.0" / "longer offers again".
- **The harsh stop**: braking at 7 m/s^2 or more from 10 m/s (36 km/h) within 30 m of the drop-off, looked at every frame
  over windows of 0.2 s or more (`Play.watchBrake`, `rating.ts` `harshBrake`), so a slow frame rate does not hide it; a jump further than the speed explains (a placed car, a reload) and the second
  after a collision do not count. Toast at once: "Harsh stop: the passenger noticed. Slow down earlier for a gentle
  stop." It costs the rating, not the tip, the level or the streak. The keyboard brake is all or nothing (about 11
  m/s^2), so the speed it starts from decides: a stamp from 50 km/h at the door counts, an ordinary stop from 30 km/h
  does not.
- **Giving up** a job with the passenger or order aboard ends the streak, and a passenger rates it as a late ride
  ("The passenger got out early: rating 4.2 ★"). Before the pick-up it is free.
- **What the rating changes** (taxi fares and rides only): below 4.0 one short offer (the short band's trip), its pick-up
  250-700 m off, and a ride's surge held to x1.2; the taxi and ride screens say "Rating 3.9 ★: short offers only, surge
  at most x1.2, until 4.0. On time, no bumps and a gentle stop raise it." From 4.5 up the pick-ups come nearer (each band's
  reach falls linearly to 70 % at 5.0; where nothing is that near, the full reach): "Rating 4.9 ★: pick-ups nearer to
  you." The ride row's surge ("Any car · surge x1.2 ...") follows the cap. The stars are shown rounded down to a tenth
  (3.96 reads 3.9).
- **Skill levels**: a level for every 10 clean jobs of a kind (on time, no collision), +4 % on that kind's fares, up to
  level 5 (+20 %). Applied when the offer is made, after the surge (never part of it); the offer says "Level 2: +8 % pay,
  not part of the surge" (or "Level 2: +8 % pay" without a surge). The once-a-day starter is not levelled. The job card's
  pay line is unchanged (the upright phone home has about 12 px to spare).
- **The streak**: after three clean jobs in a row, every further clean job's tip is +20 % (the 4th, 5th, ...); a late job
  or a collision ends it. Any kind counts.
- **On the phone**: the Jobs screen has a standing line under the job rows: "Passenger rating 4.5 ★ · Levels: delivery 1
  (+4 %), taxi 0, ride 2 (+8 %) · Streak 2 of 3" (or "Streak 4: clean jobs tip +20 %"); the profile (Activities, Player
  profile) the rating and "Delivery level 3 (+12 % pay), 9 clean to the next · ...". Nothing new on the home screen.

**Changed**
- `src/play/rating.ts` (new, pure): `rated`, `isClean`, `ratingChange` / `nextRating`, `starsText`, `shortOnly`,
  `lowNear`, `surgeCap`, `nearFactor`, `harshBrake`, `levelOf` / `levelBonus` / `toNextLevel` / `levelOffer`,
  `bonusText`, `streakBonus` / `nextStreak`.
- `src/play/economy.json` + `economy.ts`: `rating` grows `lowNearMin`, `lowNearMax`, `lowSurgeCap`, `nearFrom`,
  `nearAtMax`, `clean`, `late`, `perCrash`, `harshStop`, `harshBrake`, `harshFrom`, `harshM`; a new section `skill`
  (`jobsPerLevel`, `perLevel`, `maxLevel`, `streakJobs`, `streakTip`); checks on their order and that levels add at most
  half the pay.
- `src/play/missions.ts`: `Offer.level`, `Job.harsh`, `Payout.streak`; `payout(job, streak)` / `arrive(job, streak)`
  raise a clean job's tip after a streak; `OfferOptions.rating` (the low band and its far pick-ups, the near factor);
  `readJob` keeps a level (1 to the top, never on a starter) and a harsh stop on the drop-off leg.
- `src/play/rides.ts`: `SurgeAt.cap`, `surgeOffer(..., cap)`, `expectedSurge(..., cap)`.
- `src/play/save2.ts`: `clean` (by kind, never above the jobs done) and `streak`; a save without `clean` (E3a and older,
  and v1's migration) counts its jobs as clean.
- `src/flags.ts`: `rating` (an economy system). `src/play/Play.ts`: rating to the offers, the surge cap, levels on the
  offers, the harsh-stop sampler `watchBrake` (every frame, 0.2 s windows), `score` (rating, clean count, streak, toast), `standingView`;
  E3a's named-passenger rule kept for `?rating=0`. `src/ui/Phone.ts`: `PhoneStatus.standing`, `#ph-standing`,
  `#ph-rating`, `#ph-levels`.
- `tools/dev/earn-rate.ts`: `sampleOffers(rating)`, `earningRate(..., { level, streak })` (streak on by default),
  `bestOfScreens`, a `rating` block in the output; `earn-rate.json` here.
- Tests: `tests/unit/econ-e3b-rating.test.ts` (13), `economy-sim.test.ts` (+5), `economy.test.ts` (the `skill`
  section); `tests/e2e/econ-e3b.spec.ts` (3, desktop), `econ-e3b-touch.spec.ts` (2, mobile-390 / mobile-360),
  `econ-e3b-helpers.ts` (`save2At`, `levelledRide`, `shownAt`, `standing`, `harshStop`).
- Docs: `docs/FLAGS.md` (`rating`), `docs/LIMITATIONS.md`, `PLAN_ECONOMY.md` (E3b row, decision log).

**The simulated player** (`node tools/dev/earn-rate.ts`, `earn-rate.json`; RM a real minute)

| | delivery | taxi | ride | income delivery : fares |
|---|---|---|---|---|
| E3a (no streak) | 1.78 | 2.02 | 2.00 | 47 : 53 |
| E3b, level 0, 4.5 stars, streak counted (the tests' player) | 1.79 | 2.03 | 2.00 | **47 : 53** (ride 26.3, taxi 26.7) |
| level 5 (+20 %) | 2.15 | 2.44 | 2.40 | |
| level 5, 5 stars (deliveries unrated) | 2.15 | 2.61 | 2.58 | 45.3 : 54.7 |

- Section 3's 35 % : 35 % is 50 : 50 of these two sources: 47 : 53 inside ±25 % (and 45 : 55 at the top). No kind above
  1.5x the median at any level.
- The streak adds about 0.5 % (one job in five has the bigger tip for a player who crashes once in five jobs).
- **The rating** (taxi / ride, the player who takes the best offer of each phone screen, `bestOfScreens`): 3.9 stars
  **1.95 / 1.84**, 4.5 stars 2.22 / 2.24, 5 stars 2.70 / 2.44. Taking every offer: 1.95 / 1.84, 2.03 / 2.00, 2.18 / 2.15.
  Median ride approach 1,233 m at 4.5, 832 m at 5.0. At 3.9 the ride surge's median is x1.18 (x1.31 at 4.5).
- Why the far pick-ups below 4.0 (decision log): with the short band alone at its usual reach, a 3.9-star player earned
  2.39 / 2.14, more than at 4.5 (the long band's unpaid approach costs more than its trip earns), so "short offers only"
  cost nothing.
- The curve: a player with every kind at level 5 and 5 stars stays under 5 hours' RM 3.5-4 (the best is 2.61 a minute;
  cargo, tours and the airport are the rest of the climb). A player crashing once in five jobs stays at 4.5 stars.
- Sinks unchanged: fuel 10.5 % / 10.2 %, repairs 26.8 % / 23.2 % at a crash in five jobs (E8).

**Checks**
- `npm run typecheck` clean; `npm test` 617/617 (13 new in `econ-e3b-rating`, 5 new in `economy-sim`).
- e2e `econ-e3b` 3/3 (desktop-1920): rides at level 1 priced fare x surge x 1.04 and labelled "not part of the surge",
  the streak's tip x1.2 after three clean jobs, level 2 reached (toast) and its +8 % on the next offers, a bump lowering
  the rating 4.55 -> 4.35 and ending the streak, the standing line after a reload, giving up after the pick-up
  4.35 -> 4.25; 3.95 stars: one ride, a short trip,
  surge x1.2 in rain at night, the note; a clean ride brings 4.0 and the long offers back at full surge; a real harsh
  stop (50 km/h, brake held, 30 m short) flags the job and costs 0.1 without touching the tip; `?rating=0`.
  `econ-e3b-touch` 2/2 on mobile-390 and mobile-360 (the standing line with three job rows fits, the 3.9 note and the
  levelled offer fit, a ride by taps, no HUD overlap, no shader program added; a levelled ride in a hired taxi: the
  upright home fits at 360x800, 390x844 and 375x812; the profile's levels).
- Regressions (desktop-1920 unless said): an accidental full desktop run (see Pitfalls) got through 148 of 207 tests,
  147 passed (the failure was econ-e3b's harsh stop, fixed by `watchBrake`); then `econ-e3b` x3 (9/9), `m7-play`,
  `street-cars`, `garage-purchase`, `econ-e3b` 11/11; on mobile-390 `econ-e3b/e3a/e2b/e2a/e1b/e0-touch`, `m7-play-touch`
  12/12; on mobile-360 `econ-e3b-touch`, `econ-e3a-touch` 4/4. After the review fixes: `econ-e3b` + `econ-e3a` 6/6,
  `econ-e3b-touch` 4/4 (both sizes); unit 617/617. No phone (EP's).

**Performance** (desktop, production builds, medium, `drive-bench` A and B cold, two pairs alternating, base `0263062`
from `git archive`; `bench/e3b-*.txt`):

| p95 ms | base 1 | E3b 1 | base 2 | E3b 2 |
|---|---|---|---|---|
| A stationary | 27.3 | 27.6 | 28.8 | 26.8 |
| B Jalan China lane | 27.8 | 28.8 | 27.4 | 27.5 |

No measurable cost (medians A 28.1 / 27.2, B 27.6 / 28.2; within 1 ms either way). 87 shader programs, 258-260 draw
calls and no compiles in every run: the rating is numbers and DOM, and `watchBrake` a few multiplications a frame on a
passenger's drop-off leg. Bundle: JS +6.9 kB (+2.3 kB gzipped). The bench builds came before the review fixes below
(a threshold, a give-up rule and an offer fallback: no per-frame work).

**Review** (one subagent read the diff). Fixed: (1) the "nearer pick-up" fallback of the low band applied to every band,
so with `?rating=0`, `?econ=0` and for deliveries a sparse place's empty middle or long band would have got an offer it
did not have before (now only the low rating's ring falls back; unit-tested); (2) the keyboard brake (all or nothing,
about 11 m/s^2) made nearly every keyboard stop at the marker harsh from 6 m/s, so the threshold is now 10 m/s; (3)
giving up with the passenger aboard escaped the rating and kept the streak (now rated late; e2e-checked). Left as
designed: a harsh stop does not cost the level or the streak (deliveries cannot be measured for it); a collision on the
way to the pick-up or with no job does not end the streak.

**For E3c** (hot spots)
- E3a's "For E3c" above still holds. New since: a burst's ride offers must go through the same rating gate (below 4.0
  only short trips, pick-ups `lowNear`, surge `surgeCap`) and `levelOffer`; build them with `makeOffers`' `rating` or
  check them against `shortOnly` before they are shown. The mall-closing x1.25 must still stack inside `surgeCap(rating)`,
  which is now `surgeFor`'s `cap`.
- A burst's offers are rides: they count for the ride level and the streak by themselves (`Play.score`).

**Pitfalls**
- `fits()` (econ-helpers) wants every id to be a tappable button: a note (`#ph-standing`, `#ph-rating`) fails it; check
  notes with `toBeInViewport()` and let `fits` check the buttons and the scroll.
- `parseSave2`'s keys must come in `freshSave2`'s order (economy.test compares `Object.keys`).
- A junction made from Git Bash with `cmd //c mklink /J` pointed at a malformed `\C:\...` target (three.js not found in
  `c1-flag` and the landmark tests): make junctions with PowerShell's `New-Item -ItemType Junction`.
- A test function passed to `k3d()` returns `any`: type the helper's promise (`shownAt(): Promise<OfferAt[]>`) or the
  spec fails typecheck with an implicit any.
- **Playwright's file filters are regexes on the full path**: in this worktree (`econ-e3b-rating-...`) the filter
  `econ-e3b` matched every spec and ran the whole desktop suite (148 of 207 ran in 30 min before it was stopped; 147
  passed). Give specs as `tests/e2e/<name>.spec.ts`.
- The first harsh-stop sampler ran with `stepJob` (every 15 frames): under the full suite's load the test's stop (a car
  placed at rest, then given 10 m/s) fell between two samples that both read zero, and the test failed once. It now looks
  every frame over 0.2 s windows (`watchBrake`); 9/9 on a repeat run.
- Short offers pay well a minute in the sim; any rule that restricts offers needs a measured cost, not only fewer offers.

## E3c: hot spots (bus stops in a downpour, the malls at closing time)

Branch `claude/econ-e3c-hotspots-adc6c2` (worktree `econ-e3c-hotspots-adc6c2`), from `night/city-realism-2` at `85894c1`.
Status: **DONE** at `781f899` (local; not merged or pushed). One session.

**What a player sees** (flag `hotspots`, on by default; off with `?hotspots=0`, `?ride=0` or `?econ=0`)
- **A downpour**: when the rain passes 0.5, people at the three mapped bus stops nearest the player (within 1.2 km in a
  line, 2.4 km by road) each ask for a ride, for **90 real seconds**, once a shower (the next only after the rain has
  stopped). Trips of 0.5-2 km of road to a ride's kind of place, so the rain surge is the owner's short-ride cap, x1.4.
- **Closing time**: when the game clock passes 22:00 (a forward step of under an hour; setting the clock past it starts
  nothing), the two malls nearest (3 km in a line, 6 km by road) send **3-4 requests** between them for **120 real
  seconds**, whatever the clock does meanwhile. Trips 0.8-3.2 km at the **closing surge x1.25 in place of near-a-mall
  x1.15**: x1.5 on a dry night (IDEAS' RM 13.70 for 2 km), with rain up to x2.0 (x1.4 if short).
- A toast tells a player at the wheel of a car with no job ("Pouring: people at 3 bus stops near you want a ride, for
  1.5 minutes. Phone: E-hail rides." / "The malls are closing: 4 ride requests near you for 2 minutes, closing surge
  x1.25. ..."). The Jobs app's ride row says "Any car · Mall closing time: 4 requests, 1:52 left"; the rides screen has
  a note (`#ph-hot`) and the requests first: "a bus stop, Jalan Rock", meta "Waiting in the downpour · 1:20 left · Surge
  x1.4 · rain · ...". A taken request leaves the burst; the screen is drawn again when a burst begins or ends; a request
  kept past its burst is refused ("That request has gone: the passenger found another way.").
- The rating's gate (E3b): below 4.0 a burst has one request, a short trip (the short band's road length), surge at most
  x1.2, shown beside the one ordinary short offer. Levels on top as on every ride; a hot ride counts for the ride level
  and the streak like any ride.

**Changed**
- `src/play/hotspots.ts` (new, pure): `hotClock` / `hotStep` / `tried` (when a burst is due), `crossedHour`, `pouring`,
  `spotsNear`, `spotSite` (a `landmark`-group Site named "a bus stop, <street>", so saved jobs read back), `tripRange`,
  `approachMax`, `burstRequests`, `burst`, `live`, `timeLeft`, `hotOffers` (priced when shown), `takeRequest`.
- `src/play/rides.ts`: `SurgeWhy` `closing` ("mall closing"), `SurgeAt.closing`, `surgeOffer(..., closing)`.
  `src/play/missions.ts`: `Offer.hot`, `BANDS` / `ROAD_STRETCH` exported, `readJob` keeps `closing`.
- `src/play/economy.json` + `economy.ts`: section `hotspots` (all the numbers above, `tries`, `approachStretch`) and checks.
- `src/flags.ts`: `hotspots` (an economy system). `src/play/Play.ts`: `stepHot` (4 Hz), `startBurst`, `hotNow`, hot
  offers first in `offers('ride')`, `accept` takes the request out (or refuses a gone one), `status().ride.hot`.
  `src/ui/Phone.ts`: the ride row's burst text, `#ph-hot`, `hotChanged()`, `OfferView.hot`.
- Data: `services.json` group `bus_stop` (42 stops; rules in `tools/generate-world/services.ts`: `highway=bus_stop`, a
  `public_transport=platform` only with `bus=yes`; one place within 40 m, the two sides of a road too). `build-services.ts`
  reads `data-src/osm/street.json`. **1,024 places** (982 before: every old place identical, same index; the stops come
  last), 26.3 kB.
- `tools/dev/earn-rate.ts`: `loadWorld` (shared), `sampleHotOffers`, `hotSession`, `DAY_REAL_SECONDS`, `SHOWER`; a `hot`
  block in `earn-rate.json` here.
- Tests: `tests/unit/econ-e3c-hotspots.test.ts` (13), `economy-sim.test.ts` (+3), `services.test.ts`,
  `play-services.test.ts`, `economy.test.ts`; `tests/e2e/econ-e3c.spec.ts` (3, desktop), `econ-e3c-touch.spec.ts` (2,
  mobile-390 / mobile-360), `econ-e3c-helpers.ts`. The E3a and E3b specs now open with `?hotspots=0` (full rain would
  put a downpour's requests first in their lists).
- Docs: `docs/FLAGS.md` (`hotspots`), `docs/LIMITATIONS.md`, `PLAN_ECONOMY.md` (E3c and E3 rows, decision log).

**The simulated player** (`node tools/dev/earn-rate.ts`, `earn-rate.json`; RM a real minute, 4.5 stars, level 0)

| | RM/min | x median (2.00) | requests | median approach / trip | surge |
|---|---|---|---|---|---|
| ride (E3b, unchanged) | 2.00 | 1.00 | 45 | 1,233 / 1,889 m | x1.31 expected |
| downpour at a bus stop | **2.70** | 1.35 | 44 (15 of 18 samples) | 453 / 1,190 m | x1.4 |
| closing time at a mall | **2.56** | 1.28 | 60 (15 of 18) | 959 / 1,897 m | x1.48 (x1.5 dry, rain 22 %) |

- Fort Margherita's samples have no stop or mall within reach by road (they are across the river): before the road
  limit, those requests (10 km of approach) pulled the rates to 1.56 / 1.73 (decision log).
- **A session of rides with the hot spots** (`hotSession`: one request taken per burst in place of a plain ride, a burst
  finding the player free; 1.09 downpours and 0.83 closings a game day of 805 real s): **2.45 RM/min, +0.45** (IDEAS:
  +0.30-0.60). An upper bound: a player on a job when a burst comes, or far from a stop, gets less.
- **Income shares**: deliveries 47 : fares 53 without the hot spots (unchanged); **44.4 : 55.6** with them (ride 30.4,
  taxi 25.2), inside section 3's 50 : 50 ±25 %.

**Checks**
- `npm run typecheck` clean; `npm test` 633/633 (13 new in `econ-e3c-hotspots`, 3 in `economy-sim`).
- e2e `econ-e3c` 3/3 (desktop-1920), `econ-e3c-touch` 2/2 on mobile-390 and mobile-360; again after the review fixes
  7/7. Regressions before the review fixes: `econ-e3a`, `econ-e3b` (+ touch), `econ-e0`, `m7-play` (+ touch),
  `n3-night-rain`, `icons` on desktop-1920 and mobile-390: 22/22. No full e2e run. No phone (EP's).

**Performance** (desktop, production builds, medium, `drive-bench` A and B cold, three pairs, the third in reverse
order; base `85894c1` from `git archive`; `bench/e3c-*.txt`). Another session's shot run shared the GPU from pair 2 on
(CPU 35-45 % between runs), so the times swing far more than any E3c change could:

| p95 ms | base 1 | E3c 1 | base 2 | E3c 2 | E3c 3 | base 3 | median base / E3c |
|---|---|---|---|---|---|---|---|
| A stationary | 25.8 | 30.7 | 63.4 | 50.8 | 30.7 | 46.3 | 46.3 / 30.7 |
| B Jalan China lane | 27.2 | 41.8 | 57.7 | 55.4 | 28.7 | 42.3 | 42.3 / 41.8 |

No consistent direction (E3c slower in pair 1, faster in pairs 2 and 3): read as no measurable cost, with a quiet-machine
A/B still owed (EP). The structure is unchanged: 87 shader programs, 258-259 draw calls and no compiles in every run;
the bench has neither rain nor 22:00, so E3c's only frame work is `stepHot` four times a second (a filter and a few
comparisons), `play` 0.03-0.09 ms a frame in both builds. Bundle: JS +7.1 kB (+2.5 kB gzipped), CSS unchanged;
services.json +0.8 kB (the bus stops). The bench builds include the review fixes.

**Review** (one subagent read the diff). Fixed: (1) the rides screen was not drawn again when a burst began or ended
(`Phone.refresh` only updates the money on an offers screen), so an expired request could still be tapped and taken
(now `Phone.hotChanged`, and `accept` refuses a request whose burst is gone); (2) a downpour retried after no stop was
near could start once the rain had eased to 0.1-0.5 (now only while it pours); (3) closing time was lost if a downpour's
burst was being made at 22:00 (now `closingDue`); (4) the ride row counted requests a 3.9-star player is not shown, and
the note showed with no hot offer in the list; (5) six stop pairs 25-40 m apart (the two sides of a road) merged (47 ->
42 stops). Left: the row's count includes requests whose pick-up is now beyond the road limit (the list drops them).

**For E4**
- Nothing E4 needs from E3c. The hot spots are rides only (cars); the kapcai express is untouched by them. If E4's
  pickup cargo wants a market-closing burst, `hotspots.ts`' clock (`hotStep`, `crossedHour`) and `burst` / `live` /
  `timeLeft` are kind-agnostic; `hotOffers` prices rides only.
- The E3a / E3b specs need `?hotspots=0` when they turn full rain on; a new spec with full rain and ride offers should
  either expect the downpour's requests first or open with `?hotspots=0`.

**Pitfalls**
- `data-src/osm/street.json` (the bus stops) is in neither the main checkout's nor the merge-all worktree's `data-src`
  in its S2 form: it was copied from `perf-south-s2-dde55c/data-src/osm` (55 elements, the same file the chunks' 50
  shelters were placed from). To regenerate, make `data-src/osm` a real folder with the merge-all worktree's
  `kuching.json`, `pois.json` (+ metas) and that `street.json`, junction `data-src/overture` to the merge-all worktree,
  run `node tools/generate-world/build-services.ts`, then put the `osm` junction back to the main checkout.
- `setRain('on', x)` builds towards full rain, so a drizzle cannot be held in e2e: the 0.5 threshold is unit-tested.
- Closing time in e2e: `setTime(21.95)`, wait over 0.25 s (the game looks four times a second), then `setTime(22.02)`.
- `Phone.refresh()` does not redraw an offers screen (only the money): use `hotChanged()` or `show()` for that.
- The bursts are in `k.play.bursts`; `k.play.time` is the play clock they run on (real seconds of play).
