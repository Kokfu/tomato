# Handoff for the next task conversation (2026-11-19)

Read [PROJECT_STATE](PROJECT_STATE.md), [ROADMAP](ROADMAP.md), [ACTIVE_MILESTONE](ACTIVE_MILESTONE.md). The repo wins over any summary.

## Commits and worktrees
- G1: `6feaccd549c55148e976b5de3808ebc55bb26cf0` on `experiment/omb-gps`, local only (not pushed/merged).
- Baseline V8.6: `1e16c2565f4e9d7be49d9f46469a790ef04dcbf7` on `v5-rendering-experiment` = `origin/v5-rendering-experiment`
  = `experiment/omb-mobile`. `main` = `origin/main` = `2ae8974` (V3).
- `C:\New Project Kuching` (v5; PROTECTED, never modify without owner authorization); `C:\Kuching3D-GPS`
  (`experiment/omb-gps`); `C:\Kuching3D-Mobile` (`experiment/omb-mobile`, untracked `reports/omb-pilot/**` = M2a evidence).
- Six untouched `.claude/worktrees` under the original checkout: `agent-a095f673243a6d95b` (a86dc43),
  `agent-ab9922dee3d55fc1e` (7537229), `agent-ac7413bbf2488ef90` (189650f), `feat-character-glb-70ba96`,
  `feat-landmarks-656078`, `feat-map-navigation-c8a2c4` (all three at 66ff3a7). Source: `git worktree list`.

## Frozen hashes (sha256; [G1_TURN_RESTRICTIONS](../G1_TURN_RESTRICTIONS.md))
- `public/data/kuching/drive-graph.json` (497,319 B): `a36afbe023bd8539cfd34953bea3333d534fdcdf27ab1aaa95b23125a40f0d0b` (re-checked)
- `public/data/kuching/graph.json` (walking): `9c24b2fadd81f4edc0c7b4a3974736d3208291f896fedf9c56e2b5bdc4860d71` (re-checked)
- `restrictions` key: `b4167243b8cbe1f0fca950c2eff0cc2033ef2c4c6c305d1bda7b5e0f263570c0`
- drive graph without the key (= V8.6): `be39a7329951c99e8768b4c856c2e9d9503f8f18cb773e5df49970e4ff04a398`
The last two are documented in the G1 doc; not recomputed by me.

## Tests to run
- `npm run typecheck` (0 errors) and `npm test` (148 pass / 0 fail at `6feaccd`; both run in this session).
- `npm run build` (dist graphs must equal the frozen hashes); `validate-restrictions.ts` (0 errors, 29 warnings); preflight
  (`restrictions-preflight.ts`). Reported OK before commit; not re-run by the docs session.
- A clean clone lacks gitignored `data-src/`: expect 2 `landmarks.test.ts` failures (both need `data-src/osm/kuching.json`; one also needs `data-src/osm/pois.json`).
- E2E (`npm run test:e2e`) needs one GPU/browser run at a time and a distinct port per worktree.

## Decisions already made (owner)
- G1 accepted as a frozen data snapshot; G2 (restriction-aware routing) parked until approved.
- Residual risks accepted, not fixed: review-8 Major 2, review-9 Major ([G1_REFRESH_HARDENING](../G1_REFRESH_HARDENING.md)).
- Roadmap revision 2 approved as direction only. docs/ai and RELEASE-0 approved. M2b not approved; mesh merging not assumed.
- 2026-11-19 21:24: docs/ai committed as a second local commit on `experiment/omb-gps` (after `6feaccd`); release Option A
  provisionally selected (planning only, no `main` change or deploy); RD-0 approved (measurement only, Mobile worktree).

## Unresolved
- Push/merge of `6feaccd`; final release proposal (live Cloudflare production commit/settings unknown); stale docs (list in
  PROJECT_STATE); RD-0 done 2026-11-20, see ACTIVE_MILESTONE (c) and Mobile `reports/omb-pilot/rd0/RD0_BASELINE.md`;
  M2b-1 approved 02:03: cause = VEC4 GLB vertex colours flipping three.js vertexAlphas variant; one-file fix in Mobile
  worktree (uncommitted, src/v5/V5Scene.ts, reports/omb-pilot/m2b/), Codex ACCEPT WITH LISTED FIXES (none in src/); A/B runner ready 12:32
  (reports/omb-pilot/m2b/AB_PROTOCOL.md); awaiting supervised phone A/B + owner acceptance; phone FPS gain not yet measured. RD-0/M2a raw data in Mobile test-results/ was wiped by a Playwright run 2026-11-20 (summaries survive).
  Release Option A smoke tests, checklist and final proposal still pending.
- Roadmap G2 names `src/navigation/*`, which does not exist; router is `src/ui/Router.ts`.

## Approval boundaries
Explicit owner approval is required for: commit, merge, rebase of shared branches, push, deploy, deleting important files,
destructive git, refreshing geographic data, starting a new major feature or architectural change. While frozen, never run
`data:fetch`, `data:build`, `data:streetscape`, `data:places`, `data:all`, `data:restrictions:fetch`, or
`fetch-*.ts --force`; any OSM refresh or world regeneration needs G1-H first. Do not use bare `git stash` (shared stack).
