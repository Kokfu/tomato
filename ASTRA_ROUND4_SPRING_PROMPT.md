# Astra, round 4 part 4: park `carfix`, then The Spring's entrance (the weakest tour view)

Paste this into Astra (Codex). Keep working in the same checkout as last time,
`C:\New Project Kuching\.round4-cars` (branch `claude/improve-4`, head `b2382a09`); the main repo already has that
head saved as `claude/improve-4-cars`, and `.round4-cars/` is excluded from the main repo's status.
Work alone; the owner is not watching. Commit locally. **Do not merge into `night/city-realism-2`, do not push.**
Your allowance is tight: do steps 0-4, write the report, and stop.

## The verdict on `carfix`: not preferred, switch it off

Two fresh blind reviewers (Claude Sonnet, shown only your `blind-3/` sheets) scored all 28 pairs:
**7 new : 8 old : 13 tie**; scores equal on 26 sheets, and Saradise D1 on the phone 2.5 new against 3 old.
- At tour distances the new shape barely shows. What the reviewers did see was the **colour mix**: the new palette
  (mostly white, silver and grey, as the last prompt asked; that was the prompt's mistake, not yours) made parked rows
  read as cloned white toys, and they preferred the old variety of reds, greens and blues.
- Close up at Jalan Gambier the wheels now sit inside the arches (good), but the nose is a sharp wedge and the glass a
  pale cyan.
- View 10 showed no difference at all on Low.

By the round's rule a change the blind judge does not prefer is not done.

## 0. Catch up with the main line first

`night/city-realism-2` moved again while you worked on the cars: it is at `febc23fa` (E4b pickup cargo, E5a the
dealer, E5b a home merged; all in `src/play/`, `src/ui/` and economy tests, nothing in `src/world/`). Merge it into
`claude/improve-4` (`git fetch "C:\New Project Kuching" night/city-realism-2` if your clone does not see it, then
`git merge FETCH_HEAD`). A test merge shows no conflicts. Typecheck and unit tests (the count rises above 781 with the
economy tests), commit the merge.

An economy session has started **E11a, the airport** (Arrival Hall queue, transfers) on its own branch. It may touch
the airport files later; you are not touching the airport in this part, so leave `src/world/district/airport.ts`,
`src/world/landmarks/airport.ts` and `airportWest.ts` alone.

## 1. `carfix` off by default

`?carfix=1` turns it on; `?carfix=0` and the default give the old car. Keep the code. Re-pin tests that moved back,
with a comment. One line in `docs/FLAGS.md` and `PROGRESS.md`: "not preferred 7:8:13, off; what it would need: the old
colour variety, a rounded nose, darker glass, and enough near-camera detail to show at tour distances." Do not spend
more on the car this round. `airportfix` stays on. Commit.

## 2. Native Edge, once

Last time native Microsoft Edge exited during start-up, so only Chromium Headless Shell ran the browser tests. Try the
targeted e2e once in Edge (the project's Playwright config uses `msedge` unless `K3D_CHANNEL=chromium` is set, so
unset it). If it still exits, write down the
exact error and go on; a Claude session will run Edge.

## 3. The Spring's main entrance (tour view 10), behind a new flag `springfix` (on by default, `?springfix=0` = today)

View 10 scored lowest of all 19 tour views in the round 4 baseline: **phone 2 / 2, desktop Low 2.5, High 2** (the
reviewers: "flat untextured planes and plain tile floor", "featureless slab geometry and plain polygons for glazing",
"mall frontage is a flat slab blockout"). The camera is at x 1622.9, z 2536.8 (`tools/dev/city-tour.json`); **do not
move it.** Look at `cars/desktop-high/10-the-spring.jpg` and the baseline frames of view 10: from the camera, the
frame is

- a **ground-floor glass wall** that is one flat navy plane with a blank darker rectangle in the middle: no doors, no
  mullion depth, nothing behind the glass;
- a **canopy** whose underside and edge are flat, a plain white column, and plain white cladding above;
- a **forecourt** of a few huge flat beige polygons filling the lower half of the frame;
- two **planters** that are green boxes on grey boxes.

What to make it read as (use the licensed photo "The Spring Shopping Mall Kuching" by TheSpringKuching, already in
`public/reference/manifest.json`, and `docs/south/s3a/NOTES.md`, `CRITIQUE.md`, "What would lift them"):

- **Glazing**: framed glass bays with mullions and transoms with depth, a pair of automatic sliding doors with a
  dark mat and a door frame, and a **lit interior** behind the glass (light floor, ceiling downlights, shop fronts and
  displays suggested by blocks of colour, a few standing figures), so it reads as an open, lit mall, not a dark wall.
  Lighter reflections near the top of each pane.
- **Canopy**: a soffit with panel joints and a row of downlights, a fascia with thickness; joints in the cladding above.
- **Forecourt**: paving with a tile pattern and joints (in the ground or the `marks`-style buffer; it must read on
  Low), a drainage grating line, bollards, a bench or two, a bin, and the forecourt trees from the photo in tree grates
  or round planters, with planters that hold shrubs, not green boxes.
- Keep it walkable and keep collision honest (bollards, benches and planters collide; the doors do not open).
- The same building is seen in **view 16** (The Spring west) and **view 15**'s neighbourhood: check they do not
  regress.

Code: `src/world/landmarks/theSpring.ts` and `springAround.ts` (the `malls` and `places` flags already build it),
shared V5 kit and atlases, vertex colours, no new material, no new texture unless it goes in an existing atlas. Keep
the real tenant boards already verified in the photo; add no other real business names or logos. Every mesh needs a
`normal` attribute (else black at High). Budget: about +12 % triangles in the chunks it touches, draw calls flat.

## 4. Prove it

- Shoot from a frozen `vite build` on `vite preview`, `life=0&adapt=0`, warm-up view first, desktop 1024 x 768 and
  phone portrait 390 x 844, High and Low, `springfix=0` against `springfix=1`, at views **10, 16 and 15**, plus one
  closer camera at the doors for the notes. Before | after | photo sheets in `docs/realism/improve-4/spring/`.
- Blind sheets in `blind-4/` (sides shuffled, keys in `keys-4/`, the same README rubric). **Do not judge them
  yourself**; a Claude session will.
- Verify: typecheck, unit tests (781 plus the merged economy tests; U1.4 is a known flake under load, rerun it alone), targeted e2e (`district`,
  `landmarks`, `m5-padungan`, `m5-waterfront`, `shader-prep`, `touch-lowprep`, `gps`, and any spec that reads The
  Spring or mall collision), production build. Restore `docs/screenshots/gps/*.png` and delete
  `reports/which-cat/*.png` before committing. Budget table in `spring/budget.json`.
- Phone A/B: skip it; write "phone A/B owed for `airportfix` (routes A, C, E, F, G, K) and `springfix` (A, C, E, F)".
- Leave `docs/realism/improve-4/blind*/`, `keys*/`, `baseline/`, `airport*/` and `cars/` as they are.
- Do not touch `src/v5/vehicles.ts`, `src/vehicle/`, `src/life/` or `src/play/`. Keep each file's line endings.

## Report

Add a section "The Spring entrance (`springfix`)" to `docs/realism/improve-4/PROGRESS.md`, below your own text: what
changed, the budget table, the sheets, verification (say which browser ran), the commits, and what still reads
wrong. Commit locally and stop.
