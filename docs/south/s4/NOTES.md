# S4: Docs and report

Branch `claude/perf-south-s4-101265`, from `1465cb7` (S3c's tip, which holds the whole PLAN_SOUTH line). **Status: DONE**
(2026-11-30). No game code changed.

## What was done
- **S3c acceptance recorded** (`9b680a5`): the owner, "Accept, start S4".
- **Docs:** `README.md` (map extent, the southern places, flags, links), `docs/FLAGS.md` (every new flag was already
  listed; the `worker` and `lowmerge` rows were wrong against the final code and are corrected), `docs/LIMITATIONS.md`
  (the places, performance limits; stale lines on signals, road widths, night light, rain, the worker and phone testing),
  `docs/ASSETS.md` (the consulted photographs, checked against `public/reference/manifest.json`),
  `docs/DATA_COVERAGE.md` (mapped and approximate, place by place).
- **Report:** `docs/south/REPORT.md`, with four sheets in `docs/south/`.

## Sheets
Made from existing shots with a throwaway PIL script (not committed). Nothing was shot again.
- Before: desktop `docs/night2/m3/desktop` (`git diff eb521e8 1ce6b8e -- src public index.html` is empty), phone
  `docs/south/p0/phone-tour`.
- After: desktop `docs/south/s3c/tour-desktop` (19 views). Phone: views 06, 19 from `s3c/tour-phone`; 05, 07, 17, 18
  from `s3b/tour-phone`; the rest from `s3a/tour-phone`.

## Checks (`raw/`)
- e2e, full suite, `K3D_E2E_PORT=5191`: **179/179**, 55.4 min, no re-runs. The specs' rewritten
  `docs/screenshots/*.png` were restored.
- Unit: **409/410**; `char-p5` U1.4 (a timing bound, 108 ms on a busy laptop) passes with its file alone, 51/51.
- Typecheck clean. Production build succeeds (`C:/Kuching3D-night-builds/s4`).
- Not run: the phone bench (the task forbids re-measuring), `worker-compare`, a desktop re-shoot (no sheet was missing).
- Setup in a new worktree: `npm ci`, and `data-src/osm` copied from the S3c worktree.
- The e2e server on 5191 had stopped by the end of the run; no server was started otherwise.

## Left open (also in the report)
- Roundabouts S0/S1; nothing pushed; not merged into `night/city-realism-2`; economy branches outside this line.
- `src/ui/Credits.ts` lists none of the Satok, Spring, Vivacity or airport photographs.
- `src/v5/lowTier.ts` glint half vector `kL - kVv` (P3's follow-up) is still there.
- The 0.6 m car-to-surface gap on drive G (S2) is not traced.
- Older sessions' vite servers still listening: 4178, 4321-4324, 5174, 5176, 5177.
- A stale code comment: `src/world/worker/chunkWorker.ts` line 3 says landmark models and labels stay on the main thread.
