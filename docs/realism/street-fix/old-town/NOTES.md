# Street fix, place 3: old town core, Ewe Hai Street

Branch `claude/street-fix`. Part of flag `streetfix`. Diagnostic `?ehfix=0` (not a flag) leaves this place out and keeps the rest of the street fix: it is the "before" of this place.
Gap list and scores: `GAPS.md`. Pairs: `pairs/<view>.jpg`, `pairs/pairs.jpg`.
Scope: Ewe Hai Street only. The other old town streets (Carpenter, China, Bishopsgate, Wayang, India) were not looked at.

## What changed

- **Centre line and width** (`src/world/district/eweHai.ts`, applied in `worker/chunkData.ts` at load, chunk 1_0, OSM way 196054158). The mapped line runs 2.4 m from the north wall and 6.5 m from the south wall. `EH_LINE` runs midway between the two wall lines (8.6 m apart at the west, 9.0 m at the kink); the carriageway is 7.4 m. The chunk file is not changed.
- **Paint** (`EweHaiPaint.ts`, into the chunk's road-marking mesh): bay dividers and corner ticks on both kerbs, three eastbound arrows, the yellow box at the west mouth.
- **Lanterns and temple** (`EweHaiMesh.ts`, into the district's dressing mesh): six strings of 13 red lanterns; the temple on footprint way 269780570 (the generic building stays for far chunks and for collision).
- **Both rows are heritage rows now** (`SIDE_ROWS`, `SIDE_FRONTS` in `mainBazaar.ts`): the south block (way 236495481) was outside the 85 m district band and drew the generic row.
- **Per-lot level** (`sideDatum` in `arch/HeritageRow.ts`): facade, roof and fascia of a side row stand at the terrain level of each lot's own front; lots of one building share a level when they differ by 0.8 m or less. Main Bazaar itself is unchanged (it has no `SIDE_FRONTS` entry).
- New lot field `pier`: paint of the ground five-foot-way pillars.

## Lot table (edge:lot, west to east unless said)

| Lots | What | Status |
|---|---|---|
| north 236495782, edge 1 lots 0-1, edge 2 lots 0-6, edge 0 lots 2-5 | cream block, teal casements, grey pilasters, pillars orange / pink in turn | Verified form (ewe-hai-06, -07); bay count Approximate |
| north edge 2 lot 7 | pale green, zinc awning | Verified form (ewe-hai-06) |
| north edge 2 lots 16-18 | grey with casements; white with a window band; cream under a dark canvas awning | Verified form (ewe-hai-05); which lot is which Approximate |
| north edge 2 lots 8-15, 19-20 | heritage rule, two storeys | Approximate |
| way 1380299000 edge 0 (6 lots) | yellow, grey shutters, one building | Verified form (ewe-hai-04) |
| south 236495481 edge 5 lots 19-20 (west end) | white, terracotta louvres, roller doors | Verified form (ewe-hai-06) |
| south edge 5 lot 18 | grey, balcony | Verified form (ewe-hai-06) |
| south edge 5 lots 0-17, edge 3 | heritage rule | Approximate |
| temple way 269780570 | red walls, green eave, tile roof, gold ridge | position Verified (map), form Verified form (ewe-hai-04, -08), massing Approximate |

Wall lines and lot depths are the map's (Verified). Carriageway width, bay length, arrow and lantern stations are Approximate.

## What the photographs do not settle

- The middle of both rows lot by lot, and the south row's five-foot way (ewe-hai-09 is one bay).
- The temple's plan: front hall, court and the roof ornament are not built.
- Where the lantern strings are fixed, and how many.

## Left for later

- Parked cars in the bays (`src/play/` is out of bounds for this run), cables, boards, cafe furniture, the south-kerb trees.
- The road's continuous white edge line is still drawn inside the bays. The far-LOD temple is the generic cream building.
- Traffic follows the mapped centre line still (`drive-graph.json` is shared with the jobs' routing and was left alone): cars drive 2.3 m north of the new centre.
- The dark timber house at the west mouth. Pillar murals (flat colour now).
- Black party-wall faces on heritage roofs seen from above are older than this change (also in `before/`).

## Verification

- Typecheck clean. Unit: 637 / 637 (new `tests/unit/streetfix-ewehai.test.ts`: off under node and with `ehfix=0`, centre line midway and clear of both walls, lot plans, paint on the ribbon, mesh with normals, per-lot levels within 0.6 m of the street where the block's one level was up to 2.5 m off).
- E2E (Edge, `desktop-1920`): `district`, `m5-waterfront`, `landmarks` 11 / 11. Production build: OK.
- Budget: buildings of chunk 1_0 50,894 -> 54,108 triangles (+6.3 %, budget +12 %); lanterns and temple 1,846 triangles in the existing dressing mesh; paint in the existing marks mesh. No new material, texture or draw call.
- Phone A/B (`../perf-phone-2/`, off = `?ehfix=0`): no measurable change; the table is in `../PROGRESS.md`.
