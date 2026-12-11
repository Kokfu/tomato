# Improvement round 4: lift the weakest views of the city (Fable 5.2 High, or GPT Astra)

Paste this into a new session. Best on **Claude Fable 5.2 High** in Claude Code (it can use the project skills,
subagents and the phone). If you are **GPT Astra**, read the "If you are Astra" part at the end first.

The owner may be away while this runs: do not stop to ask. Work down the priority list, commit each finished item
locally, and leave a clear report. **Do not merge or push.**

**First, set up your own worktree:** from `C:\New Project Kuching`, create a worktree on a new branch
`claude/improve-4` cut from `night/city-realism-2` (bc75fbd7 or later: street-fix rounds 1-3, trees and leaf cards,
the economy up to E3c, street cars, the phone day pin), e.g.
`git worktree add -b claude/improve-4 ..\Kuching3D-improve-4 night/city-realism-2`. Do all work there. Never commit to
`night/city-realism-2` or `main`.

## Why this round

Three street-fix rounds lifted the old town and the east to about 3.1-3.3 out of 5 in blind reviews. The places that
were never lifted are now the weakest, and the tour shows them to everyone:

| Tour view | Last blind score (desktop / phone) | Source |
|---|---|---|
| 19 Airport kerb | 2.5 / 2.5, twice (even after a fix round) | `docs/south/s3c/CRITIQUE.md`, `NOTES.md` |
| 17 Saradise D1 / plaza | 3 / 2.5 | `docs/south/s3b/NOTES.md`, `docs/south/REPORT.md` |
| 18 Saradise A2 front | 3 / 2.5 | same |
| 16 The Spring west | 3 / 3 (was 2.5 on the phone) | `docs/south/s3a/NOTES.md` |
| 05 Jalan Gambier, 06 Plaza Merdeka, 07 Padungan | 2.5 / 2-2.5 at S3 time, before street fix rounds 1-3 | re-score them first |

Two generator flags also failed or were never judged: `verges` (blind 3:8:7, left off) and `aprons` (never seen by
the street cameras, left off).

## Read first

1. `docs/south/REPORT.md` and `docs/south/s3a/`, `s3b/`, `s3c/` (NOTES.md and CRITIQUE.md): what the reviewers named
   at each weak view and what was already tried.
2. `docs/realism/street-fix/PROGRESS.md`, from "# Round 3" to the end: the method, the blind tools, the phone table,
   and what is left. `verges/NOTES.md` ("What it would need") and `aprons/NOTES.md`.
3. The skills in `.claude/skills/`: `kuching-city-tour`, `kuching-district`, `kuching-verify`, `kuching-milestone`.
4. The tour cameras in `tools/dev/city-tour.json` and `tools/dev/s2-views.json`; `tools/dev/shots.ts`,
   `tools/dev/blind-pair.ts` (`--portrait` for phone-sized sheets), `tools/dev/street-fix/blind-set.mts`,
   `triple-sheet.mts`, `phone-ab.sh`.
5. Source rules: `docs/MAP_SOURCES.md`. Shapes, sizes and positions come from OSM / Overture / Open Buildings /
   licensed photos (the credited Commons photos in `public/reference/manifest.json`); **never Google imagery** of any
   kind; no real business name or brand logo unless that name is verified in a licensed photo of that exact spot.

## Priority order

### 0. Baseline: re-score the whole tour (do this first, it decides the order below)

Shoot all tour views (1-19) on the current build at desktop 1024 x 768 and phone portrait (390 x 844), High and Low,
from a frozen `vite build` served by `vite preview`, `life=0`, a warm-up view first. Blind-score each 1-5 with a
**Sonnet subagent** that is told neither the branch nor what changed. Write the table to
`docs/realism/improve-4/BASELINE.md` and **re-rank priorities 1-3 by the lowest phone score**. If 05/06/07 now score 3
or more, drop them from this round.

### 1. The airport kerb (view 19), under a new flag `airportfix` (`?airportfix=0` = today)

Reviewers twice named: flat leaf-roof undersides, a dark glazing band, an empty kerb. The fix round's detail (soffits,
travellers, lay-by) sits 40-150 m down the kerb, and the blank west end wall, the road and the verge fill the frame,
so it never registered. **Do not move the tour camera** (the owner's rule: moving a camera to raise a score is not
allowed). Make what is inside the scored frame better instead:
- the hall's west end wall: the photographs' real treatment (glazing, louvres, signage band, columns), not a blank box;
- the roof's underside and edge where it meets the sky: depth, a fascia with thickness, shading that reads at 390 px
  wide;
- the glazing band: lighter, with reflections and visible people/lights inside, not a dark stripe;
- the near kerb and verge: what the airport photos show in the first 40 m (taxis, a shelter, signs with generic text,
  trolleys, planting), not more detail further away.
You may add a second, closer camera for the notes, but the score that counts is view 19.

### 2. Saradise (views 17, 18) and The Spring west (view 16) on the phone

Both score lower on the phone than on desktop: detail that reads at 1024 px is lost at 390 px. Find what fills the
phone frame (shoot the phone frame first) and lift that: shopfront depth and lit interiors, sign bands with readable
blocks, five-foot way shade, parked cars and kerbs in the foreground. No licensed photo of Saradise exists: keep the
labels honest (Verified / Approximate) as S3b did.

### 3. The two failed generator flags (most of the city)

a. **`verges`, second try**: do what `verges/NOTES.md` says it would need, then a fresh blind verdict on the 18
   generator cameras (`tools/dev/street-fix/gen-views.json`) with control views. On only if the judge prefers it.
b. **`aprons`, a judged try**: cameras on the aisle or five-foot way, wider bay lines (0.15 m), as `aprons/NOTES.md`
   says. Paint and paving only (the parked cars belong to `src/play/`, which this round leaves alone).

