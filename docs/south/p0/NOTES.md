# P0: Measure the lag honestly (PLAN_SOUTH.md)

Branch `claude/perf-south-25a9c5` (the `perf-south` worktree), cut from `night/city-realism-2` at `1ce6b8e`. Build measured:
`C:/Kuching3D-night-builds/p0` (`npx vite build` of this branch; P0 changes tools only, so the game is byte-for-byte the
night-2 game). Measured 2026-11-28 between 02:10 and 03:30 local time.

**P0 changed no game code.** It added measuring tools (below) and the numbers in this folder.

## The device

Huawei Y9 Prime 2019 (`STK-L22`), Android 10, Chrome 158.0.8127.42, `ANGLE (ARM, Mali-G51, OpenGL ES 3.2)`, on `adb`
(serial `K7ENW19708002130`). Its Chrome reports a 360×700 CSS-pixel viewport at DPR 3. The Low preset caps the pixel ratio
at 1.25, so the game draws **450×875 pixels**. With `--res=0.5` it draws 225×437.

The emulated bench is Edge 157 on the laptop (Intel UHD, ANGLE D3D11), 390×844 at DPR 3 (487×1055 drawn at Low), CPU
throttled 4×. That is the night-2 setup (`--mobile --quality=low --cpu=4`).

## Answer in short

- **The phone is GPU-bound on pixels, not on triangles.** At full Low resolution, frames are 21–36 ms median and
  33–59 ms p95. Most of each frame is the wait for the GPU ("other": 13–23 ms). Drawing a quarter of the pixels cuts p95 to
  25–32 ms. Hiding one layer at a time in the V5 views shows one cause: **the V5 section's PBR materials**. Without them the
  frame goes from 33.3 to 16.7 ms (30 → 60 fps). At half resolution, the same 223k V5 triangles are drawn at 60 fps.
- **The triangle counts are real.** 446–575 thousand per frame on Low, counted correctly. The growth since 2026-11-15
  (16–28k) is new content, mostly the V5 section (135–223k in old-town views).
- **Hitches while driving** on the phone: 1–2 frames over 100 ms per E run (worst 125–221 ms). They come from chunk-build
  slices up to 84 ms, plus 110–214 ms of main-thread time outside any timed JS.
- **Physics** is 1–2 ms per frame on the phone and never spiked there (max 4.5 ms). The 75 ms spikes in the emulated bench
  come from a feedback loop. Fixed 1/120 s sub-steps run up to 12 times after a slow frame, on a contended host.

## Where the time goes: drive bench, Low

`tools/dev/phone-bench.sh` runs 3 cold runs of A, C and E per resolution, alternating, with a cool-down before each run.
The emulated bench ran 2 pairs. All values are medians over runs; raw files are in `raw/`. Full tables: `raw/summary.md`,
`perf.json`.

| Device | Res | Scene | Median ms | p95 ms (each run) | Worst ms (each run) | >50 ms | >100 ms | Tris k | Calls |
|---|---|---|---|---|---|---|---|---|---|
| **phone** | 1 | A standing | **35.7** | **58.8** (57.1, 61.5, 58.8) | 72 (77, 72, 69) | 34 | 0 | 447 | 131 |
| **phone** | 1 | C block loop | **29.7** | **50.3** (49.4, 50.3, 50.5) | 84 (77, 123, 84) | 139 | 0 | 485 | 164 |
| **phone** | 1 | E central loop | **21.3** | **33.5** (33.5, 33.0, 35.0) | 191 (221, 191, 125) | 34 | 2 | 575 | 177 |
| phone | 0.5 | A | 21.0 | 31.8 (32.1, 31.7, 31.8) | 47 (47, 85, 38) | 0 | 0 | 447 | 131 |
| phone | 0.5 | C | 18.7 | 30.6 (30.8, 30.2, 30.6) | 108 (126, 108, 83) | 4 | 1 | 486 | 164 |
| phone | 0.5 | E | 16.9 | 25.2 (25.2, 25.5, 25.0) | 105 (105, 147, 93) | 16 | 1 | 576 | 178 |
| bench | 1 | A | 50.0 | 118.9 (131.6, 106.2) | 456 | 74 | 20 | 445 | 123 |
| bench | 1 | C | 32.4 | 75.5 (66.0, 84.9) | 1551 | 495 | 48 | 484 | 161 |
| bench | 1 | E | 22.4 | 58.2 (64.2, 52.1) | 1625 | 822 | 166 | 573 | 177 |
| bench | 0.5 | A | 24.2 | 52.8 (58.7, 46.9) | 97 | 19 | 2 | 446 | 123 |
| bench | 0.5 | C | 24.2 | 72.4 (104.8, 39.9) | 1017 | 318 | 75 | 489 | 161 |
| bench | 0.5 | E | 19.5 | 44.2 (67.7, 20.7) | 818 | 568 | 125 | 573 | 176 |

