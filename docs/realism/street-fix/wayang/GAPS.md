# Lebuh Wayang: the gap list (street fix, place 6)

Reference: `docs/research/street-photos/02-old-town-core.md` section 6, photographs `img/oldtown-wayang-01..04` (2015-05, Commons, Marufish, CC BY-SA 2.0), and for 2024 `img/oldtown-ewe-hai-04`, `-08` (Mapillary, filipb, CC BY-SA 4.0), which show the stage and the car park from Ewe Hai Street.
Game cameras: `tools/dev/street-fix/wy-views.json` (written by `wy-views.mts`).
Shots: `before/` is the build with `?wyfix=0` (places 1 to 5 in, this place out), `after/` the default build. `pairs/<view>.jpg` is before | after | photograph; `pairs/pairs.jpg` is all of them.

## Where the photographs were taken (they carry no position)

| Photograph | Placed at | How |
|---|---|---|
| wayang-01, the stage with the green roof | the east kerb of Lebuh Wayang opposite the Hong San Si Temple: the street end of mapped block 233691127 | the photograph is taken across a main road with a black-and-white kerb; the multi-storey car park (mapped, 30 m south-east) stands behind on the right, the trees of the mapped park on the left; ewe-hai-08 and -04 (2024) look past the temple and show the same green roof and teal awning east of it |
| wayang-02, the row | the west side north of Jalan Ewe Hai: block 1380299000, the wall on Lebuh Wayang | the green "Para Desa" sign is the hostel mapped at "1 Wayang Street" (OSM node 4506109859) at the north end of that wall |
| wayang-03, -04, the gateway and the stage of Yang Choon Tai | Carpenter Street, opposite the Hiang Thian Siang Ti Temple (the food court hall) | the board reads 陽春臺; Commons files them under Wayang Street. A landmark of its own in the game already |

Both placements of the first two are read from the pictures and the map: Approximate.

## What the photographs show and the game did not

| # | Gap (before) | Evidence | Fixed? |
|---|---|---|---|
| 1 | Where the opera stage stands (the street is named after it) the game drew the end of a generic shop row: three two-storey lots under a hip roof. It is a single-storey stage under a green glazed tile roof with a decorated ridge, open to the road under a teal awning, used as a cafe; a black tent, potted shrubs and a string of lanterns beside it. | wayang-01; ewe-hai-04, -08 | Yes: the stage on the block's street end, a plain shed over the rest of the block (no photograph shows what is behind) |
| 2 | The west row was six rule lots, five of them three storeys, beige and white. It is two storeys except the north lot: a flat-topped lot with a band of glass louvres, a black lot, a salmon lot with two dark casements, a narrow white lot with a balcony, a brown three-storey lot. | wayang-02 | Yes: six lots from the photograph |
| 3 | The corner lot of that row is pink in 2015 (wayang-02); the same building's other face is yellow in 2024 (ewe-hai-04). | both | Drawn yellow (the later photograph); its form is from wayang-02 |
| 4 | The multi-storey car park behind the stage is drawn as a tower block with windows. It is an open-deck car park: painted in bands of green, yellow, pink and blue in 2015, white with green deck edges in 2024. | wayang-01; ewe-hai-08 | No: the generator has no car-park building; left |
| 5 | Boards on the row in 2015: "Twelve", "Unika Borneo", "One Wayang Tours". | wayang-02 | No: a 2015 board does not verify a name today. The boards drawn are the map's own places (they were there before) |
| 6 | Bins, cones, bicycles, a parked car, cafe tables with people, the cafe's menu board. | wayang-01, -02 | No |
| 7 | Yang Choon Tai's gateway carries two large banners and many lantern strings; the stage has two roof tiers with a dragon ridge. The game's landmark has the board, the gateway, the arched hall and a stage with one visible tier. | wayang-03, -04 | No: a finished landmark (N1), about 3.5 as it is |

Not in any photograph, so not changed: the east row opposite, the two white gabled buildings north of the row (the end of the Main Bazaar block), the temple's forecourt (a machine-detected footprint stands where wayang-01 was taken from), the street's paint.

## Scores (1 = nothing in common, 5 = the same place at a glance)

| View | Subject | Before | After | Why |
|---|---|---|---|---|
| wy-01 | the stage from the temple's kerb | 1.5 | 3.5 | green ribbed roof with a ridge ornament, teal awning, open front with the cream back wall, black tent, potted shrubs, lanterns; the ornament is blocks, the car park behind is a windowed tower, no people |
| wy-02 | the west row | 1.5 | 3.5 | the lots' order, heights and paints, the louvre band, the balcony lot, the brown three-storey lot; the corner lot is yellow (2024) not pink (2015), no boards of that day, no clutter |
| wy-03 | Yang Choon Tai's gateway (Carpenter Street) | 3.5 | 3.5 | not changed |
| wy-04 | Yang Choon Tai's stage | 3 | 3 | not changed |

Mean of the two fixed pairs: **1.5 before, 3.5 after**; of all four: 2.4 before, 3.4 after. Scored by the model that made the change; not a blind test.
`wy-n`, `wy-s`, `wy-row-e`, `wy-air-s`, `wy-air-n` have no photograph (before | after only).
