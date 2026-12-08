# Place 10, the edge of Padang Merdeka: the gap list

Reference: `docs/research/street-photos/02-old-town-core.md` sections 10 and 11; photographs `img/oldtown-khoo-barrack-03` to `-07` and `img/oldtown-padang-merdeka-02`, `-03`, `-06` to `-10` (Mapillary, CC BY-SA 4.0).
Game cameras: `tools/dev/street-fix/pm-views.json`, each at its photograph's position and bearing, 1.3 m eye height. The three Jalan Barrack cameras looking north (kb-04, -05, -06) stand 5.5 m to the left of the photographs' positions, which lie on the lawn beside the mapped carriageway.
Shots: before = `?pmfix=0`, after = the default build, same commit, High (`pairs/`) and Low (`pairs-low/`).

## What the photographs show and the game did not

| # | Gap (before) | Evidence | Fixed? |
|---|---|---|---|
| 1 | The Padang's trees were a plantation of about 160 small round-headed trees. They are a ring of very large rain trees, crowns 25 to 30 m across, reaching over the roads. | khoo-barrack-04, -05, -06; padang-merdeka-06, -07, -10 | Yes: 46 rain trees of 19 to 30 m, placed and sized from the measured canopy. One shape, flatter than the real crowns |
| 2 | On the Padang's side the roads had a paved footpath and a wide open drain. There is a black and white kerb and grass. | khoo-barrack-04, -05, -06; padang-merdeka-07, -10 | Yes, on the three roads next to the lawn |
| 3 | Grey single-arm lamp columns. The Padang's are dark green posts with two arms. | padang-merdeka-07, -10 | Yes (form); their positions are the generator's |
| 4 | No path inside the lawn, no fence with white posts, no hedge or red brick pavement at the bend, no bollards at the north-east crossing. | padang-merdeka-06, -07, -09, -10 | No |
| 5 | Trunks stand two to three metres behind the kerb and lean over the road. | khoo-barrack-05, -06 | No: trunks stand under the measured tops, upright |
| 6 | Jalan Barrack's west side is a glass office block and a generic block. It is a row of low white colonial buildings, a yellow and green two-storey block and a white tower. | khoo-barrack-03 to -07 | Round 3 (2b): the glass block is a white tower with dark window ribbons on a white two-storey podium; the row south of it white colonial (columns, arched windows); the yellow-brown block is the clinic (row 9). See `../padang-buildings/NOTES.md` |
| 7 | Plaza Merdeka is a generic grid block; the real one is a cream and terracotta mall with arched gables. | padang-merdeka-02 | Round 3 (2b): tan shop storeys, cream upper storeys with arched windows, gabled bays; height 25 m; no glass canopy or round middle arch |
| 8 | The General Post Office's colonnade is missing from this side. | padang-merdeka-03 | Round 3 (2b): white, round-arched openings below, hooded windows above, cornices; no portico |
| 9 | The 1960s block with lattice eaves (kb-07) is a generic slab. | khoo-barrack-07 | Round 3 (2b): dark yellow-brown, deep eaves over each storey, a band of lattice slats, green frames |

## Scores, the author's reading (1 = nothing in common, 5 = the same place at a glance)

| View | Before | After | Why |
|---|---|---|---|
| pm-07 (the lawn from Jalan McDougall's end) | 2 | 3 | a big bole and spreading limbs in front, umbrellas across the lawn; no lamp post in view, no path |
| pm-08 | 2 | 3 | an open lawn under wide crowns; the buildings behind are not the photograph's |
| pm-09 | 2 | 2.5 | rain trees; the fence and the cream hotel are missing |
| pm-10 (the bend) | 2.5 | 3.5 | the photograph's silhouette: flat wide crowns on dark forked trunks, a two-arm post |
| kb-04 | 2 | 3 | crowns over the road, the painted kerb, grass; the left side is still the wrong buildings |
| kb-05 | 2 | 3 | the same |
| kb-06 (the avenue) | 2 | 3.5 | the avenue of umbrellas over the road; crowns too flat, trunks upright |
| kb-07 | 2 | 2 | a building view: unchanged |
| pm-06 (north-east corner) | 2 | 3.5 | one great rain tree over the lawn, as in the photograph; no signal furniture |
| pm-02 | 2 | 2 | a building view: unchanged |
| pm-03 | 2 | 2.5 | a rain tree where palms stood; the Post Office is not drawn from here |
| kb-03 | 1.5 | 1.5 | a building view: unchanged |

Mean: **2.0 before, 2.8 after** (the seven views of the Padang itself: 2.1 -> 3.2). No blind round was run for this place.