### 4. Leftovers (only if time allows)

From round 3: Jalan Padungan east rows 11, 12, 14 (`padungan-east/GAPS.md`; the stadium side needs its own survey);
Lim Fah San's own halls, the filling station and the lay-by (`temples/GAPS.md` 8-10); the Kaliamman's tree (5).

A finished, verified item is worth more than three half-done ones.

## Method, per item

1. **See the gap first**: game shots beside the photos, a short gap list in `docs/realism/improve-4/<item>/GAPS.md`.
2. **Fix** the biggest gaps. Hand-built places follow `kuching-district` (shared V5 kit and atlases, no new material
   per lot). Generator fixes go in the generators (classifier, row atlas, `StreetEdges`, `HeritageRow`), never per
   street. Each item behind its own flag in `src/flags.ts`, `docs/FLAGS.md` and `LAB_FLAGS`, on by default.
3. **Prove it**: before | after | photo sheets, desktop and phone portrait, High and Low, scored 1-5 with reasons;
   a blind verdict (sides shuffled, key kept apart, a Sonnet judge). An item the blind judge does not prefer is not
   done: improve it or leave it off and say so.
4. **Verify** with `kuching-verify`: typecheck, unit (767 today), targeted e2e in Edge (`district`, `landmarks`,
   `m5-padungan`, `m5-waterfront`, `shader-prep`, `touch-lowprep`, `gps`, plus any spec that touches the place),
   production build. Budgets: about +12 % triangles in the chunks a place touches; draw calls flat.
5. **Phone A/B** (only if `adb devices` shows the phone): hand it to a Sonnet subagent, one at a time,
   `OFFQ='<flag>=0' bash tools/dev/street-fix/phone-ab.sh <dist> docs/realism/improve-4/perf-phone-<n>` (Low, full
   resolution, routes A, C, E, F, order on-1, off-1, off-2, on-2). The script hard-codes `SCEN=A,C,E,F`; for item 1
   run a copy with `SCEN=A,C,E,F,G,K` (G and K pass the airport).
   **Check each arm ran in portrait** (meta `css` width < height); a landscape arm reads ~5 ms worse. If the phone is
   not there, write "phone A/B owed" and go on.
6. **Close out** with `kuching-milestone`: `NOTES.md` per item, reference photos in `public/reference/manifest.json`,
   a **local commit**. Then the next item.

## Report

Keep `docs/realism/improve-4/PROGRESS.md` current after every item: baseline table, what was fixed, before/after
scores, blind verdicts, budgets, phone A/B, commits, what is left, and the new flags awaiting the owner's approval.
The owner reads this first.

## Rules and pitfalls (earlier rounds learned these the hard way)

- Ask the app to keep the computer awake at the start. Hand off at about 60 % context: commit, update PROGRESS.md,
  then brief a new session with the branch, PROGRESS.md and the next item.
- Leave `src/play/`, `economy.json` and the save format alone (the economy line works there).
- Worktrees have no `node_modules`: junction in the main checkout's copy (and `data-src/osm` for landmark tests).
  Remove junctions with `cmd /c rmdir`, never a recursive delete.
- **Keep each file's line endings** (some files are LF, some CRLF). Python `open(p, 'w')` on Windows writes CRLF:
  write bytes. Check `git diff --stat` for whole-file rewrites before every commit.
- Shoot from a frozen `vite build` on `vite preview` so edits cannot reload a run. `vite preview` survives TaskStop:
  kill the PID listening on the port. Port 5174 may belong to another worktree's server: never reuse it.
- `shots.ts`: the first view of a run can show the player's figure; start with a warm-up view.
  `?view=x,y,z,yaw,pitch,fov` takes radians; yaw 0 faces south; a positive pitch looks up.
- Extra geometry inside an existing landmark mesh breaks e2e that read its bounds and stops culling: give it its own
  mesh in a `THREE.Group`.
- A mesh without a `normal` attribute renders black at High (GTAO). Alpha-tested parts need the GTAO pass's
  alpha-tested normal material (see `leaves` in `src/v5/pipeline.ts`).
- Road paint goes into the chunk's `marks` buffer (`RoadBuilder.ts`): paint in any other mesh vanishes at low angles.
- `StreetEdges` draws a 0.86 m kerb and drain strip past a lane's edge: props must keep off it (`airportNoKerb`).
  A lay-by by the airport viaduct must keep clear of its piers (every 28 m, about ±1 m off the centre line).
- Atlas row growth changes the `v9-arcade` hashes (scale only); a default-on flag that reaches chunk 0_0 moves the
  pin in `tests/unit/c1-flag.test.ts`: add a term with a comment.
- Vertex colours multiply linear light: an underside at a third of the top's value reads as shade; saturated colours
  read as toys.
- Unit test U1.4 is flaky under load: rerun alone. Desktop High triangle counts are noise: use Low logs.
- `gps.spec` rewrites `docs/screenshots/gps/*.png` and the which-cat e2e writes `reports/which-cat/*.png`: restore or
  delete them before committing.

## If you are Astra (GPT, Codex or ChatGPT agent)

- The `.claude/skills/*/SKILL.md` files are plain instructions: read and follow them by hand.
- Your allowance is tight: do **priority 0 and priority 1 only** (the airport kerb), then stop and report.
- You cannot hand blind judging to a Sonnet subagent: build the shuffled sheets with `blind-set.mts`, keep the key in
  a separate file, and leave the judging for the owner or a Claude session (say so in PROGRESS.md).
- Skip the phone A/B; write "phone A/B owed".
- Use `C:\Kuching3D-Astra\graphics\BRIEF.md` for background if you need it, but the repo is the truth.
