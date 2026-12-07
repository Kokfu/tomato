# Place 11, the Cat Column junction and the Great Cat's garden: the gap list

Reference: `docs/research/street-photos/03-padungan-east.md` section 2; photographs `img/east-padungan-03`, `-04` (2018-05, Mapillary dashcam, ronny_mile, CC BY-SA 4.0) and `-17`, `-18`, `-19` (2015-05, Wikimedia Commons, Marufish, CC BY-SA 2.0).
Game cameras: `tools/dev/street-fix/ct-views.json` (written by `ct-views.mts`). ct-03, ct-18 and ct-19 are place 4's cameras. ct-04 stands 14 m from the photograph's recorded position (that one lies 4 m from a wall; the car was on the link north-west of the column). ct-17 has no recorded position: it stands on the carriageway south of the column, where the photograph's hotel and the cats' size put it. Six more views have no photograph (two from the air, the column from four sides).
Shots: before = `?ctfix=0`, after = the default build, same commit, High (`pairs/`) and Low (`pairs-low/`).

## What the photographs show and the game did not

| # | Gap (before) | Evidence | Fixed? |
|---|---|---|---|
| 1 | The Cat Column was a plain shaft with a red and gold ball under the block and its cats on a low plinth on the ground. It is a relief shaft on a pedestal, the cats sit on a wide slab 1.5 m up, and the capital is leaves and red flowers under a gold ribbon. | -17 | Yes (form). The relief and the arms are stand-ins |
| 2 | The column stood on bare paving. Its island is grass with clipped ixora in red flower. | -17 | Yes |
| 3 | The Kapit Hotel was a two-storey yellow and blue-grey row. It is a three-storey white block with pink panels beside its windows and brown ledges. | -17 | Yes |
| 4 | The south-west corner block was pastel (turquoise, cream, yellow) with a cream gable end. Its corner house is dark with timber windows and a dark gable end; then a slate-blue lot, a green one. | -04 | Yes (paint, windows, the gable's paint). No lanterns or tiled canopies on the corner house |
| 5 | 21bistro's house was yellow with green shutters. It is dark grey with a flat front. | -04 | Yes (paint and parapet). Its black fascia with the lit name is the generator's yellow board |
| 6 | No lanterns west of the bend. Strings cross the junction and the street here too. | -03, -04 | Yes: seven strings |
| 7 | The Great Cat sat on a lawn disc with a black and white kerb and round bushes. It sits in a garden: bare earth, beds edged with upright logs, striped grasses, ixora, tall planting behind, a small clipped tree in its own bed. | -19 | Yes |
| 8 | The cat was all white. Its inner ears, nose and paw pads are pink. | -19 | Yes (small: it reads from close by) |
| 9 | No tall dark columnar trees beside the gate. | -18, -19 | Yes: six |
| 10 | The white hall with pointed windows north-west of the column. | -17 | Yes, round 3 (2c, `../cat-junction/NOTES.md`): a hall cut out of the block's corner, its size approximate |
| 11 | The zebra crossing and the junction's paint; traffic signals; the yellow line along the kerb. | -03, -17 | Round 3 (2c): the zebra west of the junction and the yellow kerb line, yes; signals and stop lines, no |
| 12 | The Great Cat is larger in the photograph than the game's 2.5 m suggests. | -19 | No: no measured height |
| 13 | West of the junction (-03): the maroon and the yellow corner buildings on the left, the crane and towers behind. | -03 | No: outside this place |
| 14 | Parked and moving cars fill every photograph. | all | No (`src/play/`) |

## Scores, the author's reading (1 = nothing in common, 5 = the same place at a glance)

| View | Before | After | Why |
|---|---|---|---|
| ct-17 (the column from the south) | 2.5 | 3.5 | the column's silhouette and parts, the cats on the slab, the hotel in white and pink on the right; no hall on the left, the relief is diamonds |
| ct-04 (the corner block) | 2 | 3 | dark corner house with its gable, slate-blue and green next to it, 21bistro dark grey, a lantern string; no lantern rows, canopies or cars |
| ct-19 (the Great Cat) | 2.5 | 3.5 | a garden with log edging, the clipped tree, dark tall trees behind the gate; the planting is coarser and the cat smaller than the photograph's |
| ct-18 (the gate from the east) | 2.5 | 3 | the dark trees left of the gate and the planted bed by the cat; the photograph's trees are taller and stand in a denser group |
| ct-03 (west along the street) | 2 | 2.5 | lantern strings; the buildings in view are outside this place |

Mean of the five photographed views: **2.3 before, 3.1 after**. No blind round was run for this place.
