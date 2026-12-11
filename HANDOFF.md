# Hand-off: Kuching 3D, 2026-12-11

Where the project stands at the end of 2026-12-11, what is done, what comes next, and what will trip you up.
Branch: `night/city-realism-2` (the working line; `main` is old). Everything below is merged into it and pushed.

## Where we are

- **The city** (PLAN.md M0-M8, nights 2-3, PLAN_SOUTH, roundabouts S0/S1, realism R1-R3, MAP-REALISM-03,
  street fix rounds 1-3, leaf cards, phone speed P0-P3): done and merged. 1,316 chunks; north and south Kuching.
- **The economy line** (`PLAN_ECONOMY.md`, status table in section 4): every feature milestone in the owner's run order
  is merged. Left: **E8, E9, E10, EP** (below).
- All economy systems are **on by default**; `?econ=0` turns them all off, and each has its own flag
  (`?courier=0`, `?regulars=0`, ...). List: `docs/FLAGS.md`; code: `src/flags.ts` (`ECON_SYSTEMS`).

## Done in the economy line (all merged into night/city-realism-2)

| Milestone | What | Merge | Notes |
|---|---|---|---|
| E0-E4 | Tuning file, ledger, save v2; services and hire; fuel and workshops; rides, rating, hot spots; kapcai express, pickup cargo | earlier | `docs/economy/e*/` |
| E5a | Dealer: buy at mapped dealers (flag `dealer`) | `6874fbc6` | `docs/economy/e5/` |
| E5b | A home: rent, sleep, buy (flag `home`); save `home`, `rentOnTime` | `febc23fa` | `docs/economy/e5/` |
| E11a | Airport: Arrival Hall queue, zone fares, transfers (flag `airportJobs`) | `29d8b402` | `docs/economy/e11/` |
| E11b | Kuching Sentral: bus bursts, shuttle, bus parcels (flag `sentral`) | `e470a470` | `docs/economy/e11/` |
| E6a/b/c, E7 | Courier rounds, photo hunt, tour guide, time trials (flags `courier`, `photo`, `tour`, `trials`); built in parallel, merged by one integration branch | `23bb8a2a` | `docs/economy/e6/`, `e7/`, `integration-e6-e7/` |
| E13 | Regulars: 5-day contracts at x1.1 + RM 10 retainer (flag `regulars`, needs `home`); save `regulars` | `a6ca5926` | `docs/economy/e13/` |
| E12 | City calendar: event surge x1.25, closed streets out of routes and traffic, Food Fair and crowd jobs (flag `events`); durian runs 1 Nov-31 Dec (flag `durian`) | `39d3ce2a` | `docs/economy/e12/` |

Save v2 now carries `album` (E6b), `courses` (E7), `regulars` (E13) besides the earlier fields; migrations from v1 are
unit-tested (`tests/unit/econ-integration-e6-e7.test.ts`). Unit tests: 948 at the E12 tip.

The Jobs screen has a **More work** group (Airport, Kuching Sentral, Tours, Time trials, Regulars) so Jobs stays at
7 rows on a 360x800 phone. Specs that open those rows tap More work first.

## What's next

1. **E8: fines and the balance pass** (PLAN_ECONOMY.md section 4; proposed split E8a fines, E8b rental income + the
   balance pass, retuning `economy.json` only). Its inputs are the findings each milestone left (nothing was retuned):
   - Above the RM 1.90/min median: express 1.41x, Sentral rank 1.36x, tours 1.21x, crowd rides home 1.29x,
     Sentral dawn 1.55x (over the 1.5x rule), photo from the band 1.88x.
   - Below it: airport loop 0.61x, Sentral loop 0.69x, durian loads 0.76x, regulars 0.69-1.14x (depends on the drive
     to the restaurant).
   - Income shares 36 / 28 / 36 % vs the 35 / 35 / 25 target (tours push cargo-and-tours ~11 points over; fares ~7 under).
   - Photo sets + medals = 17.7 % of 20 h earnings vs the plan's 5 %.
   - Progression is 2.4-2.7x slower than the curve for vehicles, 4-5x for the house; repairs take 27 % of pay.
   - Express par is held by a kapcai-only rule (E4a). E5b rent finding in `docs/economy/e5/`.
