# Project state (verified 2026-11-19)

Verified at HEAD `6feaccd549c55148e976b5de3808ebc55bb26cf0` (`experiment/omb-gps`, tree clean at start). The repository
is authoritative over this summary. Entry points: [README](../../README.md), [ARCHITECTURE](../ARCHITECTURE.md).

## What a player can do today (baseline V8.6 `1e16c25`)
| Feature | Evidence |
|---|---|
| Walk a character through an OSM-based Kuching (Waterfront start), run, jump, first/third person | [README](../../README.md) Controls |
| Minimap, full map, landmark selection, walking routes | [NAVIGATION](../NAVIGATION.md); `src/ui/{Minimap,MapDraw,Router}.ts` exist |
| Drive one car from Jalan China (E enter, W/S/A/D, Space, R reset) | V8 `5bff277`, V8.0.1 `dbefe4c`; [V8_REPORT](../V8_REPORT.md); `src/vehicle/*` |
| Chase camera, brake/reverse lamps, safe vehicle reset | V8.3 `4d4bd1b` ([V8.3_REPORT](../V8.3_REPORT.md)); V8.2 `df08277` |
| GPS driving navigation on the mapped road network (`G`, 5 destinations, one-way-aware A*) | V8.4 `e491462`; [V8.4_REPORT](../V8.4_REPORT.md); `src/ui/GpsPanel.ts`, `public/data/kuching/drive-graph.json` |
| Touch driving controls, responsive GPS/driving HUD | V8.5 `cc66118`; [V8.5_REPORT](../V8.5_REPORT.md) |
| Low-preset shader-stall fix, validated in mobile emulation | V8.6 `1e16c25`; [V8.6_REPORT](../V8.6_REPORT.md) |
| Jalan China street section, shopfronts, landmark models | V7-V7.4 commits (`git log`); [V7_REPORT](../V7_REPORT.md), [LANDMARKS](../LANDMARKS.md) |

V8.6 offers Day and Evening lighting presets (`index.html` `data-t`, `world.setTimeOfDay` in `src/main.ts`). Not present:
ambient traffic, OSM turn-restriction-aware routing, automatic day/night cycle, weather ([LIMITATIONS](../LIMITATIONS.md) Gameplay).

## G1 (committed locally, not pushed or merged)
- `6feaccd`: frozen OSM turn-restriction snapshot plus generation guards; 13 files, 2959 insertions (`git show --stat`).
- Data only: `drive-graph.json` carries a top-level `restrictions` key (338 rules, 29 validator warnings per
  [G1_TURN_RESTRICTIONS](../G1_TURN_RESTRICTIONS.md)). Nothing in `src/` reads it (file search, no `src/navigation/`
  directory exists; the router is `src/ui/Router.ts`), so GPS routing is still V8.6. Using it is G2.
- Re-checked here: `drive-graph.json` sha256 `a36afbe0…` (497,319 B) and `graph.json` (walking graph) `9c24b2fa…`
  match the frozen values. Full hashes in [HANDOFF](HANDOFF.md).
- Freeze: `data:fetch/build/streetscape/places/all` and `data:restrictions:fetch` refuse; `data:graph` republishes only the
  frozen bytes ([README](../../README.md) Scripts note; [G1_TURN_RESTRICTIONS](../G1_TURN_RESTRICTIONS.md)). Any OSM
  refresh or world regeneration needs G1-H ([G1_REFRESH_HARDENING](../G1_REFRESH_HARDENING.md)).

## Tests (at `6feaccd`)
- Run now: `npm run typecheck` exit 0; `npm test` 148 pass, 0 fail, 0 skipped (this tree has `data-src/`).
- Reported by owner brief, not re-run here: `npm run build` OK, `validate-restrictions.ts` 0 errors/29 warnings, preflight
  OK, clean clone without `data-src/` gives 2 `landmarks.test.ts` failures (both need `data-src/osm/kuching.json`; one also needs `data-src/osm/pois.json`).
- `npm run test:e2e` not run (browser/GPU out of scope).