Milliseconds per frame by system (median over runs). "render" is the JS time inside `renderer.render` (draw-call
submission). "other" is the frame time that no timed system accounts for: the GPU wait, the browser's own work, and GC
outside timed calls.

| Device | Res | Scene | render | other | physics | life | camera | world.update | chunk build | v5.update | minimap |
|---|---|---|---|---|---|---|---|---|---|---|---|
| phone | 1 | A | 9.7 | **23.4** | 2.1 | 0.6 | 0.7 | 0.4 | 0.0 | 0.3 | 0.3 |
| phone | 1 | C | 8.0 | **18.3** | 1.5 | 0.7 | 0.6 | 0.7 | 0.3 | 0.3 | 0.2 |
| phone | 1 | E | 6.7 | **13.4** | 1.0 | 0.5 | 0.5 | 0.6 | 0.3 | 0.3 | 0.1 |
| phone | 0.5 | A | 8.3 | 11.6 | 1.2 | 0.4 | 0.5 | 0.3 | 0.0 | 0.2 | 0.2 |
| phone | 0.5 | C | 7.1 | 10.9 | 0.9 | 0.5 | 0.4 | 0.5 | 0.2 | 0.2 | 0.1 |
| phone | 0.5 | E | 5.7 | 9.7 | 0.6 | 0.4 | 0.4 | 0.5 | 0.2 | 0.2 | 0.1 |

**The bench is not a phone.** Its 4× throttled CPU makes chunk building about 3× slower than on the phone: the buildings
stage peaks at 700 ms on the bench against 209 ms on the phone. Its Intel GPU syncs inside `render` (14–34 ms there,
against 7–10 ms on the phone). And on 2026-11-28 the host was busy: in bench A, `camera` and `minimap` (untouched systems)
ran 2–5× their usual cost, and single frames reached 1.5–2.4 s. **Today's emulated numbers are noise above their medians**,
and the night-2 rule (alternating pairs, untouched buckets) is needed whenever the bench is used.

## The GPU split

Halving the render resolution (`--res=0.5`, a quarter of the pixels, same triangles and draw calls):

| Phone, Low | Median full → half | p95 full → half | GPU wait ("other") full → half |
|---|---|---|---|
| A | 35.7 → 21.0 ms | 58.8 → 31.8 ms | 23.4 → 11.6 ms |
| C | 29.7 → 18.7 ms | 50.3 → 30.6 ms | 18.3 → 10.9 ms |
| E | 21.3 → 16.9 ms | 33.5 → 25.2 ms | 13.4 → 9.7 ms |

**Pixels cost more than geometry on the Mali-G51.** Half of the GPU wait goes with three quarters of the pixels. What is
left (about 10 ms, plus 6–8 ms of JS draw submission) is geometry and fixed cost.

Layer by layer on the phone (`tools/dev/layer-probe.ts --cdp --timing`: hide one layer, 3 s of frames; Chrome on this
phone presents at 16.7 / 33.3 ms steps):

