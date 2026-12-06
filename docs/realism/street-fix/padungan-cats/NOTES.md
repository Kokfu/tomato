# Street fix round 2, place 11: the Cat Column junction and the Great Cat's garden

Branch `claude/street-fix-2`. Part of flag `streetfix`. Diagnostic `?ctfix=0` (not a flag) leaves this place out and keeps the rest of the street fix: it is the "before" of this place.
Gap list and scores: `GAPS.md`. Sheets (before | after | photograph): `pairs/` (High), `pairs-low/` (Low).
Scope: the two ends of Jalan Padungan that place 4 surveyed and left (`../padungan/GAPS.md` items 11 and 12): the Cat Column, its island and the blocks round its junction; the Great Cat's bed and the trees by the gate.

## What changed

- **The switch and the rules** (`src/world/district/padunganCats.ts`, no three.js): `ctEnabled()`, off under node and with `?ctfix=0`. The file holds the column's measures, the island rule, the lot table, the lantern strings, the garden's plan and the row of columnar trees.
- **The Cat Column** (`src/world/landmarks/padunganCats.ts`, drawn into the landmark mesh `cat-column`): 9.3 m tall where it was 8.2 m. An octagonal stone apron, a square pedestal, a wide slab with the four white cats sitting on its corners (they sat on a low plinth round the foot), a drum, a shaft in eight bands with a raised diamond relief, leaves and red flowers at the shaft's foot, a white collar, a leaf capital with red stars and four hibiscus, a gold ribbon with a scroll at each corner, and the blue block with the white and red band, gold devices and a crenellated top. Far from the camera it is a few boxes of the same outline (92 triangles).
- **Its island** (`ctIsland`, `ctIxora`): the island is measured from the mapped carriageways (16 directions, 0.75 m clear of every carriageway's edge, 6.2 m at most); grass from the apron to that edge and nine clipped ixora in red flower, none on the south side (the photograph's open foreground).
- **The Kapit Hotel** (block 236497918, east of the column): three storeys (chunk patch at load, 11.2 m: it was mapped without levels and stood two storeys), white, a casement pair on each lot, a pink panel beside one window of each lot on both upper floors, a brown ledge along each floor line, bamboo-brown blinds on the four lots round the corner where the coffee shop is. Both faces: 5 lots to the junction, 8 lots to Jalan Padungan.
- **The south-west corner** (block 235473998): the dark corner house with timber windows and a red blind, its gable end to the lane in the same dark paint (`padunganSideWall`, read by `arch/Shophouse.ts`); next to it a slate-blue lot with white shuttered windows, a green lot, a lilac one. **21bistro** (block 236513913, the lot at the lane): dark grey with a flat parapet. None of these lots gets an invented signboard; the shop names that show come from the places data.
- **Lantern strings** (`ctStrings`, `PadunganCatsMesh.ts`, in the chunk's structure mesh): seven strings of red lanterns, two across the junction west of the column and five along Jalan Padungan every 27 m up to place 4's first string, so the street is hung from the column to the gate.
- **The Great Cat's garden** (drawn into the landmark mesh `padungan-paifang`): the lawn disc with a black and white ring kerb and round bushes is gone. Bare earth with thin grass patches, level round the cat and meeting the terrain at its edge; a horseshoe bed behind and beside the cat, edged with short upright logs: 16 tufts of striped grass along the inner edge, 11 ixora, 8 tall shrubs and 3 red dracaenas behind; the small clipped tree with three pads of leaves in its own log-edged round bed on the cat's right; a low white plinth with a step and a dark plaque. The cat has pink inner ears, a pink nose and pink pads on its raised paw.
- **The trees by the gate**: six dark columnar trees, 9.6 to 11.5 m, in a row beside the gate's south end (they are the tall dark shapes left of the gate from the east, and behind it from the garden).
- **Tools**: `near-survey.mts` (what the chunks hold within a radius), `plan-map.mts` (a plan of roads, blocks and edge numbers as a PNG, for telling which block a photograph shows), `ct-views.mts` -> `ct-views.json` (11 cameras), `ct-photo-map.json`.

## Status of what was drawn

| What | Status |
|---|---|
| The column's parts and their order from the ground up, the four cats on the slab, the relief shaft, the leaf capital with red flowers, gold ribbon and scrolls, the blue crenellated block | Verified form (east-padungan-17) |
| The column's height (9.3 m) and every measure of it | Approximate: read off the photograph against the cats and the hotel's storeys (8.5 to 10.5 m); no measured source |
| The relief (a key fret in the photograph, raised diamonds here), the devices on the block (scales, a cat, a motto ribbon in the photograph, gold bars here) | Approximate |
| The island's outline | Approximate: what the mapped carriageways leave free. That it is planted with grass and clipped ixora: Verified (-17). Where each clump stands: Approximate |
| Kapit Hotel: three storeys, white with pink panels beside the windows, brown ledges, air conditioners, brown blinds at the coffee shop | Verified (-17). Its height in metres, the panels' exact size, which window of a pair they stand beside: Approximate |
| Kapit Hotel's Jalan Padungan face | Inferred: the photograph shows the west face; the south face is drawn the same |
| The corner house: dark paint, timber windows, gable end to the lane; the slate-blue and green lots; 21bistro's dark grey flat front | Verified (east-padungan-04). The lilac lot: Verified colour only (a sliver at the photograph's edge). Lot widths: Approximate (the block's face divided evenly) |
| Lantern strings across the junction and the street | Verified that strings hang there (-03, -04); their count and positions: Approximate (place 4's step continued) |
| The garden: bare earth, log-edged beds, low striped grasses, ixora, tall mixed planting behind, the clipped tree on the cat's right in its own bed, the white plinth with a plaque, the cat's pink ears, nose and paw | Verified (east-padungan-19) |
| The bed's exact plan, the number and kind of each plant | Approximate |
| The Great Cat's height (2.5 m, as before) | Not changed: the research guessed 3 to 4 m from the photograph, without a measured source |
| Tall dark columnar trees beside the gate's south end | Verified (-18, -19). Their count, spacing and height: Approximate |

## What it costs

Low preset (desktop, 1024 x 768, `?ctfix=0` -> default), thousand triangles drawn and draw calls:

| View | Triangles before | after | change | Draw calls |
|---|---|---|---|---|
| ct-03 | 99.6 | 101.3 | +1.7 % | 96 -> 96 |
| ct-04 | 95.1 | 95.9 | +0.9 % | 77 -> 77 |
| ct-17 | 100.6 | 101.1 | +0.5 % | 96 -> 96 |
| ct-18 | 148.7 | 153.6 | +3.3 % | 91 -> 92 |
| ct-19 | 132.8 | 136.1 | +2.5 % | 84 -> 84 |
| ct-air-col | 108.0 | 108.2 | +0.2 % | 87 -> 86 |
| ct-air-cat | 171.3 | 177.0 | +3.3 % | 121 -> 122 |

No new mesh, material or texture: the column and the garden are in the two landmark meshes that were there, the strings and the hotel's panels in the chunks' structure mesh (the one call more or less in three views is a neighbouring chunk coming into view, not this place).
What was added, in triangles: column and island 1,573 (plus the four cats that were there), garden 2,102, gate trees 438, strings and hotel dressing 628 in chunk 4_0 and 1,340 in 4_1.
High preset: inside the run-to-run noise of the shadow and occlusion passes (views move by -13 % to +22 % between two runs; the place adds about 6 thousand triangles to scenes of 0.8 to 1.8 million).

## Left for later

- The white hall with pointed windows north-west of the column (east-padungan-17, left edge): it is not mapped apart from the commercial block 236513587, so it was not drawn.
- The junction's own paint: the zebra crossing west of the column (-03), stop lines, the yellow kerb line, the traffic signals.
- The column's key-fret relief and the arms on its block (scales, cat, motto); the cats' poses (each of the four differs).
- Kapit Hotel's hanging sign and the coffee shop's curved awning; the corner house's rows of red lanterns and tiled canopies (-04).
- The red frame over the cat is as it was; the strings of bulbs on it, the "50" sign and the palms behind the bed are missing.
- Parked cars (they belong to `src/play/`).
