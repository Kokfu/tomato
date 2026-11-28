# S2: Grow the map south

Branch `claude/perf-south-s2-dde55c`, from the merge tip `7a984af` (P0–P3, night 3, the icons). **Status: in progress.**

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
