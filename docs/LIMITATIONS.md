# Known limitations

This list is deliberately explicit. Nothing here is hidden by decoration in the app.

## Geography and data

- **Most buildings are machine-detected, not mapped.** OSM maps about 9,900 buildings in the
  prepared 81.4 km2, mainly in the city centre. The other 53,361 footprints (84 %) come from
  Overture Maps (Microsoft ML Buildings, Google Open Buildings): outlines detected automatically
  in aerial / satellite imagery. Expect regularised or rounded outlines, merged neighbours, offsets
  of a few metres, occasional false positives (canopies, containers, bright ground), buildings that
  no longer exist and missing new ones. They have no type or name (what is drawn is guessed, see below); since R1 most
  have a height measured from satellite (see below). See `DATA_COVERAGE.md`.
  The map (M, and OP mode) still draws them in their own lighter tone so they can be told apart.
- **The type of almost every building is a guess (N1-M3).** Each footprint is drawn as one of
  eleven generic Kuching building types (kampung stilt house, house, terrace, concrete shophouse
  block, colonial civic, mid-rise, mall, warehouse, school, place of worship, shed). For the 88 %
  without tags, and for OSM `building=yes`, the type comes only from the footprint's size and
  shape, mapped land use, the distance to main roads and the river bank, and "Kampung" street
  names (`src/world/arch/buildingType.ts`). A detected house may be drawn as a shop block, a hall
  as a warehouse, a riverside house as a stilt house. Evidence is read per map chunk, so a
  building just across a chunk border from a main road can get a different type from its
  neighbour. Stilts, roof tanks, canopies, sign boards (no words) and air-conditioners are generic
  dressing, not observed. Registered landmarks are never typed this way.
- **Machine-detected buildings can touch roads and each other.** A footprint is removed only when
  a mapped way's centre line runs through it, when more than half of it lies on a carriageway or
  in water, or when it duplicates an OSM building or another detection. Smaller overlaps (a corner
  on a road edge whose width is itself inferred, up to 10 % of area shared with a neighbour)
  remain, and such a building also blocks movement there. Detections on mapped car parks, pitches
  or other open land use are not filtered.
- **Building coverage is still incomplete** where neither OSM nor the detection models have a
  footprint (for example under tree cover). Nothing is invented to fill such gaps.
- **Many shophouse rows are mapped as one large footprint** in OSM rather than individual lots, so
  a whole block is extruded as a single building.
- **Building heights are measured from satellite, not surveyed (R1, `?heights`).** 5 footprints carry an OSM
  `height` and 92 `building:levels`; since R1, 52,817 of the 66,635 footprints (79 %) take the height Google Open
  Buildings 2.5D Temporal predicted for 2023 from Sentinel-2 images, and the other 13,717 keep the old guess (a
  plausible storey count for the guessed type). The measurement is coarse: its effective resolution is about 4 m, so a
  small house reads as a blur of roof and ground; Google states 1.5 m mean error only for North America, Europe and
  Japan; heights are capped at 100 m. Against the 90 OSM buildings here with a usable `building:levels` tag the
  measured height is off by 1.1 storeys on average (it reads 0.5 storeys high), and 2 of the 5 `height` tags disagree
  by 15 and 19 m (`docs/realism/r1/NOTES.md`). The raster sits 3.5-6.5 m north of the footprints and is co-registered per
  512 m cell before sampling; where that registration is wrong a footprint reads its neighbour or the street. Every
  height is rounded to whole storeys of the building's guessed type (so storey height, roof form and number of floors
  are still guesses), and the 2023 heights do not see buildings finished after mid-2023 or demolished before it
  (9,367 footprints read as "no building": they keep the guess). Collision uses the drawn height.
  Distant towers can show as pale, fog-coloured slabs above the haze line (seen in the R1 tour; not investigated).
- **Roof shapes, facades, colours and window patterns are procedural**, not observed.
- **Road widths are inferred** from class or lane count except for 6 tagged ways. Kerbs,
  medians, lane counts and markings are not mapped; the centre dashes are decorative.
- **Roads still on default widths (N2-M2, `?roads=1`):** a road is `lanes` × 3.3 m where OpenStreetMap maps `lanes=*`
  (plus a few overrides set in N2-M2 in `data-src/overrides/roads.json`). **Main roads with no `lanes=*`** (since S2:
  152 entries in the report, 171.2 km, 855 ways) use a Kuching class default (trunk 9.9 m, primary 6.8 m, secondary
  6.6 m, tertiary and residential 6.0 m), among them Jalan Stutong, Jalan Song, Jalan Astana, Jalan Green, Jalan Tun
  Salahuddin, Jalan Pending and Jalan Tabuan. The list is `public/data/kuching/roads-report.json`. Roundabout islands,
  splitter islands and medians are drawn from the mapped ways, their sizes and planting are inferred.
- **No sidewalks are mapped as such** in this area; the footpaths drawn since N1-M4 are inferred (see "Streets").
  Pedestrian movement is not restricted to paths: the character may walk on any dry ground and on roads.
- **Terrain is an estimate.** It comes from a 30 m radar surface model that includes roofs and
  trees, filtered to approximate bare ground and flattened near the river. Small relief, steps,
  embankments and retaining walls are absent. The river bank is a uniform 1.8 m quay.
- **Bridge deck heights and ramp profiles are inferred**; OSM has no elevations. Spiral ramps,
  stairs and lifts at bridge ends are represented only as far as their centre lines are mapped.
