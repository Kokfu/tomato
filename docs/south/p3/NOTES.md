# P3: Quality that adapts by itself (PLAN_SOUTH.md)

Branch `claude/perf-south-p3-7188e7`, cut from P2's commit `3d10b61`. Phone: the owner's Huawei Y9 Prime 2019
(Mali-G51, Chrome 158) on adb, Low preset, 450×875 at full Low resolution. Measured 2026-11-28.

**Status: DONE, with two gaps.** (1) p95 ≤ 33 ms holds in C, E and F; scene A (standing in Jalan China) is 33.3 ms,
one vsync step, 0.3 ms over. (2) The targeted e2e is not all green: one driving test fails, as it does on P2's
untouched commit (and three further life tests); see "Verification".
**The owner accepted the 33.3 ms in scene A on 2026-11-28: S2 may start.**

| Phone, Low, 3 cold runs each, alternating | A | C | E | F |
|---|---|---|---|---|
| p95 ms, P2 build | 38.9 | 37.6 | 33.4 | 35.2 |
| **p95 ms, P3, adaptation on** | **33.3** | **31.7** | **29.8** | **30.1** |
| p95 ms, each P3 run | 33.3, 33.3, 32.8 | 31.7, 31.7, 31.6 | 29.7, 29.8, 30.2 | 29.6, 30.1, 30.2 |
| Median ms, P2 → P3 | 29.3 → 21.9 | 26.6 → 19.8 | 21.2 → 18.2 | 24.0 → 17.8 |
| Frames at 60 fps, P2 → P3 (1 vsync) | 21 → 63 % | 43 → 72 % | 64 → 82 % | 56 → 85 % |
| Frames slower than 30 fps (3+ vsyncs), P2 → P3 | 3 → 0 % | 2 → 0 % | 1 → 0 % | 2 → 0 % |
| Render scale the run settled on | 0.75 (all run) | 0.75 (all run) | 0.75–0.95 | 0.8–0.9 |
| Pixel ratio (Low = 1.25) | 0.9375 | 0.9375 | 0.9375–1.19 | 1.0–1.125 |
| Canvas | 337×656 | 337×656 | up to 427×831 | 360×700 to 405×787 |
| Frames over 100 ms, P2 → P3 (all 3 runs) | 0 → 1 | 2 → 1 | 1 → 0 | 0 → 0 |

The median ≤ 25 ms budget now holds in all four scenes. Never below the floor of 0.9375 in any frame.

**Why A is still 0.3 ms over.** Chrome on this phone presents at 16.7 / 33.3 ms. In A, 63 % of frames are one vsync
and 37 % are two, and a two-vsync frame measures 33.3 ms give or take jitter, so the 33.0 line falls inside that
spread: 4–6 % of A's frames are over it against the 5 % the budget allows (one run 32.8, two 33.3). About a
millisecond more margin would settle it, and at the scale floor that needs a lower floor or a visible cut. Neither was
taken. Frames slower than 30 fps are under 1 % in A (the worst, 131.9 ms in run 1, had no upload or build in it).

**How soft it looks.** At the floor the phone draws 337×656 pixels and stretches them to its 1080×2100 area: 3.2 screen
pixels per drawn pixel each way, against 2.4 at full Low resolution. In same-view crops (`raw/soft-14-*.jpg`,
`raw/soft-02-*.jpg`) the Chinese characters on the hanging signs in Jalan China turn fuzzy, shop lettering softens,
thin lamp posts, railings and lantern wires break up more, and edge stair-steps are about a quarter longer. It is a mild
softness, seen side by side more than in play. Only the old town goes that low; light streets run at full resolution.

## What was done

