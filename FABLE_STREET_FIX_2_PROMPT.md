# Fable 5.2 High, overnight round 2: the streets the first run did not reach

Paste this into a new session running **Fable 5.2 High**. The owner is asleep while this runs: do not stop to ask.
Work down the priority list, commit each finished place locally, and leave a clear report for the morning.

**First, set up your own worktree:** from `C:\New Project Kuching`, create a worktree on a new branch
`claude/street-fix-2` cut from `night/city-realism-2` (bd84342 or later; it already holds round 1), e.g. with the
EnterWorktree tool or `git worktree add -b claude/street-fix-2 ..\Kuching3D-street-fix-2 night/city-realism-2`.
Do all work there. Never commit to `night/city-realism-2` or `main` directly.

## Read first

1. `docs/realism/street-fix/PROGRESS.md`: what round 1 did (Main Bazaar, the waterfront, Ewe Hai Street, Jalan
   Padungan west of the gate, the `shoprows` and `bwkerb` generator fixes), its scores, budgets and what it left.
2. The per-place notes beside it (`main-bazaar/`, `waterfront/`, `old-town/`, `padungan/`, `generators/`: `NOTES.md`
   and `GAPS.md`). Reuse round 1's tools in `tools/dev/street-fix/` (views per place, `triple-sheet.mts` for
   before | after | photo sheets, `p5-survey.mts`, `phone-ab.sh` with `OFFQ=`).
3. The research: `docs/research/street-photos/README.md` and the area files 02 (old town), 03 (Padungan and the east),
   04 (west and north bank), 05 (south). The photos are in `img/`. **Open and look at them**; where text and photo
   disagree, the photo wins. Some Commons photos are listed as "not downloaded (Commons rate limit)": fetch them one
   at a time, a few seconds apart, with a generic User-Agent, when a place needs them.
4. Source rules: `docs/MAP_SOURCES.md`. Shapes, sizes and positions come from OSM / Overture / licensed photos;
   **never Google imagery** of any kind.

## Priority order

1. **Two small bugs round 1 found** (quick, city-wide, do them first):
   - A rain tree's crown draws black when seen from directly below (the tree kit's dome normals). It shows wherever
     trees overhang a carriageway, now including Jalan Padungan.
   - Ambient traffic on Ewe Hai Street follows the old mapped centre line in `drive-graph.json`, so cars drive
     about 2 m north of the new carriageway, through the north parking bays. `drive-graph.json` is shared with the
     jobs' routing: fix it so the edge follows the redrawn street (an override that is applied when the graph is
     built is better than a hand-edited file), and prove with a test that routes, jobs and ride stops still work.
2. **Trees: the zero-cost realism package.** Antigravity compared the game's trees with the research photos,
   prototyped options and measured them: read its plan with
   `git show antigravity/trees-plan:docs/realism/trees/PLAN.md` (worktree `C:\Kuching3D-trees`; sheets
   `contact-sheet.jpg` and `proto-sheet.jpg` beside it). Opus checked its two code claims (the foliage noise adds
   `p.y` to both axes of `p.xz` in `src/world/Materials.ts`, so it bands diagonally; `bakeTrees()` in
   `VegetationBuilder.ts` reads only `gc.getX`, so Low loses the tints) and its sheets. **Do not merge or copy its
   prototype code** (`treeProto.ts`, the `?treeproto=` branches): build cleanly from the plan, behind one new flag
   `trees` (on by default, `docs/FLAGS.md`), on every preset unless noted:
   - Option A: warm-to-cool crown gradient (sunlit yellow-green tops, cooler blue-green undersides), wider per-tree
     hue spread, the 3D foliage noise fix, and the RGB fix in `bakeTrees()`. Do it together with the black-underside
     fix from priority 1: the undersides should read dark green, never black.
   - Option B: irregular silhouettes with sky gaps: 7-8 spaced lobes on `rainCrown`; 6-7 displaced `detail=0` lobes
     on `crown` with two shape variants. **Never raise `crown` to `detail=1`** (measured: 3x the scene's triangles).
     This is the fix for the "broccoli" look; it matters most.
   - Option D: bark noise on Medium/High, flared root bases, a little root darkening, and 4-5 crooked limbs on rain
     trees.
   - Royal palms in rows where the research shows them (east Jalan Padungan, Petra Jaya avenues) and gentle
     vertex-shader wind sway on Medium/High (`ENV.uEnvTime`).
   - Leave out: far-tree impostors and transparent shade decals (measured: many extra draw calls for little gain).
     **Leaf cards: measured, build them.** Antigravity's phone A/B (commit d5ffe05, PLAN.md and
     `phone-bench-summary.json`; Huawei, Low, day pinned, 2 alternating pairs) shows `cards_all` on every near tree at
     -0.10 to +0.10 ms p95 and -0.02 to -0.21 ms mean on routes A/C/E/F, inside run-to-run spread, because the cards
     cut 15-30 thousand peak triangles. So: alpha-tested leaf cards (alphaTest, never blending) for near round-headed
     and rain-tree crowns on Low and Medium, with the `detail=0` lobes of option B as the far / fallback crown. On
     High only after making the GTAO pass's normal override honour `alphaTest` (`src/v5/pipeline.ts`; today it draws
     grey boxes behind the cards), and give the cards a `customDepthMaterial` so their shadows are leafy too. The
     prototype's cards read too dark (`proto-sheet.jpg` panel C): give them option A's gradient and check them
     beside the photos. Measure your own build on the phone again (Sonnet subagent), since it will differ from the
     prototype.
   - Prove it: tree shots before/after beside the research photos (Padungan median, Padang Merdeka, Petra Jaya,
     waterfront, an estate, and one looking up from under a crown), a blind verdict from a subagent on
     `tools/dev/blind-pair.ts` sheets, triangles and draw calls on Low and High, and a phone A/B (`OFFQ=trees=0`)
     run by a Sonnet subagent.
