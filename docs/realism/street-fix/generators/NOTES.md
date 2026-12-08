# Street fix, place 5: the west, the north bank and the south (generator fixes)

Branch `claude/street-fix`. Two new flags, one per fix, both on by default in a browser and off under node: `shoprows` (`?shoprows=0`) and `bwkerb` (`?bwkerb=0`); `docs/FLAGS.md`. The "before" of the pairs is the build before either.
Gap list and scores: `GAPS.md`. Pairs: `pairs/<view>.jpg`, `pairs/pairs.jpg`.
These places are generator-made, so nothing here is built by hand: the two differences that cover the most city were fixed in the generators. They change every part of the city, not only the west and south.

## What changed

- **`shoprows`: shop rows lot by lot, city-wide** (`BuildingBuilder.ts`, `arch/frontageRow.ts`, `arch/TypedBuilding.ts`). A generic shophouse block was one box with one paint (the brick-red and brown slabs of Jalan Satok and Penrissen). MAP-REALISM-03 phase 2 already drew a block's street walls lot by lot, but only inside one experiment rectangle in Padungan. Now every block of type shophouse is drawn that way in near chunks: one paint per 5 m lot, a stepped parapet, a pilaster band on every lot line, a canopy with a fascia per lot where the street leaves room.
  - Paints (`SHOP_PAINT`): cream and white most often, pastel yellow, green and blue, a few saturated yellow, pink, red, green, teal and orange lots, as in west-satok-east-02, south-penrissen-01, south-zaidi-adruce-01.
  - The far rule (`FRONTAGE.farReach`, 26 m; the phase-2 rule is 14 m): a row behind its own parking forecourt still faces the street; a bridge approach counts as a street; a wall the map puts on a lane is painted but gets no canopy (the Satok row of west-satok-east-02 is a machine-detected footprint lying on a mapped service lane).
  - Cost: city-wide the pilaster is one flat band (2 triangles) instead of the phase-2 box (10). Far chunks, footprints, collision and the walk and drive graphs are untouched.
- **`bwkerb`: painted kerbs on main roads** (`StreetEdges.ts`). The kerb stone of trunk, primary and secondary roads is white with black blocks, 1.2 m every 2.4 m, the same blocks the medians already had. Not on the Low preset (as the medians' blocks) until round 3 (`../bwkerb-low/NOTES.md`: now on Low too, blocks in near chunks only); tertiary and smaller roads keep the plain kerb.

## Numbers

- 7,310 shophouse blocks in the 1,316 chunks; 7,197 get at least one street wall, 70,664 lots in all; the densest chunk (-4_3, Satok) has 485 lots (`tools/dev/street-fix/p5-survey.mts --count`).
- Building triangles of a near chunk, off -> on: -4_2 (Satok) 2,970 -> 8,634; -4_3 3,302 -> 9,172; -5_21 (Penrissen) 1,935 -> 4,627. That is the generic-building mesh alone, which is small; the whole of a near chunk (roads, kerbs, trees, furniture, life) was not totalled, so the brief's "+12 % of the place's chunks" is not shown either way. No new mesh, material, texture or draw call.
- Phone A/B (`../perf-phone-4/`, off = `?shoprows=0&bwkerb=0`): no measurable change on routes A, C, E, F, but those routes pass few shop blocks (the same triangle counts in both arms) and the kerb is not drawn on Low: the dense shop districts are not measured on the phone. Table in `../PROGRESS.md`.
- Painted kerbs: 4 triangles a block; chunk 0_0 (old town) gains 228 triangles in all from both fixes (the pin of `tests/unit/c1-flag.test.ts`).

## What the photographs do not settle

- Which lot of which row has which paint: the paints are drawn from the photographed palette by a hash, not read lot by lot.
- Lot widths (5 m rule), parapet steps, canopy depths.
- Whether every main road's kerb is painted: the photographs show it at the road edge on Jalan Satok and the Petra Jaya roads; for the south the research names medians and islands only, so the painted road-edge kerbs there are inferred.

## Left for later (seen in the same photographs)

- Signboard bands with real boards, corner name signs, LED screens; glazed stair bays and the orange or teal stripes of the Tabuan and Penrissen rows.
- Parking bays in front of the rows and the cars in them (`src/play/` is out of bounds for parked cars).
- Kampung lanes of the north bank: no kerb, no drain, wires on poles (the generator still gives them the small drain).
- Planted medians with hedges and shrubs on Jalan Satok and Jalan Tun Abdul Rahman; royal palm avenues in Petra Jaya.
- Tabuan Tranquility (south-tabuan-tranquility-01..03) lies outside the built world: there is nothing to compare.
- The painted kerb was not drawn on the Low preset, so the phone did not show it (round 3 draws it there: `../bwkerb-low/NOTES.md`).
