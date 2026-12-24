# N3-M1 "People where the player looks"

Branch `claude/n3-people`, cut from `night/city-realism-2` @ `f8c4e68a`. Pay, times, the balance and the save are untouched, and no
file under `src/world`, `src/ui`, `src/styles` or `src/vehicle` was changed.

| Item | Commit | Flag (on by default) | Code |
|---|---|---|---|
| Traffic on main roads | `4d59ed92` | `busyroads` (`?busyroads=0`) | `src/life/traffic.ts` `FillOptions.busy` |
| Walkers in view | `a1f83a05` | `people` (`?people=0`) | `src/life/lanes.ts`, `walkers.ts`, `Life.ts` |
| Round a standing vehicle | `8a042f47` | `people` | `src/life/walkers.ts` `goRound` |
| People at jobs, job words | `0c15781e` | `jobpeople` (`?jobpeople=0`) | `src/life/jobPeople.ts`, `src/play/placeWords.ts`, `Play.ts` |
| The freight test | `efdee742` | none (test only) | `tests/e2e/econ-e14-helpers.ts` |

With `people` and `busyroads` off, walkers and traffic are identical to the old code step by step (compared offline, same seeds).

## Walkers

- **Cause, as the plan says.** The goods in front of the shops stand on the straight line people walked in a five-foot way, so nearly
  every such walk was refused; India Street is a mapped area without a road, so it had no walk at all.
- In a five-foot way people now step round what stands there. Some use the ledge between the columns and the road.
- India Street has three walks abreast on each side of the canopy's columns.
- The **number of walkers is unchanged**; they are where the player sees them. Few new ones start behind a wall or the camera, and
  those left far behind or long hidden leave and come again elsewhere. Nobody appears in plain view closer than half
  their ring (28 m on Low, 38 on Medium, 45 on High), stands on a median, or vanishes while in view.
- Looking for a route is one per frame, at most about 4 ms on the PC (as before).

## Traffic

Near a motorway, trunk or primary road (70 m) the same number of vehicles is kept in a smaller ring, with more of them on that road.
Low keeps a wider ring and has fewer vehicles, so it stays quieter.

## People at jobs

- Someone waits at the kerb by the stop, off the road, and makes way like any walker. They get in or out, hand over, or take the parcel.
  They are only seen: the job's rules do not know them, and a job runs the same without them.
- A place is called by its own mapped category. A place to eat or a shop is called by its name when OpenStreetMap maps one (780 of 3302
  job places). "A kopitiam" appears only when the name itself says so. 201 places keep the old group word, because their category is too general.
- Contracts of regulars keep to the category: no real business is said to have hired the player.
- Names are looked up when a job is shown, never saved.

## The freight failure left open by N3-M4: found and fixed

`econ-e14-freight.spec.ts:20` failed again here with the same speeds as in N3-M4 (5.978 and 5.639 m/s), which led to the cause.
**It was a race in the test, not a fault of the game.**

- The test's save owns a lorry and a hatchback, and both come back at the same start point. In any frame between placing the lorry and
  measuring it, the game pushes the lorry 1.89 m aside from the hatchback.
- From there it is in line with a parked car that belongs to the hand-built Jalan China, 7.5 m of travel ahead.
- Forced in the browser: 5.977827330749088 m/s twice, the failed run's number to the last digit; 0 with the lorry measured from its own pose.
  The test now does that (`zeroToThirty(page, at)`).
- **A walker cannot cause such a contact:** a driven vehicle ignores movable obstacles in its wall test (`CollisionWorld.boxContact`).

Can a walker who stepped aside hold traffic in the road? Hardly: in 89,000 vehicle-seconds with a lorry driving among people they
held it up for 0-1 s in total. But someone whose way back was blocked by the player's standing vehicle waited as long as it stood
there (20 s seen), possibly in the road. They now go round it after 2 s (longest wait 5 s).

## People and vehicles really on screen

`tools/dev/people-probe.ts`, Medium, 1280x720, counted once a second for 20 s: nearer than 60 m (vehicles 130 m), no wall between.
Median, base -> branch; "least" is the lowest count on the branch.

| View | People | Least |
|---|---|---|
| 01 Waterfront | 2 -> 9 | 7 |
| 02 Main Bazaar | 4 -> 7 | 5 |
| 03 Carpenter Street | 0 -> 2 | 1 |
| 04 India Street | 1 -> 6 | 4 |
| 05 Jalan Gambier | 0 -> 3 | 2 |
| 06 Plaza Merdeka | 2 -> 7 | 6 |
| 12 Jalan Tun Abang Haji Openg | 2 -> 10 | 8 |
| 13 River to the DUN | 2 -> 7 | 4 |

View 03 is the thinnest: the camera stands against a wall and sees a narrow slice of the street. In a second run of 24 s its median
was 1, and it was empty for a few seconds at a time. The picture shown is one of six taken 4 s apart.

![Views 01-06, 12 and 13: left before, right after](views-before-after.jpg)

![A ride (top) and a delivery (bottom): pick-up left, drop-off right](jobs.jpg)

Vehicles in view 12, 45 s each: Medium 2 -> 4, three or more in view 49 % -> 89 % of the time; Low 1 -> 2, 22 % -> 33 %.

Walking or driving through the old town (offline, the same route and seeds): on Medium 6.7 people ahead against 2.3 at a walk, 3.6
against 2.0 at 32 km/h; on Low 2.6 against 1.1 and 1.4 against 0.9. Turning round shows no fewer than before.

## Not covered