| View (phone, full res) | All drawn | Without the V5 kit | Without any other single layer |
|---|---|---|---|
| 03 Carpenter Street (432k tris) | 33.2 ms | **16.7 ms** | 33.2 ms (buildings, furniture, life, roads, terrain, trees, …) |
| 14 Jalan China (392k tris) | 33.3 ms | **16.7 ms** | 33.2–33.3 ms |
| 02 Main Bazaar (320k tris) | 16.7 ms | 16.6 ms | 16.6–16.7 ms |
| 03 and 14 at half resolution | 16.6 ms | 16.6 ms | 16.6 ms |

So in the V5 section, **its materials' per-pixel cost** pushes the phone from 60 to 30 fps: every V5 material is a
`MeshStandardMaterial` (PBR with the environment map) in `src/v5/materials.ts`. The 223k triangles do not: at half
resolution they are drawn at 60 fps.

## Per-layer table (emulated bench, Low, 390×844; triangle counts do not depend on the device)

`tools/dev/layer-probe.ts` intercepts every draw call of one frame. Counts are thousands of triangles / draw calls.
"structure" is kerbs, drains, bridges, shore walls and hero near-props. Signals are part of the furniture mesh; their
share is the difference from `?signals=0`.

| Layer | 03 Carpenter Street | 14 Jalan China (control) | 02 Main Bazaar |
|---|---|---|---|
| terrain | 3.5k / 7 | 2.8k / 6 | 2.8k / 6 |
| water | 0 / 0 | 0.6k / 4 | 0.1k / 1 |
| roads (asphalt, paving, markings) | 19.8k / 23 | 10.0k / 14 | 12.4k / 16 |
| structure | 18.6k / 6 | 11.4k / 5 | 12.7k / 4 |
| buildings (chunks) | **105.9k** / 19 | 42.7k / 13 | **100.3k** / 15 |
| **V5 kit** (Jalan China / Carpenter section) | **198.3k** / 23 | **223.4k** / 26 | **134.9k** / 19 |
| landmarks | 0.6k / 1 | 13.3k / 3 | 0 / 0 |
| furniture (incl. signals) | 56.4k / 14 | 44.4k / 10 | 27.8k / 8 |
| of which signals | 2.0k | 0.3k | 1.5k |
| trees | 4.4k / 1 | 15.5k / 2 | 5.1k / 1 |
| dressing and signs | 0.2k / 3 | 0.0k / 1 | 0.1k / 1 |
| life (traffic, walkers, parked) | 23.1k / 6 | 22.1k / 6 | 23.1k / 6 |
| player, sky | 0.5k / 1 | 2.1k / 15 | 0.5k / 1 |
| **total** | **431k / 104** | **388k / 105** | **320k / 78** |

Inside the V5 kit (view 14), by material: paint 69.8k, plaster 43.5k, **overhead wires 31.6k (one draw call, a few
pixels wide on screen)**, gold 15.4k, glow 13.2k, foliage 12.8k, timber 11.3k, car paint 8.8k, concrete 8.4k.

All 14 tour views (`raw/layers-bench-low.txt`): 59–133k triangles outside the old town, 237–431k in and near it.
Life is about 22k in every view, because its instanced meshes are drawn whole (`frustumCulled = false`). Chunks loaded:
13–29.

### Are the 446–575 thousand triangles real?

**Yes.** `renderer.info.autoReset = false` (`src/main.ts:59`), and `renderer.info.reset()` runs just before the frame's
single render (`src/main.ts:830`). At Low there is one `renderer.render(world)` per frame, no shadow pass and no
composer, so `info` holds exactly one frame. The probe's sum of every draw call equals `renderer.info` at the next
`world.update` in all 14 views.

The 2026-11-15 figure (16–28k, `docs/PERFORMANCE.md`) was also counted correctly: then `autoReset` was on and there was a
single render. The scene really has grown, by the V5 section (added 2026-11-16: 135–223k in old-town views), the
heritage and hero buildings (~100k near Main Bazaar), furniture (26–56k), life (~22k) and landmarks.

