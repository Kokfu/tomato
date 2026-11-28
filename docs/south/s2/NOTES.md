# S2: Grow the map south

Branch `claude/perf-south-s2-dde55c`, from the merge tip `7a984af` (P0–P3, night 3, the icons). **Status: DONE** (2026-11-29); the numbers, checks and what is left are below.

## The new area

`DATA_BBOX` (`src/world/config.ts`): south 1.535 → **1.476**, north 1.580 → **1.584**; west 110.315 and east 110.380 unchanged.
The origin (1.5585 N, 110.3445 E) is unchanged, so every chunk key, hand-built place, tour camera and save keeps its
coordinates. Whole chunks: x −12..14, z −11..34 = **1,242 chunks** (was x −12..14, z −9..9 = 513), 6.912 × 11.776 km
= 81.4 km² (was 33.6 km²), 2.42× the old map.

## Data (fetched 2026-11-28)

The pre-S2 caches were copied from the main checkout's `data-src/` (never changed) and backed up in this worktree's
`data-src/backup-pre-s2/` before anything was overwritten.

- **OpenStreetMap** (`tools/extract-map-data/fetch-osm.ts`): 3 × 5 tiles of about 2.2 × 2.4 km (the old map used 3 × 2
  of the same size) × 4 feature groups = 60 Overpass requests. Each tile is cached under a name carrying its own bbox,
  so the old 3 × 2 parts (kept) are never mistaken for new tiles; `--resume` continues after a time-out.
  overpass-api.de was at capacity all afternoon (502), so `maps.mail.ru`'s Overpass mirror was added as a second
  endpoint. The `poi` group now also asks for `aeroway=*` (runway, taxiways, apron, terminal, gates) for S3; the
  generator draws none of it yet.
- **Overture Maps buildings and places**: the same release as before, **2026-10-21.0** (2026-11-18.0 also exists), on
  purpose: every one of the 32,733 old building features is in the new extract unchanged, so the old city's
  machine-detected footprints cannot move. 69,045 building features in the new box.
- **Copernicus DEM GLO-30**: the cached tile N01 E110 covers 1–2 N, 110–111 E, so the new box needed no new download.

## The generator is deterministic

Before the new data: the whole chain (`npm run data:build`, 20 s) re-run with the **old** bbox and the **old** data gives
513 of 513 chunks semantically identical to the committed ones (11 differ only in the key order inside a building
record; `tools/dev/s2-chunk-diff.mts` compares canonical JSON). So every difference below comes from the box or the data.

With the **new** bbox and the **old** OSM data, 460 of the 513 old chunks are identical; the 53 that differ are exactly
the two old edge rows (z = 9 and z = −9), in `ctx` (neighbouring roads within 100 m, now present), furniture in 7 and one
road and its deck in `5_9`. Interior chunks do not change from the growth itself.

## The regenerated world (`npm run data:build`, 39 s, `raw/data-build.txt`)

| | Before S2 | S2 |
|---|---|---|
| Chunks | 513 (x −12..14, z −9..9) | **1,242** (x −12..14, z −11..34) |
| Area | 6.912 × 4.864 km = 33.6 km² | 6.912 × 11.776 km = 81.4 km² |
| OSM elements | 12,180 (base 2026-11-14T16:38Z) | 27,419 (bases 2026-11-28T12:25–13:28Z) |
| Buildings | 29,598 (OSM 3,608, Microsoft 17,657, Google 8,333) | 63,263 (OSM 9,902, Microsoft 33,542, Google 19,819) |
| Roads | 7,320 ways, 723 km | 14,907 ways, 1,572 km |
| Roundabout groups / islands | 39 | 64 / 65 |
| Signal junctions (mapped + inferred) | 46 + … | 68 + 14 = 82 (316 poles) |
| Landmarks matched | 29/30 → 34/34 since night 3 | 34/34 |
| Height grid | 433 × 305 | 433 × 737 (16 m), terrain max 39.4 m |
| Chunk files | 6.34 MB (gzip 2.33 MB), max 31 KB | 13.02 MB (gzip 4.86 MB), max 30 KB |
| Place files | 0.98 MB | 1.97 MB |

