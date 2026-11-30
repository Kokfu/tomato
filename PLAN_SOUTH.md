# Kuching 3D: plan for roundabouts, a bigger map and four places (draft for the owner's review)

Written 2026-11-28 on `night/city-realism-2` (last commit `1ce6b8e`). **Nothing here has started.** The owner reviews it, answers
the questions in "Owner decisions", and says "go". The rules, budgets and tools of `PLAN.md` / `PLAN_N2.md` apply (local commits
only, frozen tour cameras, `?flag=0` switches, `kuching-verify`, `kuching-milestone`, `kuching-district` for places).

## Status

Its own worktree and branch (`perf-south`) cut from `night/city-realism-2` at `1ce6b8e`, because other sessions share the
main folder and night 3 runs in parallel (N3-M2 and N3-M3 in their own worktrees, also from `1ce6b8e`). Results in `docs/south/<milestone>/` (`NOTES.md`, `perf.json`, shots), report
`docs/south/REPORT.md`. Owner's go: 2026-11-28 ("start the fixes, roundabouts later").

| # | Milestone | Model | Status | Commit | Result |
|---|---|---|---|---|---|
| P0 | Measure the lag on the real phone | Opus 5.5 High | **DONE** 2026-11-28 | (P0 commit, see `git log -- docs/south/p0`) | Phone Low p95 A/C/E 58.8/50.3/33.5 ms (half res 31.8/30.6/25.2). GPU-bound on pixels; V5 PBR materials alone take the old town from 60 to 30 fps. 447–576k triangles are real. Budgets proposed; P1 = Web Worker. `docs/south/p0/NOTES.md` |
| P1 | No hitches | Opus 5.5 High | **DONE** 2026-11-28 | (P1 commit, see `git log -- docs/south/p1`) | Phone, 3 cold runs of C/E/F each: frames over 100 ms 9 → 4 (worst 162 → 148 ms), none from chunk building or uploads (P0's untimed stalls were major GCs of build garbage). Chunk building (all stages, landmarks, signs) in two Web Workers; main-thread build slices 46–122 → mostly 1–6 ms (11 ms once). p95 A/C/E/F 59.7/50.8/33.8/35.7 → 57.1/51.1/34.8/35.4 ms (E +1 ms). New scenario F. `?worker=0`. `docs/south/p1/NOTES.md` |
| P2 | Lighter frames | Opus 5.5 High | **DONE (budgets partly met)** 2026-11-28 | (P2 commit, see `git log -- docs/south/p2`) | Phone, 3 cold runs each: p95 A/C/E/F 62.6/50.8/34.6/34.5 → **38.9/37.8/34.6/34.5 ms**, median 35.4/29.8/22.8/23.2 → 29.5/26.8/22.1/23.4. V5 section on Low drawn with Lambert twins of its PBR materials (same shader patch), sky drawn last, Life culled per instance, V5 uploaded ahead, landmark models merged. Calls ≤ 120 in all 14 views (max 110); triangles still over 250k in 02/03/06/14 (V5 kit). p95 ≤ 33 not met: E/F are GPU-side outside the old town; P3's render scale is the lever. Blind tour critique: every view scored the same as P0. `docs/south/p2/NOTES.md` |
| P3 | Quality that adapts by itself | Sonnet 5.5 High | **DONE** 2026-11-28 (A 33.3 ms accepted by the owner; e2e has pre-existing failures) | (P3 commit, see `git log -- docs/south/p3`) | Phone, 3 cold runs each, adaptation on: p95 A/C/E/F 38.9/37.6/33.4/35.2 (P2, same day) → **33.3/31.7/29.8/30.1 ms** (one more run of the final build: 32.6/31.6/29.7/29.4), median 29.3/26.6/21.2/24.0 → 21.9/19.8/18.2/17.8. Render scale steps by a 3 s mean (floor 0.75 = pixel ratio 0.9375, held in A and C; 0.75–0.95 in E, 0.8–0.9 in F), then 65 % of traffic and walkers; tree and radius steps dropped (visible, 0.3 ms). Low: the player's car merged and Lambert. `?adapt=0`, `?lowcar=0`. Blind critique: no view drops, even forced to the floor never more than 0.5. e2e 4 failures, same on P2's commit (P1 look-ahead, P2 life culling). `docs/south/p3/NOTES.md` |
| M | Merge night 3 and the icons (owner: "Merge first, then S2.") | Opus 5.5 High | **DONE** 2026-11-28 (by day within budget; **at night the Low old town is over: owner's call**) | (merge commits, see `git log -- docs/south/merge`) | Three merges into `perf-south`: icons `43128c0`, N3-M2 `f11f151`, N3-M3 `f6df8a7`; 14 conflicts resolved (1 + 7 + 6); N3-M2's `patchPlacesData` moved into the worker's `patchChunkData`; two meeting-point fixes (the Low car and the Low twins get N3-M3's light and roof mask); the crocodiles' jets fixed for the worker (`adopt.ts`). e2e 168/178 on the merge, the 2 failures fixed / flaky and green on re-run with the 8 skipped. `worker-compare`: no new differences. Phone, day, p95 A/C/E/F **33.0/32.4/30.0/30.2 ms** (P3's build the same day 32.6/31.6/29.9/30.3); the e2e fix's look-ahead costs nothing in F. **Night: A/C 36.1/34.7–35.0 ms** (accepted by the owner 2026-11-29) against 33.4/31.9 with `?nightlight=0` (E/F 30.9/31.6, within budget); identical-picture cuts took JS +1.5 → +0.6 ms, the GPU part is the light on the pixels and needs a visible cut. Blind critiques: no view drops more than 0.5. `docs/south/merge/NOTES.md` |
| S2 | Grow the map south | Opus 5.5 High | **DONE** 2026-11-29 | (S2 commit, see `git log -- docs/south/s2`) | `DATA_BBOX` 1.476–1.584 N (origin kept): **1,242 chunks** (513), 81.4 km². OSM of 2026-11-28 (60 tiles, stale mirrors refused), Overture 2026-10-21.0 (same release). Whole chain regenerated; the old city: 328/513 chunks identical, no building changed, the rest from newer OSM (104 new landuse polygons, 4 roads) or the edge rows' new neighbours. N3-M2 ids resolve; The Spring and Bulatan Suleiman whole. Phone p95 by day A/C/E/F/**G 33.0/32.0/29.9/30.1/30.1 ms** (merge build same evening 33.2/32.0/29.8/30.2); night E/F/G **30.9/31.5/31.3**. G = Waterfront → Departure Hall kerb, 9.4 km at road speeds, 0 unbuilt frames. Start-up 6.26 s vs 6.36 s (no split needed); whole-map files 1.59 → 3.36 MB (gzip 0.60 → 1.32); worst chunk 106,524 tris (+0.06 %). Blind critique: every south view within 0.5 of its comparable (after re-placing one residential view), no tour view drops. Night A/C 36/35 ms: **accepted by the owner** 2026-11-29. Unit 385/385, e2e 178/178 (two re-runs), `worker-compare` no new differences. `docs/south/s2/NOTES.md` |
| M2 | Merge icons rounds 2–5 (owner: "Merge, then S3a.") | Opus 5.5 High | **DONE** 2026-11-29 | `b3edccc` (merge), see `git log -- docs/south/merge2` | `night/city-realism-2` at exactly `2037aba`: the event calendar, the Great Cat's Deepavali sari, smoke haze, the High water normals, the riverside steps by the Darul Hana Bridge with the bronze crocodiles on plinths (jets dropped by the icons session). 5 conflicts, all kept both sides or took rounds 3–5's crocodiles; no data file touched, nothing to regenerate. Worker path: no adopter or `MODULE_MATERIALS` needed (no build-time state left); calendar reads the same date on both threads. Phone p95 by day A/C/E/F/G **32.6/31.9/29.5/29.2/29.8 ms** (S2 33.0/32.0/29.9/30.1/30.1), 2 frames over 100 ms, neither from building or uploads. Smoke haze on Low: no measurable cost (A +0.35, C −0.3 ms, noise), no Low path needed. Unit 390/390, e2e 179/179 (E1.1 re-run), `worker-compare` no new differences, blind critique of tour 01/07/13 the same as S2 (3/3). `docs/south/merge2/NOTES.md` |
| S3a | The Spring and Vivacity Megamall | Opus 5.5 High | **PARTIAL** 2026-11-29 (both new views 3, aim 4; first stopped at view 16 phone 2.5, fixed on the owner's "Fix, then S3b") | (S3a commits, see `git log -- docs/south/s3a`) | The Spring all round (20.1 m, 4 storeys; the photograph's west face with canopy and 8 boards; NW entrance, covered walk; car-park mouths; 313 bays fitted to the mapped aisles of both car parks on darker tarmac, with static cars and kapcai, gates, booths, vents; covered drains along its frontage roads) and Vivacity Megamall (cube wall, stone and boards, atrium with porte-cochère, car-park decks and mapped ramps, four condominium towers approximate). Blind critique: **15 Vivacity 3 / 3 desktop, 3.5 phone; 16 The Spring west 3 desktop, 3 phone** after the fix (view reframed to the footbridge steps; was 2.5 on the phone), each at or above its old-city comparable; view 10 no drop. Phone p95 by day A/C/E/F/G **33.2/32.1/29.5/30.0/30.2 ms** (S2 33.0/32.0/29.9/30.1/30.1), standing at Vivacity 29.6, The Spring (new spot) 29.0; 2 frames over 100 ms, neither from building or uploads. Unit 397/397 (+1 covered-drain test), e2e full 168 + re-runs green, district + landmarks + production 12/12 after the fix, `worker-compare` no new differences. Flag `?malls=0`. `docs/south/s3a/NOTES.md` |
| S3b | Saradise | Opus 5.5 High | **ACCEPTED** by the owner 2026-11-29 ("Accept as is": views 3 desktop, 2.5 phone, at or above their comparables; phone budget holds) | (S3b commit, see `git log -- docs/south/s3b`) | No licensed photograph of Saradise exists (Commons, Openverse, Mapillary searched), so it is built from OSM and the generic Kuching shop-office, everything but the outlines, back lanes and the shops' names labelled approximate. The four mapped blocks at 4 storeys (D1's mapped levels) with walkable five-foot ways stepped lot by lot with the ground (the DEM rises under the blocks) and collision floors, columns, shopfronts, sign bands carrying the ~80 mapped OSM shops by lot and floor ("Level 1", "2nd Floor" from the addresses), window bays, pilasters, air-conditioners, back-lane mouths, roof tanks; Saradise Edge's machine-detected footprints as flat-roofed F&B blocks (stalls dropped); 504 bays along the loop roads and mapped aisles with 69 % parked cars, kapcai, lamp posts, covered drains. Blind critique, first round: 17 and 18 both 2 desktop, 2.5 phone, the generic box parked car named first every time. The owner said "Improve parked car": the shared car (Gambier, India Street, The Spring, Saradise) now has a chamfered body, raked glass cabin with pillars, wheels with hubs, lights, plates, three body types. Fresh review: **17 Saradise 3 desktop / 2.5 phone (07 Padungan 2.5 / 2.5); 18 Saradise 3 desktop / 2.5 phone (05 Jalan Gambier 2.5 / 2)**: phone still below 3. Phone p95 by day on the final build A/C/E/F/G **33.0/32.1/29.7/29.8/30.0 ms** (S3a 33.2/32.1/29.5/30.0/30.2), standing at Saradise **27.4**, no frame over 100 ms (the first series' E 30.2 was the phone: a paired run gave S3a's build 30 too). Unit 404/404, e2e 169 + re-runs (m6 settings and E1.1 fail on S3a's code too) and the car's specs 11/11, `worker-compare` no new differences (the border race only). Flag `?saradise=0`. `docs/south/s3b/NOTES.md` |
| S3c | Kuching International Airport | Opus 5.5 High | **ACCEPTED** by the owner 2026-11-30 ("Accept, start S4": view 19 at 2.5 desktop and 2.5 phone, below the brief's floor of 3, at or above 06 Plaza Merdeka's 2.5 / 2 on the same build; phone budget holds) | (S3c commit, see `git log -- docs/south/s3c`) | Built from OSM `aeroway=*` and eight Commons photographs (credited in the reference manifest). Runway 07/25, taxiways and aprons painted into the ground with draped ICAO paint, taxiway lines and holding points. The terminal behind the kerb, cut at the facade so both arrival roads and the deck are open (S2's outline covered them), with the leaf roofs over the departure deck, glazed apron faces and the name board. The control tower, jet bridges round the mapped decks, and five plain white airliners nose-in at mapped gates. A perimeter fence (2.4 m, closed against the terminal walls, 14 gates, collision) keeps the player off the airfield. 916 bays with 359 cars in the car park (the S3b rule, now a generated table). No trees on the airfield. Tour view 19 (the kerb, outside the fence) and bench scene K. Blind critique, scored once: **19 Airport kerb 2.5 desktop / 2.5 phone** vs 06 Plaza Merdeka 2.5 / 2.5; both reviewers name flat leaf-roof undersides, a dark glazing band and an empty kerb. Phone p95 by day on the final build, A/C/E/F/G **33.1/32.0/29.3/29.5/29.9 ms** (S2 33.0/32.0/29.9/30.1/30.1), K at the kerb **28.5**. A 250 ms G hitch (the bay layout on the main thread) was found on the phone and fixed. Unit 409/409, e2e full 179 passed and targeted 18 after the fix, `worker-compare` with no new differences. Flag `?airport=0`. **Fix round** (owner: "Fix, then S4"): pale slatted soffits with cross beams and struts, 3 m glass panes with sky reflection, bold mullions, transoms and door bays, a drop-off lay-by with waiting cars, bollards, zebras on the inner lane and eight travellers with suitcases, a hedge, kerbed beds and palms in place of the shrub clumps; a review subagent's seven findings fixed. Fresh blind review: **19 2.5 desktop / 2.5 phone** (06: 2.5 / 2). Phone G **29.9**, K **29.4** ms; unit 410/410, targeted e2e 20/20, `worker-compare` no new airport differences, -2_30 73.4k at Low. `docs/south/s3c/NOTES.md` |
| S4 | Docs and report | Sonnet 5.5 Medium | **DONE** 2026-11-30 | (S4 commit, see `git log -- docs/south/s4`) | README, FLAGS, LIMITATIONS, ASSETS and DATA_COVERAGE updated for the line; `docs/south/REPORT.md` with before/after sheets from existing tour shots. No game code changed. e2e full 179/179 (no re-runs), unit 409/410 (the `char-p5` U1.4 timing test; its file 51/51 alone), typecheck clean, production build succeeds. Open: roundabouts S0/S1, nothing pushed or merged into `night/city-realism-2`, the in-game credits page lacks the new consulted photographs. `docs/south/s4/NOTES.md` |
| S0 | Mark the bad roundabouts | Sonnet 5.5 | **DONE** 2026-11-30 (owner: "Use your first pass") | (S0 commit, see `git log -- docs/roundabouts/s0`) | 64 roundabouts (39 audited + 25 new from S2's growth), each shot from above and from a driver's seat on one build; sheets `docs/roundabouts/s0/sheet-1.jpg` to `sheet-6.jpg`; list, likely code causes and a first pass in `docs/roundabouts/s0/NOTES.md`. The owner adopted that first pass as S1's list (priority 1: map edge 53, 40, 41; buildings on ring or road 52, 62, 45; underpass lines 20; priority 2: buildings in islands 36, 55, 51, splitter slivers, small-ring kerbs, 50, lamps in islands; priority 3: flyovers, 9, island shapes, planting). No game code changed |
| S1 | Fix roundabouts | Opus 5.5 High | **DONE** 2026-12-01 (owner, on all five before/after sheets: "Agree, close S1"; phone A/C above S2 on the S0 build alike: a phone-condition note, not an S1 cost) | (S1 commit, see `git log -- docs/roundabouts/s1`) | S0's first pass fixed at the cause in the generator, no per-roundabout overrides. #52: mapped buildings trimmed off the ring carriageway; #62, #45: machine footprints kept 2 m off carriageways within 35 m of a ring (23 trimmed, 5 dropped); #36, #51, #55: machine footprints inside a ring dropped unless it is a mapped city block; #20: the open cut between the underpass tunnels tagged as tunnel (`markOpenCuts`, 5 ways; portals 22 → 13); slivers: splitters ≥ 8 m² and 1.2 m thick (72 → 54), the rest painted islands (`gis`, 29); ring lamps off islands (100 moved, 11 dropped); small rings: 0.22 m kerb, low tree; #50 a mini-roundabout disc (`mrb`); large islands planted in clumps. **Map grown for 40, 41, 53** (owner: "Grow both (c)"): `DATA_BBOX` one chunk row north and one column west, **1,242 → 1,316 chunks**, only the two new strips fetched (`grow-strips.ts`; OSM 2026-11-30, Overture 2026-10-21.0), the old map's chunks unchanged except `ctx`/edge furniture in its old edge row and column; map data 18.37 → 19.17 MB (+0.80 MB); 40, 41, 53 whole under the same rules (`sheet-5.jpg`). The growth exposed a traffic deadlock-breaker fault (both cars of a ring let through everything): now one car, through the ring only (`traffic.ts`); follow-up: two approaches green into one street in the synthetic all-signals test host. Re-pinned `v9-arcade` digest and `n3-m2-places` ratio (1.35 → 1.3), both checked on the old data first. Traffic: 0 stuck at nine rings on either build, give-way scenes pass. Phone p95 A/C/E/F/G: grown **34.7/33.1/30.1/29.1/29.5 ms**, ca4a679 the same evening 34.9/33.1/30.3/29.3/29.4, S2 33.0/32.0/29.9/30.1/30.1; A and C were the same on the S0 build too (34.6/33.3): phone drift, not S1. After the growth: unit 414/414, e2e 179/179, `worker-compare` no new differences, data:validate 11/11. **Open:** the all-signals traffic unit-test host lets two approaches get green into one street at once; #41's island is now bare grass where the cut-off version had palms (owner told, no change asked). Not pushed or merged. `docs/roundabouts/s1/NOTES.md` |

### How the work runs
- **One session per milestone.** A coordinating Opus session starts each milestone in a new session, one at a time, in the
  `perf-south` worktree (only one session edits it). A session never carries on into the next milestone.
- **Overlap with night 3, running in parallel:** N3-M2 rebuilds The Spring's frontage and touches `buildingType.ts`; N3-M3
  changes night lighting, rain and wet-road shaders (more GPU cost). P0 only measures, so it can run now. Before P1 and P2
  (which change chunk building, LOD and the builders), the coordinator checks what night 3 has committed and asks the owner
  whether to merge it into `perf-south` first. S3a builds on N3-M2's Spring instead of redoing it.
- **Context rule:** everything the next session needs goes in files, not chat: this Status table, `docs/south/<m>/NOTES.md`
  (what was done, numbers, pitfalls, what is left) and the decision log below. Each session starts by reading `PLAN_SOUTH.md`
  and the previous milestone's `NOTES.md`. If a session's context gets long, it writes `NOTES.md` and its partial status
  first, commits what is safe, and says so, so a fresh session can finish.
- **The test phone:** Huawei Y9 Prime 2019 (`STK-L22`), Android 10, Chrome 158, Mali-G51 GPU, on `adb`
  (`adb reverse` for the preview port; Chrome's DevTools socket via `adb forward tcp:9222 localabstract:chrome_devtools_remote`).
  From P0 on, the phone's numbers are the budget measure; the emulated bench stays as the repeatable check.
- **Quality rule for the new map (S2, S3):** the new south must look like it belongs to the city already built. Same
  building classifier, row atlas, roof and wall materials, road widths, medians, kerbs, roundabout islands, signals,
  street furniture, trees, terrain shading and day/night/rain look; no new visual style. Every S2/S3 milestone shoots
  matching views of an existing area and the new area side by side, from the same build, and critiques them in its
  `CRITIQUE.md`: a new-area view must score within 0.5 of the comparable existing view. The P2 outer-ring LOD applies to the
  whole map equally, never to the new area only.
- **Model choice:** Opus 5.5 for every milestone where the next step depends on what the last measurement or picture
  showed (P0–P2, S2, S3), because measuring, deciding and building go together and a written hand-off would lose
  detail. Sonnet 5.5 for P3 and S4, which are small and fully specified.

## What was found (facts behind the order)

- **The map today:** 1.535–1.580 N, 110.315–110.380 E = 6.9 km × 4.9 km, 513 chunks of 256 m (`src/world/config.ts` `DATA_BBOX`,
  `docs/DATA_COVERAGE.md`). Origin 1.5585 N, 110.3445 E. Generated data is about 10 MB.
- **Where the four places are** (OpenStreetMap, looked up 2026-11-28):

  | Place | Where | Inside today's map? |
  |---|---|---|
  | The Spring Shopping Mall (`way/166091377`) | 1.5348–1.5365 N, 110.3572–110.3591 E | **Cut in half by the south edge** (1.535 N). This is why tour view 10 only sees a side wall. |
  | Vivacity Megamall (Jalan Wan Alwi) | about 1.5268 N, 110.3693 E | No: 0.9 km south of the edge |
  | Saradise (BDC) | about 1.505 N, 110.361 E | No: 3.3 km south |
  | Kuching International Airport | 1.479–1.497 N, 110.334–110.377 E | No: 4.2–6.2 km south |

  So **items 2 and 3 are one job**: three of the four places cannot be built until the map grows south, and The Spring needs it too.
- **Roundabouts:** night 2 rebuilt all 39 (N2-M2). The owner says some still look wrong but did not say which. Known suspects:
  - **Cut by the map edge:** Bulatan Datuk Amar Abang Haji Suleiman (`way/54254288`) and `way/129613881` are cut in half at
    1.580 N (audit item 20). Only a bigger map fixes these; no road code can.
  - **Bulatan Abang Kipali** (`way/54244417`): the trunk underpass ways still show as lines through the island in the
    after-shot (`docs/night2/m2/before-after-top-sheet.jpg`, row 7).
  - **Padungan / Abell / Central Timur** (`way/69063568` + 7 ring ways): eight ring ways, island shape and kerbs to check.
  - **Bulatan Engleham**: a long block-roundabout with Transit Inn inside; may read as "not a roundabout" at eye level.
  - **Small residential rings** (Darul Hana, Nanas Barat, Satok, 12–25 m): islands may be too big or too small for the ring.
  - The southern roundabouts (3rd Mile, BDC, airport road) do not exist in the game yet. They will be generated by the same
    code (`tools/generate-world/build-roads-true.ts`), so **fixing the generator before the map grows** means they come out right
    the first time.

## Recommended order

| # | Milestone | Model | Why this place in the order |
|---|---|---|---|
| S0 | Owner marks the bad roundabouts | Sonnet 5.5 Medium | 30 minutes. Without it, S1 guesses. |
| S1 | Fix roundabouts | Opus 5.5 High | Small, inside the map the owner already plays; fixes the shared generator the south will use |
| P0 | Measure the lag honestly (real phone) | Opus 5.5 High | The owner feels lag now; every later number depends on this |
| P1 | No hitches: chunk building off the frame | Opus 5.5 High | Long fast drives to the airport build many more chunks per minute |
| P2 | Lighter frames: fewer triangles in view | Opus 5.5 High | Phone Low draws about 450–575k triangles today |
| P3 | Quality that adapts by itself | Sonnet 5.5 High | Safety net for weak phones |
| S2 | Grow the map south (and a little north) | Opus 5.5 High | Only after P1–P2 meet their budgets. Places need it. |
| S3a | The Spring and Vivacity Megamall | Opus 5.5 High | 1 km apart; one reference trip, one milestone |
| S3b | Saradise | Opus 5.5 High | |
| S3c | Kuching International Airport | Opus 5.5 High | Largest place: runway, apron, terminal, car parks, airport road |
| S4 | Docs and report | Sonnet 5.5 Medium | |

**Do S1 first.** It is the cheapest, you see the result in the build you already play, and S2 would otherwise copy the same faults
to a dozen new roundabouts. If the airport and malls matter more to you than the roundabouts, S2 → S3 → S1 also works, but then S1
must re-check the new southern roundabouts as well.

## Milestones

### S0: Mark the bad roundabouts
- Build the current branch; shoot all 39 roundabouts top-down and at eye level from the same build (the audit's sheets were taken
  before N2-M2, so they are out of date). One contact sheet, cells labelled `#-wayId` as in `docs/night2/audit/AUDIT.md` §2.
- The owner circles the bad cells and says in one line what looks wrong (island shape, kerb, road too thin, trees in the road,
  lines across the island, …). A screenshot from the game with the minimap visible is just as good.
- **Done when:** a list of the roundabouts to fix, each with what is wrong.

### S1: Fix roundabouts
- For each marked roundabout: find the cause in `build-roads-true.ts` (island polygon, ring width, chunk clipping, splitter
  islands, give-way lines), `TerrainBuilder` / `StreetEdges` / `RoadBuilder` (kerbs, asphalt, drains), `VegetationBuilder`
  (trees in the ring), or the OSM data (then a `data-src/overrides/roads.json` entry, and a line in the owner's to-do).
- Fix the cause in the generator, not one roundabout by hand, unless the fault is in one roundabout's data.
- Traffic must still go round: the N2-M3 roundabout give-way scenes still pass, and no vehicle is stuck at a fixed roundabout.
- **Done when:** each marked roundabout has a before/after pair (top-down and eye level, same build with `?roads=` or the old
  build) that the owner agrees with; e2e and the phone bench within budget.

### Performance first (P0–P3): why, and what similar projects do

**What our own numbers say** (night-2 bench, `docs/night2/m3/bench-m3-*.txt`, emulated phone, Low, CPU ×4, Intel UHD):
- **The map size is not what makes it laggy.** Only the chunks near the player are loaded (Low: 3×3 at full detail, 5×5 in
  all, `src/ui/GraphicsSettings.ts`), traffic has a fixed budget, and the whole-map files are about 2 MB (drive graph 0.47 MB,
  routing graph 0.51 MB, height grid 0.26 MB, overview 0.27 MB). Doubling the map roughly doubles those files and the download,
  not the cost of a frame.
- **Lag type 1, every frame: the GPU.** Rendering takes 12–20 ms of each frame; median frame 18–34 ms, p95 43–65 ms.
  The bench counts **446–575 thousand triangles** and 85–176 draw calls per frame. The 2026-11-15 measurement of the same
  preset counted 16–28 thousand, before the V5 old town, hero places, furniture, signals, medians and life were added.
  The two tools may not count the same way (`renderer.info.autoReset` is off since then), so P0 must confirm the real
  growth. One full-detail chunk is 20–44 thousand triangles (`docs/night2/m3/chunk-tris.txt`).
- **Lag type 2, stutters: building chunks on the main thread.** Single frames of 120–184 ms while driving, from
  `chunks.update`: roads stage up to 226 ms, buildings up to 395 ms, decor up to 197 ms (spread over a few frames, but slices
  of 74–150 ms remain). Worker-based meshing is listed as "not implemented" in `docs/PERFORMANCE.md`.
  A drive to the airport at 60–80 km/h crosses a new chunk every 11–15 s, so these stutters will come more often.
- **Lag type 3, rare: physics spikes** up to 75 ms in a standing scene (cause unknown).
- **Never measured on a real phone.** Every phone number so far is Edge emulation on the laptop's GPU.

**What similar projects do** (sources in the chat reply of 2026-11-28):
- **Slow Roads** (three.js, endless driving world in the browser): spreads the costly scenery generation over many frames
  instead of building it at once, reuses geometry buffers on a "treadmill" instead of creating and freeing them, uses a tiny
  custom physics engine, and changes the generated level of detail at run time to fit the player's machine.
- **Cesium 3D Tiles** (city-scale streaming): hierarchical LOD. Geometry is prepared offline into a tree; far away, one coarse
  tile stands in for many detailed ones, chosen by how many pixels of error it would cause on screen.
- **Big console open worlds (The Witcher 3, Horizon Zero Dawn):** occlusion culling plus "too small on screen, don't draw"
  thresholds; far geometry as simple stand-ins.
- **Streets GL** (OpenStreetMap 3D in WebGL2): builds tile geometry at run time and says it needs a modern discrete GPU. That is
  the warning for us: run-time building with no budget does not scale to phones.
- **three.js community:** build geometry in a Web Worker as plain typed arrays and transfer them (no copy) to the main thread;
  `BatchedMesh` with per-object LOD and culling for many different small objects.
- **WebGPU:** not yet a safe switch for phones in 2026 (three.js forum reports of regressions); stay on WebGL 2.

### P0: Measure the lag honestly
- Play the production build on the owner's phone (Huawei Y9 Prime 2019, on `adb`): serve the preview through
  `adb reverse`, drive Chrome on the phone over its DevTools socket (Playwright `connectOverCDP` or a small CDP script), and
  run scenes A, C and E there with the bench's per-stage numbers. Also run the 14-view tour on the phone once, as the
  "before" picture.
- GPU split: run scenes A, C and E at full and half render resolution. If half resolution is much faster, pixel cost (fog,
  lighting, wet roads) matters; if not, triangles and draw calls do.
- Per-layer table of triangles and draw calls in the three heaviest views (terrain, roads, buildings, V5 kit, furniture,
  trees, life, landmarks).
- Find the 75 ms physics spike.
- **Budgets for the rest of the plan** (owner to confirm): phone Low p95 ≤ 33 ms, no frame over 100 ms while driving,
  ≤ 250 thousand triangles and ≤ 120 draw calls in view on Low.
- **Done when:** a table of where the time goes, on the real phone and in the bench, and agreed budgets.

### P1: No hitches
- Chunk building may use at most about 4 ms of any frame. Two ways, in order of preference after a one-day trial on the
  roads stage (the worst one):
  1. **A Web Worker builds the geometry** as typed arrays (roads, buildings, decor) and transfers them; the main thread only
     wraps them in meshes and uploads. Needs the builders to be plain functions of the chunk data.
  2. **Bake the geometry offline** in the world generator (like 3D Tiles): the browser downloads ready meshes (compressed)
     and only uploads them. Most work moves out of the game; downloads grow (measure).
- Reuse geometry buffers between chunks (the Slow Roads "treadmill") so unloads do not churn memory.
- Prefetch and build ahead along the driving direction, further at higher speed.
- **Done when:** scenario E and a new fast-drive scenario have no frame over 100 ms from chunk building, on the bench and
  the phone.

### P2: Lighter frames
- Hierarchical LOD for the outer ring: one merged, simplified mesh per chunk (or per 2×2 chunks) for everything beyond the
  full-detail ring: box buildings, no furniture, no V5 detail, no decor. Built offline.
- Small-on-screen culling: furniture, poles, signs, stalls and graves drawn only within a short radius (some already are).
- Trees far away as flat cards or not at all on Low.
- Check that hero-place kits (V5 old town, India Street, landmarks) use their low form outside the full-detail ring.
- **Done when:** Low meets the P0 triangle and draw-call budget in tour views 01–14 and the phone p95 budget holds, with the
  tour score unchanged (no view drops below its night-2 score).

### P3: Quality that adapts by itself
- The render-resolution probe already exists. Add: if p95 stays over budget for 10 s, shrink the full-detail radius, tree
  density and life budget one step; grow them back when there is headroom. Never change geography or collision.
- **Done when:** a throttled run settles under budget without the player touching settings.

### S2: Grow the map south
- **Gate:** start only when P1 and P2 are done and their budgets hold.
- **New area (owner decides, see below):** south edge 1.476 N (airport with its runway ends), north edge 1.584 N (Bulatan
  Suleiman whole), west and east unchanged. About 6.9 km × 12.0 km = 83 km², about 1,150 chunks: **2.2 times today's map.**
- Keep the origin (1.5585 N, 110.3445 E) so every hand-built street, landmark, tour camera and saved game keeps its coordinates.
- Re-fetch OpenStreetMap, Overture and the elevation model for the new box (`tools/extract-map-data/*`). Overpass timed out in
  N2-M2: fetch in tiles, keep the old cache, record the new data date.
- Regenerate the world; the roads, roundabouts, signals, medians, bridges and drive graph cover the new area; minimap and
  credits updated; `docs/DATA_COVERAGE.md` rewritten.
- The new south is ordinary city (generated buildings, mapped roads) until S3 adds the four places. Keep it lighter than the
  centre: machine-detected box buildings, the P2 outer-ring LOD everywhere, no hand-built kit outside the four places.
- Whole-map files (drive graph, routing graph, height grid, overview) roughly double; if start-up suffers, split them into
  regions that load when the player gets near.
- **Budgets:** start-up time ≤ +20 % against S1's end, phone p95 ≤ +15 % on scenarios A, C, E, worst chunk triangles ≤ +15 %,
  data download measured and reported (expect about 2×). Add a bench scenario F: a drive from the city to the airport.
- **Done when:** you can drive from the Waterfront to the airport gate without a gap, a missing chunk or a stall; Bulatan
  Suleiman is whole; The Spring is whole; budgets hold.

### S3a / S3b / S3c: The four places (`kuching-district`, the Jalan China method)
- Each place: licensed references (`docs/MAP_SOURCES.md`), footprint and height from OSM/Overture, a lot table with
  verified/approximate labels, entrances on the real side, car parks from `amenity=parking` with parked cars, taxi/bus stops.
- **Names and brands only from OSM or a licensed photograph**; otherwise category words ("a cinema", "a supermarket").
- **The Spring:** the whole mall now inside the map; the main entrance on Persiaran Spring facing tour view 10.
  This replaces The Spring item in `PLAN_N3.md` N3-M2.
- **Vivacity Megamall:** mall block and its frontage on Jalan Wan Alwi.
- **Saradise:** the commercial area's shop-office rows, open car parks and the main block, as mapped.
- **Kuching International Airport:** runway, taxiways and apron from `aeroway=*`; terminal with the departure-hall kerb;
  control tower; car parks; the airport road. Parked aircraft in plain white with no airline markings. The runway and apron are
  fenced off for the player (or not: owner decides).
- Each place gets a new frozen tour view, so the tour grows from 14 to 18 views.
- **Done when:** each new view scores at least 4 and the phone budget holds.

### S4: Docs and report
- README, LIMITATIONS, ASSETS, DATA_COVERAGE; full e2e in the background; a report like night 2's with before/after sheets.

## Owner decisions (answer before "go")

1. **Which roundabouts look wrong?** Names, screenshots, or "do S0 and I will mark the sheet".
2. **How big?** (a) south to 1.476 N with the airport, 2.2× today's map (recommended, it is what item 3 needs);
   (b) south to 1.500 N: The Spring, Vivacity and Saradise but no airport, about 1.6×; (c) only a strip south to 1.530 N for
   The Spring and Vivacity, about 1.2×.
3. **Where does this go?** `PLAN_ECONOMY.md` (E0–E10) and `PLAN_N3.md` (night 3) are both still TODO. Recommended: this plan
   first (night 3's traffic, walkers and places then sit on the bigger map, and the economy can use the airport and malls for
   jobs), then the economy, then night 3.
4. **Airport:** can the player drive onto the runway and apron, or is it fenced?
5. **Lag:** on which device do you feel it (phone model, or the laptop)? Do the P0 budgets suit you?

## Decision log
(one line each: date-time, milestone, decision, reason)
- 2026-11-28 plan: drafted from the owner's three items; map growth and the four places merged because three places are outside
  today's map.
- 2026-11-28 plan: performance milestones P0–P3 added before S2 on the owner's request; the map grows only after the
  no-hitch and lighter-frame budgets hold.
- 2026-11-28 go: owner said start the fixes and leave roundabouts (S0/S1) for later; one new session per milestone; the new
  map must match the quality of the built city; test phone is the owner's Huawei Y9 Prime 2019 on adb. Models: Opus 5.5 for
  P0–P2, S2, S3; Sonnet 5.5 for P3 and S4.
- 2026-11-28 P0: the phone (Mali-G51, 450×875 at Low) is the budget measure. The emulated bench was too noisy on a busy
  host and overstates chunk-build cost about 3×. Proposed budgets for the owner: phone Low p95 ≤ 33 ms in A, C, E; median
  ≤ 25 ms; no frame > 100 ms while driving; ≤ 250k triangles; ≤ 120 draw calls; JS draw submission ≤ 6 ms; render scale
  floor 0.75.
- 2026-11-28 P0: P1 builds chunk geometry in a Web Worker (typed arrays), not an offline bake. A high-detail chunk is
  1.35 MB of geometry (median) against 13 kB of JSON, and a bake would multiply by presets and flags. P1 starts with a
  phone trace of the 110–214 ms untimed stalls.
- 2026-11-28 P0: suggested for P2: first a cheaper Low-tier material for the V5 section (the largest GPU cost measured on
  the phone), then the V5 kit and old-town LOD, then the outer ring.
- 2026-11-28 P1: the phone trace showed P0's 110–214 ms "untimed" frames are major GCs (81–91 ms) of chunk-building
  garbage, plus first-draw stalls; so P1 moved all chunk building into Web Workers (unchanged builders, typed arrays
  transferred) and spread GPU uploads (about 1 MB a frame); buffer reuse ("treadmill") was not needed.
- 2026-11-28 P1: working budgets were P0's proposals (coordinator). Met: no frame over 100 ms from chunk building or
  uploads in C, E, F (3 cold runs each). Not fully met: E's p95 is 1 ms worse (34.8 vs 33.8 ms, GPU side), one 11 ms
  main-thread slice (a 1024×2048 sign texture upload), and the world completes up to 1.5× slower after a teleport.
  Logged for P2; the owner confirms the budgets.
- 2026-11-28 P1: the phone's battery sat at 35–36 °C idle, so runs were gated on battery ≤ 36 °C and CPU ≤ 42 °C (P0:
  ≤ 32 °C, which only ran into its 15-minute limit tonight).
- 2026-11-28 P1: merging night 3: N3-M2's `patchPlacesData` call in `ChunkManager.fetchChunk` must move into
  `src/world/worker/chunkData.ts` (`patchChunkData`); then run `tools/dev/worker-compare.ts`. Details in the P1 notes.
- 2026-11-28 P2: the V5 Low tier is a material swap: each PBR material gets a Lambert twin that runs the original
  `onBeforeCompile` (so night 3's material changes reach Low unchanged) with an analytic sky reflection and sun glint in
  place of GGX and the environment map; `src/v5/materials.ts` is not touched. Flags `lowmat`, `lowmerge`, `lowwires`,
  `skylast`, `lifecull`.
- 2026-11-28 P2: two ideas measured and dropped: opaque draws nearest first (slower on the phone, more program
  switches) and merging the landmark models into the street's own meshes (+18–20k triangles in tour views). Mesh
  simplification of the V5 kit gives too little (301k → 262k at 2 cm); a per-block LOD waits for the night-3 merge
  (`V5Scene.ts`).
- 2026-11-28 P2: budgets reported as not met, not chased with visible cuts: p95 ≤ 33 ms means 95 % of frames at 60 fps
  on this vsync-stepped phone; E and F are 1.5 ms over and GPU-bound outside the old town. P3's adaptive render scale is
  the next lever (P0: half resolution met p95 in A, C, E). The owner may prefer "p95 ≤ 34 ms" (no frame below 30 fps
  more than 5 % of the time), which E and F nearly meet.
- 2026-11-28 P3: adaptation reads the mean frame of 3 s windows (over 22.5 ms: a step down; under 18.5 ms for three
  windows: a step up; back-off after a wrong step up), floor 0.75 of the preset's pixel ratio. Off in automated browsers
  unless `?adapt=1`.
- 2026-11-28 P3: tree-density and full-detail-radius steps measured and dropped: both show (missing planting, crowns
  without trunks at 180 m) and with the crowd step they save 0.3 ms on the phone. The crowd step is kept (invisible).
- 2026-11-28 P3: p95 ≤ 33 ms met in C, E, F; A is 33.3 ms (one vsync step) at the scale floor, so the Low old town has
  no headroom left. S2's gate is the owner's call: accept 33.3 in A, or ask for more first.
- 2026-11-28 P3: e2e on port 5174 had been testing a leftover P1 worktree server (`reuseExistingServer`, and the vite
  config ignores `.claude/**` when watching), so P2's e2e did not test P2. On a fresh server four tests fail on P2's
  commit too (P1's worker look-ahead memory bound; P2's life culling against instance counts); to be decided before S2.
- 2026-11-28 owner: accepts p95 33.3 ms in scene A (budget 33) and lets S2 start. The four e2e failures are being
  worked on in a separate session ("Fix stale e2e server and four failing tests").
- 2026-11-28 e2e fixed: each checkout runs e2e on its own port with its own fresh server (`K3D_E2E_PORT` overrides),
  and worktree dev servers watch their files again. The look-ahead was wrong, not the memory bound: P1's second block
  from 15 m/s is removed (test drive 185 → 125 chunk downloads, 112 → 96 held, no unbuilt frames, also with every
  download 3 or 8 s late). The traffic tests now check that everything on screen is drawn. S2: measure before adding a
  longer look-ahead back for the airport drives. Unit tests that need `data-src/` or a local `node_modules` fail in a
  worktree.
- 2026-11-28 owner: "Merge first, then S2." The icons, N3-M2 and N3-M3 are merged into `perf-south` before S2 regenerates
  every chunk.
- 2026-11-28 merge: done; by day the phone holds the budget. At night N3-M3's lights cost the Low old town about 2.7 ms of p95
  (A 36, C 35 ms) at the scale floor; JavaScript cuts with the same picture were kept, a Low-only cut that keeps the look was
  not found (fewer lights save at most 0.6 ms). Owner to choose: no light term on the Low old town at night, a lower night
  render-scale floor, or accept 35-36 ms there at night. S2 does not depend on it.
- 2026-11-29 owner: "Accept 36 ms at night". The owner accepts about 36 / 35 ms p95 in the Low old town at night (scenes A
  and C), with no Low-only cut and no lower night render-scale floor; the merge's open night item is closed. No code changed.
- 2026-11-29 S2: the airport box (south 1.476, north 1.584) with the origin kept; OSM refetched as a whole at one date
  (2026-11-28) rather than only the new strips, so ways crossing the old edge are consistent; Overture kept at release
  2026-10-21.0 so the old city's machine-detected footprints cannot move.
- 2026-11-29 S2: no regional split of the whole-map files (start-up on the phone did not grow: `ready` needs only the height
  grid of them), no outer-ring LOD (P2 item 4) and no longer look-ahead: by day and by night every budget held without them.
- 2026-11-29 S2: tests pinned to the old map were re-pinned only after passing on the pre-S2 data with the same code; one test
  (drive-router) was corrected to judge the edge segment its snap found.
- 2026-11-29 owner: "Merge, then S3a." `night/city-realism-2` is merged at exactly `2037aba` (icons rounds 2–5 and the black-river fix) onto S2's grown map before S3a builds The Spring and Vivacity; the crocodiles' jets and their adopter are gone with round 3, and the water normal is set whatever `?nightlight` says.
- 2026-11-29 S3a: stopped by the brief's quality rule, not marked PARTIAL: view 16 (The Spring west) scored 2.5 in the
  phone's blind critique (3 and 3 on desktop); the work is committed locally and the owner chooses between re-framing
  view 16, the reviewer's fixes, or accepting it. The camera was not moved and the review not re-rolled to lift the score.
- 2026-11-29 owner: "Fix, then S3b." The view-16 fix was done in the S3a branch:
  - the frame moved to the foot of the footbridge steps, so a portrait phone frame holds the whole west face;
  - The Spring's frontage roads get covered drains, since the open drain read as a tear;
  - the bays get darker tarmac and wider lines.
  A fresh blind review scored view 16 3 on the phone and 3 on desktop, so S3a is PARTIAL. A/C/E/F/G were not re-benched:
  nothing changed outside The Spring's chunks.
- 2026-11-29 S3a: Vivacity's four condominium towers (not mapped as buildings) are drawn from the licensed photograph with
  approximate footprints and storeys; The Spring's 20.1 m comes from the photograph's proportions against the mapped face
  length; mall car-park cars are static in the landmark mesh (LifeRender's parked-vehicle budget is far too small) with
  collision boxes, and takeable parked vehicles are kept off those car parks.
- 2026-11-29 S3b: stopped by the brief's quality rule, not marked PARTIAL: both new views (17 Saradise D1/plaza, 18
  Saradise A2 front) scored 2 on desktop and 2.5 on the phone in one blind review each, within 0.5 of their comparables
  (07 Padungan, 05 Jalan Gambier, 2.5 / 2.5). Not re-rolled, cameras not moved. E's day p95 is 30.2 ms, 0.7 over S3a's
  29.5; a paired run on the same phone gives S3a's build 30.1/30.0 and S3b's 29.8/30.2, so it is the phone's state, but it
  is reported as over. The owner chooses: accept, improve the shared parked car (named first in every pair), reframe,
  or more facade work.
- 2026-11-29 owner: "Improve parked car." The shared parked car was rebuilt in the S3b branch (all its users change: Jalan
  Gambier, India Street, The Spring's car parks, Saradise). A fresh blind review scored 17 and 18 at 3 on desktop and 2.5
  on the phone (comparables 2.5 / 2.5 and 2.5 / 2), so S3b stays STOPPED by the phone floor; the phone budget holds
  (A/C/E/F/G within 0.5 ms of S3a, Saradise 27.4). Reviews run once per round; cameras not moved.
- 2026-11-29 owner: "Accept as is." S3b is accepted with views 17 and 18 at 3 on desktop and 2.5 on the phone (below the
  brief's floor of 3, at or above their old-city comparables) and the phone budget held; no further work on Saradise.
  S3c may start.
- 2026-11-29 S3b: no licensed photograph of Saradise exists; built from OSM and the generic shop-office with every form
  labelled approximate, board names only from OSM points. Saradise Edge's machine-detected footprints drawn as F&B
  blocks (OSM and Overture addresses name Blocks 1 and 3 and a Level 2), those under 40 m² dropped. Bays laid by rule
  (OSM maps no parking at Saradise). Saradise's static obstacles are marked `prop` so the chunk builders, which now ask
  `insideStructure`, build the same in the worker as on the main thread.
- 2026-11-30 S3c: stopped by the brief's quality rule, not marked PARTIAL. The new view 19 (the airport kerb) scored 2.5 on
  desktop and on the phone, equal to its comparable 06 Plaza Merdeka. The phone budget holds (day p95 within 0.5 ms of
  S2, the kerb 28.5 ms). The airport's fence line is the aerodrome outline without the approach-light strip (no fence is
  mapped). The airliners are plain white generic twin-jets. The car park's bays are laid out by the generator and
  stored (`airportBayData.ts`): laying them out lazily at run time cost a 250 ms frame on the phone. Awaiting the owner:
  accept, a focused kerb round (leaf-roof undersides, glazing, life at the kerb), or a shared modern-front kit first.
- 2026-11-30 S3c fix round (owner: "Fix, then S4"): the kerb round was done on the same branch, without moving view 19's
  camera. A fresh blind review still scores 19 at 2.5 on desktop and the phone (06 Plaza Merdeka 2.5 / 2 on the same build),
  so S3c is stopped again. From the tour camera at the hall's west end, the new kerb life is 40-150 m away and does not
  register; the blank end wall, the road and the verge fill the frame. G 29.9 and K 29.4 ms on the phone. Awaiting the
  owner: accept, reframe view 19 closer to the kerb (an owner's call), or a shared modern-front kit first.
- 2026-11-30 owner: "Accept, start S4". S3c is accepted as it is with view 19 at 2.5 on desktop and 2.5 on the phone
  (06 Plaza Merdeka 2.5 / 2 on the same build) and the phone budget held; no further work on the airport. S4 may start.
- 2026-11-30 S4: the line is closed with docs and `docs/south/REPORT.md`; every performance and quality number is copied
  from the milestones' notes. The "after" phone sheet uses the latest shot of each view (S3a, S3b, S3c), since no single
  19-view phone tour exists. The credits-page gap and other leftovers are reported, not fixed (docs-only milestone).
