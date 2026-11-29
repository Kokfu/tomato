# EM notes: the south line merged before E1

Branch `econ-em`, from `claude/econ-ideas-2-9b9636` (E0 `82bc3cc` + round-2 ideas `2e17de4`). Status: **DONE; E1 may start.**

**What a player sees.** Night 2's economy (E0: Wallet, app-grid phone, save v2) on the south line's game: the map grown
south to the airport (S2), the icons (crocodiles on the riverside terrace, the fritter cart, the Great Cat's outfits, smoke
haze by date), P1 chunk workers, P2 lighter frames, P3 adaptive quality, night 3's light and rain. Nothing new is built.

## What was merged, and at which commits

| Commit | What |
|---|---|
| `5e8324e` | One real merge commit: `claude/perf-south-merge2-3c1148` at exactly `3d33197` (S2 + icons rounds 2-5, status DONE) |
| `0f4e1ee` | Cherry-pick of `8c326cd` (E1-prep: the `services.json` generator, from branch `e1-services-data`), with `services.json` regenerated on the big map |
| (this commit) | `PLAN_ECONOMY.md` updates, these notes, the bench |

## Conflicts and how they were resolved

Merge (5 files, all LF):
- `src/flags.ts`, `tests/unit/flags.test.ts`: both sides' flags kept (south: `icons`, `places`, `nightlight`; E0: `econ` and
  the reserved economy flags). **One name clashed: `places`.** E0 had reserved it (unused) for E1's places to spend; N3-M2
  uses `?places=` for the weakest places (Satok, The Spring, the City Mosque forecourt, shopfront lines), a world flag read
  in the chunk worker. Kept N3-M2's, and renamed the economy one **`services`** (matches `services.json`), so `?econ=0`
  does not switch off world visuals. Nothing read the reserved flag. `LAB_FLAGS` now lists both sets.
- `docs/FLAGS.md`: both sides' rows, with the same rename noted.
- `playwright.config.ts`: the south side's whole: a per-checkout port (5200-5999, hashed from the path), a fresh server every
  run, `PUBLIC_PORT` passed to Vite for the reload socket. E0's `PUBLIC_PORT=5174` default is gone; set `K3D_E2E_PORT` to
  pick a port.
- `docs/LIMITATIONS.md` (a whole-file conflict from the two sides' rewrites): the south side's file, with E0's "Saved
  progress", "A night-2 save is carried over" and "All prices ... are invented" lines put back in place of night 2's.

Merged without conflict but touched by both: `src/main.ts`, `src/vehicle/CarModel.ts` (E0 moved `START_PAINT` into
`VehiclePhysics.ts`; N3-M3 wrapped the car materials in `litAtNight`), `src/vehicle/VehiclePhysics.ts` (P1 sub-steps),
`tests/e2e/m7-play.spec.ts` (E0's `?econ=0`; P2's per-starter draw check), `PLAN_N3.md`. Checked by eye; different hunks.

Cherry-pick: `package.json` `data:build` (S2 had added `build-context.ts` to `data:streetscape`; kept it, and
`data:services` at the end of `data:build`). `vite.config.ts` (services.json in the data hash) merged cleanly.

## services.json, old vs new

Generated from S2's `data-src` caches (`dem`, `osm`, `overture`, `found.txt` copied from
`perf-south-s2-dde55c/data-src`; `overrides` identical, tracked). Two runs byte-identical. Details in
`docs/economy/e1-prep.md` (9.2 kB).

| | places | bytes | gzipped | streets | places without a street |
|---|---|---|---|---|---|
| E1-prep, night 2's box | 429 | 10,991 | 4,449 | 202 | 9 |
| **EM, the big map** | **913** | **23,564** | 8,911 | 429 | 22 |

By group (old -> new): fuel 33 -> 54, car workshop 88 -> 177, motorcycle workshop 15 -> 19, paint 13 -> 26, car dealer
57 -> 141, motorcycle dealer 11 -> 15, clothes 29 -> 58, flats 16 -> 52, terrace streets 116 -> 261, cargo 36 -> 81,
courier 11 -> 25, jetty 4 -> 4 (the same four). 416 of the 429 old places are still there; 13 terrace streets chose another
footprint. **Budget:** under 30 kB, but at an Overture limit of 0.5 it would be 29.5 kB.

## Checks

- `npm ci` in the new worktree, then **typecheck clean**.
- **Unit tests 417/417** (`npm test`): S2's 385 + icons round 2's 5 = the south's 390, E0's 18 (economy, ledger, save v2,
  migration, flags) and the cherry-picked `services.test.ts`'s 9.
