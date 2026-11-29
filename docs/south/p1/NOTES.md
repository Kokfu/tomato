# P1: No hitches (PLAN_SOUTH.md)

Branch `claude/perf-south-p1-4a3ec5`, cut from P0's commit `e0afc30`. Builds measured: `C:/Kuching3D-night-builds/p0` (the P0
game) and `C:/Kuching3D-night-builds/p1` (this branch). Phone: the owner's Huawei Y9 Prime 2019 (Mali-G51, Chrome 158) on
adb, Low preset, full Low resolution (450×875). **Status: DONE**, with two honest caveats (E's p95 is 1 ms higher; the
world takes longer to complete after a teleport), below.

## Answer in short

- **The untimed stalls were garbage collection.** P0's 110–214 ms "other" frames are V8 major GCs on the main thread
  (81–91 ms each, freeing 75–200 MB) of the garbage that chunk building leaves (GeoBuf number arrays, parsed JSON),
  plus a few first-draw stalls (a 51 ms synchronous image decode, sync GL queries waiting behind uploads).
- **Chunk building now runs in a Web Worker**, all of it (geometry, landmark models, sign boards). The main thread only
  wraps arrays in meshes and spreads the GPU uploads over frames. With the worker, no major GC ran on the main thread
  in a traced E drive, and the largest chunk-building slice on the main thread fell from 84–141 ms to about 3 ms.
- **Phone, 3 cold runs each, same night, P0 build against the P1 build:** frames over 100 ms in C, E and F fell from
  **9 (worst 162 ms) to 4 (worst 148 ms)**, and **none of the 4 comes from chunk building or a large upload**: no
  build, no upload over 500 KB, no new geometry in that frame or the one before. They are whole-frame stalls outside
  JavaScript, like the ones P0 also has. Every P0 frame that was chunk building (3) or an upload (1) is gone.
- **p95:** A 59.7 → 57.1, C 50.8 → 51.1, E **33.8 → 34.8**, F 35.7 → 35.4 ms (medians over 3 runs). E is about 1 ms worse:
  JavaScript per frame went down (0.58 → 0.38 ms in `world.update`) but the untimed GPU wait went up 0.6 ms and the
  frame has 1.6 more draw calls on average (the empty-range draws that upload a slice). See pitfalls.

## What was done

1. **Phone traces of scenario E** (`drive-bench.ts --trace=…`, now working over `--cdp`; `--trace-light` for a 10×
   smaller trace; `tools/dev/trace-slow.ts` lists what ran in every frame over 80 ms, `trace-flush.ts` the GPU
   process's long flushes). Findings below.
2. **Chunk building in a Web Worker** (`src/world/worker/`).
   - The worker runs the **existing builders, unchanged**: terrain, water, roads, street edges, shore, buildings with the
     hero districts, the landmark models (its own `LandmarkManager`, registered by the same `registerLandmarks`, checked
     against the main thread's at start-up), trees, street furniture, dressing, and the sign boards (drawn on an
     `OffscreenCanvas`).
   - Builders see a stand-in `Materials` (a Proxy whose entries are bare materials named after them); the Object3D trees
     they return are flattened into typed arrays and **transferred**, not copied (`serialize.ts`). The main thread
     rebuilds the meshes with the real shared materials.
   - The worker parses the chunk JSON itself and keeps its own `CollisionWorld` (the builders query it), fed by
     add/remove messages in the same order as the main thread's. Run-time state the builders read (the V5 section's
     walls, `v5Exclusion`) is sent before each request.
   - **One list of chunk-data corrections** (`chunkData.ts`: road widths from photographs, India Street's frontage),
     used by both threads; a fingerprint of the patched data is compared, and the worker refuses a chunk whose data
     differs (the main thread then builds it, with a console warning naming the file).
   - Up to three builds are asked for ahead, nearest first, so the worker builds the next chunk while the main thread
     wraps the last. The worker script loads while the rest of the game loads.
   - Any failure (no Worker / OffscreenCanvas, a crash, a builder material without a name) falls back to the main-thread
     build, for that chunk or for good.
3. **Uploads spread over frames** (`ChunkManager.preUpload`). A new chunk (or its decorations) is put in the scene
   hidden; each frame one slice of about **1 MB** of its buffers is drawn with an empty draw range (an InstancedMesh with
   no instances), which makes three.js upload it without drawing anything; the chunk's own textures (ground, sign
   boards) go up first, in a frame of their own. Only then is the chunk shown, whole, in one frame, as before.
   Behind the loading screen everything is uploaded at once, as before.