**Ids the hand-built places depend on all resolve:** The Spring `SPRING_ID 166091377` in chunk `5_9` with the **same 31-vertex
outline** as before (its OSM way was already whole; only the ground, roads and chunks south of z 2,560 were missing), so
`springFace` (edge 5) needs no change. Satok's four halls (`SATOK_HALLS`) in `-10_1` with identical outlines
(`SATOK_CHUNKS` unchanged). The crocodiles' OSM node 12778741083 unchanged at (297.5, −39.1), chunk `1_-1` = `CROC_KEY`.
**Bulatan Suleiman** (way 54254288, 1.5792–1.5805 N) is now whole in chunks `2_-10`, `3_-10`, `2_-9`, `3_-9`; way
129613881 (the small ring next to it) in `0_-10`.

### The old city: same or better (`tools/dev/s2-chunk-diff.mts`, `raw/chunk-diff-old-vs-s2.json`)

Compared in an order-free form (record names resolved through each chunk's name table, furniture as sorted records,
id-less lists sorted, signal junction numbers dropped: the new extract lists elements in another order and junctions
are renumbered when new ones are added). **328 of the 513 old chunks are identical; no building changed in any old
chunk.** The 185 that differ, by cause:

| Cause | Chunks |
|---|---|
| **New OSM landuse polygons** in the old city: 104 `landuse=commercial` / `retail` ways (ids 1,583,4xx,xxx–1,584,7xx,xxx, all mapped after 2026-11-14) plus `w273440477` and 1 industrial | 134 (areas) |
| The old edge rows z = 9 and z = −9 now have neighbours (`ctx` lines; the same 53 chunks change with the old OSM data and the new box) | 55 |
| 4 OSM roads edited since 2026-11-14 (`124545036`, `1110252422`, `1306284669`, `233196143`) | 4 (+ `5_9`'s road at the edge) |
| Furniture that really moved (lamps 25/22, signs 5/4, yellow boxes 3/3, 1 board): follows the edited roads and edge rows | 16 |

So every change in the old city comes from newer OSM data or from the edge rows gaining neighbours.
The one visible change in the tour: **view 10 (The Spring)**: `w1583533018` (`landuse=retail`, new) now covers the mall's
plot, so the forecourt's ground is drawn as commercial paving instead of the grass verge, and the verge tree that the
rule planted there is gone (21.6 % of the pixels differ; every other tour view ≤ 2.5 %, traffic and walkers).

### Unit tests pinned to the old map (all re-checked on the pre-S2 data first)
385/385 pass on the S2 data. Five tests were pinned to the old map; each was fixed honestly:
- `c1-flag` (chunk 0_0's flag-off triangles) and `v9-arcade` (digest of every chunk with buildings): both pass unchanged on
  the pre-S2 data with this code (checked by swapping the data in), so only the input moved. Re-pinned with the reason:
  two new landuse polygons in 0_0 (−604 triangles); the digest now covers 1,242 chunks' worth of buildings.
- `street-edges`: zebras 34 of 46 mapped crossing nodes (was 17 of 21), bus stops 50 of 55 (32 of 36), boxes ≤ 179
  mapped signals (113); bounds moved with the mapped counts, keeping the old placed share (about 70 %).
- `n3-m2-places` edge context: five chunks have no `ctx` (`-1_32`, `-2_32` in the runway field; `12_34`, `14_31`, `7_33`
  in empty land): build-context writes none where no line is near. The test now requires, for such a chunk, that no road
  or shore line of it or its neighbours comes within the smallest margin (40 m), and that at most 1 % of chunks lack one.
- `drive-router` "no drive edge runs along a pedestrian-only way": flagged footbridge way 1238764206 over the airport
  road. It crosses a trunk edge at right angles (cos 0.075 at 0.18 m); the test compared its direction with *every*
  segment of that long edge, and one bend 52 m away is parallel. It now judges the segment the snap found (what its
  comment says); still not vacuous (finds > 300 footways in the walking graph).

## Performance on the owner's phone (Huawei Y9 Prime 2019, Low, adaptation on, `--settle=60`, 3 cold runs each)

Build `C:/Kuching3D-night-builds/s2a` (`8d6bd4d`, the S2 data) against the merge's final build `merge7` (`4d42c50`, the same
code as `7a984af`), the same evening, time pinned (`--query=time=day&rain=off` / `time=night&rain=off`). The merge build ran
first (3 runs, routes read from a pre-S2 copy of the data via the new `K3D_DATA`), then S2's 3 runs. Logs in `raw/day-base/`,
`raw/day/`, `raw/night/`; the drive-bench JSON files (3–9 MB a run) are kept out of git in
`C:/Kuching3D-night-builds/s2-bench-raw/`.

### Scenario G: the airport trip
`tools/dev/drive-bench.ts --scenarios=G`: from the Waterfront (Jalan Main Bazaar west, E's waypoint) to the middle of the
Departure Hall viaduct (OSM way 232514898), routed on the drive graph as the GPS would: **9.4 km**, 4.9 km trunk and 4.2 km
primary, via Jalan Tun Abang Haji Openg, Jalan McDougall, Jalan Tabuan, Bulatan Engleham, Jalan Simpang Tiga, the
Uplands Flyover, Jalan Tun Jugah, Bulatan Kenyalang and Jalan Masuk ke Lapangan Terbang Kuching. Driven at road speeds
(`driveRoute`'s new per-point `speeds`: trunk 80, primary 60, secondary/tertiary 50, unclassified 40, residential 30,
service 20 km/h, slowing in time for a lower limit ahead), corners at 25 km/h. It crosses the old map's edge at z 2,560
and streams the new chunks all the way. The route ends on the Departure Hall edges by name (the Arrival Hall road runs
alongside, below the viaduct, and a plain nearest-edge snap ends there).

**Drive check (desktop, Low, `raw/desktop-g.txt`):** reached the kerb, 9,387 m in 614 s (55 km/h mean, 78 km/h top),
**0 frames on unbuilt ground**, 0 impacts, never inside a building or water, 1 reverse recovery, 239 frames (4 s) with a
wheel off the asphalt (roundabouts). On the phone G reached the kerb in all six runs (day and night) with 0 unbuilt frames.

### By day (`raw/day-base-series.txt`, `raw/day-series.txt`)

| p95 ms (each run) | A | C | E | F | G |
|---|---|---|---|---|---|
| Merge build, today | **33.2** (33.2, 33.2, 33.0) | **32.0** (32.0, 32.1, 32.0) | **29.8** (29.6, 30.2, 29.8) | **30.2** (30.8, 30.2, 30.2) | – |
| **S2** | **33.0** (32.7, 33.0, 33.0) | **32.0** (31.7, 32.0, 32.2) | **29.9** (29.6, 29.9, 30.1) | **30.1** (30.5, 30.1, 30.1) | **30.1** (30.1, 30.0, 30.3) |
| Merge's own numbers | 33.0 | 32.4 | 30.0 | 30.2 | – |
| Median S2 | 22.3 | 19.9 | 18.0 | 18.4 | 17.7 |

**Budget held:** A/C/E/F within 0.5 ms of the merge (and of the merge build the same evening), **G 30.1 ms ≤ 33**.
Frames over 100 ms: S2 E 114 and 118 ms (runs 2, 3), G 114 ms (run 2); the merge build had one tonight (C 102 ms, run 1;
the merge's own runs: C 2, E 1). All three are "other" frames: 4–6 ms in the game's timed code, the rest outside it, with no chunk built, no
new geometry, program or texture in the frame (the class P1 traced to GPU-process stalls). None comes from building or
uploads.

### By night (21:00, dry; `raw/night-series.txt`)

| p95 ms (each run) | E | F | G |
|---|---|---|---|
| **S2** | **30.9** (31.2, 30.9, 30.6) | **31.5** (31.5, 31.5, 31.2) | **31.3** (31.3, 31.3, 31.3) |
| Merge's final code (its notes, 2 runs) | 30.8, 30.9 | 31.8, 31.4 | – |
| Median S2 | 19.2 | 19.8 | 19.5 |

**Budget held: E, F, G ≤ 33 ms at night.** The render scale sat at the floor (0.75) at the end of every night run, as
the merge saw in A and C; G's p99 is 37.6–38.2 ms. G reached the kerb in all three runs with 0 unbuilt frames and 0
impacts (as did E and F). A and C at night were not run: the owner accepted about 36 / 35 ms there on 2026-11-29 ("Accept 36 ms at night", the
merge's open item, now **accepted**, not open), and S2 does not touch the old town. Frames over 100 ms: G 118 ms (run 2) and 117 ms (run 3), none in E or F. The 117 ms frame is
"other" with nothing built or new. The 118 ms frame had 6.6 ms of chunk work and one new texture (a chunk's sign
boards) in it, with 101 ms outside the timed code, so it could not be ruled out as an upload stall from the frame record
alone. **Two more night runs of G with `--gl-calls --who-geo`** (`raw/night-gl-series.txt`): p95 30.9 and 30.8 ms, no
frame over 100 ms; their slowest frames (90 and 79 ms) carried only about 5 kB of per-frame buffer updates
(`bufferSubData`), no texture or geometry upload, and 70–75 ms outside the timed code: GPU-side, like every traced slow
frame since P1. So over 5 night runs of G: 2 frames over 100 ms, one clearly not from building or uploads, one (118 ms)
**probably not but not proven**: an untraced frame with one sign-board texture created in it. Recorded as such.

### Start-up (time from page load to `ready`, the bench's cold loads on the phone, files served `no-store`)

| | run 1 | run 2 | run 3 | median |
|---|---|---|---|---|
| Merge build | 5.53 s | 6.36 s | 6.49 s | 6.36 s |
| S2 | 5.58 s | 6.65 s | 6.26 s | 6.26 s |

**No measurable change** (budget ≤ +20 %). `ready` waits for the manifest (5.6 → 11.3 kB), `height.bin` (264 → 638 kB) and the
spawn chunks; the drive graph (traffic) loads after `ready`, and the walking graph and overview only when the map or the GPS
first needs them. So **the whole-map files were not split by region**: their growth does not reach start-up.

### Data download

| File | Before | S2 | gzip before → S2 |
|---|---|---|---|
| `drive-graph.json` | 474 kB | 1,002 kB | 164 → 339 kB |
| `graph.json` (walking) | 506 kB | 1,050 kB | 172 → 349 kB |
| `height.bin` | 264 kB | 638 kB | 165 → 425 kB |
| `overview.json` | 268 kB | 542 kB | 89 → 178 kB |
| `signals.json`, `jobs.json`, `manifest.json`, `places/index.json` | 63 kB | 109 kB | 17 → 30 kB |
| **Whole-map files** | **1.59 MB** | **3.36 MB** | **0.60 → 1.32 MB** |
| Chunk files (1 per chunk, fetched near the player) | 6.34 MB (513) | 13.02 MB (1,242) | 2.33 → 4.86 MB |
| Place files | 0.98 MB | 1.97 MB | |
| `data/` in the build | 11 MB | 23 MB | |

A session downloads the whole-map files it uses (1.0–3.4 MB) plus the chunks it visits (about 9 kB each, 30 kB at most).

### Worst chunk triangles (`tools/dev/s2-chunk-tris.mts`, desktop Medium, every chunk at full detail)
Merge build: 513 chunks, worst **106,456** (`1_0`); S2: 1,242 chunks, worst **106,524** (`1_0`, +0.06 %; budget +15 %).
Worst in the new area 56,186 (`-6_32`), median 20,983 (old area 21,667). Old chunks change by −1,852 to +590 triangles
(median 0), from the new landuse polygons. `raw/chunk-tris-merge.json`, `raw/chunk-tris-s2.json`.

### Not done, because the budgets held
- **P2's deferred item 4** (an outer-ring merged, simplified mesh per chunk): the brief allows it only if G or the existing
  scenes miss their budgets; by day none does. (Night: below.) The JavaScript draw-cost profile that was to come first was
  therefore not needed: S2 adds no meshes per chunk.
- **Regional split of the whole-map files**: start-up did not grow.
- **A longer look-ahead for fast drives** (the e2e fix removed P1's second block): G at up to 80 km/h had 0 unbuilt frames in
  every run, so none was added.

## Quality (details in `CRITIQUE.md`)

Six new south views (trunk road, residential street, shop-house row, roundabout, junction with signals, airport road)
each next to a comparable old-map view from the same build, on desktop Medium and the phone, critiqued blind with the
sides shuffled (`kuching-city-tour` rubric, fresh reviewer subagents). **Every pair was judged the same city and the same
visual style.** Round 1: 11 of 12 south views within 0.5 of their comparable (five higher); the phone residential view
failed (1.5 against 2.5) because it was placed at a taman's edge looking at land with no mapped building; re-placed inside
the estate it scores 2.5 / 2 (desktop) and 2 / 2 (phone) against 2 / 2. The 14 frozen tour views do not drop: all but two
are pixel-identical apart from walkers and traffic, and view 10 (The Spring, now on mapped `landuse=retail` paving) scored
higher than the merge on both devices. The full map (`map-full.jpg`) shows the whole grown area; the minimap needed no
change (it reads the overview's bounds).

## Pitfalls met here

- **Overpass mirrors can be months stale.** Three of 60 tiles came back from a mirror with OSM data of July 2026 (older than
  the cache being replaced) and would have silently rolled the old city back. `fetch-osm.ts` now refuses an answer whose
  `timestamp_osm_base` is older than 3 days (`--min-base=` to set it) and records the oldest tile's base in the meta file.
  overpass-api.de was at capacity (502) all evening; `maps.mail.ru` was current and fast.
- **Old 3 × 2 OSM parts had the same file names** as the new tiles would have had (`roads_0_0.json`); the tiles are now
  named by their own bbox and reused only with `--resume`.
- **Chunk files are not byte-stable across data refreshes:** the name table follows the OSM extract's element order and
  signal junctions are renumbered, so most "differences" are indices. Compare with `tools/dev/s2-chunk-diff.mts` (order-free
  form), and attribute changes with `--osm-old/--osm-new`.
- **Tests pinned to the old map** (counts, digests, "every chunk has a context") were checked on the pre-S2 data before
  re-pinning, by swapping `public/data/kuching` with a copy; do the same next time the data grows.
- **The drive-graph end snap picks the nearest stopping edge in 2D:** at the terminal, the Arrival Hall road below the
  Departure Hall viaduct wins. G ends on the Departure Hall edges by name.
- **A view placed by a rule can still be unfair:** check the minimap orientation (north-up) and a top-down shot before
  blaming the city for an empty frame.
- **The bench's routes are read from `public/data/kuching`** in the folder it runs from; a baseline build with older data
  needs `K3D_DATA=<copy of its data>`.
- The phone bench and frame-time e2e specs must not share the laptop; shots on the laptop while the phone runs are fine.
- In G, the car's largest gap to the surface under it is 0.6 m (0.15 m in C/E, 0.09 m in F): probably on a flyover or
  viaduct ramp (Uplands Flyover, the Departure Hall viaduct). Not traced; worth a look when S3c builds the kerb.

## Checks

- **Typecheck** clean. **Unit tests** 385/385 (`npm test`; five re-pinned or corrected, above).
- **`npm run data:validate`** 11/11 (`raw/validate.txt`, `docs/validation-report.json`): road vertices max 7.04 mm over
  79,708, no road way missing; OSM footprints max 7.05 mm; machine footprints within the 0.3 m simplification; water
  6.52 mm; all 34 landmarks inside their mapped features; Darul Hana Bridge spans the river; spawn on dry ground.
- **`worker-compare`** (`raw/compare-low.*`, Low, the seven usual places plus five in the south with the new
  `--extra-spots`): 186 chunks, **124 identical, 56 differ only in the sign texture's `flipY`, 6 in kerbs and roads at a
  chunk border** (the known neighbour race; 2 of them in the south, `-3_29` and `2_27`); no "could not build" warning.
- **e2e, full suite on a fresh server** (`raw/e2e-full.txt`, 41 min, port from the
  per-checkout scheme, `reuseExistingServer: false`): **168 passed, 2 failed, 8 did not run.**
  - `gameplay.spec.ts` "chunks stream in ahead of the player and old ones are released": the test walks the longest major
    road inside the map; on the grown map that is 2,740 m (was 1,686 m), more than the walk's 400 game-seconds cover, so
    `reached` was false by construction (no unloaded chunk, no edge, 52 fetched, 122 released). The test now walks the
    road's first 1,700 m, the length it was timed for; re-run passes (`raw/e2e-rerun-gameplay.txt`).
  - `character-p5.spec.ts` E1.1 (worst frame over 12 character swaps), the frame-time test that also failed once in the
    merge's run; its 8 serial siblings did not run after it. The whole file re-run: **9/9**
    (`raw/e2e-rerun-character-p5.txt`).
  - So **all 178 tests pass** on the final code (168 in the full run + the two re-runs). The layout specs' rewritten
    `docs/screenshots/*.png` were restored.
- **Drive from the Waterfront to the airport gate:** scenario G reached the Departure Hall kerb in all 3 day and 5 night
  runs on the phone and on the desktop, 0 frames on unbuilt ground, 0 impacts.

## Files

New: `tools/dev/s2-chunk-diff.mts` (order-free chunk diff with OSM attribution), `tools/dev/s2-chunk-tris.mts` (every
chunk's full-detail triangles), `tools/dev/s2-views.mts` + `s2-views.spec.json` / `s2-views.json` (views placed by rule).
Changed: `src/world/config.ts` (`DATA_BBOX`), `src/ui/Credits.ts` (map data date), `tools/extract-map-data/fetch-osm.ts`
(bbox-named tiles, `--resume`, stale-mirror refusal, aeroway, mail.ru mirror), `fetch-pois.ts` / `fetch-street.ts` (mirror),
`tools/dev/drive-bench.ts` (scenario G), `tests/e2e/driving-helpers.ts` (`speeds`), `tests/e2e/helpers.ts` (`K3D_DATA`),
`tools/dev/worker-compare.ts` (`--extra-spots`), five unit tests, all of `public/data/kuching/`, `docs/DATA_COVERAGE.md`,
`docs/GEOGRAPHIC_SOURCES.md`, `docs/LIMITATIONS.md`. `docs/FLAGS.md`: no new flag (S2 adds data, not features; there is no
`?flag=0` for the old map, whose data is in git at `7a984af`).

## What is left (for S3 and later)
- S3a–c build the four places on this data (notes above). The airport's runway, taxiways and aprons need drawing as
  surfaces; the terminal and hangars are ordinary buildings today.
- The 0.6 m car-to-surface gap somewhere on G (pitfalls) is not traced.
- The reviewer's common complaints (lawns, five-foot ways, roundabout islands, signs) apply to the old city equally.

## For S3: how OpenStreetMap maps the four places (data of 2026-11-28)

In S2 all four are ordinary generated city: OSM and Overture footprints drawn by the shared classifier and atlas, mapped
roads, no hand-built kit. `aeroway=*` ways are now in the OSM cache (`poi` group) but the generator ignores them.

### Kuching International Airport (1.479–1.497 N, 110.334–110.377 E)
- **Terminals** (`aeroway=terminal`, all buildings): way `166193440` "KIA Main Terminal (Landside)"
  (`building=airport_terminal`, `layer=1`, centre 1.4874, 110.3417), `233136282` "KIA Airside" (1.4869, 110.3419),
  `233135707` "VVIP Terminal", `233136922` "Hornbill Skyways" (`building=airport_terminal`), `233137197` "Police Air Wing".
- **Control tower** way `1359331041` (`aeroway=tower`, `building=yes`, 1.4878, 110.3437); about 20 **hangars**
  (`aeroway=hangar` + `building`, ways `13593310xx` / `13593533xx`) north of the runway at 1.480–1.489 N.
- **Kerb roads:** way `232514898` "Departure Hall" (`highway=unclassified`, one-way, 1.4891, 110.3434 → 1.4879, 110.3422)
  and `233113972` "Arrival Hall" (one-way, 1.4895, 110.3432 → 1.4879, 110.3392). Scenario G ends in the middle of the
  Departure Hall way. Access: trunk `190534057` / `69435916` "Jalan Masuk ke Lapangan Terbang Kuching" (one-way pair),
  `233138126` Jalan Lapangan Terbang (`trunk_link`), and `233128592` "Airport Perimeter Road" (tertiary).
- Nearby, in the same tiles: Kuching Sentral (way `233102161`, `shop=mall`, 4 levels) and its bus station
  (`545672101`), Raia Hotel (`1104438581`).
- **Airfield** (in the OSM cache since S2, not drawn): aerodrome boundary way `166193383` (`aeroway=aerodrome`, `iata=KCH`,
  `icao=WBGG`, `ele=27`, 1.4794–1.4971 N, 110.3342–110.3768 E: inside the map with 0.0034° to spare in the south);
  **runway** way `34932822` (`ref=07/25`, asphalt, 1.4810–1.4935 N, 110.3369–110.3685 E); 81 taxiways; aprons
  `120531295` "Main Apron", `233133264` "Cargo Apron", `233133700` "General Aviation Apron", `233134792` "Military Apron",
  `233197491` "Remote Apron", plus a stopway `1416927583`; 13 `aeroway=jet_bridge`, 10 gates, 2 windsocks, navigation aids,
  a helipad node `12582210826`. **Car park:** way `233133939` "Kuching International Airport Car Park" (surface,
  1.4875–1.4894 N, 110.3399–110.3427 E). In S2 the generator draws the runway field as plain ground: S3c must add
  runway, taxiways and aprons as surfaces (they are not `highway=*`, so no road, drive or walk graph uses them).

### The Spring (`way/166091377`, 1.5348–1.5365 N): now whole
- Outline and frontage unchanged (above). New since 2026-11-14: `landuse=retail` way `1583533018` covers the plot, so the
  forecourt ground is commercial paving; two mapped surface car parks: `234064156` "The Spring Open Car Park"
  (1.5361–1.5369 N) and `234064168` "The Spring Premium Car Park" (1.5349–1.5360 N, the part that was outside the map).
  Persiaran Spring now runs all the way round.

### Vivacity Megamall (about 1.5267 N, 110.3693 E)
- Footprint: way `249608123` (`building=yes`, 35,800 m², `addr:street=Jalan Wan Alwi`; the POI extract names it
  "Vivacity Megamall", `shop=mall`), no levels or height tag, so the generator estimates 12 m (the > 2,500 m² class) and the
  classifier draws it as a mall box. Its plot: `landuse=retail` way `1584799054` (46,900 m², new) and `1239628460`.
- Frontage road: Jalan Wan Alwi, mapped as a one-way pair (`highway=primary`, `lanes=2`, refs Q112A / Q112B), so it has a
  median; signal junctions 53 (Jalan Wan Alwi × Lorong Wan Alwi 5) and 42 in `signals.json`.

### Saradise (BDC, about 1.505 N, 110.361 E)
- No building named Saradise. Plots: `landuse=retail` way `351607810` "BDC Commercial Centre" (45,000 m²) and three
  new `landuse=commercial` ways `1584743571` / `1584743569` / `1584743570` (41,000 / 14,700 / 10,300 m²).
- Blocks: OSM `building=yes` footprints `566860329` (8,500 m²), `566860322` (8,200 m²), `566860321` (6,300 m², with an
  address "Level 1, Lot 41, Block D1"), `566860330` (6,200 m²) and smaller ones; about 20 named shops, cafés and
  restaurants are mapped as POI nodes inside them (e.g. "Hi Gadget @Saradise", "TAKA Patisserie Saradise", 7-Eleven).
- Roads: Jalan Saradise (`secondary` / `unclassified`, one-way pieces), Lorong Saradise 5 (one-way residential),
  signal junction 43 (Jalan Stutong × Jalan Saradise × BDC Lorong C).
