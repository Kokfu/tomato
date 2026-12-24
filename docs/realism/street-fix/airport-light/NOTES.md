# The airport made lighter (2026-12-24)

`airportfix` and `carfix` each kept to the budget, but together they put chunk `-2_30` at +16.0 % (Low) and +20.9 % (High)
over `night/city-realism-2` at 685b08f7. The goal was 12 % or less on both without a visible loss. No new flag: the two
flags' own meshes got lighter, and `?airportfix=0` and `?carfix=0` still give the old ones.

| Chunk `-2_30`, triangles (`chunk-tris.mts`, `groundfix=0`) | 685b08f7 | before | after |
|---|---|---|---|
| Low | 73,132 | 84,822 (+16.0 %) | **81,104 (+10.9 %)** |
| High | 78,824 | 95,308 (+20.9 %) | **88,220 (+11.9 %)** |

Meshes: 18 (Low) and 20 (High), unchanged. High has only about 60 triangles to spare under 12 %.

## What went

- **Parked cars** (322 of the chunk's cars stand in the car park): tyres have six corners instead of eight, the top ones
  hidden in the arch. 98 triangles on Low and far away, 112 near the camera on High (before: 106 and 120). This applies to
  the shared car everywhere.
- **Cars in the car park on High:** the simpler wheel arches, and no painted dark patch under the car, because the sun's
  shadow falls there: 102 triangles. Lamps, plates, glass and paint stay.
- **West terminal glass:** the sill, the shoulder band and the reflection strips run along the wall in one piece instead
  of bay by bay.
- **West garden:** shrubs lose the underside nobody sees and have slightly fewer facets and loose leaves; the leaf
  rosettes have seven blades instead of eight (eight in the bed nearest the tour view).

## What can be seen

Sheets, before | after: `desktop-high.jpg`, `phone-low.jpg`. I compared them myself; this item had no blind judge.

- The kerb, the terminal and the garden look the same at the tour view's distance, and Low looks the same throughout.
- On High within a few metres of a parked car, the wheel arches are plainer and the shadow under the car is a little softer.
- A first version also dropped the front plate and the square lamps in the car park. That did show close up, so both came back.
- Phone run owed (routes G and K, next folder number 27).
