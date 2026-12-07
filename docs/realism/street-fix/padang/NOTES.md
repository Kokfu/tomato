# Street fix round 2, place 10: the edge of Padang Merdeka

Branch `claude/street-fix-2`. Part of flag `streetfix`. Diagnostic `?pmfix=0` (not a flag) leaves this place out and keeps the rest of the street fix: it is the "before" of this place.
Gap list and scores: `GAPS.md`. Sheets (before | after | photograph): `pairs/` (High), `pairs-low/` (Low).
Scope: the Padang's own trees, kerbs and lamps on Jalan Barrack, Jalan Tun Abang Haji Openg and the road along its north side. The buildings round it were surveyed and left (`GAPS.md`).

## What changed

- **The switch and the rules** (`src/world/district/padang.ts`, no three.js): `pmEnabled()`, off under node and with `?pmfix=0`. The file holds the Padang's box, the lawn's mapped outline and the three rules below.
- **The ring of rain trees** (`padangRainTrees`, called by `canopySites` in `VegetationBuilder.ts`): inside the box, the tallest measured crown tops (11 m or more) become rain trees, tallest first; each takes in every measured top within 13 m (they are the lobes of its own crown) and the lower tops within 16 m (they stand under it), and is drawn as wide as what it took in, 9.5 to 15 m of radius. 46 rain trees stand for 163 measured tops; 7 low tops stay as they were. The whole stored list is read, so Low, Medium, High and the far chunk draw the same giants. The trees are the `trees` package's rain tree (with `?trees=0`, the old one at that size).
- **The Padang's kerb** (`padangVerge`, a new layout in `StreetEdges.ts`): where a main road's kerb lies within 7.5 m of the lawn's outline, the edge is a kerb painted in black and white blocks and grass behind it back to the lawn (`padangVergeWidth`, a strip in the road builder's lowest layer): no paved footpath along the kerb, no open drain. The far kerbs of the same roads (10.6 m and more from the outline) keep the generator's layout. On Low the kerb is plain, as every painted kerb is there.
- **The lamps** (`padangLamp`, `StreetFurniture.ts`): a generated lamp within 16 m of the lawn is a dark green post 8.6 m high with two arms; one pool of light, as the column it replaces.
- **Tools**: `pm-survey.mts` (what the chunks hold), `pm-views.mts` -> `pm-views.json` (13 cameras), `pm-photo-map.json`, `pm-trees-probe.mts` (the rule's trees chunk by chunk).

## Status of what was drawn

| What | Status |
|---|---|
| That the Padang is an open lawn ringed by very large rain trees whose crowns reach over the roads | Verified (oldtown-khoo-barrack-04, -05, -06; oldtown-padang-merdeka-06, -07, -09, -10) |
| Where crowns stand and how high they are | Verified by the canopy height map (Meta / WRI, 2019 imagery) |
| Which measured tops are one tree, where its trunk stands (under its highest top), its spread | Approximate: the rule's reading of the height map. The photographs show trunks two to three metres behind the kerb; the game's stand where the highest top was measured, up to 10 m in |
| The tree's form | The one rain tree of the kit, scaled: every giant is the same shape, and flatter than the photographs' (a crown 30 m across is drawn about 5 m deep) |
| Black and white kerb with grass behind it on the Padang's side | Verified (khoo-barrack-04, -05, -06; padang-merdeka-07, -10) |
| The lawn's outline | Verified (OpenStreetMap). The grass strip's colour: Approximate, a little apart from the lawn's |
| Dark green two-arm lamp posts | Verified form (padang-merdeka-07, -10). Which posts are of that kind, their height: Approximate |

## What it costs

Low preset (desktop, 1024 x 768, `?pmfix=0` -> default), thousand triangles drawn and draw calls:

| View | Triangles before | after | change | Draw calls |
|---|---|---|---|---|
| pm-07 | 174.2 | 181.9 | +4.4 % | 101 -> 101 |
| pm-08 | 206.9 | 211.6 | +2.3 % | 129 -> 129 |
| pm-10 | 188.4 | 196.1 | +4.1 % | 110 -> 110 |
| kb-04 | 436.3 | 441.1 | +1.1 % | 159 -> 159 |
| kb-05 | 635.5 | 643.1 | +1.2 % | 192 -> 192 |
| kb-06 | 652.9 | 661.0 | +1.2 % | 210 -> 210 |
| pm-06 | 164.3 | 173.8 | +5.8 % | 95 -> 94 |
| pm-air | 526.7 | 537.2 | +2.0 % | 181 -> 181 |

No new draw call, material or texture. The rise is the rain tree's 666 triangles against the 140 to 160 of each round tree it stands for, and that Low now draws every giant (it drew a share of the measured tops).
High preset: inside the run-to-run noise in ten of thirteen views; lower in three (pm-06 1,649 -> 1,253 thousand, pm-03 2,540 -> 2,163, pm-10 1,225 -> 947), where 46 trees are drawn in the shadow and occlusion passes in place of 163.

## Left for later

- A second and third rain-tree shape, deeper crowns and leaning trunks for the giants; trunks moved to the verge.
- The path that runs inside the lawn parallel to the kerb (padang-merdeka-07, khoo-barrack-06) and the paths across it.
- The fence with white posts along Jalan McDougall's far side (padang-merdeka-09), the red brick pavement and the hedge at the bend (padang-merdeka-10), the bollards and crossing at the north-east corner (padang-merdeka-06).
- Jalan McDougall's own kerbs (not next to the lawn: they keep the generator's layout).
- The buildings (`GAPS.md` 6 to 9).
