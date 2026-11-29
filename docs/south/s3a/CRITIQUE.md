# S3a quality critique: The Spring all round and Vivacity Megamall

Rubric: `kuching-city-tour` (1–5 realism per view, a Kuching resident's eye, three worst problems as concrete fixes).
Method: one build (the S3a code, dev server, desktop Medium 1366×768, dry day 09:40, the automated browser's fixed date
2026-11-28). Each new view was put beside a comparable view of the old city from the same build, the sides shuffled and
the HUD (place name, coordinates, money, minimap, buttons, key hints) blacked out on both (`tools/dev/blind-pair.ts`), and
scored by a fresh reviewer subagent that was not told which side is new (`critique/`, keys `raw/critique-key*.json`).
**The bar (owner, S3a brief): 4 or more per new view; 3–3.5 is PARTIAL if the phone budget holds and the view is within
0.5 of its comparable; below 3 stops the milestone.**

Comparable views: for Vivacity (a mall frontage on a main road) tour view **06 Plaza Merdeka**, the old city's mall; for
The Spring's west face (a mall over its surface car park) tour view **09 Satok** (N3-M2's market over its car park).

## Round 1 (`critique/desktop-pair*.jpg`)

| Pair | Left / right as scored | Unblinded |
|---|---|---|
| 1 Vivacity ↔ 06 Plaza Merdeka | A 2.5 / B 3 | **15 Vivacity 3**, 06 Plaza Merdeka 2.5 |
| 2 Spring west ↔ 09 Satok | A 3 / B 2.5 | **16 The Spring west 3**, 09 Satok 2.5 |
| 3 view 10 S3a ↔ view 10 S2 | A 2.5 / B 2.5 | S3a 2.5, S2 2.5 (no drop) |

Worst problems named for the new views: Vivacity: the cube wall is one flat billboard with no entrance, canopy or
readable boards; the towers identical black-and-white grid slabs; flat saturated verges, the same umbrella tree repeated.
The Spring west: a long grey extrusion with boards like decals; the walkway sails flat sheets on sticks (they were
drawn brown: their undersides were unlit); smeared grass in the foreground.

## What changed between the rounds
- The walkway sails' undersides keep an upward normal (they read as sunlit white fabric, as in the photograph).
- Vivacity: a porte-cochère on four columns over the drop-off at the atrium (the main entrance, place approximate) with
  a glazed door bay; tower paint varied (white, cream, pale grey), a two-bay grey band, balconies on both long faces;
  kapcai parked in threes between the frontage palms.
- The Spring's car parks: three kapcai in some empty bays.
- View 15's camera pitched up (−0.12) to take in the towers as the photograph does (the tour JSON's first version looked
  down at the road).

## Round 2 (`critique/desktop-r2-pair*.jpg`)

| Pair | Left / right as scored | Unblinded |
|---|---|---|
| 1 Vivacity ↔ 06 Plaza Merdeka | A 3 / B 3 | **15 Vivacity 3**, 06 Plaza Merdeka 3 |
| 2 Satok ↔ Spring west | A 2.5 / B 3 | **16 The Spring west 3**, 09 Satok 2.5 |

Both pairs were judged the same city and the same visual style (`sameStyle` true in all five pairs).

## Phone round (`critique/phone-pair*.jpg`, key `raw/critique-phone.json`)

The 16-view tour shot on the owner's phone (Huawei Y9 Prime, Low, full resolution `?adapt=0`, dry day 09:40,
`tour-phone/`, `sheet-phone.jpg`), the final build. Portrait pairs, sides shuffled, only the place name, coordinates
and minimap blacked out (`blind-pair.ts --portrait`; the buttons and joystick are the same on both sides). One fresh
reviewer subagent.

| Pair | Left / right as scored | Unblinded |
|---|---|---|
| 1 Plaza Merdeka ↔ Vivacity | A 2.5 / B 3.5 | **15 Vivacity 3.5**, 06 Plaza Merdeka 2.5 |
| 2 Spring west ↔ Satok | A 2.5 / B 3 | **16 The Spring west 2.5**, 09 Satok 3 |