- **Water level is fixed**; the tidal range of the Sarawak River is not modelled.
- **Data edge**: the prepared area ends at 1.476-1.584 N, 110.315-110.380 E (since S2 it reaches south to the
  airport). Pending, Tabuan Jaya, Kota Samarahan, Batu Kawa west of 110.315 E and most of Petra Jaya are outside it.
- **South of the old edge, only four places are hand-built** (The Spring, Vivacity Megamall, Saradise, the airport;
  see "The southern places"). Everything else there, the airport's hangars included, is ordinary generated city.
- OSM positional accuracy (typically a few metres for imagery-traced features) is inherited. The
  validation report measures only our own transformation error (max 7 mm; up to 0.3 m for the
  deliberately simplified machine-detected outlines), not the accuracy of OSM or of the detections.

## Streetscape and shop identity (V2)

- Shophouse rows are procedural approximations on real outlines: lot widths, colours, window
  styles, shopfront types, two-storey height and roof form are estimates (`STREETSCAPE.md`).
- Shop signs exist only where open data has a named business that can be tied to a wall; most
  lots are blank. Records can be years old (`SHOP_IDENTITY.md`).
- Lamp posts are procedurally spaced, not mapped. Crossings, bus stops and parked vehicles came with night 1
  (see "Streets" and "The play loop"); vendors exist only as stalls on the hand-built places.
- The correction editor stores edits in the browser and exports a file; there is no hosted
  database or login.
- `VEHICLES.md` describes the earlier plan; driving exists since V8 and N1-M7.

## Ground, trees and atmosphere (N1-M2, all inferred)

- **Ground surfaces are inferred.** Only the mapped land-use polygons are data. The concrete band beside each carriageway, the
  red-earth fringe beside the larger roads, the concrete apron round every building and the rough grass on ground with no mapped
  land use are generic rules (`src/world/TerrainBuilder.ts`), not surveyed surfaces. Worn patches of red earth in grass are noise.
- **Trees stand where a satellite model saw canopy (R2, `?canopy`), not where they were surveyed.** Positions and heights
  come from the Meta / WRI canopy height map v2 (1.2 m pixels, imagery of July 2019, no accuracy figure for Sarawak):
  trees felled or planted since 2019 are wrong. A height map is not a tree list: one broad crown may become two or three
  trees, a hedge or a clump becomes a few, and anything else tall and unmapped (a shed without a footprint, a pylon) can
  become a tree. **Species are not known**: round, darker forest, palm and rain-tree forms are chosen by rule from the
  height, the nearness of a larger road and whether a crown stands alone, so real palms and rain trees are generally not
  where the game puts them. Crowns are solid and simple: a measured band of tall trees can hide a view that a real,
  open crown would not. **Round four hand-built places the measured trees are not used**: the Waterfront (the lawn by
  Jalan Gambier and 40 m round the paved walk), Plaza Merdeka's entrance (48 m), The Spring (90 m round its car parks)
  and Saradise (80 m round its plots) keep the planting by rule, because the measured trees hid the DUN and the
  Darul Hana bridge or, being older than these places, left them bare. The distances are chosen by hand. The ground
  under measured crowns is painted as rough grass whatever the mapped land use says (inferred). **In woods the drawn
  tree is not the measured one**: where three or more crowns stand close, each is drawn up to 14 % taller or shorter
  than measured (the mean stays), with a thicker trunk and its own shade, and away from roads with a deeper crown, so
  that a wood does not read as a plantation of equal poles.
  Canopy under 3 m is not drawn. A chunk stores at most 320 crowns (408 dense chunks are thinned and their crowns
  widened); Medium draws 70 % of them, Low 40 %, distant chunks fewer. Trunks are kept off roads, footprints, water,
  pitches, roundabout islands, medians, car parks and the hand-built places, so canopy over those is missing; crowns can
  overlap low roofs. The raster is shifted to fit the map by one offset on each side of an imagery seam; a few metres of
  error remain. 10 % of the area was not observed (cloud) and keeps the old invented planting. Mapped OSM trees and the
  planting on roundabout islands and medians are unchanged. Generated trees have no collision: a player or car passes
  through their trunks. With `?canopy=0` the old planting by rule returns.
- **Distant trees are simplified**: outside the nearest ring of chunks each tree is an eight-triangle crown without a trunk.
- **The river bank band** (paler water and a lapping line 3 m wide along the mapped shoreline) is decorative; the river has no
  tide, current or depth data. Its tea-brown colour follows the style guide, not a measurement.
- **Sun and haze.** The sun stands where it does over Kuching on 15 April (09:40 solar time for the Day setting, 17:36 for
  Evening); the date is a choice. The haze has one fixed density and closes completely at the edge of the streamed area, which is nearer
  (about 550 m) on the Low preset than real visibility would be.

## Streets (N1-M4)

- **Kerbs, footpaths, drains and slab covers are inferred** from the road class and width alone: OpenStreetMap maps
  none of them here (`sidewalk` is tagged on one way). Main roads get a kerb, a 1.6 m paved footpath and an open drain
  behind it; residential and old-town streets get the drain at the road edge; service roads a low kerb. Real streets
  differ from block to block. Where a building stands closer than the footpath is wide, the narrow layout is used.
- **They have no collision.** The tallest part is 0.13 m: a walker's feet sink that far into a footpath, and a car
  drives over a kerb without a bump. Nobody can fall into a drain: it is drawn 0.1 m deep, shaded to read deeper.
- **Lane lines, edge lines and stop lines are inferred** (lanes from the width, not from `lanes=*`; the chunk files do
  not carry that tag). A stop line is drawn where a street ends at a junction node inside one chunk; a junction on a
  chunk border gets none. The black-and-white median kerb is drawn where two one-way main roads run side by side.
