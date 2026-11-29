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

## Result

| View | Desktop (rounds 1, 2) | Phone | Comparable | Bar |
|---|---|---|---|---|
| 15 Vivacity (new) | **3**, **3** | **3.5** | 06 Plaza Merdeka 2.5 / 3 / 2.5 | below 4, at or above its comparable: PARTIAL |
| 16 The Spring west (new) | **3**, **3** | **2.5** | 09 Satok 2.5 / 2.5 / 3 | **below 3 on the phone: the brief's stop rule** |
| 10 The Spring (frozen) | 2.5 | – | S2's 2.5 | no drop |

**View 16 scores 2.5 on the phone, below the floor of 3, and 0.5 under its comparable there.** By the brief ("Below 3 on
any new view: stop and report. Don't just commit it as done.") S3a is **STOPPED, not DONE or PARTIAL**: the work is
committed locally so nothing is lost, and the owner / coordinator decides. The desktop scores of the same view (3 and 3)
and the phone's 3.5 for Vivacity suggest the problem is mostly view 16's frame in portrait (the camera stands on the
ground below the footbridge, close to the face, so a narrow portrait frame holds one giant board, a drain edge and the
booths) rather than the build, but that is one reviewer's single score and was not re-tested: re-rolling the review or
moving the frozen camera to lift the number was not done.

Options for the owner: (a) move view 16's camera back and onto the walk's end by the bus stop, so a portrait frame takes
the whole west face, canopy and car park (it is a new view, so not yet frozen in a release, but it was critiqued and
benched where it is); (b) the fixes the reviewer lists (bay lines visible from the walk, a drain cover with grating, a
smaller name board on the phone's frame); (c) accept 2.5 on the phone as PARTIAL.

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
