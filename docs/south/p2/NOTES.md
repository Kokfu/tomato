# P2: Lighter frames (PLAN_SOUTH.md)

Branch `claude/perf-south-p2-b406f8`, cut from P1's commit `0f6143b`. Builds measured: `C:/Kuching3D-night-builds/p2-base`
(`npx vite build` of `0f6143b`, the P1 game) and `C:/Kuching3D-night-builds/p2` (this branch). Phone: the owner's Huawei
Y9 Prime 2019 (Mali-G51, Chrome 158) on adb, Low preset, full Low resolution (450×875). Measured 2026-11-28.

**Status: DONE, budgets only partly met** (plainly, below). Phone, Low, full Low resolution, 3 cold runs each, the P1
build and this one on the same morning:

| Budget | P1 | P2 | Met? |
|---|---|---|---|
| p95 ≤ 33 ms in A / C / E / F | 62.6 / 50.8 / 34.6 / 34.5 | **38.9 / 37.8 / 34.6 / 34.5** | **No.** A −24, C −13 ms; E, F unchanged, 1.5 ms over |
| median ≤ 25 ms | 35.4 / 29.8 / 22.8 / 23.2 | **29.5 / 26.8 / 22.1 / 23.4** | E, F yes; A, C no |
| ≤ 250k triangles in the 14 tour views | 4 views over (320–429k) | 4 views over: 02 294k, 03 405k, 06 292k, 14 363k | **No** (the V5 old-town section) |
| ≤ 120 draw calls in the 14 tour views | max 112 | **max 110** | Yes (it already held) |
| no frame > 100 ms from building or uploads | 0 | 0 from building; **1 classed "upload"** (E: a small chunk swapped in one frame, 751 KB, the frame before) | See "Slow frames" |

**Why the p95 budget is not met on this phone.** Chrome on the Mali-G51 presents at vsync steps (16.7 / 33.3 / 50 ms), so a
frame that misses 60 fps measures 33.3 ms plus jitter: "p95 ≤ 33 ms" really means "95 % of frames at 60 fps". In E and F
the frames are 2 vsyncs about 40 % of the time and the GPU side ("other", 13.7 / 14.8 ms) did not move: those drives are
mostly outside the old town, where every P2 cut that saved GPU time (the V5 materials, the sky order) has little to work
on, and JavaScript is 11–13 ms of every frame (draw submission ~9 ms, about 70 µs per draw call). In A and C (the old
town) P2 cut 13–24 ms of p95, but with the whole V5 section hidden the mean frame in tour views 03 and 14 is still about
21 ms. What reaches the budget is resolution: at half resolution P0 measured p95 31.8 / 30.6 / 25.2 ms (A / C / E). So
the rest is **P3's adaptive render scale** (budget floor 0.75 of Low's 1.25), not more cuts that would show.

## What was done, in order, with what each step gained on the phone

Every step is a swap or a small hook; Medium and High draw exactly what they drew before (checked by pixels, below),
except the two "every preset" steps (sky order, life culling), which change no pixel either.

1. **A cheaper material tier for the V5 section on Low** (`src/v5/lowTier.ts`, flag `?lowmat=0`).
   - Every V5 material gets a `MeshLambertMaterial` twin that runs **the same `onBeforeCompile` patch** as its PBR
     original (`materials.ts` is not touched): procedural plaster, tiles, timber, paving, night windows, street wash,
     wet sheen. Only the lighting model changes: Lambert diffuse (as the rest of the city), no GGX and no environment
     map (`scene.environment` only reaches `MeshStandardMaterial`). In their place, a cheap analytic reflection: the
     hemisphere light's sky and ground colours (plus a band of facade colour at the horizon, as the PBR environment's
     facade ring) through Schlick Fresnel, and a normalised Blinn-Phong glint of the sun, both scaled by the material's
     own roughness, metalness and env strength. A metal's diffuse is `albedo × (1 − metalness)` as in the PBR material.
   - The twins are swapped in on the section's meshes after each build and on a preset change (`V5Controller`
     `applyLowTier`), and swapped back for Medium/High. Program cache key `<original>-lam`.
   - Desktop side by side (Low, PBR left, twins right): same colours and detail; car glass reads a little greyer
     (the PBR environment's sky is bluer in the windscreens). `raw/lowmat-*.jpg`.
   - **Phone, scene A (standing in Jalan China), 2 alternating pairs:** median 34.7 / 36.1 → 30.3 / 31.6 ms, p95
     59.1 / 61.9 → 45.0 / 43.0 ms (with step 6). "other" (GPU side) 23.4 → 17.8 ms per frame. (Quick A/B runs while
     building the steps: `raw/ab/`.)
2. **Upload the V5 section ahead** (`uploadAhead` in `lowTier.ts`, called by `V5Controller.setMode`). After a build every
   mesh of the section is drawn once with frustum culling off (restored by its own `onAfterRender`), and the textures
   held in shader uniforms (detail texture, photographic asphalt, which `prepareForDraw` cannot see) are uploaded with
   `initTexture`. At start-up that frame is behind the loading screen. Removes P1's 94 ms first-view frames in E (4.2 MB
   of buffers and a 4 MB texture uploaded inside `render`). All presets.