- **Mapped:** traffic signals (179 nodes, grouped into 68 junctions with a pole per approach, see "Traffic and
  walkers"), zebra crossings (46 nodes, 34 placed: a node further than 3 m from a street is not moved onto it) and bus
  stops (55 nodes, 50 placed). The crossing's paint, the bus shelter's form and the yellow box on the junction
  nearest a signal are generic. **Street lamps are not mapped**: the lamp posts are spaced by rule.
- **Road signs are generic and placed by rule**: a speed limit by road class (not the posted limit), a stop sign where
  a minor street meets a junction, a crossing sign at mapped crossings, "BAS" at bus stops. No sign names a place.
- On the Low preset: no sign plates, no slab joints, no edge lines, no kerbs on service roads.

## Hero places (N1-M5, places 1 and 2)

- **Kuching Waterfront promenade.** Real: the bank line the railing follows and the Square Tower outline. Seen in
  licensed photographs (form only): a paved riverside walk, a dark cast-iron railing whose panels carry rings, lamp posts
  with festoon lights between them, benches, palms and rain trees. **Inferred:** the 9 m width of the paved walk, its
  colours and bay spacing, the ring medallions that stand in for the real swirl mosaics, every railing dimension, and the
  position of every lamp, bench, palm, bin and festoon. The tensile canopies and food kiosks of the real walk are not
  built: small mapped and machine-detected footprints there are still generic kiosks. The Square Tower's paved apron,
  corner lamps and benches are generic; the tower's own form is unchanged (hero place 4).
- **Main Bazaar.** All 71 lots stay Approximate: no licensed photograph shows the frontage lot by lot. The kapcai
  motorbikes in empty kerb bays are typical of the street, not counted or surveyed.
- **Carpenter Street east of Jalan China.** All 41 lots are Approximate (typical Carpenter Street forms). Twelve boards
  carry a shop name from an OpenStreetMap node, placed on the lot the node falls in front of; thirteen carry a trade
  word only ("KEDAI EMAS", "KEDAI KOPI", ...); no name or number is invented. Lot lines are not mapped: each frontage is
  divided evenly. The mapped outlines leave only 5 m between the Jalan China corner block and the block opposite, where
  the real street is about as wide as elsewhere; the corner block's side elevation (doors, a barred window, a tiled pent
  roof) is a typical form, not that building's. Lots step by a few centimetres with the ground, which falls 0.9 m along
  the street and up to 0.7 m across it in the terrain model; the real street is closer to level.
- The mapped centre line of Carpenter Street runs 0.6 m from that corner block's wall, so the wall blocks a walker only
  from 0.3 m behind its face: a walker can press a shoulder into it, and a car on the mapped line is not stopped.

## Hero places (N1-M5, place 3: India Street and Jalan Gambier)
- **India Street's rows are rebuilt at run time from the mapped blocks.** The north block (one mapped outline) is cut
  into seven two-storey pieces, 14 m deep, each at its own floor level, because the street climbs 3 m; the rest of the
  block is drawn two storeys high behind them. Its mapped height (12 m) was a default; two storeys come from the
  photographs. Lot lines, lot widths, paint, shopfronts and five-foot ways are inferred. `?m5=0` shows the mapped data
  unchanged.
- **No lot is verified.** Two photographs show the street's form (canopy, paving, stalls, bright two-storey shops, flags,
  air-conditioners); neither can be tied to a lot.
- **Boards carry mapped business names only** (17). Which lot of its block a business occupies is decided by the nearest
  frontage point: it can be off by a lot or two. No house number is shown.
- **The canopy is a stand-in:** a plain fabric vault on fourteen columns, every dimension estimated. It is unlit cloth
  and throws no shadow (since N1-M6 it darkens with the daylight, like the lane paint it is drawn with). The real canopy's ornament and banners are not built.
- **Stalls, awnings, flags, parked cars, kapcai and the cars in the riverside car park are placed by rule.** Jalan
  Gambier has no licensed photograph at all.
- **Parked cars on Jalan Gambier stand on the outer 1.9 m of the carriageway** (no parking bay is mapped) and block a
  car or a walker; the mapped centre line stays clear by 1.5 m.
- Details and the lot table: `docs/night/m5-india-street-gambier.md`.

## Hero places (N1-M5, place 4: Plaza Merdeka, Old Courthouse, Square Tower)
- **Square Tower:** rebuilt to its photographed form (corner turret, three shuttered bays per face, door). The earlier
  model's central tower was wrong and is drawn only with `?m5=0`. Two of its four faces are in no licensed photograph
  and are built like the photographed side; which mapped face is the front is inferred; every dimension is estimated.
- **Old Courthouse:** the clock tower has its photographed form, but it is not mapped separately: it stands at the
  middle of the longest outer wall. Verandah columns stand against every wall of the outline at a 3.3 m spacing (a
  rule). Roofs are truncated hips with a flat top. Collision is still the mapped outline: the tower's porch is not
  walkable.
- **Plaza Merdeka's entrance is invented in form** (no licensed photograph): a generic portal, canopy and forecourt,
  placed on the face a mapped drop-off lane and footway lead to. The name over the door is the mapped name. The mall
  itself is still a generic block; the hotel tower above it is not built.
- The General Post Office, the Round Tower, The Pavilion and the Brooke Memorial are still generic buildings.
- Details: `docs/night/m5-plaza-merdeka-courthouse.md`.