## The physics spike (75 ms in standing scene A)

**Cause: sub-stepping that grows with the previous frame's length, on a contended host.** `VehiclePhysics.update`
(`src/vehicle/VehiclePhysics.ts:278`) runs fixed 1/120 s sub-steps over `dt`, and `dt` is capped at 0.1 s
(`src/main.ts:733`). So a frame after a slow one runs up to 12 sub-steps. Each sub-step does about 10 ground queries
(`occupancy` 5, `settle` 4), a `boxContact` over the walls of the 3×3 chunks (a closure per edge) and a water test. That
is the case even when the car is parked.

In emulated A (`raw/physics-A-2.json`, `--physics-detail`), physics took a median **0.6 ms after a frame under 40 ms and
9–10 ms after a frame of 70 ms or more**. 20 of the 25 physics frames over 20 ms followed a frame of over 50 ms (the other 5 sat in contention bursts), and `ground` (`phys.ground`)
was the largest share. Under 4× throttling with the host busy, a 100 ms frame (render or contention) is followed by
12 slow sub-steps: 50–77 ms.

It is not GC. Major GCs (heap drops of 27–33 MB, about every 10 s) landed outside the physics call, in frames of
15–30 ms. **On the phone it does not happen:** physics is 1.0–2.1 ms per frame, max 4.5 ms in 18 scenario runs, with
one 47 ms frame in E at half resolution (run 1).

Suggested fix (P1 or P3, small): no sub-steps for a car at rest (`vf = vl = 0`, no input), and/or cap the sub-steps per
frame (for example 4, then stretch `h`). The query cost itself can drop by caching the 3×3 wall list per frame and
removing the per-edge closure in `boxContact`.

## Budgets (proposed from the phone numbers; owner to confirm)

| Budget | Phone today (Low, full res) | Proposed | Reachable? |
|---|---|---|---|
| p95 frame, A / C / E | 58.8 / 50.3 / 33.5 ms | **≤ 33 ms** in each | **Yes, with two cuts:** V5 materials cheaper on Low (hiding them takes the V5 views to 16.7 ms), plus render scale 0.75–1 from P3. Half resolution alone already gives 31.8 / 30.6 / 25.2 ms. |
| Median frame | 35.7 / 29.7 / 21.3 ms | ≤ 25 ms | Yes with the same cuts (half res: 21.0 / 18.7 / 16.9 ms) |
| Worst frame while driving (C, E) | 84–221 ms, 1–2 frames > 100 ms per E run | **no frame > 100 ms** | Yes, with P1: build slices reach 84 ms, plus untimed stalls of 110–214 ms that P1 must first attribute (phone trace) |
| Triangles in view (Low) | 447–576k | **≤ 250k** | Yes, with the V5 kit and old-town LOD of P2. It is not the phone's main GPU cost (see the GPU split), but it drives memory and the JS draw cost. |
| Draw calls in view (Low) | 131–178 | **≤ 120** | Yes: merge the V5 kit's per-material meshes beyond about 100 m; drop far furniture. |
| JS draw submission ("render") | 6.7–9.7 ms | ≤ 6 ms | Follows the draw-call budget |
| Render scale floor for P3 | – | ≥ 0.75 of Low's 1.25 | 0.5 (225×437 pixels) meets the p95 alone, but it is blurry on a 6.6" screen |

**Plainly:** this phone cannot hold 33 ms p95 in the old town at full Low resolution by cutting triangles alone. The cost
there is pixel shading, not geometry. With a Low-preset V5 material (Lambert-like, no environment reflections) and the
P3 render-scale step, the budgets above are within reach.

**Suggested change of emphasis for P2:** start with the V5 section's Low-tier materials (the largest GPU win measured),
then LOD for the V5 kit (wires 31.6k in one call, paint 70k) and the old-town buildings, then the outer ring.

