# E7 notes: time trials on closed courses

Branch `claude/econ-e7-trials-374bb9` (worktree `econ-e7-trials-374bb9`), from `night/city-realism-2` at `e470a470`
(E11 merged). Status: **DONE** in `9e63b1a5` (local; not merged or pushed). One session (Opus 5.5).

**What a player sees** (flag `trials`, on by default; off with `?econ=0` or `?trials=0`)
- The Jobs app has a row **Time trials**, after E-hail rides: "3 closed courses · medals 1 of 9" (while a run is under
  way: "Running: Round Padang Merdeka · 0:42.3").
- The **Time trials** screen: the rule ("Entry RM 5.00 a run, paid at the start. The course is closed to traffic while
  you run it. Medals pay once each: bronze RM 10.00, silver RM 20.00, gold RM 40.00; a gold again pays RM 2.00. The ghost
  of your best run drives with you."), then a card a course: its name, the roads, "1.34 km · 2 laps · 5 checkpoints",
  the medal times ("Gold 1:47 · Silver 2:14 · Bronze 2:47"), "Best 2:40.2 · bronze" (or "No run yet"), "Next prize: silver
  RM 20.00" (or "All medals won: a gold again pays RM 2.00"). Away from a start: **Go to the start** (the GPS, "Round
  Padang Merdeka: the start", and the phone closes). Stopped within 25 m of the start in a vehicle: **Start · RM 5.00
  entry**. Otherwise one line why ("Trials are driven: get into a vehicle first.", "Stop at the start line first.",
  "Finish or give up the job in hand first.", "The entry is RM 5.00: there is not enough in your wallet.").
- Start: the phone closes; "Round Padang Merdeka: the course is closed to traffic. Entry RM 5.00 paid. Wait for Go."; a
  3 s count-down in toasts ("Round Padang Merdeka · 3…", "· 2…", "· 1…", "Go!"). Rolling more than 4 m before Go:
  "False start: wait for Go." and the count-down starts again.
- While running, the HUD's job line: "Time trial: Round Padang Merdeka · 1:07.4 · checkpoint 3 of 5"; the beacon (gold)
  stands on the next checkpoint and the GPS leads to it ("…: checkpoint 3", the last "…: the finish"). Each checkpoint:
  "Checkpoint 2 of 5 · 0:45.2 (-1.3 s on your best)".
- The course's streets are empty of ambient traffic; vehicles coming to its junctions stop short and wait, and move on
  when the run ends. (Vehicles that were on the course when it closed leave the traffic at once.)
- The best run's **ghost**, the same kind of vehicle in a pale silver-blue, drives the course at the same time into its
  run (hidden while within 3.2 m of the player's vehicle).
- Finish: "Round Padang Merdeka: 1:55.6. Bronze, silver won: RM 30.00. Your first time on this course." / "Silver again:
  that medal was paid already. Best 1:55.6." / "Gold won: RM 40.00. A new best, 4.1 s faster." / "Gold again: RM 2.00. Best 1:44.9."
- Leaving the vehicle ("Trial abandoned: you left the vehicle. The course is open to traffic again."), running out of
  time (twice the bronze time) or **Stop the trial** on the phone ends a run: nothing paid, the entry not paid back.
- Wallet: "Time trials" (prizes, income) and "Time trial entries" (spending), the ledger categories E0 reserved.

**The courses** (`COURSES` in `src/play/trials.ts`; built from the drive graph's named roads at load, `buildCourse`)

| id | name | roads | laps | length | edges | checkpoints | gold / silver / bronze (s) | limit |
|---|---|---|---|---|---|---|---|---|
| `padang` | Round Padang Merdeka | Jalan Barrack, Jalan Pearl, Jalan Tun Abang Haji Openg | 2 | 1,336 m | 15 | 5 | 107 / 134 / 167 | 334 |
| `waterfront` | The Waterfront roads | Jalan Gambier, Jalan Main Bazaar, Jalan Tunku Abdul Rahman | 1 | 1,232 m | 14 | 5 | 99 / 124 / 154 | 308 |
| `padungan` | Padungan to the Cat Statue | Jalan Padungan, Jalan Abell | 1 | 981 m | 18 | 4 | 79 / 99 / 123 | 246 |

- A course is a list of via points (start, round the roads, finish); each leg is a shortest path over the course's
  roads only (one-way edges respected), plus unnamed non-service links up to `LINK_MAX` 60 m (the Waterfront course
  takes three: edges 8404, 9520, 9519). A course whose roads no longer connect is left out (its card is not shown);
  `tests/unit/econ-e7-trials.test.ts` fails first.
- Padungan: the plan named "Padungan to the Cat Statue". The secondary Jalan Padungan carriageways east of the Cat are
  dead-end chains in the graph data, so the course runs west on the primary Jalan Padungan and finishes on Jalan Abell
  at (1095, 237), a block from the Cat roundabout.
- Medal times: `ceil(length / pace)`, paces `bronzePace` 8, `silverPace` 10, `goldPace` 12.5 m/s; the time limit is
  `limitFactor` 2 x bronze. Checkpoints every ~`checkpointM` 260 m along the course, the last one the finish; passed
  in order when the vehicle's last frame's path comes within `reachM` 14 m of it.

**The closure: an API for E12** (`src/life/traffic.ts`, `Traffic`)
- `close(id: string, edges: readonly number[]): number`: keep the ambient traffic off these drive-graph edges until
  `open(id)`. Their end nodes close with them. Returns how many vehicles were removed (those on a closed edge leave the
  traffic at once; those bound for one choose again). Closures add up per edge and per node (counters, `Uint16Array`s
  allocated on the first closure); closing an id again replaces its edges.
- `open(id: string): void`: lift it (unknown ids ignored). With no closure left both arrays are dropped, so the traffic
  runs exactly as before E7.
- `isClosed(e: number): boolean`; `closed: string[]` (the ids in force); `intrusions: number` (vehicle updates that found
  a vehicle on a closed edge: 0 unless something is wrong; the e2e reads it).
- While closed: `choose` never takes a closed edge and weights an edge whose far node is closed x0.02; `spawn` skips
  closed edges; `junction` (10 Hz a vehicle, only within 70 m of its junction) re-chooses a next edge that is closed and,
  for a closed node ahead (or a closed next edge), holds the vehicle short of it (`why = 'hold'`: stop `min(9 m, 45 %
  of the edge)` before the node, braking at `B_EASY`); in `update` a vehicle whose next edge is closed at its leg's end
  leaves the traffic (never drives on). Without a closure each of these is one null test.
- Play: `TrialsHost.closeRoads(edges | null)` calls `life.traffic.close('trial', edges)` / `open('trial')`. The game's
  Traffic and `Play.graph` are two `RouteGraph`s of the same `drive-graph.json`, so the edge indices agree. E12 should use
  its own id per event (`'event:<name>'`) so a trial and an event can overlap.

**Rules** (`src/play/trials.ts`, pure; `trialsDesk.ts` the glue; numbers in `economy.json` `trials`)
- Entry `entry` RM 5, paid at the start (`spending:trials`). Prizes: each medal once per course, `bronze` 10, `silver` 20,
  `gold` 40; a first medal above the best paid pays every tier up to it (a first gold RM 70); a gold when gold was paid
  pays `repeatGold` RM 2; a bronze or silver already paid pays nothing (`prizeFor`).
- Start: in a vehicle (any drivable kind), no job in hand, within `startM` 25 m of the start and stopped. Count-down
  `countdown` 3 s in real seconds; moving more than 4 m (or 31 m from the start) restarts it.
- The ghost: the run sampled at `ghostHz` 4 a second (x, z, y, heading; at most `ghostMax` 1,200 samples = 5 min), packed
  as integers (decimetres, milliradians, the heading wrapped into one turn) and kept for the best run only; replayed by
  time (`ghostAt`, linear, the heading the short way) as one `ParkedDraw` (id -7007) put first in the list LifeRender
  draws as parked (`Play.lifeDraw`), so it is no one's to hire, take or bump; no new mesh, material or program.
- Save v2 `courses`: per course `{ best, paid, runs, ghost, splits }`, read strictly (`readCourses`: only the three
  ids; a best 1 s to 1 h; a medal 0-3; splits rising and at most the best; a ghost only if every sample is in range).
  A save from before E7 has no `courses` and loads with none. About 10 KB a course with its ghost.

**Numbers: trials against the other kinds** (`node tools/dev/earn-rate.ts docs/economy/e7/earn-rate.json`, the
`trials` block; `tests/unit/economy-sim.test.ts` E7 tests)
- A run's time at road-class speeds (`ROAD_SPEED`, the careful player of the other kinds): padang 133.3 s, waterfront
  123.0, padungan 97.9: **silver** on each (just). At the roads' limits all the way: **gold** (80.0, 73.8, 58.7 s). At
  `TRIAL_PACE` 11.6 m/s, the pace the e2e driver kept round Padang Merdeka (cruise 13 m/s, 6 in corners: 1,336 m in
  115.6 s): **silver** (115.2, 106.2, 84.5 s). Gold needs 12.5 m/s rest to rest: pushing on the straights and braking
  late.
- Drive to the start from the six places (median): padang 172 s, waterfront 151 s, padungan 401 s.
- The medals as money: RM 210 for all nine, once. Won in one run a course (a first gold pays every tier), 18.2 min with
  the drives to the starts: **RM 10.70 a minute, 5.35x** the median kind (2.00); in three tries a course (bronze, silver,
  gold), 34.4 min: **RM 4.80, 2.4x**. A gold again: **-RM 3** a run (a small sink).
- Share: RM 210 is **8.3 %** of what the path earns in 20 hours (RM 2,517: RM 609 by five hours, then the taxi stage's
  RM 2.12 a minute). Section 3 gives photos and trial medals together 5 %.
- Paces were 7 / 9 / 11 m/s in the first build: the e2e driver at a 13 m/s cruise won gold on its first run, so they
  went up to 8 / 10 / 12.5 (the economy.json line only).

**Findings for E8**
- One-off and short: the medals pay 2.4-5.4x the median while being won, then nothing (a repeat gold costs RM 3). This
  is the plan's "one-off prize" working as meant; it only matters for the share.
- RM 210 is 8.3 % of 20 hours' earnings, over section 3's 5 % for photos and trials together (and E6's photo prizes are
  on top). If E8 brings the progression up to the curve (hour five at RM 1,000-1,300 rather than RM 609) the share falls
  to about 5-6 % with no change here; otherwise a gold of RM 25 (pool RM 165) would do.
- A careful driver at road speeds wins silver on every course the first time: bronze is easy. That is deliberate (a
  first run pays), but E8 may want bronze at the careful pace and silver above it (bronze 9, silver 11).

**Decisions**
- Section 4's unlock "each course once its streets have been driven" is not built: all three courses are open from the
  start (the unlock needs a record of every street driven, a new save field and per-frame bookkeeping for one gate).
  The owner can ask for it; `TrialsDesk.why()` is where a lock would go.
- A first medal above those paid pays every tier up to it, so being good the first time never pays less.
- The entry is paid at the start and never paid back (a stop, leaving the vehicle and running out of time all keep it;
  a false start only restarts the count-down).
- The ghost is the best run's, in that run's vehicle kind, whatever the player drives now.
- Vehicles on the course when it closes are removed at once rather than driven off (simplest; they are rarely in view
  at a start line, and the closure must be total from the first frame for the no-intrusion rule).

**Tests**
- `tests/unit/econ-e7-trials.test.ts` (11): the courses from their roads (one-way respected, logged); checkpoints and
  medal times; prizes (each once, a first gold every tier, repeat gold); a run in order through every checkpoint; the
  ghost (packing, the heading wrapped over laps, replay); records and strict reading; save v2 migration (an old save
  loads with `courses: {}`); **the closure on the real graph** (Traffic with its own host: after `close` no vehicle on
  the course for 90 s of simulated traffic, vehicles holding at its ends more than 3 m short, after `open` they move
  and the course fills again; padang and waterfront); closures adding up; the desk with a fake host (start rules,
  entry, count-down, false start, checkpoints, finish and pay once, abandon); flag and tuning checks.
- `tests/unit/economy-sim.test.ts` +2 (E7): the runs and medals at each pace; the medal pool and its rates (pinned).
- `tests/e2e/econ-e7.spec.ts` (desktop-1920, 2): **Done when**: the Jobs row and screen, Go to the start (GPS target),
  run 1 on Round Padang Merdeka through every checkpoint (route driver at 13 m/s), a medal paid, the record; run 2
  slower: the ghost drawn first in the parked list for 20+ frames, the medal won already not paid again, no new shader
  program; on **every frame of both runs** no ambient vehicle on the course's edges and `intrusions` 0, vehicles held
  at its ends; the Wallet's two lines; save, reload: best, medal, runs, splits and ghost back, the card shows them.
  `?trials=0`: no row, no desk, no closure.
- `tests/e2e/econ-e7-touch.spec.ts` (mobile-390, mobile-360, 1 each): by taps in the hatchback: the Time trials row a
  full-size tap target, the screen with nothing cut off upright, sideways and at 375x812; a run started at the Padang
  start by a tap (closed, entry paid), the HUD job line (count-down, then clock and checkpoint) overlapping nothing;
  the running card and Stop by a tap (open again, entry not paid back); no new shader program.

**Results** (2026-12-11)
- `npm run typecheck` clean; `npm test` **864/864** with the worktree's junctions fixed (see Pitfalls; econ-e7-trials
  11/11, economy-sim +2).
- e2e: **econ-e7 2/2** (desktop-1920, run 1 1,336 m in 115.6 s on the first build), **econ-e7-touch 2/2** (mobile-390,
  mobile-360). The Done-when test watched 5,286 running frames with up to 18 ambient vehicles about and up to 5
  holding at the course's ends: no vehicle on the course on any frame, `intrusions` 0.
- Regressions, one run with no file saved while it ran (four worktrees ran e2e at once: the host sat at 95-100 % CPU and
  the run took 1.8 h): every `*-touch` spec plus `touch.spec.ts` (mobile-390, mobile-360), and desktop `econ-e0` to
  `econ-e5b`, `econ-e11a`, `econ-e11b`, `econ-e7`, `gameplay`, `driving`, `ui`, `garage-purchase`, `street-cars`,
  `m7-play`, `gps`, `m6-life`, `signals`: **142/150**, every touch test passing (62/62). The eight failures:
  - `m6-life` "Low preset: two vehicle kinds": fails on the base too (E5 notes: street cars' parked saloons and SUVs).
  - `econ-e11a` "the queue at the Arrival Hall": the "Loading the next area…" toast covers the one the test waits for
    after the teleport to the airport; **fails the same on base `e470a470`** (a detached worktree,
    `C:\Kuching3D-night-builds\e7-base-src`).
  - Passed when rerun alone (some on the second try, as the host's load fell): `econ-e3c` closing time, `gps`
    "choose, follow…", `m7-play` "any parked vehicle…" (its bump), `econ-e11a` "a kapcai at the kerb" and `driving`
    "high-speed run" (an fps floor of 25: 19.4 in the busy run; on base it failed the same floor at 23.3 in the same
    hour).
  - `gameplay` "chunks stream in ahead of the player" (a 400 game-second walk at 2x that must finish in 300 real s, so
    about 40 fps or better) timed out on E7 three times and passed twice on base. A probe of the same walk (120 game
    s, `?life=0` as the test, temporary, not committed), alternating: E7 58.7 / 46.8 fps, E7 with `?trials=0` 47.2 /
    45.0, base 38.4 / 46.2. **No difference**: the test is frame-rate bound and the host was busy; without a run E7's
    per-frame work is a null test (the phone asks for the trials view only while it is open).
  - The ui, gps and touch specs rewrote tracked PNGs in `docs/screenshots/`: restored with `git checkout`.
- Bench (desktop, production builds, medium, `drive-bench` A and B, cold and warm, three pairs alternating base / E7 /
  E7 / base / E7 / base, port 4183 under `bench.lock`; base `e470a470` (a copy of E6b's base build of the same commit,
  checked: E11b's strings, none of E7's); no other vite or Playwright process of this session; the other sessions'
  e2e had finished, about 15 % CPU before the runs; `bench/e7-*.txt`):

  | p95 ms | base 1 | E7 1 | E7 2 | base 2 | E7 3 | base 3 | mean base / E7 |
  |---|---|---|---|---|---|---|---|
  | A stationary cold | 26.0 | 26.3 | 26.9 | 23.0 | 22.6 | 23.5 | 24.2 / 25.3 |
  | B Jalan China lane cold | 27.5 | 27.8 | 23.9 | 24.3 | 23.6 | 24.8 | 25.5 / 25.1 |
  | A warm | 27.1 | 23.2 | 24.2 | 23.5 | 23.3 | 23.3 | 24.6 / 23.6 |
  | B warm | 28.3 | 23.5 | 24.1 | 23.9 | 23.3 | 24.9 | 25.7 / 23.6 |

  The means disagree in sign (A cold +1.1, the warm columns -1.0 and -2.1; the first base run is the slowest in every
  column), so flag pairs on the E7 build followed: off / on / on / off / on / off (`?trials=0`, `bench/e7-flag-*.txt`):

  | p95 ms, E7 build | off 1 | on 1 | on 2 | off 2 | on 3 | off 3 | mean off / on |
  |---|---|---|---|---|---|---|---|
  | A cold | 23.0 | 22.5 | 22.4 | 23.4 | 22.7 | 22.8 | 23.1 / 22.5 |
  | B cold | 24.5 | 23.3 | 24.3 | 23.2 | 24.9 | 24.0 | 23.9 / 24.2 |
  | A warm | 24.7 | 23.9 | 24.8 | 24.2 | 23.2 | 25.8 | 24.9 / 24.0 |
  | B warm | 24.5 | 24.0 | 23.5 | 23.8 | 23.8 | 23.5 | 23.9 / 23.8 |

  Every gap under 1 ms (B cold +0.3, the rest lower with the flag on). `life` 0.19-0.27 ms a frame in every run, base,
  E7, on and off (`play` 0.02-0.07); 263 draw calls cold (317-330 warm) in all; 87-88 programs at ready in both builds
  and both flag states, no compiles after ready. **No cost found** (no run is under way in the bench: the closure and
  the ghost cost nothing until one is). The cost of a run itself: the e2e's Done-when test drew the ghost as one more
  instance of an existing mesh and asserted no new program; the closure's per-vehicle work is a counter lookup.
- Bundle: JS index 1,736.68 -> 1,754.95 kB (+18.3 kB; gzip 581.54 -> 588.11, +6.6 kB). No mesh, material or shader
  program.
- The phone check is EP's: no phone in this session.

**Pitfalls**
- The worktree's `node_modules` and `data-src/osm` junctions made from Git Bash (`cmd //c mklink /J ...`) pointed at
  `C:\C:\...` and were broken; node's module lookup walked up to the main checkout's `node_modules` (the worktree is
  inside it), so typecheck and most unit tests passed and only four data/three-dependent tests failed. Make them with
  PowerShell: `New-Item -ItemType Junction -Path node_modules -Target "C:\New Project Kuching\node_modules"`.
- A vehicle's heading runs on past one turn (two laps round the Padang: past 7 rad). The first ghost saved fine but was
  dropped by the strict reader on reload; `packGhost` now wraps it.
- A ghost of an identical run sits on the car (inside the 3.2 m gap) and is never drawn: the e2e's second run is
  slower so the ghost leads.
- With three sibling worktrees running e2e the host sat at ~95 % CPU and vite missed Playwright's 60 s webServer
  timeout once; a rerun started fine. Under that load the frame-rate-bound specs (`gameplay` streaming walk, `driving`
  high-speed fps floor) and the toast races after a teleport fail on base as on E7: A/B them before blaming code.

**Left**
- The phone (EP): the ghost is one more instance and the closure costs nothing without a run; the touch screens are
  checked under emulation only.
- The unlock by streets driven (above), if the owner wants it.
- E12 reuses `close` / `open` with its own ids.