2. **E9: Tambang river ferry.** 3. **E10: docs and report** (README, LIMITATIONS, `docs/economy/REPORT.md`).
4. **EP: one phone check of the whole economy line** (Sonnet; real phone over `--cdp`, see
   `tools/dev/phone-bench.sh`). Carry these desktop readings into it, none proven to be real cost:
   E4b route B +1.6 ms, E5b route A +1.3 ms, E12 flags on/off route A +1.2 ms p95.
5. **Owner, not agent:** play on a real phone and say whether money comes too slow or too fast.

## Open issues

- **Tests that fail on the base too** (not caused by recent work): `m6-life:119`; `econ-e6c:37` (a bump toast replaces
  "Tourist aboard" before the test reads it; a fix task was proposed, not started); `econ-e11a:29` (timing, 2 of 4 runs);
  `character-p5:67` (frame-time limit, fails under host load); occasionally the e11a toast, the m7-play bump and the
  e4a GPS race.
- **Stale `data-src` in the main checkout**: it is the older extract (north of 1.535 N). Generators run from it miss the
  south, e.g. E12b's fruit sellers (`tools/generate-world/build-fruit.ts`): rebuild once the south's data is present.
- **Approximate event data** (E12): the 2026 Christmas parade date and footprint, the Gawai march route, Car Free Morning
  roads; listed in `docs/economy/e12/NOTES.md` section 2.
- **Unmerged local branches** not part of this line: `claude/improve-4` and `claude/improve-4-cars` (2026-12-10, airport
  and parked-car budget reviews), `antigravity/trees-plan`, `claude/realism-phone-check-4562c1` (its fix is merged;
  the notes commits are not), `e1-services-data`, `experiment/omb-gps`. Not pushed by this hand-off.
- The per-milestone `claude/econ-*` branches are all merged and can be deleted.

## Gotchas

- **Never save source files while e2e runs**: Vite hot-reloads and the running test fails.
- **CRLF files**: `src/main.ts`, `src/styles/main.css`, `src/world/ChunkManager.ts`. Keep them CRLF (`git ls-files --eol`).
  Use an editor or the Edit tool, not Python text-mode rewrites.
- **e2e ports**: `playwright.config.ts` hashes a port per worktree (5200-5999) or takes `K3D_E2E_PORT`. A stale server
  on an old fixed port serves old code silently.
- **Playwright filters**: pass spec **file paths**. `npx playwright test econ-e12 econ-e13` with bare names ran all 341 specs.
- **Adding a job kind** breaks the pinned kind lists in the e3b/e4a/e4b/e11b specs; update them in the same change.
- **Bench**: desktop `tools/dev/drive-bench.ts`, at least 3 alternating base/candidate pairs; 1 ms of p95 is noise. The host
  drifts (load time 4 s -> 7 s within an hour); when the means disagree, use flag off/on pairs on one build. Parallel
  sessions share one bench lock: `mkdir C:/Kuching3D-night-builds/bench.lock`, `rmdir` after. Builds live outside the repo
  in `C:/Kuching3D-night-builds/`.
- **Benches pin the day** themselves; the game clock running over `--cdp` made night look like a phone regression once.
- **Layout and ui specs overwrite** tracked PNGs in `docs/screenshots/`: `git checkout -- docs/screenshots` unless the UI changed.
  Many specs also write PNGs under `reports/`.
- **Parallel milestones conflict** in `Play.ts`, `Phone.ts`, `missions.ts`, `economy.json`, `earn-rate.ts` and the pinned
  spec lists. What worked: merge one branch, then have the other merge the new base into its own branch and rerun.
- **High preset GTAO** renders a mesh without a `normal` attribute black.
- **No Google imagery**; no real business names or logos unless verified in a photograph of that exact lot.
- Agent prompts for other tools (`*_PROMPT.md` at the root) are kept for the record; `.env.local` (Mapillary token) is
  git-ignored and must stay so.