## P1: Web Worker or offline bake?

**Recommendation: a Web Worker that builds typed arrays.** Bake offline only P2's far LOD (simple box buildings), as the
plan already says.

Why:
1. **The builders already nearly fit a worker.** `RoadBuilder`, `StreetEdges`, `BuildingBuilder`, `StreetFurniture`,
   `VegetationBuilder`, `TerrainBuilder` and `district/*` write plain number arrays (`GeoBuf` in `Materials.ts`) and
   use three.js only for maths (`Vector3`, `Color`, `Matrix4`), which works in a worker.
   - Inputs: the chunk JSON, `HeightMap.sample` (the whole-map grid, 0.26 MB, sent once), `CollisionWorld.inWater` /
     `insideBuilding` (the worker can keep its own `CollisionWorld` fed from the same chunk data), the quality preset,
     the URL flags (`roadsEnabled`, `signalsEnabled`, `m5Enabled`), `v5Exclusion`, and the landmark list
     (`replacesBuilding`, `replacesRoadStructure`). All are plain data.
   - What must stay on the main thread: canvas atlases and labels (`CityAtlas`, `HeritageAtlas`, `SignAtlas`,
     `places/Labels.ts`) and the final `BufferGeometry`/`Mesh` wrapping.
   - The worker can also fetch and parse the chunk JSON, which takes `JSON.parse` and `col.add` (up to 9.7 ms on the
     phone) off the main thread.
2. **A bake would be large.** Measured GPU geometry per built chunk: a high-detail chunk is a median **1.35 MB**, and the
   old-town chunks are 7.8–8.6 MB. A low-detail chunk is about 90 kB. Today a chunk's JSON is about 13 kB (6.9 MB for all
   513).
   - Even quantized and compressed (an estimated 4–6×), high detail would be about 250–350 kB per chunk, 20–30× today's
     download, and twice that again after S2.
   - Every preset (Low/Medium/High differ in tree density and low-only branches) and every `?flag=0` switch would need
     its own bake.
   - Each change to a hand-built district would need a re-bake, and a phone on mobile data would download about 1 MB per
     chunk border crossed.
3. **The phone's build work is moderate.** The worst single job is about 314 ms in total (buildings stage 209 ms, roads
   98 ms, decor 103 ms), spread over slices of up to 63–84 ms. The phone has 8 cores (2 big, 6 little), so one worker on
   a spare core removes nearly all of it from the frame.

**Order for the one-day trial:** the roads stage first (`buildRoads` + `streetEdges` + `buildShore` →
`{position, normal, color, uv, index}` per material group, transferred). Measure on the phone with
`tools/dev/phone-bench.sh`.

**Before the trial, attribute the untimed stalls.** The phone's 110–214 ms "other" frames are not chunk-build JS.
Candidates: first-draw buffer uploads of a new chunk (two cases had a chunk built that frame), major GC, or the browser.
Record a phone trace (`drive-bench.ts --cdp ... --trace=file.json` should work over CDP, untested) and read it before
deciding P1's scope. Also make the "reuse buffers" (treadmill) part of P1 conditional on what that trace shows.

## Phone tour ("before" picture)

`phone-tour/*.jpg`, `sheet-phone.jpg`: the frozen 14-view tour, shot on the phone (`shots.ts --cdp --quality=low`),
in portrait 360×700 with the touch HUD. Frames per second at the moment of each shot: 37 (14 Jalan China), 41 (03),
47 (13), and 50–60 elsewhere (`raw/phone-tour.txt`).

## Tools added in P0 (game code unchanged)

