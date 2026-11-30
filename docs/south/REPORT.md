# Kuching 3D: south and performance report (PLAN_SOUTH.md, 2026-11-28 to 2026-11-30)

The whole line is on branch `claude/perf-south-s4-101265`, committed locally. **Nothing was pushed or deployed, and
nothing was merged into `night/city-realism-2` or `main`.** All planned milestones except the roundabouts (S0/S1, which
you deferred) are closed.

## In short

- **Lag:** in the old town, standing in Jalan China, your phone went from **58.8 ms to about 33 ms** (95th percentile,
  by day). The other drives sit at 29-32 ms.
- **Hitches:** chunk building moved off the main thread. Frames over 100 ms still happen now and then; the traced ones
  come from the GPU, not from building the city.
- **Map:** it grew south to the airport, from 513 to 1,242 chunks. You can drive from the Waterfront to the Departure
  Hall kerb.
- **Four places:** The Spring, Vivacity Megamall, Saradise and the airport. **Their new views score 2.5 to 3.5 out of 5,
  short of the plan's 4.** They are about as good as the old city views beside them. You accepted Saradise and the
  airport as they are.
- **Still over budget:** the old town at night (about 36 / 35 ms, accepted by you).

## Open this first

1. Pictures, start of the line against the end:
   [desktop](sheet-before-after-desktop.jpg) and [your phone](sheet-before-after-phone.jpg) (views 01-14).
2. All 19 views at the end: [desktop](sheet-after-desktop.jpg) and [phone](sheet-after-phone.jpg).
3. The game, from this branch's folder:

```powershell
cd "C:\New Project Kuching\.claude\worktrees\perf-south-s4-101265"
```

```powershell
npm run dev
```

   Open the address it prints and press **Start Exploring**. Drive south from the Waterfront to The Spring, Vivacity,
   Saradise and the airport. `?malls=0`, `?saradise=0`, `?airport=0` and `?adapt=0` switch things off
   ([FLAGS.md](../FLAGS.md)). If the page does not load, another server may hold the port (see open items).

## What was asked

You had three items: some roundabouts look wrong, the game lags, and the map should grow to four places in the south.
On 2026-11-28 you said to start the fixes and leave the roundabouts for later, that the new map must match the built
city, and that your Huawei Y9 Prime 2019 is the test phone.

## Milestones and your decisions

| Milestone | Commit | Status | What a player gets | Your decision |
|---|---|---|---|---|
| P0 Measure the lag | `e0afc30` | Done | Nothing in game: the lag is pixel-bound; the old town's materials are the biggest cost | "Start the fixes, roundabouts later" (before P0) |
| P1 No hitches | `0f6143b` | Done (E 1 ms worse, slower to fill in after a teleport) | Chunks built in Web Workers | - |
| P2 Lighter frames | `3d10b61` | Done, budgets only partly met | Cheaper old-town materials on Low, sky drawn last, hidden traffic not drawn | - |
| P3 Adaptive quality | `2affa44` | Done (A 0.3 ms over) | Render scale adapts; cheaper car on Low | Accepted 33.3 ms in scene A (11-28) |
| E2E fix | `438f99e` | Done | Tests now check this copy of the code; one look-ahead removed | - |
| M Merge night 3 and icons | `139fb72`, `f5224d6`, `103d603` + fixes to `4d42c50`; `7a984af` | Done; night over budget | Satok, The Spring front, mosque forecourt, night light, rain under roofs, Kuching icons | "Merge first, then S2." "Accept 36 ms at night" (11-29) |
| S2 Grow the map south | `20cee68` | Done | 1,242 chunks, 81.4 km2, to the airport | - |
| M2 Merge icons 2-5 | `b3edccc`, `3d33197` | Done | Event calendar, haze, riverside steps and crocodiles | "Merge, then S3a." |
| S3a The Spring, Vivacity | `7a068d5`, `6683cf6` | **Partial** (views 3, aim 4) | Both malls with car parks | "Fix, then S3b." (after view 16 scored 2.5) |
| S3b Saradise | `48e1dec`, `1e49ce2`, `6f326b1` | **Accepted** as is | Four shop-office blocks; a better parked car everywhere | "Improve parked car", then "Accept as is" |
| S3c Airport | `0326737`, `1465cb7`, `9b680a5` | **Accepted** as is | Airfield, terminal kerb, tower, car park, fence, aircraft | "Fix, then S4", then "Accept, start S4" (11-30) |
| S4 Docs and report | this commit | Done | This report, docs, full test run | - |
| S0/S1 Roundabouts | - | **Deferred** by you | - | "Roundabouts later" |

## Performance on your phone

Huawei Y9 Prime 2019, Low preset, **95th-percentile frame time by day in ms** (lower is better; the budget is 33).
Every number is copied from the milestone's notes; nothing was measured again for this report.

Scenes: **A** standing in Jalan China, **C** old-town block loop, **E** central-city drive, **F** fast trunk road,
**G** drive from the Waterfront to the airport.

