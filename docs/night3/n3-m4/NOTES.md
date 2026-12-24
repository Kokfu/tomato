# N3-M4 "Feel": walkers, kerbs, camera, phone HUD

Branch `claude/n3-feel`, cut from `night/city-realism-2` @ `685b08f7`. Each item is its own commit and can ship alone.
Vehicle damage and the second job of N3-M4 were already done before this branch.

| Item | Commit | Flag (on by default) | Code |
|---|---|---|---|
| Walkers make way | `26e2764a` | `dodge` (`?dodge=0`) | `src/life/dodge.ts`, `walkers.ts`, `Life.ts` |
| Kerbs and drains | `2f96e483` | `kerbbump` (`?kerbbump=0`) | `src/vehicle/kerbs.ts`, `RoadQuery.ts` `roadPieces`, `VehiclePhysics.ts` `ride` |
| Camera pull-in | `b0dcdc9c` | `campull` (`?campull=0`) | `src/player/cameraSolids.ts`, `ThirdPersonCamera.ts` `pull`, `ChaseCamera.ts` |
| Phone HUD | `d6549538` | none (layout) | `src/styles/main.css` |

No file under `src/world` was changed.

## What there was before

- Walkers only stood still for a horn within 10 m; a vehicle drove through them.
- Kerbs and drains were drawn but had no effect on a vehicle.
- The walking camera swept the collision walls, but could run up to 0.6 m past one for some frames, never came closer than
  0.45 m (so it was beyond a wall right behind the player, or inside the head), and knew nothing of the columns of ordinary
  shophouse rows or the upper floor over a five-foot way: the collision world has neither.

## Walkers

- Someone in the way of the player's vehicle steps to the nearest clear place beside it. From 30 km/h (8.4 m/s) they run, sooner
  and further. Afterwards they look at the vehicle for a moment and go back to their route.
- The horn: people up to 14 m ahead look round, and those in the way clear it.
- Nobody is ever inside the vehicle's body, and nobody is hurt.
- Not covered: the queue at the fritter cart and the travellers at the airport kerb (figures placed by `Life`, not walkers).
  The ambient traffic's vehicles are not dodged (they stop for people as before).

## Kerbs and drains

- The height under each wheel comes from its distance to the carriageway's edge, with the profile `StreetEdges.ts` draws for
  that class of road. The body rides over it on springs, with a soft thump.
- **It cannot hurt a load.** The ride is an offset on top of the pose: speed, position, collisions, damage and freight are
  bit-identical with the flag on and off (a unit test compares the two runs).
- Not modelled: kerbs of medians and roundabout islands, slab covers over drains, decks and bridges, kampung lanes, the V5
  street section. On Low, slip and service roads have no kerb, because none is drawn there.

## Camera

- The boom is cut at once before a wall, as wide as the view; the shoulder offset and the trailing pivot stay out of walls too.
- Columns and upper floors come from the chunk data the rows are drawn from. They hold off the camera only: nobody's walk or
  drive changes. A column that merely comes between the camera and the player does not pull the camera in.
- Squeezed short, the camera rises to look over the head, and the body is hidden within 0.52 m (shown again from 0.62 m).
- The driving camera uses the same columns and upper floors. The ferry's camera is as before.

## Phone HUD

Upright phones only; checked at 375x812 and 360x800 (Chromium touch emulation, not a real phone) in nine states: on foot, by the
car, a hire prompt, prompt and message, at the wheel, a job with a next turn, the loading note, the GPS list, the phone open.

- On foot a message covered the joystick and JUMP: it now stands above the prompts.
- At the wheel the open GPS list covered a message: the list ends above it while one shows.
- Text showed through the open phone: the card is solid on touch.
- The phone is a card laid over the HUD on purpose, so it still covers what is behind it, a message included.
- Sideways phones are unchanged and were not part of this check.

## Checks

- Typecheck and `npm run build`: clean. `npm test`: 1030 of 1030 (new: `n3-m4-dodge`, `n3-m4-kerbs`, `n3-m4-camera`). An earlier
  run beside a build failed `char-p5-g2` G2.15, a wall-clock test; that file passed 3 of 3 alone, and so did the later full run.
