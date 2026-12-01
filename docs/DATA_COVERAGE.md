# Geographic data coverage report

Prepared area (since S2, 2026-11-28): **1.476-1.584 N, 110.315-110.380 E**, cut to whole 256 m chunks:
6.912 km (east-west) x 11.776 km (north-south) = **81.4 km2**, **1,242 chunks**
(chunk indices x -12..14, z -11..34 around the origin 1.5585 N, 110.3445 E). Before S2 the area was 1.535-1.580 N:
4.864 km north-south, 33.6 km2, 513 chunks (z -9..9); the origin, and so every chunk key, did not move.

It contains the Kuching Waterfront, Main Bazaar, Carpenter Street, India Street, Jalan Gambier,
Jalan Padungan, the Darul Hana Bridge, the Sarawak River reach through the city, Fort Margherita,
the Astana, the State Legislative Assembly (DUN), Tua Pek Kong Temple, the museum district
(Borneo Cultures Museum, Sarawak Museum), Satok, Padungan and the southern edge of Petra Jaya with Bulatan Datuk Amar
Abang Haji Suleiman whole; and since S2, south of the old edge: The Spring (whole), Batu Tiga, Stampin, Jalan Tun Jugah,
Vivacity Megamall on Jalan Wan Alwi, Saradise / BDC, Taman Hui Sing, Kuching Sentral and **Kuching International
Airport** (aerodrome 1.4794-1.4971 N, inside the area). Four of these southern places are hand-built since S3 (see
"The hand-built places in the south" below); the rest of the south is ordinary generated city.
The whole area is one continuous walkable and drivable world; there is no teleporting between streets.