1. **Adaptive render scale** (`src/ui/AdaptiveQuality.ts`, replaces `AdaptiveResolution`; every preset).
   - Measures the **mean** frame time over 3 s windows. Frames over 250 ms are left out, others count at most 100 ms.
     Nothing is measured behind the start screen or pause menu, while shaders compile, or for 3 s after a teleport.
   - Over **22.5 ms**: one step down the ladder 1, 0.95, 0.9, 0.85, 0.8, **0.75** (share of the preset's pixel ratio),
     then 1 s of settling. From the P0/P2 phone runs: windows with a mean of 23 ms or less have under 4.3 % of frames
     over 33 ms; at 24 ms it is 7 %.
   - Under **18.5 ms** for three windows in a row (about 10 s): one step up. Between the two nothing changes.
   - A step up that is undone within 30 s blocks further steps up for 45 s, doubled each time to 6 minutes.
   - **Safety net** (kept from the old scaler): if the floor made frames under 4 % shorter, full resolution comes back:
     for a frame rate that is flat as well as slow (a 30 Hz battery saver, a throttled window), everything is left
     alone; otherwise (player within 40 m: not limited by pixels) only the scale, and the crowd step may follow. Locked
     3 minutes, doubled each time to 24. No phone run reached either verdict.
2. **Fewer vehicles and walkers** at the floor (`Life.crowd`, 65 %): only what the streets fill up to; nothing on screen
   is removed. Restored first on the way up.
3. **Tree density and full-detail radius: built, measured, dropped.** Forced from a cold start (an upper bound), all
   three steps saved 0.3 ms of mean frame in A and 0.2 ms in C. Both showed: a lower tree density removes planted trees
   (the waterfront palm in view 01), and a 180 m detail radius turns trees there into crowns without trunks
   (`raw/detail-steps-look/`). The task says to drop steps that show.
4. **The player's car on Low** (`src/vehicle/lowCar.ts`, `?lowcar=0`), step 4 of the task, taken because A was still
   over at the floor. Each moving part's meshes are merged (body, four wheels, the kapcai's rider) and drawn with one
   Lambert material that keeps colour, paint, damage tint, roughness and metalness, with an analytic sky reflection and
   sun glint. `CarModel.ts` is not edited; the originals are hidden, and return on Medium and High. Desktop emulation:
   7 fewer draw calls, glass and paint close to the PBR car. Phone, scale held at 0.75, two alternating pairs: p95 A
   33.5, 33.4 → 33.3, 32.7 and C 32.5, 32.5 → 31.6, 31.4; mean about 0.8 ms less.
5. **Off switch.** The settings box, now "Adaptive quality" (saved), or `?adapt=0`: scale 1 and the full crowd, i.e.
   exactly the chosen preset. In an automated browser it is off unless `?adapt=1`, so tests and screenshots repeat.
   `?adaptforce=<scale step>,<detail step>` holds steps for measuring. `docs/FLAGS.md`.

## What scale alone gives, and the steps

| Phone, 1 cold run each | p95 A / C / E / F ms |
|---|---|
| P2 build at scale 0.75 held (`--res=0.75`, `raw/scale075/`) | 33.6 / 32.1 / 29.0 / 29.1 |

Detail steps held at scale 0.75 (`raw/forced-steps/`, mean frame ms in A / C): scale only 23.9 / 22.3; + crowd
24.0 / 22.2; + crowd, trees 0.65 and 180 m radius 23.6 / 22.1. So the render scale does almost all of the work, and the
crowd step is worth 0.1 ms or nothing on this phone (kept because it cannot be seen and may help a CPU-bound device).

## The controller in the phone runs

`raw/adapt-summary.md` has every change of every run (time, scale/detail, window mean, reason). The log runs on across
the scenarios of one page: A, then C, E, F.

- **Cold start, the same in all 3 runs:** 0.95 at 7 s, 0.9 at 11 s, 0.85 at 15 s, 0.8 at 19 s, 0.75 at 23 s, crowd at
  30 s (window means 28.5 → 23.3 ms). The bench waited for this before recording A (`--settle=60`, about 43 s from
  entering the scene); a player standing there gets it within half a minute.
- **A and C:** no further change.
- **E** (the central loop): up to 0.85–0.95 on the light streets, down again towards the old town, back up after.
  One or two times a run a step down and a step up (or the reverse) come 4–22 s apart, where the route turns between
  light and heavy streets; after a step up that failed, the back-off holds the next try. No ping-pong.
- **F** (trunk road): climbs from 0.8 to 0.9, one change in run 3.

## Code review

A reviewer subagent read the diff. Fixed afterwards: a probe record that stayed alive after a successful descent (a
later heavy place could be taken for a frame cap), probe locks that did not grow (a capped display would redo the
descent every 3 minutes), and the Low car's shader not being prepared when switching to Low from the menu. These touch
only the safety-net paths and preset switching; no phone run reached them, so the series (built before the fixes) stands.
**Left as a limit:** a device that is not limited by pixels, and cannot be recognised during its first descent (for
example, it drives more than 40 m meanwhile), stays at the floor: softer, never slower, until the preset or the box is
toggled.

