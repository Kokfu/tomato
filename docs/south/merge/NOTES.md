# Merge: night 3 and the icons into perf-south (before S2)

The owner, 2026-11-28: **"Merge first, then S2."** Branch `claude/perf-south-merge-01ff4c`, from `438f99e` (P0–P3, the
owner's acceptance of A at 33.3 ms, the e2e fix). **Status: DONE; S2 may start.** By day the phone holds the budget (p95 A/C/E/F 33.0/32.4/30.0/30.2 ms). **At night the Low
old town is over** (A 36, C 35 ms; E and F hold): N3-M3's light on the pixels, which no cut that keeps the look removes; the
owner chooses what to give up (below). No tour view drops more than 0.5, by day or at night.

Three real merge commits, in this order:

| Merge commit | Branch merged | What it brings |
|---|---|---|
| `139fb72` | `night/city-realism-2` = `43128c0` | Icons Q1–Q3: bronze crocodiles, the banana fritter cart, the Great Cat's eyes and outfits (`?icons=0`) |
| `f5224d6` | `night/n3-m2-weak-places` = `f11f151` | N3-M2: Satok's halls and market, The Spring's frontage, the mosque forecourt, no type flips at chunk borders (`?places=0`); every chunk file carries `ctx` |
| `103d603` | `night/n3-m3-night-rain` = `f6df8a7` | N3-M3: lamp, shop and headlight light on walls and people, rain stopping under roofs, one wet look (`?nightlight=0`) |

## Conflicts and how they were resolved

**1. Icons (`139fb72`).** One conflict: `docs/FLAGS.md` (P2/P3's flag rows and the `icons` row, both kept). Checked: the
crocodiles and the cat's outfit use `ctx.mats` only, so they build in the chunk worker; the icons calendar reads
`location.search` and `navigator.webdriver`, which P1's `workerEnv.ts` already sets in the worker (same date on both threads).

**2. N3-M2 (`f5224d6`).** Seven conflicts:
- `src/world/ChunkManager.ts` (CRLF kept): kept P1's `patchChunkData(c.data)` in `fetchChunk`; **N3-M2's `patchPlacesData`
  moved into `patchChunkData` in `src/world/worker/chunkData.ts`** (after `patchHeroData`), so the worker and the main thread
  drop the same forecourt footprints. N3-M2's two imports in `ChunkManager.ts` dropped.
- `src/flags.ts`, `tests/unit/flags.test.ts`: `icons` and `places` both kept.
- `src/world/CollisionWorld.ts`: the crocodile plinths and the Satok stalls both added to the obstacle list.
- `src/world/landmarks/index.ts`: crocodiles, Satok market and The Spring all registered. Satok and The Spring use the shared
  landmark material (`kit.ts` `Model`), so no `MODULE_MATERIALS` entry was needed.
- `playwright.config.ts`: kept the e2e fix's per-checkout port and fresh server (N3-M2's `PUBLIC_PORT` line dropped; the
  config sets `PUBLIC_PORT` for the server itself).
- `tools/dev/shots.ts`: the same `--url` fix on both sides; N3-M2's comment kept.
- `node tools/generate-world/build-context.ts` re-run after the merge: idempotent, no chunk file changed (hash `b439ee3b76`).

**3. N3-M3 (`103d603`).** Six conflicts, plus two fixes where P2/P3 meet N3-M3:
- `src/main.ts` (CRLF kept): P3's `lowCar.update(...)` first, then N3-M3's roof-mask update (the merged Low car hangs under
  `driving.mount`, which the roof mask leaves out); `adaptive` and `roofMask` both in `__k3d`. P2's `lighterFrames` and P3's
  other hunks merged without conflict.
- `src/flags.ts`, `tests/unit/flags.test.ts`, `docs/FLAGS.md`: `icons`, `places`, `nightlight` all kept.
- `PLAN_N3.md`: N3-M2's DONE row and N3-M3's PARTIAL row both kept (with their commits); both decision logs kept.
- `playwright.config.ts`: the e2e fix's version kept again.
- **Fix, `src/vehicle/lowCar.ts`:** N3-M3 makes `CarModel`'s four materials `litAtNight`, but P3's Low car draws the merged car
  with its own Lambert material, so on Low the player's car went unlit by lamps and shops. Its material is now
  `litAtNight(m, 'low-car-nl')` (a no-op with `?nightlight=0` and in node tests). Headlights are unaffected either way:
  N3-M3 takes them from the car's position (`main.ts`), and the beam patch is a separate mesh that P3 does not merge.
- **Fix, `src/v5/lowTier.ts`:** N3-M3 leaves the V5 asphalt, paving, stone, foliage, glow and wire materials out of the roof
  mask (`markNoRoof`), by material. On Low, P2 swaps those for Lambert twins, which were not in the set, so trees, lanterns
  and wires in the V5 section would have kept the ground dry beneath them. A twin of a `noRoof` material is now `noRoof` too.
- **Checked, no change:** N3-M3's new terms in `src/v5/materials.ts` (`wetGround`, `injectNightLight`) use `kAlb`, `p`, `n`,
  `diffuseColor`, `material.diffuseColor`, `geometryPosition` and the ENV/NL/ROOF uniforms; all exist in a Lambert shader, and
  the twins run the original `onBeforeCompile`, so they compile unchanged (the pre-existing `kRough = roughness` line is
  already rewritten by `twin()`). The program keys gain `-n3`, so twins get `…-n3-lam`.
- **Checked, no change:** `LifeRender.ts` merged cleanly. P2's per-instance culling decides only which traffic and walkers are
  drawn; N3-M3's headlight lights come from `life.traffic.vehicles` (the simulation) in `main.ts`, so a culled car still lights
  the wall in view. The 26 m night margin covers the beam patches (17 m long); the light on people is per pixel of what is drawn.
- **Checked, no change:** the worker carries N3-M3's light sources. `userData.lights` (number arrays) on the lamp-pool meshes and
  the bare `shop-lights` Object3D survive `serialize.ts` (`cleanData` keeps plain data; bare Object3Ds are a node type), and
  `NightLights` reads the chunk groups' direct children, which the worker path keeps.

**4. Found by e2e after the merge (`b250c61`).** `icons.spec.ts` Q1 failed: the crocodiles' water jets never came on during
the fountain show. `crocodiles.ts` collects its jet meshes in a module-level `Set` when it builds them, and a clock listener
switches them; since P1 the chunk worker builds the landmark models, so the set filled in the worker and the main thread's
stayed empty. Fix: `src/world/worker/adopt.ts` (new): a builder tags such an object (`adopt(o, 'croc-jets')`, which sets
`userData.k3dAdopt`), and `deserializeObjects` hands each tagged object it rebuilds to the adopter registered under that
name on the main thread. Unit test `tests/unit/merge-adopt.test.ts`. No other builder keeps build-time state like this:
`clockListeners` / `envListeners` are used only by `crocodiles.ts`, `dun.ts` (its gold material, P1's `dun-gold`) and
`V5Scene.ts` (main thread).

## Checks

- **Typecheck** clean. **Unit tests** 385/385 on the final code (`npm test`; 359 at P3, +23 from the night-3 branches, +3 new).
- **e2e, full suite on a fresh server** (the e2e fix's per-checkout port 5563, `reuseExistingServer: false`), merge commit
  `103d603`, 41 min: **168 passed, 2 failed, 8 did not run** (`raw/e2e-full.txt`).
  - `icons.spec.ts` Q1: a real merge fault (above), fixed in `b250c61`.
  - `character-p5.spec.ts` E1.1 (worst frame ≤ 50 ms over 12 character swaps; it got 300 ms): a frame-time test, run while
    the phone bench was serving from this laptop. Its 8 serial siblings did not run after it.
  - Re-run on `b250c61` (`raw/e2e-rerun.txt`): `icons.spec.ts` 3/3 and `character-p5.spec.ts` 9/9 (E1.1 included). So all
    178 tests pass on the final code; 168 of them were not re-run after `b250c61`, which changes only the crocodiles' jets.
  - The layout specs' rewritten `docs/screenshots/*.png` were restored.
  - After the later shader changes (`cdfabe0`, `7736f96`, `4d42c50`), the specs that cover them on the final code
    (`raw/e2e-final-targeted.txt`): n3-night-rain, m6-daynight, shader-prep, m6-life, icons, landmarks, driving **29/29**.
- **`node tools/dev/worker-compare.ts --dist=…/merge2 --quality=low`** (`raw/compare-low.*`): 82 chunks, **58 identical, 22
  differ only in the sign texture's `flipY`, 2 (`-1_0`, `2_-2`) in roads and kerbs at a chunk border** (the known neighbour
  race; P1 and P2 saw 2–4). **No "could not build" warning.** The visited places include the mosque chunks that N3-M2's
  forecourt patch changes (`-2_-1`, `-2_0`): identical apart from `flipY`.
- **`tools/dev/merge-probe.mts`** (new): the build at 21:00 on Low with `?worker=0` and with the worker, at Satok, The Spring,
  the waterfront crocodiles, India Street and Main Bazaar (`raw/merge-probe-low.json`): **the same numbers on both paths** in
  every place: fixed lights held by the loaded chunks (lamps 216–269, shops 0–441, festoons 0–45), lights gathered (12–188),
  lit slots by kind (Low: 3), the Satok market (2 models), The Spring (1), the crocodiles and their jets (1 each), and no
  worker warning. (A first attempt measured an old build: port 4199 was held by a leftover preview server, see pitfalls.)
- **Desktop (Medium, 1366×768, `merge2`):** the 14-view day tour (`desktop-day/`) and N3-M3's 28 night and rain views
  (`desktop-nightrain/`), compared side by side with N3-M2's tour (`docs/night3/m2/desktop`) and N3-M3's candidate shots
  (`docs/night3/m3/cand-desktop`). **Each night-3 improvement still shows:** the City Mosque's cleared forecourt (08), Satok's
  halls, stalls and lattice pylons (09), The Spring's canopy, fascia and portal (10); lamp and shop light on walls and
  five-foot ways (night 02, 04, 14), dry floors under the India Street arcades and Jalan China's five-foot ways in rain
  (rain 04, 14), the soft headlight patch and the lit car (x-car-night). Differences are traffic and walkers, and view 12's
  distant buildings (N3-M2's border-type change, expected).
- **Low, `?lowmat=0&lowcar=0` against the default, at night and in rain** (`low-lowmat-0/`, `low-lowmat-default/`, six views):
  the Lambert twins show N3-M3's wet road, puddles, warm tint, lamp light on the facades and the dry five-foot ways as the
  PBR materials do. The one visible difference is flatter, darker parked-car paint on the twins: P2's known half-vector
  issue (`lowTier.ts` `kL - kVv`, see P3's notes), not from the merge.

## The owner's phone (Huawei Y9 Prime 2019, Low, `tools/dev/phone-bench.sh`, adaptation on, `--settle=60`)

The bench passes no time of day, and on the phone (`navigator.webdriver` false) the game then runs its own clock with
random showers. Every run here pins it: `--query=time=day&rain=off` (09:40) or `time=night&rain=off` (21:00).
The drive-bench JSON files (about 3.5 MB a run) are kept out of git in `C:/Kuching3D-night-builds/merge-bench-raw/<series>/`;
the `.txt` logs and the summaries are in `raw/`. Builds: `C:/Kuching3D-night-builds/merge` (`103d603`), `merge2` (`b250c61`),
`merge3` (`cdfabe0`), `merge4` (`7736f96`), `merge5`/`merge6` (diagnostic), `merge7` (`4d42c50`, the final code).

### By day: the merge against P3's build, 3 alternating cold pairs (`raw/day/`, `raw/day-summary.md`, `raw/day-adapt.md`)

| p95 ms (each run) | A | C | E | F |
|---|---|---|---|---|
| P3's build (`p3-final`), today | **32.6** (33.1, 32.6, 32.3) | **31.6** (31.5, 31.7, 31.6) | **29.9** (28.8, 30.1, 29.9) | **30.3** (30.3, 30.3, 30.1) |
| Merge (`merge`, `103d603`) | **33.0** (33.0, 32.8, 34.1) | **32.4** (32.0, 32.4, 32.5) | **30.0** (30.6, 30.0, 29.9) | **30.2** (30.1, 30.3, 30.2) |
| P3's own numbers | 33.3 | 31.7 | 29.8 | 30.1 |
| Mean frame, P3 build → merge | 23.2 → 23.8 | 21.7 → 22.1 | 19.7 → 19.9 | 19.4 → 19.6 |

- **Within budget by day** (A ≤ 33.3 as accepted; C, E, F ≤ 33). The merge costs about 0.5 ms of A's mean frame and 0.4 ms of
  C's (both held at the scale floor 0.75 all run), nothing measurable in E and F.
- **The e2e fix's look-ahead change (F):** p95 30.2 against P3's 30.1 (and P3's build today 30.3), worst frame 59–68 ms against
  56–69, no frame over 100 ms in F in any run. No cost seen.
- **Frames over 100 ms:** merge C 2 (159, 107 ms), E 1 (108 ms); P3's build C 2, E 1. All seven are "other": no chunk build,
  no new program or texture, new geometry in one (one buffer). These runs were without `--gl-calls`, so upload bytes were
  not counted; by the frames' own records none is from building, and the class matches P1's traced GPU-process stalls.

### By night (21:00, dry): N3-M3's lights put the Low old town over budget

Same build, `?nightlight=0` (night 2's night) against the default, alternating cold runs, adaptation on.

| p95 ms | A | C | E | F |
|---|---|---|---|---|
| Merge `103d603`, `nightlight=0` / on (1 pair, `raw/night/`) | 32.7 / **36.8** | 32.1 / **35.8** | 30.9 / 33.2 | 30.6 / 33.0 |
| + view-space lights, flat uniforms, ground skip `cdfabe0` (`raw/night-fix/`, A and C only: the USB link dropped) | 33.3 / **35.8** | 32.1 / **34.6** | – | – |
| + one packed array, sphere test `7736f96`, 2 pairs (`raw/night-fix2/`) | 33.4, 33.5 / **36.2, 36.1** | 32.0, 31.8 / **35.0, 34.7** | – | – |
| Final code `4d42c50` (same shaders as `7736f96`), 2 pairs (`raw/night-final/`) | – | – | 30.1, 30.2 / **30.8, 30.9** | 31.1, 30.7 / **31.8, 31.4** |

- **E and F hold the budget at night** (≤ 31.8 ms). **A and C do not: about +2.7 ms p95 (36 / 35 ms)**, both at the scale floor
  0.75 all run, so adaptation has nothing left to give. Note that A is already at 33.3–33.5 at night with the lights off.
- **Where the cost is** (mean frame buckets, A): JavaScript draw time +1.5 ms and GPU/other +2.3 ms at first. The JS part was
  three.js re-sending the light arrays on every material switch (it does not cache uniform arrays): flat `Float32Array`s and
  then one packed array cut it to +0.9 and +0.6 ms. The GPU part did not move.
- **Diagnostic, scene A at full Low resolution (no adaptation), mean frame** (`raw/night-diag*/`, `?nlfix=` / `?nlheads=`,
  2 runs each): lights off 28.7; lit shaders with every slot empty 29.1; 1 lamp + 1 headlight 32.8; 3 lamps 32.8; Low's
  default 3 lamps + 1 headlight 34.3 ms. The same light term **unrolled** (constant indices, no loop): 34.2 against 34.5
  with the loop, i.e. no gain, so it was not kept. **The cost is the light maths on the pixels the lights reach** (the shop
  lights and headlights cover most of the near street in Jalan China), not the loop or the uniforms. It cannot be cut further
  without lighting fewer pixels, i.e. without changing the look.
- **What was kept** (`cdfabe0`, `7736f96`, all presets, the same picture; desktop Medium and Low night shots without traffic
  differ by at most 9 of 255 levels, `nightRain.ts` + one call in `NightLights.update`): the light uniforms in one flat,
  packed array with view-space positions and beam directions worked out once a frame (`syncShaderLights`); a lamp or
  headlight slot skipped at once on level ground (it added exactly 0 there: its pool is drawn already); one view-space
  sphere round all lit slots, outside which the loop is skipped. New unit test `merge-nightlights.test.ts`.
- **Fewer lights does not fix it:** Low with 2 lamps + 1 headlight (`?nlfix=2`, adaptation on, 2 runs, `raw/night-option/`):
  A 35.6, 36.2 and C 34.5, 34.5 ms, against 36.1–36.2 and 34.7–35.0 with Low's 3 + 1. The diagnostic above agrees: the first
  lights cost most, since together they light nearly every near pixel.
- **Not done, and why:** a Medium- or High-visible change was ruled out; a Low-only cut that keeps the look does not exist
  on this evidence (fewer lights save ≤ 0.6 ms of p95, and the term itself is the cost). What would meet 33 ms in A and C at
  night is visibly cheaper: (a) no light term on the Low old town at night (A and C would return to 33.3–33.5, the
  lights-off level), (b) a lower render-scale floor at night only (0.75 → about 0.65 on Low; P3 measured the floor's
  softness by day), or (c) accepting about 36 / 35 ms at night in the old town on Low (no frame slower than 30 fps more
  often than by day: 0 frames over 50 ms in A, 10–11 in C, as with the lights off). **This is the owner's call**; nothing
  was changed for it here.

## Quality: blind critiques (kuching-city-tour rubric, fresh reviewer subagents, unlabelled pairs, sides shuffled)

**By day, on the owner's phone** (Low, full resolution `?adapt=0`, `--time=9.67 --rain=0`): this build's 14-view tour
(`phone-day/`, final code `4d42c50`) against P3's (`docs/south/p3/raw/tour-full/`, shot the same way). Key and result:
`raw/critique-key-day.json`, `raw/critique-day.json`.

| View | P3 | Merge | What differs |
|---|---|---|---|
| 01 waterfront | 1.5 | 1.5 | none |
| 02 Main Bazaar | 2.5 | 2.5 | a cyclist |
| 03 Carpenter Street | 2 | 2 | none |
| 04 India Street | 2.5 | 2.5 | none |
| 05 Jalan Gambier | 2 | 2 | a car |
| 06 Plaza Merdeka | 2 | 2 | a walker |
| 07 Padungan | 2.5 | 2.5 | a walker |
| 08 Kuching Mosque | 2.5 | 2.5 | walkers |
| 09 Satok | 1.5 | **2.5** | the market stalls and halls (N3-M2) |
| 10 The Spring | 1 | **2** | the entrance, fascia and forecourt (N3-M2) |
| 11 residential | 2 | **2.5** | a building where types no longer flip at the border (N3-M2), more people |
| 12 trunk road | 2.5 | 2.5 | a distant car |
| 13 river to DUN | 2 | 2 | none |
| 14 Jalan China | 3 | 3 | none |

**At night and in rain** (Low, the 12 views N3-M3 shot as "phone": emulated `--mobile --quality=low`, 2560×1440): this build
(`emuphone-nightrain/`, `merge2`; the later shader changes give the same picture) against N3-M3's own candidate shots
(`docs/night3/m3/cand-phone/`). Key and result: `raw/critique-key-night.json`, `raw/critique-night.json`.

| View | N3-M3 | Merge | What differs |
|---|---|---|---|
| night 01, 04, 07, 12; rain 02, 04, 12; x-car-rain-day; x-seam-rain | 2–2.5 | the same | none, or traffic and walkers only |
| night 14 Jalan China | 3 | **2.5** | the parked cars and the arcade soffit less bright; no daytime-sky reflection on the windscreen |
| nightrain 14 Jalan China | 3 | **2.5** | the same |
| nightrain 12 trunk road | 1.5 | **2.5** | N3-M3's build had a hard-edged beige wedge down the road; the merge does not |

**No view drops more than 0.5.** The two −0.5 views are the Jalan China section on Low: N3-M3 was built before P2, so its Low
drew the section's PBR materials; the merge draws P2's Lambert twins, whose car paint is flatter (P2's known half-vector
issue in `lowTier.ts`, named in P3's notes; not changed here). The real-phone night views (`phone-nightrain/`) show the
same: lamp and shop light on walls, warm wet street, dry five-foot ways.

## What S2 must know

- **S2 regenerates every chunk.** N3-M2's data changes are in the generator, so they come back by themselves if S2 runs the
  whole chain: `tools/generate-world/build-context.ts` is the last step of `npm run data:streetscape` (part of
  `data:build`). It writes each chunk's `ctx` (neighbouring major roads, streets, shoreline and Kampung roads within
  100 / 40 / 100 / 170 m) and `BuildingData.cl` (machine-detected footprints within 16 m of the City Mosque,
  `LANDMARK_CLEAR`, building `233622270`). If S2 regenerates chunks some other way, run it afterwards (idempotent); without
  it building types flip at chunk borders again and the mosque forecourt's three footprints come back.
- **Ids the hand-built places depend on:** The Spring `SPRING_ID = 166091377` (OSM way), Satok's halls `SATOK_HALLS` (OSM ways,
  `district/satok.ts`) and their chunks `SATOK_CHUNKS = ['-10_1', '-11_1']`, the crocodiles `CROC_KEY` (the chunk of OSM node
  12778741083). Chunk keys stay right as long as the origin stays (PLAN_SOUTH keeps it). **The Spring becomes whole in S2**
  (today the map's south edge cuts it): its footprint changes, so `theSpring.ts` fits the frontage to the new outline
  (`springFace`); check view 10 after S2 and before S3a builds on it.
- **New landmark code runs in the chunk worker.** A builder that keeps a reference to what it built (to switch it later, as
  the crocodiles' jets do) must tag it with `adopt(o, name)` and register an `adopter(name, …)`
  (`src/world/worker/adopt.ts`); one that makes its own material needs `MODULE_MATERIALS` (P1). Chunk-data corrections go in
  `patchChunkData` (`worker/chunkData.ts`), never inline in `ChunkManager.fetchChunk`.
- **Night on Low** is over budget in the old town (above). S2's new south is light-street country (like E and F, which hold
  at night), but S2's new bench drive to the airport should be measured by day and by night.

## Pitfalls met here

- **A leftover preview server on the probe's port served an old build** (port 4199): the first night-light probe measured
  code without N3-M3. Check what listens on a port before trusting a tool that spawns `vite preview` with `--strictPort` off
  or polls an existing server. Several P1/P2 `vite preview` processes of earlier sessions are still running on this laptop.
- **Stopping `phone-bench.sh` from its parent does not stop it:** the inner `bash` and `drive-bench` keep going (one started
  the next run and held port 4196). Find them by command line and kill those PIDs; then close the game tabs they left on the
  phone. `curl /json/close` did not close them on this Chrome; Playwright's browser CDP session `Target.closeTarget` did. A
  stale game tab makes every later run time out at "ready" after 5 min with an empty output file.
- **The phone's screen was off** (swipe lock, no PIN) during one series: every run timed out. `adb shell input keyevent
  KEYCODE_WAKEUP` and `wm dismiss-keyguard`, then bring Chrome to the front. Check `dumpsys power | grep "Display Power"`
  before a series.
- **The USB link dropped once** mid-run (`adb: device not found`); the series then raced through its remaining runs.
- **The phone's own clock and showers:** the bench passes no time; always pin `--query=time=…&rain=off` on the phone.
- The full e2e takes 41 min here; the layout specs rewrite `docs/screenshots/*.png` (restore them).
