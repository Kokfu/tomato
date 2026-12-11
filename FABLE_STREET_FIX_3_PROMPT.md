# Fable 5.2 High, overnight round 3: the city-wide generator gaps, then the old town's leftovers

Paste this into a new session running **Fable 5.2 High**. The owner is asleep while this runs: do not stop to ask.
Work down the priority list, commit each finished item locally, and leave a clear report for the morning.

**First, set up your own worktree:** from `C:\New Project Kuching`, create a worktree on a new branch
`claude/street-fix-3` cut from `night/city-realism-2` (ad2391bc or later: it holds both street-fix rounds, the
`trees` and `leaves` packages, the economy up to E3c and the phone day pin), e.g.
`git worktree add -b claude/street-fix-3 ..\Kuching3D-street-fix-3 night/city-realism-2`. Do all work there. Never
commit to `night/city-realism-2` or `main`; do not merge or push.

## Read first

1. `docs/realism/street-fix/PROGRESS.md`: rounds 1 and 2, their scores, budgets and phone tables, and the list
   "Round 2: what is left" near the end. This round works from that list.
2. `docs/realism/street-fix/generators/GAPS.md` and `NOTES.md` (round 1's place 5: what repeats across the city and
   what `shoprows` and `bwkerb` already fixed). Then the old-town gap lists: `gambier/GAPS.md` rows 8-11,
   `padang/GAPS.md` rows 6-9, `padungan-cats/GAPS.md` rows 10-11, and for the east `padungan-east/GAPS.md`,
   `tunku-abdul-rahman/GAPS.md`, `temples/GAPS.md`, `east-survey/SURVEY.md`.
3. The research: `docs/research/street-photos/README.md` and area files 02-05; the photos in `img/`. **Open and look
   at them**; where text and photo disagree, the photo wins. The west and south photos for this round's generator
   work: `west-satok-east-*`, `west-satok-west-*`, `west-jalan-matang-satok-*`, `west-haji-taha-*`,
   `south-penrissen-*`, `south-zaidi-adruce-*`, `south-rock-*`, `south-stutong-*`, `south-tabuan-jaya-*`,
   `north-petra-jaya-*`, `north-jalan-petra-jaya-approach-*`, `north-kampung-lorong-merdeka-*`, `east-tabuan-*`.
4. Round 1 and 2's tools in `tools/dev/street-fix/` (per-place `*-views.json` / `*-photo-map.json`,
   `triple-sheet.mts` for before | after | photo sheets, `p5-survey.mts` and `p5-views.json` for the generator
   areas, `phone-ab.sh`, `phone-table.py`) and `tools/dev/blind-pair.ts`.
5. Source rules: `docs/MAP_SOURCES.md`. Shapes, sizes and positions come from OSM / Overture / licensed photos;
   **never Google imagery** of any kind.

## Priority order

### 1. The repeating generator gaps (most of the city), one new flag each

These cover far more of the city than any hand-built place. Each is its own flag in `src/flags.ts` and
`docs/FLAGS.md`, on by default and added to `LAB_FLAGS` like `shoprows` and `bwkerb` (the owner approves each at the
merge), with `?<flag>=0` giving today's city. Rank by how much city it covers times how wrong it looks; the order
below is the expected one, change it if your survey says otherwise.

a. **`signs`: signboard bands on shop rows** (`generators/GAPS.md` 4; the biggest difference in the Satok and
   Penrissen pairs: the rows are lot by lot since `shoprows`, but plain and pale). A signboard band across each lot
   above the five-foot way, in the band colours and sizes the photographs show (white, red, yellow, blue boards;
   some lots with none; a few large boards over two lots, some vertical blade signs). The boards carry generic
   lettering drawn by code (strips and blocks that read as Chinese / Malay / English text from a distance), **never
   a real business name or brand logo** unless that name is verified in a photograph of that exact lot. One shared
   atlas, no new material per row, near chunks only, on the `shoprows` walls.
b. **`verges`: grass verges with hedges in place of the wide grey footpath beside main roads** (`GAPS.md` 3).
   Grass to the kerb, clipped hedges and shrubs, a narrow footpath only where the photographs show one. Keep the
   streets walkable (the player and pedestrians must still have a path) and use round 2's verge layouts in
   `StreetEdges.ts` where they fit.
