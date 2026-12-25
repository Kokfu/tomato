# N3-M1, last item: the parked cars of the hand-built streets can be taken

Branch `claude/parked-take`, from `night/city-realism-2` at `5a2a4eac`. Flag `takecars`, on by default; `?takecars=0` gives the streets of before.

## What the player gets

- The 96 cars that stand in Jalan China (19), Carpenter Street (6 in the east, 4 by the temple), Jalan Main Bazaar (33) and Jalan Gambier
  (34, its riverside car park included) are hired with E like any other parked vehicle: same fee, meter, fuel and rules.
- A car that is taken leaves its place empty: its picture and its wall go together. It stays gone while the page is open, also after
  the street has been unloaded and built again or the preset changed, and it stands there again after a reload. That is how the pool of
  `src/play/parked.ts` already worked. Nothing new is saved.
- **India Street has no parked car**: it is a pedestrian mall. The cars near it stand in Jalan Gambier. So there is nothing to take there.
- The rows of parked motorbikes in these streets stay scenery, and the four cars by the temple still have no wall, as before.

## How, and where it differs from the plan

The plan said: move the cars out of the baked meshes into the pool. They are in one shared list now (`src/world/streetCars.ts`), and the
pool offers them, but **each is still drawn by its street's own mesh until it is taken**. Then its triangles are emptied in the index
buffer and its wall is marked gone. The pool draws 6, 12 or 16 vehicles at most (Low, Medium, High), of other models: moved into it, most
of the 96 would have disappeared; as meshes of their own they would have cost draw calls.

- The section in `src/v5` reports the cars it draws. Those of Main Bazaar and Jalan Gambier are read from the chunk data.
- E reaches a street car from 1.5 m (other parked vehicles: 2.6 m), so that in the five-foot way E still opens the shop.
- A saved vehicle that stands in a street car's place keeps it: that street car is left out.
- Main Bazaar's and Jalan Gambier's cars are simple models; once taken they are the player's better model, in the same paint.

## Traffic on Jalan Main Bazaar

The traffic there drove through the parked row: motorbikes up to 0.42 m deep, cars 0.1 to 0.2 m, with the flag off too. With `takecars`
its lane now ends 0.35 m before the row (0.16 m at first: at a bend it still clipped a car by up to 0.09 m, found at the merge) (`rowLeft` in `src/life/traffic.ts`). In the browser 26 vehicles passed in Main Bazaar and 32 at
Jalan Gambier, and none touched a parked car by more than 3 cm. Jalan China is closed to traffic, as before.

## Pictures

- `parked-taken.jpg`: a car in each of the six places before and after it is driven away, High and Low.
- `parked-streets-same.jpg`: the streets before (`5a2a4eac`) and now with no car taken, no traffic and no walkers, High and Low.
  Pixel by pixel at most 0.45 % differ: clouds, trees and pot plants, which move. On Low draw calls and triangles are identical in every
  view. On High they are identical in the views taken last; in the first set a view flips between two values about 99 calls apart, on both
  builds (a pass that is drawn in some frames only).

## Checks

- Typecheck and build clean; 1080 unit tests pass (8 new: the list, the triangles, the walls, the traffic).
- `tests/e2e/n3-m1-takecars.spec.ts`, 5 of 5: a car is hired and driven out of its row through the normal input in each of the six places,
  on High and on Low, with its fee, picture, wall, the return to the street and a change of preset; a saved vehicle in a car's place; the
  five-foot way and `?takecars=0`; the traffic. The streets are closed to traffic while the test pulls out: it does not look, and in one
  run of four a passing car hit it.
- That spec found a fault that was then fixed: a car taken in Main Bazaar or Jalan Gambier was drawn again after its street had been unloaded.
- Neighbours, all passed: `econ-e14-freight` (the lane at Jalan China), `n3-people`, `street-cars`, `econ-e1b`, `m7-play`, `district`,
  `driving`, `m6-life` (37 tests); touch: `econ-e1b-touch`, `m7-play-touch`,
  `n3-hud-touch`, `nearby-touch` (6 tests).
- Phone run owed.

## Bench

Edge, Vulkan, GTX 1650, Medium, bench lock held, over Remote Desktop, 2026-12-25. Order base, branch, branch, base.
`node tools/dev/drive-bench.ts --port=4180 --scenarios=A,B,E --runs=2`. Raw: `D:/Projects/tomato-builds/bench-out/ptake`.
Each cell: the two base runs -> the two branch runs.

| Scenario | avg draw calls | max tris (k) |
|---|---|---|
| A stationary, cold | 262, 264 -> 263, 264 | 1168, 1167 -> 1166, 1168 |
| B Jalan China lane, cold | 265, 264 -> 266, 264 | 1347, 1350 -> 1359, 1349 |
| E central loop, cold | 235, 240 -> 241, 238 | 1185, 1183 -> 1231, 1182 |
| A, warm | 370, 370 -> 371, 371 | 1376, 1370 -> 1369, 1372 |
| B, warm | 364, 365 -> 366, 364 | 1462, 1448 -> 1460, 1449 |
| E, warm | 239, 237 -> 241, 236 | 1201, 1184 -> 1180, 1213 |

No steady difference in either. **The times of these four runs are not used**: another program (a Blender render) may have used the
graphics chip meanwhile, and one build's own time per frame ranged from 6 to 14 ms in one scenario. Clean runs are owed:
on 2026-12-25 from about 17:10 to 18:48 one run got started, Blender came back during it, and it was thrown away too.
A second try the same day (20:54 to 22:04) gave one clean run, of the base; Blender was there during its three earlier tries, and
no branch run got started. So **there is no comparison of script time or frame time yet**. Missing: branch, branch, base.

| Base `5a2a4eac`, one clean run, cold, Medium | script ms per frame | of which render | life | play | median / p95 frame ms |
|---|---|---|---|---|---|
| A stationary | 11.08 | 8.98 | 0.79 | 0.24 | 31.3 / 35.9 |
| B Jalan China lane | 19.06 | 14.21 | 1.73 | 0.22 | 31.3 / 68.7 |
| E central loop | 12.95 | 10.60 | 0.93 | 0.17 | 31.3 / 36.4 |

The median is 31.3 ms in all three, which looks like a cap on the frame rate (the PC was used over Remote Desktop), so frame time
taken this way would hardly show a small difference; script time is the number to compare.
