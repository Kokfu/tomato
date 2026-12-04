# E3 notes: e-hailing with surge, and the rating

E3 runs as three sessions: **E3a** (rides and surge, the long-trip taper, `earn-rate.ts` at road-class speeds), **E3b**
(the star rating, skill levels and streaks) and **E3c** (hot spots). E3a is DONE; E3b and E3c are TODO.

## E3a: rides and surge

Branch `claude/econ-e3a-rides-50b30a` (worktree `econ-e3a-rides-50b30a`), from `night/city-realism-2` at `87e9d8b`.
Status: **DONE** (commit in the Status row of `PLAN_ECONOMY.md`). One session.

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

**For E3b** (the star rating, skill levels, streaks)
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

**For E3c** (hot spots)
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