3. **Fewer draw calls in the old town on Low** (`?lowmerge=0`): the meshes of the three landmark models (temple, food
   court, opera stage: about 35, one per material each) are merged with each other by material (about 15); their meshes
   are hidden, their tagged roots stay. (First tried: merged into the street's own meshes, which saved more calls in
   scene A, 131 → 108, but drew the models' triangles whenever the street was in view, +18–20k in tour views 03, 06 and
   14; measured as build "p2a" below. Scene A's average draw calls: 131 (P1), 108 (p2a), 121 (final).) And (`?lowwires=0`) the overhead cables, 18 mm three-sided
   tubes, become one-pixel lines through the tube centres. **Finding:** P0's "overhead wires 31.6k triangles" is the
   whole `wire` material (lantern caps and other small black lathe parts); the cables themselves are only about 8k
   triangles (1,340 segments).
4. **Simplification was tried and dropped** (offline test, `meshoptimizer` on the section's real geometry): at 1 / 2 / 4 cm
   absolute error with pruning, the kit goes from 301k to only 281k / 262k / 237k triangles, because it is made of real
   boxes (joinery, railings, mouldings), not of redundant mesh. A per-block distance LOD is not possible without either
   more draw calls (the blocks are diagonal polygons, so no single draw range per material covers "the near blocks") or
   building the kit per block in `V5Scene.ts` (a night-3 file). Not done; see "Left for later".
5. **The sky is drawn last** (`src/world/lighterFrames.ts`, one hook line in `main.ts`, `?skylast=0`). The sky dome had
   `renderOrder = -10`, so its fragment shader (five octaves of cloud noise, the sun glow) ran on every pixel of the
   screen before the city covered most of them. Its vertices are on the far plane (`p.xyww`), so drawn after the opaque
   surfaces it passes the depth test only where nothing was drawn: the same picture. Phone, layer timing: the sky cost
   2.9 ms of the mean frame in view 14. Scene A, 2 pairs: median 30.6 / 30.3 → 29.1 / 29.5 ms. All presets.
6. **Life's instanced meshes are culled per instance** (`src/life/LifeRender.ts`, `?lifecull=0`). Every vehicle and walker
   of the neighbourhood was drawn in every view (`frustumCulled = false`, about 22k triangles). Now an instance whose
   ball (plus 5 m, 26 m at night for the headlight beam) is outside the last frame's view (taken in the contact-shadow
   mesh's `onBeforeRender`) is left out of the instance buffers. Life in the tour views: 22–26k → 2–7k triangles.
   All presets (the 5 m margin keeps a culled car's shadow out of view).
7. **P1's leftover millisecond** (`ChunkManager`, 3 lines): a mesh that `preUpload` has already sent to the GPU is not
   drawn again with frustum culling off when it is shown (the V8 warm-up draw is kept for small chunks, which are
   uploaded when shown).
8. **Tried and turned off:** opaque draws nearest first on Low (`?lowsort=1`). three.js orders opaque draws by material
   before depth; drawing nearest first should save shading on the Mali, but on the phone it was slower (scene A median
   30.3 / 31.6 → 32.5 / 32.9 ms): the extra program switches cost more than the overdraw saved.

Not done from the coordinator's list: the outer-ring merged mesh per chunk (4) and small-on-screen culling of furniture
(5), see "Left for later".

## Before and after (phone)

`tools/dev/phone-bench.sh` (`SCEN=A,C,E,F RES=1 COOL=36 COOL_CPU=42 EXTRA="--gl-calls --who-geo"`), `tools/dev/p1-summary.ts`
→ `perf.json`, `raw/summary.md`, raw runs in `raw/series/`. **p1** = the P1 build, **p2** = this build. **p2a** = an earlier
P2 build in which the landmark models were merged into the street's own meshes (step 3, first form): it drew 18–20k more
triangles in tour views 03, 06 and 14 for one or two fewer draw calls there, so the final build merges them only with each
other; it measured the same within noise except A's p95 (40.1 there, 38.9 final).

| Build | Scene | Runs | Median ms | p95 ms (each run) | Worst ms (each run) | >100 ms (each run) | Frames over 100 ms by cause |
|---|---|---|---|---|---|---|---|
| p1 | A | 3 | 35.4 | **62.6** (62.6, 61.8, 63) | 71.7 (77.7, 66.5, 71.7) | 0, 0, 0 | – |
| p1 | C | 3 | 29.8 | **50.8** (51.3, 50.8, 50.8) | 144.2 (148.5, 102.3, 144.2) | 1, 1, 1 | other 3 |
| p1 | E | 3 | 22.8 | **34.6** (33.7, 35.2, 34.6) | 99.9 (99.9, 88, 123.5) | 0, 0, 1 | other 1 |
| p1 | F | 3 | 23.2 | **34.5** (34.5, 35.3, 34.2) | 76.7 (76.7, 65.8, 99) | 0, 0, 0 | – |
| p2a | A | 3 | 29.4 | **40.1** (40.1, 39.8, 40.7) | 56.8 (56.8, 66.8, 54.2) | 0, 0, 0 | – |
| p2a | C | 3 | 26.7 | **37.7** (37.9, 37.1, 37.7) | 128.5 (94.1, 143.6, 128.5) | 0, 1, 1 | other 2 |
| p2a | E | 3 | 22.1 | **34.9** (35.2, 33.3, 34.9) | 98.5 (87.1, 98.5, 103.1) | 0, 0, 1 | other 1 |
| p2a | F | 3 | 22.8 | **34.5** (34.2, 34.5, 34.5) | 69.4 (74.2, 69.4, 69) | 0, 0, 0 | – |
| p2 | A | 3 | 29.5 | **38.9** (44.4, 38.9, 38.7) | 51.1 (54.7, 51.1, 49.4) | 0, 0, 0 | – |
| p2 | C | 3 | 26.8 | **37.8** (37.8, 37.3, 38) | 99.4 (119.9, 99.4, 82.4) | 1, 0, 0 | other 1 |
| p2 | E | 3 | 22.1 | **34.6** (34.1, 34.6, 35.1) | 111.9 (111.9, 127.9, 86.7) | 1, 1, 0 | other 1, upload 1 |
| p2 | F | 3 | 23.4 | **34.5** (34.5, 35, 34.3) | 68.1 (67.6, 68.1, 77.5) | 0, 0, 0 | – |

Frames by vsync step (share of all frames of the 3 runs; 1 = 16.7 ms, 2 = 33.3 ms, 3 = 50 ms or more):

| Scene | P1: 1 / 2 / 3 vsyncs | P2: 1 / 2 / 3 vsyncs |
|---|---|---|
| A standing (Jalan China) | 12 / 60 / 28 % | 20 / 76 / 4 % |
| C block loop (old town) | 33 / 55 / 12 % | 43 / 55 / 2 % |
| E central loop | 60 / 39 / 1 % | 60 / 38 / 1 % |
| F fast trunk road | 57 / 42 / 1 % | 58 / 40 / 1 % |

Milliseconds per frame (medians over runs), P1 → P2: JavaScript draw submission (`render`) A 10.7 → 9.8, C 8.7 → 8.5,
E 7.3 → 7.4, F 6.5 → 6.9; the GPU side ("other") A 23.8 → 16.8, C 18.0 → 14.7, E 13.8 → 13.7, F 14.8 → 14.8. Draw calls
(average in the run) A 131 → 121, C 110 → 109, E 92 → 93, F 75 → 74.

### Slow frames
All frames over 100 ms are "other" (whole-frame GPU-process stalls, as in P1) except one: in E run 2 a 127.9 ms frame came
right after a frame that swapped a chunk to another detail level (23 buffers deleted, 751 KB uploaded at once: a chunk
small enough for P1's 1 MB-a-frame budget is uploaded when shown). P1's classifier calls it "upload" because the frame
before sent over 500 KB; P1's own 148 ms C frame had the same pattern at 477 KB and counted as "other". Nothing in P2
changes that path. If P3 wants it gone: lower `uploadBytesPerFrame` to about 0.5 MB, or slice small chunks too.

### Triangles and draw calls in the 14 tour views (phone, `layer-probe.ts --cdp`, one frame each)

| View | P1 tris k / calls | P2 tris k / calls | V5 kit P1 → P2 | life P1 → P2 |
|---|---|---|---|---|
| 01-waterfront | 113 / 69 | 96 / 67 | 0k/0 → 0k/0 | 20.1k → 2.7k |
| 02-main-bazaar | 320 / 78 | 294 / 77 | 135k/19 → 127k/20 | 23.1k → 5.5k |
| 03-carpenter-street | 429 / 105 | 405 / 103 | 198k/23 → 190k/24 | 21.2k → 4.8k |
| 04-india-street | 71 / 43 | 51 / 41 | 0k/0 → 0k/0 | 24.0k → 3.9k |
| 05-jalan-gambier | 157 / 107 | 137 / 105 | 17k/2 → 17k/2 | 23.1k → 2.4k |
| 06-plaza-merdeka | 320 / 99 | 292 / 99 | 134k/18 → 126k/19 | 26.0k → 6.1k |
| 07-padungan-cat-statue | 102 / 74 | 78 / 71 | 0k/0 → 0k/0 | 27.1k → 2.7k |
| 08-kuching-mosque | 70 / 47 | 48 / 44 | 0k/0 → 0k/0 | 26.1k → 3.9k |
| 09-satok | 66 / 47 | 51 / 47 | 0k/0 → 0k/0 | 26.4k → 10.9k |
| 10-the-spring | 61 / 36 | 45 / 34 | 0k/0 → 0k/0 | 19.1k → 2.4k |
| 11-residential-overture | 84 / 56 | 72 / 55 | 0k/0 → 0k/0 | 22.1k → 10.4k |
| 12-trunk-road-openg | 94 / 67 | 77 / 65 | 0k/0 → 0k/0 | 21.1k → 3.8k |
| 13-river-to-dun | 239 / 84 | 215 / 80 | 27k/12 → 27k/12 | 24.1k → 0.8k |
| 14-jalan-china-control | 393 / 112 | 363 / 110 | 223k/26 → 216k/28 | 23.1k → 1.1k |

Life now costs 1–11k triangles instead of 19–27k in every view. What is left over 250k is the hand-built V5 section in
views 02, 03, 06 and 14 (126–216k of it): see step 4 for why it was not cut.

### Desktop, Medium and High: unchanged
`raw/pixel-compare-desktop.txt`: the 14-view tour at 1280×720 shot from both builds. Medium: 0.0–0.4 % of pixels differ by
more than 40 levels (walkers and traffic). High: P1 against P2 differs as much as P1 against itself in a second pass
(0.0–4.2 %, all walkers and traffic). **Open question:** two P2 shots on High (view 13 in the
first full pass, view 12 in a later pass) were an empty canvas with the HUD on top; that is 2 empty shots in 8 High passes
over those views for P2 and 0 in 6 for P1. Six more P2 passes had none, and P1 met the same kind of empty capture once
over CDP, so it may be the screenshot glitch; but the cause was not found. P3 should shoot views 11–13 on High ten times
with `?skylast=0&lifecull=0` and without, before relying on it.


## Where the phone's frame goes now (scene A, P2 build)

- JavaScript is about 12–13 ms of every frame, steady (`render` 9.4–9.8 ms of it: 120–130 draw calls at roughly 70 µs
  each on this phone). The rest is "other": the GPU process and the GPU (17.8 ms average). Frames are 1, 2 or 3 vsyncs;
  the 3-vsync frames (which set p95) have the same JS time and longer "other".
- Layer timing (`layer-probe.ts --timing --layers=…`, mean frame, which shows changes the vsync-stepped median hides):
  hiding the V5 kit still saves 4–6 ms of the mean in views 03 and 14; of that, the procedural surface detail is
  0.7–1.7 ms (`?lowsurf=0`, diagnostic); hiding the chunk buildings saves 1–2 ms. **With the V5 kit hidden entirely
  the mean frame is still about 21 ms** in both views: the rest of the scene plus 12 ms of JS.
- No GPU timer queries on this phone (`EXT_disjoint_timer_query_webgl2` absent), and synchronous `readPixels` timing
  scatters by ±20 %; the layer probe's `--gpu` mode is kept but is not a reliable measure on this device.

## Quality: the phone tour, critiqued blind

`phone-tour/` (P2, shot on the phone, `shots.ts --cdp --quality=low`), `sheet-phone.jpg`, and `sheet-before-after-1.jpg` /
`-2.jpg` (left P0's phone tour, right P2's). P0 did not score its phone tour, so both tours were scored in one pass by a
reviewer subagent that saw each view as an unlabelled left/right pair (sides shuffled per view, key kept outside its
reach) and was not told what changed. Scores are 1–5 realism, the kuching-city-tour rubric.

| View | P0 | P2 | Same street? | Differences the reviewer saw (unblinded) |
|---|---|---|---|---|
| 01 waterfront | 2.5 | 2.5 | yes | none |
| 02 Main Bazaar | 3.0 | 3.0 | yes | one thin pole or cable line at the upper left in P2 (sampling) |
| 03 Carpenter Street | 2.5 | 2.5 | yes | none |
| 04 India Street | 2.5 | 2.5 | yes | an overhead cable reads as dots in P2, a faint stub in P0 (no V5 kit in this view: sub-pixel sampling of a chunk cable) |
| 05 Jalan Gambier | 2.5 | 2.5 | yes | none ("glass, shutters and car paint look the same") |
| 06 Plaza Merdeka | 2.0 | 2.0 | yes | none |
| 07 Padungan | 3.0 | 3.0 | yes | none |
| 08 Kuching Mosque | 3.0 | 3.0 | yes | none |
| 09 Satok | 2.0 | 2.0 | yes | none |
| 10 The Spring | 1.5 | 1.5 | yes | none |
| 11 residential | 2.5 | 2.5 | yes | none |
| 12 trunk road | 3.0 | 3.0 | yes | none |
| 13 river to DUN | 2.5 | 2.5 | yes | none |
| 14 Jalan China | 3.5 | 3.5 | yes | P0's parked cars have strong glossy highlights and richer paint, P2's look flatter and more matte (P0 better); P2's lantern cables are continuous lines, P0's break into dashes (P2 better) |

**No view dropped; the old-town views 02–05 and 14 read as the same streets.** The one visible loss is the shine of the
parked cars' paint in Jalan China on Low (the analytic reflection is weaker than the PBR environment on car paint); the
gain is the cables. Not softened further: equal score, and a stronger glint can be tuned in `LOW_SPEC` (`lowTier.ts`)
if the owner minds. The reviewer's worst-problem lists per view are in `raw/critique-blind.md`.

## Files

New:
- `src/v5/lowTier.ts`: the Low twins, the landmark merge, cables as lines, `uploadAhead`, `frontToBack` (off).
- `src/world/lighterFrames.ts`: the sky order.
- `tests/unit/p2-lighter.test.ts`: tube detection, sort order, flags, sky order.

Changed (shared files, with merge advice for night 3, in order of risk):
1. `src/v5/controller.ts` (not a night-3 file): `lowTier` field, `applyLowTier()` after each build and in `setTier`,
   `uploadAhead` after `build` in `setMode`, `lowTier.update` in `update`. No conflict expected.
2. `src/main.ts` (**N3-M3 has uncommitted edits**): two added lines, the import and `lighterFrames(world)` after
   `world.chunks.renderer = renderer;`. CRLF kept. Merge by hand if the context moved: the call only needs `world.sky`.
3. `src/world/ChunkManager.ts` (**N3-M2 `f11f151` adds `patchPlacesData` in `fetchChunk`**): three lines in `preUpload`,
   `install` and `addDecorations`, far from `fetchChunk`. CRLF kept.
4. `src/life/LifeRender.ts` (not a night-3 file; the icons commit `43128c0` changed `Life.ts`, not this file): the
   culling fields, `seen()`, the `onBeforeRender` hook and three loops in `sync`.
5. `src/v5/materials.ts`, `V5Scene.ts`, `WorldManager.ts`, `Materials.ts`, `BuildingBuilder.ts`, `StreetFurniture.ts`,
   `Rain.ts`, `WaterBuilder.ts`: **not changed.**

**How N3-M3's material changes reach the Low tier:** the twins run the original material's `onBeforeCompile`, so a new
night-light or rain term in `src/v5/materials.ts` appears on Low too, with no change here, as long as it uses symbols
both shader types have (`diffuseColor`, `totalEmissiveRadiance`, `vWp`, `vWn`, `normal`, `vViewPosition`, the ENV
uniforms). Two things to check after the merge:
- a term that reads `roughness`, `metalness` or `material.*` (PBR-only names) fails to compile in the twin: rewrite it to
  use `kRough` / `kMetal`, or add a `.replace` for it in `twin()` in `lowTier.ts`;
- a new V5 material name works automatically (twins are made per material on first use).
Then compare `?lowmat=0` and the default at night and in rain on Low.

Tools: `tools/dev/layer-probe.ts` (`--gpu`, `--layers=`, mean frame time in `--timing`), `tools/dev/shots.ts` (`--url`
with `?x=0` parameters no longer loses `=0`, the same fix as N3-M2's `f11f151`).

## Verification

- `npm run typecheck` clean; `npm test` 343/343 (new: `tests/unit/p2-lighter.test.ts`, 5 tests).
- e2e (`PUBLIC_PORT=5174`, `raw/e2e.txt`, `raw/e2e-touch-final.txt`): desktop-1920 gameplay, driving (with streaming),
  landmarks, district, opmode, m6-life, shader-prep 37/37; production (laptop-1366) 2/2; touch-lowprep (the Low preset on
  a phone profile) and touch (mobile-390) 2/2 on the final code. The layout/touch specs' screenshot rewrites were reverted.
- `node tools/dev/worker-compare.ts --dist=C:/Kuching3D-night-builds/p2 --quality=low` (`raw/compare-low.*`): 58 chunks
  identical, 21 differ only in the sign texture's `flipY` flag, 3 in kerbs and roads near a chunk border (the neighbour
  race): the same picture as P1, **no new differences**.
- Console: no errors on Low; Medium logs `GL_INVALID_VALUE: glGetProgramiv` at start-up on the P1 build as well
  (pre-existing, intermittent).

## Left for later (P3 and S2)

- **P3, render scale.** The remaining p95 gap is pixels and fixed cost: P0's half-resolution runs already met p95 in A, C,
  E. P3's adaptive scale (floor 0.75 of Low's 1.25) is the right tool; P2's cuts mean it has to step down less often.
- **The V5 section's triangles (126–216k in 02, 03, 06, 14).** A per-block LOD needs `V5Scene.build` to keep its three
  street-block kits apart for the detail materials (paint, glow, timber, foliage, car parts) and hide a block's detail
  beyond ~90 m. That is a change in `V5Scene.ts` (night 3 and the icons commit touch it): do it after the merge.
  Simplification does not help (step 4).
- **Outer-ring merged mesh per chunk (coordinator's item 4)** and **small-on-screen culling of furniture (item 5)** were
  not done: they cut draw calls and triangles in the drive scenes, but the drive scenes' calls (74–121 on average) are not
  where the frame goes on this phone (E and F are GPU-side 13.7–14.6 ms with few V5 pixels). S2 should do item 4 when it
  doubles the map, measured in a new drive scene to the airport.
- **The player's car on Low**: 17 draw calls and four PBR materials (`CarModel.ts`), always in front of the camera when
  driving. Lambert twins as in step 1 and merging its static parts would save ~10 calls and some pixels.
- **JavaScript draw cost** (~70 µs a call, 9 ms a frame): profile `renderer.render` on the phone (scene-graph traversal of
  every chunk object, uniform uploads) before adding more meshes in S2.
- **The 751 KB one-frame chunk swap** in E (see "Slow frames"): lower P1's upload budget or slice small chunks.

## Pitfalls for P3 and S2

- **Vsync steps.** Chrome on this phone presents at 16.7 / 33.3 / 50 ms; a fixed view's median is one of those. Use the
  **mean** frame time over 4–5 s (`layer-probe --timing` now prints it) to see a 1–2 ms change, and the drive bench's
  medians and p95 over 3 cold runs for budgets.
- **No GPU timers** on the Mali-G51 in Chrome; `readPixels` timing is too noisy. Hide-a-layer timing with the mean is the
  usable per-layer measure.
- **JavaScript draw cost is large on this phone** (~70 µs a draw call, 9–10 ms of `render` per frame). Every new mesh in
  view costs; merge by material wherever the parts do not move.
- **Sorting nearest first is slower here** (program switches); do not turn it on without measuring.
- **P0's "wires 31.6k" was the whole `wire` material**; the cables are about 8k triangles.
- **Float32 precision in the old town** is about 15 µm (coordinates ~200 m): geometry tests on built meshes need
  tolerances of ~0.3 mm, not exact equality.
- **The `wire` material is shared** by cables, lantern parts and car parts: any per-material rule must look at shapes.
- **Medium's `GL_INVALID_VALUE: glGetProgramiv`** console warnings at start-up happen on the P1 build too (intermittent);
  not from P2.
- `npm test` needs `data-src/osm/kuching.json` **and** `data-src/osm/pois.json` (both git-ignored) copied into a fresh
  worktree.
