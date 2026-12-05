# India Street: the gap list (street fix, place 7)

Reference: `docs/research/street-photos/02-old-town-core.md` section 7, photographs `img/oldtown-india-02..06` (Mapillary, CC BY-SA 4.0) and `img/oldtown-market-gartak-power-08` (the west mouth from Jalan Market).
India Street is a hand-built place already (night 1, M5). It was surveyed from the photographs' viewpoints first and changed only where a photograph shows a clear gap.
Game cameras: `tools/dev/street-fix/in-views.json` (written by `in-views.mts`; each stands on the street's middle line at the station read off the photograph, because the photographs' computed positions are metres off).
Shots: `before/` is the build with `?infix=0` (places 1 to 6 in, this place out), `after/` the default build, both at the High preset. `pairs/<view>.jpg` is before | after | photograph; `pairs/pairs.jpg` is all of them.

## What the photographs show and the game did not

| # | Gap (before) | Evidence | Fixed? |
|---|---|---|---|
| 1 | At the High preset the canopy, its columns and the stalls were drawn black. The ambient-occlusion pass read a face whose stored normal points away from the camera (cloth seen from below, a box wound inside out) as fully occluded. Not an India Street fault only: a gable on Lebuh Wayang was black for the same reason. | every `before/` shot; fine at Medium | Yes: the pass's normal material turns such a normal to face the camera (`src/v5/pipeline.ts`) |
| 2 | The canopy was a white and pale yellow cloth vault. It is a flat deck of hexagon panes of pale green sheet in a white frame, with yellow, green and dark panes among them. | india-02, -03, -04, -05, market-08 | Yes: hexagon panes (about 2.2 m), the white frame as a sheet behind them |
| 3 | The canopy began 6 m inside the north row. It runs on west past the gateway and ends in a raised lip over Jalan Market, seen above the roofs from the road. | india-04, market-08 | Yes: 36 m more canopy, two more columns, a lip 3.6 m high at its end |
| 4 | No gateway. "Gerbang Perpaduan" stands across the west mouth: two round orange piers, a yellow beam with a blue arch under it, a honeycomb grille each side of a brown name board, a small tiled roof. | india-04, market-08 | Yes, except the coloured script "India Street Pedestrian Mall" in the arch |
| 5 | The columns were a shaft with six thin arms at the top. They are trees of white tubes that branch from about a third of their height. | india-02, -04, -05 | Partly: four lower boughs per column; still one shaft, not a cluster of tubes |
| 6 | The Rock Shop's board hung on a purple lot between a purple and a yellow lot. Its lot is blue, with a lot clad in grey corrugated sheet ("Bee Tai") east of it and an orange lot west of it. | india-02, -03 | Paint only: blue, grey, orange. The lots keep the kit's windows; the grey lot is paint, not sheet; the board is the small standard one, not the full-width blue fascia |
| 7 | The floor is a diamond pattern in cream and grey. It is square tiles in grey and white with dark stepped bands. | india-02, -05 | No: left |
| 8 | The lane on the south side (Lorong Ban Hock, signed on the corner) is a bare gap with one stall. It is lined with stalls under awnings, with a white wall on its west side. | india-05, -06 | No: left |
| 9 | Clothes on rails along both rows, flags of Sarawak and Malaysia on the fronts, loudspeakers and floodlights on the columns, motorcycles. | india-02, -03, -05 | No (the game has stalls, rails and flags of its own; the flags' pattern is not Sarawak's) |

## Scores (1 = nothing in common, 5 = the same place at a glance)

| View | Subject | Before | After | Why |
|---|---|---|---|---|
| in-02 | the mall looking west, The Rock Shop on the left | 2 | 3.5 | hexagon panes with coloured ones on white trees instead of a black vault, the blue lot with its grey and orange neighbours; the floor pattern, the goods and the boards differ |
| in-03 | The Rock Shop's front | 1.5 | 3 | blue lot between grey and orange under the panes; no full-width fascia, kit windows |
| in-04 | the gateway from below | 1 | 3.5 | yellow beam, blue arch, grilles, board, tiled roof, the panes and a tree beyond; no script in the arch, piers are plain |
| in-05 | the mall by Lorong Ban Hock | 2 | 3 | panes and tree overhead; the corner's stalls and the lane sign are not there |
| in-06 | into Lorong Ban Hock | 2 | 2.5 | only the black is gone |
| in-m8 | the west mouth from Jalan Market | 2 | 3 | the canopy's lip stands over the roofs and the gate shows in the mouth; smaller than in the photograph, the corner building hides more |

Mean of the six pairs: **1.8 before, 3.1 after**. Scored by the model that made the change; not a blind test.
`in-gate`, `in-under`, `in-mid`, `in-air-e`, `in-air-w` have no photograph (before | after only).
