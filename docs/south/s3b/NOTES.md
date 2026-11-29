# S3b: Saradise

Branch `claude/perf-south-s3b-34c984`, from `6683cf6` (S3a's tip: P0–P3, night 3, S2's grown map, icons rounds 2–5, both
malls). **Status: ACCEPTED by the owner** (2026-11-29, "Accept as is", after the stop below). Was **STOPPED** (2026-11-29). The first close-out (`48e1dec`) stopped by the quality rule: both new views
scored 2 on desktop and 2.5 on the phone. The owner said "Improve parked car": the shared parked car was rebuilt
(section "The parked-car round") and a fresh blind review scored **both new views 3 on desktop and 2.5 on the phone**,
at or above their old-city comparables (07 Padungan 2.5 / 2.5, 05 Jalan Gambier 2.5 / 2). The phone views are still
below 3, so it stays STOPPED by the brief's rule. The phone holds its budget on the final build: A/C/E/F/G
**33.0/32.1/29.7/29.8/30.0 ms**, all within 0.5 of S3a, Saradise standing **27.4 ms**. Flag `saradise` (`?saradise=0` =
S2's rendering).

## References

**No licensed photograph of Saradise exists that could be used.** Searched 2026-11-29:
- Wikimedia Commons: text search ("Saradise", "Saradise Kuching", "BDC Kuching", "Stutong", "Jalan Stutong",
  "Everrise BDC") and geosearch 1.5 km round 1.5052 N, 110.3612 E: nothing of Saradise (the nearest files are of the
  Blessed Sacrament Church, 880 m west, and the China–Malaysia Friendship Park, 1.2 km north).
- Openverse (Flickr and others): "Saradise", "Saradise Kuching": nothing; "BDC Kuching", "Stutong Kuching": insects and
  three CC BY-NC-ND snapshots unrelated to the place.
- Mapillary (CC BY-SA 4.0, allowed by `docs/MAP_SOURCES.md`): coverage only along Jalan Stutong. One 2018 sequence
  (morgana88, 1 June 2018) passes Block A2's north side; the blocks are 60–100 m off, blurred, and the plaza may not yet
  have been built then. **Looked at, not used**: nothing was measured or copied from it, so it is not in
  `docs/ASSETS.md` or the reference manifest.
- No Google imagery was opened.

So, per `kuching-district` step 1: Saradise is built from mapped geometry and the generic Kuching shop-office of the
2010s, every form, height, colour and dressing is labelled **approximate**, and board names come **only from OSM points**.

## What OpenStreetMap maps (data 2026-11-28; world metres from `tools/dev/s3b-saradise.mts`)
- **Four shop-office blocks**, each mapped as one outline with a covered back lane along its middle
  (`highway=service`, `service=alley`, `covered=yes`) that ends at a vertex of the outline at both ends:
  - way **566860322**, "Block A2" in the addresses: 8,180 m², 165 × 54 m, between Jalan Stutong's frontage loop and the
    plaza; lane 1000434479. S2 drew it 12 m high, classed as a warehouse (corrugated walls, roller doors).
  - way **566860321**, "Block D1": 6,300 m², 137 × 50 m, `building:levels=4` (the only one with levels), lane
    1000434473. S2: 14.2 m, an office slab.
  - way **566860329** (west, north): 8,500 m², lane 1000434482; way **566860330** (west, south): 6,200 m², lane
    1000434476. S2: 12 m boxes.
- **Plots:** `landuse=commercial` 1584743571 (41,000 m², A2, D1 and the plaza), 1584743569 and 1584743570 (the two west
  blocks). `landuse=retail` 351607810 "BDC Commercial Centre" is across Jalan Stutong, not Saradise.
- **Roads:** one-way loops round A2 (830931114, 830931112, 566860323, 830931111) and D1 (830931107, 830931106,
  830931118, 566860320); Jalan Saradise (secondary 1207347079 / 566860315 from the Jalan Stutong signals, a roundabout
  566860316, tertiary 566860317 along D1's south side, one-way loops 566860326 / 566860327 / 566860328 / 830931099 round
  the west blocks); Lorong Saradise 1 (566860318) on the east; parking aisles **1572430515** (a U in the plaza),
  **830931119** (south-east of D1) and **830931102** (south of the west-south block).
- **No `amenity=parking`, no `entrance=*`, no bus stop inside the plots**; one bus stop (11464727296) on Jalan Stutong
  north of the junction.
- **About 80 named points** (shops, cafés, banks, pharmacies, bars, clinics) along the block faces, 20–40 per block;
  several give lot and floor: "GROUND FLOOR, NO26, BLOCK A2", "Sublot 27, Block A2, Level 1", "Lot 28, Block A2, Level
  1", "Lot 29, Block A2", "38 2nd Floor, Block A2", "Sublot 50 / 53, Block D1".
- **Saradise Edge:** 13 machine-detected footprints (Overture) in the plaza's west half, 13–527 m². OSM puts "Common
  Ground Malaysia" at "Block 1, Saradise Edge" and "Sri Thai Authentic Cuisine" on "Level 1 of Block 3 Saradise Edge";
  Overture adds "Level 2 of Block 3" and "Makan Makan Food Court @ Saradise" (Overture names are not used on boards).

## Lot / element tables

### The four blocks
| Element | Status | Basis |
|---|---|---|
| Outlines, back lanes, which faces are long | Verified (mapped) | OSM |
| Frontages = the long faces (within 25° of the longest edge, ≥ 8 m), both sides of each block; the short ends hold the corner lots' side walls and the lane mouths | Verified form (shops are mapped on both long faces of every block); rule | OSM points |
| 4 storeys | Verified for D1 (`building:levels=4`); **approximate** for A2 and the west blocks (same development) | OSM |
| Heights: ground floor 4.6 m (sign band 3.7–4.6 m), three upper floors 3.6 m, parapet 1.3 m: roof at 15.4 m, 16.7 m to the coping (S2: 12 m and 14.2 m) | Approximate | generic shop-office; `patchSaradiseData` sets `b.h` so collision and minimap agree |
| Lot width about 8 m (equal lots per face) | Approximate | A2's mapped points number lots 26–29 about 8.2 m apart along its south face |
| Five-foot way 2.3 m deep (the old town's `ARCADE_DEPTH`), walkable, paving stepped lot by lot with the ground, columns at the lot lines (collision) | Verified form (generic); depth approximate | rule |
| Shopfronts: glass 64 %, roller shutter down 26 %, open 10 % (per lot, by hash) | Approximate | rule |
| Upper floors: A2 and the west-north block one window bay per lot ("ribbon"), D1 and the west-south block two windows per lot; curtains in one window in five; an air-conditioner under one window in four | Approximate | generic |
| Paint: A2 warm white / grey, D1 cream / brown, west-north pale grey / teal, west-south white / terracotta; dark sign bands | Approximate | no photograph |
| Pilasters at every lot line, slab bands, accent fins at the ends' corners, coping | Approximate | generic |
| Lane mouths at both ends (dark passage, steel grille gate, lintel) | Place verified (mapped lane ends); form approximate | OSM |
| Roof: water tanks on stands every 16 m along the lane, two stair cores | Approximate | generic |
| **Boards**: the OSM points' names on the lot they stand at (nearest frontage), one per lot and floor; ground-floor shops on the sign band, upper-floor tenants (address "Level 1", "2nd Floor") on their floor's spandrel; plain lettering in the old city's seven board colours | Names verified (OSM); lots approximate (nearest lot to the mapped point) | OSM |

### Saradise Edge (plaza)
| Element | Status | Basis |
|---|---|---|
| Footprints ≥ 40 m² kept (7), smaller ones dropped (6) | Footprints machine-detected; the cut is a rule | Overture |
| 3 storeys from 200 m², 2 from 100 m², else 1 (3.6 m ground, 3.4 m upper, 0.9 m parapet) | Approximate (Block 3 has a "Level 2": three storeys) | OSM / Overture addresses |
| Glass all round on the ground floor under a 1.4 m canopy, pale or dark upper walls with a window band, flat roof | Approximate | generic F&B block |
| Boards "Common Ground Malaysia", "Sri Thai Authentic Cuisine" on the canopy fascia nearest their mapped point | Names verified (OSM) | OSM |

### Car parks
| Element | Status | Basis |
|---|---|---|
| Rows of 2.5 × 5 m bays at right angles to 16 roads (the loops round the blocks, the west loops, the three mapped aisles), wherever a bay fits wholly inside a commercial plot clear of every road (+1 m), footway, back lane, block outline (+0.6 m) and pavilion canopy: 504 bays (522 before the overlap fix) | Approximate | rule (OSM maps no parking) |
| Cars in 69 % of bays (350) (generic car of Jalan Gambier, static in the mesh, collision boxes), kapcai in threes in one empty bay in four | Approximate | rule |
| Darker tarmac under each bay, 0.16 m white lines, back line | Approximate | as S3a |
| Lamp posts (7.5 m, one arm) every eighth bay of a row | Approximate | rule |
| Covered drains (slabs end to end, a grate every third) along those 16 roads | Approximate | as S3a's mall frontages |
| Takeable parked vehicles (`play/parked.ts`) kept out of the plots | rule | as S3a |

## What was built (files)
- `src/world/district/saradise.ts` (new, pure): the flag, the blocks and their paint, storeys, frontages (`saradiseFronts`),
  the lot frame (`blockFaces`, `laneMouths`, `lotSlabs`, `blockRoof`), `patchSaradiseData` (heights, frontage edges for
  the walkable five-foot way, the Saradise Edge cut), the boards (`saradiseSigns`, `addrFloor`), the bays
  (`saradiseBays`, a separating-axis overlap test), `saradiseFloors` and `saradiseObstacles` for collision, covered
  drains, `inSaradise`, and the mapped tables (roads with drawn widths, plots, outlines, plaza footprints) from
  `tools/dev/s3b-saradise.mts --ts`.
- `src/world/landmarks/saradise.ts` (new): the four blocks and the Saradise Edge pavilions in the shared landmark
  material, with a far form (painted walls, the arcade's shadow, window and sign bands) outside the full-detail ring.
- `src/world/landmarks/saradiseParking.ts` (new): bays, lines, cars, kapcai, lamp posts (full detail only).
- Wiring: `landmarks/index.ts` (registered with the flag; the car-park chunks are a fixed list, checked by a test),
  `worker/chunkData.ts` (`patchSaradiseData` in `patchChunkData`, so both threads patch alike), `CollisionWorld.ts`
  (lot floors, cars, columns), `StreetEdges.ts` (covered drains), `places/PlaceIndex.ts` (boards), `play/parked.ts`,
  `flags.ts` (+ `docs/FLAGS.md`, `tests/unit/flags.test.ts`).
- **Worker:** everything is built in the chunk worker with the shared landmark material; no new material, so no
  `MODULE_MATERIALS` entry, no Low-tier swap (the landmark material is Lambert already), no `adopt` (no builder keeps
  state). The bay layout is computed lazily on first use in each thread (about 50 ms under node), not at registration.
- Tour: `tools/dev/city-tour.json` grows to 18 views: **17-saradise-d1-plaza** (x 2003, z 5940.5, yaw 1.64, pitch 0.02:
  on the loop road 830931107 at the plaza's east end, looking west along Block D1's north face, the five-foot way and
  its boards on the left, the plaza's bays on the right, Saradise Edge ahead) and **18-saradise-a2-front** (x 2028,
  z 5796.5, yaw 1.6, pitch 0: on the frontage loop 830931114 at A2's north-east corner, looking west along its north
  face over the bays, the Jalan Stutong verge on the right). Both are on roads the player can walk or drive, and both
  were framed on the portrait phone first: the row of shops runs down the frame from the near corner.
  Spots tried and dropped: across the verges from Jalan Stutong, the middle of the plaza and the boulevard between the
  west blocks (grass or bare paving filled the lower half of the frame), A2's south face (an "Inspect shop" prompt
  appears there).
- Bench: `drive-bench.ts` scenario **S**, standing at view 17 for 10 s.
- Tools: `tools/dev/s3b-saradise.mts` (mapped features, `--ts` for the tables). Unit tests:
  `tests/unit/s3b-saradise.test.ts` (6).

## The code review and what it changed
A review subagent (given the diff and the goals, not my conclusions) found four real bugs; all fixed before the final
build:
1. **The five-foot way floated or sank by up to 2.4 m.** The Copernicus DEM is a surface model: under these blocks it
   rises by metres where the real buildings stand (A2: −2.5 to +3.4 m about the mean), and the paving was clamped to the
   block's mean ground while the player walked on the terrain. Now every lot stands on its own five-foot way floor (the
   old town's `lotFloor` rule, taken at both ends and the middle of the lot), the lot's storeys stand on that floor, the
   roof stays level over the highest lot, and the collision world gets the floors (`saradiseFloors`), so the player
   stands on the drawn paving.
2. **Bays overlapped at corners and bends** (17 pairs; 6 pairs of parked cars intersected): a separating-axis test now
   rejects any bay touching a kept one; a test checks bays and cars.
3. **Pavilion boards:** one OSM point got a board on every pavilion within 6 m, and one board and canopy stood inside a
   neighbouring pavilion. Now each point goes to its nearest pavilion once, and a face built against a neighbour gets
   no glass, canopy or board.
4. **Start-up:** registering the car-park builder laid out all the bays (about 50 ms under node, more on the phone).
   The chunk list is now fixed (`SARADISE_PARK_CHUNKS`, checked by a test) and the bays are laid out on first use.
Also from the review: lamp posts kept clear of parked cars; hidden shelves behind the open shops' interior removed.
Left as found: about 20 **mapped street lamps stand in empty bays** (the bay rule does not read the chunk's
furniture), and boards are not filtered by category (an OSM "studio" gets one).

**Props and the chunk builders:** chunk 5_22 built differently in the worker and on the main thread in the first two
`worker-compare` runs, and once was identical with `?saradise=0`, so Saradise's parked cars were suspected: the street
edges, road junctions and trees ask the collision world `insideBuilding`, and on the main thread that included the cars
of neighbouring chunks, which the worker may not have loaded. Saradise's obstacles are now marked `prop`, and the three
chunk builders ask `insideStructure`, which ignores props (driving, walkers and the camera still collide with the cars).
**But that was not 5_22's cause:** two later runs with `?saradise=0` on the final build show 5_22 (and 6_22) differing
the same way (`raw/compare-low-off-*`). It is the known border race; 5_22 lies at the edge of the area the extra spots
load. The `prop` change stays because the mechanism is real (a chunk's edges should not depend on a neighbour's parked
cars), but it fixed nothing that was measured.

## Phone (Huawei Y9 Prime 2019, Low, adaptation on, `--settle=60`, `time=day&rain=off&date=2026-11-28`, 3 cold runs)
Build `C:/Kuching3D-night-builds/s3b-r2` (all review fixes in; the later `insideStructure` change only alters which
road-edge and tree points near Saradise's cars count as inside, and `inSaradise` gained a bounding-box test; neither
touches the old town). `phone-bench.sh` with `COOL=36`; log `raw/day-series.txt`, summary `raw/day-summary.txt`; the drive-bench JSON and per-run logs
(35 MB) are kept outside the repo in `C:/Kuching3D-night-builds/s3b-bench-raw/`.

| Scene | p95 ms (runs) | S3a day | Δ | median | frames > 100 ms | max tris (k) |
|---|---|---|---|---|---|---|
| A stationary | **32.8** (32.8, 32.5, 33.2) | 33.2 | −0.4 | 22.6 | 0/0/0 | 422 |
| C block loop | **32.3** (32.3, 32.0, 32.3) | 32.1 | +0.2 | 20.0 | 0/0/1 | 472 |
| E central loop | **30.2** (30.3, 30.2, 30.0) | 29.5 | **+0.7** | 18.1 | 1/0/0 | 551 |
| F fast trunk | **30.1** (29.9, 30.3, 30.1) | 30.0 | +0.1 | 17.9 | 0/0/0 | 124 |
| G airport | **30.1** (30.0, 30.2, 30.1) | 30.2 | −0.1 | 17.8 | 0/0/1 | 298 |
| **S standing at Saradise** (view 17) | **27.5** (29.6, 27.5, 27.1) | – (≤ 33) | | 17.5 | 0/0/0 | 187 |

- **E is 0.7 ms over S3a's 29.5, more than the 0.5 allowed.** E is the old town's central loop and never comes within
  2 km of Saradise; the code it runs that S3b touched is a Set lookup per road (covered drains), a few loops over a
  chunk's buildings and, once per thread, the bay layout. Runs 2 and 3 never reached the cooling gate (battery 37–41 °C
  after 15 minutes of waiting; the phone had been heated by stale bench tabs, below), so the phone was warmer than in
  S3a's series. A paired run (S3a's build and this one alternating on E, the same conditions) is below.
