# Saradise on the phone (`sarafix`), street fix round 4

Tour views 17 (Saradise D1) and 18 (A2 front) on a 390 px phone frame: about 45 % of the frame was bare grey
carriageway and 35 % sky, and the block's ground floor read as white wall with dark openings and two small yellow
boards. The cameras (17 at x 2003, z 5940.5; 18 at x 2028, z 5796.5; both looking west) are where they were. Flag
`sarafix`, on by default, needs `saradise`; `?sarafix=0` is S3b's Saradise.

Code: `src/world/district/saradiseFix.ts` (pure: the flag, where every mark lies, the bars across a carriageway, each
lot's board; unit-tested), `src/world/district/SaradisePaint.ts` (draws the paint into the chunk's road-marking mesh,
one call in `RoadBuilder.ts`), `src/world/landmarks/saradise.ts` (the ground floor).

## What the frame was, and what it is now

| Before (`?sarafix=0`) | Now |
|---|---|
| bare asphalt on the thirteen one-way loop roads | a white edge line either side, 0.22 m inside the carriageway's edge, broken at the mouths of side roads and aisles |
| nothing that says one-way | 45 straight arrows (4.5 m long, the first 22 m from a way's start, then every 36 m), only where the road is straight and clear of every other carriageway, and only on ways the chunk data flags one-way |
| nothing across the road | 27 crossing sites (one for a road of 60 to 120 m, one more for every further 80 m): a yellow-barred speed hump, then 5.5 m on a zebra of six white bars. The hump is paint: a car does not feel it |
| a dark sign band with only the mapped shops' small boards | a signboard on nearly every lot (one lot in nine has none) in one of eight paints between two thin trims, never the neighbour's paint; no lettering. The mapped shops' boards (OSM names) hang over them as before |
| a five-foot way as bright as the sunlit wall | the way in shade: back wall, ceiling and roller shutters darker than the columns |
| dark teal glass | lit shop windows: the bright head of the shop over the transom with its strip light, a darker door pane, a poster on two panes in three |
| the far form: one dark band | the far form keeps each lot's board, so the colours do not pop when a block comes near |

Views 17 and 18 each get an arrow 8 to 13 m ahead of the camera and a hump and zebra 27 to 35 m ahead (the unit test
pins both), and the row of boards along the block.

## Honesty

- **Real (OpenStreetMap):** the roads, that each is one-way and which way (the order of the way's nodes; flag 8 in the
  chunk data, checked by the unit test for every piece in the six chunks), the blocks' outlines, the mapped shops' names.
- **Approximate, all of it:** no licensed photograph of Saradise exists (`district/saradise.ts`, S3b's notes), so where
  each arrow, hump and crossing lies, the edge lines, every board's paint and what is behind the glass are a rule: what
  a Kuching commercial centre of the 2010s has on its internal roads and shopfronts. No name, logo or lettering was
  added. For that reason the sheets are before | after, with no photograph cell.

## Three things worth knowing

1. **Road paint belongs in the road-marking mesh.** The first plan put it in the car park's own mesh
   (`landmarks/saradiseParking.ts`); paint in any other mesh is hidden by the road's polygon offset at a low viewing
   angle (round 3's finding, `CatJunctionPaint.ts`). So the paint is drawn in `RoadBuilder`'s per-road pass, on the
   ribbon's own surface: the ribbon is two flat triangles between cross-sections draped at its edges only, and
   `SaradisePaint.ts` takes its height from those, not from the terrain in mid-road.
2. **The chunk data clips each road at the chunk's edge**, so stations along the chunk's piece are not the way's. The
   marks are laid out once along the whole way (`SARADISE_ROADS`, world metres) and each is drawn by the chunk its
   middle lies in.
3. **A rule's own check missed its last sample.** The first version of `clear()` stepped along a stretch in 1 m steps
   and could stop up to a metre short of its end; the unit test found a zebra whose far edge lay in the mouth of a back
   lane (way 1000434477). It samples both ends now.

## Budget (Chrome, `chunk-tris.mts`; `budget.json`)

| Chunk | Low off | Low on | | High off | High on | |
|---|---|---|---|---|---|---|
| 7_22 (Block A2) | 59,794 | 61,693 | +3.2 % | 86,064 | 87,963 | +2.2 % |
| 7_23 (Block D1) | 57,577 | 58,830 | +2.2 % | 72,848 | 74,101 | +1.7 % |
| 6_22 | 41,972 | 42,327 | +0.8 % | 64,605 | 65,006 | +0.6 % |
| 6_23 (the west blocks) | 54,302 | 57,115 | +5.2 % | 73,263 | 76,076 | +3.8 % |
| 5_23 | 21,430 | 21,534 | +0.5 % | 35,562 | 35,666 | +0.3 % |

Meshes 15, 15, 15, 15, 14 on Low and 22, 22, 22, 22, 21 on High in both arms. On phone Low view 17 draws 62 calls and
view 18 draws 72 in both arms (208,766 -> 213,974 and 232,394 -> 237,808 triangles in view). No new mesh, material or
texture.

## Sheets

`dh/`, `dl/`, `ph/`, `pl/` (desktop 1024 x 768 and phone 390 x 844, High and Low): before | after strips of views 17 and
18, two closer cameras (`sa-d1-front`: x 1950, z 5937, D1's ground floor; `sa-a2-crossing`: x 2016, z 5795, the hump
and zebra by Block A2) and the control view 16 (The Spring west, which the flag does not touch), and `pairs.jpg` of
each. Shot from the frozen build `sf4-sara` on `vite preview`, `life=0&adapt=0`, the warm-up view first, in Chrome,
the arms alternating. `blind/` holds the shuffled sheets, `keys/` their keys. Views: `tools/dev/street-fix/sara-views.json`.

## Blind verdict (a Sonnet judge, told neither the flag nor what changed; 20 sheets, sides shuffled)

| Sheets | Old (`?sarafix=0`) | New | Preferred |
|---|---|---|---|
| View 17, the four modes (dh/03, dl/03, ph/02, pl/03) | 3, 3, 3, 2.5 | 3.5, 3.5, 3.5, 3.5 | new 4 of 4 |
| View 18, the four modes (dh/04, dl/02, ph/03, pl/04) | 3, 2.5, 3, 3 | 3.5, 3.5, 3.5, 3.5 | new 4 of 4 |
| D1's ground floor (dh/02, dl/05, ph/05, pl/05) | 2.5, 2.5, 3, 3 | 3.5, 3.5, 3.5, 3.5 | new 4 of 4 |
| The crossing by A2 (dh/05, dl/04, ph/04, pl/01) | 2.5, 3, 3, 2.5 | 3.5, 3.5, 3.5, 3 | new 4 of 4 |
| View 16, The Spring west, the control (dh/01, dl/01, ph/01, pl/02) | 3 | 3 | tie 4 of 4 ("identical") |

**New 16 : old 0 : tie 4**, and every tie is the control view. The judge's rows were checked against the keys, and its
one-line description of each sheet agrees with the view the key names. Its reasons for the new side: "a hump with
crossing, an arrow, edge lines and coloured shop fascias"; for the old: "a near-black band over dark glass and grey
shutters reads as an unfinished model", "bare asphalt". Nothing broken was reported on either side (no black patches,
overlapping surfaces or floating objects).

This is the second judging. A first judge saw sheets of an earlier build with a longer arrow (6 m, a head 1.4 m wide)
and also preferred the new side 16 : 0 : 4, but named the arrow in view 17 "oversized and angled diagonally toward the
kerb". The arrow was cut to 4.5 m with a 1.1 m head, the build frozen again, every sheet re-shot and re-shuffled, and a
second judge who had seen nothing gave the table above.

## What still reads wrong

- **The posters** on the shop glass: the judge called the orange, yellow and green rectangles "placeholder colour
  blocks rather than real signage or goods" and named them on about half of the sixteen sheets. They beat the dark glass, but they are the weakest part of
  the fix; muted colours or a printed pattern would be the next step.
- **The arrow in view 17** still reads large and flat ("a graphic pasted on"). It lies on the first 35 m piece of way
  830931107, which runs 6 degrees off the long straight beyond it and 10 degrees off the camera's axis; at 8 m from a
  camera 1.6 m above the road that turns a 10 degree skew into about 45 degrees on screen. It is parallel to its own
  piece of road; the camera does not move.
- **A double line at the kerb**: the new edge line beside the covered drain's own edge reads as two lines on some sheets.
- **The boards are blank.** No lettering was drawn: only the mapped shops have names, and the block model cannot tell
  which lots those are (the places arrive after the model is built), so lettering could not be kept clear of them.
- **The lower 40 % of both phone frames is still asphalt** from the camera's feet to the arrow; that is the first-person
  camera on a road, not something paint changes.
- D1's north face is in the block's own shade, so its boards are dark at High.
- The hump is paint only (no bump, no collision), and Block D1's and A2's lane mouths did not get a crossing of their
  own (the first plan's wording): the sites are spaced along the roads instead.