- **Production build** clean (`C:/Kuching3D-night-builds/em`; the usual "chunks larger than 900 kB" warning only).
- **e2e, the full suite** (`raw/e2e-full.txt`, `0f4e1ee` + this commit's docs only, fresh server on this checkout's own
  port, one worker, 1.1 h, the laptop shared with the south chain): **185 passed, 0 failed** (the south's 179 + E0's 6).
  - E0's economy: `econ-e0` 2/2 (desktop-1920), `econ-e0-touch` 4/4 (mobile-390, mobile-360): a night-2 save carried over,
    a fare in the Wallet, **`?econ=0` plays and saves as night 2 and leaves `k3d.save2` alone**.
  - `m7-play` 3/3 with `?econ=0` (night 2's phone and v1 save), `m7-play-touch` 2/2 with the economy on.
  - The south's game: `icons` 4/4 (terrace, fritter cart, the Great Cat's outfit, smoke haze), and every streaming, driving,
    layout and touch spec; **`character-p5` 9/9** this time (it fails when the laptop is busy; it did not).
  - The layout specs' rewritten `docs/screenshots/*.png` were restored (`git checkout -- docs/screenshots`).
- `services.json`: two generator runs byte-identical (`cmp`).

## Desktop bench, scenario A, against `3d33197`

Builds `C:/Kuching3D-night-builds/em-base-3d33197` (`git archive 3d33197`, built in the scratchpad) and
`C:/Kuching3D-night-builds/em` (`0f4e1ee`). `drive-bench.ts --scenarios=A --quality=medium --runs=2`, desktop 1920x1080,
Edge headless on the laptop's Intel UHD, four pairs back to back, base first in each pair (12:51-12:56). Logs in `raw/`.

| p95 ms (cold, warm) | pair 1 | pair 2 | pair 3 | pair 4 | median of 8 | mean of 8 |
|---|---|---|---|---|---|---|
| base `3d33197` | 24.3, 23.2 | 24.5, 23.3 | 25.0, 25.5 | 29.9, 27.0 | 24.75 | 25.34 |
| EM | 23.8, 24.4 | 24.7, 26.8 | 24.1, 21.8 | 27.9, 28.6 | 24.55 | 25.26 |

**No cost:** -0.2 ms median, -0.1 ms mean, inside the 1 ms noise rule. The same draw calls (289/291), 87 programs, no
shader compiled after ready, start-up 5.3-5.9 s on both. Pair 4 is slower on both sides (the laptop's CPU load rose to
34-55 % from the south chain). The frame is mostly "other" (about 18 ms: vsync and GPU wait), render 2.2-2.6 ms.

**Phone check deferred to EP.**

## Pitfalls for E1

- **The flag is `services`, not `places`.** `?places=0` is N3-M2's world flag. `getFlags().services` is E1's switch for the
  places to spend; it is off with `?econ=0`.
- **Copy the `data-src` caches** (`dem`, `osm`, `overture`, `found.txt`) from `perf-south-s2-dde55c/data-src` into a new
  worktree before `npm test`: the landmark tests read `data-src/osm/kuching.json`. And `npm ci` first.
- **e2e port:** each checkout has its own port, and the suite always starts its own server. If it says the port "is already
  used", a server of this checkout is still running (or set `K3D_E2E_PORT`). `PUBLIC_PORT=5174` no longer does anything
  for the tests.
- **`services.json` is not versioned on fetch yet** (`e1-prep.md` point 3): fetch it with the build hash
  (`withDataVersion`), as the e1-prep notes say. The `ServicesFile` type and `SERVICE_GROUPS` live in
  `tools/generate-world/services.ts`; move them to `src/play/` when wiring.
- **The map is 81 km2 now:** "Find the nearest..." searches 913 places, not 429; the airport (S2) is 9.4 km from the
  Waterfront. Jetties still pass the road filter only 4 of 9 (E9 must read them separately).
- **The game's date** follows the real date outside automation (the icons' rule). From 1 Dec the Great Cat wears its
  Christmas outfit; automated browsers use 2026-11-28. Pin `?date=` in any shot or bench that must compare.
- **Chunk workers (P1):** anything an economy builder draws in a chunk runs in the worker; it must read flags through
  `getFlags()`, which works there because `workerEnv.ts` hands the worker the page's `location.search`, and keep no reference to what it built unless it uses `adopt()`.
- `character-p5` E1.1 fails when the laptop is busy; re-run the file alone.
