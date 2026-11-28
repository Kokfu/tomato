# Icons round 4: bronze crocodiles refined to the owner's close-up

Round 3 (`docs/night2/crocs/NOTES.md`) got the place right (the riverside steps by the Darul Hana Bridge) but the pose
wrong: it draped the crocodiles head down along sloping cheek blocks. The owner's close-up (a stock photograph, looked
at only, not stored) shows the real form. Flag `icons`; the stepped terrace is unchanged.

## What the close-up shows, and what was built
| Photo | Built (`src/world/landmarks/crocodiles.ts`, `PLINTH` in `src/world/icons/places.ts`) |
|---|---|
| A square concrete plinth at the terrace edge, level on top | A level block 1.9 m (bank-ward to river-ward) x 1.0 m, top 0.3 m above the promenade, over the top steps, down to the river bed; solid to walkers |
| A straight body, not draped: tail resting on the plinth, rising to the raised head held out over the water | A straight loft rising about 8 degrees from the tail tip at the plinth's back; the head and the front of the body 1.4 m beyond the plinth |
| Short clawed front legs at the plinth's river end; hind legs tucked | Bent front legs with three claws each, standing on the plinth near its edge; short hind legs |
| Jaws wide open: a long upper jaw raised steeply, the lower one near level, teeth | Upper jaw about 50 degrees up, lower jaw about level, a row of teeth along each, a dark mouth inside |
| Curled spiral knobs on the skull and the snout | Two spirals on the skull, one at the upper jaw's tip |
| Cast bronze, blue-green verdigris, round fish-scale plates with reddish-brown bronze at their edges; a low serrated ridge | Staggered verdigris plates (two greens) with scattered bronze-brown plates, a bronze underside, a low serrated bronze ridge along the back and tail (round 3's big spikes are gone) |

The close-up has the bridge pylon behind the crocodile. Seen from beside the crocodile 44 m along the steps, the
mapped pylon stands behind its head as in the photograph, so the shot is matched to that crocodile. Both crocodiles
now have this pose. Whether the photograph shows that one or the one by the bridge landing is not settled.

## Labels
- Verified form (three photographs, Mapillary): plinth, straight raised pose, open jaws, knobs, verdigris and scales,
  low ridge, short front legs.
- Approximate: every dimension and angle, the scale pattern (plates as vertex colours on the loft, not true round
  scales), the second crocodile's place, the plinth's size.
- Water jets: still not added. The pose (an open, spout-like mouth over the water) fits the blog's claim, and the
  blog's description of the pose ("propped up on two legs, heads pointed upwards, mouths opened impossibly wide") is
  now confirmed, but no source except that blog says the jets exist and its author does not say they saw them.

## Shots
`before/` = round 3's code (`fd7258b`, restored temporarily for the capture) and `after/`, same cameras
(`tools/dev/crocs-views.json`): c1 = photo 2 (along the steps from the bridge), c2 = photo 1 (behind the crocodile,
across the river), c5 = photo 3 (beside the crocodile, past its head to the bridge pylon), c3 = the Mapillary view, c4
from above. Sheet: `before-after.jpg`.

## Numbers
Model (terrace, two plinths, two crocodiles): 1,526 -> 1,878 triangles. Chunk `0_-1`: 95,662 (95,914 with `?icons=0`).
One mesh, shared landmark material, no new program.

## Checks
`npm run typecheck`; `npm test` 344/344; e2e (port 5176) icons, landmarks, m5-waterfront, shader-prep 14/14.
