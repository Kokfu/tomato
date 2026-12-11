# Antigravity: check the trees and propose a plan to make them realistic

You are working on **Kuching 3D**, a three.js / TypeScript browser game of the real city of Kuching, Sarawak.
Repo: `C:\New Project Kuching`. The owner wants the trees to look more realistic **without making the phone slower**.
Your job is to **measure, compare and write a ranked plan**. A Claude session builds the chosen options afterwards.
Small throwaway prototypes to measure cost are fine; production changes are not your job.

## Set-up

- Work in your own git worktree on a new branch cut from `night/city-realism-2`:
  `git worktree add -b antigravity/trees-plan ..\Kuching3D-trees night/city-realism-2`.
  Worktrees have no `node_modules`: make a junction to the main checkout's copy
  (`cmd /c mklink /J node_modules "C:\New Project Kuching\node_modules"`), and remove it at the end with
  `cmd /c rmdir node_modules` (never delete through the junction).
- **Do not commit to `night/city-realism-2` or `main`, and do not merge or push anything.** Commit only on your branch.
- Do not touch `src/play/`, `economy.json` or the save format.

## How the trees work today (read these first)

- `src/world/VegetationBuilder.ts` (583 lines): tree kinds `TREE = { rain, palm, small, forest }`. Crowns are a few
  low-poly icosahedron lobes merged into one geometry, with normals pointed away from one centre (`dome()`), so they
  read as smooth green balls. Rain trees are flattened lobes (`rainCrown`). Palms are bent frond strips.
- `src/world/canopy.ts` and the R2 notes `docs/realism/r2/`: where trees stand comes from a measured canopy height
  map; `CANOPY_SHARE` / `CANOPY_FAR` limit how many are drawn per preset (Low / Medium / High).
- Known bug: a crown looks **black from directly below** (the dome normals). Note it, but leave the fix to Claude
  (a separate run is already fixing it).
- Performance history: `docs/PERFORMANCE.md`, `docs/perf-phone/`, and the street-fix phone tables in
  `docs/realism/street-fix/PROGRESS.md`. **Key fact: the phone is limited by pixels and overdraw, not triangles.**
  Alpha-tested or blended leaves cost more per pixel on the phone than a few extra triangles do.

## What real Kuching trees look like

Use the licensed research photos in `docs/research/street-photos/img/` and their notes (`01`–`05`*.md). Rain trees
(wide flat umbrellas with gaps of sky, dark undersides, spreading branches) dominate Padungan, the Padang and the
medians. Royal palms in rows at the east end of Padungan and Petra Jaya, columnar trees on the Pending median, coconut
palms, frangipani, angsana. **Never use Google Street View, Google Maps or Google Earth imagery** (project rule,
`docs/MAP_SOURCES.md`); the photos in the research folder and Wikimedia Commons / Mapillary are allowed.

## Tasks

1. **Compare.** Take game shots where trees matter: Jalan Padungan's median, Padang Merdeka, a Petra Jaya avenue,
   the waterfront, a housing estate, plus one shot looking up from under a crown. Use
   `node tools/dev/shots.ts <outDir> '<json views>' --quality=high --clean` (`?view=x,y,z,yaw,pitch,fov` in radians,
   yaw 0 faces south; the camera files in `tools/dev/street-fix/*-views.json` give tested positions, e.g. `pd-views.json`
   for Padungan). Put each shot beside the matching research photo and list what makes the game trees look fake
   (shape, silhouette, colour, light, density, species, ground contact, motion), ranked by how much it shows.
2. **Options.** For each difference, propose one or more fixes and estimate the cost. At least consider:
   colour gradients inside the crown (light tops, darker blue-green undersides, per-tree hue variation; no new draw
   calls), noise-displaced lobes for an irregular silhouette and gaps, a soft shade patch on the ground under each
   crown, vertex-shader wind sway, more species, alpha-tested leaf cards near the camera on High/Medium only, and flat
   impostors for far trees to pay for near detail.
3. **Measure the expensive ones.** For any option that adds fragments (leaf cards, impostors with alpha, shadow
   decals), build a rough prototype behind a URL flag on your branch and measure it:
   - Desktop: `node tools/dev/shots.ts ... --fps` for a quick read only (desktop numbers are noisy).
   - Phone (Huawei, Chrome, USB debugging): `bash tools/dev/phone-bench.sh <dist> <outDir> 2 ...` with `SCEN=A,C,E,F`,
     `RES="1"`, and `BASE=<dist without the flag>` for alternating pairs. Read the usage lines at the top of
     `tools/dev/phone-bench.sh`. **Only one program may use the phone at a time:** before each run, check that no
     other process is benching (`Get-CimInstance Win32_Process | ? CommandLine -match 'drive-bench'`); a Claude session
     may be using it. If the phone is busy or not connected, write "phone measurement owed" and continue.
   - **Pin a dry day:** over `--cdp` the game clock runs on the phone and a series drifts into night, which changes
     the numbers. If `tools/dev/benchQuery.ts` does not exist on your branch, pass `QUERY=time=day&rain=off` to every
     phone run (see `docs/perf-phone/NIGHT-BENCH.md` on branch `claude/phone-regress-48fd67`). Reference with the day
     pinned, head bd84342: A 35.2 / C 33.3 / E 21.9 / F 20.8 ms p95.
   - Before trusting a run, check `adb forward --list` and close stale tabs on the phone (an adb restart drops the
     forwards; a leftover tab heats the phone).
   - Pitfalls: a stale server on port 5174 or leftover vite processes give false results; kill them first. A mesh
     without a `normal` attribute renders black at High.
   - Compare on against off in the same session; the absolute budget (p95 ≤ 33 ms) is already tight on routes A and F.
4. **Plan.** Write `docs/realism/trees/PLAN.md` on your branch:
   - the ranked list of what looks fake, with the before shots and photos (contact sheet image in the same folder);
   - each option with: what it fixes, how it would be built (which file and function), triangles, draw calls,
     per-pixel cost, which presets get it, and the measured phone cost where you measured;
   - a recommended package: the top 3–5 options that give the most realism for zero or near-zero phone cost, and what
     to leave out and why;
   - open questions for the owner.
   Commit it on your branch. Keep the prototypes on the branch too, but mark them clearly as prototypes in PLAN.md.

## Report

End with a short summary for the owner: the top 5 problems, the recommended package, the measured costs, the branch
name and commit.