- New e2e: `n3-feel.spec.ts` 3 of 3 on `desktop-1920`, `n3-hud-touch.spec.ts` on `mobile-390`.
- Affected older e2e, `mobile-390`: 46 of 46 (new HUD spec included). `desktop-1920`: 79 of 82; the three failures:

| Test | Base, untouched | Branch | Verdict |
|---|---|---|---|
| `m6-life.spec.ts:119` (Low preset meshes) | fails 2 of 2 | fails 3 of 3, same message | already on the base |
| `driving.spec.ts:448` (R: the phone hint is on screen, not "Back on the road") | fails 2 of 2 | fails 3 of 3, same message | already on the base |
| `econ-e14-freight.spec.ts:20` (0-30 km/h pull must touch nothing) | passes 2 of 2 | failed 1 of 3 | **unexplained**, see below |

**The freight failure.** In the long desktop run both pulls, empty and loaded, met something (5.98 and 5.64 m/s): the two speeds
fit one standing object about 8 m ahead. It did not come back: the spec then passed twice on each version, and a temporary
probe made 56 pulls on each (14 page loads) with no contact and nothing in the lane. The branch adds no wall or obstacle, and the
kerb ride leaves driving bit-identical. But ambient traffic brakes for walkers, so a walker who has stepped aside could in
principle hold a vehicle in the road; that is not ruled out. If it fails again, log `world.collision.dynWalls` and
`life.traffic.vehicles` ahead of the lorry, and compare with `?dodge=0`.

### Bench

Edge, Vulkan, GTX 1650, Medium, bench lock held, 2026-12-24. Order base, branch, branch, base; base = a build of `685b08f7`.
`node tools/dev/drive-bench.ts --port=4180 --scenarios=A,B,E --runs=2`. Raw: `D:/Projects/tomato-builds/bench-out/n3m4`.
Each cell: the two base runs -> the two branch runs. "Own work" is the timed game systems plus the render call.

| Scenario | own work ms/frame | physics ms | camera ms | life ms | avg draw calls | max tris (k) |
|---|---|---|---|---|---|---|
| A stationary, cold | 3.94, 3.35 -> 3.44, 3.54 | .14, .11 -> .14, .14 | .10, .08 -> .09, .10 | .24, .21 -> .23, .23 | 265, 264 -> 265, 265 | 1162, 1159 -> 1162, 1162 |
| B Jalan China lane, cold | 3.63, 3.54 -> 3.56, 3.59 | .26, .23 -> .26, .27 | .08, .08 -> .09, .09 | .23, .22 -> .22, .24 | 264, 264 -> 264, 265 | 1344, 1342 -> 1341, 1340 |
| E central loop, cold | (void), 3.30 -> 3.37, 3.26 | (void), .18 -> .20, .19 | (void), .05 -> .06, .06 | (void), .21 -> .22, .22 | 232, 237 -> 234, 233 | 1165, 1172 -> 1174, 1170 |
| A stationary, warm | 3.99, 4.07 -> 4.12, 4.15 | .10, .10 -> .12, .12 | .07, .07 -> .07, .09 | .22, .21 -> .22, .23 | 373, 372 -> 373, 374 | 1374, 1373 -> 1370, 1373 |
| B Jalan China lane, warm | 4.31, 4.14 -> 4.45, 4.19 | .21, .23 -> .26, .25 | .08, .07 -> .08, .08 | .22, .21 -> .22, .24 | 366, 364 -> 366, 365 | 1447, 1432 -> 1443, 1434 |
| E central loop, warm | 3.26, 3.17 -> 3.26, 3.26 | .14, .17 -> .19, .20 | .05, .05 -> .06, .06 | .20, .20 -> .20, .21 | 241, 239 -> 237, 237 | 1180, 1172 -> 1167, 1168 |

- Draw calls and triangles: no change beyond the spread between runs.
- Physics, camera and life together cost about 0.03-0.06 ms a frame more (means of the pairs), in every scenario.
- **Void:** E cold of the first base run. All systems ran about three to four times slower and 2028 of 7999 frames passed 50 ms:
  something else was loading the PC. So E cold has one base run only.
- Frame times are capped by Remote Desktop (median 31 ms) and say nothing here. The walking camera is not in these scenarios.
- **Owed:** a run on a real phone, and a measurement of the walking camera on a five-foot way.
