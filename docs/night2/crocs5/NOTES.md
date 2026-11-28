# Icons round 5: the bronze crocodiles, one more pass against the close-up

Round 4 (`docs/night2/crocs4/NOTES.md`) set the pose (straight, on level plinths, jaws open over the water). Compared
again with the owner's close-up (a stock photograph, looked at only), three things were off and were fixed in
`src/world/landmarks/crocodiles.ts`. Flag `icons`; the plinths, the stepped terrace and "no jets" are unchanged.

| Was (round 4) | Photo | Now |
|---|---|---|
| Body high above the plinth on long straight legs | Belly on or just above the block; short bent legs, elbows out, flat clawed feet beside the body; low and heavy | The axis runs nearly level over the plinth (3 degrees, belly about 0.05-0.1 m above it) and lifts to about 20 degrees from the front legs forward; short two-piece legs with the elbows out and flat bronze feet with three claws |
| Upper jaw steep (about 50 degrees), lower jaw level, short and thick | Long, narrow jaws reaching forward, both open, teeth along both | Jaws 0.6 m long, tapering to a narrow tip; the upper lifted about 30 degrees, the lower about 15 down (a 45-degree gape); a row of teeth on each; bronze worn tips |
| Bright saturated green in big blocks | Darker, duller teal verdigris; warm bronze-brown at scale edges, ridges and worn parts | Three dull teal shades; each loft quad split into a face and an edge triangle in staggered rows (bronze-brown on about a quarter of the edges), finer rings (every 0.12 m, 14 round), a dark bronze underside, bronze feet, jaw tips, knob turns and ridge tops |

**The gape:** the request asked for 25-35 degrees between the jaws. Measured on the photograph, the jaws' inner edges
open much wider than that (the upper jaw rises about 40 degrees, the lower falls about 30). 45 degrees was chosen as a
compromise: the jaws now reach forward rather than gape upwards, but the mouth still reads as wide open, as in the
photograph. Easy to change: the two `jaw(...)` angles in `crocodile()`.

## Shots
`before/` = round 4 (`7195e74`), `after/` = this round, same five cameras (`tools/dev/crocs-views.json`; c5 = the
close-up's view). Sheet: `before-after.jpg`.

## Numbers
Model (terrace, two plinths, two crocodiles): 1,878 -> 3,282 triangles, from the finer scales. Chunk `0_-1`: 97,066
(95,914 with `?icons=0`: +1.2 %). One mesh, shared landmark material, no new program.

## Checks
`npm run typecheck`; `npm test` 344/344; e2e (port 5176) icons, landmarks, m5-waterfront, shader-prep 14/14.