4. **Scenario F** in the bench: 1.9 km due south on Jalan Tun Ahmad Zaidi Adruce at 80 km/h, the longest straight
   trunk road in today's map and the road toward the airport. (Jalan Tun Datuk Patinggi Hj. Abdul Rahman Ya'akub is
   longer, 3.7 km end to end, but curves and is split into carriageways that the route helper cannot follow.)
   Look-ahead: on the worker path, above 15 m/s a second 3×3 block two chunks further on is downloaded as well.
5. **Physics** (`VehiclePhysics.update`): a car at rest with no input takes one step over the whole frame (up to 50 ms);
   a moving car takes at most 6 sub-steps (frames up to 50 ms keep their 1/120 s steps), or more if a step would cover
   over 0.4 m (a 100 ms hitch at 40 m/s: 10 steps), so thin walls and the water edge are not stepped over.
   `tools/dev/handling-probe.ts` prints exactly the same table before and after (`raw/handling-p0.txt`,
   `raw/handling-p1.txt`), including the 20/30/60/144 fps frame-rate-independence lines; the driving e2e specs pass.
8. **Review fixes** (a reviewer subagent read the diff): a failed worker build now fails its decorations too (they
   waited forever); a shared tree template is registered as soon as its reply arrives (a dropped reply took it with
   it); a reply that cannot be serialized is reported as failed; an abandoned decorations job frees its sign texture;
   finished builds no longer wanted are dropped from the queue.
9. **Throughput after a teleport:** a chunk whose buffers are going up is parked (one slice a frame, one byte budget
   shared by all parked chunks) and the job runner goes on with the next chunk; **two workers** where the device has
   four cores or more (on the phone a worker seems to run on a little core).
6. **`?worker=0`** gives the P0 game (main-thread slices, one-frame uploads, P0 look-ahead). In `docs/FLAGS.md`.
7. The V5 section's photographic road texture is decoded when it loads (`img.decode()`), not on its first upload.

## Trace findings (phone, scenario E, cold)

P0 build, full trace (`raw/trace-E-p0-slow.txt`; the 840 MB trace itself was not kept):

| Frame | What the trace shows |
|---|---|
| 167 ms | chunk build slice of 141 ms, **inside it a major GC of 81 ms** (heap 234 → 36 MB) |
| 115 ms | **major GC of 91 ms** outside any timed call (heap 105 → 30 MB): P0's "untimed stall" |
| 107 ms | in `render`: a **51 ms synchronous image decode** (the V5 photographic asphalt, loaded with TextureLoader) and a 24 ms `GetProgramiv` |
| 105 ms | chunk build slice of 89 ms |
| 92 ms | in `render`: a 37 ms `GetProgramiv` (a sync GL query) waiting behind a 24 ms GPU flush of new buffers (80 MB GPU memory in use) |

Worker build (`raw/trace-E-w2-slow.txt`, `raw/glcalls-E-w4.txt`): no major GC on the main thread, minor GCs of
2–4 ms. What is left over 80 ms:
- **GPU-process stalls with nothing new in the frame:** one `CommandBuffer::Flush` of 80–102 ms in the GPU process
  while the frame and the one before it uploaded nothing (`--gl-calls`: no `bufferData`, no texture calls, no
  programs). They come in both builds; they are the GPU (or the compositor) falling behind, which is P2's work
  (pixel cost), not chunk building.
