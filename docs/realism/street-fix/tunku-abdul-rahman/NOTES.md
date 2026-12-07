# Street fix round 2, place 13: Jalan Tunku Abdul Rahman's hotel side and the Tua Pek Kong temple's wall

Branch `claude/street-fix-2`. Part of flag `streetfix`. Diagnostic `?tafix=0` (not a flag) leaves this place out and keeps the rest of the street fix: it is the "before" of this place.
Gap list and scores: `GAPS.md`. Sheets (before | after | photograph): `pairs/` (High), `pairs-low/` (Low).
Scope: the south side of Jalan Tunku Abdul Rahman from the junction with Jalan Temple and Main Bazaar to Jalan Borneo, about 250 m (chunks 1_0 and 2_0), the survey's second item (`../east-survey/SURVEY.md`), and the wall round the temple at the junction. Stations below are metres along the mapped carriageway (way 68330050) from its west end (`TA_LINE`); offsets are positive towards the hotel.

**The temple's name.** The research file (`docs/research/street-photos/03-padungan-east.md` section 3) and the survey call the temple "Hong San Si". The temple mapped at this junction (way 269781302) is the Tua Pek Kong, which the game already had as a landmark model (`src/world/landmarks/tuaPekKong.ts`); Hong San Si stands at the top of Lebuh Wayang. Photographs -04 and -05 are of the Tua Pek Kong's wall, and the wall was added to that model.

## What changed

- **The switch and the rules** (`src/world/district/tunkuAbdulRahman.ts`, no three.js): `taEnabled()`, off under node and with `?tafix=0`. The file holds the street's line, the footpath's span, the rail, the hedge, the posts, the palms, the temple's terrace and wall, and the tower's blocks.
- **The paver footpath** (`taPaver`, read by `StreetEdges.ts`): between stations 3 and 251 the south kerb is a new layout of the street-edge generator, used only here: a kerb in black and white blocks, 3 m of red-brown pavers in the chunk's paving layer, a plain back edge, no drain. Where 3 m does not fit it falls back to the generator's narrower layouts.
- **The guard rail** (`taRails`, drawn by `TunkuAbdulRahmanMesh.ts` into the chunk's structure mesh): 0.42 m behind the kerb from station 69 to 245, groups of three panels of 2.2 m with 1.3 m between groups, open at station 220 (the path to the tower's door), and one group at station 24 by the junction's crossing. Each panel: a post with a knob, three rails, seven upright bars. Near chunks only.
- **The hedge** (`taHedges`): a clipped block 1.2 m wide and 0.85 m high behind the footpath from station 71 to 243 in pieces of 4 m that follow the line, open at the door path. Near chunks only.
- **Posts with a solar panel** (`taSolarPosts`): six slim posts of 4.7 m at the footpath's back edge with a tilted panel and a small lamp head. Near chunks only.
- **Palms** (`taPalms`, read by `VegetationBuilder.ts`): ten palms of 14 to 17 m on the lawn by the tower's east end and beside its door.
- **The tower** (`TA_TOWER`, `buildTower`): the hotel's footprint (way 353439661) was one grey slab 15 m high. Above that slab now stands a white tower in two blocks, each 17 m deep behind one of the footprint's two street edges: 15 storeys of 3.2 m over a 9 m podium (57 m), a dark recess with a floor slab and a parapet to every storey, fins between bays in the near chunk, a plain stair core 5.5 m wide with a column of windows at the east block's east end, a white band over the podium's glazing, a roof parapet and a plant room. Drawn at every detail level (about 570 triangles far, 6,000 near).
- **The temple's terrace and wall** (`TA_TEMPLE`, `taWall`, `templeWall` in `tuaPekKong.ts`): the temple's floor is 2.4 m above the street (it was 1.0 m). The terrace is the mapped plot widened by 0.5 m with its north corner rounded to a 4.5 m radius. The wall faces the terrace's north-east side, the round corner and the junction end (about 45 m) and ends at a pillar by the plot's west corner: a red base 1.15 m high with a darker course, a band of relief on a blue ground (white wave crests along its foot, clouds, six dragons in gold and green), a coping, a grey stone balustrade of posts and panels, and ten pennants on leaning poles. A stair of eight steps between cream side walls on the plot's south-west side; a cream parapet on that side.
- **Brick paving** (`taBrickReach`): the ground between the wall's foot and the footpath, and for 9.6 m beyond the wall's west end back to the stair, is red brick in the chunk's paving layer.
- **Tools**: `ta-views.mts` -> `ta-views.json` (14 cameras), `ta-photo-map.json`.

