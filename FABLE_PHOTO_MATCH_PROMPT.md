# Fable 5.2 High: make the ordinary city match real photos

Paste this into a new session running **Fable 5.2 High**, with its own worktree cut from `night/city-realism-2`
(27ab0c9 or later).

## Goal

Make the ordinary streets of Kuching 3D look like the real ones. Hand-built places (Main Bazaar, India Street,
Carpenter Street and the rest) already look good. Most of the city does not: it is made by generators, and real
photos are the best way to see where they are wrong. Find the 2–3 **systemic** differences between the game and
the real photos that affect the most of the city, and fix them in the generators. Prove that it looks better
with blind scoring, and that the phone budget still holds.

## What exists

- **Photo-match tool (R3):** `tools/dev/photo-match.mts` + `photo-match-lib.ts`, docs in
  `docs/realism/photo-match/README.md`. It pulls Mapillary photos (token in `.env.local`) and renders the game
  camera to match. The sample in `docs/realism/photo-match/r3-sample` has 18 pairs that **nobody has critiqued yet**.
  - Pitfalls: the photo's tilt comes from `computed_rotation` (it can be up to 12°). Some contributors stand
    3–9 m off, which ruins side views, so drop those pairs; don't try to correct them.
- **Blind scoring:** `tools/dev/blind-pair.ts`. Past rounds: R1 heights 2.60 → 3.29, R2 canopy 2.46 → 2.81.
- **City tour:** `tools/dev/shots.ts` and the `kuching-city-tour` skill (14 fixed views, desktop and phone).
- **Real data already in:** Open Buildings 2.5D heights (flag `heights`), the canopy map (flag `canopy`),
  Sentinel-2 land cover and roof palettes (flag `realmap`), and roundabouts and the south of the city.
- **Skills:** `kuching-verify` (typecheck, unit, e2e in Edge, build, perf), `kuching-city-tour`,
  `kuching-milestone`, and `kuching-district` (only if a fix really needs one street rebuilt).

## Steps

1. **Critique (do this before writing any code).** Grow the sample to about 40 usable pairs across at least
   8 areas: old town, Padungan, Satok, Tabuan, 3rd Mile, Kenyalang, the Saradise and Spring malls, the airport
   road and kampung areas. Pick street-level photos taken in daylight with the camera close to the road. Score
   each pair 1–5 and write down *why* in a table. Then group the differences into causes, for example: facade
   rhythm and storey height, shopfront depth and five-foot ways, roof form, pavement and kerb, wires and poles,
   signage density, wall colour and weathering, setbacks and fences, road width and markings, vegetation.
   Rank the causes by **how much of the city they affect × how wrong they look**.
   Write the result to `docs/realism/photo-match/round2/CRITIQUE.md`, together with a contact sheet.
   **Stop here and show the owner the ranking with your recommended top 3.** The owner picks.
2. **Fix the picked causes in the generators** (the classifier and row atlas, StreetEdges, HeritageRow, V5 kit,
   and so on), each behind one new flag. Prefer measured or open data over invented detail. Keep hand-built
   places as they are.
3. **Prove it.**
   - Blind-score the same pairs before and after, with the flag off and on.
   - Take the city tour before and after.
   - Run `kuching-verify`.
   - Run a real-phone bench (`tools/dev/phone-bench.sh`, balanced pairs) on routes A/C/E/F. The budget is phone
     p95 ≤ 33 ms. First check that no other session is benching the Huawei:
     `Get-CimInstance Win32_Process` for `drive-bench`.
4. **Close out** with `kuching-milestone`: notes in `docs/realism/photo-match/round2/NOTES.md` and a local
   commit. **Do not merge or push**: the owner approves both.

## Rules and pitfalls

- An economy session (E2a fuel) is running in parallel on its own branch. Leave `src/play/`, `economy.json` and
  the save format alone.
- Hand off at about 60 % context, after committing and writing NOTES.
- Use subagents for wide searches. Sonnet subagents are fine for mechanical shot-taking.
- Worktrees have no `node_modules`. Junction in the main checkout's copy, and also `data-src/osm` for the
  landmark tests. Remove the junctions with `cmd /c rmdir`.
- Before you touch data, re-pin the chunk digests and hashes on the old data, so that test changes stay
  explainable.
- A mesh without a `normal` attribute renders black at High (GTAO).
- If the in-app browser pane is hidden, the game stops rendering. Take shots with `tools/dev/shots.ts` and a
  `cam` view instead. `?view=x,y,z,yaw,pitch,fov` takes radians, and a yaw of 0 faces south.
- A stale e2e server on port 5174 or leftover vite child processes give false results. Kill them first.
- Unit test U1.4 (`tests/unit/char-p5.test.ts`) is flaky when the machine is under load. Rerun it alone before
  you call it a regression.
- Desktop triangle counts are noisy, so trust the phone bench for cost.