| Measured at | A | C | E | F | G | Notes |
|---|---|---|---|---|---|---|
| **P0 baseline** (the starting game) | **58.8** | **50.3** | **33.5** | - | - | F and G did not exist |
| P1: starting game, same night | 59.7 | 50.8 | 33.8 | 35.7 | - | |
| P1 | 57.1 | 51.1 | 34.8 | 35.4 | - | |
| P2: P1's build, same morning | 62.6 | 50.8 | 34.6 | 34.5 | - | |
| P2 | 38.9 | 37.8 | 34.6 | 34.5 | - | |
| P3: P2's build, same day | 38.9 | 37.6 | 33.4 | 35.2 | - | |
| P3, adaptive quality on from here | 33.3 | 31.7 | 29.8 | 30.1 | - | one run of the final build: 32.6 / 31.6 / 29.7 / 29.4 |
| Merge: P3's build, same day | 32.6 | 31.6 | 29.9 | 30.3 | - | |
| Merge (night 3 and icons) | 33.0 | 32.4 | 30.0 | 30.2 | - | |
| S2: merge build, same evening | 33.2 | 32.0 | 29.8 | 30.2 | - | |
| S2 (grown map) | 33.0 | 32.0 | 29.9 | 30.1 | 30.1 | |
| M2 (icons 2-5) | 32.6 | 31.9 | 29.5 | 29.2 | 29.8 | |
| S3a (malls) | 33.2 | 32.1 | 29.5 | 30.0 | 30.2 | |
| S3b (Saradise, final car build) | 33.0 | 32.1 | 29.7 | 29.8 | 30.0 | the first series had E 30.2; a paired run showed S3a's build at 30 too |
| S3c (airport) | 33.1 | 32.0 | 29.3 | 29.5 | 29.9 | |
| **S3c fix round, the last measurement** | (33.1) | (32.0) | (29.3) | (29.5) | **29.9** | only G and K were run again; the others are S3c's |

Standing at each new place (S3 views; each under 33):

| Scene | Where | p95 ms |
|---|---|---|
| V | Vivacity (view 15), S3a | 29.6 |
| H | The Spring west (view 16), S3a | 28.9 at the first spot, 29.0 at the final one |
| S | Saradise (view 17), S3b final | 27.4 |
| K | Airport kerb (view 19), S3c | 28.5, then 29.4 after the fix round |

**Night** (21:00, dry; the last night measurements are from the merge and S2):

| Measured at | A | C | E | F | G |
|---|---|---|---|---|---|
| Merge, night light off (`?nightlight=0`) | 33.4, 33.5 | 32.0, 31.8 | - | - | - |
| Merge, night light on, after the cost cuts | **36.2, 36.1** | **35.0, 34.7** | 30.8, 30.9 | 31.8, 31.4 | - |
| Merge, night light off, same pairs for E and F | - | - | 30.1, 30.2 | 31.1, 30.7 | - |
| S2 | not run (accepted) | not run (accepted) | 30.9 | 31.5 | 31.3 |

S3a to S3c did not measure night.

Other points from the notes:
- **Frames over 100 ms:** P1 cut them from 9 to 4 over 3 runs each of C, E and F, none from building. Later series saw
  up to 4 each, GPU-side where traced. Two could be uploads: one in P2 (127.9 ms, after a chunk swap) and one night frame
  in S2 (118 ms, not proven). S3c found a 255-284 ms frame on the airport drive (car-park layout on the main thread) and
  fixed it.
- **Start-up** on the phone did not grow with the map: 6.36 s before S2, 6.26 s after (medians of 3).
- **Map download:** whole-map files went from 1.59 to 3.36 MB (0.60 to 1.32 MB compressed).
- **The price of the speed:** in the old town the phone runs at the render-scale floor, which is slightly soft on signs,
  thin poles and railings. In P3's blind check no view lost more than half a point.

## Quality scores of the new views

Blind reviews, 1 to 5, each new view beside a comparable old-city view from the same build, sides shuffled. "D" is
desktop, "P" is your phone. The plan asked for 4; below 3 stopped a milestone.

| New view | Round | New D / P | Comparable | Comparable D / P |
|---|---|---|---|---|
| 15 Vivacity | S3a, first and second desktop rounds | 3, 3 / - | 06 Plaza Merdeka | 2.5, 3 / - |
| 15 Vivacity | S3a phone | - / 3.5 | 06 Plaza Merdeka | - / 2.5 |
| 16 The Spring west | S3a, first spot | 3, 3 / 2.5 | 09 Satok | 2.5, 2.5 / 3 |
| **16 The Spring west** | **S3a fix, final spot** | **3 / 3** | 09 Satok | 3 / 2.5 |
| 17 Saradise D1 / plaza | S3b first | 2 / 2.5 | 07 Padungan | 2.5 / 2.5 |
| **17 Saradise D1 / plaza** | **S3b after the car** | **3 / 2.5** | 07 Padungan | 2.5 / 2.5 |
| 18 Saradise A2 front | S3b first | 2 / 2.5 | 05 Jalan Gambier | 2.5 / 2.5 |
| **18 Saradise A2 front** | **S3b after the car** | **3 / 2.5** | 05 Jalan Gambier | 2.5 / 2 |
| 19 Airport kerb | S3c first | 2.5 / 2.5 | 06 Plaza Merdeka | 2.5 / 2.5 |
| **19 Airport kerb** | **S3c fix round** | **2.5 / 2.5** | 06 Plaza Merdeka | 2.5 / 2 |

