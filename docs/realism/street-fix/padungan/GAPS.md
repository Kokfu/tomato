# Jalan Padungan, the west shophouse street and the gate: the gap list (street fix, place 4)

Reference: `docs/research/street-photos/03-padungan-east.md` section 2, photographs `img/east-padungan-01..06` (2018-05, Mapillary dashcam, evelyn_kong and ronny_mile, CC BY-SA 4.0) and `-18`, `-19` (2015-05, Wikimedia Commons, Marufish, CC BY-SA 2.0).
Game cameras: `tools/dev/street-fix/pd-views.json` (written by `pd-views.mts`). A dashcam position is a few metres off, so each camera stands on the centre line of the carriageway the car drove on, at the station nearest to the photograph, looking along the photograph's heading. `pd-02` stands 12 m behind its computed position (that one was 5 m off the road).
Shots: `before/` is the build with `?pdfix=0` (places 1 to 3 in, this place out), `after/` the default build. `pairs/<view>.jpg` is before | after | photograph; `pairs/pairs.jpg` is all of them.

Scope: the 400 m of dual carriageway from the bend east of the Cat Column to the gate, the gate and its island. The Cat Column junction (pd-03, pd-04) was surveyed and left. The rest of file 03 (sections 1 and 3 onward: the east end of the waterfront, Jalan Song Thian Cheok, Ban Hock, the hotels) was not looked at.

## What the photographs show and the game did not

| # | Gap (before) | Evidence | Fixed? |
|---|---|---|---|
| 1 | The median was a bare lawn with highway twin-arm lamps and one palm. It is a planted strip: big rain trees whose crowns reach over both carriageways, clipped ixora hedges, waist-high terracotta pots with flowering shrubs, old-style green lamp posts with two globes. | pd-02, -06, -01 | Yes: 14 rain trees every 27 m, hedges and pots between them, the lamp posts |
| 2 | No lanterns. Strings of red lanterns cross both carriageways from row to row all along the street. | pd-06, -01, -05 | Yes: 13 strings of 19 lanterns, 8 m up |
| 3 | Each carriageway had two lanes with a dashed line. Each is one driving lane with a row of parallel parking bays along the shops and straight-on arrows in the lane. | pd-02, -06 | Yes: bay dividers along the shop-side kerb of both carriageways, no lane dashes there, four arrows each way |
| 4 | The gate was dark teal and grey with red columns. Its roofs are navy glazed tile with yellow eave lines, the beams carry rose panels in gold frames, the piers are pale pink-cream on dark red bases. | pd-01, -05, -18 | Yes (paint and panels; the roofs' proportions are as before) |
| 5 | No clock. A stone pillar with a four-faced clock stands under the gate on the island. | pd-01, -05 | Yes |
| 6 | Tian Lee Food Centre, the corner house at the gate, was bright red. It is cream with arched upper windows. | pd-01 | Yes |
| 7 | The north row near the gate was mixed generic lots, all two storeys. There is a white three-storey block with a pink three-storey pair next to it, then the yellow corner house, then older grey two-storey lots. | pd-02, -06 | Yes: 13 lots painted from the photographs; the white and pink block is three storeys now |
| 8 | The south row near the gate was a run of teal, orange and yellow lots. It is cream flat-topped modern shops with air conditioners, and one brick-red block. | pd-02, -06 | Yes: 15 lots |
| 9 | Parked cars fill the bays in every photograph. | all | No: parked cars belong to `src/play/`, which this run leaves alone |
| 10 | Overhead cables, hanging signs, road signs, shop boards with brand artwork. | pd-02, -06 | No |
| 11 | The Cat Column junction: the corner blocks' paint, the junction's paint and its narrow median. | pd-03, -04 | Place 11 (`../padungan-cats/`): the corner blocks, the column and its island. The junction's paint: no |
| 12 | The Great Cat's garden: the log edging, the low planting around the plinth, the tall conifers behind the gate. | pd-18, -19 | Place 11 (`../padungan-cats/`) |
| 13 | The gate's inscriptions and painted beam scenes; the swept roof corners. | pd-05, -18 | No |

## Scores (1 = nothing in common, 5 = the same place at a glance)

| View | Subject | Before | After | Why |
|---|---|---|---|---|
| pd-02 | 120 m before the gate | 2 | 3.5 | white three-storey block beside the camera, rain trees, lanterns, bays and the arrow; no cars |
| pd-06 | yellow house, cream shops | 2 | 3 | tree, lanterns, cream row, hedge and pot, old lamp; the crown overhead draws black from below (see NOTES) |
| pd-01 | the gate, Tian Lee corner | 2 | 3.5 | cream Tian Lee with arched windows, navy and yellow gate, clock pillar, the pot |
| pd-05 | close on the gate | 2 | 3 | colours, panels and clock; no inscriptions, flat roofs |
| pd-18 | back through the gate from the east | 2.5 | 3 | gate colours, a tree through the opening; the conifers and the garden are not built |
| pd-19 | the Great Cat and the gate | 2.5 | 3 | gate colours and the clock behind the cat; the bed around the cat is as before |
| pd-03 | Cat Column junction, west | 2 | 2 | not fixed |
| pd-04 | Cat Column junction, corner block | 2 | 2 | not fixed |

Mean of the 6 fixed pairs: **2.2 before, 3.2 after**; of all 8: 2.1 before, 2.9 after. Scored by the model that made the change; not a blind test.
`pd-air-e`, `pd-air-w`, `pd-air-gate` (no photograph) are in `before/` and `after/` only.

A mistake in the research text: `east-padungan-18` looks west, back through the gate from the Great Cat's side (the text says east).
