# Street fix round 4: hand-off brief (written 2026-12-13 by the first session)

The owner's prompt was "Fable 5.2 High, map round 4: bring in the airport pass, fix the weakest views, then the
city-wide leftovers" (`FABLE_STREET_FIX_4_PROMPT.md`; the file is not on disk, it was pasted into the first session).
This brief carries its rules and what is left. The report is `docs/realism/street-fix/PROGRESS.md`, part "Round 4":
read it first, then `CLAUDE.md`, then this file. **Work without stopping to ask; commit each finished item locally;
append to PROGRESS.md after every item.**

## Where things are

- Worktree `D:/Projects/tomato/.claude/worktrees/street-fix-4`, branch `claude/street-fix-4` (cut from
  `night/city-realism-2` at 39d24f92). `node_modules` and `data-src` are junctions to the main checkout
  (`D:\Projects\tomato`): never delete them recursively (remove with `cmd /c rmdir` only).
- **Never commit to `night/city-realism-2` or `main`; do not merge into them; do not push.**
- **Leave `src/play/`, `src/ui/Phone.ts`, `economy.json` and the save format alone.** Also not `src/v5/vehicles.ts`,
  `src/vehicle/`, `src/life/`. Keep each file's line endings (most are CRLF in the working copy, LF in git).
- Never run `npm run data:build`; run only the one generator an item needs and diff its output.
- Sources: `docs/MAP_SOURCES.md`; **never Google imagery of any kind; no real business names or logos unless verified
  in a photograph of that exact lot.**
- This machine ("boss"): nothing on C:. Builds in `D:/Projects/tomato-builds/sf4-*`, temp `D:/Projects/tomato-tmp`
  (set `TEMP` and `TMP` for heavy commands). **No Edge: every browser tool needs `K3D_CHANNEL=chrome`.** Node 24.
- `vite preview` ports 4190 to 4193 only. Bench lock: `D:/Projects/tomato-builds/bench.lock` (a directory with
  `owner.txt`); this round holds it (owner text "street-fix-4"); release it at the very end (delete `owner.txt`, then
  `rmdir`). Shots, budgets and anything on the phone need it.
- The desktop is a disconnected RDP session: frames cap near 31.6 ms, so report triangles and draw calls, not desktop
  frame times.