- `tools/dev/drive-bench.ts`: new options.
  - `--cdp=<url>`: drive the phone's Chrome. It opens and closes its own tab, serves `no-store`, and uses a
    host-guarded init script.
  - `--res=<f>`: render-resolution factor.
  - `--adb=<serial>`: battery, CPU and GPU temperatures and thermal status before and after each scenario.
  - `--cool=<°C>`, `--cool-cpu=<°C>`: wait before the run until the phone has cooled.
  - `--physics-detail`: split physics into car update, box contact, ground, road lookup and model sync.
  - New buckets: `life`, `play`, `gps` and `other` (untimed: the GPU wait).
  - Per-frame GC detection: the heap shrinking inside a timed call (`gcFrames`, `gcWorst`).
  - `frameTimes` now also carry heap, physics, render and other.
- `tools/dev/phone-bench.sh <dist> <out> [runs]`: the phone series (alternating full/half resolution, cool-down, adb
  set-up).
- `tools/dev/layer-probe.ts`: per-layer triangles and draw calls of one real frame per tour view.
  - It lists every render pass and checks `renderer.info`.
  - V5 kit by material, and geometry bytes per built chunk.
  - `--timing`: GPU cost per layer by hiding it.
  - Also takes `--cdp`, `--res` and `--query`.
- `tools/dev/shots.ts --cdp=<url>`: the tour on the phone.
- `tools/dev/p0-summary.ts <raw> <perf.json>`: medians over runs and Markdown tables.

## Pitfalls for the next session

- **The phone:** Chrome must be open on the phone for `chrome_devtools_remote` to exist
  (`adb shell cat /proc/net/unix | grep devtools_remote`). Launching it with
  `adb shell am start -n com.android.chrome/com.google.android.apps.chrome.Main -d about:blank` is enough; no setting was
  changed. Screen timeout on this phone is already at the maximum, so it did not sleep.
  The owner's own tabs stay open. The tools open one tab and close only that one, and their `localStorage` init script
  checks the host first, so other sites are not touched.
- **adb ports:** `adb reverse tcp:<port> tcp:<port>` for every server port the phone loads (drive-bench serves its own port;
  `shots.ts` needs a `vite preview`). `tools/dev/phone-bench.sh` sets both.
- **Cold on the phone:** the phone's HTTP cache cannot be cleared for one origin over CDP without clearing the owner's
  whole cache, so the bench serves `no-store` over `--cdp`. Every run downloads again over USB, but the GPU program cache
  on disk stays warm after the first run. Run 1 of the first series was the only fully cold run.
- **Heat:** the phone charges over USB, so the battery stays at 32–34 °C and barely cools. Cooling is gated on battery
  ≤ 32 °C and big-core CPU ≤ 42 °C. It took 5–7 min between runs. CPU and GPU reach 55–62 °C in scenario E, and Android's
  `Thermal Status` stayed 0 (no throttling) in every run.
- **Host noise:** during P0 the laptop was 50–77 % busy (Docker, OneDrive, other agent sessions). Emulated runs showed
  single calls of 500–960 ms landing in physics, `v5.update` or render at random. Phone numbers are not affected (the
  laptop only serves files), so **use the phone for budgets** and the emulated bench only as a same-day A/B check, in
  alternating pairs.
- **Piping tool output into `head` kills the tool** (SIGPIPE through `tee`): write to a file and read it afterwards.
- **`renderer.info` is right as it is:** `autoReset = false` plus `info.reset()` just before the frame's render
  (`src/main.ts:830`). The bench reads it at the next `world.update`. The layer probe's per-draw sum equals it exactly.
- **Unit tests in this worktree:** 330 of 332 pass. The 2 failures in `tests/unit/landmarks.test.ts` read
  `data-src/osm/kuching.json`, the git-ignored raw OSM cache, which a fresh worktree lacks. Copy it from the main folder
  (read-only use) if P1 needs them.
- **The emulated bench is not the budget measure any more.** Use `tools/dev/phone-bench.sh` for every P1–P3 budget
  check (about 35 min for 3 runs per resolution, mostly cool-down).
- Docs are LF. In the Bash tool, a heredoc'd Python patch with `\n` in strings failed; use the Edit tool.
