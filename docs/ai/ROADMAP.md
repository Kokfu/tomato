# Roadmap (owner-approved revision 2, 2026-11-19 20:50 MYT)

Source: `ROADMAP_REV2.md` in the docsai task directory, transcribed. Status: direction approved by the owner at 20:03 with
adjustments (applied below). Approval of this roadmap does NOT start any milestone; each needs its own explicit owner
approval. Repo baseline V8.6 `1e16c25`. Dev = implements in its worktree; Reviewer = independent read-only review; Atlas
reproduces every Major/Blocker before it counts. Existing long-term ideas: [DEVELOPMENT_ROADMAP](../DEVELOPMENT_ROADMAP.md).
Status: [ACTIVE_MILESTONE](ACTIVE_MILESTONE.md).

Roles: Claude (fresh CLI session per task) implements and runs tests. Codex CLI (read-only sandbox, cannot run npm/node)
reviews and investigates. Atlas plans, verifies, reports. One GPU/browser run at a time; distinct ports per worktree.

| # | Milestone | Value | Depends on | Scope | Acceptance | Dev / Reviewer |
|---|---|---|---|---|---|---|
| 1 | **G1 close-out** | Frozen 338-rule restriction snapshot committed; enables G2 | review-9 decision | 13 files on `experiment/omb-gps` (`C:\Kuching3D-GPS`) | typecheck 0; npm test 148/148; build; validator 0 err/29 warn; frozen hashes a36afbe0/9c24b2fa/b4167243/be39a732; 198-run matrix identical; clean clone only pre-G1 landmark fails; owner approves diff | Claude / Codex (done: reviews 1-9) |
| 2 | **docs/ai** (separate docs milestone) | Durable, evidence-based project state | 1 committed | new `docs/ai/{PROJECT_STATE,ROADMAP,ACTIVE_MILESTONE,HANDOFF}.md` only; link, not copy, [DEVELOPMENT_ROADMAP](../DEVELOPMENT_ROADMAP.md), [LIMITATIONS](../LIMITATIONS.md), [NAVIGATION](../NAVIGATION.md), [PERFORMANCE](../PERFORMANCE.md), [TEST_RESULTS](../TEST_RESULTS.md), `V8.x_REPORT.md`; list stale lines in README/LIMITATIONS (driving "not implemented") for owner, do not rewrite them | every claim cites a commit, file or test log; no duplicated sections; owner review | Atlas / Codex (fact check vs repo) |
| 3 | **RELEASE-0 release-strategy investigation** (early, read-only) | Safe path for players to get V8.x | none (can run alongside 2) | read-only: `main` (V3 `2ae8974`) vs `v5-rendering-experiment` (V8.6), experiment branches, 6 old `.claude/worktrees` branches, Cloudflare preview config (`v4` "previews block" commit), rollback options | written options for branch model, preview verification steps, rollback (tag + revert plan), risks; NO merge, push, deploy, branch delete | Codex (investigate) / Atlas (verify) |
| 4 | **RD-0 real Android phone baseline** | Real fps/stalls/thermal instead of emulation; decides the mobile target | owner's phone (LAN, or USB debugging if they choose) | no code; V8.6 build served from Mobile worktree; scenarios walk Waterfront and drive Jalan China with GPS, Low preset; 3 runs each, 10 min thermal run | report: median/p95/p99 frame ms, >50/>100 ms counts, worst stall, device/browser/build hash; reproducible protocol | Atlas + owner (device) / Codex (protocol review) |
| 5 | **M2b-0 program-selection investigation** (design only) | Find whether three.js program selection (`setProgram` ~41 %, `getProgram` ~13 % inclusive at cpu4) can be cut safely | 4 (target), M2a | Mobile worktree; instrumented probes only, no production change; explain why programs are re-evaluated per object per frame (material `needsUpdate`, `onBeforeCompile`, `customProgramCacheKey`, light/fog/shadow state, per-frame uniform changes) | design note with measured cause, expected gain range, risk, test plan; mesh merging explicitly NOT assumed; owner approves design before any fix | Claude / Codex |
| 6 | **M2b-1 approved mobile fix** | Smoother phones | 5 design approved | per approved design | alternated V8.6 vs fix, >=3 runs cpu4 + RD-0 device: render() ms and p95 frame improve by agreed threshold; no new late programs; screenshot diff at fixed cameras within threshold; npm test + e2e green | Claude / Codex |
| 7 | **G2 restriction-aware routing** | GPS never routes an illegal turn | 1 accepted + own approval; may run parallel to 4-6 | GPS worktree; `src/navigation/*` + tests; frozen data only (see note) | 338-rule violation scan = 0 illegal manoeuvres; 5 GPS demo routes valid; route compute time on mobile within budget; GPS e2e green | Claude / Codex |
| 8 | **G1-H refresh hardening** | Unblocks ANY OSM refresh or world regeneration (all `data:*` frozen now; see [G1_TURN_RESTRICTIONS](../G1_TURN_RESTRICTIONS.md)) | 1 | `tools/extract-map-data`, `tools/generate-world`, `tools/validate-geography`, `package.json`; backlog R6-1..4, review-8 M2 + Minors 3-5, review-9 item ([G1_REFRESH_HARDENING](../G1_REFRESH_HARDENING.md)) | strict reader; deterministic refresh diff; applicability report; human approval gate; R6-1..4 regression tests | Claude / Codex |
| 9 | **Visual fidelity: recognisable streets & landmarks** (high priority, before map growth) | Players recognise Kuching | landmarks on existing data: none; anything needing regenerated world data: 8 | per-landmark batches: Plaza Merdeka, Old Courthouse complex, cat statues, a mosque, Satok bridge; streets: Main Bazaar / Carpenter St / India St shopfront authenticity (V7.3 method) | licensed reference photos; side-by-side comparison; owner visual sign-off; per-landmark draw-call/memory budget; landmark tests | Claude / Codex + owner |
| 10 | Street furniture from mapped nodes, tambang crossings | Realism | 8 | generators, chunk format | validator; chunk size/perf budget | Claude / Codex |
| 11 | Ambient traffic (simple) | Life in streets | 6 (perf headroom), 7 helpful | new module | mobile perf budget; collision tests | Claude / Codex |
| 12 | Map expansion | Bigger world | 8 + data-refresh approval; after 9 | per [DEVELOPMENT_ROADMAP](../DEVELOPMENT_ROADMAP.md) | validator; chunk budget; routing tests | Codex (data) / Claude |
| 13 | Integration & deployment | Players get it | 3 decided by owner | git/deploy only, each action owner-approved | full regression; preview verified; rollback ready | Atlas |

Order: 1 -> (2, 3 in parallel) -> 4 -> 5 -> 6; 7 may run parallel to 4-6 once approved; 8 before any data refresh; 9 is the
main visible-value track and starts after 6 or alongside it if CPU/GPU testing is not contended; 10-12 later.

Repo checks (2026-11-19, not part of the approved source):
- `src/navigation/` does not exist at `6feaccd`; the current router is `src/ui/Router.ts` (+ `GpsPanel.ts`, `Minimap.ts`). The
  G2 scope line is kept as approved; the owner may want the path clarified at G2 approval.
- Row 4 scenarios are new RD-0 scenarios, not the M2a harness A/B definitions (there A = stationary in the car, B = Jalan China
  lane drive; `C:/Kuching3D-Mobile/reports/omb-pilot/m2a/m2a-lib.mjs` `SCENARIO_NAMES`).
