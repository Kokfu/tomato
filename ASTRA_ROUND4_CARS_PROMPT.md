# Astra, round 4 part 3: switch the airport on, then the city's parked car

Paste this into Astra (Codex) in the same worktree as before
(`C:\Users\kokfu\.codex\worktrees\improve-4\Kuching3D`, branch `claude/improve-4`, head `b2f3b387`).
Work alone; the owner is not watching. Commit locally. **Do not merge into `night/city-realism-2`, do not push.**
Your allowance is tight: do steps 1-4, write the report, and stop.

## The verdict on your second airport pass

A fresh blind reviewer (Claude Sonnet, shown only your `blind-2/` sheets) preferred the second pass on **all 8
sheets**: 4 / 4 against the accepted kerb and 4 / 4 against the first pass. Second pass 3 on desktop High and Low and
phone High, 2.5-3 on phone Low; accepted 2-2.5; first pass 2.5. It won on the planter and paved path, the queue of
cars, the people and the dark soffit.

What still caps it at about 3, on every sheet: **boxy, toy-like cars**, glossy blob shrubs, flat clean concrete and
glass with no weathering, and the muddy yellow-green ground smear. The cars came up in the full tour review too
(views 05, 10, 14, 16, 17, 18, 19: "boxy low-poly cars", "octagonal black wheels"). One shared function draws almost
all of them, so fixing it lifts many views at once. That is this part.

Leave `docs/realism/improve-4/blind/`, `keys/`, `blind-2/`, `keys-2/`, `baseline/` and `airport/`, `airport-2/` as
they are. New files go under `docs/realism/improve-4/cars/` (and `blind-3/`, `keys-3/`).

## 1. Switch `airportfix` on by default (the owner approves it by pasting this prompt)

On by default, `?airportfix=0` gives the accepted kerb, in `src/flags.ts`, `docs/FLAGS.md` and `LAB_FLAGS` like the
other street-fix flags. Re-pin any test that pins the airport chunk with the flag off (`tests/unit/s3c-airport.test.ts`,
`tests/unit/c1-flag.test.ts` if it reaches) with a comment saying why. Commit.

## 2. A better shared parked car, behind a new flag `carfix` (on by default, `?carfix=0` = today's car)

The car is `car()` in `src/world/district/IndiaStreetMesh.ts` (about 100 triangles in the structure mesh's vertex
colours; called from `Dressing.ts`, `IndiaStreetMesh.ts`, `landmarks/airport.ts`, `airportWest.ts`,
`mallCarParks.ts`, `saradiseParking.ts`). Read it and `src/v5/vehicles.ts` (the V5 sections' ~1,000-triangle cars:
their body stations and proportions are the model to learn from, not to copy wholesale).

What reads as a toy today, and what to do:
- **Wheels**: an octagon tyre and a hexagon hub stuck on the flank. Use 12-14 sides, a dark tyre sidewall ring with
  a slightly lighter rim and a recessed hub, and a dark **wheel arch** cut-out shape behind each wheel so the wheel
  sits inside the body, not on it.
- **Body**: a slab extruded across the car. Give it a rounded shoulder (a bevel or one extra station along the belt
  line and the roof edges, narrowing the top), a body-coloured bumper line front and rear, and side mirrors.
- **Glass**: one flat dark colour. Darken the lower edge and lighten the top (sky reflection) with vertex colours;
  dark window rubbers and pillars.
- **Paint**: use the colours of a real Kuching car park: mostly white, silver and grey, then black, a few red, dark
  blue and maroon; not saturated toy colours. Slight per-car brightness variation.
- **Contact shadow**: a soft dark patch under each car (a few triangles, darker in the middle), so cars sit on the
  ground instead of floating. Keep it out of the GTAO pass's problems: the mesh needs normals.
- Keep the footprint (about 4 x 1.7 m): the collision boxes assume it. Keep the three body shapes (hatchback, saloon,
  MPV) and the same `Parked` input, so no caller changes.

**Budget, this matters:** car parks hold hundreds of cars (the airport's 359, Saradise's, The Spring's 313 bays), and
the airport chunk `-2_30` is already at +10.43 % with `airportfix`. Aim for **at most about 180 triangles a car**, and
use the chunk's detail level if the builder has one (fewer triangles in far / low-detail builds). Measure on Low the
triangles of the chunks with the most cars (the airport car park chunks, Saradise, The Spring, Vivacity, Jalan
Gambier) with `carfix` on and off; each must stay within about +12 %. Draw calls flat: same mesh, same material,
vertex colours only, no new texture.

## 3. Prove it

- Shoot from a frozen `vite build` on `vite preview`, `life=0&adapt=0`, warm-up view first, desktop 1024 x 768 and
  phone portrait 390 x 844, High and Low, `carfix=0` against `carfix=1`, at tour views **05, 10, 16, 17, 18, 19**
  (the ones the reviewers named for cars), plus one close camera on a row of parked cars at Jalan Gambier for the
  notes.
- Before | after sheets in `cars/`; blind sheets in `blind-3/` (sides shuffled, keys in `keys-3/`, the same README
  rubric). **Do not judge them yourself**; a Claude session will.
- Verify: typecheck, unit tests (780 now; U1.4 is a known flake under load, rerun it alone), targeted e2e in Edge
  (`district`, `landmarks`, `m5-padungan`, `m5-waterfront`, `shader-prep`, `touch-lowprep`, `gps`, and any spec that
  reads parked cars or car-park collision), production build. Re-pin triangle tests that move, with a comment.
  Restore `docs/screenshots/gps/*.png` and delete `reports/which-cat/*.png` before committing.
- Budget table in `cars/budget.json`: per-chunk triangles and draw calls, on and off, Low and High.
- Phone A/B: skip it; write "phone A/B owed for `airportfix` (routes A, C, E, F, G, K) and `carfix` (A, C, E, F, G, K)".

## 4. Rules

- Do not touch `src/v5/vehicles.ts`, `src/vehicle/`, `src/life/` or `src/play/` (the drivable and moving cars, and the
  economy line).
- Keep each file's line endings (check `git diff --stat` for whole-file rewrites).
- No brand badges or real logos on the cars; plates stay blank or generic.

## Report

Add a section "Parked car (`carfix`)" to `docs/realism/improve-4/PROGRESS.md`, below your own text: what changed,
triangles per car before and after, the budget table, the sheets, verification, commits, and what still reads wrong.
Also note there that `airportfix` is now on by default. Commit locally and stop.
