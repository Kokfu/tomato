# The shared parked car, second try (`carfix`), street fix round 4

Every parked car in the streets, the mall car parks, Saradise and the airport is drawn by one function. The first
revision (improve-4's) was not preferred blind (7 new : 8 old : 13 tie) and stayed off; its code is gone. This is the
second. Flag `carfix`, **on by default**; `?carfix=0` is the old car, vertex for vertex (pinned by hash in the unit test).

Code: `src/world/district/parkedCar.ts` (shapes, paints and the new car), called from `car()` in
`IndiaStreetMesh.ts`. Test: `tests/unit/parked-car-mesh.test.ts`.

## What was asked, what was done

| Asked (first verdict) | Now |
|---|---|
| the old colour variety | the old car's thirteen paints and the same pick per car, with a small brightness step per car |
| a rounded nose | both ends tuck in on plan, the bonnet and tail slope down. Flat faces, so it reads as chamfered, not round |
| darker glass | the old teal, darker towards the foot of each pane. The old car's solid black windscreens at some sun angles are gone |
| near-camera detail | wheels inside cut-out arches, a shoulder crease with a darker flank, two framed panes a side, a grille, a rear valance, a dark patch on the ground. Only the lamps, the front plate and the arch outline are finer near the camera |
| wheels in the arches | the tyre stands 3 cm behind the body's side (unit test) |
| one shared mesh | still vertex colours in the chunk's structure mesh: no texture, no draw call |

106 triangles on Low and in far chunks, 120 near the camera at High (old car: 94). Footprint and collision boxes are the
old car's. No make, badge or logo; plates are blank. The three body shapes are generic, not measured from real models.

## Blind verdict

**New 18, old 2, tie 12** (`BLIND-VERDICT.md`: the judge's report as given, `blind/` the sheets, `keys/` the keys). About
2.5 -> 3 on sheets where cars fill the frame. The ties are the views with no cars or tiny ones (10, 16, 19). The two old
wins are view 17 on the desktop, marked low confidence.

The judged sheets come from the branch before `night/city-realism-2` was merged in. After them only comments and the
flag's default changed. The same views were shot again from the merged build (`merged/dh.jpg`, `dl.jpg`, `ph.jpg`,
`pl.jpg`): the cars look the same, so they were not judged again.

## Budget (`budget.json`, measured on the merged build)

The car alone, new against old: at most **+5.0 % on Low** and **+10.2 % on High**, both in the airport chunk `-2_30`
(80,758 -> 84,822 and 86,456 -> 95,302). Everywhere else at most +4.2 % on Low and +6.8 % on High. Meshes are flat.

**The round as a whole passes the 12 % mark in one chunk.** Against `night/city-realism-2`, `-2_30` carries `airportfix`
and the new cars together: **+16.0 % on Low** (73,132 -> 84,822) and **+20.9 % on High** (78,824 -> 95,302). Each item
kept to its own 12 %; the sum does not. The Spring's chunk 5_9 is next at +10.0 % and +11.7 %.

## Phone

`perf-phone-26/AB-RESULTS.md`: the run of 2026-12-13 stopped in its fourth arm. No cost seen on any route, the airport
drive (22.9 against 22.9 ms p95) and kerb (19.9 against 20.1) included, but those two rest on one on arm. **A full run of
routes G and K is owed.**

## What still reads wrong

In the judge's words: the cars are still "simple boxes with a thin lamp or grille and no mirrors, handles"; the rows are
"too uniform" (no pickups, vans or dirt). The wheels are eight-sided and show it from close by. On the phone the nose
corner in view 05 is a plain slab.