## Quality: the phone tour, critiqued blind

Two passes, each by a fresh reviewer subagent that saw unlabelled left/right pairs (sides shuffled, the key kept out of
its folder), scoring 1–5 (kuching-city-tour rubric).

1. **P2's phone tour against this build's, adaptation on and settled** (`phone-tour/`, `sheet-phone.jpg`; time and rain
   pinned with `--time=9.67 --rain=0`, a first attempt drifted into evening rain). This build settled at full resolution
   in 12 views, 0.8 in Carpenter Street and 0.75 in Jalan China. **Every view scored the same on both sides**, and the
   reviewer saw no softness on either.
2. **Why pass 1 saw none:** P0's and P2's phone tours were shot with the old resolution scaler running. At view 14
   their pixel grids measure about 340 and 357 pixels wide, not 450. So pass 1 cannot show what the floor costs.
   **Pass 2 is the stricter check:** this build, all 14 views at full Low resolution (`?adapt=0`, `raw/tour-full/`)
   against all 14 held at the floor (`?adaptforce=5,0`, `raw/tour-floor/`). Grid widths confirmed 450 and 337.

| View | Pass 1: P2 / P3 | Pass 2: full / floor | Pass 2, what the floor loses |
|---|---|---|---|
| 01 waterfront | 2 / 2 | 2 / 2 | more railing posts drop (marginal) |
| 02 Main Bazaar | 3 / 3 | 3 / **2.5** | softer bicycle, lamp pole, window frames |
| 03 Carpenter Street | 2 / 2 | 2 / 2 | – |
| 04 India Street | 2.5 / 2.5 | 3 / **2.5** | shop lettering and mullions fuzzier |
| 05 Jalan Gambier | 2 / 2 | 2.5 / 2.5 | awning ribs smeared |
| 06 Plaza Merdeka | 2 / 2 | 2 / 2 | – |
| 07 Padungan | 3 / 3 | 2.5 / 2.5 | – (floor judged marginally sharper) |
| 08 Kuching Mosque | 2.5 / 2.5 | 2.5 / 2.5 | – |
| 09 Satok | 1.5 / 1.5 | 1.5 / 1.5 | distant window grids mushier |
| 10 The Spring | 1 / 1 | 1.5 / 1.5 | longer stair-steps |
| 11 residential | 2.5 / 2.5 | 2.5 / 2.5 | marginal |
| 12 trunk road | 3 / 3 | 3 / **2.5** | distant lamp poles float, softer branches |
| 13 river to DUN | 2.5 / 2.5 | 3 / 3 | – |
| 14 Jalan China | 3.5 / 3.5 | 3.5 / **3** | sign characters, lantern wires, DUN lattice, distant cars |

**No view drops more than 0.5**, even with every view forced to the floor. The reviewer picked the full-resolution
side as sharper in 9 of the 10 views where it saw any difference, called it none to slight (view 14 slight to clear), and
wrote that a phone player would be unlikely to notice without a side-by-side except on signs in 14 and 04.
Scores are not comparable between the two passes (different reviewers).

## Files, with merge advice for night 3

New: `src/ui/AdaptiveQuality.ts` (pure logic), `src/ui/adaptiveApply.ts` (start-up setting, crowd),
`src/vehicle/lowCar.ts`, `tests/unit/p3-adaptive.test.ts`, `tests/unit/p3-lowcar.test.ts`, `tools/dev/p3-summary.ts`.

Changed, in order of risk:
1. `src/main.ts` (**N3-M3 has uncommitted edits**): CRLF kept. Two imports (and `AdaptiveResolution` removed from a
   third), `startAdaptive()` for the old constructor, in `onQuality` `adaptive.reset()`, `applyDetail` and
   `lowCar.update` (before `v5?.setTier`), the body of `onAdaptive`, `const lowCar = new LowCar()` after
   `world.scene.add(driving.mount)`, `applyDetail` after `life` is made, `lowCar.update` before `renderer.info.reset()`,
   the last lines of `frame()` (`adaptive.tick`), and `adaptive` in `__k3d`. If hunks conflict, re-apply these by hand.
