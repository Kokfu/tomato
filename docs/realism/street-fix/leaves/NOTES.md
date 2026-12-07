# Leaf cards (flag `leaves`), 2026-12-07

Branch `claude/leaf-cards` (worktree `C:\Kuching3D-leaf-cards`), cut from `night/city-realism-2` 2b9e25b4. Local,
not merged, not pushed. Brief: `FABLE_LEAF_CARDS_PROMPT.md` (owner-approved 2026-12-07). Round 2's blind judges'
top complaint about the `trees` package was "crowns are coarse lumps with no leaf outline"; this run gives the near
crowns of rain trees and round-headed trees a leafy outline on every preset.

Sheets (before | after | photograph): `pairs/` (High), `pairs-low/` (Low); shots in `shots/{low,high}-{off,on}/`
(1024x768, `--clean`, `?time=day&rain=off`, off = `&leaves=0`).

## What was built

- **Flag** `leaves` (`src/flags.ts`, `docs/FLAGS.md`), on by default, meaningful only with `trees` on
  (`leavesEnabled()` in `src/world/leaves.ts`). `?leaves=0` gives exactly today's trees (the kit is cached per state).
- **Shapes** (`src/world/trees.ts`): every clump of a rain-tree crown (eleven clumps) and of the two round crowns
  keeps a solid **core**: today's clump shrunk to 0.66 about its own centre, so a crown never looks hollow and the
  cards' fragments stay few. Around it sit **cards**: 18 per rain-tree clump, 7 per round crown (scaled by the clump's
  radius), placed at 0.84 of the clump; 40 % form a rim band round the clump's waist, tipped down, so the outline
  against the sky breaks up; the rest follow a spiral from the top down. Each card has a random tilt and spin, the
  crown's gradient colour and per-tree hue at its centre (x1.02), and the clump's normal there (never pointing below
  0.3 up, as the crowns), so cards light like the crown and never go black at High.
- **Texture** (`drawLeafAtlas`, code-drawn, `docs/ASSETS.md`): one 256 px alpha atlas built at start-up: two
  rain-tree sprays of small paired leaflets, one cluster of broad round-tree leaves, and a seamless leaf tile that
  the cores wear (tiled by position in the crown, with darker gaps between leaves: `LEAF_GAP` 0.65). Brightness
  gains (`LEAF_CORE_GAIN` 1.22, `LEAF_CARD_GAIN` 1.1) bring the textured core and the cards to about 0.9 of the plain
  crown, so near crowns are no darker than far ones. Its mipmaps keep the
  share of texels that passes the alpha test (so far cards do not thin out or fatten).
- **Inside the existing meshes and materials; no new draw call, no new mesh.** Two attributes are added to the
  crown geometry: `uv` and `leaf` (a card's centre, or a core vertex's clump centre and grow factor). Medium and High
  draw the crowns as instanced meshes with the `crown` material; Low bakes all trees of a chunk into one mesh, now
  with the `treeBake` material (the same Lambert as before, plus the patch). `leafMaterial()` patches either:
  discard where the atlas alpha is under 0.5 (alpha test, never blending, no sorting), drop cards seen edge-on, show
  the leaf tile on the cores, and discard the cores' back faces on the double-sided instanced crowns.
- **Distance LOD in the vertex shader**: from the camera (`uLeafEye`, also used in the shadow pass), cards shrink to
  their centres and the cores grow back to exactly today's clumps between near and far: Low 70-120 m, Medium
  80-140 m, High 100-180 m. Chosen from measurements (`fade-measure.json`, `fade-crop.png`): the share of the
  cards' visible change kept at a 450 px wide phone view by fades starting at 45, 60 and 80 m was 53-93 %, 63-97 %,
  67-98 %; past about 80 m on a phone the cards are a few pixels and the lumps read the same. Far trees are therefore
  today's lumps (the unit test checks the grown core is the old crown vertex for vertex). `?leaffade=near,far`
  overrides it for benches.
- **High**: the GTAO normal pass drew an opaque `MeshNormalMaterial` over everything (grey boxes over the cards).
  `src/v5/pipeline.ts` now hides the leaf crowns from that override and draws them right after into the same target
  with `leafNormalMaterial()` (alpha test, card centres, same fade). Shadows: the crown's `customDepthMaterial` is a
  patched `MeshDepthMaterial` (set in `VegetationBuilder` and when the worker's meshes are rebuilt in
  `worker/serialize.ts`), so the shadows on the road are leafy (`pairs/tr-padungan-east.jpg`,
  `tr-padang-merdeka-09.jpg`). The start-up shadow warm-up in `main.ts` compiles the leaf depth program too.
