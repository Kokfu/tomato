# Jalan Gambier: the gap list (street fix, place 8)

Reference: `docs/research/street-photos/02-old-town-core.md` section 8, photographs `img/oldtown-gambier-01..07` (-02..-07 Mapillary, CC BY-SA 4.0; -01 Commons, CC BY 2.0).
The Gambier row is part of a hand-built place already (night 1, M5, with India Street). It was surveyed from the photographs' viewpoints first and changed only where a photograph shows a clear gap.
Game cameras: `tools/dev/street-fix/gb-views.json` (written by `gb-views.mts`; each stands on the mapped road or footpath at the place read off the photograph, because the computed positions are metres off: gambier-06 lies 20 m from where its landmarks put it).
Shots: `before/` is the build with `?gbfix=0` (places 1 to 7 in, this place out), `after/` the default build, both at the High preset. `pairs/<view>.jpg` is before | after | photograph; `pairs/pairs.jpg` is all of them.

## Where each photograph is

| Photograph | Where | How it was placed |
|---|---|---|
| gambier-02 | the river-side footpath of Jalan Gambier, looking south at the row | the gate is dead ahead and a crossing lies in front of it: mapped footway 1141786969 meets the carriageway at x = -123.5; the old mosque (OSM way 256949638) is mapped straight behind |
| gambier-03 | the riverside paving by the floating mosque, looking west-north-west | the river is on the right and the park on the left; the computed position is in the water, so the sign's place is Approximate |
| gambier-04, -05 | Jalan Gambier where it becomes Main Bazaar, looking east-south-east | the white bank on the right, the gabled hall on the left |
| gambier-06 | the mouth of Jalan Court House | Square Tower (mapped) on the left, the Brooke Memorial (mapped node) on the right |
| gambier-07 | the riverside square north of the road | the bridge pylon and the assembly building ahead |
| gambier-01 | inside the old market shed, 450 m west of the row (geotag) | a 2009 photograph of a derelict shed; no footprint is mapped there today |

## What the photographs show and the game did not

| # | Gap (before) | Evidence | Fixed? |
|---|---|---|---|
| 1 | The row was a string of different shophouses: a parapet and an orange tiled roof per lot, cream, green and yellow fronts, shuttered windows, 8.2 m to the roof line. It is ONE building: a low roof of pale green sheet with a deep eave, red-brown piers, an upper floor of louvred openings under flat arches (two to a bay), 6 m to the eave. | gambier-02 | Yes, for the whole Gambier frontage; Verified form for the 24 m in the photograph, by rule for the rest |
| 2 | No gate. The old mosque's gate stands in the row: a white portal with a pointed green doorway, a grey tiled panel with a black medallion, a curved name board between two finials. | gambier-02 | Yes, on the lot at the mapped crossing; the board's lettering is a bar |
| 3 | Roll-down blinds under the arcade beam. The five-foot way is shaded by a pent roof of clay tile or blue sheet, with tarpaulins hung from it; boards of one size sit above it. | gambier-02 | Yes: pent roofs, two tarpaulins, the three boards east of the gate and the one west of it as blank panels in the photographed colours |
| 4 | No balustrade. Two bays west of the gate carry a white balustrade (balusters over a row of small arches) in place of boards. | gambier-02 | Yes |
| 5 | No crossing in front of the gate. | gambier-02 | Yes: a crossing on the carriageway (yellow bars, as the game draws every mapped crossing); no tactile strip, no hump |
| 6 | Cars parked along the kerb. They stand nose-in on an apron between the carriageway and the row. | gambier-02 | No: the mapped carriageway is 7.2 m with a 3 to 5 m pavement; an apron would move the kerb |
| 7 | Nothing where the floating mosque's name sign stands (a cream plinth, steel panels with the name in Jawi, steel letters above, shrubs and palms behind). | gambier-03 | Yes: the sign on the riverside lawn; lettering is strokes and bars; no palms; the lawn is not paved |
| 8 | By the Square Tower the game draws four small houses with orange hipped roofs. They are white peaked tents with a blue trim on a paved square. | gambier-05, -06 | Yes, in round 3 (`../court-river/NOTES.md`) |
| 9 | The corner building of Main Bazaar is a grey block. It is a white three-storey bank with ribbon windows, a blue fascia and a blue roof sign. | gambier-04, -05 | No: left (Main Bazaar Nos 1 to 25 have no frontal photograph; this one shows the corner at an angle) |
| 10 | The square north of the road is lawn. It is stone paving with a pattern of squares, with market tents on it. | gambier-07 | Yes, in round 3 (`../court-river/NOTES.md`) |
| 11 | The Brooke Memorial (a stone obelisk with lion bollards) is not seen from the mouth of Jalan Court House. | gambier-06 | Yes, in round 3 (`../court-river/NOTES.md`) |
| 12 | The old market shed (round arches on paired columns, tiled tables). | gambier-01 (2009) | No: no footprint is mapped there, and the photograph shows it derelict |

## Scores (1 = nothing in common, 5 = the same place at a glance)

| View | Subject | Before | After | Why |
|---|---|---|---|---|
| gb-02 | the row and the gate across the crossing | 1.5 | 3.5 | one brown louvred building under one green roof, boards over pent roofs, the gate, the balustrade, the crossing; the bays are wider than the real ones, no lettering, no nose-in cars |
| gb-03 | the floating mosque's name sign | 1 | 3 | plinth, three panels, the rail of letters, shrubs; it stands on lawn, there are no palms, the script is strokes |
| gb-04 | Jalan Gambier into Main Bazaar | 2.5 | 2.5 | not changed: the junction and the row beyond are there, the bank and the hall are not |
| gb-05 | the same road by the memorial | 2.5 | 2.5 | not changed |
| gb-06 | from the mouth of Jalan Court House | 2.5 | 2.5 | not changed: Square Tower is there, houses stand where the tents are |
| gb-07 | the riverside square | 2.5 | 2.5 | not changed: the bridge and the assembly building are there, the paving and the tents are not |

Mean of the two fixed pairs: **1.3 before, 3.3 after**; of all six: 2.1 before, 2.8 after. Scored by the model that made the change; not a blind test.
`gb-gate`, `gb-row-e`, `gb-row-w`, `gb-w`, `gb-e`, `gb-air` have no photograph (before | after only).