- **Paired E** (`raw/pairE-series.txt`; JSON in `s3b-bench-raw/phone-pairE/`): S3a's final build (`s3a-fix`) and this one (`s3b-r3`)
  alternating on E, two pairs, the same settings, the phone cooled to 36 °C before the first: **S3a 30.1, 30.0; S3b 29.8,
  30.2.** On today's phone S3a's own build gives E 30 ms too, so the +0.7 against S3a's recorded 29.5 is the phone's state,
  not Saradise. By the brief's rule (within 0.5 ms of S3a's numbers) it is still over, and it is reported as over.
- The three frames over 100 ms (E 100 ms, C 112 ms, G 112 ms) are all "other" time with no chunk build, no new
  geometry, texture or program in the frame: GPU stalls, as in S2 and S3a.
- Saradise itself (S, standing at view 17) is 27.5 ms, well under 33.
- Chunk triangles (Low, full detail, `tools/dev/chunk-tris.mts`, r1 build): 6_23 24.7k → 44.1k, 7_22 23.4k → 42.2k,
  7_23 23.4k → 41.9k, 6_22 28.7k → 33.2k, 5_23 19.6k → 20.4k (Medium: 37–39k → 49–57k). Well over the `kuching-district`
  "+12 %" guide, as S3a's malls were; still under half the old town's heaviest chunks.

