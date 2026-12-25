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

**Graphics time** (six places with many trees, 1280 x 720 at twice the pixel ratio): mean **Low -1.3 %, High +1.1 %**; single
places -3.3 to +2.4 %. The old version against itself (Low): mean -1.5 %, single places -6.5 to +3.4 %. So: no cost that this
measurement can see.

**Still weak** (the judges, on both sides alike): smooth solid clumps, faceted crowns seen from below, bare limb ends.

## How the graphics time was measured

`tools/dev/street-fix/tree-gpu.mts`, on this PC only. **Phone run owed.** Two earlier ways were thrown out:

- Single frames of the running game (the way of `drive-bench.ts --gpu`), in alternating runs: one version's own runs lay
  20 to 40 % apart, and a first try even showed the new trees 13 % "quicker", from one slow run of the old ones.
- Both versions side by side, drawing the same frame many times back to back: steady, but **the same version against
  itself read 4.3 % quicker in the second window**. So the windows now swap places halfway and the two results are averaged.
