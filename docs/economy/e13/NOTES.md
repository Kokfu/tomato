# E13 notes: regulars

Branch `claude/econ-e13-regulars-8b4664` (worktree `econ-e13-regulars-8b4664`), from `night/city-realism-2` at
`23bb8a2a` (E6 and E7 merged). One session, run in parallel with E12 (the city's calendar) in another worktree. Status:
**DONE** (commit in the PLAN_ECONOMY.md E13 row; local, not merged or pushed).

## What a player sees

Flag `regulars`, on by default; off with `?econ=0` or `?regulars=0` (`docs/FLAGS.md`).

- Deliveries are counted by mapped place as they are paid: a food delivery's customer, a kapcai express run's, a cargo
  run's, and each courier drop (E6a's courier places: homes, offices, shops, hotels, clinics, schools). Passenger fares
  do not count, nor a contract's own orders. A place is its position in whole metres, so a courier drop and a delivery
  to the same office are the same place.
- The **third** delivery to one place offers a contract (4.5 s after the pay's toast, so that is read first): "An office,
  Jalan X would like you as its regular: an order each game day for 5 days at RM 7.90, and RM 10.00 when all are done.
  Answer on the phone: Jobs, More work, Regulars."
- The Jobs app's **More work** group gains a fifth row, **Regulars**. The Jobs screen keeps its seven rows. The row's
  line is "The same place 3 times: a contract", or "A contract is on offer: X", "1 order today from your regulars", or
  "2 contracts running".
- The **Regulars** screen shows the offer ("Offer: an office, Jalan X" / "Orders from a restaurant, Jalan Y" /
  "RM 7.90 an order + tip · RM 10.00 at the end" / "Answer by the end of tomorrow") with **Agree** and **No, thanks**.
  It shows each contract running ("1 of 5 days done · RM 7.90 an order + tip"), today's order as **Take today's order**
  ("Before the next game day starts"), and the rule.
- Agreed on game day d, the first order comes when day d + 1 starts. The day's toast says "Day 4. Your regular, an
  office, Jalan X, has today's order: Jobs, More work, Regulars." (after the rent's line when there is a home). One tap
  takes the order as a delivery job ("A regular's order" on the job card): any vehicle, or on foot. It is collected at
  the contract's restaurant (the same each day) and delivered to the place. It pays the contract's fare (the normal
  delivery fare of that trip x1.1) and a delivery tip, and the Wallet counts it under "Deliveries". The toast then says
  "...: day 1 of 5 done. The next order comes when the next game day starts."
- Five days done pay the **RM 10 retainer**, once: "...: all 5 days done. Retainer paid: RM 10.00." The contract closes.
- A **missed day** ends the contract when the next day starts: "An office, Jalan X has ended its contract: an order was
  missed. Nothing is charged." Nothing is taken from the wallet, and nothing more is paid.