## Checks
- Typecheck clean. Unit **404/404** (`raw/unit.txt`), 6 new in `tests/unit/s3b-saradise.test.ts` (outlines match the
  chunk data, frontages and lane mouths, the patch and `?saradise=0`, bays clear of everything and not overlapping, no
  intersecting cars, the fixed chunk list, OSM-only boards one per lot and floor, lot floors over the ground, one board
  per pavilion shop, takeable vehicles out of the plots); `street-edges.test.ts`'s collision stub gained
  `insideStructure`; `flags.test.ts` knows `saradise`.
- e2e, the full suite on its own fresh server (port 5183) while the phone was benching: **169 passed, 3 failed, 7 did
  not run** (`raw/e2e-full.txt`, r2's code).
  - `icons` round 2 (smoke haze): failed on `requestfailed … ERR_CACHE_WRITE_FAILURE` (the dev server's cache under
    load); **passes alone** (`raw/e2e-rerun.txt`).
  - `m6-daynight` settings: `page.goto` times out at the third load. **It fails the same way on S3a's code**
    (`6683cf6` in a temporary worktree, `raw/e2e-base-s3a-m6.txt`): not S3b's.
  - `character-p5` E1.1 (frame-time under emulated 4x CPU): fails with S3b (worst swap 200 ms; alone, the other E1.1
    check at 483 ms) and **also on S3a's code** under the same conditions (117 ms, `raw/e2e-base-s3a-character-p5.txt`);
    the laptop was serving the phone bench. S3a passed it only on a quiet laptop.
  - The layout and ui specs' screenshots in `docs/screenshots/` were restored after the run.
- Production build clean (`raw/build.txt`).
- `worker-compare` (Low, worker off vs on, extra spots at the plaza, the west blocks and both tour views): on `s3b-r3`
  83 identical, 35 different: 31 only the known sign-texture flipY (all six Saradise chunks among them), 4 old-town
  chunks of the border race (-1_0, 2_-2, 3_0, 4_0). On the final build `s3b-r4` (`raw/compare-low.*`): 83 identical, 32
  flipY only, -1_0, 2_-2 and 5_22 by the race. With `?saradise=0` on `s3b-r4`, twice (`raw/compare-low-off-*`): 5_22 and
  6_22 differ too, so they are the race, not Saradise. No errors, nothing "could not build".

## Pitfalls for S3c
- **Copernicus is a surface model.** Under big mapped buildings the ground rises by metres (the buildings are in it).
  A model that stands on the mean ground floats on one side and is buried on the other; a walkway drawn on a clamped
  height leaves the player walking metres above or below it. Step storeys with the ground lot by lot (or per face) and
  give the collision world floors where the drawn floor is not the terrain. The airport terminal and its kerb will
  meet this.
- **Props in the collision world can change neighbouring chunks' road edges** on the main thread but not in the worker
  (the neighbour may not be loaded there): mark static props `prop` and let chunk builders use `insideStructure`.
- **One `worker-compare` run proves nothing about a border chunk:** 5_22 was identical once with the flag off and once
  with it on, and differed in four other runs either way. Run each side at least twice before blaming a change.
- **The parked car was the weakest thing in any frame full of cars.** It is better now (the parked-car round below:
  desktop 2 → 3 for both views), but the reviewer still names "octagonal wheels" and "every car the same shape" on the
  phone. Frame the airport views with cars further off, or give the car more wheel segments and shapes.
- **Stopping a bench task does not stop the bench.** `TaskStop` on a background `phone-bench.sh` left its loop running
  (it launched the next run on the old build), and killed drive-bench processes leave **their game tabs open on the
  phone**, each still rendering: three stale tabs heated the phone to 41 °C, took its memory, and A read 47.8 ms. After
  stopping, kill every `phone-bench.sh` / `drive-bench.ts` process by command line, close the phone's `localhost` tabs
  (`curl http://localhost:9222/json/close/<id>`), and let the phone cool with the screen off (5–10 min to 36 °C).
- The DevTools page list of the phone (`curl localhost:9222/json`) shows stale tabs; check it before a series.
- No licensed photograph of a place means the reviewer judges generic forms against the old city's photographed ones;
  budget for that (S3b's views scored 2–2.5 with no photo, S3a's 3 with one each).
- Shell heredocs with backticks break the Bash tool; write edit scripts to a file and run them.
- `tools/dev/s3a-summary.mts <dir>` summarises any phone series.

## For S3c (Kuching International Airport)
- S2 NOTES "For S3" lists the airport's OSM ids (terminals, tower, hangars, runway 34932822, aprons, the kerb roads
  "Departure Hall" 232514898 and "Arrival Hall" 233113972, the car park 233133939). Scenario G already ends at the
  Departure Hall kerb.