## Git state (`git branch -a -vv`, `git worktree list`)
- `v5-rendering-experiment` = `origin/v5-rendering-experiment` = `1e16c25` (V8.6). `main` = `origin/main` = `2ae8974` (V3,
  older public line). `experiment/omb-gps` = `6feaccd`. `experiment/omb-mobile` = `1e16c25`.
  Older: `v3-main-bazaar-district`, `v4-landmark-reconstruction` (`fccf47a`), `v2-visual-realism`, `feat-overture-buildings`.
- Worktrees: `C:/New Project Kuching` (v5, protected), `C:/Kuching3D-GPS`, `C:/Kuching3D-Mobile`, and six
  `.claude/worktrees` under the original checkout (untouched; names in [HANDOFF](HANDOFF.md)).
- Mobile worktree: untracked `reports/omb-pilot/**` (M2a). `m2a/M2A_FINDINGS.md`: object submission is 78-86 % of
  `render()`; three.js JS about 59-79 %, WebGL binding layer 20-41 % at 4x CPU throttle. The `setProgram` ~41 % /
  `getProgram` ~13 % inclusive figures are in `M2A_FINDINGS.md` lines 155-157 (profile; 4x throttle). The file states the cause
  of the frequent program lookups is not determined.
  M2a is emulation (headless Chromium, Intel UHD); run 18 is marked contaminated by its author.

## Known limitations (links)
[LIMITATIONS](../LIMITATIONS.md) (88 % machine-detected buildings, estimated heights/roads), [PERFORMANCE](../PERFORMANCE.md),
[TEST_RESULTS](../TEST_RESULTS.md). Also:
- No physical phone has been tested; mobile numbers are emulation ([V8.6_REPORT](../V8.6_REPORT.md) lines 5-8).
- Accepted residual risks (owner, 2026-11-19, per brief): review-8 Major 2 (pre-existing V8.6: vite custom `--outDir` with
  `--emptyOutDir`, `perf:traverse --out`); review-9 Major (staging descriptor may stay open after a failed `close()`;
  live graphs unaffected). Tracked in [G1_REFRESH_HARDENING](../G1_REFRESH_HARDENING.md), not fixed.

## Outstanding owner decisions
Owner decisions 2026-11-19 21:24: docs/ai commit approved (local only); release Option A (promote tested V8.6 through
`main`, G1 later) provisionally selected as planning only, no change to `main` or deploy; RD-0 approved (measurement only).
Still open: 1. Push/merge `6feaccd`, and into which branch. 2. Final release proposal (needs the live Cloudflare production
commit and settings first). 3. G2, G1-H, M2b-0, visual work, each separately. 4. Fix the stale statements below.

## Stale statements for owner review (not edited)
- `docs/LIMITATIONS.md:54`: "Driving is not implemented (`VEHICLES.md`)". Driving exists since V8 (`5bff277`).
- `docs/LIMITATIONS.md:50-51`: the blanket "parked vehicles are not drawn" is stale. The V7 Jalan China section draws parked
  cars on both sides (`01793bf`, `src/v5/china.ts`).
- `docs/LIMITATIONS.md:64`: "day/night and weather are not simulated" should say V8.6 has Day/Evening presets but no
  automatic cycle or weather.
- `docs/LIMITATIONS.md:81`: "No physical phone was tested" is still true, but it does not mention driving/GPS.
- `README.md:3`: "walking simulator" omits driving and GPS.
- `README.md:36`: "Driving (V8 prototype)" lacks GPS (`G`, V8.4) and touch driving (V8.5); `README.md:117` "integration
  points for future driving" is outdated.
- `README.md:70`: `npm test` "Unit tests (projection, routing)"; now 148 tests incl. driving and restrictions.
- `docs/TEST_RESULTS.md:6` records 17 passes on 2026-11-15 (a dated run); 148 pass at `6feaccd` (docs session).
- `docs/DEVELOPMENT_ROADMAP.md:9-12`: `data:build` refuses under G1, and direct `fetch-*.ts --force` commands are prohibited
  during the freeze. The older roadmap has no driving or GPS items; it lists real-device mobile profiling at line 56.
- `docs/V8.6_REPORT.md:3`: "Not committed"; it is committed as `1e16c25`.
