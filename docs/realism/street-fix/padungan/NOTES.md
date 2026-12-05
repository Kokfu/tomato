# Street fix, place 4: Jalan Padungan, the west shophouse street and the gate

Branch `claude/street-fix`. Part of flag `streetfix`. Diagnostic `?pdfix=0` (not a flag) leaves this place out and keeps the rest of the street fix: it is the "before" of this place.
Gap list and scores: `GAPS.md`. Pairs: `pairs/<view>.jpg`, `pairs/pairs.jpg`.
Scope: the 400 m of dual carriageway west of the gate (OSM ways 69063574 eastbound, 68023796 westbound; chunks 4_1, 5_1, 5_2, 6_2), the gate and its island. Needs `m5` (the Padungan district), which is on by default.

## What changed

- **Data** (`src/world/district/padunganStreet.ts`, no three.js): `PD_MEDIAN`, the line midway between the two mapped carriageways every 10 m with the median's clear half width; stations of trees, hedges, pots, lantern strings, bays and arrows along it; the photographed lots.
- **Median planting** (`PadunganStreetMesh.ts`, into the chunk's structure mesh): ixora hedges, terracotta pots with shrubs, 13 strings of 19 red lanterns from row to row at 8 m. 14 rain trees are tree sites of `VegetationBuilder.ts` (the rule's median trees are left out on this stretch).
- **Lamps** (`StreetFurniture.ts`): a mapped lamp on this median, or on the gate island, is drawn as a 4.3 m dark-green post with two globes instead of the highway twin-arm lamp. Positions are still the map's.
- **Paint** (`laneMarkings` in `StreetEdges.ts`, into the road-marking mesh): on both one-way carriageways parking-bay dividers along the shop-side kerb (2.1 m by 5.6 m), no lane dashes along the bays, four straight-on arrows each way.
- **Lots** (`padunganLotStyle` in `district/padungan.ts`; `unitStyle` in `arch/Shophouse.ts` takes `upper` and `parapet` from a hero lot now): 28 lots nearest the gate painted from the photographs. Way 236525825 is raised to three storeys at load (`patchPadunganData` in `worker/chunkData.ts`; the chunk file is not changed).
- **Gate** (`landmarks/padungan.ts`): palette `GATE_PHOTO` (navy tile, yellow eave lines, rose panels in gold frames, pale pink-cream piers on dark red bases); a stone pillar with a four-faced clock on the island, with a collision box.

## Lot table (edge:lot)

| Lots | What | Status |
|---|---|---|
| north 236525825, edge 2 lots 0-2 | white, three storeys, casements, flat top | Verified form (padungan-02) |
| north 236525825, edge 2 lots 3-4 | pink, three storeys, louvres | Verified form (padungan-02) |
| north 236525827, edge 1 lots 0-1 | the yellow corner house | Verified form (padungan-06) |
| north 236525827, edge 1 lots 2-5 | older grey and beige two-storey lots | Verified form (padungan-06); which lot is which Approximate |
| north 236525827, edge 1 lots 6-7 | Tian Lee Food Centre: cream, arched upper windows | Verified form (padungan-01) |
| south 236525824, edge 3 lots 0-7 | cream modern shops, flat top, air conditioners | Verified form (padungan-02, -06) |
| south 236525828, edge 3 lots 0-1, 5-6 | cream, as above | Verified form (padungan-06) |
| south 236525828, edge 3 lots 2-4 | the brick-red block | Verified form (padungan-02); lot count Approximate |
| every other lot of the street | the M5 rule | Approximate |

Wall lines and the carriageways are the map's (Verified). Stations of trees, hedges, pots, strings, bays and arrows, the lamp design and the clock's position on the island are Approximate.

## What the photographs do not settle

- The lots west of the white block (about 300 m of both rows): the dashcam shows them too obliquely to read lot by lot.
- How many lantern strings there are and where they are fixed; the trees' exact stations.
- Whether the parking is parallel along the whole street (it is in padungan-02 and -06).

## Left for later

- Parked cars in the bays (`src/play/` is out of bounds for this run), cables, hanging signs, boards.
- The Cat Column junction (padungan-03, -04): paint of the corner blocks, the junction's markings.
- The Great Cat's bed (log edging, low planting), the conifers east of the gate, the gate's inscriptions and swept roof corners.
- A rain tree's crown draws black from directly below (the tree kit's dome normals, older than this change; seen in `pd-06` where a crown hangs over the camera). It now shows on a street the player drives along under the trees: worth fixing in the tree kit for the whole city.
- The far-LOD buildings of the photographed lots keep their generic paint.

## Verification

- Typecheck clean. Unit: 644 / 644 (new `tests/unit/streetfix-padungan.test.ts`, 7 tests: off under node and with `pdfix=0`, median midway between the mapped ways, planting on the median and one chunk each, bays and arrows, the 28 lots and the three-storey block, the clock pillar and its obstacle, mesh normals and budget).
- E2E (Edge, `desktop-1920`): `district`, `icons`, `landmarks`, `m5-padungan`, `which-cat` 17 / 17. Production build: OK.
- Budget: hedges, pots and lanterns 6,998 triangles over four chunks in the existing structure mesh; no new material, texture or draw call.
- Phone A/B (`../perf-phone-3/`, off = `?pdfix=0`): routes C and E unchanged; A and F read 1 to 3 ms higher with the place on, on routes that do not draw it. Not explained; the table is in `../PROGRESS.md`.
