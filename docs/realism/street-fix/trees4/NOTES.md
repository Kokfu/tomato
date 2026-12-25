# Street fix round 4, item 6: better trees (2026-12-25)

Three steps, each behind its own flag, each judged and timed by itself: 1 `rainvary`, 2 `palmfronds`, 3 `citytrees`.
Trees keep their measured places and heights.

## 1. Rain tree shapes: `rainvary`, ON by default

`?rainvary=0` turns it off. Code: `src/world/rainShapes.ts`; hooks in `leaves.ts`, `trees.ts`, `VegetationBuilder.ts`,
`Materials.ts`, `src/v5/pipeline.ts`. Needs `leaves`.

**The gap:** every rain tree in the city was the same umbrella, turned and scaled.

**What it does:** sixteen bends of that umbrella, picked by the tree's own turn: wider to one side, two-lobed, flat,
drooping or vase-shaped, forked low or high, leaning a little; about half of them lack one clump of leaves. Four thin side branches now carry the
clumps that no limb reached. Medium and High bend the one instanced mesh in the vertex shader; Low bakes the bent shapes.
The shapes are invented for variety: no particular tree is copied from a photograph.

**Blind verdicts** (Sonnet, told nothing, sides shuffled; 16 desktop sheets on High, 13 phone-size sheets on Low):

| Round | High, desktop: on / off / same | Low, phone size: on / off / same |
|---|---|---|
| 1, first tuning | 1 / 9 / 6 | 5 / 5 / 3 |
| 2, retuned | 6 / 4 / 6 | 6 / 1 / 6 |

Round 1 was **not preferred**: crowns had become narrower, up to two clumps were missing, trunks leaned too far. Round 2
makes crowns wider on average, drops one clump at most and leans half as much. Read round 2 with care: a **mild**
preference, nearly every vote at low confidence, and tuned after round 1 on the same views (new judges, new shuffle). A
sheet shows one place, so no judge was asked about the variety from tree to tree, which is what the step is for.

**Cost:** a rain tree 808 -> 840 triangles on Medium and High (+4 %), 768 to 840 on Low; no mesh and no draw call more.

**Graphics time, provisional** (13:43 to 13:56, not watched for other programs on the chip; to be repeated; six places with many trees, 1280 x 720 at twice the pixel ratio): mean **Low -1.3 %, High +1.1 %**; single
places -3.3 to +2.4 %. The old version against itself (Low): mean -1.5 %, single places -6.5 to +3.4 %. So: no cost that this
measurement can see.

**Still weak** (the judges, on both sides alike): smooth solid clumps, faceted crowns seen from below, bare limb ends.

Pictures: `rain-high.jpg`, `rain-low-phone.jpg` (before | after).

## 2. Palm fronds: `palmfronds`, ON by default

`?palmfronds=0` turns it off. Code: `leaves.ts` (FROND, the shader), `trees.ts` (the shapes), `Materials.ts`. Needs `leaves`.

**The gap:** a palm frond was a solid strip with a square end, near black from below.

**What it does:** each frond is a folded feather whose leaflets are cut out in the shader: slanting to the tip, uneven in
length and shade, no texture. Shadows and the occlusion pass on High cut the same leaflets. Where a leaflet would be under
two to five pixels wide they close up into a narrower blade, so that they flicker less. A coconut palm
has 12 fronds, a royal palm 16. The form is generic: no palm species was checked against a photograph of a given place.

**Blind verdicts:** High, desktop **12 / 0 / 0** (12 sheets), Low, phone size **12 / 0 / 0** (12 sheets, all at high
confidence). Those pictures had twenty fronds on a royal palm; it was cut to sixteen for speed afterwards, and the four royal
palm views were judged again: **4 / 0** on High, **4 / 0** at phone size.

**Cost:** a coconut palm 134 -> 158 triangles, a royal palm 408 -> 324; no mesh and no draw call more.

**Graphics time**, measured with twenty fronds on the royal palm: Low +1.6 % (-1.0 to +5.8 by view), High +4.1 % (every view slower;
royal avenues +6.1 and +9.0 %). **Not reliable:** another chat's Blender was writing renders during that run (14:16 to 14:28). The cut to
sixteen fronds was decided on it; it also saves triangles. The final version: **not measured yet** (see the end).