- **Parked cars of the hand-built streets still cannot be taken.** They are part of the street meshes and walls in `src/v5` and
  `src/world/district`, which others are changing now. It needs its own turn.
- **Phone run owed**: nothing here was tried on a real or a virtual phone.
- View 14 (Jalan China) still often shows nobody: about half the time, offline.
- On Low the trunk road shows three vehicles only a third of the time, on purpose.
- Night, rain and haze: the walkers thin out at night, in rain and in haze as before.

## Checks

- Typecheck and `npm run build`: clean. `npm test`: 1062 of 1062 (new: `n3-m1-people`, `n3-m1-jobs`, one more in `n3-m4-dodge`).
- New e2e `n3-people.spec.ts`: 4 of 4 on `desktop-1920`.
- Affected older e2e: `mobile-390` 14 of 14; `desktop-1920` 67 of 71, reruns included. The four that fail, fail without
  this branch too:

  | Test | Base, untouched | Branch |
  |---|---|---|
  | `econ-e11a.spec.ts` "the queue at the Arrival Hall" and "a kapcai at the kerb" | fail 7 of 10 | fail 8 of 10, same message |
  | `driving.spec.ts:731` (more than 25 frames a second at 90 km/h) | fails 1 of 1 | fails 2 of 2 (23 fps; Remote Desktop) |
  | `m6-life.spec.ts:119` (Low preset meshes) | fails (N3-M4 notes) | fails, same check |

  In the airport tests a line that is said once is overwritten by "Loading the next area…" when the car is set down before the ground
  is there. `driving.spec.ts:290` failed once in a long run and passed alone on both versions; `driving.spec.ts:448`, a known failure
  of N3-M4, passed here. `econ-e4a-touch` found a real fault: a long shop name with its street took two lines on the phone's
  job card, which then had to scroll. The card now leaves out the street in that case (the HUD and the GPS keep it). That fix came
  last: after it only `econ-e4a-touch`, `econ-e6a` and `m7-play` (both sizes), `econ-e6c-touch` and `n3-people` were run again.
- `m7-play.spec.ts` "any parked vehicle can be taken" failed 9 of 9 late runs here and 3 of 7 on the base, at the step that runs into
  a vehicle of the traffic. The test drove straight at the nearest one and met a wall in a bend, or was set down inside a queue.
  By main roads there are now more vehicles, so more of both: 14 hits in 25 chases here, 17 in 20 on the base. A vehicle that is hit
  stops and hoots as before. The test now takes one with room behind it and tries the next after a miss (eight at most): 5 of 5.
- Two of the first runs of the new spec failed for real reasons and were fixed: at 4 of 1396 central job places nobody could stand,
  because the lane fills the space between its walls (they now wait at its edge); and two mistakes in the spec itself.

### Bench

Edge, Vulkan, GTX 1650, Medium, bench lock held, 2026-12-24, over Remote Desktop, so frame times say nothing; the game's own work per
frame (timed systems plus the render call) does. Order base, branch, branch, base; base = a build of `f8c4e68a`.
`node tools/dev/drive-bench.ts --port=4180 --scenarios=A,B,E --runs=2`. Raw: `D:/Projects/tomato-builds/bench-out/n3m1`.
Each cell: the two base runs -> the two branch runs.

| Scenario | own work ms | life ms | render call ms | avg draw calls | max tris (k) |
|---|---|---|---|---|---|
| A stationary, cold | 10.29, 9.66 -> 12.33, 10.16 | .47, .44 -> .81, .70 | 8.59, 8.14 -> 9.73, 8.20 | 264, 265 -> 262, 264 | 1159, 1167 -> 1172, 1171 |
| B Jalan China lane, cold | 11.47, 9.58 -> 11.04, 9.93 | .54, .48 -> .63, .58 | 9.51, 7.93 -> 8.96, 8.13 | 264, 266 -> 264, 265 | 1347, 1350 -> 1359, 1347 |
| E central loop, cold | 10.97, 8.10 -> 10.61, 8.95 | .55, .43 -> .79, .57 | 9.17, 6.75 -> 8.59, 7.41 | 240, 237 -> 227, 237 | 1162, 1198 -> 1195, 1213 |
| A, warm | 12.97, 10.10 -> 12.81, 10.94 | .48, .39 -> .65, .55 | 11.49, 8.94 -> 11.21, 9.61 | 371, 373 -> 369, 371 | 1365, 1363 -> 1379, 1366 |
| B, warm | 13.81, 11.36 -> 14.30, 11.85 | .56, .44 -> .71, .56 | 11.98, 9.86 -> 12.26, 10.29 | 364, 364 -> 364, 363 | 1444, 1432 -> 1459, 1452 |
| E, warm | 11.11, 8.43 -> 11.20, 8.74 | .54, .42 -> .78, .53 | 9.31, 7.06 -> 9.24, 7.25 | 234, 234 -> 240, 230 | 1207, 1198 -> 1210, 1180 |

- `life` costs 0.1 to 0.2 ms more per frame (0.3 ms standing still, cold), in every scenario of both pairs. That is the branch.
- The render call shows no steady difference: 0.0 ms on average in pair 1, 0.4 ms slower in pair 2, with the same draw calls and
  triangles. Runs of one build differ by up to 2.5 ms, so a small cost cannot be excluded here. Look again on the phone.
- Pair 1 (the first number of each two) was measured again at 18:23-18:53: browser tests of another chat ran during the first two
  minutes of its first base run. The whole pair ran slower than pair 2, base and branch alike, so compare within a pair only.
  The old files are in `overlapped/`; the 0.6 ms for the render call that these notes first gave did not come back in
  the new pair.


