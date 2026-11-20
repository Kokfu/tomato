# Active milestone (2026-11-19)

Approved by the owner on 2026-11-19 (per task brief). Roadmap: [ROADMAP](ROADMAP.md). State: [PROJECT_STATE](PROJECT_STATE.md).

## (a) docs/ai documentation milestone (roadmap #2)
- Owner: Claude documentation session (writes); Atlas orchestrates; Codex fact-checks against the repo.
- Scope: create only `docs/ai/{PROJECT_STATE,ROADMAP,ACTIVE_MILESTONE,HANDOFF}.md` in `C:\Kuching3D-GPS` on
  `experiment/omb-gps`. No existing file is edited; stale statements are listed, not fixed.
- Progress: written, Codex fact-checked (9 corrections applied); owner approved one local docs-only commit 2026-11-19 21:24. Not pushed.
- Acceptance gates:
  1. Every claim cites a commit, file or command, or is labelled unverified.
  2. No copied sections from existing docs; links instead.
  3. Line limits: PROJECT_STATE ~120, ROADMAP ~80, ACTIVE_MILESTONE ~50, HANDOFF ~60 (`wc -l`).
  4. Codex fact check, then owner review. Committing the files needs separate explicit owner approval.

## (b) RELEASE-0 release-strategy investigation (roadmap #3)
- Owner: Codex (investigates, read-only); Atlas verifies. Can run in parallel with (a).
- Scope: compare `main` (V3 `2ae8974`) with `v5-rendering-experiment` (V8.6 `1e16c25`), experiment branches, six old
  `.claude/worktrees` branches, the Cloudflare preview config (commit `fccf47a`, "Add previews block so Cloudflare can build
  branch previews"), and rollback options.
- Progress: Codex report done 2026-11-19 20:54 (kept outside the repo in Atlas's task folder, `release0/RELEASE0_CODEX.md`);
  Atlas re-ran its key checks: `main...v5-rendering-experiment` = 0/18 (fast-forward possible), every other branch is
  contained in V8.6 except `experiment/omb-gps` (+`6feaccd`), `dist/` 930 files / 12,587,006 B. Live Cloudflare production
  branch, build settings and rollback versions are unknown and need the owner's dashboard check. Owner 21:24: Option A
  (promote tested V8.6 through `main`, G1 later) provisionally selected; planning only. Next: establish the live production
  commit and settings, preview-verify V8.6, desktop and phone smoke tests, rollback/release checklist, final proposal.
- Acceptance gates: written options for branch model, preview verification steps, rollback (tag + revert plan) and risks.
  No merge, push, deploy or branch deletion.

## (c) RD-0 real Android phone baseline (roadmap #4), APPROVED 2026-11-19 21:24
- Plan: `RD0_PLAN.md` in Atlas's task folder. Measurement only; no gameplay or renderer change. V8.6 `1e16c25` built in
  `C:\Kuching3D-Mobile`; scripts and outputs isolated under untracked `reports/omb-pilot/rd0/` and `test-results/omb-rd0-*`.
- Device: OPPO CPH2375 over authorised USB debugging (`adb devices -l`). Phone settings change only with owner consent.
- Scenarios, Low preset, 3 runs each: W walk Waterfront, G drive Jalan China with GPS, A and B (M2a harness definitions,
  A = stationary in the car, B = Jalan China lane drive) for emulation-vs-device comparison; plus a 10 min sustained run.
- Roles: Claude prepares the instrumentation; Codex reviews the method before device runs; Atlas runs and reports.
- Do not start M2b, mesh merging, G2, G1-H or visual work on the strength of this approval.
- **Status 2026-11-20: measurement complete** (supervised session s1, 00:52-01:34, owner-approved Option A safety exception).
  15/15 runs valid; phone left with no adb mappings. Report: `reports/omb-pilot/rd0/RD0_BASELINE.md` (Mobile worktree,
  untracked). Headline: 60 Hz; walk 60 FPS; car views 46-54 FPS, bimodal 16.7/33 ms frames; no thermal drop in 10 min;
  setProgram+getProgram ~44 % inclusive of busy CPU in drive B; no GPU timer on Adreno 610. Owner approved the M2b-1
  prototype (program-selection reduction) 2026-11-20 02:03; see HANDOFF.

## Boundaries
Commit, merge, rebase of shared branches, push, deploy, deleting important files, destructive git, refreshing geographic data
and starting a new major feature or architectural change all need explicit owner approval ([HANDOFF](HANDOFF.md)).