- At most **two** contracts at once. With two running, a third place's third delivery offers nothing; the count stays,
  so its next delivery offers once a slot is free. An offer not answered is withdrawn when the day after it ends ("X found
  someone else: its contract offer is withdrawn."). Declining or withdrawing starts that place's count from nothing.

A game day is E5b's: the running clock passing midnight in play, or a night slept through at home. With `?home=0` there
is no game-day counter (E5b pins that a day passing there takes nothing and counts nothing), so the regulars are off too:
`regulars` needs the Home app's flags (`home`, `hire`, `services`). A first draft let the regulars watch for midnight
themselves under `?home=0`; the full regression caught it (econ-e5b's `?home=0` test: the day went up and a held home's
rent was taken), so that path was removed. The customers and their orders are invented; places are named by kind and mapped street (as every job).

## Code

- `src/play/regulars.ts` (pure, unit-tested): counting (`delivered`, `placeKey`, at most 200 places kept), the
  restaurant (`pickSource`: a food site 300-1,500 m from the place in a straight line, reached by road, `tries` draws),
  `contractFare`, `propose` / `acceptContract` / `declineContract`, `newDay` (missed contracts, today's, a withdrawn
  offer), `contractJob` (today's order as a `delivery` Offer with `regular: id`), `contractDone` (a day counted once;
  the last pays the retainer once and closes the contract), and `readRegulars` (the save, read strictly).
- `src/play/regularsDesk.ts`: the glue. It holds the toasts back until the pay's has been read, builds the phone view, and handles agree / decline / take.
- `src/play/economy.json` `regulars`: `deliveries` 3, `days` 5, `fareFactor` 1.1, `retainer` 10, `maxOpen` 2, `fromMinM`
  300, `fromMaxM` 1500, `tries` 8; checked in `economy.ts`.
- Additive edits in shared files (E12 touches the same ones):
  - `missions.ts`: `Offer.regular` plus its `readJob` check (only a plain delivery; never laksa, a double order, a
    starter or a bus parcel). **No new job kind**, so no pinned job-kind lists changed.
  - `save2.ts`: `regulars` (older saves read as none).
  - `flags.ts`: `regulars` in `ECON_SYSTEMS`.
  - `Play.ts`: the desk built and updated; `passDay` adds its text; `paid` after a job; `dropped` at each courier drop;
    the status view; three phone actions; the job title.
  - `Phone.ts`: the `regulars` screen, the More work row, Back.
  - Ledger: the retainer is booked under "Deliveries" (no new ledger category, so the Wallet is unchanged).
- Specs pinned to the More work group were updated:
  - `econ-integration-e6-e7.spec.ts`: five rows; the "one of four on" and "all off" cases add `&regulars=0`.
  - `econ-integration-e6-e7-touch.spec.ts`: five rows, and the subtitle ends "· Regulars".
  - `tests/unit/economy.test.ts`: the section list.

## Tests

- typecheck clean; **unit 926/926**, `econ-e13-regulars.test.ts` 14/14. That covers:
  - each Done-when;
  - the counting rules, the fare, the limit of two, and the offer withdrawn;
  - a contract's order read back as a job in hand;
  - the restaurant search on the real map (50+ of 60 places find one);
  - the save read strictly, the flag, and the tuning checks.
  (The worktree needs `node_modules` and `data-src/{osm,overture,dem}` junctions to the main checkout, or three
  data-dependent unit files fail for want of files.)
- e2e, `econ-e13.spec.ts` (desktop) and `econ-e13-touch.spec.ts` (mobile-390, mobile-360): **4/4**, first run.
  - Desktop 1 covers the whole Done-when:
    - a real food delivery to a customer with two deliveries in the save offers the contract;
    - it is agreed on the phone;
    - it survives a reload;
    - when the next game day starts, the order is taken by a click and driven, paying the contract's fare and a tip;
    - day 5 pays the retainer once, and the next day pays nothing.
  - Desktop 2: a missed day ends the contract with money, earned and spent unchanged, and neither `?regulars=0`
    nor `?home=0` has a Regulars row.
  - Touch:
    - Jobs keeps 7 rows and fits without scrolling at 360x800 and 390x844, with no squeezed row;
    - More work has 5 rows and fits;
    - the Regulars screen with an offer and a contract fits without scrolling, every button is at least 38 px, and
      nothing is cut off sideways (also sideways and at 375x812);
    - the offer is agreed and today's order taken by taps, with nothing on the HUD overlapping.
- Full regression: see below.

## Regression

Typecheck clean; unit 926/926. The whole Playwright suite (332 tests, desktop and touch, 2.1 h, one run on a host
shared with E12's sessions): 316 passed, 6 failed, 2 skipped, 8 did not run. Each failure was rerun and compared with
base `23bb8a2a` (a detached worktree at `C:/Kuching3D-night-builds/e13-base-src`, with the same junctions):

| Failure | Verdict |
|---|---|
| econ-e5b:152 `?home=0` (the day went 0 to 1 and a held home's RM 6 rent was taken) | **E13's, fixed.** The first draft let the regulars watch for midnight themselves under `?home=0` and call `passDay`. Now `regulars` needs the Home flags; the spec passes, and E13's missed-day test runs with Home on and checks `?home=0` has no Regulars. Rerun: E13 (4), E5b (4) and the E6/E7 integration specs (4) all pass, 12/12. |
| econ-e6c:37 (the tip 6.3 not 7.8; on reruns the "Tourist aboard" toast replaced by "Careful: the passenger tips less after a bump") | **A race already on base.** A diagnostic run on both trees (seed 4) gave the same tours, the same hotel and the same car spot, and the bump toast right after the pickup every time, on base as on head. The spec passes only when it reads the toast before the bump replaces it. Head failed 4 of 7 runs, base 0 of 5: luck of timing, not a difference in play. Not fixed here (follow-up). |
| econ-e11a:29 (the head-of-queue toast replaced by "Cars cannot drive there" / "Loading the next area…" after the kerb teleport) | **Flaky on base.** Base failed 2 of 4 runs at the step just before it (`headUntil` off by 1.5 s under load). Airport fares never reach the regulars (the kind check comes first). |
| character-p5:67 (worst frame 167 ms against 50) | Load: passed on rerun. |
| touch-drive:71 mobile-390 (the metres-left value did not fall: 670, 670) | Load: passed on rerun. |
| m6-life:119 | Fails on base (known). |

## Earn rate (finding for E8; nothing retuned)

`node tools/dev/earn-rate.ts docs/economy/e13/earn-rate.json`. Every block from before E13 is identical to the
integration's `earn-rate.json`; the new `regulars` block draws a contract's order for each of the 45 food deliveries
sampled from the six places (to the same customer, from the restaurant a contract there would pick, timed at road-class
speeds).

| RM a real minute | approach from the six places (median 2,170 m) | approach as a delivery's (median 958 m) |
|---|---|---|
| a delivery (for reference) | 1.79 | 1.79 |
| the same orders at the normal fare | 1.19 | |
| at x1.1 | **1.31** (0.69x the median of nine, 1.90) | **1.86** (0.98x) |
| x1.1 + the retainer spread over 5 orders (RM 2 each) | **1.53** (0.81x) | **2.17** (1.14x) |

- The order's trip is a normal delivery's (median 1,622 m against 1,663; fare RM 7.90 against 7.30). The x1.1 gives
  about +10 % on the fare and its tip, and the retainer adds RM 2 an order: together about +0.3 RM a minute.
- What decides a contract's worth is the **approach**. An ordinary offer is picked from the three nearest; a contract's
  restaurant is fixed by where the regular is. From the six town places that approach is a median 2.2 km, and an order
  takes 9.2 minutes. Then even with the retainer it pays 0.81x the median. Taken when nearby, it pays 1.14x.
- Over a game day (13.4 real minutes, about RM 25.50 at the median), two contracts' orders taken from the town places
  pay RM 6.90 **less** than the same minutes of median work (-27 % of the day). Taken from nearby they pay a little more.
  So a contract is a reason to come back to a street, not a money-maker: as IDEAS_ROUND2 idea 9 meant it ("small money,
  real routine"). E8 may want a larger retainer, or the order offered only when the player is within some distance of
  the restaurant, if contracts should pay their way from anywhere. Nothing is retuned here.
- A whole contract pays about RM 70 (5 x RM 12.10 with tip, + RM 10).

## Bench (desktop, production builds)

`tools/dev/drive-bench.ts --scenarios=A,B --quality=medium --runs=2` on this host (Intel UHD, ANGLE D3D11, Edge
headless, 1920x1080), under the bench lock. Base is `C:/Kuching3D-night-builds/integration-e6-e7` (`76511d65`, the same
`src`/`public` as `23bb8a2a`) on port 4184. Head is this branch's tree, `C:/Kuching3D-night-builds/e13-head`, on 4185.
Each run's console output is in `bench/` and `bench/flags/`.

**Round 1: base vs head, three pairs, order base head head base base head (14:51-15:01).** Means of three, p95 / median
in ms:

| Scenario | base | head | Δ p95 |
|---|---|---|---|
| A stationary cold | 33.5 / 26.4 | 27.4 / 24.8 | -6.1 |
| B Jalan China lane cold | 35.4 / 25.6 | 29.7 / 25.6 | -5.7 |
| A stationary warm | 33.8 / 25.9 | 29.9 / 26.7 | -3.9 |
| B Jalan China lane warm | 30.9 / 24.2 | 29.2 / 26.1 | -1.7 |

The means disagree, in head's favour, because base run 1 was slow in every scenario: p95 47-49 ms, against 24-32 in
every other run. That is the host, not a frame cost. Without run 1 the two are within about 1-3 ms either way.
Draw calls (263 / 264 cold, 317-329 warm), programs (87-88 on both sides) and compiles (none) are the same.

**Round 2: the head build with `?regulars=0` and without, three pairs, order off on on off off on (15:01-15:11).**

| Scenario | off | on | Δ p95 |
|---|---|---|---|
| A stationary cold | 26.2 / 22.7 | 25.7 / 22.3 | -0.5 |
| B Jalan China lane cold | 26.9 / 23.1 | 26.3 / 22.1 | -0.6 |
| A stationary warm | 26.1 / 22.8 | 26.3 / 23.1 | +0.2 |
| B Jalan China lane warm | 26.5 / 22.9 | 27.3 / 23.5 | +0.8 |

Every difference is under the 1 ms noise line. Draw calls and compiles are the same. E13 draws nothing: a phone screen,
a few toasts and a counter on paid jobs. **No measurable cost.**

## Pitfalls

- A Playwright filter is a regex on the full path, and this worktree's name contains `econ-`: a bare `econ-` filter
  matches every spec. The integration's "regression" (328 tests) was in fact the whole suite. This one is too (332).
- A fresh worktree has no `node_modules` or `data-src/{osm,overture,dem}`. Junction them to the main checkout
  (PowerShell `New-Item -ItemType Junction`), or three data-dependent unit files fail with ENOENT.
- `delivered()` must be told when a job is a contract's own order, or a contract would feed its own place's count.
- An order taken late in its day and paid after midnight: the day is already missed (the contract ended at midnight),
  so it pays as a plain delivery at the contract's fare, with no day counted. This is on purpose ("done before the next
  day starts").
- Phone texts are checked by exact strings in the specs; place names are lower case ("an office"), as elsewhere on the
  phone.
- With `?home=0` there is no game day (E5b pins it: a day passing takes nothing and counts nothing). Anything built on
  `book.day` must be off without Home, and must not call `passDay` on its own: it takes a held home's rent.
- econ-e6c:37 races a bump toast after the tourist's pickup on base too. Read a failure there before blaming a change.