**Flicker** (`shimmer.mts`: the camera turns by quarter pixels; mean back-and-forth jump of a pixel, solid strips -> feathers):
High 6.6 to 11.4 -> 6.6 to 10.4, no worse. Low, which has no smoothing pass: coconut avenues +6 to +12 %, the four other views
**+13 to +34 %**, the most at `palm--6_-3`. With the leaflets closing up later, as first built and judged, the royal palms on Low were +33 to
+53 %. The judges saw still pictures with that first setting; the change since then only touches fronds some way off.

**Still weak** (the judges): the leaflets are very regular, comb- or fern-like; some crowns are a pale yellow-green; the top
frond can look folded or blunt.

Pictures: `palms-high.jpg`, `palms-low-phone.jpg`.

## 3. The old town's trees: `citytrees`, ON by default

`?citytrees=0` turns it off. Code: `src/world/district/cityTrees.ts`, small guards in `Dressing.ts`. Needs `leaves`.

**The gap:** the 38 rain trees and 31 promenade palms of the hand-built old town (Main Bazaar, the waterfront; chunks 0_-1,
1_-1, 1_0) were smooth lumps on five straight limbs, made before the city had leaves.

**What it does:** hands them to the city's own trees: leaf cards, the sixteen shapes, feathered palms, wind, leafy shadows.
Each keeps its place, height and footing (unit test). The crowns are about as wide as before. Near chunks only, as before.

**Blind verdicts:** High, desktop **12 / 0 / 0**; Low, phone size **12 / 0 / 0**. One judge saw a gap under a trunk where the
paving steps down; the trees are now set 0.2 m into the ground, as the old ones were (not judged again).

**Cost:** a rain tree 552 -> 840 triangles at most. High: chunk 1_-1 draws two meshes more (18 -> 20); all other counts are flat.

**Graphics time: not measured yet** (see the end).

**Still weak** (the judges): smooth lens-shaped cores show between the leaves, leaf scraps hang free of any branch, limb ends
are bare. The hedges and the ball shrubs there are untouched and look plain beside the new trees.

Pictures: `oldtown-high.jpg`, `oldtown-low-phone.jpg`.

## Triangles in the chunks touched (all three together)

Budget: +12 %. Counted with twenty fronds on the royal palms, so the royal palm chunks (6_-3, 4_-4) are lower now.

| Chunk | Low, before -> after | High, before -> after |
|---|---|---|
| 13_30 (most palms) | 62,310 -> 63,334 (+1.6 %) | 158,861 -> 163,597 (+3.0 %) |
| 13_31 | 54,827 -> 55,853 (+1.9 %) | 139,945 -> 142,849 (+2.1 %) |
| 14_32 | 37,858 -> 39,250 (+3.7 %) | 100,448 -> 104,048 (+3.6 %) |
| 6_-3 (royal palms) | 47,420 -> 47,586 (+0.4 %) | 94,127 -> 95,823 (+1.8 %) |
| 4_-4 (royal palms) | 39,072 -> 39,482 (+1.0 %) | 77,464 -> 79,192 (+2.2 %) |
| 5_9 (most rain trees) | 57,388 -> 57,292 (-0.2 %) | 78,923 -> 80,071 (+1.5 %) |
| 12_3 | 24,874 -> 24,896 (+0.1 %) | 43,890 -> 44,906 (+2.3 %) |
| 0_-1 (old town) | 88,141 -> 93,959 (+6.6 %) | 98,491 -> 105,531 (+7.1 %) |
| 1_-1 (old town) | 31,761 -> 35,047 (**+10.3 %**) | 48,509 -> 52,671 (**+8.6 %**) |
| 1_0 (old town) | 106,271 -> 108,748 (+2.3 %) | 126,455 -> 129,526 (+2.4 %) |

## How the graphics time was measured

`tools/dev/street-fix/tree-gpu.mts`, on this PC only. **Phone run owed.** Two earlier ways were thrown out:

- Single frames of the running game (the way of `drive-bench.ts --gpu`), in alternating runs: one version's own runs lay
  20 to 40 % apart, and a first try even showed the new trees 13 % "quicker", from one slow run of the old ones.
- Both versions side by side, drawing the same frame many times back to back: steady, but **the same version against
  itself read 4.3 % quicker in the second window**. So the windows now swap places halfway and the two results are averaged.
- Another program can load the chip meanwhile: on 2026-12-25 three runs were thrown out because another chat's Blender was
  rendering (the old fronds took four times as long as an hour before). From 15:49 on a
  run counts only if no Blender ran during it; the earlier ones (steps 1 and 2 above) were not watched and are to be repeated.

Looked at by eye, not judged: Medium, night and rain at five places (`foot-view.json`); nothing broken was seen.
Not tested: a real phone, and flicker in a real drive.
