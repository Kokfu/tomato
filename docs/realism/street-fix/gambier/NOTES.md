# Street fix, place 8: Jalan Gambier

Branch `claude/street-fix`. Part of flag `streetfix`. Diagnostic `?gbfix=0` (not a flag) leaves this place out and keeps the rest of the street fix: it is the "before" of this place.
Gap list and scores: `GAPS.md`. Pairs: `pairs/<view>.jpg`, `pairs/pairs.jpg`.
Scope: the Gambier frontage of the mapped block 233689135 (chunk -1_-1), a crossing on the carriageway and a name sign by the river. The river road by the Courthouse (gambier-04 to -07) was surveyed and left.

## What changed

- **The switch** (`src/world/district/gambier.ts`): `gbEnabled()`, off under node, off with `?gbfix=0`. The file also holds every height, paint and the rule for each lot.
- **The row** (`GambierRow.ts`, called by `arch/Shophouse.ts` for the block's nine Gambier wall edges, into the mesh the row was in): per lot two red-brown piers from the pavement to the eave, a beam, a sill, two louvred openings under flat arches with a small window each, a pent roof of clay tile or blue sheet 1.4 m out over the pavement. The five-foot way, its floor, ceiling and shopfronts are the row generator's, unchanged, so collision, shop lights and the mapped shops' boards stay where they were.
- **The lots at the gate** (from the photograph): east of it a yellow board with green ends and two white boards; west of it a white board with a blue tarpaulin, then two lots with the white balustrade. Louvres grey-brown east of the gate, cream west of it.
- **The gate** (`gate` in `GambierRow.ts`): on the lot nearest the mapped crossing (x = -123.5): a white portal 3.3 m wide in front of the five-foot way, a pointed doorway 2.85 m high with a green reveal, a grey panel with a medallion, a slab, a curved board, two finials; a green door on the shopfront line behind.
- **The roof** (`addRowRoof` in `Shophouse.ts`): on the Gambier edges pale green sheet from an eave line 6.1 m up, 0.95 m of overhang with a dark soffit and a fascia board, no party walls through it; a wall closes the step to the taller roof of the block's India Street mouth.
- **Far chunks**: three faces per lot (dark five-foot way, band, louvres), the gate a white face; the same roof.
- **The crossing** (`patchHeroData` in `indiaStreet.ts`): one furniture entry on Jalan Gambier's centre line; the parked cars keep 10 m clear of it like of any mapped crossing.
- **The name sign** (`gambierSign`, into the place's dressing mesh): plinth 9.2 m, three panels, a rail of 25 letters, four shrubs; the plinth has collision.

## Status of what was drawn

| What | Status |
|---|---|
| One building, green roof, piers, louvred arches, pent roofs, boards' colours, balustrade, gate | Verified form (gambier-02) for 24 m around the gate |
| The same form on the rest of the frontage (about 250 m, round the west bend and at the east end) | Approximate: by the rule of the photographed part; no photograph shows it |
| Which lot is the gate | Approximate: the lot nearest the mapped crossing, 5 m lots; the mapped lane (Indian Mosque Lane) meets the road 16 m east of it |
| Bay width | Approximate, known to differ: the real bays are about 3.7 m, the game keeps its 5 m lots |
| Heights (eave 6.1 m, sill 4.4 m, pent roof 2.35 to 3.0 m) | Approximate: read off one photograph |
| The name sign's form | Verified form (gambier-03). Its position: Approximate (the photograph's own is in the river) |

## What the photographs do not settle

- Whether the row west and east of the photographed 24 m looks the same, and where it ends.
- Where the gate stands along the row to better than a lot, and whether the mapped lane opens through it or beside it.
- Where the name sign stands, and what the old market shed's site is today (the photograph is from 2009).

## Left for later

- Nose-in parking on an apron in front of the row; the crossing's hump and tactile strip.
- Lettering on the boards and the gate; loudspeakers; the row's rear.
- The river road by the Courthouse: tents in place of the four houses by Square Tower, the white bank on Main Bazaar's corner, the paved square, the Brooke Memorial (`GAPS.md` 8 to 11).

## Verification

- Typecheck clean. Unit: 663 / 663 (new `tests/unit/streetfix-gambier.test.ts`, 5 tests: off under node and with `gbfix=0`, the gate's lot against the map, the lot rule, the crossing and the obstacles, mesh normals and budget).
- E2E (Edge, `desktop-1920`): `m5-india`, `district`, `landmarks`: see `PROGRESS.md`. Production build: OK.
- Budget (block 233689135): row 4,714 -> 4,854 triangles near (232 -> 370 far), roof 101 -> 127, name sign 510 in the dressing mesh. No new material, texture or draw call.
- Phone A/B: owed. Off arm: `OFFQ=gbfix=0`.
