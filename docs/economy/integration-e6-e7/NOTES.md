# E6/E7 integration: courier rounds, the photo hunt, the tour guide and time trials in one branch

Branch `claude/econ-e6-e7-integration-8f3d19` (worktree `econ-e6-e7-integration-8f3d19`), cut from `night/city-realism-2`
at `e470a470` (E11 merged). One session (Opus 5.5), 2026-12-11. Local only: not merged into night/city-realism-2, not
pushed (the coordinator merges on the owner's yes). No phone check here: it is deferred to EP.

The four milestones ran side by side from `e470a470`, each in its own worktree, and each passed its own tests. Each adds
a job kind (or two) in the same places, so they conflict when merged. This branch merges them in the agreed order with
`git merge --no-ff`, resolves the conflicts, fixes what only shows with all four together, then retests and benches once.

| Commit | What | Conflicts |
|---|---|---|
| `b03b051c` | merge E6c `claude/econ-e6c-tour-58f4df` (tour guide, flag `tour`) | none |
| `82833efa` | merge E6a `claude/econ-e6a-courier-bf79c0` (courier rounds, flag `courier`) | 13 files, 45 hunks |
| `301d4b13` | merge E6b `claude/econ-e6b-photo-65c57b` (photo hunt, flag `photo`) | 6 files, 10 hunks |
| `77e2d58e` | merge E7 `claude/econ-e7-trials-374bb9` (time trials, flag `trials`) | 9 files, 23 hunks |
| `e487abfa` | integration: the Jobs screen's More work group, the tour unlock's album count, the combined save test, two new specs | |
| `76511d65` | integration: the combined earn-rate block and its sim test | |
| (close-out) | two old specs fixed for the More work hop, PLAN_ECONOMY rows and log, these notes, the bench | |

(The hunk counts were re-measured by replaying each merge in a throwaway worktree.)

## 1. How the conflicts were resolved

The rule throughout was to keep both sides, in a fixed order. The conflicts were scripted: a small node resolver that
keeps the CRLF/LF of each file (`src/main.ts`, `src/styles/main.css` and `src/world/ChunkManager.ts` are CRLF; the rest LF).

- **Job kinds**: in save2's `JOB_NAMES` order everywhere: delivery, taxi, ride, express, cargo, airport, sentral,
  courier, tour (ferry stays reserved). This applies to `JobKind`, `JOB_KINDS`, `MeterKind` (courier and tour excluded like
  airport and sentral), `JOB_TITLE`, `SKILL_NAME`, the stats line, `standingView`'s kinds and `goalOf`. The ledger's
  `INCOME` already had courier, tour, photo and trials from the plan, so it did not conflict.
- **missions.ts**: `Offer` keeps both `drops?` (E6a) and `stops?` (E6c). `Job` keeps `done?`/`next?` (E6a) and
  `at?`/`seen?`/`dwell?` (E6c), and `readJob` reads both. One hunk began inside a doc comment, and keeping both sides lost
  its `/**`, which the typecheck caught. It was put back.
- **Play.ts**: the accept, toast and pick-up blocks go courier then tour. `status()` gains `courier`, `tour` and
  `trials`. `update()` runs the photo desk, then the trials block. `showJob` shows a running trial first, then the job
  card (courier "handed over n of m", tour "stop n of m").
- **Phone.ts**: `Screen` adds `camera` (E6b), `trials` (E7) and `work` (integration, below). The host hooks are the union
  (courier next/skip, the camera, trial start/stop). The job type has both `skip?` and `drops?`.
- **save2.ts**: v2 carries both `album` (E6b) and `courses` (E7). `freshSave2` gives `emptyAlbum()` and `{}`, and
  `parseSave2` reads them with `readAlbum` and `readCourses`. Neither field changes the version: a save without them
  (any `e470a470` save) reads as empty, and the v1 migration goes through `freshSave2`.
- **economy.json**: the union. `fares.courier` and the top-level `courier` section come from E6a, `fares.tour` and `tour`
  from E6c, `photo` keeps E6b's keys, and `trials` keeps E7's paces and prizes. A scan for a key defined twice with
  different values found none. `economy.ts`'s `SPEC` keeps every branch's checks.
- **docs/FLAGS.md**: all four rows (`courier`, `photo`, `tour`, `trials`); the reserved row is now `fines`, `ferry`, `clothes`.
- **PLAN_ECONOMY.md**: every branch's row and every decision-log entry kept. The E6 umbrella row is now DONE, with the
  three part hashes, and the integration decisions are appended to the log.
- **Older specs**: the levels pins in `econ-e3b(-touch)`, `econ-e4a` and `econ-e4b` and the key list in
  `tests/unit/economy.test.ts` now list courier and tour.

## 2. The Jobs screen: the More work group (decision)

With all four flags on, the Jobs app had ten rows: delivery, taxi, express, cargo, courier, ride, airport, Kuching
Sentral, tours and time trials. E6a measured that the 360x800 phone body holds eight rows at most. Nine older touch specs
assert that Jobs fits with no scroll.

**Smallest fix:** when two or more of Airport, Kuching Sentral, Tours and Time trials are on, they go under one row,
**More work** (`#ph-more-work`). Its sub-line names them ("Airport · Kuching Sentral · Tours · Time trials"). With only
one of them on, that row stays inline after Ride, as before.

- Jobs then has seven rows and fits upright on mobile-360, mobile-390 and desktop with room to spare.
- The More work screen has four rows, or the job card while a job is in hand.
- Row ids are unchanged. Back from one of the four returns to More work, then to Jobs.
- Sideways (landscape) the screens scroll as they did before the merge.

The specs of E11a, E11b, E6a, E6c and E7 gained one `#ph-more-work` hop after opening Jobs. Screenshots are in this
folder: `mobile-{360,390}-{home,jobs,more-work,jobs-sideways,more-work-sideways}.png`.

## 3. The tour unlock now counts photographs

E6c left a hook for E6b: a tour needs `unlocks.tourPhotos` (5) landmarks in the album. With `photo` on,
`tourLock`/`tourView` now get the album's count, and the lock line reads "… and 5 landmarks photographed (n so far)".
With `photo` off they get `null` and the gate is left out. The E6c helpers' tourist save has five landmarks in its album,
and the E6c spec checks the lock line at 0 and 2 photos and the unlock at 5.

## 4. Tests

- Typecheck (`tsc --noEmit`): clean (rerun at close-out).
- Unit tests (`node --test`): **912/912** (33 s). New: `tests/unit/econ-integration-e6-e7.test.ts` (7 tests).
  - a save with both `album` and `courses`, and one with neither (`e470a470`);
  - E6b-only and E7-only saves, and damaged fields;
  - the v1 migration;
  - a courier round and a tour in hand surviving a reload, each refusing the other's fields;
  - job kinds against `JOB_NAMES` and the ledger;
  - the tour unlock with the album.

  `economy-sim.test.ts` pins the combined shares.
- The integration specs, `econ-integration-e6-e7.spec.ts` (desktop: all on, one of four on, all off) and
  `econ-integration-e6-e7-touch.spec.ts` (mobile-390/360: home, Jobs, More work and Back all fit; no squeezed row;
  sideways): 4/4.
- Each branch's own e2e (econ-e6a/e6b/e6c/e7, desktop + mobile-390/360): 20/20 (4.8 min).
- **Full regression**, one run with no source saves during it (Playwright, Edge with GPU, 1 worker, 08:24-09:40):
  - Scope: 328 tests over econ-*, gameplay, driving, ui, garage-purchase, street-cars, m7-play, gps, m6-life, signals,
    touch and layout, on desktop-1920, mobile-390, mobile-360 and laptop-1366.
  - Result: **324 passed, 2 failed, 2 skipped** (1.3 h).
  - The known base failures (e4a GPS route race, the e11a toast, m7-play bump/data-src) all passed on this run.
  - Failure 1, `econ-e11b.spec.ts:224` (`?sentral=0`): caused by the integration. The inserted More work hop left the
    test on More work, then it clicked `#ph-delivery`, which is on Jobs. Fixed with a Back tap. `econ-e6a`'s
    `?courier=0` check was made meaningful the same way (`#ph-courier` absent on Jobs, before the hop). Rerun: 4/4.
  - Failure 2, `m6-life.spec.ts:119` (Low preset): **pre-existing**. It fails identically on a base `e470a470` copy
    (2/2 and 1/1): the Low snapshot also draws `life-vehicles-1` and `-2` (the saloon and SUV meshes, likely the parked
    street cars), which the pinned list does not have. Not from this merge; left for whoever owns the life pins.
- The CPU before the regression run was 18-36 % (other sessions); 84 % during it (its own load).

## 5. Bench (desktop, production builds)

Production builds on this host (Intel UHD, ANGLE D3D11, Edge headless, 1920x1080, `--quality=medium --runs=2`, port
4180), under the bench lock. Base is `e470a470` (`C:/Kuching3D-night-builds/e7-base-e470a470`, E7's build). The
integration build is `76511d65` (the spec-only close-out changes nothing in `src/`). CPU before the runs was 23-29 %
(other sessions). Each run's console output (the full results) is in `bench/`, `bench/flags/` and `bench/b-extra/` as `.txt`.

**Round 1: base vs integration, three pairs, order base int int base base int (09:47-09:56).** Means of three
(p95 / median ms):

| Scenario | base | integration | Δ p95 |
|---|---|---|---|
| A stationary cold | 24.7 / 20.9 | 24.6 / 19.6 | -0.1 |
| B Jalan China lane cold | 26.3 / 20.5 | 27.1 / 21.3 | +0.8 |
| A stationary warm | 24.3 / 20.1 | 27.8 / 21.5 | +3.5 |
| B Jalan China lane warm | 25.0 / 20.6 | 28.5 / 21.6 | +3.5 |

The warm means disagree by more than the 1 ms line, but most of that is run 6 (int), which was slow in every scenario,
median included (23.3 ms against about 20.5 in every other run). That is a host swing, not a frame cost.

**Round 2: flags off (`courier=0&photo=0&tour=0&trials=0`) vs on, on the integration build, order off on on off off on
(09:57-10:07).**

| Scenario | off | on | Δ p95 |
|---|---|---|---|
| A cold | 26.5 | 25.9 | -0.7 |
| B cold | 26.6 | 27.2 | +0.6 |
| A warm | 25.5 | 24.9 | -0.7 |
| B warm | 27.1 | 29.7 | +2.6 |

The host was drifting: load time went from 4.1 s to 7.4 s over the round. Scenario A is better with everything on, and
only B warm is worse. Neither the photo desk nor the trials desk does anything per frame unless the viewfinder is open
or a trial is running.

**Round 3: B only, base vs integration, three pairs in the reverse order int base base int int base (10:07-10:14),
host quieter (load 4.7-5.7 s).**

| Scenario | base | integration | Δ p95 |
|---|---|---|---|
| B cold | 22.3 / 19.5 | 23.1 / 19.7 | +0.8 (the first run carries it; pairs 2-3 are -1.6 and -0.8) |
| B warm | 22.2 / 19.5 | 22.7 / 19.9 | +0.5 |

**Verdict: no measurable frame cost.** Within the 1 ms line on the quieter round, and with no mechanism for one.

What does not move in any run:

- **Draw calls:** avg 263-265 cold and 316-331 warm, max 296-370 / 361-383, the same on both sides.
- **Programs:** 87-88 at the end (80-83 at ready), the same on both sides.
- **Compiles after ready:** 0 in every run.
- **Play:** 0.02-0.10 ms a frame, the same on both sides.
- **Life:** 0.17-0.46 ms a frame, following the host and not the build.

Load-to-ready went from 4.8 s (first base run) to 6.2-6.6 s for int in round 1, but base runs 4-5 were 5.5-6.5 s and
round 3 int loaded in 4.7-4.8 s: host drift.

## 6. The combined sim (findings for E8)

`tools/dev/earn-rate.ts` now runs every kind together (`combined` in `earn-rate.json`; `incomeAll()` groups the income).

**RM a minute:**

| Kind | RM/min |
|---|---|
| delivery | 1.79 |
| taxi | 2.03 |
| ride | 2.00 |
| express | 2.67 |
| cargo | 1.88 |
| airport queue | 1.98 |
| airport loop | 1.15 |
| Sentral rank | 2.58 |
| Sentral loop | 1.32 |
| courier | 1.90 |
| courier (counter drops) | 2.37 |
| tour | 2.30 |
| tour, one stop skipped | 1.62 |

The median of the nine repeatable kinds is **1.90**. Against it: express 1.41x, Sentral rank 1.36x, tour 1.21x; the
airport loop 0.61x and the Sentral loop 0.69x.

**Income shares** (section 3 target 35 / 35 / 25):

| Group | Share | Within it |
|---|---|---|
| Deliveries, express, courier | 36.3 % | delivery 10.2, express 15.3, courier 10.9 |
| Fares (taxi, ride, airport, Sentral) | 27.8 % | taxi 8.7, ride 8.6, airport 4.9, Sentral 5.7 |
| Cargo and tours | 35.8 % | cargo 16.1, tour 19.7 |

Tours push the third group 10.8 points over its target, and fares fall 7.2 under.

**One-offs:**

- The photo sets pay RM 235 (2.71 a minute while hunting).
- The nine medals pay RM 210 (4.80 a minute in three tries).
- Together they are **17.7 %** of what the path earns in 20 hours (RM 2,517), against the plan's 5 %.

**Progression** (minutes to the kapcai / taxi / pickup):

- Base: 144 / 815 / 1,569.
- With courier and tours: 121 / 754 / 1,463.
- Hour 1 earns RM 120 (was 114) and hour 5 earns 623 (was 609).

Nothing was retuned: E8 owns the balance.

## 7. Pitfalls

- E6b's specs and the ui/gps/layout/touch specs rewrite tracked PNGs (`docs/economy/e6/shots/`, `docs/screenshots/`).
  Restore them with `git checkout --` after a run. Some specs also leave untracked PNGs under `reports/`.
- After a `#ph-more-work` hop the test is on More work: tap Back before clicking a main Jobs row.
- With a single work kind on there is no More work row. Specs that turn three of the four flags off must not hop.
- `m6-life:119` fails on base too; do not chase it as a merge regression.