## Hero places (N1-M5, place 5: Jalan Padungan, the cat statues, the Chinatown gate)
- **Which statue:** the landmark `cat-statue` (OSM node 2404396149, tour view 07) is the Cat Column, not the large
  white cat: the mapped Everrise store beside the node stands behind the column in its photograph. The white Great
  Cat (node 4332185093) stands at the east end with the gate. A third mapped cat statue has no photograph and is not built.
- **Cat Column, Great Cat, gate:** photographed forms, estimated sizes (column 8.2 m, cat 2.5 m, gate 11.9 m). The
  column's four cats all sit alike; the gate's west face is built like its photographed east face; its piers are
  placed from where the mapped carriageways cross the mapped outline. The gate's Chinese inscriptions and the
  column's lettering are not reproduced; "SELAMAT DATANG" is legible in the photograph and is shown.
- **The gate is open now.** Its mapped outline lies across both carriageways and used to be a solid building. Only
  the four piers block.
- **Every lot of the rows is Approximate** (197 lots): paint, fascia board, awning and air-conditioner by rule. The
  data gives every block two storeys; the real street has three-storey blocks too. The 1928 shophouse of the
  photograph is not located.
- No parked cars (the carriageways are mapped 6 m wide), no grass median, no median lamps. Kapcai stand only where
  the mapped frontage is far enough from the mapped carriageway.
- Details: `docs/night/m5-padungan-cat-statue.md`.

## Hero places (N1-M5, place 6: Kuching City Mosque, floating mosque)
- **City Mosque:** photographed forms (pink walls, gold onion domes, round minarets, windows under gold bonnets,
  entrance canopy), but its layout is a guess: where the domes, the four minarets and the turrets stand on the mapped
  outline, that the outline's round projection is the entrance, and every height. The glass annex, the fence and the
  car park are not built. Two machine-detected footprints still stand in front of the entrance as small houses.
- **The graves are placed by rule** (332 of them, in rows across the direction of Mecca): none is a real grave's
  position. They have no collision, and the Low preset draws only their stones.
- **Floating mosque:** its form follows one photograph taken at night, so the colours are a guess (white walls,
  slate domes, nothing gold). The earlier model's gold domes and two minarets were not photographed anywhere and are
  drawn only with `?m5=0`. The place of the minaret and the small dome along the water side is estimated.
- Chunk -2_-1 grew 65 % in triangles (mosque model and graves), far over the per-place guide.
- Details: `docs/night/m5-city-mosque-floating-mosque.md`.

## The weakest places (N3-M2)
- **Building types near chunk borders** now look at the roads and river bank up to 100 m into the next chunk (`ChunkData.ctx`,
  written by `tools/generate-world/build-context.ts`), and "in a kampung" means within 160 m of a road named "Kampung ...", not
  anywhere in the same 256 m chunk. 902 of 29,059 untagged footprints change type (548 house -> kampung, 260 kampung -> house, the
  rest to shophouse near a main road just across a border). The type is still an inference, not a survey.
- **City Mosque forecourt:** three machine-detected (Google / Microsoft via Overture) footprints within 16 m of the mosque's mapped
  outline are not drawn and do not block (`LANDMARK_CLEAR`). Two stood as houses in front of the entrance; the third, 2.7 m from the
  north-west wall, may be a real annex: no photograph shows that side.
- **Medan Niaga Satok:** the shell roofs follow one photograph (Commons, Medelam 2024). Which blocks carry how many shells, their size,
  the white walls and posts of the halls, and the orange board's place are approximate. Block A (FAMA HQ) keeps its generic building.
- **Satok weekend market:** stalls stand on the mapped car parks inside the mapped marketplace, every day (the game has no weekdays).
  Positions, rows, colours and goods are invented; at most 44 per chunk (the triangle guide). Ambient cars can still park in the aisles.
- **Satok suspension bridge:** lattice towers on white bases follow a photograph; the panel count and taper are approximate. The real
  deck has hangers about 1 m apart; the game keeps one every 5.5 m.