Its worst problems for view 16 on the phone: "a plain grey box with a giant logo stuck on" (the portrait frame takes
only the north end of the west face: the 5.4 m name board fills the top, the canopy and the other boards are cut off),
"the black stripe across the foreground looks like a rendering tear" (a dark edge on the walk at the camera's feet, probably a drain or kerb: not looked into),
and the car park "in an unlit dark band with no bays" (from the walk below the footbridge the bays are hidden behind the
booths and the kerb).

## The stop and the fix (owner, 2026-11-29: "Fix, then S3b")

The phone round stopped S3a (view 16 at 2.5). The owner asked for view 16 to be fixed in the same branch and reviewed
again. What was real and what changed:
- **The "black stripe / rendering tear"** was Persiaran Spring's **open monsoon drain**, seen edge-on 10 m in front of
  the old camera (N1-M4's StreetEdges infers a footpath and an open drain beside every tertiary road). The roads of The
  Spring's own frontage now have a **covered drain**: concrete slabs end to end with a steel grate every third slab
  (Persiaran Spring 1237952410 / 1237952402, the two slip roads 838287818 / 838287819, and Jalan Simpang Tiga's east
  carriageway along the car parks 1570540876 / 1570540875). It is approximate: OSM maps no drain.
- **Bay lines:** a darker tarmac is now under each bay, the dividers are 0.16 m wide (were 0.12 m), and a line runs
  along the back of each row. Seen from above, the bays read clearly. At eye level they read within about 15 m, and not
  from 40–60 m away: ground lines that far off are thinner than a pixel at a grazing angle. So the car park reads from
  the walk as rows of cars.
- **The frame:** view 16 moved back from x 1362, z 2483 (the walk between the two car parks, 17–30 m from the face) to
  **x 1343.1, z 2470, yaw −2.103, pitch 0**. That is on the footway (way 1323740758) at the foot of the footbridge
  steps, by the bus stop on Jalan Simpang Tiga, 70–150 m from the face. A portrait frame there holds the whole west face
  from the name board to its south end, with the canopy, boards, the sail walk and the car park, and the name board no
  longer fills it. The spot is on the ground and the player can walk to it. The bench's standing scene H moved with it.

### Fix round (`critique/fix-*-pair.jpg`, key `raw/critique-fix.json`)

The same build for both sides (the fix's code; desktop Medium 1366×768 and the phone's Low tour at full resolution, dry
day 09:40). View 16 was set against 09 Satok, sides shuffled, only the place name, coordinates and minimap blacked out.
One fresh reviewer with the same prompt as the earlier rounds and no hint of what changed. The scores are reported as
given; the review was not re-run.

| Pair | Left / right as scored | Unblinded |
|---|---|---|
| Phone: Satok ↔ Spring west | A 2.5 / B 3 | **16 The Spring west 3**, 09 Satok 2.5 |
| Desktop: Spring west ↔ Satok | A 3 / B 3 | **16 The Spring west 3**, 09 Satok 3 |

The worst problems it named for view 16 are now common to the old city:
- the grass texture bleeding onto the paving at the lawn's edge;
- flat grey cladding with black ribbon bands and boards that look small;
- the footbridge steps, which read as a floating ramp because no supports or roof are drawn.

The drain and the bays are no longer named.

## Result

| View | Desktop | Phone | Comparable (same build) | Bar |
|---|---|---|---|---|
| 15 Vivacity (new) | **3**, **3** (rounds 1, 2) | **3.5** | 06 Plaza Merdeka 2.5 / 3 / 2.5 | below 4, at or above its comparable: PARTIAL |
| 16 The Spring west (new, reframed) | **3** (fix round; 3, 3 at the old spot) | **3** (fix round; 2.5 at the old spot) | 09 Satok 3 / 2.5 | below 4, at or above its comparable: PARTIAL |
| 10 The Spring (frozen) | 2.5 | – | S2's 2.5 | no drop |

Neither new view reaches 4. Both now hold the floor of 3 on desktop and phone and score at or above the old city's
comparable mall and market views. By the brief's rule S3a is **PARTIAL** (the phone budget: NOTES.md).

## What would lift them (the reviewer's lists, most of it common to the old city)
1. **Signs as lit boxes with depth**, not boards flush on the wall (both malls, and Plaza Merdeka): a sign backing box and
   night glow. The board system draws flat quads only.
2. **Vivacity's cube wall** needs its ground-floor entrances, canopy and lit name at eye level; the frontage verge is an
   empty lawn where the photograph shows a planted strip with shrubs and flowering beds (the mapped plot is
   `landuse=retail`; the generator's ground there is a lawn).
3. **Ground textures and verges** (blurred grass near the camera, flat saturated medians, identical umbrella trees in rows):
   the same complaint every tour since S2 and on old-city views alike.
4. The Spring west: the car park reads small from the walkway; a camera on the footbridge deck (where the photograph
   was taken) would show it as the photograph does, but the game puts a teleported player on the ground.
5. Towers: more facade variety (colour panels, AC ledges) and the podium-top garden the photograph shows.