c. **`medians`: planted medians and junction paint** (`GAPS.md` 7): hedge, shrubs and palms on the medians of
   divided roads (round 2's Padungan east median is the reference look; reuse its kit, not its hand placement),
   yellow rumble bars before junctions (paint in the `marks` buffer). Blue gantry signs only if they can be drawn
   cheaply with generic text.
d. **`aprons`: the parking apron in front of shop rows** (`GAPS.md` 5): the paved apron and its painted bays where a
   row stands back from the carriageway. The parked cars belong to the play code (`src/play/`), which this round
   leaves alone: paint and paving only, and write down what the cars would need.
e. **`kampung`: kampung lanes** (`GAPS.md` 6): no kerb and no drain, the lane surface meeting the ground, brightly
   painted houses standing at the lane (`north-kampung-lorong-merdeka-*`).
f. **`bwkerb` on the Low preset** if it is cheap (no new flag: extend `bwkerb`).

The east streets round 2 left (Song Thian Cheok, Ban Hock, Ellis, Tabuan) are generator streets: put cameras on them
in the blind sheets so these fixes are judged there too.

Per flag: before | after | photo sheets from the generator cameras, and a **blind verdict** from a subagent on
`tools/dev/blind-pair.ts` sheets with sides shuffled (18 sheets across the west, south, east and north; include
views where the flag should change nothing, as a control). A flag that the blind judge does not prefer is not done:
improve it or leave it off and say so.

### 2. The old town's leftovers (hand-built, under `streetfix` with a diagnostic `?<place>fix=0`)

a. **The river road by the Courthouse** (`gambier/GAPS.md` 8-11; photos `oldtown-gambier-04` to `-07`): the four
   small hipped-roof houses by the Square Tower are really white peaked tents with blue trim on a paved square; the
   square north of the road is stone paving in a pattern of squares with market tents, not lawn; the corner building
   of Main Bazaar is a white three-storey bank with ribbon windows, a blue fascia and a blue roof sign (Approximate:
   only an angled photo); the Brooke Memorial (stone obelisk, lion bollards) seen from the mouth of Jalan Court House.
b. **The buildings round Padang Merdeka** (`padang/GAPS.md` 6-9; `oldtown-khoo-barrack-03` to `-07`,
   `oldtown-padang-merdeka-02`, `-03`): Jalan Barrack's west side (low white colonial buildings, a yellow and green
   two-storey block, a white tower), Plaza Merdeka (cream and terracotta with arched gables), the General Post
   Office's colonnade, the 1960s block with lattice eaves. Then Jalan McDougall's kerbs and the fence with white posts.
c. **The Cat Column junction** (`padungan-cats/GAPS.md` 10-11; `east-padungan-03`, `-17`): the white hall with
   pointed windows north-west of the column, the zebra crossing, the junction's paint and the yellow kerb line.

### 3. The east's leftovers (only if the night allows)

The lists in round 2's "what is left": on Jalan Padungan east the white hotel block and fence, the stadium side and
direction signs (`padungan-east/GAPS.md` 9, 11, 12, 14; the Shell station is not mapped: skip it); on Jalan Tunku
Abdul Rahman the hotel's podium and lawn, the yellow edge line, the Tua Pek Kong's own halls and roofs
(`tunku-abdul-rahman/GAPS.md` 10, 11, 14); Lim Fah San's own halls behind its wall (`temples/GAPS.md` 5, 8-11).

Go as far down the list as the night allows. A finished, verified item is worth more than three half-done ones.

## Method, per item

1. **See the gap first.** Game shots from the reference photos' cameras (put cameras on the road where the photo was
   taken: Mapillary positions can be the subject itself and bearings can be reversed; round 2 found both), side by
   side with the photos; a short gap list in `docs/realism/street-fix/<item>/GAPS.md` with the pairs.
2. **Fix** the biggest gaps. Hand-built places follow the `kuching-district` skill (Verified / Verified form /
   Approximate labels, shared kit and atlases, no new material per lot, walkable five-foot ways). Generator fixes
   go in the generators (classifier, row atlas, `StreetEdges`, `HeritageRow`, the V5 kit), never per street.
3. **Prove it.** The same cameras after the fix, before | after | photo sheets on Low and High, scored 1-5 with the
   reason; blind verdicts for the generator flags.
4. **Verify** with the `kuching-verify` skill (typecheck, unit (741 today), targeted e2e in Edge: `district`,
   `landmarks`, `m5-padungan`, `m5-waterfront`, `shader-prep`, `touch-lowprep`, `gps`; build). Budgets: about +12 %
   triangles in the chunks a hand-built place touches; for a city-wide flag, report the triangles and draw calls on
   Low and High in the generator views and keep draw calls flat (no new mesh per row or per lot).
