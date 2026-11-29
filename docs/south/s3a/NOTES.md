# S3a: The Spring and Vivacity Megamall

Branch `claude/perf-south-s3a-8deb24`, from `3d33197` (P0–P3, night 3, S2's grown map, icons rounds 2–5).
**Status: PARTIAL** (2026-11-29). Both malls are built and in the tour, the phone holds its budget and the checks pass.
Both new views score **3** in the blind critique, desktop and phone, not the 4 the brief aims for; each is at or above
its old-city comparable. The first close-out was **stopped** by the quality rule: view 16 scored 2.5 on the phone.
The owner said "Fix, then S3b", and the fix is below (section "The view-16 fix"). Flag `malls` (`?malls=0` = S2;
The Spring's additions also need `places`).

## References (licensed only; `public/reference/manifest.json`, "consulted")

| Photograph | Author, date, licence | Used for |
|---|---|---|
| [The Spring Shopping Mall Kuching.jpg](https://commons.wikimedia.org/wiki/File:The_Spring_Shopping_Mall_Kuching.jpg) | TheSpringKuching, 2025-06-12, CC BY-SA 4.0 (N3-M2 had it) | Now placed: taken from the footbridge over Jalan Simpang Tiga (way 232328847), it shows the **west face** (ring edge 24, 83.6 m) over the premium car park: the name at the north end, H&M, TA KIONG, MUJI / UNIQLO, GSC, PADINI / TOYS"R"US on three bands, a deep white canopy, the mapped fee barrier (node 2406872432) with a white sail and a booth, dark louvred vents with white railings, trees. The camera geometry was fitted to the two corners of the face to place each board along it. Its proportions give the height (below). |
| [Vivacity Megamall at Jalan Wan Alwi, Kuching.jpg](https://commons.wikimedia.org/wiki/File:Vivacity_Megamall_at_Jalan_Wan_Alwi,_Kuching.jpg) | Cerevisae, 2023-03-19, CC BY-SA 4.0 (GPS 1.527632, 110.368057: the corner of Lorong Wan Alwi 5) | The frontage: a wall of shaded cubes (light tops, yellow/orange/tan and black/brown sides) with VIVACITY on a band, pink-brown stone cladding with stacked boards (PARKSON 百盛, EVERRISE, UNIQLO, MR.D.I.Y.; SPORTS DIRECT lower down), a glazed atrium, palms, and white condominium towers with grey bands on the podium. Tour view 15 stands where it was taken. |

Two more Commons photographs near Vivacity (shop interiors, CC BY 4.0) were looked at and not used. No Google imagery.
**Names on boards** come only from these two photographs and from OSM (the mall names, N3-M2's mapped tenants); plain
lettering in the boards' colours, no logos.

## What OpenStreetMap maps (data 2026-11-28; barrier and entrance nodes from Overpass 2026-11-29, `raw/overpass-malls.json`)
World metres from `tools/dev/s3a-malls.mts` (`raw/malls-world.txt`).
- **The Spring** (way 166091377, `building:levels=4`): two surface car parks, **234064156 "The Spring Open Car Park"** and
  **234064168 "The Spring Premium Car Park"**, each with mapped service ways through it; lift gates 2406872432 (fee=yes),
  9221140968, 7814203774, 11187500543; **parking entrances on the outline itself**: nodes 2771900711 and 2771904117 are
  vertices 3 and 4 (edge 3, 8.1 m: a car-park mouth) and 2771919443 is vertex 13; the basement ramp 1409703002 (layer −1);
  the footway 1323740758 from the sheltered bus stop 4001924379 and the footbridge to the mall's north-west corner; bus
  stops 4001924379, 6461026115, 6461026198 on Jalan Simpang Tiga (already drawn by StreetEdges). **No taxi stand and no
  `entrance=*` node is mapped** at either mall.
- **Vivacity** (way 249608123, `shop=mall`, no height or levels; OSM's description names "The Jazz Suites @ VIVACITY", 672
  condominium units): multi-storey parking entrance 4352141866 (vertex 48, the west end), underground entrance 7787978617
  with its lift gate 12113946904 on the frontage service lane, basement ramps 1456849747 and 1497560639 (layer −1), Jalan
  Wan Alwi as a one-way pair with a median. **No `amenity=parking` is mapped** (the photograph's and the map's parking is
  in the building).

## Lot / element tables

### The Spring (all round; N3-M2's east frontage kept as it was)
| Element | Status | Basis |
|---|---|---|
| Outline, 4 levels, name | Verified (mapped) | OSM |
| Height 20.1 m to the parapet (storeys 5.4 / 4.6 / 4.6 / 4.6 m + roof and parapet); S2 drew 14.2 m | Approximate | the photograph's proportions (face length mapped, 83.6 m); `patchChunkData` sets `b.h` so collision and minimap agree |
| Ribbon windows at the floor lines, white panel cladding | Verified form | photograph |
| West face: deep white canopy on slim columns, door bays every 21 m | Verified form / approximate places | photograph |
| West-face boards: THE Spring, H&M, TA KIONG, MUJI, UNIQLO, GSC, PADINI, TOYS"R"US | Verified names; places approximate (camera fit) | photograph |
| North-west entrance (glazed portal, canopy, paving) on edge 21, 7 m from its west end | Approximate | where the mapped footway from the bus stop and footbridge arrives |
| Covered walk of white sails along footway 1323740758 to that door | Verified form (sail canopies in the photograph); route mapped | photograph, OSM |
| Car-park mouths at edge 3 and vertex 13 (dark opening, concrete frame, striped beam) | Place verified (mapped nodes); form approximate | OSM |
| Car parks: rings, aisles | Verified (mapped) | OSM |
| Bays (2.5 m wide, at right angles to the aisles) on a grid fitted to the mapped aisles: open car park 217 bays (module 15.3 m: its two long mapped aisles are 61 m apart, four modules), premium car park 96 bays (109 before the vents were kept clear) (module 16.6 m: the two legs of its mapped loop) | Approximate | rule |
| Cars in 220 of 313 bays (70 % / 72 % taken), kapcai in threes in about one empty bay in four | Approximate | rule; generic car of Jalan Gambier |
| Lift gates with striped arms; booths where a fee is mapped or the photograph shows one | Places verified; form approximate | OSM, photograph |
| Louvred vents and white railings along the premium car park's road edge (every 13.5 m) | Verified form; places approximate | photograph |
| Covered drains (slabs end to end, a grate every third slab) along Persiaran Spring, the slip roads and Jalan Simpang Tiga's east carriageway (the fix) | Approximate | rule: OSM maps no drain; covered drains are usual along mall frontages |
| Darker tarmac under the bays, 0.16 m lines, row back lines (the fix) | Approximate | rule |

### Vivacity Megamall
| Element | Status | Basis |
|---|---|---|
| Outline (51 vertices, 412 × 100 m) | Verified (mapped) | OSM |
| Podium 24 m + 1.1 m parapet (OSM has no height; S2's generator estimated 12 m) | Approximate | photograph (storeys) |
| Frontage parts west to east: cube wall (x < 2690), stone with boards (to 2740), glazed atrium (to 2790), stone with plain banners | Verified form; extents approximate | photograph (camera at the mapped corner) |
| Boards VIVACITY (twice), PARKSON 百盛, EVERRISE, UNIQLO, MR.D.I.Y., SPORTS DIRECT | Verified names; places approximate | photograph |
| Porte-cochère over the drop-off at the atrium | Approximate | form typical of the mall entrances; place = the glazed atrium |
| Car-park decks (dark slots) on the west end and the back | Approximate | the mapped multi-storey entrance |
| Car-park mouths: multi-storey (node 4352141866), ramp 1497560639 in and out on the east face, the underground ramp at node 7787978617 (covered mouth facing the lane) | Places verified (mapped); form approximate | OSM |
| Four condominium towers (36/34/34/30 × 17 m, 18/17/16/14 storeys above the podium; white/cream/grey paint, grey band, balconies, coloured frames, overhanging crown) | Verified that they exist (photograph, OSM description); footprints, heights, places **approximate** | photograph |
| Palms and kapcai on the frontage verge, clear of every road | Verified form (palms); places approximate | photograph, rule |

## What was built (files)
- `src/world/district/malls.ts` (new, pure): the flag, heights, car parks and the bay grid, gates, vents, walk, signs,
  Vivacity's parts, towers and portals, `patchMallsData`, `mallObstacles`, `ringEdge`.
- `src/world/landmarks/springAround.ts` (new): The Spring's west canopy, NW entrance, car-park mouths, sails; called from
  N3-M2's `landmarks/theSpring.ts` (storeys and ribbons changed with the flag).
- `src/world/landmarks/mallCarParks.ts` (new): bay lines, cars, kapcai, gates, booths, vents and railings (chunks 5_9,
  5_10, 6_9). `src/world/landmarks/vivacity.ts` (new): the whole of Vivacity, with a low form (podium walls and plain
  towers) outside the full-detail ring.
- Registered in `landmarks/index.ts`; signs through `PlaceIndex.ts` (8 new board styles in `Labels.ts`); collision in
  `CollisionWorld.ts`; heights in `worker/chunkData.ts` `patchChunkData`; `play/parked.ts` keeps takeable vehicles off
  the mall aisles; `IndiaStreetMesh.car`/`kapcai` exported.
- **Worker:** everything is built in the chunk worker with the shared landmark material (vertex colours, one mesh per
  builder per chunk). No new material, so no `MODULE_MATERIALS` entry and no Low-tier swap (the landmark material is
  Lambert already); no builder keeps a reference, so no `adopt`.
- Tour: `tools/dev/city-tour.json` grows to 16 views: **15-vivacity** (the photograph's corner, looking along Jalan Wan
  Alwi) and **16-the-spring-west**: since the fix, on the footway at the foot of the footbridge steps by the bus stop on Jalan
  Simpang Tiga (x 1343.1, z 2470), looking at the whole west face; it was first on the walk between the car parks
  (x 1362, z 2483). View 10 is
  unchanged. Bench: `drive-bench.ts` scenarios **H** (standing at view 16) and **V** (standing at view 15), 10 s each.
- Tools: `tools/dev/s3a-malls.mts` (mapped features in world metres), `tools/dev/blind-pair.ts` (blind side-by-side with
  the HUD blacked out). Unit tests: `tests/unit/s3a-malls.test.ts` (7).

## Phone (Huawei Y9 Prime 2019, Low, adaptation on, `--settle=60`, `time=day&rain=off&date=2026-11-28`, 3 cold runs)
The final build (all review fixes in, `C:/Kuching3D-night-builds/s3a-final2`), A/C/E/F/G plus the two new standing
scenes, `phone-bench.sh` with `COOL=36`. Log `raw/day-final-series.txt`; summary by `tools/dev/s3a-summary.mts`.

| Scene | p95 ms (runs) | S2 day | Δ | median | frames > 100 ms | max tris (k) |
|---|---|---|---|---|---|---|
| A stationary | **33.2** (33.2, 32.5, 33.2) | 33.0 | +0.2 | 22.0 | 0/0/0 | 422 |
| C block loop | **32.1** (32.2, 32.1, 31.6) | 32.0 | +0.1 | 20.0 | 0/0/0 | 473 |
| E central loop | **29.5** (29.5, 29.4, 30.0) | 29.9 | −0.4 | 17.7 | 1/1/0 | 550 |
| F fast trunk | **30.0** (29.9, 30.0, 30.3) | 30.1 | −0.1 | 17.7 | 0/0/0 | 125 |
| G airport | **30.2** (30.1, 30.2, 30.3) | 30.1 | +0.1 | 18.2 | 0/0/0 | 300 |
| **V standing at Vivacity** (view 15) | **29.6** (29.2, 29.6, 29.8) | – (≤ 33) | | 17.6 | 0/0/0 | 88 |
| **H standing at The Spring west** (view 16, its first spot) | 28.9 (28.9, 28.9, 27.9) | – (≤ 33) | | 17.6 | 0/0/0 | 101 |
| **H at view 16's new spot, the fix build** (`raw/day-fix-H.txt`) | **29.0** (28.3, 29.1, 29.0) | – (≤ 33) | | 17.0 | 0/0/0 | 107 |

Every scene is within 0.5 ms of S2 and both malls stand well under 33 ms. The two frames over 100 ms (E, 101 and 112 ms)
are "other" time with no chunk build, no new geometry, texture or program in the frame (`worst` in the JSON): GPU-side
stalls on the central loop, as in S2's E, not building or uploads. The round-1 build (before the round-2 dressing and the
review fixes) gave A/C/E/F/G/V/H 32.9/31.8/30.1/30.3/30.1/29.2/28.6 (`raw/day-round1-summary.txt`; E had one 106–150 ms
"other" frame per run). The battery read by `adb dumpsys` failed now and then, so the thermal gate was not applied before
every run; the temperatures recorded were 52–62 °C GPU, thermal status 0 throughout.

## The view-16 fix (owner: "Fix, then S3b")
- **What the stripe was.** Persiaran Spring's open monsoon drain, seen edge-on 10 m in front of the old camera.
  StreetEdges (N1-M4) infers a footpath and an open drain beside every tertiary road.
  - Fix: `district/malls.ts` lists `SPRING_COVERED_DRAINS`. The Spring's frontage roads draw a **covered drain**
    (StreetEdges `covers()`): 0.9 m slabs end to end, with a steel grate every third slab.
  - The roads are Persiaran Spring (1237952410, 1237952402), the slip roads (838287818, 838287819) and Jalan Simpang
    Tiga's east carriageway along the car parks (1570540876, 1570540875).
  - Same flags as the rest (`malls` and `places`). Approximate: OSM maps no drain.
  - Chunks touched: 5_9, 5_10, 6_9 and 6_10 only.
- **Bay lines** (`mallCarParks.ts`): darker tarmac under each bay, dividers 0.16 m wide (were 0.12), a line along the
  back of each row.
  - They read clearly from above and within about 15 m at eye level.
  - From 40 m and more they are thinner than a pixel at that grazing angle, so the car park reads from the walk as rows of
    cars.
- **The frame.** View 16 and bench H moved to **x 1343.1, z 2470, yaw −2.103, pitch 0**, on footway 1323740758 at the
  foot of the footbridge steps by the bus stop.
  - From there the whole 83.6 m west face falls inside the portrait phone frame (horizontal field about 33°; the face
    spans about 25° from here).
  - The first spot was 17–30 m from the face, where a portrait frame held only the name board and the booths.
  - Spots tried and rejected:
    - the gate area and the walk by the car parks: too close;
    - the far bus stop across the road: the camera stands inside the shelter.
- **Cost.** About 5k more triangles in The Spring's chunks.
  - H at the new spot: p95 **29.0 ms** (28.3, 29.1, 29.0), worst frame 35 ms.
  - A/C/E/F/G were not re-run: nothing changed outside The Spring's chunks. Scenario G drives past them on Jalan Simpang
    Tiga, so it streams the extra triangles, about 5 % of one chunk.
- **Critique.** A fresh blind review against 09 Satok, sides shuffled, scored view 16 **3 on the phone** (Satok 2.5) and
  **3 on desktop** (Satok 3). Details in `CRITIQUE.md`.

## Checks
- Typecheck clean; unit **397/397** (`raw/unit.txt`, after the review fixes), 7 new in `tests/unit/s3a-malls.test.ts`.
- e2e, full suite on a fresh server (its own port): **168 passed, 3 failed, 8 did not run** (`raw/e2e-full.txt`), with
  another session's desktop bench and an orphaned phone run on the laptop. Re-runs alone: landmarks forecourt walk and
  m6 settings (90 s `ready` timeouts) pass 8/8 (`raw/e2e-rerun-landmarks-m6.txt`); `character-p5` (E1.1, worst swap frame
  66.7 ms in the suite, 583 ms in a first solo re-run while the laptop was still busy) **passes 9/9** on a quieter laptop
  (`raw/e2e-rerun-character-p5-2.txt`). None of the three touches the malls.
- `worker-compare` (Low, worker off vs on) on the final build with extra spots at both malls: 84 identical, 40 different,
  38 of them only the known sign-texture `flipY` (all four mall chunks 5_9, 5_10, 6_9, 10_13 among them) and 2 border
  road chunks (-1_0, 2_-2) that move between runs; no errors, nothing "could not build" (`raw/compare-low-3.json`).
- A code review subagent found five bugs, all fixed before the final build: invisible obstacles with `?places=0`, bays on
  vents, porte-cochère columns in a mapped lane, no collision for booths/columns/ramp walls, a board cut by the canopy.
- Phone tour of all 16 views (`tour-phone/`, `sheet-phone.jpg`), desktop tour (`tour-desktop/`, `sheet-desktop.jpg`).

- **After the fix** (fix build `C:/Kuching3D-night-builds/s3a-fix`):
  - Typecheck is clean.
  - Unit tests: 397/398 in the suite run. The failure was char-p5 U1.4, a timing bound, with 114 ms on a loaded laptop;
    it passes 51/51 alone (`raw/unit-fix*.txt`). `s3a-malls` is 8/8 with the new covered-drain test.
  - e2e, run on its own server: `district`, `landmarks` and `production` specs: 12/12 pass (`raw/e2e-fix.txt`).
  - `worker-compare`, run twice with spots at both malls and the new view 16:
    - Run 1: 5_9 and 6_9 showed small road and structure differences. They were about 240 indices, not the ~4,000 the
      covered drain adds.
    - Run 2: 5_9 and 6_9 differ only by the known flipY. The border differences moved to −1_−1, −1_0, 2_−2 and 5_8,
      which is the known race. No errors in either run (`raw/compare-low-fix*.json`).
  - Desktop and phone shots of 09 and 16 were re-taken from the fix build; the other 14 views are from the final build
    before the fix.

## Pitfalls for S3b
- **A licensed photograph can place itself:** Commons files often carry GPS. Fit the camera to two mapped corners of the
  face it shows (bearing + one focal length) and you get every board's place along the face and a height from the
  proportions; that is how the Spring's west face and its 20.1 m were settled.
- **Car parks:** fit the bay grid to the mapped aisles (direction and phase from one, the module from the distance to a
  parallel one), so bays never sit on a mapped aisle. Takeable parked vehicles (`play/parked.ts`) are capped at 6–16 on
  screen by LifeRender's budget, far too few for a mall car park: draw the cars static in the landmark mesh (about 40
  triangles each) and add their boxes to `mallObstacles`; then keep `parkingSpots` off those car parks.
- **Signs are sized by their height** (`h`), the width follows the text; boards of 1–1.5 m vanish at 100 m. Mall boards
  want 2.2–5.5 m.
- **An underside drawn with a downward normal is dark** under the Lambert landmark material (it is double sided, the
  back face flips the normal): for canopies seen from below, wind the triangle to face down and keep the normal up.
- **Tour camera pitch is positive downward** (0.32 looks at the road; −0.12 looks up at towers).
- **Teleporting onto a footbridge puts the player on the ground below it**, so a photograph taken from a bridge cannot be
  matched exactly.
- A bench process started from a background shell outlives a stopped task; killing it may be refused. Chain the next
  series behind a wait for the process to exit instead of starting a second one on the phone.
- `blind-pair.ts` was made for landscape shots; phone tour shots are portrait: use `--portrait`, which blacks out only the
  place name and minimap.
- **Inferred street edges show up in hero views:** the open drains of N1-M4 read as a black tear when the camera is a few
  metres from one, edge-on. At a mall or a hero place, check the frame's foreground for them, and cover them where a
  covered drain is plausible (`coveredDrain` in `district/malls.ts`, `covers()` in StreetEdges).
- **Vite in a worktree does not pick up edits, and stopped servers live on:** run shots through a server owned by the
  shot process. The scratch wrapper used here started vite with `createServer` or `preview` in the same node process,
  spawned `shots.ts` asynchronously (a blocking `spawnSync` starves the server) and closed it at the end.
- **A view framed for the desktop can fail on the phone:** view 16 scored 3/3 on the desktop and 2.5 on the phone,
  because the portrait frame at the same camera holds one giant board and a kerb edge. Shoot and critique new views on
  the phone before freezing them.
- The laptop is shared: another session's e2e/bench and orphaned processes (stopped tasks leave `vite preview` children;
  killing them was refused here) make frame-time specs fail; re-run them alone when it is quiet.
- `worker-compare`'s border differences moved between two runs (5_9 in one, 5_8/7_8 in the next): re-run before blaming
  a chunk.
- Saradise (S3b) is mapped as `landuse=retail` / `commercial` plots with OSM `building=yes` blocks and ~20 named POIs
  (S2 NOTES); look for Commons photographs with GPS first, and check `amenity=parking` and parking aisles there the same way.
