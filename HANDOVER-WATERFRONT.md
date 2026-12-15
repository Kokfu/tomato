# Kuching 3D | Waterfront first run
Local browser build, Windows. Start with the real game, not a screenshot or a separate mockup.

## Play it
1. Double-click `START-WATERFRONT.cmd` in this checkout. Keep its terminal open. If the browser does not open automatically, use http://127.0.0.1:41743/ on this PC. Close that terminal or press Ctrl+C to stop.
2. Choose **Waterfront walk** and confirm a character when asked. Go toward the river using W or the left stick. When **Find gold roof** appears, stop walking, drag the view to the right following the arrow and center the gold roof of the Sarawak State Legislative Assembly (DUN) for about half a second. **Walk complete** points to **T** or **Phone → Nearby activities** with default features.
3. Choose **Start Exploring** instead for the original free roam. **Skip** or Q dismisses the walk. Starting a job or GPS route, entering driving or fly mode, or leaving the area also ends it. To repeat from zero without touching a save, use a new private browsing session. An existing save more than 1 m from the original spawn continues where you left off and does not offer the walk. Custom views and `?ux1=0` also suppress it.

The launcher serves only the built `dist` on IPv4 loopback, not your source or home network. It never installs dependencies, replaces another listener or starts a deployment. A phone cannot use this loopback URL. A separate browser profile, port or hostname has separate local storage.

## What changed
| Before (development branch) | Candidate |
|---|---|
| Start Exploring, then little direction. | A choice between an optional two-step introduction and free roam; no new paid jobs, progress currency or save migration. |
| A shelter post intruded into the opening shot. | Same map spawn, a shorter camera and changed framing, easing back as you clear the shelter. |
| Solid promenade crowns and palms. | 28 rain trees and 31 palms reuse the detailed vegetation kit and existing Low quality rendering path. Collision and source map stay the same. |
| WebGL failure could leave “Loading map data” indefinitely. | An actionable error with Retry; stalled startup is guarded while visible. Retry cannot add WebGL 2 to an unsupported device. |

## Release checks | 16 Dec 2026 (MYT)
Measured game runtime: `d9937ba823e4610222407c3b39af2197b4f0ecf2` (matched the tested build stamp; a subsequent launcher/documentation build can show a later ID). Baseline: `d8436b16`. Node 24.16.0, Vite 8.3.8, headless Edge 159.0.4402.55, Intel UHD via D3D11.

| Measured locally | Before | Candidate |
|---|---:|---:|
| Production files | 2,230 | 2,231 |
| Full directory, uncompressed bytes | 36,651,240 | 36,675,915 |
| Main JavaScript, minified bytes | 1,823,642 | 1,830,403 |
| HTML + all generated assets, gzip bytes | 1,009,629 | 1,017,671 |
| First visit: app incl. chosen character, gzip estimate (target <5 MB) | 2.69 MB | 2.70 MB |
| First visit: map, gzip estimate (target <10 MB) | 1.15 MB | 1.15 MB |

All 2,218 copied public files matched by path-and-content SHA-256, including map and model files. The original >900 kB Vite chunk warning remains. Gzip numbers use Node's gzip on each file, not a Cloudflare network transfer; full directory size is not first-load size.

- Existing `tests/e2e/production.spec.ts` assertions passed 2/2 per build: subdirectory asset paths, actual walking, credits and download caps. Fresh pick: 108 → 109 responses by unique path, no character GLB before selection, only the chosen character afterwards, no OP reference photographs.
- The chosen local port is **41743**. Windows reserved the earlier candidate 61743. The server passed 15 path, Host, method and content-access checks; a second `.cmd --no-open` correctly refused the occupied port and left the first server intact. The missing-build test also rejected an absent `dist`.
- New `tests/e2e/waterfront-first-layout.spec.ts` checks passed 6/6 in Edge at laptop 1366×768 and emulated touch 360×800. They exercised first-visit movement and camera using real browser inputs, returning-player pause/resume and skipping, and simulated WebGL unavailability followed by a successful retry. See `test-results/useqa-outputB/` for the title, walk, view and recovery captures.
- The guided route and related play checks passed 7/7. In the broad suite two OSM fixture files were missing from the new worktree because they are ignored by Git. After copying and matching them to the original checkout, the focused landmark tests passed 14/14. The full Node unit-suite rerun exited 0 with the two fixtures restored. This is not a full browser or device regression pass.
- The same dry-day camera pose (original spawn, yaw 0, pitch 0.16, distance 4.4) loaded without page or HTTP errors through the preview. Low on emulated touch 390×844 (487×1055 render target, no shadows) went from 46 to 47 full-scene draw calls and 126,727 to 132,277 triangles. Medium 1366×768 kept shadows; calls varied with scene activity, 107–132 before vs 111–138 after. These are snapshots after settling, not a speed claim.

Local evidence (ignored by Git): `test-results/waterfront-budget/` contains `size-check.json`, per-tier diagnostics and `static-production-*.png`. For both builds the original production assertions used an isolated output path, production files served below a URL subdirectory and redirected screenshots. A first baseline-only wrapper failed to normalize Windows separators; the corrected wrapper was used for both comparisons. Do not count the old wrapper timeouts as game failures.

## Still open
- This is a first-run and Waterfront improvement, not a citywide remodel, new campaign, multiplayer update, or replacement for current save logic.
- No physical Huawei, Android or iOS run. No FPS or frame-time claim: concurrent desktop sessions were not a controlled performance benchmark. Verify independently with the same dry-day route, matched settings, at least three alternating runs, and a real phone before calling it faster.
- No GitHub push, Workers release or change to the existing public URL. Before any release, review the development branch's full delta against the actual deployment, including the existing economy and save migrations, and test with a separate profile.

## Continue work
- Branch `fix/waterfront-first-run` starts at `night/city-realism-2` / `d8436b16`, not the old `main` branch or a download of the Workers URL. Development worktree: `C:\Users\kokfu\Kuching-Waterfront-First-Run`.
- Entry and camera: `src/main.ts`. Title and errors: `index.html`, `src/ui/GameMenu.ts`, `src/styles/main.css` and `src/styles/waterfront.svg`. Guided walk: `src/play/firstWalkRoute.ts` (pure step logic), `src/play/firstWalk.ts` (HUD), `src/styles/firstWalk.css`, `src/play/Play.ts` (avoid competing prompts).
- Promenade trees: `src/world/district/waterfrontTrees.ts`, `src/world/VegetationBuilder.ts`, `src/world/district/Dressing.ts`. To inspect the older solid vegetation, compare at the same pose/time with `?leaves=0` (also changes the city's other trees).
- Use a WebGL 2 browser. If a local build is absent after a fresh checkout, use Node 24.16 and run `npm.cmd ci` first. The prepared worktree already has dependencies. Do not regenerate map data to run this preview.

```powershell
cd "$HOME\Kuching-Waterfront-First-Run"
npm.cmd run typecheck
node --test tests/unit/firstWalk.test.ts tests/unit/waterfront-trees.test.ts
npm.cmd run build
.\START-WATERFRONT.cmd
```

The compiled build is ignored by Git. After source changes, rebuild before launching; check Settings for the build ID. The launcher never builds or publishes on startup. To use a different local port when 41743 is occupied: `npm.cmd run preview -- --host 127.0.0.1 --port 41744 --strictPort`. Do not use bare Vite defaults: this repository otherwise listens beyond loopback.