3. **The rest of the old town core** (file 02): Wayang Street (the opera stage, the row, the car park block
   behind), India Street (the covered pedestrian mall: tree-column steel supports, hexagon-pane canopy, tiled
   paving, bright two-storey shops, the Gerbang Perpaduan gateway, the side lorongs), Jalan Gambier, the Padang
   Merdeka edge (Barrack, Tun Abang Haji Openg, McDougall: black-and-white kerbs, rain trees, green two-arm lamps,
   the white colonial blocks), and Bishopsgate's lantern string. Survey first; skip a street that is already
   hand-built and reads about 3.5 against its photos, as round 1 did for Carpenter, China and Bishopsgate.
4. **Padungan and the east** (file 03): the Cat Column junction (padungan-03, -04), the Great Cat's garden bed,
   then Jalan Padungan east of the gate (wide dual carriageway, tree-filled median, 3-4 storey 1980s-90s blocks
   behind parking aprons, the covered footbridge), Jalan Tunku Abdul Rahman (a landscaped hotel boulevard, not a
   shophouse street: paver footpath, steel rails, hedges and lawn, the hotel towers, Hong San Si temple), Song Thian
   Cheok, Ban Hock, Pending, Tabuan.
5. **The repeating generator gaps round 1 listed and left** (files 04 and 05, `generators/GAPS.md`), ranked by how
   much city they cover × how wrong they look. Candidates: signboard bands and name signs on shop rows (the biggest
   difference in the Satok pairs: the rows are now lot by lot but plain and pale), parking in front of shop rows,
   grass verges with hedges in place of a wide footpath beside main roads, planted medians, kampung lanes with no
   kerb or drain, `bwkerb` on the Low preset if it is cheap. Each fix behind one new flag in `docs/FLAGS.md`, and a
   blind verdict from a subagent on `tools/dev/blind-pair.ts` sheets with shuffled sides.

Go as far down the list as the night allows. A finished, verified place is worth more than three half-done ones.

## Method, per place

1. **See the gap first.** Game shots from the reference photos' cameras (put cameras on the road centre line by
   station: Mapillary positions and headings are unreliable), side by side with the photos; a short gap list in
   `docs/realism/street-fix/<place>/GAPS.md` with the pairs.
2. **Fix** the biggest gaps. Hand-built places follow the `kuching-district` skill (lot table with
   Verified / Verified form / Approximate labels, shared kit and atlases, no new material per lot, walkable five-foot
   ways, generic chunk building hidden under the section). Gate each place behind `streetfix` (on by default), plus a
   diagnostic `?<place>fix=0` like round 1's `ehfix` and `pdfix`.
3. **Prove it.** The same cameras after the fix: before | after | photo sheets, scored 1-5 with the reason.
4. **Verify** with the `kuching-verify` skill (typecheck, unit, targeted e2e in Edge, build). Budgets: about +12 %
   triangles in the place's chunks, no new material, texture or draw call where avoidable.