- Phone: adb serial `K7ENW19708002130`, adb in `D:\DevTools\platform-tools`. Phone A/Bs go to a **Sonnet subagent, one
  at a time**: `SCEN=A,C,E,F PORT=4191 OFFQ='<flag>=0' bash tools/dev/street-fix/phone-ab2.sh <dist> docs/realism/street-fix/perf-phone-<n>`
  (it pins the bench tab, waits for portrait, logs each arm's css size in `orientation.log`; four arms of about 15 to
  20 to 25 minutes). Next free number: **27** (24 is the Spring's, 25 Saradise's, 26 the parked cars'). Leave the owner's Chrome tabs on the phone alone. If `adb devices` shows no
  phone, write "phone A/B owed" and go on. Do not edit `tools/dev/drive-bench.ts` or `phone-bench.sh` during a run.
- Do not save source files while an e2e run is going (the dev server reloads; even a notes file broke one run). Pass
  Playwright **spec file paths**. Known failures on the base: `m6-life:119`, `econ-e6c:37`, `econ-e11a:29`,
  `character-p5:67`. `gps` is flaky under load: re-run it alone. Restore `docs/screenshots` after `gps`, `layout`, `ui`.
- Comparisons on this machine alternate arms. Blind sheets are judged by a Sonnet subagent that is told nothing about
  the change and reads only the numbered JPEGs; ask it to say what each sheet shows (it once reported a folder's rows
  against the wrong sheet numbers), and check its rows against the key afterwards.

## Method per item (from round 3's prompt, still in force)

See the gap (game shots beside photographs) -> fix behind its own flag (`src/flags.ts`, `LAB_FLAGS`, `docs/FLAGS.md`,
`tests/unit/flags.test.ts`; on by default; `?<flag>=0` is today) -> prove (before | after sheets from a frozen
`vite build` on `vite preview`, `life=0&adapt=0`, a warm-up view first, desktop 1024 x 768 and phone 390 x 844, High
and Low; blind verdict; an item the judge does not prefer stays off) -> verify (typecheck, `npm test`, targeted e2e,
build) -> budget (about +12 % triangles in the chunks touched, draw calls flat; `tools/dev/chunk-tris.mts`) -> phone
A/B -> notes in `docs/realism/street-fix/<item>/NOTES.md` -> local commit -> PROGRESS.md. Tour cameras never move.
Useful: `tools/dev/shots.ts` (`@views.json`, `--url`, `--size`, `--mobile`, `--quality`, `--quality-at-load`,
`--jpeg`, `--clean`), `tools/dev/street-fix/blind-set.mts`, `triple-sheet.mts`; the Spring item is a worked example
(`spring/NOTES.md`, the matrix script is in the report's description).

## Done

1. Round 4 brought in (`airportfix` on, `carfix` off, tests re-pinned, airport chunk +10.4 %). Its phone A/B
   (`perf-phone-23/`, routes A, C, E, F, G, K) is in: **no measurable change** (mean of routes 26.2 against 26.5 ms p95,
   medians equal, every arm portrait); table in PROGRESS.md under R4-1.
2. The Spring's entrance, `springfix` (a48d9cca): blind 8 : 0 : 8, budgets met. **Its phone A/B (A, C, E, F) was
   running as `perf-phone-24` when the second session ended** (a Sonnet subagent, started 05:18 on 2026-12-13, four arms,
   due about 07:00; log `D:/Projects/tomato-tmp/sf4-phone-24.log`, it ends with `== all arms done`; the bench serves on
   port 4191). The phone is busy until then. **When it is done:** if `perf-phone-24/AB-RESULTS.md` is missing, write it
   with `node tools/dev/street-fix/phone-ab-table.mjs docs/realism/street-fix/perf-phone-24`, check every arm is
   360 x 700, move the four `.json` files to `D:/Projects/tomato-tmp/sf4-phone-24-json/`, write the table under R4-2 in
   PROGRESS.md and commit it with the `.txt` files. Then run Saradise's (`perf-phone-25`, see 2b). The bench lock is
   still held by this round (owner.txt: street-fix-4).

2b. Saradise on the phone, tour views 17 and 18, `sarafix` (4cb2064c, second session): road paint on the loop roads and
    the blocks' ground floor; blind 16 : 0 : 4, budgets met (at most +5.2 % triangles in a chunk). Phone A/B
    (`perf-phone-25`): no measurable change. Its weak spots (posters read as colour blocks, the arrow in view 17, blank boards) are in
    `saradise/NOTES.md`. View 16 belongs to item 4.

2c. Parked cars, second try, `carfix` v2, **on by default** (`cars/NOTES.md`): blind 18 : 2 : 12. The car alone adds at most
    +5.0 % (Low) and +10.2 % (High) in a chunk. **With `airportfix` the airport chunk `-2_30` is +16.0 % / +20.9 % over
    `night/city-realism-2`**: over 12 % as a sum, though each item kept to its own. Phone run 26 stopped in its fourth arm: no
    cost seen; **a full run of routes G and K is owed** (next free number: 27).
2d. `night/city-realism-2` (685b08f7) merged into this branch on 2026-12-24 (731f479a), no conflicts. Whether to merge
    the branch back is the owner's decision.

**Since 2026-12-24 this PC has Edge** (no `K3D_CHANNEL` needed), and over Remote Desktop every browser tool needs
`K3D_ANGLE=vulkan`; `shots.ts` and `chunk-tris.mts` read it now. The bench lock is not held by this round any more: take
it per run.

Second session's tools and pitfalls: `tools/dev/street-fix/phone-ab-table.mjs <dir>` prints a phone folder's p95 and
median table and each arm's page size (`orientation.log` of run 23 has no sizes: its grep does not match the JSON);
`python` is not on this PC's PATH, so scripted edits of CRLF files went through a small node helper; a `vite preview`
started as a background task is cut off after 30 minutes by the task limit but its node process can live on (check
`netstat -ano` for 4190 to 4193 and stop your own by PID); shuffle blind sets until each folder has both sides (two
seeds gave five of five on one side). **Phone runs drift upward in arm order** (run 23: E 22.4, 24.8, 25.2, 25.8), so keep the order on, off, off, on. The
last two arms of run 23 also overlapped desktop builds, sheets and e2e (the PC serves the phone its chunk files); the
drift began before that work, so nothing shows the desktop load mattered and nothing rules it out. As a precaution
runs 24 and 25 were left alone (no desktop work while they ran).

## Left, in order

3. Parked cars: done, see "Done" 2c. Next is item 4; ground, shop signs and trees have not been started.
4. **Ground, verges, aprons:** (a) `verges` second try (terrain grass, leaf-card hedges, a railing, a street-based town
   test; `verges/NOTES.md`); (b) `aprons` second try (aisle cameras, 0.15 m bay lines, bays clipped to the aisle;
   `aprons/NOTES.md`); (c) the airport's muddy ground smear and the south's flat ground textures, if one terrain
   shading change fixes both. Re-shoot tour view 16 here.
5. **Shop signs, second pass inside `signs`:** lettering, board heights, blade signs, lit boxes at night, terrace rows,
   mall signs as lit boxes; blind against today's `signs`, day and night.
6. **Trees:** rain tree shape variety, real palm fronds, leaf cards on district trees; measure every step on the phone.
7. **Hand-built places' leftovers** under `streetfix`, each with its own `?<place>fix=0`: Padungan east, the temples,
   Main Bazaar, the Padang, Tunku Abdul Rahman, the smaller rows (`padungan-east/GAPS.md`, `temples/GAPS.md`).
8. **Places never checked against photographs**, only if the round allows.

**Not this round; write down what each would take:** land cover beyond the 108 core chunks, growing the map box
(`docs/BUILD_BOX_PLAN.md`), river jetties and stairs.

A finished, verified item is worth more than three half-done ones. At about 60 % of the context: commit, update
PROGRESS.md and this brief's "Done" and "Left", and hand off again.
