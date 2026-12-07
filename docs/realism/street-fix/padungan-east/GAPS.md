# Place 12, Jalan Padungan east of the gate (the dual carriageway): the gap list

Reference: `docs/research/street-photos/03-padungan-east.md` section 2; photographs `img/east-padungan-07` to `-16` (2019-07-08 and -09, Mapillary dashcam, addx, CC BY-SA 4.0), one drive along the street.
Game cameras: `tools/dev/street-fix/pe-views.json` (written by `pe-views.mts` from the survey's `east-views.json`). Each stands at the photograph's own position unless that lies more than 1.5 m off every mapped carriageway; then it was moved onto the nearest one (pe-07 by 9.7 m, pe-15 by 11.1 m, the others by under 4 m). pe-13 and pe-14 were taken on Jalan Datuk Abang Abdul Rahim, the road that carries on east where Jalan Padungan turns south: outside this place, kept on the sheet for the record. Six more views have no photograph (the footbridge, the shelter, the median, two from the air).
Shots: before = `?pefix=0`, after = the default build, same commit, High (`pairs/`) and Low (`pairs-low/`).

## What the photographs show and the game did not

| # | Gap (before) | Evidence | Fixed? |
|---|---|---|---|
| 1 | North of the eastbound carriageway the game had a wide paved footpath with an open drain and lamp columns along the kerb. There is a painted kerb, then grass with the trees standing in it; no column on that side. | -08 .. -11, -15 | Yes: a black and white kerb, 3.2 m of grass, then the open ground; the columns are gone |
| 2 | A few middling rain trees on the strip. The photographs have very large rain trees right behind the kerb, their limbs over the whole carriageway. | -08, -09, -11, -15 | Yes: 12 rain trees of 8.5 to 12.5 m radius from the measured crown tops, two more by the footbridge where the height map has none. One tree shape, scaled |
| 3 | No palms on the strip. Clumps of feathery palms stand between the rain trees and by the bus shelter. | -08, -09, -10 | Partly: eight clumps of three palms. They are the kit's single-stem palm, not the photographs' bushy many-stemmed one |
| 4 | The median was bare grass with twin-arm columns down its middle. It is a clipped hedge along the kerb with gaps, and behind it bushy palms, dark red cordylines, round bushes, tall columnar trees. | -08 .. -11, -16 | Yes (form). Where each plant stands is by rule; the plants are coarse |
| 5 | Lamp columns: twin-arm ones in the median's middle, single ones on all four kerbs. Only the median's two edges carry columns, each with a pair of banners. | -08 .. -11, -16 | Yes: 19 twin-arm and 19 outer-kerb columns are not drawn; the 21 at the median's edges carry two banners. The banners are plain colour fields |
| 6 | The footbridge was a bare ramp up to a point and down again. It is a level covered deck on buff-yellow piers, with planters along its edge and a stair down along the road. | -11, -12 | Yes: deck, roof on steel posts, three piers with flared heads, planters, a stair at each end, and you can walk over it. The south stair is inferred |
| 7 | The bus shelter was the generic blue flat-roofed one on the paved footpath. It has a pale curved roof and stands on a pad in the grass, a narrow footpath leading to it. | -08, -10 | Yes: curved roof (stepped slabs), a paved pad, a 1.5 m footpath through the strip |
| 8 | Black and white kerbs on both sides. | all | The north kerb: yes. The median's kerb was painted already. On the Low preset neither is painted |
| 9 | The Shell station and its sign, the white three-storey block beside it. | -12 | No: no footprint is mapped for the station (the block is a generic shophouse row) |
| 10 | West of the footbridge the median is plain grass behind its kerb; the planting begins near the bridge. | -12 | Yes: the hedge and planting start 60 m before the bridge |
| 11 | The white seven-storey block with dark window bands, its flags and the steel fence behind the verge. | -07, -15 | No: the block is the generator's; no fence |
| 12 | The stadium side: a fence of brick piers and railings with globe lights, floodlight masts, white marquees, a group of tall columnar trees. | -16 | No |
| 13 | The glass towers and the row of royal palms at the far east. | -13, -14 | The palms were drawn by the trees package; the towers are generic blocks. Outside this place |
| 14 | Direction signs (blue, at the kerb), advertising boards on the median. | -07, -08, -15 | No |
| 15 | Parked and moving cars fill every photograph. | all | No (`src/play/`) |

## Scores, the author's reading (1 = nothing in common, 5 = the same place at a glance)

| View | Before | After | Why |
|---|---|---|---|
| pe-11 (the footbridge) | 1.5 | 3.5 | the roof, the yellow piers with their heads, the stair on the left, a trunk at the kerb, the hedge; planters are blocks, no cars |
| pe-10 (the bus shelter) | 2 | 3.5 | palms and the shelter on grass at the left, the hedge with a bannered column at the right, the great tree ahead; the palms are single stems |
| pe-08 (the strip) | 2 | 3.5 | the huge trunk at the kerb, palms, rain trees ahead, hedge and planting on the right; crowns are flatter than the photograph's |
| pe-09 (the strip) | 2 | 3.5 | trunk at the left edge, columnar trees and hedge at the right, the open carriageway between |
| pe-07, pe-15 (east end) | 2.5 | 3 | rain trees at the kerb, the median's hedge and banners; the white block and the fence are not there |
| pe-16 (looking west) | 2 | 3 | hedge, cordylines and banners along the median, rain trees beyond; the stadium side is unchanged |
| pe-12 (the Shell station) | 2 | 2 | the roof of the footbridge in the distance is the only gain; no station |

Mean of the eight photographed views inside the place: **2.1 before, 3.1 after**. No blind round was run for this place.
