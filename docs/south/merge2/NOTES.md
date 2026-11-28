# Merge 2: icons rounds 2–5 into perf-south (after S2, before S3a)

The owner, 2026-11-29: **"Merge, then S3a."** Branch `claude/perf-south-merge2-3c1148`, from S2's commit `20cee68`
(P0–P3, night 3, icons Q1–Q3, the map grown south to the airport). **Status: DONE; S3a may start** (details at the end).

One real merge commit, `b3edccc`: `night/city-realism-2` **at exactly `2037aba`** (nothing after it). Six commits on top
of `43128c0` (the icons tip the first merge took):

| Commit | What |
|---|---|
| `5b774e2` | Icons round 2: the event calendar (36 timed events, data only), the Great Cat's Deepavali sari, smoke haze |
| `b159cd6` | The black river on High: the water mesh gets up-normals (GTAO draws each mesh's normals) |
| `8958026` | Research notes (`reports/`, `research_notes/`) |
| `fd7258b`, `7195e74`, `2037aba` | Icons rounds 3–5: the riverside stepped terrace by the Darul Hana Bridge (no railing, walkable steps into the water) with two bronze crocodiles on plinths at its edge; the crocodiles move from OSM node 12778741083 (chunk `1_-1`) to the terrace (chunk `0_-1`); the water jets are dropped |

No data file in `public/data/kuching/` was touched by the six commits, so nothing had to be regenerated or reconciled
with S2's data.

## Conflicts and how they were resolved

Five files (all LF; no CRLF file conflicted):
- `docs/FLAGS.md`: P2/P3/N3-M3/merge rows kept; the `icons` row taken from rounds 3–4 (the terrace and the crocodiles;
  round 2's `?smokeHaze=` note merged without conflict).
- `src/life/Life.ts`: P3's `this.crowd` (adaptive crowd step) and round 2's smoke factor both applied to the vehicle and
  walker targets.
- `src/world/CollisionWorld.ts`: imports of both sides (the terrace treads, `CROC_KEY`, and N3-M2's `satokObstacles`).
- `src/world/WaterBuilder.ts`: **both sides fixed the same black river.** N3-M3 (`f6df8a7`) set the up-normal only with
  `?nightlight` on; `b159cd6` sets it always. Kept the icons version (always): the default picture is unchanged, and
  `?nightlight=0` on High is no longer black either. The now unused `nightLightEnabled` import was removed.
- `src/world/landmarks/crocodiles.ts`: rounds 3–5 taken whole. Round 3 dropped the water jets (unconfirmed by any
  source), so their `Set`, the clock listener and the first merge's `adopter('croc-jets', …)` are gone.

Follow-ups in the same merge commit:
- `tests/unit/merge-adopt.test.ts`: its second test checked the crocodiles' adopter, which no longer exists; it now checks
  that a tagged object nobody adopts is left as built. `adopt.ts` itself stays (generic; no builder uses it today).
- `tools/dev/merge-probe.mts`: the crocodiles are looked for at the terrace (136, −226), without jets.

## The worker path (chunk builders run in the chunk worker since P1)

| Change | Where it runs | Finding |
|---|---|---|
| Terrace steps, plinths, crocodiles (`crocodiles.ts`) | worker (landmark builder) | Shared `Model` materials only (no `MODULE_MATERIALS` entry needed); no build-time state, no clock/env listener (the jets were the only one, now gone), so **no adopter needed**. Uses `ctx.height`, which the worker has. |
| Railing cut along the terrace (`RoadBuilder.ts` `openAt`) | worker | Pure geometry (`onTerrace`) + `iconsEnabled()`, which `workerEnv.ts` sets from the page's query. |
| No inferred trees on the steps (`VegetationBuilder.ts` `crocKeepOut`) | worker | Pure; runtime, not in the generator, so **no data regeneration**. |
| Walkable treads (`CollisionWorld.ts`) | main thread | Built from `terraceTreads` + the main thread's height map. |
| Great Cat's sari (`padungan.ts`) | worker | Outfit chosen at build time from `pageCalendar()`; the worker reads the same `location.search` and `navigator.webdriver` (`workerEnv.ts`), so **the same date and outfit on both threads**. No listener (the outfit does not change during a session). |
| Smoke haze (`dayCycle.ts` `withSmoke`, `WorldManager`) | main thread | Uniform values only (sky, clouds, fog, sun); no new material or program. `Life` thins walkers 55 % and traffic 25 % under haze. |
| Event calendar (`calendar.ts`) | either | Pure data and lookups; no visuals yet. |
| Water up-normals (`WaterBuilder.ts`) | worker | A normal attribute; `serialize.ts` carries every attribute. |

**S2's regenerated chunks:** the terrace's chunk `0_-1` gained two new OSM `landuse` polygons in S2 (commercial, at x 57–256,
z −129…0 and x 0–108, z −207…0) that do not reach the terrace (x 100–172, z −254…−199); its rail and shore lines are
unchanged. The height grid was regenerated (433 × 737): the terrace top is 1.80 m on both the old and the new grid, at all four
bank vertices and both plinths. CROC_KEY moved from `1_-1` to `0_-1`; no chunk key changed.

**`worker-compare`** (Low, the seven usual places + S2's five south spots + the terrace at (136, −226), `raw/compare-low*.txt`):
- Run 1: 188 chunks, **127 identical, 55 differ only in the sign texture's `flipY`, 6 in roads / kerbs / furniture at
  chunk borders** (`-1_-1`, `4_18`, `-1_21`, `2_27`, `-3_29`, `6_9`); **no "could not build" warning**, no console error.
  S2 saw 6 of this kind too, including the same `-3_29` and `2_27`.
- Run 2: 127 / 53 / 8 (a different set at borders, `-1_-1` again). Run 3 (default spots + (−128, −128)): `-1_-1`
  **identical**, `-1_0`, `3_0`, `4_0`, `5_0`, `2_-2` differ. With `?icons=0` on both sides: `-1_0`, `3_0`, `4_0`, `2_-2` differ
  in the same way. So these are the known neighbour race (which chunks depends on streaming order), not the icons.
- **The terrace chunk `0_-1` is identical in every run** apart from `flipY`.

## Checks

- **Typecheck** clean. **Unit tests 390/390** (`npm test`; S2's 385 + round 2's 5 new icons tests; `merge-adopt` rewritten).
- **e2e, full suite on a fresh server** (per-checkout port, `reuseExistingServer: false`, merge commit `b3edccc`, 52 min,
  `raw/e2e-full.txt`): **170 passed, 1 failed, 8 did not run** (179 tests: round 2 added one icons test).
  - The failure is `character-p5.spec.ts` E1.1 (worst frame over 12 character swaps ≤ 50 ms; got 167 ms), the frame-time
    test that also failed in the first merge's and S2's full runs. `worker-compare` and the desktop shots were running on the
    laptop at the same time. Its 8 serial siblings did not run. The whole file re-run on an idle laptop: **9/9**
    (`raw/e2e-rerun-character-p5.txt`). So **all 179 tests pass** on the merge.
  - `icons.spec.ts` 4/4 in the full run: the terrace can be walked down, the fritter cart, the Great Cat's outfit and
    sari, and the smoke haze (on by date, off with `?smokeHaze=0`).
  - The layout specs' rewritten `docs/screenshots/*.png` were restored.
- **Desktop shots** (preview of the merge build `C:/Kuching3D-night-builds/merge2a`, `desktop/`), each next to the icons
  session's own views:
  - The terrace, steps and crocodiles (`tools/dev/crocs-views.json`, Medium, `desktop/crocs/`) against
    `docs/night2/crocs5/after/`: the same steps into the water with no railing, the same plinths and crocodiles in all five
    views; differences are walkers and Medium's softer light.
  - Smoke haze (`tools/dev/icons2-views.json`, `?date=2026-08-22`, `desktop/haze/`) against `docs/night2/icons2/after/`: the
    same milky yellow-grey sky and fog at the waterfront, Padungan, Carpenter Street and the Cat Column. The two waterfront
    views differ as they should: round 2 still had the crocodiles at the old node, and its river was black (before
    `b159cd6`).
  - The Deepavali sari (`?date=2025-10-09`, the Great Cat camera of `icons-views.json`, `desktop/cat/`) against
    `icons2/after/outfits/`: the same saffron skirt, maroon top, garlands and gold head band by day; at night the cat and
    the gate are also lit by N3-M3's lamps (round 2 was before N3-M3).
  - The fountain show (Friday 2026-11-27, 20:35, High, `desktop/show/`): the crocodiles at the terrace with no jets, as
    round 3 intends. There is no other fountain-show visual in the game (the show times are calendar data).
  - **The river on High** (`desktop/river-high/`, `desktop/river-high-nl0/`): not black by day, at night in rain, or at the
    steps; the same with `?nightlight=0`.
  - Console: three `GL_INVALID_VALUE: glGetProgramiv` warnings on High, also in N3-M3's own logs (`docs/night3/m3/*.txt`):
    not from this merge.

## Quality: blind critique (kuching-city-tour rubric, fresh reviewer subagent, sides shuffled)

Tour views 01 waterfront, 07 Padungan, 13 river to DUN, desktop Medium 1366×768 at 09:40 (`tour-desktop/`), against
S2's (`docs/south/s2/tour-desktop/`). Pixels differing by more than 40 levels: 0.10 %, 0.33 %, 0.65 % (walkers). Key and
result: `raw/critique-key.json`, `raw/critique.json`, the shuffled pairs in `critique/`.

| View | S2 | Merge 2 | What differs |
|---|---|---|---|
| 01 waterfront | 3 | 3 | walkers only |
| 07 Padungan | 3 | 3 | walkers only |
| 13 river to DUN | 3 | 3 | walkers only |

None of the three tour cameras shows the terrace (about 250 m from view 13's camera, out of its frame). The reviewer's common
complaints (both sides): parked kapcai drawn as a lump, blank shutters and thin five-foot ways, lawns and toy trees, a clean
road without patches or drains, crisp air, sparse kampung houses on the far bank.

## The owner's phone (Huawei Y9 Prime 2019, Low, `tools/dev/phone-bench.sh`, adaptation on, `--settle=60`)

Build `C:/Kuching3D-night-builds/merge2a` (`b3edccc`), 3 cold runs of A, C, E, F, G, time pinned
(`--query=time=day&rain=off`, 09:40, dry), battery gate 36 °C, exactly as S2 ran its day series. Logs in `raw/day/` and
`raw/day-series.txt`; the drive-bench JSON files are kept out of git in `C:/Kuching3D-night-builds/merge2-bench-raw/`.

### By day

| p95 ms (each run) | A | C | E | F | G |
|---|---|---|---|---|---|
| **Merge 2** | **32.6** (32.6, 32.2, 32.7) | **31.9** (31.9, 32.2, 31.8) | **29.5** (29.5, 29.6, 29.2) | **29.2** (29.4, 29.2, 29.2) | **29.8** (29.8, 29.9, 29.8) |
| S2 (its notes) | 33.0 | 32.0 | 29.9 | 30.1 | 30.1 |
| Median frame, merge 2 | 22.3 | 20.0 | 17.8 | 18.1 | 18.2 |

**Budget held: every scene within 0.5 ms of S2, and none slower** (A −0.4, C −0.1, E −0.4, F −0.9, G −0.3; differences
of this size are run-to-run noise, the merge adds nothing to these frames). As in S2, A and C sit at the render-scale floor
(0.75) with the crowd step on; E, F, G at 0.95–1.0. Start-up (`loadMs`) 6.60, 6.43, 6.46 s (S2: 5.58, 6.65, 6.26).

**Frames over 100 ms while driving:** E 108 ms and G 113 ms, both in run 1; none in runs 2 and 3, none in A, C, F. Both are
"other" frames: 12–14 ms of the game's own code, the rest outside it, **no chunk built, no new geometry, program or
texture in the frame** (the class P1 traced to GPU-process stalls; S2 had three of them by day). **None comes from
building or uploads.** G reached the Departure Hall kerb in all three runs with 0 unbuilt frames and 0 impacts; C, E and F
reached their ends with 0 unbuilt frames as well.

### Smoke haze on Low (`raw/smoke-series.txt`, `raw/smoke/`)

The same build, `?smokeHaze=1` against `?smokeHaze=0` (both `time=day&rain=off`, adaptation on, `--settle=60`), 2
alternating cold pairs of A and C, the old town's heaviest pixels, straight after the day series:

| | A p95 (each run) | A mean of 3 s windows | C p95 (each run) | `life` ms / frame |
|---|---|---|---|---|
| `smokeHaze=0` | 33.0, 32.3 | 23.5, 23.0 | 31.8, 32.1 | 0.26–0.30 |
| `smokeHaze=1` | 33.6, 32.4 | 23.5, 23.4 | 31.7, 31.6 | 0.23–0.26 |

**No measurable cost:** A +0.35 ms and C −0.3 ms on average, inside the run-to-run spread; the same draw calls (A 114,
C 102) and triangles, and no new program. That is expected: the haze changes uniform values only (sky, clouds, fog density
and colour, sun), the fog term runs on every pixel with or without it, and it thins the walkers (55 %) and traffic (25 %),
which is why `life` costs a little less. **No Low path was needed**, and the look is unchanged on Low.

## Pitfalls for S3

- **A new worktree has no `node_modules`.** `npx tsc` then silently resolves the main checkout's packages (typecheck
  passes), but unit tests that import `node_modules/three/...` by path fail. `npm ci` takes 4 s. Copy the `data-src`
  caches (`dem`, `osm`, `overture`, `found.txt`) from S2's worktree, as its notes say.
- **The game's date on the phone is the real date** (`navigator.webdriver` is false there): the Great Cat's outfit and the
  smoke haze follow it. From 1 Dec the cat wears its Christmas outfit, and from 15 Aug to 30 Sep the haze is on (fewer
  walkers and cars). A bench that must compare with earlier numbers should pin the date too:
  `--query=time=day&rain=off&date=2026-11-28` (the automated browsers' fixed date). Tonight (29 Nov) has neither.
- **The bench does not record its page query.** To vary the query between a build and its BASE, put `--query=` in
  `EXTRA` / `BASE_EXTRA` and leave `QUERY` empty (`phone-bench.sh` passes the first `--query=` it gets).
- **Stopping a background `vite preview` shell leaves its node child listening** (port 4310 here). Find it by command line
  (`Get-CimInstance Win32_Process`) and stop that PID.
- **`worker-compare`'s border differences move between runs** (the neighbour race depends on streaming order). To judge one
  chunk, re-run, or run with the feature's flag off on both sides (`--a="worker=0&icons=0" --b="icons=0"`).
- **`character-p5` E1.1 fails whenever the laptop is busy** (it did in the first merge, in S2 and here); re-run the file
  alone before reading anything into it.
- **The crocodiles moved to chunk `0_-1`** (`CROC_KEY`); `1_-1` (OSM node 12778741083) is some other sculpture. `adopt.ts`
  now has no user. A new landmark builder that keeps a reference to what it built, or listens to the clock or the weather,
  must still use `adopt(o, name)` + `adopter(name, …)`.
- On High, Edge logs three `GL_INVALID_VALUE: glGetProgramiv` warnings (also in N3-M3's logs): not new.

## Status

**DONE; S3a may start.** The merge holds every phone budget by day (A/C/E/F/G 32.6/31.9/29.5/29.2/29.8 ms, all within 0.5
ms of S2 and none slower), no frame over 100 ms from building or uploads, the smoke haze costs nothing measurable on Low,
all 179 e2e and 390 unit tests pass, `worker-compare` shows no new difference, and each icon shows as the icons session
shot it. Night was not re-measured: the merge adds nothing that runs at night except the steps' and crocodiles' geometry
(shared landmark material, already lit) and the always-on water normal, which N3-M3 already set by default.