The existing tour views did not drop by more than 0.5 at any step that reviewed them.

S2's six views of the new south against old-city views (desktop and phone, south / old):

| Pair | Desktop | Phone |
|---|---|---|
| Trunk road | 2.5 / 2 | 2 / 2 |
| Residential (view re-placed inside the estate; the first placement scored 2 / 2.5 and 1.5 / 2.5) | 2.5 / 2 | 2 / 2 |
| Shop-house row | 2.5 / 2.5 | 2.5 / 2.5 |
| Roundabout | 2 / 1.5 | 2 / 1.5 |
| Junction with signals | 3 / 2.5 | 2.5 / 2.5 |
| Airport road | 2.5 / 2.5 | 2.5 / 2.5 |

Scores from different reviewers are not comparable across rounds.

## Before and after

- [sheet-before-after-desktop.jpg](sheet-before-after-desktop.jpg): left is the N2-M3 tour (`docs/night2/m3/desktop`;
  the game code is the same as at the line's start, `1ce6b8e`), right is S3c's desktop tour.
- [sheet-before-after-phone.jpg](sheet-before-after-phone.jpg): left is P0's tour on your phone, right is **the latest
  phone shot of each view, which is not one build**: S3c shot only views 06 and 19 on the phone, S3b views 05, 07, 17
  and 18, and the rest come from S3a (labelled on the sheet). Views 04 and 10 from S3a still show the older parked car.
- Views 15-19 are new, so they have no "before": see [sheet-after-desktop.jpg](sheet-after-desktop.jpg) and
  [sheet-after-phone.jpg](sheet-after-phone.jpg).
- The differences include night 3 and the icons merges, not only this plan's work.
- Nothing was shot again for these sheets.

## Final test run (S4, 2026-11-30)

All run on this branch. S4 changed no game code.

| Check | Result | Output |
|---|---|---|
| Browser tests, full suite (Edge with GPU, 1 worker, own fresh server on port 5191) | **179 of 179 passed** first time, no re-runs, 55.4 min | `s4/raw/e2e-full.txt` |
| Unit tests (`npm test`) | **409 of 410** | `s4/raw/unit.txt` |
| The one unit failure, run again with its file | 51 of 51 passed | `s4/raw/unit-rerun-char-p5.txt` |
| Typecheck | clean | `s4/raw/typecheck.txt` |
| Production build | succeeds (Vite warns that the main bundle is over 900 kB) | `s4/raw/build.txt` |

The unit failure is a timing check (`char-p5` U1.4: a character build step took 108 ms against its bound while the
laptop was busy). The same test has failed this way before and passed alone. It does not touch the map or the new places.

## Known limits

The full list is in [LIMITATIONS.md](../LIMITATIONS.md). The ones you will notice:

- New views at 2.5-3.5, not 4. On phones (Low) the whole city has flat facades, rather empty roads and no shadows.
- The Low old town at night is about 36 / 35 ms (you accepted this).
- Tour views 02, 03, 06 and 14 still draw more than the 250k-triangle budget (the hand-built old town).
- Saradise has no licensed photograph; its forms, heights and colours are guesses. The airport's fence line, widths and
  heights are estimates.
- The comparison tool `worker-compare` shows a few chunks differing at the edge of the loaded area (kerbs, footpaths,
  trees). Two main-thread builds differ the same way: a chunk is built before its neighbour's data arrives.

## Open items for you

1. **Roundabouts (S0/S1)**, deferred by you. Next step: mark which look wrong.
2. **Nothing is pushed.**
3. **The line is not merged** into `night/city-realism-2` (it already contains that branch up to `2037aba`). Merging is
   your call.
4. **The economy branches are not in this line** (`claude/econ-*`, `night/economy-1`, `econ-em`).
5. **In-game credits are behind:** the credits page does not list the Spring, Vivacity, airport or Satok photographs
   (they are in `manifest.json` and [ASSETS.md](../ASSETS.md)). They are consulted, not shipped. S4 changed no game
   code; this is a small fix to do before publishing.
6. **A known small bug:** the sun glint on the old town's Low materials uses the wrong direction (`src/v5/lowTier.ts`,
   noted by P3), probably why parked-car paint looks flat there.
7. **Not traced:** a 0.6 m gap between the car and the road surface somewhere on the airport drive (S2).
8. **Ideas that would raise the scores:** a shared modern-front kit (glass, soffits, kerb life) for the malls and the
   airport; sign boxes with depth; better verge and ground textures; reframing view 19 closer to the kerb (your call).
9. **Leftover vite servers from older sessions** are still running on this laptop, on ports 4178, 4321-4324 (P1 and P2
   worktrees), 5174 (P1) and 5176, 5177 (S3a). S4 did not stop other sessions' processes. A restart clears them.
