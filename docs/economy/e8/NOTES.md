# E8a: fines (notes)

PLAN_ECONOMY.md E8, first half (E8b, rental income and the balance pass, is next). Branch `claude/econ-e8a-fines`, cut
from `night/city-realism-2` at `d8436b16`. Built on a second PC (Node 24, no Edge: every e2e ran in Chrome with
`K3D_CHANNEL=chrome`).

## What it does

- Flag `fines` (on; needs the Home flags, as regulars: E5b's game-day counter). Off with `?fines=0`, `?econ=0`,
  `?home=0`, `?hire=0` or `?services=0`.
- **Red light**: four times a second while a vehicle is driven, `FineWatch` (`src/play/fines.ts`) snaps it to the drive
  graph (7 m, within 40 degrees of the road's direction) and keeps the last check on a road into a signal junction. When
  the vehicle is next seen on another road at that node, the light counts if it had been red `redGrace` (1 s) at that
  last check and is still red, at `minSpeed` (2 m/s) or more. As for the traffic, a junction's box is entered once: its
  other nodes are no lights of their own. A turn on red counts (owner, 2026-12-12).
- **One way**: nose first against a one-way public street (not `service`, not a back lane) for `oneWayMetres` (20 m);
  reversing never counts; one summons per run against the flow (1.5 s the right way ends a run).
- At most one summons in `cooldown` (20 s); nothing during a time trial; nothing without the traffic (`?life=0`): the
  lights are read from it by `Traffic.signalAt` (new, public: aspect, seconds red, junction id).
- A summons: a toast ("Summons: red light, Jalan ...: RM 15.00: pay it on the phone (Wallet) within 2 game days, or it
  doubles."), save v2 `fines` (`street` added to `Fine`, read strictly, at most 100), the Wallet app's line ("RM ... ·
  1 summons") and the Wallet screen: each summons with its Pay button, Pay all for more than one, the rule. Ledger
  "Fines".
- Late: on the game day after its due days it doubles, once (`isLate`, `owedOn`); the day's toast says so.
- Dealer: `buyAtDealer(..., summons)` refuses with `summons` before any money; the Dealer screen greys its stock ("Pay
  your summons first (RM ...).") and offers Pay it / Pay all on the spot.
- New numbers in `economy.json` `fines`: `redGrace`, `minSpeed`, `oneWayMetres`, `cooldown` (validated in
  `economy.ts`).

## Checks

| Check | Result |
|---|---|
| typecheck | clean |
| unit (`npm test`) | 961/963: 15 new in `econ-e8a-fines.test.ts` (one on the real drive graph); the 2 failures need `data-src` (not on this PC), as on the base |
| e2e `econ-e8a` (desktop) | 3/3: green run no summons, red run one on the approach's street, paid on the Wallet; a late (doubled) summons blocks the dealer, paid there, kapcai bought; `?fines=0` none |
| e2e `econ-e8a-touch` | 2/2 (mobile-390, mobile-360): the Wallet's summonses fit upright, sideways and at 375x812, paid by taps, HUD no overlaps |
| regressions | 25/25: econ-e0 (+touch), econ-e5a (+touch), econ-e5b (+touch), econ-e13 (+touch), signals, m7-play-touch |
| production build | builds |
| bench | **no measurable change** (boss, Chrome, GTX 1650, 2026-12-12): see below |

## Bench (boss, 2026-12-12)

Production builds of the base (`d8436b16`) and of E8a (`6a0a8830`), 3 alternating pairs (base, E8a, base, E8a, ...),
`drive-bench.ts --scenarios=A,B,E --runs=2` on port 4180 under the bench lock, `K3D_CHANNEL=chrome`, medium quality.
Boss is steered over RDP, which caps Chrome at ~31.6 ms a frame, so median and p95 are not valid here (lane 1's
`docs/boss/baseline.md`); the columns below are. Means of the 3 pairs:

| Scenario | render ms/frame base / E8a | play ms/frame | avg calls | max tris K | peak heap MB | frames > 50 ms |
|---|---|---|---|---|---|---|
| A stationary cold | 2.79 / 2.54 | 0.08 / 0.09 | 263 / 263 | 1162 / 1160 | 210 / 210 | 0 / 0 |
| B Jalan China cold | 2.72 / 2.79 | 0.03 / 0.04 | 265 / 265 | 1328 / 1330 | 130 / 132 | 0 / 0 |
| E central loop cold | 2.50 / 2.64 | 0.03 / 0.03 | 237 / 234 | 1152 / 1156 | 176 / 205 | 2 / 0 |
| A stationary warm | 3.41 / 3.64 | 0.02 / 0.03 | 372 / 370 | 1362 / 1360 | 156 / 162 | 0 / 0 |
| B Jalan China warm | 3.48 / 3.54 | 0.02 / 0.03 | 364 / 364 | 1434 / 1434 | 128 / 124 | 0 / 0 |
| E central loop warm | 2.40 / 2.57 | 0.02 / 0.03 | 234 / 236 | 1160 / 1156 | 191 / 197 | 0 / 0 |

- The fines check shows in `play` as +0.01 ms a frame at most.
- Calls and triangles are the same: E8a draws nothing new. The render differences (-0.25 to +0.23 ms) go both ways,
  and the pair-to-pair spread is as large (A cold, E8a: 2.10 to 2.77).
- E cold peak heap: base 163/163/201, E8a 208/206/202. Warm E is level (base 194/183/197, E8a 195/198/198). This is a
  peak of a garbage-collected sawtooth, and base run 3 reaches the same height. It is noted for EP, not taken as a cost.
- Raw output: `D:/Projects/tomato-builds/bench-out/e8a/` (not tracked).

## For E8b and the owner

- Fines are behaviour: the plan's 0-5 % share of sinks is not simulated (`earn-rate.ts` drives no red lights).
- The light is judged at the junction's first node (no stop lines in the data), so a car that stops past the line and
  then goes on red is fined only if it had not reached the node.
- Unit coverage of the red light rule is on a small synthetic road; the real junction is covered by the e2e only.
