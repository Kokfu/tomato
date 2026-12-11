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
| bench | **not run**: `tools/dev/drive-bench.ts` launches Edge only, and this PC has none. The added work is one graph snap (7 m) and two light lookups four times a second while driving. Owed: flag off/on pairs (`?fines=0`) on a PC with Edge, or in EP |

## For E8b and the owner

- Fines are behaviour: the plan's 0-5 % share of sinks is not simulated (`earn-rate.ts` drives no red lights).
- The light is judged at the junction's first node (no stop lines in the data), so a car that stops past the line and
  then goes on red is fined only if it had not reached the node.
- Unit coverage of the red light rule is on a small synthetic road; the real junction is covered by the e2e only.
