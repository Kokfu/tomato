# Kuching 3D: rules for every agent session

Start with `HANDOFF.md` (where the project stands, what is next, known failing tests), then the plan for your work
(`PLAN_ECONOMY.md` for the economy line). Flags: `docs/FLAGS.md`. Machine split and lanes: `docs/BUILD_BOX_PLAN.md`.

## Where you are running

- **boss** (the owner's desktop, Windows 10 1809): the repo is `D:\Projects\tomato` (or a worktree inside it). All
  heavy work runs here. The owner steers you remotely and is not at this screen; ask in the chat, never wait on a
  window or dialog.
- **laptop** (`C:\New Project Kuching`): steering and reading only. Do not start vite, Playwright or benches there unless
  the owner asks.

### On boss, nothing goes on C:

- Builds and locks: `D:/Projects/tomato-builds/` (replaces `C:/Kuching3D-night-builds/` wherever a note or skill names
  it). Baseline build: `npx vite build --outDir D:/Projects/tomato-builds/baseline --emptyOutDir`.
- Temp files: `D:/Projects/tomato-tmp/`. If `TEMP` still points to C:, set `TEMP` and `TMP` to that folder on each heavy
  command (Playwright, vite, benches), and ask the owner once whether to make it permanent for the user account.
- No new folders or installs on C:. Tools live in `D:\DevTools`; Claude's config in `D:\DevTools\claude-config`.

## Lanes (parallel sessions on boss)

Each lane is one session, on its own branch and worktree cut from `night/city-realism-2`. Do only your lane's work.

| Lane | Work, in order |
|---|---|
| 1 | (a) boss baselines: base build + desktop bench + one phone run, numbers in `docs/boss/baseline.md`; (b) rebuild `data-src` for the whole city, then re-run `tools/generate-world/build-fruit.ts`; (c) fix the flaky `econ-e6c:37` spec |
| 2 | E8a fines, then E8b rental income + the balance pass (`economy.json` only) |
| 3 | E9 Tambang river ferry |
| then | E10 docs and report, after lanes 2 and 3 are merged |
| last | EP phone check of the whole economy line, with nothing else running |

- Lane 1a runs before any other lane does GPU work: boss's numbers are the only valid baseline (laptop numbers in old
  notes are a different GPU).
- Commit freely on your lane branch. Merging into `night/city-realism-2`, pushing, and editing `HANDOFF.md` belong to
  the one integration session, and pushing needs the owner's word.
- Write your notes where the milestone's plan says (for example `docs/economy/e8/`), and end each turn with what is done,
  what is left, and anything the owner must decide.

### A new worktree

A worktree has no `node_modules` and no `data-src` (both untracked). Link them to the main checkout instead of copying:
`cmd /c mklink /J node_modules "D:\Projects\tomato\node_modules"` and the same for `data-src` (once lane 1b has built
it). If your branch changes `package.json`, run `npm ci` in the worktree instead. Remove the junctions with `rmdir`
(never a recursive delete) before removing the worktree.

## One GPU: take turns

Up to three lanes share one GPU and one phone.

- **Any time, any lane:** editing, `npm run typecheck`, `npm test`, `npm run build`.
- **Under the bench lock only:** benches and A/B pairs (`tools/dev/drive-bench.ts`, `perf.ts`, `load-probe.ts`),
  `earn-rate.ts`, city tour and other shots, anything on the phone (`tools/dev/phone-bench.sh`, `--cdp`).
  - Take it: `mkdir D:/Projects/tomato-builds/bench.lock` (fails if held), then write your lane and the time into
    `bench.lock/owner.txt`. Release: delete `owner.txt`, then `rmdir` the lock, even when the run fails.
  - Held: do other work and try again later. Held for over 2 hours by a lane that is not running: ask the owner.
  - Benches use preview port 4180.
- **e2e (Playwright):** may run beside another lane's e2e, but do not start one while the bench lock is held. A
  timing failure (frame time, a toast or GPS race) is re-run alone before you call it a regression; `HANDOFF.md` lists
  the tests that fail on the base too.
- Never pin the e2e port: `playwright.config.ts` gives each checkout its own port in 5200-5999. If it says the port is
  "already used", stop only the vite process you started.

## Verify before each commit

1. `npm run typecheck`
2. `npm test` (all pass)
3. The e2e specs you touched: `npx playwright test tests/e2e/<spec>.spec.ts --project=desktop-1920`
   (touch and phone specs: `--project=mobile-390`). The full suite is about 30 minutes: only at a lane's close or after
   a merge.
4. Performance-sensitive changes: build to `D:/Projects/tomato-builds/<label>` and compare with boss's baseline in at
   least two alternating pairs, under the bench lock.

Pitfalls: the layout and ui specs overwrite tracked PNGs in `docs/screenshots/` (`git checkout -- docs/screenshots`
afterwards unless the UI changed); do not save source files while e2e runs; keep CRLF files CRLF
(`git ls-files --eol`).
