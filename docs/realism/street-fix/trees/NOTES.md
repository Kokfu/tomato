# Street fix round 2: the trees package

Branch `claude/street-fix-2`. Flag `trees` (on by default; `?trees=0` is the planting and the kit of before). Built from the plan on branch `antigravity/trees-plan` (`docs/realism/trees/PLAN.md`), options A, B and D, the royal palm and the wind; none of that branch's prototype code was merged or copied.
Gap list, scores and the blind verdict: `GAPS.md`. Sheets (before | after | photograph): `pairs/` (High), `pairs-low/` (Low).

## What changed

- **The switch** (`src/world/trees.ts`): `treesEnabled()`, off under node. The file builds every shape once (`treeKit()`): positions, normals and vertex colours, no texture, no alpha test.
- **Rain tree** (Samanea saman; `rainCrown`, `rainWood`): the crown is a cap, three clumps round it and seven on the rim, each a dome of 50 triangles with a shallow underside; neighbours run into each other except at two places on the rim, where the sky shows. The wood is a flared bole and five crooked limbs (two segments each, an elbow), ending inside the rim clumps. 666 triangles for 516.
- **Round-headed tree** (`crown`, `crownTall`): two shapes, a broad one (a core, a cap and four lobes: 120 triangles) and a taller, narrower one (seven lobes: 140). Street trees take the tall one three times in ten, forest trees two times in three (`tallCrown`). Lobes are plain icosahedra (`detail = 0`, 20 triangles), each turned its own way and pushed in and out a little; the crown is still lit as one dome. The trunk is five-sided with a root flare (20 triangles for 12).
- **Coconut palm**: the fronds of before, shaded by height, on a stem that leans a little and flares at the foot (134 triangles for 114).
- **Royal palm** (Roystonea regia; new form `TREE.royal`): a stout pale stem swollen below the middle (0.5 to 0.6 m thick), a green crownshaft, seventeen folded fronds in three tiers (drooping, arching, standing). 408 triangles. It stands only in three rows (`src/world/royalPalms.ts`), where the street photographs show them: the grass median of the Petra Jaya dual carriageway (way 234058852, 38 palms), the median of the approach to it (way 110703932, 42 palms on the first 460 m), the north verge at Jalan Padungan's far east end (way 647453016, 36 palms). Each row is a fixed grid across the way's general direction, so chunks agree and the spacing does not jump at a bend; whatever tree stood within 4 m of a palm is dropped.
- **Colour** (option A): every crown vertex carries a tint from a cooler, darker underside (0.26, 0.37, 0.31; a third of the top's light, still green) to a warm sunlit top (1.04, 1.04, 0.80); stored crown normals never point below 0.3 up, so an underside keeps some sun. `leafColour` spreads trees over three leanings (olive, a yellower green, a slightly bluer green; the first build's bluer lean read as teal crowns in the blind round and was halved) with the average near the colours before (the land-cover tone of `realmap` was fitted to them). Roots are darker than stems. `bakeTrees` reads the three colour channels of the kit separately (it took one for all three).
- **Materials** (`src/world/Materials.ts`, Medium and High only; Low bakes trees into the furniture material): `foliage2` leaf noise (the two samples of the noise before ran along one slanted line and showed as bands; these run about 105 degrees apart), with the bright end turning yellower and the dark end cooler; `bark` (furrows up the stem, lichen patches, fading with distance); `sway` (vertex shader: crowns move up to 5 cm and fronds up to 11 cm per metre from the stem, more in rain, each tree in its own time; the frequencies are whole multiples of 2 pi / 600 s, the period `ENV.uEnvTime` wraps at, so nothing jumps at the wrap).
- **High preset** (`src/v5/pipeline.ts`): the ambient-occlusion pass's fix for faces whose stored normal points away from the camera (street fix 7) is now on with `trees` as well, so `?infix=0` no longer turns a crown seen from below black.
- **Tools**: `tr-views.json` (nine cameras), `tr-photo-map.json`, `tr-kit-probe.mts` (the kit's parts and the palm rows per chunk), `tr-row-axis.mts` (a row's direction), `road-survey.mts` (ways near a point). `blind-pair.ts --clean` for shots without a HUD.

## The black underside (bug 1 of round 2)