Numbers below come from `public/data/kuching/build-report.json` and `npm run data:validate`
(`docs/validation-report.json`). Sources: OpenStreetMap fetched 2026-11-28 (60 tiles, OSM base timestamps
2026-11-28T12:25Z-13:28Z; POIs and bus stops 2026-11-28T13:26Z), Overture Maps release 2026-10-21.0 (the same release as
before S2, on purpose: the old area's machine-detected footprints are unchanged), Copernicus DEM GLO-30 tile N01 E110.

## Roads and paths (OpenStreetMap)

| Item | Value | Status |
|---|---|---|
| Highway ways used | 14,907 | mapped |
| Total length | 1,572 km (all classes, both carriageways counted separately) | mapped |
| Classes present | trunk, primary, secondary, tertiary, residential/unclassified, service, pedestrian, footway, path, steps, cycleway, track | mapped |
| Ways with an explicit `width` | 21 | mapped; all others inferred from `lanes` or class defaults |
| Pedestrian network (footway, pedestrian, path, steps) | 34.6 km | mapped, sparse outside the centre |
| Ways tagged `footway=sidewalk` | 2 | **gap**: sidewalks are essentially not mapped separately here |
| Pedestrian crossings (`highway=crossing` nodes) | 46 | mapped; 34 drawn as zebras |
| Bus stops (mapped nodes) | 55 | mapped; 50 placed on their street |
| Traffic-signal nodes | 179 | mapped; 68 mapped junctions + 14 inferred = 82 signal junctions, 316 poles |
| Roundabouts | 64 groups, 65 kerbed central islands | mapped rings; islands, splitters and give-way lines generated |
| Bridge groups (connected `bridge=*` ways) | 163 | positions mapped; deck heights inferred |
| Paths over water without a bridge tag (jetties) | 21 | treated as low decks so they stay walkable |
| Passages through buildings (`tunnel=building_passage`, `covered=yes`) | 57 | mapped; walkable |
| Road vertex error after generation | max 7.04 mm, RMS 4.08 mm over 79,708 source vertices (14,763 ways, none missing) | verified (`npm run data:validate`) |

Lane counts, turn lanes, kerbs, medians, surface types and markings are essentially unmapped.

## Buildings

The world contains **63,263 building footprints** (S2; since S1's growth one row north and one column west,
**66,635**: 9,980 OSM, 35,682 Microsoft, 20,973 Google, per `build-report.json`):

| Source | In the world | Status | Height information |
|---|---|---|---|
| OpenStreetMap | 9,902 (includes 1 place-of-worship plot used as an approximate footprint; 19 mapped buildings straddling the area edge are not emitted) | **mapped** by people | `height` on 5, `building:levels` on 92; since R1 **measured** (Google Open Buildings 2.5D) on 9,577 of S1's 9,980 |
| Microsoft ML Buildings (via Overture Maps 2026-10-21.0) | 33,542 | **machine-detected** from imagery | none in the source; since R1 **measured** on 31,365 of S1's 35,682 (88 %) |
| Google Open Buildings (via Overture Maps 2026-10-21.0) | 19,819 | **machine-detected** from imagery | none in the source; since R1 **measured** on 11,875 of S1's 20,973 (57 %) |

So 16 % of the footprints are human-mapped and 84 % are machine-detected. The machine-detected
ones fill the residential districts where OSM has roads but no buildings; the historic centre and
commercial core remain almost entirely OSM. In the chunk files every building carries its source
(`s`: absent/0 OSM, 1 Microsoft, 2 Google); in the 3D view machine-detected buildings are drawn by the same building
classifier and atlas as mapped ones (houses, terraces, shophouses, sheds by footprint, road and land use), and on the map
they are a lighter grey than OSM buildings.

### How the Overture footprints were selected

The Overture extract for the bbox has 69,045 features: 10,335 sourced from OSM (skipped, because
OSM buildings are read from the OSM extract directly), 36,011 Microsoft and 22,699 Google. Of
those 58,710 machine-detected candidates:

| Outcome | Count | Rule (`tools/generate-world/overture.ts`) |
|---|---|---|
| **Kept** | **53,361** | |
| Centre outside the prepared chunk area | 3,457 | the download bbox is slightly larger than the whole-chunk area |
| Too small | 1,193 | footprint under 12 m2 |
| Duplicate of another machine-detected footprint | 483 | centroid of one inside the other, or more than 10 % of the area shared; Microsoft is preferred over Google, then the lower UUID |
| Mostly on a carriageway | 176 | more than 50 % of the footprint within the (mostly inferred) half-width of a mapped road or pedestrian street |
| In water | 19 | more than 50 % of the footprint inside a mapped water polygon |
| Crossed by a mapped way | 14 | the centre line of any mapped road or path (tunnels and building passages excepted) runs through the footprint |
| Duplicate of an OSM building | 7 | centroid inside an OSM footprint, an OSM centroid inside it, or more than 10 % of either area shared. Low because Overture already removes ML footprints that overlap the OSM buildings of its release |
| Degenerate | 0 | fewer than 3 vertices after cleaning |

OSM buildings are never changed, moved or removed by this step. Kept outlines are simplified with
a 0.3 m Douglas-Peucker tolerance (machine-detected data only; 276,124 -> 275,189 vertices, so the
effect is small). Ids are `2^52 +` the first 48 bits of the Overture (GERS) UUID, which cannot
collide with an OSM way id or a negated relation id.

Quality of the machine-detected footprints (what to expect in the world):

- outlines are regularised boxes or rounded shapes, not surveyed corners; a row of houses is
  sometimes one merged outline and a large building sometimes several pieces;
- positions can be a few metres off, so a building can touch or partly overlap a road edge (road
  widths here are themselves inferred) or a neighbouring OSM building by up to 10 % of its area;
- false positives (containers, canopies, vehicles, bright ground) and buildings demolished or
  built since the imagery date occur;
- there is no type, name, height or level count: all are kind `generic` with a height estimated
  from footprint area only.

Heights in the app: 5 from `height`, 92 from `building:levels` (levels x 3.3 m + 1.0 m),
63,166 **estimated** (9,805 OSM buildings by type/area and all 53,361 machine-detected ones by area).
- OSM building types present: `yes` 8,367, `house` 1,132, `retail` 279, `school` 127, `commercial` 62, `apartments` 60,
  `detached` 50, `semidetached_house` 49, `roof` 36, `office` 11, `hotel` 8, others.

Estimated-height defaults (used only when neither `height` nor `building:levels` exists):

| Kind | Height | | Kind | Height |
|---|---|---|---|---|
| house, detached, terrace | 6.5 m | | civic, school, museum | 9 m |
| apartments | 15 m | | religious | 10 m |
| commercial, retail | 9 m | | industrial, warehouse | 8 m |
| hotel, office | 20 m | | hut, shed, garage, kiosk | 3 m |
| open roof / shelter | 4.5 m | | untyped (`building=yes`) and every machine-detected footprint | 3.5 / 6.5 / 8 / 10 / 12 m for footprints under 40 / 150 / 600 / 2,500 / over 2,500 m2 |

Each building in the chunk files carries its height provenance (`hs`: 0 tagged, 1 from levels,
2 estimated) and its footprint source (`s`).

### Measured heights (R1, flag `heights`)

Since R1 (2026-12-01) the build samples **Google Open Buildings 2.5D Temporal, 2023** (`building_height`, metres above
ground, 0.5 m pixels with an effective resolution of about 4 m; read from the public bucket at 1 m, see
`GEOGRAPHIC_SOURCES.md` section 3c) under every footprint and stores the result as `oh` where the height was a default.
Of the **66,635** footprints in the world:

| | Footprints | Share |
|---|---|---|
| Measured height applied (`oh`, `?heights` on) | 52,817 | 79.3 % |
| Tagged in OSM (`height` 5, `building:levels` 92): tag kept | 97 | 0.1 % |
| Open Buildings sees no building (under half the inner pixels built, >= 1.5 m) | 9,367 | 14.1 % |
| Implausible: median under 2.5 m (sheds, carports, blurred small houses) | 4,369 | 6.6 % |
| Implausible: too slender for its footprint (over 5 x the square root of the area) | 16 | 0.02 % |
| Landmark sites (never sampled) | 4 | |

The groups are from `tools/dev/r1-heights.mts`, which re-samples the chunk files' centimetre outlines; it finds 52,782
valid heights where the build, sampling the unrounded outlines, stored 52,817 (35 footprints on a threshold).

The four groups without a measurement keep the guess below. By source: OSM 9,577 of 9,980 measured (96 %),
Microsoft 31,365 of 35,682 (88 %), Google 11,875 of 20,973 (57 %; Google's footprints include many very small
outlines, 70 % of them under 50 m2). The raster is co-registered to the footprints first: it sits 1 m east / 5 m north
of the OSM outlines, 2 m east / 6 m north of Microsoft's and 2 m west / 5 m north of Google's (citywide), with a shift
of its own for 385 of 386 cells of 512 m x 512 m; without that, 70.8 % of the footprints got a valid height. The
spot check against the OSM tags, the height histogram before and after, and the method are in
`docs/realism/r1/NOTES.md` (numbers in `docs/realism/r1/heights.json`, from `tools/dev/r1-heights.mts`).

OSM footprint vertex error after generation: max 7.05 mm, RMS 4.07 mm over 50,615 vertices of 9,889 buildings
(verified). Machine-detected footprints: every emitted vertex is within 7.06 mm of a source vertex (258,591
vertices) and every source outline vertex is within 30.4 cm (RMS 1.0 cm) of the emitted outline, i.e. within the
0.3 m simplification tolerance (verified); none has its centroid inside an OSM building (verified).

## River and water

| Item | Value |
|---|---|
| Source water polygons (`natural=water`, river banks, basins) | 26, merged into 22 (2,305 vertices) |
| Sarawak River | Mapped as area polygons through the whole prepared area; the land/water edge in the 3D terrain is cut exactly along the mapped bank |
| Minor waterways | 17 `waterway=river`, 15 `drain`, 6 `stream` ways, drawn as narrow ribbons with class-default widths |
| Piers / jetties (`man_made=pier`) | 53 |
| Water outline error after generation | max 6.52 mm over 2,237 source vertices (verified) |
| Not mapped | depth, tidal range, bank type, quay walls (a uniform quay is assumed) |

## Parks, vegetation, land use

| Item | Count | Note |
|---|---|---|
| `amenity=parking` | 121 | car parks (drawn as land use where mapped as areas) |
| `landuse=commercial` / `retail` | 110 / 107 | 104 of them mapped after 2026-11-14, mostly in the old centre |
| `leisure=pitch` | 75 | |
| `landuse=grass` | 74 | |
| `natural=wood` / `landuse=forest` | 48 / 13 | |
| `leisure=park` / `garden` | 38 / 2 | |
| `landuse=residential` | 36 | coarse zones |
| `landuse=cemetery` | 12 | |
| `natural=wetland` | 11 | |
| Individually mapped trees (`natural=tree`) | 24 | mapped positions |
| Procedural trees | 41,564 | **inferred**: deterministic positions inside mapped wood (9 m grid) and park (17 m grid) polygons, excluded from roads, buildings and water; since R2 drawn only in unobserved cells and with `?canopy=0` |
| Canopy trees (R2, flag `canopy`) | 234,199 | **measured** position and height (Meta / WRI canopy height map v2, imagery 2019-07-15; drawn heights vary up to 14 % in woods), form inferred; 1,243 of 1,316 chunks |
| Airport (`aeroway=*`) | aerodrome, runway 07/25, 81 taxiways, 6 aprons, 5 terminals, 19 hangars, 10 gates, 13 jet bridges | drawn since S3c (`?airport=0` turns it off); hangars are still ordinary buildings |

Land-use mapping is sparse; unmapped ground is drawn in a neutral colour rather than guessed (since R2 the ground
under a measured tree crown is drawn as rough grass).

### Trees from measured canopy (R2)

The canopy raster has 12,418,912 observed pixels (1.19 m) of 3 m or more, 21 % of the observed area; 10 % of the area is
masked (34,519 cells of 16 m in 320 chunks, where the old invented planting stays; it also stays in 1,584 cells round
four hand-built places in 24 chunks). Crown extraction finds 397,597 trees; the cap of 320 a chunk thins 408 chunks
(crowns widened to keep the cover) and leaves **234,199**. By measured height: 3-6 m 64,133, 6-9 m 76,606, 9-12 m
44,815, 12-15 m 24,862, 15-20 m 18,402, 20-30 m 5,140, 30 m and over 241.
What each preset draws, and the same for the old planting, is in `docs/realism/r2/trees.json`
(`tools/dev/r2-trees.mts`); method and checks in `docs/realism/r2/NOTES.md`.

## The hand-built places in the south (S3a-S3c)

What comes from data and what from rules. Full element tables: `docs/south/s3a/NOTES.md`, `s3b/NOTES.md`,
`s3c/NOTES.md`.

| Place (flag) | Mapped (OpenStreetMap) | Approximate (photograph or rule) | Licensed photographs |
|---|---|---|---|
| The Spring (`malls`, and `places`) | outline, 4 levels, two surface car parks and their aisles, parking entrances, lift gates, the footway from the bus stop | height 20.1 m, canopy, board places, entrance form, 313 bays and the 220 cars in them, covered drains | 1 |
| Vivacity Megamall (`malls`) | outline, Jalan Wan Alwi, parking entrances and ramps | height 24 m, frontage parts, porte-cochere, four condominium towers (footprints, storeys), boards' places | 1 |
| Saradise (`saradise`) | four block outlines, back lanes, loop roads, aisles, about 80 named shop points (board names) | storeys (D1's 4 levels are mapped), heights, lots, shopfronts, paint, 504 bays and 350 cars, covered drains; Saradise Edge's footprints are machine-detected | none exists |
| Kuching International Airport (`airport`) | aerodrome outline, runway 07/25 (3,776 m), taxiways, aprons, gates, jet bridges, terminal and tower outlines, kerb roads, car park aisles | runway and taxiway widths, paint, the fence (none is mapped), terminal and tower form and heights, 916 bays and 359 cars, five aircraft | 8 |

## Terrain

| Item | Value |
|---|---|
| Source | Copernicus DEM GLO-30, tile N01 E110, 30 m surface model |
| Grid in the app | 433 x 737 nodes at 16 m, Int16 centimetres (638 KB; was 433 x 305, 264 KB) |
| Elevation range after processing | 1.8 m (river bank) to 39.4 m |
| Status | Estimated ground (filtered DSM); see `GEOGRAPHIC_SOURCES.md` |

## Landmarks

All 34 curated landmarks are matched to a mapped OSM feature by name and take their position
from it (`public/data/kuching/landmarks.json` records the OSM reference for each; every one lies within its mapped
feature, verified).

| Landmark | OSM feature |
|---|---|
| Kuching Waterfront | way 233688501 |
| Darul Hana Bridge | ways 568501299, 634697570, 779037132, 779315127, 779315128 |
| State Legislative Assembly (DUN) | way 1357531465 ("Sarawak State Assembly", 9 levels) |
| Fort Margherita | relation 12489078 |
| The Astana | way 353344429 |
| Tua Pek Kong Temple | way 269781302 |
| Borneo Cultures Museum | way 835977956 |
| Main Bazaar / Carpenter Street / India Street / Jalan Gambier / Jalan Padungan | named highway ways |
| Sarawak Museum, Square Tower, Old Courthouse, mosques, cathedrals, Plaza Merdeka, Padang Merdeka, museums, parks | see `landmarks.json` |

## Coordinate conversion

| Check | Result |
|---|---|
| Round trip geo -> local -> geo over the area | max 3.8e-3 mm |
| Local distances vs WGS84 geodesic (Vincenty) | worst relative error 1.9e-7 (0.2 mm per km) |
| Quantisation in chunk files | 1 cm grid, so up to 7.1 mm planar error |

These are errors of this project's transformation and generation only. They say nothing about
how accurately OpenStreetMap contributors placed the features, which is typically a few metres.