## Status of what was drawn

| What | Status |
|---|---|
| The carriageway's line and width, the temple's plot, the hotel's footprint, the footway that reaches the plot's south-west side | Verified (OpenStreetMap), unchanged |
| Red-brown pavers behind a kerb in black and white blocks on the hotel side, no open drain | Verified (-02, -03, -06, -09). The 3 m width, the pavers' colour, where the paving begins and ends: Approximate |
| A galvanised guard rail in panels at the kerb, with gaps | Verified form (-02, -03, -06, -09). Panel length, how many to a group, the gaps' places: Approximate (by rule) |
| A clipped hedge behind the footpath, lawn behind it | Verified (-02, -03, -06, -09). Its width, height and ends: Approximate |
| Slim posts with a solar panel | Verified form (-03, -06, -09). Their number and spacing: Approximate (by rule) |
| Tall palms on the hotel's lawn | Verified (-02, -06). Each position and height: Approximate (by rule) |
| A tall white slab with a balcony to every storey over a podium, a plain stair core with a window column at its east end | Verified form (-02, -03, -06, -09). 15 storeys, 3.2 m each, the 9 m podium (counted and read off -03 and -06), the two blocks' place and 17 m depth on the footprint: Approximate. The tower's back and its roof: Inferred |
| The temple stands above the street behind a wall with a red base, a blue relief band with dragons, a grey balustrade and pennants; the wall turns a round corner and ends short of the plot's west end | Verified form (-04, -05). The terrace's 2.4 m height, the base's and band's heights, the corner's radius, the wall's exact ends: Approximate. The relief's design (six dragons, waves, clouds): by rule, not a copy |
| Red brick paving in front of the wall, a short guard rail by the crossing | Verified form (-04, -05). Its extent: Approximate |
| The stair to the terrace and the parapet on the south-west side | Inferred: no photograph shows that side; the mapped footway arrives there |

## Not done, and why

- The temple itself: its halls, the pagoda roof, green tiles and ridge figures, the conifers beside it (-04, -05). The model is the earlier approximate one, raised onto the new terrace.
- The hotel's podium and porch: still the generator's grey slab below the tower; the lawn does not rise towards it as in -06, and the generator's round trees still stand on the lawn.
- The yellow edge line along the kerb (-02, -06): the generator paints white.
- The staggered rhythm of the real balconies; the tower's sign.
- Lamp columns with festival ornaments (-01, -02, -03); the rain trees and parked cars north of the carriageway (-03).
- Jalan Borneo's footpath, the gold-brown hotel and its pavilion, the mall's podium, the car park's terraces and mural (-01, -07, -08): outside this place; they stay on the sheet at 1.5.
- Black and white kerbs on the Low preset (the generator paints none there).

## Budgets

Low preset, triangles drawn, before -> after (thousand), same cameras:

| View | Before | After | Change |
|---|---|---|---|
| ta-01 | 117.2 | 124.2 | +5.9 % |
| ta-02 | 115.4 | 122.3 | +6.0 % |
| ta-03 | 114.6 | 121.5 | +6.1 % |
| ta-04 | 171.2 | 179.6 | +4.9 % |
| ta-05 | 227.9 | 236.3 | +3.7 % |
| ta-06 | 106.3 | 113.3 | +6.5 % |
| ta-07 | 107.8 | 114.8 | +6.5 % |
| ta-08 | 177.6 | 184.7 | +4.0 % |
| ta-09 | 651.3 | 660.5 | +1.4 % |
| ta-wall-air | 237.7 | 247.0 | +3.9 % |
| ta-path-air | 109.8 | 120.0 | +9.2 % |
| ta-tower | 114.1 | 123.5 | +8.2 % |
| ta-tower-air | 121.3 | 128.3 | +5.7 % |

Draw calls on Low: the same in every view (one view +1). No new mesh, material or texture: everything goes into the chunks' structure mesh and paving layer, the landmark's own mesh and the tree meshes. The place's own street meshes: about 6,300 triangles over two chunks, of which the tower is 6,000 near and 570 far (the unit test pins the total to 4,000 to 10,000 and the far tower to 250 to 900). High: 0.8 to 2.5 million triangles in both arms, inside the run-to-run spread of the chunk streaming.

## Verify

See `../PROGRESS.md`, section 13.
