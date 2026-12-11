# Build box plan: heavy work on boss, the laptop steers

Written 2026-12-12 from `d8436b16` (`night/city-realism-2`). The rules every agent must follow are in the root
`CLAUDE.md` (it reaches boss through git; notes kept on the laptop do not).

## 1. The two machines

| | boss (desktop) | laptop |
|---|---|---|
| Windows | 10 1809, build 17763; staying on it (other documents live there) | 11 |
| Our files | **D: only**: Claude Code, Node 24, Git in `D:\DevTools`; repo `D:\Projects\tomato`; Claude config `D:\DevTools\claude-config` | `C:\New Project Kuching` |
| Runs | every coding session and every heavy job | nothing heavy |
| You use it for | nothing directly: it is steered through Remote Control | steering boss, reading results, deciding, your other work |

The Claude **app** needs build 19041, so boss runs the Claude Code **CLI** with Remote Control; you see and steer its
sessions from the laptop (claude.ai/code or the Claude app) and the phone.

GitHub (`origin` = `Kokfu/tomato`) is the only hand-off between the machines. Never edit the same branch on both.

## 2. Move the agents, not only the builds

Every milestone is a loop: edit, typecheck, unit test, Playwright e2e in Edge with the GPU, build, bench, shots, fix.
If the agent wrote code on the laptop and only "the build" ran on boss, every turn of the loop would need a sync and the
agent could not see its own results. So the sessions themselves run on boss.

| On boss | On the laptop |
|---|---|
| All coding sessions, each lane in its own worktree | Steering sessions, approving prompts, answering questions |
| `npm run typecheck`, `npm test`, `npm run build`, Playwright e2e | Reading diffs, hand-offs, contact sheets, bench summaries |
| Benches, A/B pairs, `earn-rate.ts`, city tour shots | Owner calls (balance feel, what to ship) |
| Phone bench / EP check (phone on boss's USB) | Playing a pushed preview build on your phone |
| Data jobs (`data:fetch`, `data:build`), merges, integration runs, pushes when you say so | |

## 3. Tools: Claude Code Remote Control, not T3 Code or Orca

- **Claude Code Remote Control** (in use): sessions run on boss in your logged-in Windows session, so Edge gets the
  real GPU and `adb` sees the phone; worktrees and the project's rules work unchanged. For several sessions at once the
  server form is `claude remote-control --name "Kuching boss" --spawn worktree --capacity 3` (each new session gets
  its own worktree); otherwise one Remote Control session per lane.
- **T3 Code**: the fallback if Remote Control stops working on 1809. It runs on boss (`npx t3`) and you open it in
  the laptop's browser over the LAN or Tailscale; it drives Claude Code and Codex from one page. Alpha.
- **Orca**: a desktop window on boss; from the laptop it needs remote desktop or SSH, and SSH on Windows may lose the
  GPU. Not worth it here.
- **Codex**: fine as a light extra lane (reviews, small fixes, in its own worktree); not for GPU-heavy work.
- **Antigravity**: an editor you sit in front of; adds least here.

The real limit is **one GPU**, not the number of agents: three lanes help, more just queue.

## 4. The lanes

Each lane is one session on boss, on its own branch and worktree cut from `night/city-realism-2`.

| Lane | Work, in order | Notes |
|---|---|---|
| 1 | (a) boss baselines: base build of `d8436b16` + desktop bench + one phone run, written to `docs/boss/baseline.md`; (b) rebuild `data-src` for the whole city (HANDOFF open issue: the old copy was north-only) and re-run `tools/generate-world/build-fruit.ts`; (c) fix the flaky `econ-e6c:37` spec | (a) runs **alone**, before lanes 2-3 start GPU work. Touches tools and data, not game code |
| 2 | E8a fines, then E8b rental income + the balance pass (`economy.json` only) | `PLAN_ECONOMY.md` section 4; inputs listed in `HANDOFF.md` |
| 3 | E9 Tambang river ferry | New system, its own files |
| then | E10 docs and report, after lanes 2 and 3 are merged | |
| last | EP: one phone check of the whole economy line, nothing else running | Carry the desktop readings listed in `HANDOFF.md` |

Merging: one integration session merges the finished lane branches into `night/city-realism-2` one at a time, runs
the unit tests and the e2e specs each lane touched, and pushes only when you say so. Parallel economy branches
conflicted before (both append job kinds in the same places), so the integration session resolves them, not the lanes.

## 5. One GPU, taking turns

Summary (the binding text is in `CLAUDE.md`):
- Coding, typecheck and unit tests: any lane, any time.
- Benches, A/B pairs, city tour and other shots, phone runs, `earn-rate.ts`: one at a time, under the bench lock.
- e2e: may overlap with other e2e, but not while the bench lock is held; a timing failure is re-run alone before it
  counts as a regression.

## 6. Day-to-day rhythm

1. Morning, on the laptop: read each lane's last report, answer questions, approve merges or pushes.
2. Start or continue lanes on boss from the laptop; then use the laptop for other things.
3. Each finished lane leaves a branch and notes; the integration session merges them; you decide on pushing.
4. Pushed branches may get a Cloudflare preview build (`wrangler.jsonc` has previews on): a quick way to play a branch on
   your phone before it is merged.

## 7. Pitfalls

- **Nothing on C: on boss.** Several notes and skills name `C:/Kuching3D-night-builds` or the system temp folder;
  `CLAUDE.md` gives the D: replacements.
- **Old desktop numbers do not compare.** Laptop bench tables in the notes are a different GPU; boss compares only with
  boss's own baseline (lane 1a). Phone numbers stay roughly comparable (the phone is the device).
- **`data-src` is not in git** (only `data-src/overrides/`); boss gets it from lane 1b.
- **Ports:** each checkout's e2e picks its own port in 5200-5999; never pin one. A stale vite blocks a run with
  "is already used": stop only that vite's process.
- **The laptop checkout goes stale:** `git pull` before reading anything there, and never commit on a branch boss owns.
- **Skills** (`.claude/skills`) are gitignored, so boss has them only if you copied them; `CLAUDE.md` has the essentials.
