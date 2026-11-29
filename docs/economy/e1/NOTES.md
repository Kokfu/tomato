# E1 notes: places to spend on, and hire and own

E1 ran as two sessions: **E1a** (places to spend on) and **E1b** (hire and own). Both are DONE.

## E1a: places to spend on, in the game

Branch `claude/econ-e1a-1f3998` (worktree `econ-e1a-1f3998`), from `econ-em` at `ce2286a`. Status: **DONE**.

**What a player sees** (flag `services`, on by default; off with `?econ=0` or `?services=0`)
- Small round icons on the minimap for the places to spend on near the player: petrol stations, car and motorcycle
  workshops, spray and detailing shops, car and motorcycle dealers, clothes shops, hardware shops / markets / freight
  yards, post offices and courier depots, blocks of flats and jetties (up to 24 within 400 m, nearest first, under the
  landmark markers). Terrace streets are not shown (inferred, not mapped).
- The phone's Map app ("Map, GPS, places") has **Find the nearest…**: a grid of the eleven kinds, each with how far the
  nearest is in a straight line. A tap finds the nearest of that kind by road, sets the GPS to it ("a petrol station,
  Jalan Tun Razak"), closes the phone and says how far it is by road. The GPS's goal is drawn larger on the minimap,
  with a ring. Nothing can be bought there yet (E2, E5).
- Screens: `shots/find-375x812.jpg`, `shots/routed-375x812.jpg`, `shots/minimap-icons.jpg`.

**Changed**
- `src/play/services.ts` (new, pure): `SERVICE_GROUPS`, `ServiceGroup`, `ServicesFile` (moved from
  `tools/generate-world/services.ts`, which now imports and re-exports them), the kinds' labels and icons,
  `parseServices` (strict), `describeService`, `ServiceGrid` (a fixed 200 m grid; `near()` writes into the caller's
  array), `nearestStraight`, `nearestByRoad` (stops once the straight line is no shorter than the best road found).
- `src/play/Play.ts`: fetches `services.json` with `withDataVersion` (the build's data hash) on the first frames of play;
  a lookup of the places within 400 m every 0.25 s of game time (nothing else per frame); `findNearest(group)`.
- `src/ui/Minimap.ts`, `src/ui/ServiceIcons.ts` (new): icons drawn on the 2D minimap canvas from one small canvas per
  kind and size (no WebGL, no shader program). `Minimap.services` / `servicesDrawn` (the latter for tests).
- `src/ui/Phone.ts`, `src/styles/main.css`: the `find` screen (`#ph-find`, `#ph-kinds`, `#ph-find-<group>`); in a
  landscape phone (height ≤ 520 px) that screen is wider and four columns.
- Tests: `tests/unit/play-services.test.ts` (7), `tests/e2e/econ-e1a.spec.ts` (desktop),
  `tests/e2e/econ-e1a-touch.spec.ts` (mobile-390 / mobile-360), `tests/e2e/econ-helpers-e1a.ts`. The touch HUD
  `overlaps()` and the phone `fits()` checks moved from `econ-e0-touch.spec.ts` into `econ-helpers.ts`, unchanged.
- Docs: `docs/FLAGS.md` (`services`), `docs/LIMITATIONS.md` (places by kind and street; what is missing).

**Earn rate: unchanged** (RM 1.68 a minute on deliveries, 1.98 on fares, E0's baseline). Nothing pays or costs more;
no price was added to `economy.json`.

**Checks** (on `8df1be7`, the code commit)
- Typecheck clean. **Unit 424/424** (EM's 417 + `play-services.test.ts`'s 7: strict reading, the shared group list,
  labels, the grid against a full search on 900 places, the straight-line sort, the nearest-by-road pick and its early
  stop, and on the real file and drive graph: the nearest petrol station from the start is a mapped one, reached by road,
  and no other candidate is nearer by road).
- **e2e, targeted, 17/17**: `econ-e1a` 2/2 (desktop-1920), `econ-e1a-touch` 4/4 (mobile-390, mobile-360, by taps, the
  list fitting upright, sideways and at 375x812, the HUD overlap check after routing), `econ-e0` 2/2, `econ-e0-touch` 4/4,
  `m7-play` 3/3 (`?econ=0`), `m7-play-touch` 2/2. After the review fixes, `econ-e1a` 2/2 and `econ-e1a-touch` 2/2 again.
- Done when: "Find the nearest petrol station" sets a drive route to a place that is in `services.json` as `fuel`,
  labelled "a petrol station, <its street>", and with the car stood at the route's end its icon is drawn (ringed);
  `?econ=0` (and `?services=0`) fetch no `services.json`, draw no icon and show no "Find the nearest...". No phone
  action compiled a shader program (`renderer.info.programs` unchanged).
- **Full e2e** (`raw/e2e-full.txt`, every project, one worker, 45 min, the laptop shared with the south chain): **190 passed,
  1 failed**. The failure was `ui.spec` "the build version is shown": the close-out commit `3ef705d` was made while the suite ran,
  so the page's build (`8df1be7`) no longer matched HEAD. Re-run alone at `3ef705d`: `ui.spec` 4/4. `character-p5` passed
  in the full run. The layout specs' rewritten `docs/screenshots/*.png` were restored.
- Production build clean. Bundle: JS +8.8 kB (+3.1 kB gzipped), CSS +0.7 kB; `services.json` 23.6 kB (8.9 kB gzipped),
  one request once the game runs.
- Review: one subagent read the diff. It found a retry every 0.25 s when `services.json` fails (now every 30 s), a phone
  redraw during a search losing its result (`refresh()` now leaves the find screen alone), and a "by road" toast when the
  GPS had no drive route (now it gives the GPS's reason). All three fixed before the commit.

**Desktop bench, scenario A, against `ce2286a`** (`drive-bench.ts --scenarios=A --quality=medium --runs=2`, 1920x1080,
Edge headless on the Intel UHD; builds `C:/Kuching3D-night-builds/e1a-base-ce2286a` (`git archive ce2286a`) and
`.../e1a` (`8df1be7`); six pairs back to back, base first; logs in `raw/bench-A-*.txt`)

| p95 ms (cold, warm) | pair 1 | pair 2 | pair 3 | pair 4 | pair 5 | pair 6 | median, pairs 4-6 |
|---|---|---|---|---|---|---|---|
| base `ce2286a` | 60.8, 69.3 | 60.1, 57.1 | 57.7, 51.6 | 25.5, 26.9 | 28.8, 25.9 | 23.4, 23.5 | 25.7 |
| E1a | 54.3, 56.3 | 25.9, 27.5 | 25.2, 24.7 | 25.6, 41.9 | 24.6, 23.8 | 24.2, 25.3 | 24.9 |

**No measurable cost:** -0.8 ms on the quiet pairs, inside the 1 ms noise rule. Pairs 1-3 ran while the south chain
loaded the laptop (CPU 61 % before pair 5) and are not compared. Same draw calls (289-293), 87 programs on both, no
shader compiled after ready. Per frame: `play` 0.02-0.07 ms and `minimap` 0.04-0.14 ms on both builds (A stands still in
Jalan China with about ten places in reach). **Phone check deferred to EP.**

**Pitfalls**
- **Do not commit while the full e2e runs**: `ui.spec` compares the page's build with `git log -1`.
- **The world streams round the car while driving.** `player.teleport` does nothing useful at the wheel (the player
  follows the car); to load a far place in a test, `placeCar` there first, wait for the chunks, then `placeCar` again
  on the loaded ground (`iconAtGoal` in `econ-helpers-e1a.ts`). E0's `loadAt` only works for places already near.
- **The minimap's usual range is 160 m**, the lookup's 400 m: a test that waits for icons sets `minimap.range = 400`.
- **Shader programs drop after a far teleport** (88 vs 90): the start's chunks unload. Check "no new program" right
  after the phone actions, not after moving across the map.
- **A desktop spec file whose name contains "touch" is skipped** by `desktop-1920` (`testIgnore: /touch/`), and only
  such files run on the mobile projects. Name debug specs accordingly.
- **The `python3` on this PC is the Windows Store stub** (exits 49, prints nothing): use `python` (3.11, has PIL) or node.
- The GPS (`Minimap.routeTo`) refuses while it is busy and returns null: `findNearest` reports "The GPS is busy".
- The route search for "Find the nearest..." runs one route a frame (rAF between them), then the GPS plans its own
  route in the next frame: two A* searches never share a frame.

**For E1b**
- The Vehicles app (`garage` screen) and `Play.take()` are untouched. The `hire` flag is still reserved.
- `services.json` is in memory as `play.services` (`byGroup`), with `play.nearPlaces` (within 400 m, refreshed at
  4 Hz). E2's forecourt test ("the car stands at a petrol station") can read `nearPlaces` instead of a new lookup.
- `Play.target(id, name, x, z)` + `minimap.routeTo` is the way to set the GPS to any point; give it its own id.
- The phone's Map app now has three rows; the app grid on the home screen is unchanged (4 apps), so E1b's hire meter
  can go on the Vehicles app or above the grid like the job card.

## E1b: hire and own

Branch `claude/econ-e1b-8a15d8` (worktree `econ-e1b-8a15d8`), from E1a's `2e9f7c7`. Status: **DONE** (code `5859166`).

**What a player sees** (flag `hire`, on by default; off with `?econ=0` or `?hire=0`, which take any vehicle for free)
- Walking up to a vehicle parked by the rule, the prompt says **"Hire Kapcai"** (or Car, Taxi, Pickup) with
  **"RM 2.00 + RM 0.30 a minute"** under it (a taxi RM 0.45 a minute). E, or a tap, pays the RM 2.00 unlock fee and
  the vehicle is theirs to drive. Without RM 2.00 in the wallet it stays put, and a toast gives the price.
- **The meter** runs on real minutes at the wheel and takes 10 sen at a time (every 20 s on a kapcai), without the
  wallet's flash. It **stops when the player gets out** ("Meter stopped at RM 0.30 (1 min)"). Getting back on the same
  vehicle costs no new fee; taking any other vehicle ends the hire, and the hired one stands there, for hire again.
  With an empty wallet the meter lets its steps go unpaid and says so once (no debt).
- **The phone** shows the meter above the app grid ("Kapcai on hire", RM so far, the minutes and the rate, "the meter is
  running" or "stopped while you are out") and in the Vehicles app, whose tile reads "On hire · RM 0.30". The Wallet
  lists it as "Vehicle hire".
- **The hatchback that waits in Jalan China is the player's own** and costs nothing: no price on its prompt, no fee,
  no meter. Left behind for a hire, it is never the one removed when more than three vehicles stand about, and after
  a reload it is put back where it was left, once its street has loaded.

**Changed**
- `src/play/hire.ts` (new, pure): `unlockFee`, `perMinute`, `meterOwed` (down to the last 10-sen step), `meterStep`,
  `canHire`, `hirePrice`, `meterView`, `hiredRate` (the earn rate on hire).
- `src/play/Play.ts`: `take()` charges the fee for a vehicle that is not the player's own (`Parked.owned`); the meter
  in `update()` (one addition a frame, the check four times a second; it also runs once on getting out); prices worked
  out once for the prompt (`driving.nearPrice`); owned vehicles a save left standing put back (`restoreOwned`, every
  12th frame while any wait); rule-parked vehicles never placed within 6 m of a vehicle the player left; the phone's
  `vehicle.hire` and `vehicle.note`.
- `src/play/save2.ts`: with no readable hire and no readable vehicle in use, `using` is the first owned vehicle.
- `src/vehicle/Driving.ts`: the prompt says "Hire <kind>" with a `.price` line; `src/styles/main.css` styles it.
- `src/ui/Phone.ts`: the hire card `#ph-hire` (with `#ph-meter`) on the home screen and in the Vehicles app.
- `tools/dev/earn-rate.ts`: the rates on hire (`hired`), written to `earn-rate-e1b.json`.
- Tests: `tests/unit/play-hire.test.ts` (10), `tests/e2e/econ-e1b.spec.ts` (desktop, 5),
  `tests/e2e/econ-e1b-touch.spec.ts` (mobile-390 / mobile-360, 2), `tests/e2e/econ-helpers-e1b.ts`. One E0 unit
  assertion re-pinned (the `using` fallback above).
- Docs: `docs/FLAGS.md` (`hire`), `docs/LIMITATIONS.md` (saved progress, hire).

**Earn rate with hire, next to the E0 baseline** (`earn-rate-e1b.json`: the same 45 deliveries and 46 fares at 8 m/s,
25 s a job; an hour on hire, the meter running all of it, one fee)

| Work | E0 baseline (RM a minute) | Now, own hatch | On hire | What hire costs |
|---|---|---|---|---|
| Deliveries | 1.68 | 1.70 (the big map's offers, EM) | 1.37 on a hired kapcai | 0.33 a minute, 19 % |
| Taxi fares | 1.98 | 1.98 (needs a taxi) | 1.50 in a hired taxi | 0.48 a minute, 24 % |

Hire is a real cost now: in an hour a hired taxi takes about RM 29 of RM 119. A fare in a hired taxi earns less than a
delivery in the own hatch (1.50 against 1.70), so a player has a reason to buy a taxi later (E5) and to do deliveries
in the own car until then. The plan's target puts hire at up to 15 % of the money going out; with no other sinks yet
it is most of the spending. E8's balance pass should look at it.

**Checks**
- Typecheck clean. **Unit 434/434** (E1a's 424 + 10). `char-p5` U1.4 (a timing test) failed once while the laptop
  was busy and passed on the next run.
- **e2e, targeted** (`raw/e2e-e1b-targeted.txt`, three projects, 27 min): 25/26. The failure was `m7-play` "any parked
  vehicle can be taken" at the horn (an ambient vehicle did not halt). It runs with `?econ=0`, where hire is off, and
  passed in the re-run (`raw/e2e-e1b-after-review.txt`: 13/14 with `m7-play` 3/3). Taken together: `econ-e1b` 5/5,
  `econ-e1b-touch` 2/2 on mobile-390 and mobile-360, `econ-e0` 2/2, `econ-e0-touch` 4/4, `econ-e1a` 2/2,
  `econ-e1a-touch` 4/4, `m7-play` 3/3, `m7-play-touch` 2/2.
- `econ-e1b` "an empty wallet cannot hire" timed out twice at page set-up (`page.goto` and then `addInitScript`
  blocked for 180 s, before any game code ran), each time as the third test of the file on a busy laptop. It passed
  alone, with the reload test before it, and in a later whole-file run (5/5, CPU 50 %).
- Done when: hiring the starter kapcai takes the RM 2.00 fee (`session.out.hire` 2, the Wallet's "Vehicle hire"); the
  meter takes 10 sen at a third of a minute and stops off the kapcai (the money and the minutes are unchanged 3 s
  later); the owned hatch has no price, takes no fee and runs no meter; `?econ=0` and `?hire=0` take the kapcai for
  free with no price shown. By taps at 390 and 360 px: the prompt and the phone fit (upright, sideways and at
  375x812, nothing to scroll), and nothing overlaps the HUD. No phone action compiled a shader program.
- **Full e2e** (`raw/e2e-full-e1b.txt`, every project, one worker, 1.1 h, the laptop shared with the south chain):
  **200 passed**, none failed or flaky (E1a's 191 + E1b's 9). The layout specs rewrite `docs/screenshots`; they were
  restored with `git checkout -- docs/screenshots` before the close-out commit.
- Review: one subagent read the diff. It found that a damaged hire in a save gave two hatches, with the meter later
  running on the one being driven (fixed in `parseSave2`, with a test), and that the last 10-sen step went uncharged
  on getting out (the meter now runs once more on exit). Not fixed: a hatch left on a bridge deck comes back on the
  ground below after a reload (save v2 keeps no height).
- Production build clean. Bundle: JS + CSS +4.1 kB (2,118,528 to 2,122,588 bytes, before gzip). No new request.

**Desktop bench, scenario A, against `2e9f7c7`** (`drive-bench.ts --scenarios=A --quality=medium --runs=2 --port=4187`,
1920x1080, Edge headless on the Intel UHD; builds `C:/Kuching3D-night-builds/e1b-base-2e9f7c7` (`git archive 2e9f7c7`)
and `.../e1b` (`5859166`); five pairs back to back, base first; logs in `raw/bench-A-e1b-*.txt`, `.json`)

| p95 ms (cold, warm) | pair 1 | pair 2 | pair 3 | pair 4 | pair 5 | median of 10 |
|---|---|---|---|---|---|---|
| base `2e9f7c7` | 40.1, 37.4 | 42.2, 44.7 | 42.2, 39.0 | 42.6, 41.2 | 35.1, 34.7 | 40.7 |
| E1b | 36.2, 50.2 | 35.0, 32.3 | 26.8, 27.7 | 45.0, 45.6 | 49.6, 29.9 | 35.6 |

**No measurable cost, on a noisy laptop.** The CPU was at 45-50 % from the south chain the whole time (E1a's quiet
pairs gave about 25 ms), so p95 swung 27-50 ms within one build and the 5 ms gap in E1b's favour is noise, not a gain.
The numbers that do compare: `play` 0.02-0.1 ms a frame on both builds (spikes to 0.7-1.4 ms on both), median frame
24-34 ms on both, the same draw calls (289-293), 87 programs on both, and no shader compiled after ready. Scenario A
stands still in Jalan China on foot, where the meter does not run; at the wheel the meter is one addition a frame and a
check four times a second. **Phone check deferred to EP.**

**Pitfalls**
- **e2e page set-up can hang on a busy laptop**: `page.goto` or `page.addInitScript` blocked for 180 s twice, both
  times in the third test of `econ-e1b.spec.ts`. It passed alone and in a later whole-file run. Re-run before
  treating it as a regression.
- **`m7-play` "any parked vehicle can be taken" can fail at the horn** (an ambient vehicle with room behind it did not
  halt). It runs with `?econ=0` and has nothing to do with hire; it passed on the re-run.
- **The meter's minutes are moved on by the tests** (`meterTo` in `econ-helpers-e1b.ts`), so as not to wait 20 s a
  step; the meter itself then takes the money in play. Its steps are whole tenths: compare money with
  `toBeCloseTo`, and when the step is reached, see `moneyIs`.
- **A save holds no height for an owned vehicle**: a hatch left on a bridge deck comes back on the ground below.
- **`sed -i` in Git Bash turned `docs/LIMITATIONS.md` (CRLF) into LF**: check `git ls-files --eol` after any shell
  edit, or use the Edit tool.
- `drive-bench.ts`'s default port 4181 may be in use by another session's bench: pass `--port=`.

**For E2a (fuel)**
- `Play.book.owned[i].fuel` and `book.hire.fuel` (0..1 of a tank) are already saved and read back; `setCurrentVehicle`
  keeps a hire's fuel only while it is the same vehicle (same kind and paint), so a new hire starts full. Decide
  whether a hired vehicle comes with a full tank (simplest: yes, and its fuel is the hire company's).
- The meter's pattern (one addition a frame in `update()`, a check four times a second, money taken in 10-sen steps
  with `debit(category, amount, false)` so the wallet does not flash) suits fuel use too. `hire.ts` is the model for a
  pure `fuel.ts`; prices are in `economy.json` `fuel` (hatch, kapcai, pickup; the taxi has none yet).
- The phone's home already stacks a job card and the hire card above the grid and still fits sideways at 360 px with
  both (`fits()` in `econ-helpers.ts`). A fuel gauge would fit better in the Vehicles app, or as one line of the hire
  card, than as a third card.
- `play.nearPlaces` (E1a, 4 Hz) gives the petrol stations within 400 m for the forecourt test.
- The take prompt now has a second line (`#car-prompt .price`); an "Out of fuel" note there would need the same
  care (the touch HUD overlap check covers `car-prompt`).
