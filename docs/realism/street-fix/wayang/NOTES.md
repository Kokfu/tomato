# Street fix, place 6: Lebuh Wayang (Theatre Street)

Branch `claude/street-fix`. Part of flag `streetfix`. Diagnostic `?wyfix=0` (not a flag) leaves this place out and keeps the rest of the street fix: it is the "before" of this place.
Gap list, where each photograph was placed, and scores: `GAPS.md`. Pairs: `pairs/<view>.jpg`, `pairs/pairs.jpg`.
Scope: the street from Main Bazaar up to the Hong San Si Temple (chunk 1_0): the opera stage opposite the temple and the west row north of Jalan Ewe Hai. The road, the east row and the temple are not changed.

## What changed

- **Data** (`src/world/district/wayang.ts`, no three.js): which mapped block is the stage and which wall is its front, the stage's dimensions, the row's building and edge, the switch.
- **The stage** (`WayangMesh.ts`, into the district's dressing mesh, hooked in `Dressing.ts`): on the street end of block 233691127 a single-storey hall, open to the road: timber posts, a cream back wall with two red scrolls and a gold board, tables and stools, a teal awning over the pavement, a green tiled roof in two pitches with ribs, a red eave edge, upturned corners and a ridge with two dragons and a pearl. Beside it a black tent on poles, five potted shrubs and a string of nine lanterns to a pole. The rest of the mapped block is a plain shed under a zinc roof.
- **The generic row is left out near** (`BuildingBuilder.ts`, `wyReplaces`): at high detail the block's three shop lots are not drawn; far away the block is still the generic building, and its collision is unchanged (a solid block with a walkable strip along the street wall, which is the stage's open front).
- **The west row** (`WY_FRONTS` in `mainBazaar.ts`, through `sideFront`): six lots on the 31 m wall, south to north, from wayang-02. Like the Ewe Hai rows they stand at the street level of their own front (`sideDatum`).

## Lot table (block 1380299000, edge 1, lot 0 at the Ewe Hai corner)

| Lots | What | Status |
|---|---|---|
| 0-1 | one building: flat top, a band of glass louvres, a concrete canopy, roller doors; yellow | Verified form (wayang-02); paint from ewe-hai-04 (2024; pink in 2015) |
| 2 | black, one glazed band, timber doors | Verified form (wayang-02) |
| 3 | salmon, two dark casements, roller door | Verified form (wayang-02) |
| 4 | narrow white lot with a balcony | Verified form (wayang-02) |
| 5 | brown, three storeys, casements, a dark lean-to | Verified form (wayang-02) |

Which mapped lot is which is Approximate (six equal lots; the real ones differ in width). The stage: position Approximate (see `GAPS.md`), form Verified form (wayang-01, ewe-hai-04, -08), plan, heights and the shed behind Approximate.

## What the photographs do not settle

- Whether the stage stands exactly on the block's street end, how deep it is and what the rest of that block is.
- The row's paints today (the photograph is from 2015; one lot is known to have been repainted).
- The east row, the street's markings, the temple's forecourt.

## Left for later

- The car park behind the stage is a windowed tower block in the game; it is an open-deck car park (white with green edges in 2024). Needs a car-park building in the generator.
- No collision for the tent's poles, the pots and the lantern pole. The far-LOD block is still the generic two-storey row.
- The map's board "Old Bazaar Cafe" still hangs on the block's street wall: it sits on the stage's front beam, half behind the awning.
- Boards of the row, bins, cones, bicycles, cafe people. Yang Choon Tai on Carpenter Street (wayang-03, -04) was surveyed and left.

## Verification

- Typecheck clean. Unit: 653 / 653 (new `tests/unit/streetfix-wayang.test.ts`, 4 tests: off under node and with `wyfix=0`, the six lots, the stage's frame against the temple and the road, mesh normals and budget).
- E2E (Edge, `desktop-1920`): `district`, `landmarks`, `m5-carpenter`, `m5-waterfront` 12 / 12. Production build: OK.
- Budget: buildings of chunk 1_0 54,108 -> 51,266 triangles (-5.3 %: three shop lots are gone and five lots lost a storey); the stage is 1,171 triangles in the existing dressing mesh. No new material, texture or draw call.
- Phone A/B: owed. Another session was benching the phone when this place closed (`phone-ab.sh` of a `pr-ab1` build). Off arm for it: `OFFQ=wyfix=0`.
