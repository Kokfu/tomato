# E1 notes: places to spend on, and hire and own

E1 runs as two sessions: **E1a** (this section) and **E1b** (hire and own, below when it is done).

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