2. `src/life/Life.ts` (not a night-3 file): the `crowd` field and two `want` lines.
3. `src/ui/GraphicsSettings.ts`: `AdaptiveResolution` removed.
4. `index.html`: the checkbox label.
5. `tools/dev/drive-bench.ts` (`--adapt`, `--settle`, pixel ratio and detail step per frame), `phone-bench.sh`
   (`BASE_EXTRA`), `shots.ts` (`--settle`).
6. `CarModel.ts`, `LifeRender.ts`, `Materials.ts`, `WorldManager.ts`, `ChunkManager.ts`, the builders, `Rain.ts`,
   `WaterBuilder.ts`, `src/v5/*`: **not changed.**

After the merge: `lowCar.ts` reads only the car's meshes and `MeshStandardMaterial` values. If night 3 gives a car part
a texture, an emissive term or a shader patch in `CarModel.ts`, the merged Low car does not carry it: add it to
`carMaterial`, or leave that mesh out of the merge in `swap`. Compare `?lowcar=0` at night.

## Verification

- `npm run typecheck` clean; `npm test` 359/359 (new: 16 tests in `p3-adaptive` and `p3-lowcar`).
- **A trap that voided an earlier run:** port 5174 was held by a dev server left running from the P1 worktree
  (started 04:43), and the config's `reuseExistingServer` silently tested that server's code. `vite.config.ts` ignores
  `**/.claude/**` for watching, so a worktree server also never re-reads edited files. **P2's e2e run on 5174 was
  therefore not testing P2's code**, and P1's later runs may have tested stale code. All results below come from a fresh
  server on a private port (a temporary config, deleted).
- e2e: desktop-1920 gameplay, driving, landmarks, district, opmode, m6-life, shader-prep, m7-play **36 passed,
  4 failed** (`raw/e2e.txt`); production 2/2 (`raw/e2e-production.txt`); mobile-390 touch, touch-lowprep, touch-drive,
  m7-play-touch 4/4 (`raw/e2e-touch.txt`).
- **The 4 failures are not P3's:** all four fail the same way on P2's commit `3d10b61` (`raw/e2e-4fail-on-p2.txt`), and
  pass on P2 and on this build with the earlier feature each depends on switched off
  (`raw/e2e-4fail-p2-switched.txt`, `raw/e2e-4fail-p3-switched.txt`):
  - `driving` high-speed run: 112 chunk data held at the end, bound 99. With `?worker=0` 96: P1's second look-ahead
    block on the worker path. Streaming itself is fine (0 unbuilt frames, never blocked).
  - `m6-life` (2) and `m7-play` (1): they count every vehicle and walker instance; P2's per-view culling (`lifecull`)
    draws only those in view.
  Not fixed here (outside P3): the tests or the two features need a decision.
- Phone confirmation of the final build (review fixes in; one cold run, `raw/final/`): p95 A/C/E/F
  **32.6 / 31.6 / 29.7 / 29.4 ms**, the same descent (0.75 at 23 s, crowd at 30 s), floor kept, no safety-net verdict.
  One frame over 100 ms (C, 112.3 ms), as P2 and the series had.

## Pitfalls for S2

- **The budget is spent.** On Low the old town now holds p95 33 ms only at the scale floor with no headroom left: any
  added pixel or draw cost in A or C pushes it over, and adaptation has nothing further to give.
- **A new area heavier than the trunk road** shows as the scale sitting at the floor: read `__k3d.adaptive.log` (or the
  bench's `adapt` record) before and after.
- **Bench with adaptation on needs `--adapt --settle=60`**; without `--adapt` the bench switches it off, and results
  compare with P0–P2.
- **Detail steps are cheap to add but hard to hide.** On this phone, measure a step forced (`?adaptforce`) before
  building rebuild logic for it.
- **Do not edit `tools/dev/phone-bench.sh` while it runs** (bash reads it as it goes; the run ended with a syntax
  error after its data was written).
- **The dev server in a worktree can serve stale modules** after an edit: restart it before trusting a screenshot.
- **P2 follow-up found in passing:** the Low twins of the V5 section (`src/v5/lowTier.ts`, `LOW_SPEC`) compute the sun
  glint's half vector as `kL - kVv`; `vViewPosition` points to the camera, so it should be `kL + kVv`. It probably
  explains the flatter car paint P2's critique saw. Not changed here.
