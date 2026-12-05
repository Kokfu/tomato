# The trees: the gap list (street fix round 2)

Reference: the street photographs of `docs/research/street-photos/` that show trees well: `img/east-padungan-02`, `-08`, `-13`, `-14` (Jalan Padungan), `img/oldtown-padang-merdeka-07`, `-09` (Padang Merdeka), `img/waterfront-09`, `img/north-petra-jaya-02`, `-03`, `img/north-jalan-petra-jaya-approach-01`, `-02` (Petra Jaya), `img/south-stutong-01`, `-03` (an estate road). All Mapillary, CC BY-SA 4.0.
Game cameras: `tools/dev/street-fix/tr-views.json` (nine views on road centre lines, 1.3 m eye height; one looks straight up from under a rain tree on the Padungan median).
Shots: before = `?trees=0`, after = the default build, same commit, High (`pairs/`) and Low (`pairs-low/`). `<view>.jpg` is before | after | photograph; `pairs.jpg` is all of them.

## What the photographs show and the game did not

| # | Gap (before) | Evidence | Fixed? |
|---|---|---|---|
| 1 | A rain tree was two or three flat discs on a V of two straight sticks. It is a short thick bole, several dark crooked limbs and a wide umbrella of leaf clumps with sky between them. | east-padungan-02, -08; oldtown-padang-merdeka-07, -09 | Partly: a flared bole, five limbs with an elbow each, eleven clumps with two gaps. One shape for every rain tree; limbs have two segments; no twigs |
| 2 | From below, a crown was one flat ceiling (and black on High before street fix 7). | under-crown view | Yes: separate clumps, sky between them, a green underside, bark |
| 3 | Petra Jaya's median and its approach had no palms, Jalan Padungan's east end had none on the verge. They carry rows of royal palms: stout pale stems, green crownshafts, full drooping heads. | north-petra-jaya-02, -03; approach-01, -02; east-padungan-13, -14 | Yes: 116 palms in three rows. Fronds are folded strips, not feathers |
| 4 | Every round-headed tree was one shape, a smooth mushroom on a plain cylinder. Estate trees are ragged, of different heights and builds. | south-stutong-01, -03 | Partly: two crown shapes, lobes turned each its own way, a tapered trunk with a root flare. Still coarse lumps of 20 triangles a lobe |
| 5 | Crowns showed slanted bands (the leaf noise) and trunks were flat brown. | every High view | Yes on Medium and High: new leaf noise, bark with furrows. Not on Low (one baked mesh, no noise) |
| 6 | Leaf colour hardly changed from tree to tree and from top to underside. Tropical crowns are yellower in the sun, darker below, and differ from tree to tree. | all | Partly: a baked gradient and three leanings; outliers remain (see the blind rounds) |
| 7 | Nothing moved. | - | Yes on Medium and High: crowns and fronds sway |
| 8 | Real crowns are fine-branched and open; light comes through. | all photographs | No: needs alpha-tested leaf cards (left out, `NOTES.md`) |
| 9 | Padang Merdeka's ring of giants (crowns 25 to 30 m across over the road) is drawn as a plantation of small round trees. | oldtown-padang-merdeka-06, -07, -10; khoo-barrack-04, -06 | No, not by this package: it is the next place (place 10) |

## Scores, the author's reading (1 = nothing in common with the photograph's trees, 5 = the same at a glance)

| View | Before | After | Why |
|---|---|---|---|
| Padungan median | 2 | 3 | limbs, clumps and the root flare read as a rain tree; the real one is finer and more open |
| Under a crown | 1.5 | 3 | clumps with sky between, limbs, bark; limb tips and clump edges are hard |
| Padungan east | 2.5 | 2.5 | the rain trees gain limbs, but at this distance the old discs and the new clumps read alike; the palms here are coconut palms in both |
| Padang Merdeka | 2 | 2.5 | trunks and colour better; still small round trees where giants stand |
| Padang Merdeka (photo 09) | 2 | 2.5 | the same |
| Waterfront | 2.5 | 2.5 | no visible change at this distance |
| Petra Jaya | 2 | 3.5 | the palm avenue is the photograph's; the wood on the left is still lumps |
| Estate (Stutong) | 2 | 3 | rain trees with limbs over the road; a conical round tree on the right |
| Estate (photo 03) | 2.5 | 2.5 | distant; little to tell them apart |

Mean: **2.1 before, 2.8 after**. The trees are better, and still clearly a game's: no view reaches 4.

## The blind rounds

A subagent that did not know which side was which judged `tools/dev/blind-pair.ts --clean` sheets of the nine views at High and at Low (18 sheets a round, sides shuffled sheet by sheet), trees only, with a score out of 5 for each side.

Round 1 (the first complete build):

| Preset | New preferred | Old preferred | No real difference | Mean score new | old |
|---|---|---|---|---|---|
| High | 6 | 2 (both at low confidence: Padungan east, Padang Merdeka photo 09) | 1 | 2.9 | 2.3 |
| Low | 6 | 0 | 3 | 2.8 | 2.2 |

It named three defects of the new trees: the lower clumps of a rain tree paler than its top and washed out on Low; crowns that read as teal or mint; a washed, khaki look on some Low crowns. Changed in answer: the underside tint to a third of the top's (it was a half), the bluish lean halved, the olive lean given its saturation back, stronger leaf noise.

Round 2 (after those changes; a new shuffle, a new subagent):

| Preset | New preferred | Old preferred | No real difference | Mean score new | old |
|---|---|---|---|---|---|
| High | 7 | 1 (Padungan east, low confidence) | 1 (Waterfront) | 2.9 | 2.1 |
| Low | 9 (four at low confidence) | 0 | 0 | 2.7 | 2.0 |

No side of any sheet scored above 3 in either round. What round 2 still names, in its order:

1. Crowns are hard-edged faceted lumps or plates with no leaf outline; on Low the leaf surfaces are smooth (no noise there).
2. A rain tree's limbs end in points, one of them in open air from below, with a seam where limbs meet the bole.
3. Palm fronds are broad flat straps, not feathers; the coconut palm's stem is a thin pole (old and new).
4. Colour outliers: an emerald crown in two High views (in the old build too in one of them), a mint and a khaki crown on Low, a near-black patch under one Low crown.

Padungan east at High went to the old build in both rounds, at low confidence ("darker and more ragged" against "neat stacked discs"): at 60 m the new clumps do not read better than the old discs.

After round 2, without another blind round: limb tips drawn further into their clumps, royal fronds narrower, the round crown's underside a little lighter (the near-black patch), a narrower lightness range for street trees (the mint and pale olive crowns).