- **Out of scope / untouched**: palms and royal palms (fronds are another job); the district `foliage` trees of
  `Dressing.ts` (the Waterfront view's trees: no change there, as the sheet shows).
- **Tests**: `tests/unit/leaves.test.ts` (7: the flag, triangle budgets, card pivots / uv / normals, the core grows
  back to the old crown, the rest of the kit untouched, atlas coverage through the mips, fade spans).
  `flags.test.ts` gains `leaves`; `c1-flag.test.ts`'s chunk 0_0 pin gains a commented `+ 2538` term.
- **Tools**: `tools/dev/leaves/kit-probe.mts` (kit triangle counts and the atlas's mip coverage).

## Budgets

Kit (`treeTriangles`): a rain tree 666 -> 808 triangles, a round crown 140 -> 192, a tall round crown 160 -> 210;
palms 134 and royal palms 408 unchanged. One extra texture (the atlas, 256 px with mips, ~85 KB). Draw calls: none
added by construction (cards live in the crown meshes).

Low (1024x768, the nine tree views; `renderer.info` after settling):

| View | Calls off -> on | Triangles off -> on |
|---|---|---|
| Padungan median | 74 -> 74 | 125,949 -> 134,653 (+6.9 %) |
| Under a crown | 67 -> 67 | 115,672 -> 124,332 (+7.5 %) |
| Padungan east | 85 -> 85 | 150,674 -> 164,458 (+9.1 %) |
| Padang Merdeka | 101 -> 102 | 181,250 -> 197,140 (+8.8 %) |
| Padang Merdeka photo 09 | 146 -> 146 | 511,171 -> 520,903 (+1.9 %) |
| Waterfront | 77 -> 77 | 214,112 -> 223,014 (+4.2 %) |
| Petra Jaya | 67 -> 67 | 131,926 -> 158,032 (+19.8 %) |
| Estate (Stutong) | 82 -> 82 | 138,091 -> 152,381 (+10.3 %) |
| Estate photo 03 | 76 -> 76 | 143,680 -> 157,044 (+9.3 %) |

(The one-call difference at Padang Merdeka came and went between runs: an earlier pair read 102 -> 101.)

High (two runs of each arm; High's counts include the shadow cascades, which refresh on some frames only, so runs
of the same build differ by up to 25 %):

| View | Calls off (r1 / r2) -> on (r1 / r2) | Triangles off (r1 / r2) -> on (r1 / r2) |
|---|---|---|
| Padungan median | 525 / 525 -> 529 / 525 | 1,008k / 1,000k -> 1,130k / 1,123k |
| Under a crown | 282 / 320 -> 280 / 320 | 687k / 834k -> 776k / 948k |
| Padungan east | 550 / 550 -> 548 / 548 | 970k / 980k -> 1,096k / 1,085k |
| Padang Merdeka | 595 / 593 -> 594 / 639 | 886k / 879k -> 965k / 1,208k |
| Padang Merdeka photo 09 | 692 / 691 -> 691 / 750 | 1,708k / 1,706k -> 1,767k / 2,122k |
| Waterfront | 505 / 444 -> 507 / 444 | 1,476k / 986k -> 1,621k / 1,104k |
| Petra Jaya | 525 / 526 -> 524 / 525 | 1,290k / 1,284k -> 1,525k / 1,525k |
| Estate (Stutong) | 262 / 300 -> 298 / 262 | 589k / 725k -> 819k / 685k |
| Estate photo 03 | 570 / 566 -> 568 / 564 | 1,224k / 1,225k -> 1,418k / 1,405k |

Read like for like (the same call count = the same set of passes), High's triangles grow 8-18 %; the call counts
match within the cascade noise. Desktop frame rate is vsync-capped and the 5 s samples of `shots.ts` vary as much
between runs of one arm as between arms: no desktop fps claim either way.

## Scores

### The author's reading (1 = nothing in common with the photograph's trees, 5 = the same at a glance)

| View | Before (trees round 2) | After | Why |
|---|---|---|---|
| Padungan median | 3 | 3.5 | the crown's edge breaks into sprays against the sky; still denser and darker than the open real tree |
| Under a crown | 3 | 3.5 | sky through ragged leaf edges and leaf texture on the clumps instead of smooth domes; a few lone cards float at clump edges |
| Padungan east | 2.5 | 3 | leafy edges on the near rain trees and dappled leaf shadows on the road (High) |
| Padang Merdeka | 2.5 | 3 | ragged near crowns; the giants are still too small (place 10 is a separate job) |
| Padang Merdeka photo 09 | 2.5 | 3 | as above, with dappled shadows at High |
| Waterfront | 2.5 | 2.5 | no change: district `foliage` trees, not the `trees` kit |
| Petra Jaya | 2.5 | 2.5 | round crowns gain a fringe, but at this distance hardly visible |
| Estate (Stutong) | 2.5 | 3 | the near crowns read as leaves, not lumps |
| Estate photo 03 | 2.5 | 2.5 | mostly beyond the fade; small gain on the nearest trees |

### The blind verdict

A subagent that did not know which side was which judged `tools/dev/blind-pair.ts --clean` sheets of the nine views
at High and at Low (18 sheets, sides shuffled sheet by sheet, key kept apart), trees only, scoring each side out of 5
against the research photographs.

Round 1 (the build of the phone A/B):

| Preset | New preferred | Old preferred | No real difference | Mean score new | old |
|---|---|---|---|---|---|
| High | 8 (6 at high confidence) | 0 | 1 (Waterfront) | 2.8 | 1.9 |
| Low | 8 (7 at high confidence) | 0 | 1 (Waterfront) | 2.8 | 1.7 |

Every sheet that differed went to the cards, "a much bigger step up" on Low, where the old crowns shade flat. Still
about 3 out of 5, not 4: "stacked flat pancakes or lily pads with leaves painted on, not open, feathery rain-tree
crowns". Defects it named on the new side: the solid cores' octagonal outlines show from below (under a crown);
lone cards floating off clump edges (Padungan east, Padang Merdeka, under a crown); faint sky-coloured streaks at
some card edges seen from below; a thin dark sliver hanging at Padang Merdeka photo 09; **crown tops too dark and
striped, lighter at the fringe** (Padungan median, estates); trees of one kind repeating one silhouette.

Changed in answer (all colour, no geometry or cost): a core vertex is now shaded where it stands once grown back
(it was shaded at its shrunk position, lower and further in, so every core, near and far, came out cooler and
darker than the crown without cards; the unit test now pins the core's colours and normals to the old crown's), the
core tile's gaps lifted from 0.42 to 0.65 (near-black blotches on the cool undersides), and the brightness gains
above. Measured on Padungan median (mean sRGB green of the upper clumps): Low 36 off, 43 on; High 20-24 off, 28-30
on. The rest of round 1's defects stay (below).

Round 2 (the final build; a new shuffle, a new subagent):

| Preset | New preferred | Old preferred | No real difference | Mean score new | old |
|---|---|---|---|---|---|
| High | 8 (5 at high confidence) | 0 | 1 (Waterfront) | 2.8 | 1.9 |
| Low | 8 (6 at high confidence) | 0 | 1 (Waterfront) | 2.8 | 1.7 |

"Too dark" is now said only of the old side and of the Waterfront's district trees. Still named on the new side:
lone cards floating off clump edges and in open sky seen from below (under a crown, Padang Merdeka, estates); thin
streaks of cards seen nearly edge-on (Padang Merdeka photo 09, under a crown); a faint bluish smudge beside a crown
seen from below; the solid cores showing inside the fringe ("solid blobs wrapped in lace rather than an open
canopy"); no light through the middle of a crown; rows of near-identical crowns; from about 50 m on, both sides
read alike. Trunks are the same on both sides (out of this job).

## Phone A/B (Low, full resolution, routes A, C, E, F; order on-1, off-1, off-2, on-2)

Run by a Sonnet subagent with `tools/dev/street-fix/phone-ab.sh`, `QUERY='time=day&rain=off'`,
`OFFQ='time=day&rain=off&leaves=0'`; raw files and `SUMMARY.md` in `perf-phone/`. The build of round 1 (the three
colour constants changed after it; no geometry or cost). Thermal status 0 throughout, screen kept on, no reruns.
Median / p95 ms (frames over 50 ms):

| Route | on-1 | off-1 | off-2 | on-2 | p95 on - off (means) |
|---|---|---|---|---|---|
| A | 17.9 / 37.1 (2) | 17.5 / 35.0 (0) | 17.3 / 36.8 (4) | 17.9 / 34.6 (0) | -0.05 |
| C | 16.8 / 33.5 (10) | 16.8 / 33.0 (8) | 16.8 / 32.6 (7) | 17.0 / 33.4 (8) | +0.65 |
| E | 16.8 / 22.2 (15) | 16.8 / 22.9 (16) | 16.7 / 22.2 (21) | 16.8 / 31.1 (28) | +4.1 (on-2 alone) |
| F | 16.7 / 21.2 (3) | 16.8 / 21.2 (2) | 16.7 / 21.2 (4) | 16.8 / 21.6 (3) | +0.2 |

A, C and F: no measurable change (A's same-arm spread is 2.5 ms, as in past A/Bs). E: on-1 equals both off arms;
on-2 alone jumped to 31.1 ms p95 with an unchanged median.

Route E recheck on the final build (`perf-phone/e-recheck/`, same order, route E alone):

| Arm | on-1 | off-1 | off-2 | on-2 | p95 on - off (means) |
|---|---|---|---|---|---|
| E | 16.8 / 24.5 (36) | 16.7 / 21.7 (14) | 16.7 / 21.4 (16) | 16.8 / 22.4 (18) | +1.9 |

**Plainly: the cards probably cost something on route E** (the central loop, which streams new chunks all the
way). Over the six E runs every off arm read 21.4-22.9 ms p95, and three of the four on arms read above that
(31.1, 24.5, 22.4; one 22.2); medians are the same (16.7-16.8), so it is hitches, not a slower frame: more frames
over 50 ms in three on arms. The likely cause is the bigger crown geometry (about 20 % more vertices, plus the `uv`
and `leaf` attributes) built and uploaded as chunks stream in. A p95 of about 1-2 ms on E; nothing measurable on
A, C and F, where most of the time is spent standing or in already-loaded streets.

**The cost cut (owner's request, commit c5d24a26).** No late shader compiles in any arm; the difference was in the
trees' uploads (decor upload of the same chunks 4.9-5.2 ms with cards against 2.7-3.3 ms without): on Low each
chunk's trees are one baked mesh, and with cards a baked vertex carried 60 bytes (uv and absolute pivots in Float32)
on about a fifth more vertices. Now the kit's `leaf` holds the offset to the pivot (small numbers), and the Low bake
with cards stores uv, offsets and colours as half floats and normals as 4-byte snorm: 36 bytes a vertex, as without
cards (`tests/unit/leaves.test.ts` checks the size, and that pivots stay within a centimetre, normals within 0.01).
Shots are unchanged (Low: mean pixel difference 0.1-0.4 of 255 against the previous build; High within its
run-to-run noise). `?leaves=0` bakes exactly as before.

Route E again on that build (`perf-phone/e-compact/`, three arms a side, order on, off, off, on, on, off; Sonnet
subagent; thermal status 0, screen on, no reruns):

| Arm | on-1 | off-1 | off-2 | on-2 | on-3 | off-3 | p95 on - off (means) |
|---|---|---|---|---|---|---|---|
| E | 16.7 / 22.0 (18) | 16.7 / 21.8 (17) | 16.7 / 21.5 (11) | 16.7 / 22.0 (20) | 16.7 / 22.1 (18) | 16.7 / 21.3 (17) | +0.5 |

The decor uploads are now the same in both arms (median 2.6 ms). Plainly: a cost remains on E, but it is about
0.5 ms p95 (every on arm 22.0-22.1, every off arm 21.3-21.8; medians equal), down from 1-2 ms with spikes. What is
left is drawing more triangles and the cards' fragments, not uploads.

## What is left

- The remaining ~0.5 ms p95 on route E (drawing, not uploads): the owner chose on 2026-12-07 to keep it rather
  than trade the look on Low (fewer cards or a nearer fade) for it. Not owed.

- The district `foliage` trees (`Dressing.ts`, the Waterfront and other hand-built places) have no cards: the same
  patch could go on the foliage material if their geometry gains `uv` / `leaf`.
- Palms and royal palms: alpha-cut fronds are a separate job.
- Crowns are still denser than the real, open rain trees (light through the middle of the crown, not only at the
  edge): fewer core clumps or holes in the core tile would be the next step.
- A few lone cards at clump edges can read as floating fragments from directly below.
- A `GL_INVALID_VALUE: glGetProgramiv` console warning appears once in some High runs; it showed up in a
  `leaves=0` run too, so it is not this flag's.
