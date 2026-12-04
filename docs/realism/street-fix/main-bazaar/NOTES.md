# Street fix, place 1: the Main Bazaar shophouse row

Branch `claude/street-fix`. Flag `streetfix` (on by default in a browser; `?streetfix=0` is the build before).
Gap list and scores: `GAPS.md`. Lot table: `LOT_TABLE.md`. Pairs: `pairs/<view>.jpg` (before | after | photograph), `pairs/pairs.jpg`.

## What changed

- **Lot table from photographs** (`LOT_TABLE` in `src/world/district/mainBazaar.ts`): Nos 26-73, one row per lot, read off the nineteen frontal photographs of 2024-09-26: storeys, wall paint, joinery paint, upper windows floor by floor, top, awning, ground-floor front, board. 28 lots of three storeys, 17 of two, 3 modern blocks of four (Nos 30, 50, 58).
- **Numbering** (`FRONTS_PHOTO`): the lane is between Nos 40 and 41, not 39 and 40. The third block has 33 lots, not 32: Nos 41-71 plus the white two-bay corner block after the pink No 71, counted on as Nos 72-73. Its lots come out 4.64 m wide, the second block's 4.66 m. The row now has 73 lots.
- **Facade builder** (`addUpperPhoto` in `src/world/arch/HeritageRow.ts`): twelve window types (louvred pairs and triples, casement pairs and triples, lattice band, louvre screen, glass wall, lattice screen, recessed balcony, arched pair, sign board), four tops (eave, cornice, parapet, flat roof), six ornaments, four awnings. No new material and no new texture: one unused atlas cell became the casement/lattice tile.
- **Boards**: 22 names read in the photographs hang on their lots. A photographed lot no longer takes the board of a place the map only puts nearby (that removed a 7-Eleven board from No 56). Kelvin Gallery moved from No 32 (its mapped address) to No 68, where its board is photographed.
- **Nos 1-25** (no frontal photograph): still Approximate. The rule now follows the photographed lots: one building per lot, 70 % three storeys, quiet paints, eaves, no invented board, no modern block.
- **Median**: turf between the striped kerbs (`Dressing.ts`), was pink pavers. Shutters: painted brown, green and grey.

## Status of the lots

- Verified (number painted on the lot or from an addressed record, facade photographed): Nos 28, 41, 42, 49, 51, 55, 58, 66.
- Verified form (facade photographed, number counted from a Verified neighbour): the other 40 lots of Nos 26-73.
- Approximate: Nos 1-25.

## Where the research text was wrong (the photograph wins)

- Parking: the text says nose-in. The 2024 photographs show cars parallel to the kerb, as the game has it. Not changed.
- The "99 Elegance" lot (No 38) has three storeys, not two. Nos 62-65 have two.
- Tops: mostly oversailing eaves with a dark soffit, few parapets.
- The east end: the text puts Peanuts Anchovies at "about No 69". It is the corner block after No 71.

## What the photographs do not settle

- Nos 1-25: nothing frontal. The 2018 dashcam frames show the west third from far away only.
- The house numbers of Nos 72-73 (none visible; counted on from 71) and whether the corner block is one address.
- Rear and lane faces of every lot. The lane face of No 40 is in one photograph, at an angle.
- Shop names on lots whose board is unreadable or in Chinese only (left without a board).
- The frontal set is 2024, the street views 2018: paints may differ between the two.

## Left for later

- Street clutter (cables, banners, hanging signs, potted plants, bins), board artwork, the ornate plaster of Nos 32 and 45 (drawn as flat panels and roundels).
- The side face of the corner block on the side street (mainbazaar-20, -21: green awnings, tile dado) is still the generic wall.

## Verification

- `npm run typecheck`: clean. `npm test`: 627 pass, 0 fail (617 before; 10 new in `tests/unit/streetfix.test.ts`). The V8.6 hash pins hold with the flag off.
- e2e (Edge, `PUBLIC_PORT=5174`, desktop-1920): `district`, `m5-waterfront`, `m5-carpenter`: 6 of 6 pass (the walk of the whole street, both five-foot ways end to end, parked cars / piers / shopfronts block, pinned boards).
- `npx vite build`: builds.
- Triangles of the row's chunks, buildings only (unit test, flag off -> on): `0_-1` 59,869 -> 54,893 (-8.3 %), `1_0` 57,912 -> 54,314 (-6.2 %). Fewer, because most lots lose their open shutter leaves. No new mesh, material or texture.
- Phone (Huawei, Low, routes A, C, E, F, on / off / off / on): no measurable change; the table is in `../PROGRESS.md`, raw files in `../perf-phone-1/`.