- **The V5 section's first view** (scenario E reaches the old town from Padungan): 4.2 MB of the section's meshes and
  a 4 MB texture uploaded in `render`, plus a 71 ms `getProgramParameter` waiting behind them: 94 ms frames. The V5
  section is built once at start-up and not by `ChunkManager`, so P1 left it alone (V5 files are night 3's); see
  pitfalls.

**Buffer reuse ("treadmill") is not needed:** the GC pressure was the builders' garbage on the main heap, which now
lives and dies in the worker; the arrays that reach the main thread are transferred, not allocated there.

## Phone numbers, before and after

`tools/dev/p1-summary.ts` over `raw/series/phone-base-res1-*.json` (P0) and `raw/final/final-res1-*.json` (P1), written to
`perf.json`. Same night, battery ≤ 36 °C and big-core CPU ≤ 42 °C before each run, `--gl-calls --who-geo` on both.

| Build | Scene | Median ms | p95 ms (each run) | Worst ms (each run) | >100 ms (each run) | Frames over 100 ms by cause |
|---|---|---|---|---|---|---|
| P0 | A standing | 35.6 | **59.7** (59.7, 55.5, 60.5) | 70.3 (70.4, 69.1, 70.3) | 0, 0, 0 | – |
| P1 | A standing | 35.4 | **57.1** (57.1, 55.3, 61.3) | 66.4 (66.4, 66.1, 70.8) | 0, 0, 0 | – |
| P0 | C block loop | 29.5 | **50.8** (50.8, 51.2, 50.6) | 96.5 (96.5, 128.2, 89) | 0, 2, 0 | other 2 |
| P1 | C block loop | 29.7 | **51.1** (51.1, 50.7, 51.1) | 97.2 (148.5, 88.8, 97.2) | 2, 0, 0 | other 2 |
| P0 | E central loop | 22.0 | **33.8** (33.8, 34.2, 33.8) | 135.9 (135.4, 162.1, 135.9) | 3, 2, 2 | build 3, upload 1, other 3 |
| P1 | E central loop | 22.7 | **34.8** (34.8, 34.7, 35.3) | 92.9 (90, 115.3, 92.9) | 0, 1, 0 | other 1 |
| P0 | F fast trunk | 24.7 | **35.7** (35.7, 35.9, 35.1) | 67.9 (60.1, 79.8, 67.9) | 0, 0, 0 | – |
| P1 | F fast trunk | 24.5 | **35.4** (35.4, 35.9, 34.7) | 90.8 (90.8, 100.7, 68.8) | 0, 1, 0 | other 1 |

"other" = no chunk building, no upload over 500 KB in the frame or the one before, no GC the bench can see (the phone's
heap figure is too coarse to see one, so P0's major GCs from the trace land in "other" on P0). P1's four: C 148.5 ms
(the frame before swapped a chunk: 33 buffers deleted, 477 KB uploaded), C 123 ms, E 115 ms (nothing before), F 101 ms
(the frame before showed a small decoration set, 126 KB). The traced ones of this kind were GPU-process flushes.

The first P1 series (`raw/series/phone-res1-*.txt`, builds from earlier in the night: one worker, no parking) gave the
same picture: E 0, 0, 0 frames over 100 ms (worst 81–90 ms), F 0, C 2 "other"; p95 E 33.5–35.1.

## Main-thread time per frame for chunk building (phone, worst slice in a run)

| | P0 (main thread) | P1 |
|---|---|---|
| Largest chunk-building slice, E | 122 ms (`buildings` up to 300 ms over several frames, `landmarks` 45 ms, `decor` 118 ms) | **11.5 ms** (one sign-board texture upload); otherwise 1–6 ms |
| Largest slice, C / F | 46–56 ms | 2.6–4.6 ms / 2.2–3.3 ms |
| Stages left on the main thread | – | `wrap` (arrays into meshes) ≤ 4.4 ms, `upload` (texture upload, slice set-up) ≤ 6 ms but 10.9 ms once, `show` ≤ 2.5 ms, `decor` (wrap) ≤ 2.4 ms |

**The 4 ms target is met in most frames but not all:** India Street's sign boards are one 1024×2048 texture, and its
synchronous upload (`initTexture`) took 10.9 ms once; a low-detail chunk's upload stage took 6.6 ms once. Splitting a
label texture into strips (texSubImage2D per frame) is the next step if it matters.

## Start-up

Desktop (Edge, `tools/dev/load-probe.ts`, 3 alternating pairs, `raw/load-probe-desktop-3.txt`): time to `ready`
3.51 s (P0) → 3.71 s (P1) median, time to interactive 3.79 → 3.90 s; the look-round after start is smoother (worst
frame 81–129 → 88–89 ms). Phone (bench, cold, files served `no-store`): time to `ready` 6.68–6.94 s (P0) →
5.06–6.18 s (P1).

**After a teleport** (`tools/dev/teleport-load.mts`, the 14 tour places in turn, time until every wanted chunk is built
and decorated): on the phone P0 takes 0.3–2.2 s, P1 0.4–2.6 s (`raw/teleport-load-phone*.txt`; the old town is level,
far places are up to 1.5× slower). The upload pacing (1 MB a frame) and the worker on a little core are the limits;
the parking and the second worker took P1 from 0.3–3.3 s down to this. While driving nothing waits: scenario E and F
report 0 frames on unbuilt ground in every run.

## The tour

`phone-tour/`, `sheet-phone.jpg`: the 14 frozen views on the phone, final build. Every view has the same draw calls as
P0's phone tour and triangles within the traffic's variation; pixels differ by more than 40 levels on 0.0–2.2 % of
each image (walkers and traffic). Nothing missing or misplaced. (In an earlier P1 tour, view 08 came out as an empty
canvas while the frame drew 71k triangles at 57 fps; a re-shot was complete, and the final tour has no such shot: a
capture glitch over CDP.)

## Same chunks? (`tools/dev/worker-compare.ts`)

The same build loaded with `?worker=0` and with the worker, the same seven places visited, every chunk compared mesh
by mesh (counts, a checksum of every attribute and instance buffer, materials, flags, bounds):
- 58 of 82 chunks identical. In 23 more, the only difference is the sign boards' texture flag (`flipY` false on the
  worker's ImageBitmap, which is flipped instead; same pixels the right way up, `raw/compare-low-final.json`).
- 2–4 chunks (which ones varies by run) differ in kerbs, footpaths or trees near a chunk border. **This happens
  between two main-thread runs too** (`raw/compare-low-w0w0.txt`: 2 chunks): a chunk built before its neighbour's data
  arrived places footpaths and trees without that neighbour's buildings. The worker builds sooner, so it meets this a
  little more often. Pre-existing; see pitfalls.
- Desktop screenshots of three label-heavy views, `?worker=0` against the worker: no pixel differs by more than 40
  except walkers in the street.

## Files

New: `src/world/worker/{chunkWorker,ChunkWorkerClient,serialize,protocol,chunkData,workerEnv}.ts`,
`tests/unit/p1-worker.test.ts`, `tools/dev/{trace-slow,trace-flush,p1-summary,worker-compare,worker-check}.ts`,
`tools/dev/{worker-check,route-check}.mts`.

Changed:
- `src/world/ChunkManager.ts` (CRLF kept): the worker hook (`buildInWorker`, `decorateInWorker`, `preUpload`,
  `askAhead`, `dropJob`), `install` / `addDecorations` split out of `build` / `decorate` unchanged,
  `patchChunkData` instead of the two inline corrections, the faster look-ahead (worker path only).
- `src/world/TerrainBuilder.ts`: `document.createElement('canvas')` → an OffscreenCanvas when there is no document (1 line).
- `src/world/places/Labels.ts`: the same for its two canvases, and `labelMaterial()` split out so both threads make the
  same sign material.
- `src/world/landmarks/dun.ts`: `gold()` exported (1 word), so the main thread can stand in its own gold roof material.
- `src/world/prepareDraw.ts`: `whenCompiled` skips a material whose program was released meanwhile (it polled a
  deleted program and logged GL_INVALID_VALUE when chunks were replaced quickly behind the loading screen).
- `src/vehicle/VehiclePhysics.ts`: the sub-step change.
- `src/v5/V5Scene.ts`: one line, `decode()` the photographic road texture after loading.
- `tools/dev/drive-bench.ts` (scenario F, `--gl-calls`, `--who-geo`, `--trace-light`, slow-frame marks for traces),
  `tools/dev/phone-bench.sh` (SCEN, RES, COOL, BASE, EXTRA), `docs/FLAGS.md`, `docs/PERFORMANCE.md`.

**Files night 3 also edits** (merge by hand, in this order of risk):
1. `src/world/ChunkManager.ts`: **N3-M2 (`f11f151`) adds `patchPlacesData(c.data)` in `fetchChunk`**, where P1
   replaced the two inline corrections with `patchChunkData(c.data)`. **Move N3-M2's call into `patchChunkData` in
   `src/world/worker/chunkData.ts`** (otherwise the worker builds from data without it; the fingerprint check then
   makes those chunks fall back to the main thread with a warning, so it is slow, not wrong).
2. `src/world/places/Labels.ts`: N3-M2 adds two sign styles; P1 changes the canvas creation and the material lines.
   No overlap in lines.
3. `src/v5/V5Scene.ts`: one added line, away from the icons commit's hunks.
4. `src/world/landmarks/index.ts` (N3-M2: Satok market, The Spring; icons: crocodiles) is not changed by P1, but the
   worker runs it. New landmark builders work in the worker as long as they use `ctx.mats.*` materials; a builder
   that makes its own material needs its name in `MODULE_MATERIALS` (`serialize.ts`) and a resolver in
   `ChunkWorkerClient` (as `dun-gold`), or that chunk falls back to the main thread.
5. Night 3's other files (`BuildingBuilder`, `Materials`, `StreetFurniture`, `WorldManager`, `main.ts`,
   `src/v5/materials.ts`, `Rain`, `WaterBuilder`, the icons commit's `Life`, `CollisionWorld`, `VegetationBuilder`,
   `street.ts`) are not changed by P1. New `Materials` entries work in the worker automatically. The icons calendar
   reads `navigator.webdriver`; the worker is told about an automated browser (`workerEnv.ts`).
- After merging, run `node tools/dev/worker-compare.ts --dist=<build>`: any chunk that differs beyond the known border
  race, or a "could not build" warning, points at what the worker is missing.

## Verification

Typecheck clean; unit tests 338/338 (`tests/unit/p1-worker.test.ts` new: serializer round trips, a real roads stage,
the fingerprint, the sub-step rule); e2e on the final code: gameplay, driving (streaming, collision, high-speed run),
landmarks, district, opmode 31/31 and production (sub-path static host) 2/2 (`raw/e2e-final4.txt`); `?worker=0`
checked by `worker-compare.ts` (it loads the game with it) and the e2e of the old path ran before the change.

## Pitfalls for P2 and later

- **Budgets:** the phone's slow frames are now GPU-bound (whole-frame GPU stalls with no upload in them). P2's pixel
  cost work (the V5 section's PBR materials) is where the rest of the >80 ms frames and the p95 are.
- **E's p95 +1 ms:** the upload slices are drawn as empty-range draw calls (about 1.6 more a frame on average), and the
  chunk's whole mesh is still drawn once with frustum culling off when it appears (the V8 warm-up, kept). If P2 needs
  that millisecond: skip the warm-up draw for meshes already uploaded, and set up a slice only for on-screen-sized work.
  Also try deferring the old mesh's disposal a few frames after a swap (one >100 ms frame followed 33 buffer deletes).
- **The V5 section uploads on first view** (94 ms frames in E). If P2 touches the V5 kit, upload it ahead
  (the `preUpload` trick: draw with an empty draw range while hidden), or prepare it while the loading screen is up.
- **Landmark builders run in the worker.** Any landmark that creates its own material must be registered by name
  (`MODULE_MATERIALS`), see above. A material with neither a placeholder key nor a registered name makes the worker
  refuse that chunk (the main thread builds it).
- **Chunk-data corrections go in `chunkData.ts`**, never inline in `fetchChunk`.
- **The neighbour race** (footpaths and trees near a chunk border depend on whether the neighbour's data had arrived) is
  old. A fix would hold a chunk's build until its eight neighbours are loaded or known missing.
- **Tools:** `drive-bench.ts --gl-calls --who-geo` names what each slow frame uploaded; `tools/dev/p1-summary.ts`
  classifies every frame over 100 ms (build / upload / gc / gpu). A full phone trace of E is 840 MB and takes about
  10 min to come off the phone; `--trace-light` is about the same size with the timeline categories trimmed, so trace
  only one scenario.
- **Cool-down:** tonight the phone's battery sat at 35–36 °C even idle (P0 saw 32–34 °C), so P0's battery gate
  (≤ 32 °C) only ran into its 15-minute limit. The series used battery ≤ 36 °C and big-core CPU ≤ 42 °C (P0's CPU gate).
- **Git Bash `sed -i` rewrites CRLF files as LF** (it did to `ChunkManager.ts` and `dun.ts`); use Python with
  `newline=''` or the Edit tool, and check `git ls-files --eol`.
- Node's type stripping cannot load `HeritageRow.ts` / `Dressing.ts` (TS parameter properties), so unit tests cannot
  import `BuildingBuilder` or `Dressing`; `p1-worker.test.ts` round-trips the roads stage instead.