- **The Spring:** the panel cladding, ribbon windows, canopy and the name high on the facade follow the mall's own Commons photograph
  (S3a placed it: it shows the west face). The entrance on the east face (tour view 10's), its canopy, forecourt and
  planters, and the places of the two tenant boards (Toys"R"Us, Watsons: mapped OSM points near that face) are approximate.
- **Shopfront threshold walls** now stand on every hand-built V5 row (Carpenter Street west, Upper China), not only the N1-M5 rows.
  The walk-in probe (`tools/dev/shopfront-probe.mts`) still walks through at row ends into side lanes and through two mapped
  passages on India Street (Indian Mosque Lane, the covered mall); those are real ways, not holes.
- **Moved:** parking bays from `amenity=parking` with parked vehicles, and the rule-parked cars on Satok's footpaths, wait until after
  economy milestone E1 (it changes the parked-vehicle pool).

## The southern places (S3a-S3c)

Quality, in blind reviews on a 1-5 scale (`docs/south/REPORT.md`): the new views score **2.5 to 3.5**, none reaches the
plan's 4, and each is at or above the old-city view it was compared with. The old city scores about the same.

- **The Spring and Vivacity:** The Spring's 20.1 m height and its board places are fitted from one photograph.
  Vivacity's four condominium towers are not mapped as buildings: footprints and storeys are approximate.
- **Saradise has no licensed photograph.** It is built from OpenStreetMap and a generic shop-office; only outlines,
  back lanes and shop names are mapped. About 20 mapped street lamps stand in empty bays, and every mapped point gets
  a board, whatever it is.
- **Airport:** the runway, taxiways and aprons are fenced off and cannot be entered. No fence is mapped: its line is the
  aerodrome outline, approximate. Runway and taxiway widths, terminal and tower heights and forms are estimates. The
  five aircraft are generic, plain white and static. No interiors. Tour view 19 (the kerb) looks along the hall's blank
  west end wall; the kerb's cars and travellers are small from there.
- **Car parks** at all four places are laid out by rule; their cars are static, block movement and cannot be taken.
- **Low preset (phones):** flat facades, empty-looking roads and no shadows (cars show no contact shadow). This is the
  whole city's look on Low, not only the south's.

## Performance and adaptive quality (P0-P3, measured on a Huawei Y9 Prime 2019, Low)

- In the old town the phone holds 95 % of frames at about 33 ms or better only with the render scale at its floor (0.75
  of Low's pixel ratio: slightly soft signs, thin poles and railings), with no headroom left. Scene A was accepted at
  33.3 ms.
- **At night the Low old town is at about 36 / 35 ms** (95th percentile, standing / block loop), over the 33 ms budget.
  The owner accepted this.
- The budget of 250k triangles in view is not met in tour views 02, 03, 06 and 14 (about 290-405k at P2's measurement):
  the hand-built old-town section.
- Frames over 100 ms still happen now and then while driving; the traced ones are GPU-side stalls, not chunk building.
- A device whose frame rate is not limited by pixels, and cannot be recognised as such at its first step down, stays at
  the floor until the preset or the "Adaptive quality" box is toggled.
- A few chunks near the edge of the loaded area can differ in kerbs, footpaths or trees between the worker and
  main-thread builds (and between two main-thread runs): a chunk built before its neighbour's data arrived.

## Gameplay

- Collision uses building footprints as infinitely tall walls up to the roof line; interiors are
  not enterable. Trees, street furniture, fences and walls (`barrier=*`) do not collide.
- Mapped passages through buildings are walkable, but the building is still drawn solid, so the
  character visibly passes through a wall there.
- Roads that pass under bridges or flyovers are walkable underneath; underpass tunnels
  (`tunnel=yes`, 8 trunk segments) are drawn at ground level.
- Boats (tambang) are not simulated. Traffic and pedestrians are ambient only (see "Traffic and walkers" below).
- Jumping is cosmetic (0.7 m); it cannot be used to climb onto buildings.

## Rendering and performance

- Chunk meshes are built in Web Workers since P1; the main thread wraps them and uploads about 1 MB a frame. On the
  test phone the world takes up to 1.5 times longer than before to complete after a teleport. Where `Worker` or
  `OffscreenCanvas` is missing (or with `?worker=0`) the main thread builds them, with hitches.
- Distant chunks omit trees and minor roads, so far silhouettes are simplified.
- Ground textures are low resolution (0.5-1 m per pixel) by design; land-use edges are soft.
- No GPU texture compression (KTX2) is used: the shipped textures are a few small WebP files, painted canvases
  (building atlas, sign atlas, per-chunk ground maps) and the character models' own textures.

## Day, night and rain (N1-M6 part A, all invented)

- **The clock is not a real clock.** A day of play lasts 13 min 25 s (daylight 9 min 45 s, night 3 min 40 s) and always
  starts at 09:40. The date is fixed (15 April), the moon is always full and stands opposite the sun, and the stars are
  a random pattern, not the sky over Kuching. The light of the sun and moon is never drawn from lower than 12 degrees,
  so shadows at sunrise and sunset are shorter than they should be.
- **Night light is a look, not a simulation.** Since N3-M3 the nearest few lamps, lit shops and headlights (3 and 1 on
  Low) light walls, vehicles and people; nothing casts a shadow in that light, and farther lamps are only painted pools
  on the ground. With `?nightlight=0` no lamp lights anything. Reflections in the Jalan China section stay those of a
  daytime sky, only weaker.
- **Which windows are lit is random**, by bay and storey, and does not change through the night; about half are lit. On
  distant buildings a plain grid of windows stands in for the real facade. Shop rows are lit by a slow random drift
  along the street. Every sign board is lit, whatever the business is.
- **Every landmark is floodlit** the same way (a wash of its own colour), the DUN roof a little more. Which buildings
  in Kuching are really floodlit, and in what colour, was not looked up.
- **Lights on the river** are seven fixed points (the DUN, the Darul Hana bridge, the floating mosque, the waterfront,
  the Square Tower, Fort Margherita, the Astana) with made-up colours and strengths; the river does not mirror the
  bank itself.
- **Street lamps are placed by rule** (N1-M4: none is mapped), so every pool of light is inferred too.
- **Rain is one weather for the whole city**: showers of 1.5 to 3 minutes after dry spells of 5 to 11 minutes, by a
  random schedule, not Kuching's climate. Since N3-M3 a top-down mask keeps rain off under roofs, arcades and five-foot
  ways (with `?nightlight=0` streaks fall through them). Puddles are a noise pattern, not low ground; drains do not fill; nothing gets slippery. Walls and roofs do not look wet.
- **Sound is synthesised** (filtered noise for rain, a low rumble for thunder); there is no lightning flash.
- **In an automated browser** (tests, screenshot and benchmark tools) the game starts on a frozen dry day unless the
  address or a saved setting says otherwise, so those runs do not show the cycle.

## Traffic and walkers (N1-M6 part B, all invented)

- **Only the roads are mapped.** Ambient vehicles follow the centre lines, one-way flags and signal positions of
  OpenStreetMap; everything else is made up: how many there are, which kinds (three generic cars, a kapcai with a
  rider), their paint, their speeds (27 to 45 km/h by road class) and where each one turns.
- **They exist only round the player** (130 to 230 m by preset; 8 vehicles and 9 walkers on Low, 18 and 22 on Medium,
  26 and 34 on High; about half at night, fewer walkers in rain) and appear and vanish at the edge of that ring.
- **Lanes are inferred**: a vehicle keeps a quarter of the mapped (mostly inferred) carriageway width left of the centre
  line (since N2-M3, on a one-way road 6.2 m or wider it keeps left of the middle, at most 2.5 m). Lane counts are not in the data; nobody overtakes; a kapcai rides a little further left but does not filter.
- **Priority is a rule, not the real one**: the larger road class goes first, a driver who has waited 20 s edges out, and
  two vehicles that block each other for 8 s are let through one another. Since N2-M3 (`?signals=0` = night 1) entry
  arms give way to traffic already on a roundabout (from the right: Kuching circulates clockwise), whatever the class.
- **Signal timing is invented** (N2-M3): every junction runs one 36 s cycle, 15 s green and 2 s amber for each of two
  phases with 1 s all-red between, offset per junction. The two phases are the main corridor and the road crossing it
  (by bearing); turning phases, pedestrian phases, detectors and real Kuching timings are not modelled. The heads change
  colour on the same clock the traffic obeys. Where a junction's approaches all lie on one road (a mid-block crossing),
  both directions share one phase.
- **Signal poles are placed by rule** (N2-M3): one on the left kerb of every approach of a signal junction, with an
  overhead mast arm where the approach is at least 7.8 m wide. OpenStreetMap maps the signal nodes (179, clustered into
  68 junctions), not the poles, heads or stop lines.
- **14 signal junctions are inferred, not mapped** (N2-M3, from the night-2 audit's busy unsignalled main-road
  crossroads; `?inferredSignals=0` removes them). They may have no lights in reality: Jalan Gartak / Khoo Hun Yeang /
  Power; Tun Ahmad Zaidi Adruce / Rubber; Patinggan / Tanjung / Lorong Tanjung 12; Muhibbah / Tanjung / Datuk Ajibah
  Abol; Central Timur / Ellis; P. Ramlee / Haji Taha / Market / Datuk Ajibah Abol; Kulas / Muhibbah; Lebuh Temple /
  Lebuh Wayang / Green Hill; the Satok-Kulas interchange at Lorong Jambatan Gantung 1; Rubber Barat / Lorong Jambatan
  Gantung 1; Satok / P. Ramlee; and, added with the southern map (S2): Setia Raja / Song / Lorong Setia Raja 4; Rock /
  Ong Tiang Swee / Lorong Rock 5; Stapok / Datuk Temenggong Tan Meng Chong. Section 4 of the owner's to-do (`docs/night2/audit/OWNER_TODO.md`) asks for these to be
  checked on the ground.
- **Ambient traffic keeps out of** service roads, covered ways, streets that only lead to a dead end, and Jalan China
  (the hand-built street where the player's car waits in the one free lane).
- **Vehicles brake for the player, the player's vehicle and walkers.** Since N1-M7 the driven vehicle collides with
  them (see "The play loop" below); a walking player is pushed aside by the three nearest vehicles. A vehicle held up
  for 12 s by something that will not move edges through it.
- **Walkers follow fixed short routes**, to and fro: the footpath beside a carriageway, a mapped footway or pedestrian
  street, or the five-foot way behind a shophouse front. They do not cross a street on purpose (a footpath route may
  pass the mouth of a side street), do not enter buildings, avoid nobody but the player, and may walk through each
  other. Some just stand. Who is where is random, not a count of real footfall.
- **One body for everyone**: the CC0 "Casual Character" with its walk cycle, recoloured (clothes, skin, hair) and
  scaled 1.52 to 1.78 m; on Low and Medium a coarser copy of it. Walkers and the kapcai rider have no face detail at
  that size. They cast no shadow of their own (a soft patch under each); ambient vehicles cast shadows on Medium and High.
- **At night** vehicles show head and tail lamps and a patch of light on the road; only the nearest headlights light
  walls and people (see "Day, night and rain").

## The play loop (N1-M7, all invented)

- **No parked vehicle is mapped.** The vehicles that stand for the player to take are placed by a rule: beside service
  roads (parking aisles, back lanes, driveways), just off the carriageway and parallel to it, where the place is clear of
  walls, water and other roads; a kapcai also at the edge of some residential streets. Which kind stands where, and in
  what paint, is random but fixed. Three stand at the riverside kerb of Jalan Main Bazaar so that a new player meets
  every kind near the start. They stand on verges and kerbs that are not checked against inferred trees, drains or
  walkers' routes, so one may stand in a tree or be walked through.
- **The parked cars of the hand-built streets cannot be taken** (Jalan China, Carpenter Street, Jalan Gambier, the
  Main Bazaar frontage): they are part of the street's one mesh. Only the rule-placed vehicles and the player's own can.
- **Four generic kinds**, none a real make or model: the hatchback, a kapcai (underbone motorbike), a taxi and a
  pickup. The taxi is the saloon in one plain red with a blank roof sign: Kuching's real taxi liveries and operators
  are not reproduced. How each kind handles (pull, top speed, steering, grip off the road) is made up.
- **The kapcai's rider is a generic figure in a helmet**, not the character the player chose. The bike leans into a
  turn but cannot fall, wheelie or filter between cars.
- **Jobs go to real mapped places, described by kind and street only** ("a restaurant, Jalan Padungan"): 1,708 places
  from the OpenStreetMap and Overture place data that lie within 60 m of a public road, grouped by their mapped
  category (`public/data/kuching/jobs.json` holds positions and groups, no names), plus the game's public landmarks by their
  mapped names (not the malls, the market and the food court among them: a job never names a business). The label is the group's, so a café, a kopitiam and a food court are all "a restaurant", and a pharmacy
  is "a clinic or hospital". **The customers, the passengers, the orders, the fares and the tips are invented**: nobody
  is drawn at the pick-up or the drop-off (a marker stands there), and nothing is carried.
- **Places to spend on (E1a) are mapped places, shown by kind and street only** ("a petrol station, Jalan Tun Razak"):
  940 places in `public/data/kuching/services.json`, from the OpenStreetMap and Overture place data within 60 m of a
  public road, de-duplicated between the two sources. A place without a named public road within 80 m is shown by its
  kind alone. Some are missing: unnamed OpenStreetMap shop nodes are not fetched, Overture places below 0.75 confidence
  are left out, and places reached only by a service road (two petrol stations, eight blocks of flats, five jetties) fail
  the road test. Kinds are broad: "Hardware, market, freight" mixes hardware shops, markets and freight yards. The
  terrace streets in the file are inferred from building shapes and are not shown. Nothing can be bought at them yet.
- **"Find the nearest..." compares at most the six nearest in a straight line**, by the length of a road route from
  where the player stands; the GPS then plans its own route to the roadside nearest the place.
- **Fares are a formula** (a flag-fall plus a rate per road kilometre; a tip for arriving inside a par time, less for
  every collision), not Kuching's taxi or delivery rates. Money buys repairs only.
- **A job's place is "reached" at the roadside**: the point on a public road where the GPS route ends (or the nearest
  such point to the place), within 14 m and nearly at rest; the walk from there to the door is not played. Taxi fares need the taxi; deliveries any vehicle, or none.
- **Collisions are boxes.** The driven vehicle is pushed out of ambient and parked vehicles and loses speed; damage is
  one number that dulls the paint toward soot and, past half, takes engine power. Nothing deforms, breaks off, burns
  or flips; walkers are not hit (they stop for the player and the car passes through them); ambient vehicles do not
  collide with each other or with parked ones, and a struck one only stops, hoots and drives on.
- **The horn** makes waiting drivers edge past and nearby walkers pause. Ambient drivers hoot when held up for five
  seconds or run into. All sounds are synthesised.
- **Saved progress** is one value (`k3d.save2`) in the browser's local storage on this device: money, jobs done, the
  Wallet's totals, the player's vehicle and where it stands, and where the player last stood on foot. It is written when a
  job is paid, a repair is made, "Save game" is tapped, or the page is hidden or closed, and is lost with the site data.
  The job in hand is not saved. A vehicle taken from the street is hired, not owned (E1b): a hire in progress and its
  meter are saved, and the player's own vehicle left behind for it is put back after a reload once its street has
  loaded (with `?hire=0` it is not). With two tabs open, the one hidden last is the one saved.
- **Hire** (E1b, flag `hire`): every vehicle parked by the rule is for hire from an unnamed hire company, at the same
  invented price whatever the kind (an unlock fee, then a price a minute while it is driven, the taxi dearer). No real
  rental firm, rate or contract is claimed. The meter counts real minutes at the wheel and stops while the game is paused or the vehicle is left;
  with an empty wallet it lets its steps go unpaid (no debt is kept). A hired vehicle is given back when another is taken.
- **Fuel** (E2a, flag `fuel`): tank sizes, ranges and pump prices are invented and compressed to the game's small map (a
  hatch goes 20 km on a tank, not 500); no real fuel price, brand or grade is claimed. Fuel burns by distance only (not by
  throttle, load, hills or idling). A forecourt is any point within 30 m of a mapped petrol station (`services.json` has a
  point, not the forecourt's outline), so the pumps can be reached from the street beside it. Nobody brings the can: it is
  simply poured in after 20 s, into the vehicle in use when it arrives (even if the player has changed vehicles since).
  Parked vehicles for hire and borrowed ones come part full, a level fixed per parking place or traffic vehicle.
- **Workshops and paint** (E2b, flags `workshops` and `paint`): repair, upgrade and paint prices are invented (the plan's
  table); no real workshop, part or paint brand is claimed. A bay is any point within 30 m of a mapped workshop's or spray
  shop's point in `services.json` (a point, not a yard), and every mapped car workshop does every job: repairs, all three
  upgrades and paint (real ones specialise). Upgrades are simple multipliers on the vehicle's handling (engine pull and
  top speed, braking, cornering grip); they do not change its look or sound. Paint is one of eight solid colours, with
  no finish, decals or two-tone. Nobody is seen to come: the mobile mechanic's repair is simply done 30 s later.
- **E-hail rides and the surge** (E3a, flag `ride`): the customers, the ride fare and the surge are invented; no real
  e-hailing company, app or rate is claimed. A ride is offered from mapped places only (a hotel, shop, restaurant,
  office, clinic, place to visit or public landmark; never named). The surge is a rule, not demand: rain by its strength,
  the night (20:00-06:00) and the rush hours (07:00-09:00, 17:00-19:00) of the game's clock, and a pick-up within 150 m of
  any mapped lodging (`jobs.json`'s hotel group, guest houses and hostels too) or a mapped shopping mall or department
  store (`services.json`); it is fixed when the offer is shown. No passenger is seen to get in or out. Above 5 km of
  trip each kilometre of every job is paid at two thirds of its rate (an invented taper; not with `?econ=0`).
- **The passenger rating, skill levels and streaks** (E3b, flag `rating`): the stars are a rule, not people: after every
  taxi fare or ride the passenger's rating moves by fixed steps for being on time, a collision on the drop-off leg and a
  harsh stop (braking at 7 m/s² or more from 36 km/h within 30 m of the drop-off, measured over 0.2 s windows; the
  game cannot tell a careful emergency stop from a careless one). A delivery is not rated. Below 4.0 stars the offers are
  short and come from farther away (an invented stand-in for the requests other drivers passed on); no real e-hailing
  app's rating or dispatch is claimed. Jobs done before E3b count as clean towards the levels: they were not measured.
- **E-hail hot spots** (E3c, flag `hotspots`): the people waiting are invented and never seen. In a downpour (rain above
  0.5) the three mapped bus stops nearest the player within 1.2 km (42 in `services.json`, from OpenStreetMap's
  `highway=bus_stop` and bus platforms as fetched on 2026-11-28; the grown map's thin north and west strips were not
  fetched for stops) each send one request, once a shower; at 22:00 the two malls nearest within 3 km send 3-4. A stop
  or mall more than twice that reach away by road (across the river) sends nothing. The requests stay on the phone for
  90 s (a downpour) or 120 s (closing time) of real play, whatever the game clock does, and only one can be taken
  before they go. Bus stops are not on the minimap. The three cinemas of the idea (a later, bigger burst) are not in
  any data file and are left out. A mall's closing time is the same 22:00 for every mall (invented; no opening hours
  are mapped). With a rating below 4.0 a burst has one short request, shown beside the one ordinary short offer.
- **Fines** (E8a, flag `fines`): the fines (RM 15 a red light, RM 10 against a one-way street, doubled once when not
  paid within 2 game days) are invented, as is the rule that an unpaid summons stops a dealer's sale; no real
  authority's process, form or fine is claimed. A summons is sent by the game, never by a police officer or camera seen in
  the world. **A turn on red is a red light run everywhere**: no junction's "left turn with care" sign is mapped. The
  lights are the traffic's (N2-M3), so the 14 inferred signal junctions fine like mapped ones, and with `?life=0` (no
  traffic, no lights) nothing is fined; one-way streets are OpenStreetMap's `oneway` tags on the drive graph (service
  roads and back lanes are left out). The game checks the vehicle against the road it drives along four times a
  second; a red light passed at a crawl (under 2 m/s), or in the light's first red second, is not fined. Needs the Home app's game-day counter (off with `?home=0`).
