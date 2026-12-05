# Street fix, place 7: India Street

Branch `claude/street-fix`. Part of flag `streetfix`. Diagnostic `?infix=0` (not a flag) leaves this place out and keeps the rest of the street fix: it is the "before" of this place.
Gap list and scores: `GAPS.md`. Pairs: `pairs/<view>.jpg`, `pairs/pairs.jpg`.
Scope: the mall's canopy, its west mouth and three lots of the south row (chunk -1_-1), and one fix in the High preset's post-processing that the survey found. The rows, the floor, the stalls and the lanes are not changed.

## What changed

- **The switch** (`streetfix.ts`): `indiaFixEnabled()`, off under node, off with `?infix=0`.
- **Black faces at High** (`src/v5/pipeline.ts`): the ambient-occlusion pass draws the scene's normals with its own material. A face that is shown although its stored normal points away from the camera (the canopy's cloth from below, India Street's boxes, a gable on Lebuh Wayang) was read as fully occluded and came out black. That material now turns a normal that faces away by more than about 12 degrees towards the camera. On nine Lebuh Wayang views 0.0 to 1.9 % of the pixels got clearly brighter (the black gable, undersides) and 0.0 to 0.4 % clearly darker (people and cars that moved).
- **The canopy** (`IndiaStreetMesh.ts` `canopy`, into the mesh it was in): a flat deck 0.9 m above the old eaves, hexagon panes in seven columns (the two at the edges cut in half), pale green with 18 % yellow, green or dark panes, a white sheet 7 cm above them as the frame. It starts 30 m west of the north row's end, passes over the gateway and rises 0.4 m per metre over its last 9 m. Four lower boughs on every column.
- **Two more columns** (`indiaStreet.ts` `indiaPosts`): at 3 m and 15 m west of the north row's end, with collision like the others.
- **The gateway** (`gateway`, into the structure mesh): 19 m west of the north row's end, between the corner of the north mouth and the south row. Piers 5.3 m, beam top 6.05 m, ridge 6.9 m, span 13.7 m between the pier centres. The piers have collision.
- **The Rock Shop** (`ROCK_SHOP`, through `heroLotStyle`): the lot that carries the mapped shop's board is blue, the lot east of it grey, the lot west of it orange.

## Status of what was drawn

| What | Status |
|---|---|
| Hexagon panes, their colours, the white frame | Verified form (india-02..05). Pane size, which pane has which colour: Approximate |
| The canopy past the gateway and its raised lip | Verified form (india-04, market-08). Length and height of the lip: Approximate |
| The gateway's parts and colours | Verified form (india-04). Its station, span and heights: Approximate (read from two photographs and the map) |
| The Rock Shop's lot and its neighbours | Paint Verified form (india-02, -03). Which lot of the row it is: from the mapped shop (OSM node 7092437991), Approximate |

## What the photographs do not settle

- Where exactly the gateway stands: the photograph's computed position is a few metres off, and the mapped mouth is a skewed quadrilateral.
- How far the canopy reaches over Jalan Market and whether a column stands outside the gate (market-08 suggests one; it would stand in the carriageway of the game's road, so it is not drawn).
- The east end of the canopy (no photograph looks at it).

## Left for later

- The script "India Street Pedestrian Mall" in the arch; the board's lettering is three bars.
- The floor's pattern; Lorong Ban Hock's stalls and sign; The Rock Shop's full-width fascia and the corrugated cladding of its neighbour.
- From above the canopy is the plain white frame sheet (the panes face down). Nobody walks up there; an air view shows it.
- `box` and `quad` in `IndiaStreetMesh.ts` wind their faces against their normals; the structure mesh is double sided, so the lighting of those faces is the back face's. Not changed (the kit is shared with other M5 places).

## Verification

- Typecheck clean. Unit: 658 / 658 (new `tests/unit/streetfix-india.test.ts`, 5 tests: off under node and with `infix=0`, columns and gate against the map, the three lots, the board's lot and the obstacles, mesh normals and budget).
- E2E (Edge, `desktop-1920`): `m5-india`, `district`, `landmarks` 11 / 11. Production build: OK.
- Budget (chunk -1_-1, High): canopy 880 -> 5,256 triangles in the lane-marking mesh (2,072 at the Low preset), structure 7,814 -> 8,566. No new material, texture or draw call.
- Phone A/B: owed. Another session's `drive-bench` held the phone when this place closed. Off arm: `OFFQ=infix=0` (Low has no ambient occlusion, so it measures the canopy and the gateway only).
