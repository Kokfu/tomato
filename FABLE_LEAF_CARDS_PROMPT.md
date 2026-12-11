# Fable 5.2 High: leaf cards for the near trees

Paste this into a new session running **Fable 5.2 High**. The owner approved this on 2026-12-07: give the near trees a
real leafy outline with alpha-tested leaf cards, on Low and Medium first, on High once its passes handle them. Work
without stopping to ask; commit locally; leave a clear report.

**First, set up your own worktree:** from `C:\New Project Kuching`, create a worktree on a new branch
`claude/leaf-cards` cut from `night/city-realism-2` (2b9e25b4 or later: it holds both street-fix rounds and the `trees`
package), e.g. `git worktree add -b claude/leaf-cards ..\Kuching3D-leaf-cards night/city-realism-2`. Do all work
there. Never commit to `night/city-realism-2` or `main`; do not merge or push.

## Read first

1. `docs/realism/street-fix/trees/NOTES.md` and `GAPS.md`: the `trees` package round 2 built (rain trees of eleven
   clumps on crooked limbs, two round-crown shapes, royal palms, the colour gradient in the vertex colours,
   `foliage2` / `bark` / `sway` in `src/world/Materials.ts`, `bakeTrees` on Low). The blind judges' top complaint:
   "crowns are coarse lumps with no leaf outline". That is what this run fixes.
2. Antigravity's plan and phone numbers: `git show antigravity/trees-plan:docs/realism/trees/PLAN.md` and
   `phone-bench-summary.json` beside it. Its prototype (`git show antigravity/trees-plan:src/world/treeProto.ts`, and
   the `?treeproto=cards` parts of `Materials.ts` / `VegetationBuilder.ts` on that branch) may be read for ideas;
   **do not merge or copy it**: build cleanly on today's tree code.
3. `src/world/VegetationBuilder.ts`, `src/world/Materials.ts`, `src/v5/pipeline.ts` (the GTAO pass).

## What to build, behind one new flag `leaves` (on by default, `docs/FLAGS.md`; `?leaves=0` = today's trees)

- **Leaf cards on near crowns** of rain trees and round-headed trees: small alpha-tested quads (`alphaTest`, never
  blending, no depth sorting) clustered on each clump of the crown, each showing a cut-out cluster of leaves. The
  silhouette must break up into leaves against the sky, with gaps, like the research photos
  (`docs/research/street-photos/img/east-padungan-02.jpg`, `oldtown-padang-*`, `north-petra-jaya-*`).
  - The leaf texture is drawn by code (a canvas or shader into an existing atlas cell if there is room), or a CC0
    texture recorded in `docs/ASSETS.md`. No download from an unlicensed source.
  - Colour: carry the `trees` gradient onto the cards (sunlit yellow-green tops, cooler darker undersides) and the
    per-tree hue spread. Antigravity's prototype cards read far too dark (`proto-sheet.jpg` panel C): check against
    the photos.
  - Keep a solid inner core (a shrunk version of today's clumps) so the crown never looks hollow and the cards'
    fragment count stays low.
  - Far trees keep today's lumps (the cheap LOD); choose the switch distance from the measurements.
- **Presets.** Low and Medium: yes. Round 2 noted the cards add one draw call per chunk on Low. Try first to draw
  them inside an existing tree mesh / material (the cards' alpha on the existing foliage material, or an extra
  attribute); if a separate instanced mesh is unavoidable, one per chunk is acceptable only if the phone shows no
  measurable cost.
- **High:** make the GTAO pass's normal override honour `alphaTest` (today it draws an opaque `MeshNormalMaterial`
  over the cards, which shows as grey boxes), and give the cards a `customDepthMaterial` / `customDistanceMaterial`
  so shadows are leafy too. If that cannot be done cleanly tonight, leave High on today's crowns and say so.
- Palms are out of scope (fronds are a separate job).

## Prove it

- Before/after beside the photos from the tree cameras `tools/dev/street-fix/tr-views.json` (photo map
  `tr-photo-map.json`, sheets with `triple-sheet.mts`), on Low and High, plus the look-up-from-under-a-crown view.
- A blind verdict from a subagent on `tools/dev/blind-pair.ts` sheets with sides shuffled (18 sheets, as round 2).
- Triangles and draw calls on Low and High for the nine tree views (the trees' own numbers are in
  `trees/NOTES.md`).
- **Phone A/B, run by a Sonnet subagent** (the owner wants phone tests on a lower model), one at a time:
  `tools/dev/street-fix/phone-ab.sh`, Low, full resolution, routes A, C, E, F, order on-1, off-1, off-2, on-2,
  `QUERY='time=day&rain=off'` and `OFFQ='time=day&rain=off&leaves=0'` (this base does not hold the day pin), results
  in `docs/realism/street-fix/leaves/perf-phone/`. Before it: check no other `drive-bench` is running
  (`Get-CimInstance Win32_Process`), `adb forward --list`, close stale tabs, and make sure the phone's screen is on
  (round 2's first attempt failed with the screen off). Routes A and C read about 35 and 33 ms in both arms of every
  past A/B, and A drifts by up to 2.7 ms between runs of the same build: judge on against off, and say plainly if
  the cards cost something.

## Verify and close out

- `kuching-verify` skill: typecheck, unit (717 today), targeted e2e in Edge (`district`, `landmarks`,
  `m5-padungan`, `m5-waterfront`, `shader-prep`, `touch-lowprep`, `gps`), build.
- `kuching-milestone` skill: notes in `docs/realism/street-fix/leaves/NOTES.md` (what was built, scores, budgets,
  phone table, what is left), a short "Leaf cards" section at the end of `docs/realism/street-fix/PROGRESS.md`, and a
  local commit. Do not merge or push: the owner approves both.

## Pitfalls

- At the start, ask the app to keep the computer awake (`mcp__ccd_host__request_keep_awake`).
- A mesh without a `normal` attribute renders black at High (GTAO). Cards need normals; point them out from the
  crown's centre like the clumps, or they light flat.
- `tests/unit/c1-flag.test.ts` pins chunk 0_0's triangles with every flag on: a new default-on flag moves it; add a
  term with a comment.
- Anything `RoadBuilder` imports is loaded by node tests with type stripping only: no TS parameter properties there.
- Worktrees have no `node_modules`: junction in the main checkout's copy, and `data-src/osm` for the landmark tests;
  remove both with `cmd /c rmdir`.
- A stale e2e server on port 5174 or leftover vite child processes give false results: kill them first.
- The which-cat e2e writes `reports/which-cat/*.png` into the worktree: delete them before committing.
- Unit test U1.4 (`tests/unit/char-p5.test.ts`) is flaky under load: rerun it alone before calling it a regression.
- If the in-app browser pane is hidden the game stops rendering: take shots with `tools/dev/shots.ts` and `cam` views.
- Hand off at about 60 % context: commit, update the notes, then hand the rest to a new Fable 5.2 High session.
