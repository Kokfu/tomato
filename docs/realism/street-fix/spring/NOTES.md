# The Spring's main entrance (`springfix`), street fix round 4

Tour view 10 scored lowest of the 19 tour views in round 4's baseline (phone 2 / 2, desktop Low 2.5, High 2: "flat
untextured planes and plain tile floor", "featureless slab geometry and plain polygons for glazing"). The camera
(x 1622.9, z 2536.8) is where it was. Flag `springfix`, on by default, needs `places`; `?springfix=0` is N3-M2's portal.

Code: `src/world/district/springFront.ts` (layout, collision boxes, trees, the flag; pure, unit-tested),
`src/world/landmarks/springFront.ts` (the model), three lines each in `landmarks/theSpring.ts` (opens the mall's wall
behind the portal and calls it), `CollisionWorld.ts` and `VegetationBuilder.ts`.

## What the frame was, and what it is now

| Before (`?springfix=0`) | Now |
|---|---|
| a flat navy ground-floor wall with a blank darker rectangle | eight glass bays between white piers: mullions and a transom that stand proud, a pair of sliding doors (stiles, rails, a header with its sensor, safety marks on the glass), reflective top lights that are lighter toward their heads, kick rails, a threshold and a dark mat |
| nothing behind the glass | the hall: a light floor with bands, a ceiling with downlights, side walls with a poster each, a back wall of four shopfronts (a name band in its own colour, a lit window with goods, a doorway), a kiosk, six standing figures (three on Low) |
| a canopy with a flat underside and edge | a soffit of 8 x 2 panels with joints and square downlights, a fascia with a drip edge, a coping and panel joints, columns with a collar on a stone base; panel joints in the head band above; the glazing over the canopy has panes with the sky in them, mullions and a transom |
| a few huge beige polygons | a forecourt paved out to the drop-off lane (9.2 m from the wall, 18.6 m wide): 0.58 m pavers in three near tones over visible joints, a darker course every fifth row, a border, a drainage grating with slots at the canopy's drip line |
| two green boxes on grey boxes | 13 steel bollards with a dark band along the lane, two round stone planters with shrubs and a small tree each, a slatted timber bench beside each planter, a litter bin and two potted ball shrubs by the doors |

Everything collides: the bollards, benches, planters, bin and pots, and the glazed portal as one box (the doors do not
open; the hall is seen, not entered). The path to the doors (2 m either side of the middle) is clear but for the
bollard line, which a walker passes (1.2 m gaps) and a car does not.

## Honesty

- **Real (OpenStreetMap):** the outline (way 166091377), so the face the entrance stands on; the 4 m drop-off lane.
- **Verified form** (TheSpringKuching, "The Spring Shopping Mall Kuching.jpg", 2025, CC BY-SA 4.0; in
  `public/reference/manifest.json`; the photograph is not in the repository and shows the **west** face): a glazed
  ground floor under a deep white canopy, white panel cladding with joints, trees and planters in the forecourt, and
  the two tenant boards N3-M2 verified. No other real name or logo was added: the shopfronts in the hall are blocks of
  colour without lettering.
- **Approximate:** everything else about this east entrance (N3-M2 placed it on the face the tour camera looks at):
  the bay widths, the doors, what stands inside, the paving pattern, the bollards, benches, bin and planters.

For that reason the sheets are before | after, with no photograph cell.

## Three things worth knowing

1. **Fake normals and the occlusion pass.** The hall and the soffit are in the canopy's shadow, so with true normals
   they are dark. An upward normal (as the covered walk's sails have) turns them **black and noisy at High**: the
   ambient-occlusion pass reads a normal that points away from the surface's real face as a surface buried in its
   neighbours. What works: walls and figures of the hall look out at the street and a little up; ceilings and the
   soffit look down and half out in white (on Low, which has no such pass and less light from below, further out);
   the floor is a floor. Downlights are a dark trim round a white lens, because nothing can be brighter than white.
2. **The old path ran under the road.** N3-M2's tiled path looked for a road in chunk 5_9's data (the building's
   chunk), but the entrance and the lane are in chunk 6_9, so the path ran its full 24 m, under the lane and beyond.
   `springfix` paves to the lane's edge instead and has no path; `SPRING_ENTRANCE.forecourt` is checked against chunk
   6_9's roads by the unit test.
3. **The frame is written out.** The forecourt lies in chunk 6_9, whose data does not hold the building, so the
   collision world and the tree pass read `SPRING_FRONT` (a constant); the test checks it against `springFace()` of
   chunk 5_9.

## Budget (Chrome, `chunk-tris.mts`; `budget.json`)

| Chunk | Low off | Low on | | High off | High on | |
|---|---|---|---|---|---|---|
| 5_9 (the mall) | 53,537 | 56,550 | +5.6 % | 72,099 | 75,557 | +4.8 % |
| 6_9 (the two trees) | 25,113 | 25,497 | +1.5 % | 46,691 | 47,177 | +1.0 % |

Meshes 15 / 14 (Low) and 22 / 21 (High) in both arms; view 10 draws 57 calls on phone Low in both. No new material,
no new texture: the entrance is in the mall's own mesh, vertex colours, a normal on every vertex.

## Sheets

`dh/`, `dl/`, `ph/`, `pl/` (desktop 1024 x 768 and phone 390 x 844, High and Low): before | after strips of views 10,
16, 15 and the door camera (`sp-doors`: x 1616.6, z 2536.9), and `pairs.jpg` of each. Shot from the frozen build
`sf4-spring` on `vite preview`, `life=0&adapt=0`, the warm-up view first, in Chrome. Views 16 and 15 do not show this
face and do not change. `blind/` holds the shuffled sheets, `keys/` their keys.

## Blind verdict (a Sonnet judge, told neither the flag nor what changed; 16 sheets, sides shuffled)

| Sheets | Old (`?springfix=0`) | New | Preferred |
|---|---|---|---|
| View 10, the four modes (dh/02, dl/01, ph/03, pl/03) | 2.5, 2.5, 2.5, 2.5 | 4, 4, 4, 4 | new 4 of 4 |
| The door camera, the four modes (dh/03, dl/02, ph/04, pl/04) | 2.5, 2.5, 2.5, 2.5 | 4, 4, 4, 4 | new 4 of 4 |
| View 16, The Spring west (dh/01, dl/04, ph/01, pl/01) | 3.5 | 3.5 | tie 4 of 4 ("no visible difference") |
| View 15, Vivacity (dh/04, dl/03, ph/02, pl/02) | 4 | 4 | tie 4 of 4 |

**New 8 : old 0 : tie 8**, and every tie is a control view the flag does not touch. The judge's reasons for the new
side: "sliding doors, lit lobby with people, tiled forecourt, bollards, bench, tree"; for the old: "flat dark-blue
glazing, blank slab, flat colour ground patches, chunky planters". Nothing broken was seen on either side (no black
patches, z-fighting or floating objects). The judge first reported the desktop Low folder's rows against the wrong
sheet numbers; asked to read that folder again one file at a time (without being told which rows were in doubt), it
gave the rows above, which agree with what the files show. Weak spots the judge named on the new side: the figures in
the hall are low-poly.

## What still reads wrong

- The mall's ground-floor wall either side of the portal is still one flat dark plane (N3-M2's; outside this fix).
- The lower third of the phone frame is the drop-off lane's plain concrete; it is a mapped road, so it was not paved.
- The figures in the hall are flat cut-outs; from the door camera they read as such.
- Built at Low and then switched to High without a rebuild, the soffit would read darker than it should (the Low
  ceiling normal leans out further); a chunk rebuilt at High is right.