5. **Phone check, delegated to a lower model.** Hand each phone A/B to a **Sonnet subagent** (Agent tool, model
   `sonnet`), one at a time (there is one phone): `tools/dev/street-fix/phone-ab.sh`, Low, full resolution, routes
   A, C, E, F, order on-1, off-1, off-2, on-2, `OFFQ='<flag>=0'` (or `'<place>fix=0'`), results in
   `docs/realism/street-fix/perf-phone-<n>/` starting at `perf-phone-15`, report the p95 and median table only.
   The bench tools now pin a dry day themselves (ad2391bc, `tools/dev/benchQuery.ts`), so no `QUERY` is needed.
   Before each run: no other `drive-bench` running (`Get-CimInstance Win32_Process`), `adb forward --list`, stale
   tabs on the phone closed, the phone's screen on. Routes A and C read about 35 and 33 ms p95 in both arms of every
   past A/B and A drifts by up to 2.7 ms between runs of the same build: judge on against off, and say plainly if a
   flag costs something. You judge the numbers. If the phone is not connected or busy, write "phone A/B owed" and go on.
   Keep the raw per-frame `.json` traces out of git: `docs/realism/street-fix/.gitignore` ignores them only in
   `perf-phone-<n>/` folders (the leaf-cards run put 45 MB of them in `leaves/perf-phone/` by not using one).
6. **Close out** with the `kuching-milestone` skill: notes in `docs/realism/street-fix/<item>/NOTES.md`, reference
   photos used recorded in `public/reference/manifest.json` (downscaled copies with attribution only), and a
   **local commit**. Then the next item.

## Morning report

Append a "Round 3" part to `docs/realism/street-fix/PROGRESS.md` after every item: what was fixed, before/after
scores, blind verdicts, sheets, budgets, phone A/B, commits, what is left and what the photos could not settle, and
the list of new flags awaiting the owner's approval. The owner reads this first. **Do not merge or push.**

## Rules and pitfalls (rounds 1, 2 and the leaf-card run learned these the hard way)

- At the start, ask the app to keep the computer awake (`mcp__ccd_host__request_keep_awake`).
- Hand off at about 60 % context: commit, update PROGRESS.md, then hand the rest to a new Fable 5.2 High session with
  a brief naming PROGRESS.md, the branch and the next item. If the app refuses to start it, leave a proposal card.
- Leave `src/play/`, `economy.json` and the save format alone (the economy line works there).
- Use subagents for wide searches and mechanical shot-taking (Sonnet is fine); keep the design and judging yourself.
- Worktrees have no `node_modules`: junction in the main checkout's copy, and `data-src/osm` for the landmark tests.
  Remove the junctions with `cmd /c rmdir`.
- **Keep each file's line endings.** The leaf-card run flipped seven files between LF and CRLF and needed three
  commits to undo it. Check `git diff --stat` for whole-file rewrites before every commit.
- Road paint goes into the chunk's `marks` buffer (hook in `RoadBuilder.ts`, `high` detail): paint drawn in any other
  mesh vanishes at low viewing angles.
- Anything `RoadBuilder` imports is loaded by node unit tests with type stripping only: no TS parameter properties in
  that import chain. Unit tests are `node:test` + `node:assert/strict`, not vitest.
- `tests/unit/c1-flag.test.ts` pins chunk 0_0's triangles with every flag on: a new default-on flag that reaches that
  chunk moves it; add a term with a comment saying why.
- `rowFrame` gives a heritage row one ground level; on a sloping street use `sideDatum` (HeritageRow.ts) per lot.
- A machine-detected footprint can lie on a mapped service lane; frontage rules that need room in front skip it.
- Vertex colours multiply linear light: an underside at half the top's value still reads pale; a third reads as
  shade. Saturated colours read as toys. A flat grass colour beside textured terrain reads as a neon band
  (0x4f6f38 worked on Padungan east).
- A mesh without a `normal` attribute renders black at High (GTAO). Alpha-tested parts need the GTAO pass's
  alpha-tested normal material (see how `leaves` does it in `src/v5/pipeline.ts`).
- e2e runs a live vite from the worktree: do not edit `src/` or `public/`, run shots, builds or unit tests while it
  runs. `gps.spec` rewrites `docs/screenshots/gps/*.png` (`git checkout -- docs/screenshots/gps`); the which-cat
  e2e writes `reports/which-cat/*.png` (delete them before committing).
- Compound Bash commands (heredoc + python + git) can be refused: write a script with Write and run it alone. The
  Edit tool refuses worktree files not Read first.
- If the in-app browser pane is hidden the game stops rendering: take shots with `tools/dev/shots.ts` and a `cam`
  view. `?view=x,y,z,yaw,pitch,fov` takes radians; yaw 0 faces south.
- A stale e2e server on port 5174 or leftover vite child processes give false results: kill them first.
- Layout tests overwrite `docs/screenshots`; don't use those as before shots.
- Unit test U1.4 (`tests/unit/char-p5.test.ts`) is flaky under load: rerun it alone before calling it a regression.
- Desktop triangle counts are noisy; trust the phone for cost.