5. **Phone check, delegated to a lower model.** The owner wants phone tests run by a cheaper model: hand each phone
   A/B to a **Sonnet subagent** (Agent tool, model `sonnet`) with a precise brief: the branch and worktree, the
   off query (`OFFQ=`), routes A/C/E/F, the balanced order on-1, off-1, off-2, on-2, where to write the results
   (`docs/realism/street-fix/perf-phone-<n>/`), and to report the p95 and median table only. One subagent at a time:
   there is one phone. Before each, check no other session is benching it (`Get-CimInstance Win32_Process` for
   `drive-bench`; a session named "Find the phone slowdown" may be using it). You judge the numbers; if the phone is
   not connected or busy, write "phone A/B owed" in the notes and go on.
   **Pin a dry day on the phone.** Over `--cdp` the phone is not flagged as automated, so the game clock runs and a
   series drifts into dusk and night (that, not code, made round 1's routes E and F read 30-35 ms). Commit b1dd57e
   (`claude/phone-regress-48fd67`, `docs/perf-phone/NIGHT-BENCH.md`) makes the bench tools pin `time=day&rain=off` by
   default; if your branch does not contain it, pass `QUERY=time=day&rain=off` (plus any `OFFQ`) to every phone run.
   With the day pinned, head bd84342 measures A 35.2 / C 33.3 / E 21.9 / F 20.8 ms p95 (A and C are over 33 ms
   at full resolution without adaptation, as on 12-04): compare on against off, not against the budget alone.
   Before trusting a run, check `adb forward --list` and close stale tabs on the phone: an adb server restart drops
   the forwards and a leftover tab heats the phone.
6. **Close out** with the `kuching-milestone` skill: notes in `docs/realism/street-fix/<place>/NOTES.md`, reference
   photos used recorded in `public/reference/manifest.json` (ship only downscaled copies with attribution), and a
   **local commit**. Then the next place.

## Morning report

Append a "Round 2" part to `docs/realism/street-fix/PROGRESS.md` after every place: what was fixed, before/after
scores, contact sheet, budgets, phone A/B, commits, what is left and what the photos could not settle. The owner
reads this first. **Do not merge or push**: the owner approves both.

## Rules and pitfalls (round 1 learned most of these the hard way)

- At the start, ask the app to keep the computer awake (`mcp__ccd_host__request_keep_awake`).
- Hand off at about 60 % context: commit, update PROGRESS.md, then hand the rest to a new Fable 5.2 High session with
  a brief naming PROGRESS.md, the branch and the next place. If the app refuses to start it, leave a proposal card.
- Leave `src/play/`, `economy.json` and the save format alone (the economy line works there). Parked cars in bays
  therefore stay out of scope.
- Use subagents for wide searches and mechanical shot-taking (Sonnet is fine); keep the design and judging yourself.
- Worktrees have no `node_modules`: junction in the main checkout's copy, and `data-src/osm` for the landmark tests.
  Remove the junctions with `cmd /c rmdir`.
- Road paint must go into the chunk's `marks` buffer (hook in `RoadBuilder.ts`, `high` detail): road and marking
  materials use polygonOffset, so paint drawn in any other mesh vanishes at low viewing angles.
- `rowFrame` gives a heritage row one ground level; on a sloping street use `sideDatum` (HeritageRow.ts) per lot.
- Rows farther than 85 m from Main Bazaar draw the generic shophouse row unless listed in `SIDE_ROWS`.
- Anything `RoadBuilder` imports is loaded by node unit tests with type stripping only: no TS parameter properties
  in that import chain (`Dressing.ts` `Fr` has them).
- `tests/unit/c1-flag.test.ts` pins chunk 0_0's triangle total with every flag on: a new default-on generator flag
  moves it; add a term with a comment saying why.
- `Model` (landmarks/kit.ts) has no `merge`: draw extra parts with `m.frame(...)` before `m.world()`.
- In `StreetFurniture.ts` a special lamp branch must come before the `extra === 2` twin-arm branch.
- A machine-detected footprint can lie on a mapped service lane; frontage rules that need room in front skip it.
- The which-cat e2e writes `reports/which-cat/*.png` into the worktree: delete them before committing.
- Compound Bash commands (heredoc + python + git) can be refused: write a script with Write and run it alone.
- A mesh without a `normal` attribute renders black at High (GTAO).
- If the in-app browser pane is hidden the game stops rendering: take shots with `tools/dev/shots.ts` and a `cam`
  view. `?view=x,y,z,yaw,pitch,fov` takes radians; yaw 0 faces south.
- A stale e2e server on port 5174 or leftover vite child processes give false results: kill them first.
- Layout tests overwrite `docs/screenshots`; don't use those as before shots.
- Unit test U1.4 (`tests/unit/char-p5.test.ts`) is flaky under load: rerun it alone before calling it a regression.
- Desktop triangle counts are noisy; trust the phone for cost.