A rain tree's crown seen from below drew black on High. Cause: the ambient-occlusion pass read faces whose stored normal points away from the camera as fully occluded; the crown is lit as a dome, so its underside's normals point up and away from a viewer below. Street fix 7 (India Street's canopy, merged into this branch from `claude/street-fix`) had cured the pass; this round ties that cure to `trees` too and gives the crowns an underside colour of their own. Low and Medium have no such pass and were never black. Check: `pairs/tr-under-crown.jpg`.

## Status of what was drawn

| What | Status |
|---|---|
| Rain tree: short bole, dark crooked limbs, an umbrella of clumps with gaps | Verified form (east-padungan-02, -08; oldtown-padang-merdeka-07, -09). Limb count, clump layout: Approximate (one shape for every rain tree) |
| Royal palm: pale stout stem, green crownshaft, drooping head | Verified form (north-petra-jaya-03, east-padungan-13) |
| The three rows: that they exist, which side of the carriageway | Verified (north-petra-jaya-02, -03; north-jalan-petra-jaya-approach-01, -02; east-padungan-13, -14) |
| The rows' spacing (11 m on the medians, 8 m on the verge), their length, each palm's height (9 to 12 m of stem) | Approximate: judged from photographs that show 40 to 70 m of each |
| Leaf colours and their spread | Approximate: tuned by eye against the photographs; the photographs differ in weather and camera |
| Round-headed and forest trees | Generic: no species |

## What it costs

One tree, triangles: rain 516 -> 666, round 112 -> 140 (broad) or 160 (tall), coconut palm 114 -> 134, royal palm 408 (new; 116 in the city). `tests/unit/streetfix-trees.test.ts` pins these.

Low preset (desktop, 1024 x 768, same loaded chunks in both arms), thousand triangles drawn and draw calls, `?trees=0` -> default:

| View | Triangles off | on | change | Draw calls off -> on |
|---|---|---|---|---|
| Padungan median | 113.3 | 121.2 | +7.0 % | 74 -> 73 |
| Under a crown | 108.2 | 117.7 | +8.8 % | 67 -> 67 |
| Padungan east | 122.0 | 141.5 | +16.0 % | 86 -> 86 |
| Padang Merdeka | 160.3 | 173.1 | +8.0 % | 101 -> 101 |
| Padang Merdeka (photo 09) | 485.4 | 492.9 | +1.5 % | 146 -> 146 |
| Waterfront | 206.2 | 213.8 | +3.7 % | 77 -> 77 |
| Petra Jaya | 109.5 | 131.7 | +20.3 % | 67 -> 67 |
| Estate (Stutong) | 125.7 | 138.9 | +10.5 % | 82 -> 82 |
| Estate (photo 03) | 132.2 | 142.3 | +7.6 % | 75 -> 75 |

No new draw call, material or texture on Low (a one-call difference is traffic). Two views are over the 12 % guideline: Padungan east (the palm row and a road lined with rain trees) and Petra Jaya (38 royal palms and woods on both sides). Chunk 0_0's pinned count moves by +2,814 (1.9 %) (`tests/unit/c1-flag.test.ts`).

High preset, same views (the count includes the shadow and occlusion passes and moves by several per cent from run to run on its own; the two arms were shot in separate runs):

| View | Triangles off | on | Draw calls off -> on |
|---|---|---|---|
| Padungan median | 890 | 977 | 505 -> 527 |
| Under a crown | 589 | 810 | 262 -> 316 |
| Padungan east | 1,024 | 965 | 558 -> 550 |
| Padang Merdeka | 849 | 1,137 | 576 -> 635 |
| Padang Merdeka (photo 09) | 1,695 | 1,744 | 687 -> 698 |
| Waterfront | 883 | 1,478 | 428 -> 507 |
| Petra Jaya | 1,074 | 1,281 | 499 -> 526 |
| Estate (Stutong) | 663 | 601 | 284 -> 262 |
| Estate (photo 03) | 905 | 1,030 | 499 -> 524 |

On Medium and High the flag adds up to three instanced meshes to a chunk (tall crowns; royal stems and heads where a row stands), each drawn again in the shadow and occlusion passes: that is the rise in draw calls. Where a view holds a wood (the far bank from the Waterfront, the estate road of photo 03) the count rises by a third to two thirds; where it holds street trees only, the change is inside the noise (two views read lower with the flag on). All eighteen High shots held 60 frames a second on this desktop, which is its display's cap and so says nothing about headroom; a drive bench on High was not run.

## Phone

Phone A/B (`OFFQ=trees=0`, routes A, C, E, F, order on-1, off-1, off-2, on-2): results in `../perf-phone-5/`, table in `../PROGRESS.md` (Round 2). No measurable change: p95 35.5 / 35.7 ms with the trees against 36.9 / 35.8 without on route A, 32.9 / 32.9 against 32.9 / 33.0 on C, 21.4 / 21.4 against 21.3 / 21.5 on E, 20.8 / 20.7 against 20.3 / 20.6 on F. The bench's build was made before the rain tree's clumps were cut from 80 to 50 triangles (996 triangles a tree then, 666 now), so it measures a heavier tree than the one committed.

## Wind

Checked on Medium: three shots of one crown 1.3 s apart differ along the crown's outline with the flag on (885 and 2,031 of 196,608 sampled pixels by more than 12 of 255) and not in one pixel with `?trees=0`. No shader error on Low, Medium or High.

## Left out, and why

- Leaf cards (alpha-tested planes): the plan's phone numbers allow them on Low, but they add a draw call a chunk there and on High they need the occlusion pass to respect alpha test, which it does not yet. Left as the owner's open question, as the brief asked.
- Far-tree impostors and transparent shade decals: left out, as the brief asked.
- Shade baked into the terrain under crowns (the plan's C1): not in this round's list; not built.
- Bark and wind on Low: the Low preset's trees are one baked mesh in the furniture material; a second material there would be a draw call a chunk.

## Left for later

- A second and third rain-tree shape (every rain tree in the city is the same umbrella, turned and scaled).
- Finer structure: twigs under the clumps, aerial roots, epiphytes on the limbs, buttress roots on the big trees of Padang Merdeka (oldtown-padang-merdeka-01).
- Species: no angsana, no tembusu, no fan palms, no bamboo (north-petra-jaya-04).
- The rows' true extent; other royal palm rows the photographs did not reach.
- The High preset's cost in views of a wood, if a bench shows it matters.