- **Renting out a vehicle** (E8b, flag `rental`): the prices (RM 1 a game day for a kapcai, RM 2.50 for a car, saloon or
  taxi, RM 3.50 for a pickup or SUV) and the 3 % wear a game day are invented; no real rental company's terms are claimed.
  Only 4 car rental offices are on the map (OpenStreetMap's `amenity=car_rental`, and Overture places listed with a
  confidence of 0.75 or more; most of its 36 are below that): Jalan Tun Ahmad Zaidi Adruce, the airport's Arrival Hall,
  Lorong Stutong 1A and Jalan Sekama, none in the old town. The office collects the vehicle wherever it stands, and
  nobody is seen driving it: it is simply not in the world while rented out. It earns only while the game runs (at each
  game day's start), never while the game is closed. Taken back, it is parked at a safe kerb near the player for
  free, from anywhere. Needs the Home app's game-day counter (off with `?home=0`).
- **A night-2 save is carried over once** (money, job counts, the vehicle); money already spent shows in the Wallet as
  "Before the Wallet". The old value is never written again, except that `?econ=0` plays night 2's game on it: the two
  saves then move apart.
- **All prices, fares, tips and repair costs are invented** (`src/play/economy.json`). Most of the table is for later
  milestones; the game charges repairs and, since E1b, hire and, since E2a, fuel and, since E2b, upgrades and paint; E3a pays e-hail rides, E3b's levels and streaks raise fares and tips, and E3c's hot spots add short bursts of ride requests. `?econ=0` reads its fares and repair price from the same file.

## Characters, quick guide and night-1 merges (N1-M1)

- A first visit shows a picker of six generic characters before entering the world; they have no facial animation.
  `?char=0` starts with the earlier single character and no picker.
- The two MIT-licensed Rocketbox animation sources need their notice on a credits page of the game; the notice file
  ships (`public/models/characters/LICENSE-rocketbox.txt`) but **no in-game credits page is built**.
- Upper China Street (`?c1=0` to turn off) and the Main Bazaar arcade (`?v9=0`) are approximations; lots are not verified.

## Performance as measured in night 1

- All phone figures are Chromium emulation on a desktop PC whose speed drifted up to two- to three-fold between runs;
  several bench pairs were inconclusive. See `docs/night/REPORT.md`.
- At the time the phone benchmark ran only round Jalan China.

## Testing

- Browser tests ran in Microsoft Edge (Chromium) on Windows with an integrated Intel GPU.
  **Firefox and Safari were not tested.**
- Mobile browser tests use Chromium device emulation (viewport, device pixel ratio, touch events, CPU throttling).
  Since `PLAN_SOUTH.md` P0, frame times are also measured on **one real phone** (Huawei Y9 Prime 2019, Android 10,
  Chrome 158). Other phones and iOS Safari are unverified.
- Pointer-lock mouse look cannot be driven by automation; tests use the drag-look fallback. Pointer
  lock itself was exercised manually only in the desktop app's preview pane.
- Visual resemblance of landmarks to the real buildings is judged by eye from screenshots, not
  measured.
