# Street fix round 3, priority 3: the east's leftovers

Part of `streetfix`, each item with its place on; `?elfix=0` is a diagnostic that leaves all three out and keeps the
rest of the street fix. Code: `src/world/district/eastLeftovers.ts` (the switch), `district/tunkuAbdulRahman.ts`
(`taYellowEdge`) and `StreetEdges.ts` (`laneMarkings`: the edge line's colour), `landmarks/tuaPekKong.ts`
(`templeHalls`, `pagodaRoof`, `ridgeFigures`), `district/temples.ts` (`LFS_LAMPS`, `lfsLamps`) and
`district/TemplesMesh.ts` (`lampsAndLanterns`). Cameras: `tools/dev/street-fix/el-views.json` (place 13's ta-02,
-04, -05, -06 and ta-wall-air; place 14's tm-gate, tm-wall, tm-gate-near, tm-wall-air), photos in
`el-photo-map.json`. Tests: `tests/unit/streetfix-east-leftovers.test.ts`, the lamps' mesh in
`streetfix-temples.test.ts`.

## The gaps

| Gap | Evidence | Now |
|---|---|---|
| `tunku-abdul-rahman/GAPS.md` 11: the edge line along the hotel side's kerb is yellow; the game drew the generator's white | east-tunku-abdul-rahman-02, -06 | Fixed: yellow on the south carriageway's kerb side (way 68330050), on Low too (where the generator draws no edge lines) |
| `tunku-abdul-rahman/GAPS.md` 10: the Tua Pek Kong itself. The game's model rose 10 m above the terrace in red boxes with orange roofs; the photographs show low red halls whose dark tiled roofs, edged in green and topped with figures, rise about 4 m above the terrace, and a small two-tier pagoda | -04, -05 | Fixed (form): a main hall (eaves 3 m above the terrace) with a porch, a rear hall across an open court, a six-sided pagoda of two tiers with a gold finial beside the main hall; dark tiles, green ridges and edges, upswept gold ridge tips, dragons in gold and green strokes on the ridges. The wall, the terrace, the stair are place 13's, unchanged |
| `temples/GAPS.md` 11: lamp columns with red lanterns and strings of lanterns along Lim Fah San's wall | east-tabuan-03, -04 | Fixed: five columns just behind the wall (8 m, two arms along the street, a lamp at each end, three lanterns stacked under each arm's end), two draped strings of small lanterns between neighbouring columns south-east of the gate. No overhead wires |

What is verified and what is approximate is written beside each item in the code. In short: the roads, the temple's
plot and Lim Fah San's wall line are place 13's and 14's (OpenStreetMap); the halls' and the pagoda's sizes and
positions on the plot (no outline of their own is mapped), the ridge figures (strokes, not a copy), the columns'
spacing, height and arms, the strings' sag and number are read off the photographs. The conifers of -04 stand across
the junction, by the hotel's tower, not by the temple: not drawn here.

Not done in this round (round 2's lists): Jalan Padungan east's white seven-storey block and its fence, the stadium
side, the direction signs (`padungan-east/GAPS.md` 11, 12, 14: the block is the generator's building, which the
Padang session was changing; the stadium side needs its own survey); Lim Fah San's own halls, the filling station,
the brick lay-by (`temples/GAPS.md` 8-10); the Kaliamman's tree and palms (5); Jalan Borneo (`tunku-abdul-rahman`
14).

## Scores (1-5, the same on High and Low; sheets `pairs/`, `pairs-low/`)

| View | Before | After | Why |
|---|---|---|---|
| ta-02 | 3 | 3 | the yellow line along the kerb beside the rail, as in the photograph; a small part of the frame |
| ta-04 | 3 | 3.5 | the temple low behind the balustrade, dark roofs edged in green with gold tips, and the yellow line; the photograph's pagoda is hidden behind a pennant here |
| ta-05 | 3 | 3.5 | the roofs just over the balustrade, as in the photograph, instead of a red tower; the yellow line round the corner |
| ta-06 | 3 | 3 | the yellow line at the kerb; nothing else in this view changes |
| tm-gate | 3 | 3 | a lantern column behind the wall beside the gate |
| tm-wall | 3.5 | 4 | lantern columns behind the wall with lanterns under the arms' ends and draped strings, as in the photograph |
| ta-wall-air, tm-gate-near, tm-wall-air | - | - | no photograph; from the air the three temple roofs read as one long roof (the court between them is narrow) |

Mean of the photographed views 3.1 before, 3.3 after. Scored by the model that made the change; not a blind test.

## Cost

Desktop Low (`el-views.json`, triangles drawn, before `?elfix=0` -> after, one build; draw calls unchanged in every
view): ta-02 +160, ta-04 +430, ta-05 +430, ta-06 +160, ta-wall-air +490 (the yellow line and the temple's halls, which
are about as many triangles as the model they replace); tm-gate and tm-gate-near +2,742 (+1.9 %), tm-wall +2,742
(+1.6 %), tm-wall-air +2,742 (+1.3 %): the lamps and lanterns, in the place's structure mesh, near chunks only.

## Verify

See PROGRESS.md "Round 3", priority 3.

## Phone

`perf-phone-22/` (build a946374a, Low, routes A, C, E, F, order on, off, off, on, 03:03 to 03:52 on 2026-12-08; the phone had
restarted on its own at 00:19, and all four arms ran in portrait, so they compare): **no measurable change**. p95 on
against off: A -0.8, C -0.1, E +0.0, F +0.1 ms, mean of routes -0.2; medians equal; triangles at most within the run's
spread. A, the stationary view, reads in the flag's favour with matched triangles: noise. Details: PROGRESS.md
"Round 3", "Phone, 2026-12-08".