- Look for licensed photographs first: Kuching International Airport is on Wikimedia Commons (terminal, apron,
  control tower), unlike Saradise.
- Reuse: `district/saradise.ts`'s bay rule (rows along mapped aisles, separating-axis overlap test, plots, fixed chunk
  list) for the airport car park; `lotSlabs` / collision floors for the departure kerb if the DEM rises under the
  terminal; mark static props `prop`.
- Watch E: re-run the paired E check (`BASE=` in `phone-bench.sh`) before reading a small change in the old town's
  numbers as real.

## The parked-car round (owner: "Improve parked car")
- **What changed:** the shared parked car (`district/IndiaStreetMesh.ts` `car`, used by Jalan Gambier, India Street,
  The Spring's car parks and Saradise) was two stacked boxes with a window band and a full-width red stripe. It is now
  a chamfered lower body and a raked cabin (windscreen and rear glass, side glass with painted A and C pillars and a
  B pillar, a painted roof, slightly narrower at the top), four wheels (an octagon tyre and a hexagon hub, proud of the
  body), head lights, a grille, tail lights at the corners and number plates. Three body types by hash: hatchback (half),
  saloon (a third), MPV (a sixth). The paint list leans further to white and silver. About 110 triangles a car (was about
  40), same footprint, so every user's collision box still fits. Generic shapes; no make or badge.
- **Phone, final build `s3b-r4`** (3 cold runs, the same settings; log `raw/car-series.txt`, summary
  `raw/car-summary.txt`, JSON in `s3b-bench-raw/phone-car/`):

  | Scene | p95 ms (runs) | S3a day | Δ | frames > 100 ms | max tris (k) |
  |---|---|---|---|---|---|
  | A | **33.0** (32.6, 33.3, 33.0) | 33.2 | −0.2 | 0/0/0 | 422 |
  | C | **32.1** (32.0, 32.2, 32.1) | 32.1 | 0 | 0/0/0 | 473 |
  | E | **29.7** (29.4, 29.7, 29.8) | 29.5 | +0.2 | 0/0/0 | 555 |
  | F | **29.8** (29.8, 29.9, 29.8) | 30.0 | −0.2 | 0/0/0 | 123 |
  | G | **30.0** (30.4, 30.0, 30.0) | 30.2 | −0.2 | 0/0/0 | 298 |
  | **S** Saradise standing | **27.4** (27.6, 27.1, 27.4) | – (≤ 33) | | 0/0/0 | 204 |

  Every scene is within 0.5 ms of S3a and no frame went over 100 ms. The phone was cooler for this series (32 °C at the
  start, no stale tabs), which is probably most of why E is back at 29.7: the car adds triangles, it does not remove any.
- **Checks:** typecheck clean, unit 404/404, e2e `district`, `landmarks`, `m5-india` 11/11 (`raw/e2e-car.txt`),
  `worker-compare` as above.
- **Fresh blind review** (new shots of 05, 07, 17, 18 from the final code, sides reshuffled, a fresh reviewer with the
  same prompt and no hint of what changed; `critique/car-*-pair*.jpg`, `raw/critique-car-*.json`):

  | View | Desktop | Phone | Comparable (desktop / phone) |
  |---|---|---|---|
  | 17 Saradise D1 / plaza | **3** (was 2) | **2.5** (was 2.5) | 07 Padungan 2.5 / 2.5 |
  | 18 Saradise A2 front | **3** (was 2) | **2.5** (was 2.5) | 05 Jalan Gambier 2.5 / 2 |

  The cars are no longer the first complaint on desktop for view 17; on the phone they still come up ("blocky", "octagonal
  wheels", "every car the same"), with the long uniform facade and the plain road.

## Result and what the owner decided
The owner chose **"Accept as is"** after the parked-car round (2026-11-29). The rest of this section is the state they
decided on.

- **STOPPED**, not PARTIAL: after the parked-car round both new views score **3 on desktop** (at or above their
  comparables' 2.5) but **2.5 on the phone**, below the brief's floor of 3 (the comparables: 2.5 and 2). Each review was
  run once per round, not re-rolled; the cameras were never moved after a review.
- **The phone budget holds** on the final build: A/C/E/F/G within 0.5 ms of S3a, Saradise standing 27.4 ms. (The first
  series had E 0.7 over; a paired run showed S3a's own build at the same 30 ms then.)
- Options, cheapest first:
  1. **Accept** Saradise as it is (desktop 3, phone 2.5, never below its comparables; "same style" in all eight pairs).
  2. **The car once more:** round the wheels (12 sides) and add a fourth body shape; the phone reviewer still names them.
  3. **The facades:** bigger boards, paint varied lot by lot, deeper arcade shade (no photograph says what they look
     like; this stays generic).
  4. **Reframe** the two views with fewer cars near the camera and re-review.
- `?saradise=0` turns it all off.
