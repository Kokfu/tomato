# S3c: Kuching International Airport

Branch `claude/perf-south-s3c-034c97`, from `6f326b1` (S3b's tip: P0–P3, night 3, S2's grown map, icons rounds 2–5, both
malls, Saradise). **Status: ACCEPTED by the owner** (2026-11-30, "Accept, start S4", after the stop in "Result" at the
end: view 19 stays at 2.5 desktop / 2.5 phone after the fix round `1465cb7`, against 06 Plaza Merdeka at 2.5 / 2 on the
same build). Was **STOPPED** twice by the quality rule. Flag `airport` (`?airport=0` = S2's rendering).

## References (licensed only; `public/reference/manifest.json`, "consulted")

Wikimedia Commons, geosearch 2.5 km round the terminal (2026-11-30), 70 files; these eight were used. No Google imagery.

| Photograph | Author, date, licence | Used for |
|---|---|---|
| [Kuching International Airport 2024 01](https://commons.wikimedia.org/wiki/File:Kuching_International_Airport_2024_01.jpg) | Medelam, 2024-07-28, CC BY-SA 4.0 (GPS 1.487656, 110.340989: the garden by the car park at the west end) | The kerb front: a row of leaf-shaped umbrella roofs (dark slatted undersides, pale grey rims) on round columns with caps, rising outward over the departure deck; the deck's grey panel parapet with a railing; big round columns, a glazed ground floor; planted beds. Tour view 19 stands 50 m east of where it was taken. |
| [Kuching International Airport 2024 02](https://commons.wikimedia.org/wiki/File:Kuching_International_Airport_2024_02.jpg) | Medelam, 2024-07-28, CC BY-SA 4.0 | The control tower: pale shaft with a slot of windows, flared grey head, gallery, glazed cab, overhanging roof, antennas. Height from its proportions against the deck railing. |
| [Kuching International Airport 2024 03](https://commons.wikimedia.org/wiki/File:Kuching_International_Airport_2024_03.jpg) | Medelam, 2024-07-28, CC BY-SA 4.0 (GPS 1.488164, 110.342461: the east end of the arrival kerb) | The arrival kerb under the deck, the leaf roofs receding along the facade, kerb stones, pavement and verge. |
| [Kuching International Airport 20250822](https://commons.wikimedia.org/wiki/File:Kuching_International_Airport_20250822.jpg) | Rulwarih, 2025-08-22, CC BY-SA 4.0 | Grey square-panel cladding over a glazed ground floor. |
| [Pesawat Air Asia di Kuching International Airport 2024](https://commons.wikimedia.org/wiki/File:Pesawat_Air_Asia_di_Kuching_International_Airport_2024.jpg) | Medelam, 2024-07-28, CC BY-SA 4.0 | The apron: pale concrete, yellow lead-in lines, stand labels, red hatching by the bridges. |
| [9M-MTE at KCH](https://commons.wikimedia.org/wiki/File:9M-MTE_at_KCH.jpg) | Gfunygags, 2026-06-02, CC BY-SA 4.0 | A wide-body nose-in at gate 9 (the model parks one there). Liveries are not copied. |
| [Kuching Airport terminal (5715503770)](https://commons.wikimedia.org/wiki/File:Kuching_Airport_terminal_(5715503770).jpg) | Simon_sees, 2005, CC BY 2.0 | The airside pier's tall glazed apron face with steel mullions; a glazed jet-bridge tunnel. |
| [Tug at Kuching Airport (5714939677)](https://commons.wikimedia.org/wiki/File:Tug_at_Kuching_Airport_(5714939677).jpg) | Simon_sees, 2008, CC BY 2.0 | Slab joints, yellow lines, red hatching on the apron. |

**Names:** only the OSM `name:en` of the aerodrome ("Kuching International Airport") on one board over the departure
doors (place approximate; the photographs show no name board on this face). Plain lettering, no logos.

## What OpenStreetMap maps (data 2026-11-28; taxiways and barrier nodes from Overpass 2026-11-29)
`tools/dev/s3c-airport.mts` prints these in world metres and writes `src/world/district/airportData.ts` (`--ts`). The
Overpass query for the extra file: `way["barrier"]`, `way["aeroway"="taxiway"]`, `way["aeroway"="runway"]` in
1.476,110.330,1.499,110.380 and `node["barrier"]` round the terminal, `out geom`.
- **Aerodrome** way 166193383 (KCH / WBGG, 210 nodes). Near the terminal its outline **is the landside terminal's
  outline**: the airfield's boundary runs along the hall's mapped faces. An approach-light strip runs 600 m north-east
  of the runway's east end; a public road (secondary 1429208652/3) crosses it.
- **Runway** way 34932822, `ref=07/25`, asphalt, a centreline of 22 nodes, 3,776 m; **no width tag**. 81 taxiways (22 with
  refs A–L, 59 unnamed: links and the stand lead-ins on the aprons), no widths. Aprons: Main (120531295), Cargo,
  General Aviation, Military, Remote; two turn pads and a stopway apron.
- **Ten gates** (nodes, refs R, 1–9) along the airside pier, **13 jet bridges** (`aeroway=jet_bridge`, footway bridges at
  level 2, drawn by the road builder as footway decks in S2).
- **Terminal outlines:** 166193440 "KIA Main Terminal (Landside)" (`layer=1`), 233136282 "KIA Airside" (wraps the
  landside), 233135707 "VVIP Terminal". **Tower:** building 1359331041 (`aeroway=tower`) with the node 2415475377 "ATC
  Tower" inside it. ~20 hangars (left generic).
- **The kerb** (frame of `district/airport.ts`: `t` along the covered Departure Hall viaduct 842851036, `s` across it,
  positive toward the hall): the Departure Hall viaduct (232514898 ramp, 842851036 covered, 842851035 west; deck 31.3 →
  29.5 m in the chunk data, about 10 m over the ground), the inner arrival lane 998305622 at s = −6.5 and the Arrival Hall
  road 233113972 at s = −15, both at ground; **the landside outline's north face is at s = −13.5**, so both arrival roads
  and the deck ran inside the mapped building (S2 drew a 12 m box over them, and its collision blocked them). The
  footways from the car park (1104438585/6) cross both roads by mapped zebras and end at s ≈ 23 (the doors).
- **Car park** 233133939 (surface, 300 × 200 m) with ten mapped parking aisles (Lane A1–A5 and five unnamed); smaller
  car parks round the tower are left as mapped land use.
- **No fence is mapped** (Overpass: no `barrier=fence|wall` within the aerodrome); 37 gate / lift-gate nodes on the
  service roads.

## Element tables

### Airfield
| Element | Status | Basis |
|---|---|---|
| Runway, taxiway and apron outlines and lines | Verified (mapped) | OSM |
| Runway 45 m wide | **Approximate** (no width mapped; code E) | rule |
| Taxiways 23 m (lettered) / 18 m (unnamed) | Approximate | rule |
| Surfaces painted into the ground texture: mown grass inside the aerodrome outline, asphalt taxiways (stroked, joins merge), darker asphalt runway and turn pads, pale concrete aprons over the taxiway lines that cross them | Form verified (photograph: pale concrete apron); colours approximate | photograph, rule |
| Runway paint: side stripes, dashed centre line, 12 threshold keys, designators 07 / 25, touchdown-zone bars, aiming points | Approximate (the ICAO pattern for a 45 m runway; no photograph of the runway) | rule |
| Taxiway centre lines (yellow, stop at the runway edge), holding points 90 m from the runway's centre line on lettered taxiways | Lines verified (mapped ways); holding distance approximate | OSM, rule |
| No trees inside the aerodrome outline | Verified form (an airfield) | rule |

### Fence
| Element | Status | Basis |
|---|---|---|
| Line: the aerodrome outline, the approach strip cut off at its 5 m neck (vertices 6 and 12) | **Approximate** (no fence mapped) | OSM outline |
| Not drawn along the terminal buildings and the tower building (their walls are the barrier); it stops within 0.4 m of them | rule | |
| 2.4 m: posts every 3 m, top and bottom rails, four wires; 0.2 m collision wall (a prop) | Approximate | generic |
| Closed gates where a mapped way meets the fence (14) | Places verified (mapped crossings); form approximate | OSM |

### Terminal and tower
| Element | Status | Basis |
|---|---|---|
| Hall = the landside outline cut at s = 20 (the facade line) | Outline verified; facade line **approximate** (the mapped footways end at the doors at s ≈ 21–23) | OSM |
| Hall 21 m over the kerb; glazed ground floor and departure level, grey panels above, fascia | Form verified; heights approximate | photographs |
| Departure deck's grey panel parapet (s = −3.15) | Verified form | photograph 01 |
| Leaf roofs: 10 between 11 columns every 16 m along the covered deck (t −10 … 150), rim at s = −13.5 (the mapped face) rising 6.5 m, hub 8 m over the deck, pale rim; a flat roof back to the hall. The soffit: see the fix round below | Form verified; spacing, extent and heights **approximate** | photographs 01, 03 |
| Airside pier 14 m, glazed apron faces with mullions every 3.5 m | Form verified; height approximate | photograph (2005) |
| Jet bridges: glazed tunnels round the mapped decks where they are raised, a leg and wheels at the outer end | Places verified (mapped); form approximate | OSM, photographs |
| Tower: shaft 27 m, flared head to 32 m, gallery, cab to 36.2 m, roof 37.4 m, antennas to 42 m; slot of windows on the kerb side; the tower building 9 m with window bands | Form verified; heights approximate | photograph 02 |
| Planted beds on the verge between the arrival road and the car park (the fix round: hedge, kerbed beds, palms) | Form verified; places by rule | photograph 01 |
| Covered drains along the kerb roads and the car park's ring roads | Approximate (no drain mapped) | as S3a/S3b |
| Name board "KUCHING INTERNATIONAL AIRPORT" over the departure doors | Name verified (OSM `name:en`); place approximate | OSM |

### Car park and aircraft
| Element | Status | Basis |
|---|---|---|
| Bays 2.5 × 5 m at right angles to the ten mapped aisles, inside the mapped car park, clear of roads, footways and each other (S3b's rule and drawer): 916 bays | Approximate | rule |
| Cars in 38–55 % of bays (more near the terminal): 359; kapcai in some empty bays; lamp posts | Approximate | rule |
| Five plain white airliners (generic twin-jets, no markings): a wide-body at gate 9, narrow-bodies at 2, 4, 6, 7, nose-in 7 m off the pier | Gates verified (mapped); stands and types approximate | OSM, photograph (gate 9) |
| Takeable parked vehicles kept out of the car park | rule | as S3a/S3b |

## What was built
- `src/world/district/airport.ts` (new): the rules, with no three.js.
  - The flag. The kerb frame (`t` along the covered Departure Hall viaduct, `s` across it) and the deck's heights.
  - `patchAirportData`, run by `patchChunkData` on both threads:
    - cuts the landside outline at the facade line s = 20, so both arrival roads and the deck run outside the hall;
    - sets the hall to 21 m, the airside pier to 14 m and the tower building to 9 m;
    - drops the machine-detected boxes under the deck.
  - `paintAirfield` for the ground texture:
    - grass inside the aerodrome outline, with holes for the terminal, the tower building and the mapped car parks inside it;
    - taxiways, the runway and its turn pads, then the aprons.
  - The fence line, its pieces per chunk and its 14 gates.
  - The car park's bays (the S3b rule).
  - The five airliners.
  - The chunk lists.
  - Collision boxes, all `prop`: cars, the fence in walls of at most 8 m, the leaf roofs' columns.
  - The name board.
  - Covered drains on ten kerb and car-park roads.
- `src/world/district/airportData.ts` (generated by `tools/dev/s3c-airport.mts --ts`): the mapped tables in world metres.
- `src/world/district/airportBayData.ts` (generated by `s3c-airport.mts --bays`): the kept bays' places (below,
  "The G hitch").
- `src/world/landmarks/airport.ts` (new): five builders, all in the chunk worker with the shared landmark material.
  - No new material, so no `MODULE_MATERIALS` entry, no Low-tier swap (the material is Lambert already) and no adopter.
  - `buildAirfield`: the runway paint, taxiway lines and holding points, draped on the terrain and split at the
    terrain's cell lines and diagonals; the fence and its gates (full detail only); the airliners (both details).
  - `buildTerminal`: the hall's banded walls, glazing and mullions (full detail), the roof, the deck parapet, the leaf
    roofs and columns, the shrub beds, and the airside pier's glazed apron faces.
  - `buildTower`.
  - `buildJetBridges`: tunnels round the mapped decks, with a leg only at the real outer end.
  - `buildAirportPark`: S3b's drawer (`saradiseParking.ts`'s `drawBays`, now exported and shared; Saradise's output is
    unchanged).
- **Low form outside the full-detail ring:** no paint, no fence, no mullions, no cars; the aircraft with fewer sides.
- Wiring:
  - `landmarks/index.ts` registers the builders with the flag.
  - `worker/chunkData.ts`, `CollisionWorld.ts` (props), `TerrainBuilder.ts` (the airfield's ground paint).
  - `VegetationBuilder.ts`: no trees on the airfield.
  - `StreetEdges.ts`, `places/PlaceIndex.ts`, `play/parked.ts` (no takeable vehicles in the car park).
  - `flags.ts`, plus `docs/FLAGS.md` and `tests/unit/flags.test.ts`.
- **Tour:** `tools/dev/city-tour.json` grows to 19 views. **19-airport-kerb** (x −440, z 7858, yaw −1.7, pitch −0.17).
  - It stands on the verge path between the Arrival Hall road and the car park, at the hall's west end, about 50 m east
    of where photograph 01 was taken.
  - It looks east along the kerb: the leaf roofs over the deck, the hall's facade and the arrival lanes, with the
    control tower beyond on the left.
  - It is outside the fence and reachable on foot from the car park.
  - It was framed for the portrait phone too: the leaf roofs run down the frame.
- Bench: `drive-bench.ts` scene **K**, standing at view 19.
- Tests: `tests/unit/s3c-airport.test.ts` (5):
  - the tables match the chunk data;
  - the patch, and nothing with `?airport=0`;
  - the fence: no free end except at a terminal or tower wall, every chunk with a piece listed, the tour camera clear;
  - the bays: in the car park, clear of roads and of each other, the stored table equal to the layout, the chunk list,
    no takeable vehicle on them;
  - the aircraft, nose-in on the main apron at mapped gates; one name board; nothing without the flag.

## The code review and what it changed
A review subagent was given the diff and the goals, not my conclusions. It found the following, all fixed before the
phone series:
1. **The fence did not close:** it stopped 3 m short of the terminal walls, which left gaps of about 4 m at the hall's
   corners that let the player onto the apron. It now stops where the outline meets the walls (0.4 m). A test checks
   that every free end touches a wall.
2. **Fence collision sank on slopes:** the collision world takes a wall's top from the ground at its first corner, so a
   200 m wall on falling ground could be stepped over at its far end. The fence is now split into walls of at most 8 m.
3. **The grass covered the kerb and the car parks by the tower** (the aerodrome outline includes them). They are now
   cut out of the grass with even-odd holes.
4. **Stray jet-bridge legs** were drawn where a chunk border clipped a bridge. A leg now stands only at the real outer
   end.
5. **Start-up:** the gates, aircraft and chunk tables were built at module load, and the bays were laid out from the
   collision world's first chunk anywhere. The tables are now lazy, and the bays are only laid out for their four chunks.
6. **The name board cut into the leaf roofs' flat slab.** It was lowered and made smaller.
7. Tests were tightened: every bay corner is clear of the roads, and the fence closure is checked.

## The G hitch (found on the phone, fixed)
- The first day series (build `s3c-r2`) held every p95. But **G (the drive to the airport) had one frame of 255–284 ms
  in each run**; S3b's G worst was 74–112 ms.
- The frame's attribution: `col.add` 238 ms, with no chunk build, geometry or program. That is the collision world
  adding the first car-park chunk, which laid out all 916 bays on the main thread. That took 29 ms under node; the phone
  is about 8 times slower.
- The fix was made in two steps, and the output is identical: 916 bays, 359 taken, the same checksum.
  1. The generator now runs the layout (`layoutAirportBays`, with the road segments bucketed in 16 m cells and the kept
     bays in 8 m cells) and stores each bay's place in `airportBayData.ts`, 3,664 small integers.
  2. At run time `airportBays()` rebuilds the bays from those places in about 2 ms under node. A unit test checks the
     table against the layout.
- The airfield's chunk list (`airfieldChunks`, run once per thread at registration) also clipped the fence for every
  chunk of its bounding box (~13–30 ms). It now steps along the fence line. A test checks that no chunk with a piece is
  missed.

## Phone (Huawei Y9 Prime 2019, Low, adaptation on, `--settle=60`, `time=day&rain=off&date=2026-11-28`, 3 cold runs)
`phone-bench.sh` with `COOL=36`.
- First series: build `s3c-r2`, with all the review fixes. Log `raw/day-series.txt`, summary `raw/day-summary.txt`.
- Second series: build `s3c-r3`, the final code with the G-hitch fix, G and K only. Log `raw/fix-series.txt`, summary
  `raw/fix-summary.txt`.
- The drive-bench JSON is kept outside the repo in `C:/Kuching3D-night-builds/s3c-bench-raw/` (`day/`, `fix/`).

| Scene | p95 ms (runs) | S2 day | S3b day | Δ S2 (budget +0.5) | median | frames > 100 ms | max tris (k) |
|---|---|---|---|---|---|---|---|
| A stationary | **33.1** (32.8, 33.3, 33.1) | 33.0 | 33.0 | +0.1 | 21.9 | 0/0/0 | 421 |
| C block loop | **32.0** (32.3, 32.0, 31.9) | 32.0 | 32.1 | 0.0 | 19.9 | 0/0/0 | 472 |
| E central loop | **29.3** (29.2, 29.3, 29.3) | 29.9 | 29.7 | −0.6 | 17.7 | 0/1/0 | 552 |
| F fast trunk | **29.5** (29.3, 30.0, 29.5) | 30.1 | 29.8 | −0.6 | 18.3 | 0/0/0 | 124 |
| G airport, `s3c-r2` | 30.2 (29.7, 30.2, 30.3) | 30.1 | 30.0 | +0.1 | 18.2 | **1/1/1** (255–284 ms) | 298 |
| **G airport, final `s3c-r3`** | **29.9** (29.9, 30.0, 29.9) | 30.1 | 30.0 | −0.2 | 18.2 | 0/1/0 (105 ms) | 300 |
| K standing at the kerb (view 19), `s3c-r2` | 29.9 (29.8, 31.0, 29.9) | – (≤ 33) | | | 17.2 | 0/0/0 | 100 |
| **K, final `s3c-r3`** | **28.5** (28.5, 27.8, 28.5) | – (≤ 33) | | | 17.0 | 0/0/0 | 101 |

- **Every day p95 is within the budget** (S2 + 0.5 ms), and the airport itself is 28.5 ms. E is 0.4 ms better than
  S3b's, so no paired E check was needed.
- G drives from the Waterfront to the Departure Hall kerb, through the whole airport.
- The frames over 100 ms:
  - In the first series, G's one frame per run was **the bay layout on the main thread** ("The G hitch" above); it is
    fixed in `s3c-r3`.
  - The others (E 103 ms, G 105 ms on `s3c-r3`) are "other" time, with no chunk build, collision add, new geometry,
    texture or program in the frame: GPU stalls, as in S2, S3a and S3b.
- The battery was at 33–39 °C at the start of each scene (the gate is 36 °C before each run).
- **Chunk triangles** (Low, full detail, `tools/dev/chunk-tris.mts`, the final code, `?airport=0` → on):

  | Chunk | Before (k) | After (k) | Holds |
  |---|---|---|---|
  | -2_30 | 7.1 | **72.3** | the terminal, the car park's 359 cars and the leaf roofs |
  | -1_30 | 7.6 | 17.6 | the tower and the car park's east end |
  | -1_29 | 19.4 | 20.9 | |
  | -2_29 | 17.0 | 17.8 | |
  | -3_30 | 15.6 | 17.3 | |
  | -3_29 | 11.9 | 11.9 | |

  - Before the occupancy cut (38–55 %, was S3b's 68 %), -2_30 reached 85.7k.
  - The kerb view holds 93–101k triangles on the phone, a third of the old town's views.

## Checks
- **Typecheck:** clean.
- **Unit:** **409/409** (`raw/unit.txt`), with 5 new in `tests/unit/s3c-airport.test.ts`; `flags.test.ts` knows `airport`.
- **e2e, the full suite** on its own fresh server (port 5188), on the code before the G-hitch fix, while the phone was
  benching: **179 passed** (`raw/e2e-full.txt`). The layout spec's screenshot in `docs/screenshots/` was restored after.
- **e2e, targeted, after the fix:** `district`, `landmarks`, `production`, `gameplay` (desktop-1920): **18 passed**
  (`raw/e2e-targeted.txt`).
- **Production build:** clean (`raw/build.txt`, `s3c-r3`).
- **`worker-compare`** on `s3c-r3` (`raw/compare-low.*`): Low, worker off vs on, with extra spots at the kerb, the car
  park, the tower, the apron and the runway.
  - 121 chunks identical, 29 different, no errors.
  - 26 differ only by the known sign-texture `tex` (flipY), including every airport chunk.
  - -1_0, 2_-2 and 4_0 are the old town's border race.
  - Same counts as on `s3c-r2`.
- **Code review:** by a subagent; the findings and fixes are above.

## Fix round (owner: "Fix, then S4", 2026-11-30)
The owner chose option 2: fix the three things both reviewers named at view 19, plus the desktop reviewer's "candy"
shrubs, then a fresh blind review. Same branch; the camera of view 19 was not moved.

What changed (all at full detail unless said; `?airport=0` still gives S2's rendering):
- **Leaf-roof soffits** (`landmarks/airport.ts` `leafRoof`):
  - a pale timber-look underside (it was dark brown), a little darker in a band by the column line;
  - slats: grooves every 0.8 m from the column line to the rim (the bowl is ruled along them);
  - two steel cross beams under each leaf, a raking strut from each column to the leaf's middle;
  - a darker collar under each column's cap where the struts meet it.
  - The photographs show a dark slatted underside in shade; the lighter tone is the owner's call for readability.
- **Glazing** (`glazing`): a pane every 3 m in one of five glass tones, the upper 40 % of each pane a lighter sky
  reflection; bold aluminium mullions (0.32 m) and transoms; framed door bays (6 m, the lit hall behind them) at five
  places along the arrival level, with a canopy over each, and at the departure level above. At the Low form the glass
  bands are a lighter tone.
- **Kerb life** (`district/airport.ts` KERB, `kerbAndVerge`, `Life.ts`):
  - a drop-off lay-by (t 4–146) between the inner arrival lane and a raised kerb, with a yellow edge line, white
    end lines and hatched ends, meeting the lane flush (the lane's hall-side kerb strip is left out along it); the cars
    keep 0.16 m clear of the lane's traffic, also where the lane bends toward the hall;
  - waiting cars nose to tail in it (the shared parked car, static `prop`s with collision boxes; about 1 in 5 places
    empty);
  - steel bollards every 3 m on the kerb line (s = −1.25, clear of the deck's piers on its centre line);
  - zebras on the inner lane where the mapped footways cross it (chunk data, both threads; the Arrival Hall road had
    its mapped ones);
  - eight travellers standing on the pavement behind the piers, each with a suitcase: standing walkers added by the
    life system while the player is within 180 m (as the fritter cart's queue), drawn with the other walkers in their
    one draw call; the suitcases are in the terminal's mesh (only with `life` on);
  - the ground under the deck painted as pavement (it was the land use's grass), the verge a darker mown green.
- **The verge** (the random shrub clumps are gone): a clipped hedge along the Arrival Hall road, kerbed planter beds of
  clipped shrubs (mostly green, some ixora and bougainvillea in flower, croton) and a row of palms by the car park road;
  hedge, beds and palms block the player.
- Tests: `s3c-airport.test.ts` grows a sixth test (cars in the lay-by off the lanes and the crossings, bollards on the
  kerb line, travellers between the piers and the leaf columns, verge clear of every road and the car park, two zebras).

Element table rows changed (Terminal and tower):
| Element | Status | Basis |
|---|---|---|
| Leaf roofs' soffit: pale timber-look slats, two steel cross beams, a strut from each column | Form **approximate** (photographs 01, 03 show a slatted underside, dark in shade; beams and struts by rule) | photographs, rule |
| Glazing: 3 m panes, mullions, transoms, door bays with canopies at five places | Glazed faces verified; pane size, doors and canopies **approximate** | photographs, rule |
| Arrival kerb: lay-by, kerb, bollards, waiting cars, travellers | **Approximate** (kerb stones and pavement in photograph 03; the rest by rule) | photograph 03, rule |
| Zebras on the inner lane at the mapped footways | Places verified (mapped footways); form as the city's mapped zebras | OSM |
| Verge: hedge, kerbed beds, palms (replacing the shrub clumps) | Planted beds verified (photograph 01); layout and species **approximate** | photograph 01, rule |

### The fix round's code review
A fresh review subagent read the diff, not my conclusions. It found the following, all fixed before the final build
(`s3c-r5`):
1. **The zebras were turned 90°.** Furniture's local +Z is the direction of travel. The lane's own segment direction
   is now used, and the test checks the rotation.
2. **The lay-by sat on the inner lane's kerb and covered-drain strip** (StreetEdges draws 0.86 m beyond the lane's
   edge). Where the lane bends toward the hall, the cars stood on it. `airportNoKerb` now leaves out the lane's
   hall-side strip along the lay-by (t 3–147), so the lay-by meets the lane flush. A test checks every car corner.
3. **A car stood on the hatched end.** Cars now keep clear of the 4.5 m ends, and their collision boxes match the
   drawn length (2.25 m half-length).
4. **The soffit grooves stuck out past the rim** (they ended on the true curve; the rim is drawn as chords). They now
   end on the chord, a little below the soffit.
5. **The travellers took walker slots even when out of sight**, and the walker list was copied every frame:
   - one array is kept from frame to frame;
   - eight travellers, within 180 m;
   - they stand 1.7–3 m from the deck's centre line, clear of the piers (±1 m), and a test checks this.
6. **Suitcases with nobody beside them under `?life=0`.** They are drawn only with `life` on.
7. **Zebras could be added twice** if a chunk were patched twice. They are now worked out once, and a repeat patch
   adds nothing; a test covers it.

### The fix round's phone and checks
- **Phone, final build `s3c-r5`** (G and K only: every change is in the airport's chunks and the life system's kerb
  queue; 3 cold runs, `COOL=36`, adaptation on, `--settle=60`, `time=day&rain=off&date=2026-11-28`; log
  `raw/fix2-series.txt`, summary `raw/fix2-summary.txt`, JSON in `C:/Kuching3D-night-builds/s3c-bench-raw/fix2/`):

  | Scene | p95 ms (runs) | Before the fix round (`s3c-r3`) | S2 day (budget +0.5) | median | frames > 100 ms | max tris (k) |
  |---|---|---|---|---|---|---|
  | G airport | **29.9** (29.9, 29.9, 29.7) | 29.9 | 30.1 (≤ 30.6) | 18.2 | 1/1/0 (143, 106 ms) | 297 |
  | K standing at view 19 | **29.4** (29.4, 29.3, 29.5) | 28.5 | – (≤ 33) | 17.5 | 0/0/0 | 107 |

  - G's 143 ms frame is all "other" time: no chunk build, collision add, new geometry, texture or program in that
    frame. It is a GPU stall, like the 105 ms frame before.
  - K is 0.9 ms slower: the kerb's cars, travellers and verge are in its view. It is well within 33 ms.
- **Chunk triangles** at Low, full detail: -2_30 **73.4k** (72.3k before the fix round; the shrub clumps it dropped
  roughly paid for the kerb and the verge). -1_30, -2_29 and -3_30 are unchanged at 17.6k, 17.8k and 17.3k.
- **Typecheck** clean. **Unit tests** 410/410 (`raw/unit.txt`). **Targeted e2e** (district, landmarks, production,
  gameplay) 20/20 on the final code (`raw/e2e-targeted-fix.txt`). **Production build** clean (`raw/build-fix.txt`).
- **`worker-compare`** at Low on `s3c-r5` (`raw/compare-low-fix.*`): 102 identical, 30 different, no errors.
  - 26 differ only by the known sign-texture flipY; every airport chunk is among them.
  - The 4 geometry differences are old-town road and structure meshes: -1_0 and 2_-2 as before, plus 5_0 and 4_1
    this run. That is the same border race; the round touches only road 998305622 at the airport.

## Pitfalls for S4
- **Lazy is not free: a table built "on first use" runs on whichever thread uses it first.**
  - The bay layout moved out of start-up, as the review asked, and into the collision world's first car-park chunk.
  - That is on the main thread, in the middle of the drive: a 250 ms frame on the phone that no p95 shows.
  - Read each scene's `worst` and its attribution, not only p95.
  - Anything over a few ms under node belongs in a generated table (here `airportBayData.ts`, checked against the
    layout by a test).
- **The collision world takes a wall's top from the ground at its first corner.** A long fence wall on a slope sinks
  at its far end; split it into short walls.
- **An outline that is both the airfield's boundary and the building's face** (the aerodrome way runs along the
  terminal's mapped walls) needs the fence to stop exactly at the walls (0.4 m). At 3 m it leaves walkable gaps.
- **S2's landside outline covered both arrival roads and the deck**, and its collision blocked the kerb. Check what a
  mapped `building` outline encloses before raising it.
- **Draped markings must be split at the terrain's cell lines and diagonals** (16 m cells, split along x − z = 16k),
  or they cut into or float over the ground.
- **Car counts dominate the triangles:** -2_30 went from 7k to 86k at S3b's 68 % occupancy. Cut occupancy before
  anything else.
- **Detail that reads up close can vanish from the tour camera.** The fix round's lay-by, waiting cars, bollards,
  zebras and travellers sit 40–150 m down the kerb from view 19; the desktop reviewer still called the road "almost
  empty". Check new detail in the scored frame at the phone's and the desktop's size, not in a close look.
- **`shots.ts` and the character model race:** the first view of a run can show the player's figure in first person
  (the model finishes loading after `visual.root.visible = false`). Start each run with a warm-up view.
- **Kerb strips belong to the road:** a covered drain is 0.86 m beyond a lane's painted edge (StreetEdges). Anything
  placed beside a lane must keep off it, or leave it out (`airportNoKerb`).
- **Shell heredocs with backticks break the Bash tool;** write edit scripts to files.
- **Python edit scripts:** write `String.fromCharCode(10)` rather than an escaped newline when generating TypeScript
  that joins lines.
- **Other sessions' dev servers** (the S3a worktree's on 5176/5177, older p1/p2 previews) are still running. Check a
  process's working directory before stopping anything.

## For S4
- **The look of big modern buildings is the weak point at both of the old city's malls and here** (06 Plaza Merdeka
  2.5 / 2.5, 19 Airport 2.5 / 2.5). The reviewers name the same fixes each time:
  - glazing that reads (a mullion grid that survives at 50–100 m on the phone, sky reflection, lit doors);
  - roof undersides with structure (battens or panels, lighter shading);
  - kerbs with life (drop-off markings, waiting cars and taxis, people with luggage);
  - real planting (clipped hedges, palms, kerbed beds).

  A shared "modern front" kit would lift Plaza Merdeka, The Spring, Vivacity and the airport together.
- The airport is the map's heaviest single chunk after the old town (-2_30, 72k at Low), almost all from the car park;
  a view over the car park would need a far car form.
- `drive-bench.ts` scene K stands at view 19. G now passes through the finished airport, so G is the scene to watch.

## Result
The owner chose option 1 below, **"Accept as is"** (their words: "Accept, start S4"), on 2026-11-30. The rest of this
section is the state they decided on.

**STOPPED again** by the brief's quality rule after the owner's fix round; not marked DONE or PARTIAL.

**View 19 Airport kerb scored 2.5 on desktop and 2.5 on the phone in a fresh blind review.**
- That is below the floor of 3.
- Against its old-city comparable, 06 Plaza Merdeka (2.5 desktop, 2 phone), 19 is now equal on desktop and half a point
  above on the phone.
- The first review gave 19 the same 2.5 / 2.5.
- Each review was blind, shuffled and scored once. The camera was not moved (`CRITIQUE.md`).

Everything else holds:
- **The phone budget:** G **29.9 ms** (S2 30.1, budget 30.6) and K at the kerb **29.4 ms** (≤ 33).
  - A/C/E/F were not run again: every change is in the airport's chunks or the life system's kerb queue.
  - Their last values were 33.1/32.0/29.3/29.5 (`s3c-r3`).
- **The tests and checks:**
  - unit 410/410;
  - targeted e2e 20/20 on the final code;
  - a clean build;
  - `worker-compare` with no new differences in the airport;
  - chunk -2_30 at 73.4k triangles.
- **The code review's seven findings are fixed.**

What the fresh reviewers named for 19 now:
- **Desktop:**
  - the hall's blank grey west end wall (right third of the frame, untouched by this round);
  - the hedge and beds as hard slabs on flat lawn;
  - the kerb as "almost empty": the new kerb life is too far down the kerb to read from this camera.
- **Phone:**
  - the soffit's cross beams read as "scribbled grey arcs";
  - the car with no contact shadow (Low draws none);
  - the glazing as a uniform teal grid.

Options for the owner:
1. **Accept as is.** 19 is now at or above its old-city comparable on both platforms, and the airport is complete
   behind `?airport=0`.
2. **Reframe view 19 closer to the kerb** (for example on the island between the arrival roads at t ≈ 120, looking
   along the lay-by). The lay-by, cars, bollards, zebras and travellers would then fill the frame instead of the blank
   end wall and the verge. This needs the owner's decision: the rule is not to move the camera just to raise a score.
3. **A shared "modern front" kit** (For S4): textured glass with reflections, softer hedges, contact shadows at Low, a
   detailed end wall. Then re-score 06 and 19 together.
