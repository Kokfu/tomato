# Street fix round 3, priority 2c: the Cat Column junction's leftovers

Part of `streetfix` (with place 11 and `m5` on); `?cjfix=0` is a diagnostic that leaves this item out and keeps the
rest of place 11. Code: `src/world/district/catJunction.ts` (the data, its labels, the chunk patch, collision, the
paint's geometry), `landmarks/padunganCats.ts` (`catHall`, drawn in the Cat Column's landmark mesh),
`district/CatJunctionPaint.ts` (the paint, into the road-marking buffer from `RoadBuilder.ts`),
`district/padunganCats.ts` (`patchCatsData` calls the patch), `district/padungan.ts` (`padunganObstacles`: the hall's
walls). Cameras: `tools/dev/street-fix/cj-views.json` (ct-17 and ct-03 of place 11, cj-03b near the photograph's
dashcam position, cj-hall, ct-air-col, ct-col-w), photos in `cj-photo-map.json`. Tests:
`tests/unit/streetfix-cat-junction.test.ts`.

## The gaps (from `../padungan-cats/GAPS.md` rows 10 and 11)

| # | Gap (before) | Evidence | Now |
|---|---|---|---|
| 10 | No white hall with pointed windows north-west of the column: the block there is one mapped outline (OSM way 236513587) drawn as a generic row. | east-padungan-17 | Fixed: a hall 12 m (gable, facing the junction) by 18 m (along Jalan Padungan) cut out of the block's corner; white walls, steep red-brown roof with overhangs, dark blue-grey bargeboards and fascias, a dark string course, tall pointed windows in dark frames (three in the gable, the middle one taller; four along the street), doors, a pale plinth. The rest of the block keeps its outline from the hall's back wall. Its walls block |
| 11 | No paint west of the junction: no zebra, no yellow kerb line; no signals. | east-padungan-03, -17 | Partly: the zebra of white bars across Jalan Padungan 34 m west of the junction node (past the mouth of Jalan Song Thian Cheok) and the single yellow line on the south kerb from the junction to that mouth. Not done: traffic signals (they carry traffic logic and belong to the signals data), stop lines, the paint east of the column |

What is verified and what is approximate is written at the top of `catJunction.ts`: the block, its corner and the
roads are OpenStreetMap's; the hall's size and heights (no footprint of its own is mapped; -17 shows it from one side),
its windows, where the zebra lies and its bar sizes, and where the yellow line ends are read off the photographs.

## Scores (1-5, the same on High and Low; sheets `pairs/`, `pairs-low/`)

| View | Before | After | Why |
|---|---|---|---|
| ct-17 | 3.5 | 4 | the white gable with pointed windows on the left beside the column, as in the photograph; the roof is lighter and the bargeboards plainer than the photograph's |
| ct-03 | 2.5 | 3 | the yellow line along the left kerb; the zebra lies beyond the frame's near road; the maroon and yellow corner buildings are still generic |
| cj-03b | 2.5 | 3 | the zebra of white bars beyond the kerbed island at the side street's mouth and the yellow line, where the photograph has them |
| cj-hall, ct-air-col, ct-col-w | - | - | no photograph; the hall reads as a church-like hall on the corner, in scale with the row behind |

Mean of the photographed views 2.8 before, 3.3 after. Scored by the model that made the change; not a blind test.

## Cost

Desktop Low (`cj-views.json`, triangles drawn and draw calls, before `?cjfix=0` -> after, one build): ct-17 104,090 ->
104,198 and 93 -> 94 calls; cj-hall 109,742 -> 109,850, 98 -> 99; ct-air-col 128,310 -> 128,418, 104 -> 105; ct-03,
cj-03b and ct-col-w unchanged to within 12 triangles (the hall out of view, the paint about 100 triangles in the
existing road-marking mesh). The hall is a mesh of its own (`cat-hall`, beside the column's `cat-column` in one
group): one draw call where it is in view, and the column's bounds stay the column's (with the hall inside the
column's mesh, ct-03 drew +2.7 % because the joined bounds reached behind the camera, and the e2e test that reads the
column's height failed). Its near detail (windows, doors, string course, soffits) is High only; Low draws walls,
gables and roof.

## Verify

See PROGRESS.md "Round 3", priority 2c.

## Phone

`perf-phone-21/` (build a946374a, Low, routes A, C, E, F, order on, off, off, on, 02:13 to 03:03 on 2026-12-08; the phone had
restarted on its own at 00:19, and all four arms ran in portrait, so they compare): **no measurable change**. p95 on
against off: A -1.0, C +0.1, E +0.1, F +0.0 ms, mean of routes -0.2; medians equal; triangles at most within the run's
spread. A, the stationary view, reads in the flag's favour with matched triangles: noise. Details: PROGRESS.md
"Round 3", "Phone, 2026-12-08".
