# E2 notes: fuel, workshops, upgrades and paint

E2 runs as two sessions: **E2a** (fuel) and **E2b** (workshops, upgrades, paint). Both are DONE.

## E2a: fuel

Branch `claude/econ-e2a-fuel-32ccb4` (worktree `lucid-pascal-32ccb4`), from `night/city-realism-2` at `27ab0c9`.
Status: **DONE** (`0932f3d`).

**What a player sees** (flag `fuel`, on by default; off with `?econ=0` or `?fuel=0`)
- Every vehicle has a tank of its own: the owned ones (up to 8), the one on hire, a borrowed one, and every parked vehicle
  for hire. Driving empties it by the distance driven (a hatch goes 20 km on a full tank, a kapcai 14, a pickup 16, a
  taxi 20, a saloon 22, an SUV 18).
- A gauge under the speedometer (`#speedo-fuel`, a meter with a bar). From 15 % the note under the speed says
  "FUEL LOW" (taking turns with "OFF ROAD" and "DAMAGE n%"), and a toast says how far it still goes and that the phone
  finds the nearest petrol station. At empty it says "OUT OF FUEL" and the vehicle **crawls at 8 km/h**, forward or back:
  it is never stranded (the engine keeps its pull, only the speed is capped, so it still leaves the grass and climbs a ramp).
- Stopped (under 0.5 m/s) within 30 m of a mapped petrol station (`services.json`, group `fuel`): a toast "At the pumps:
  press U / tap Fill up" and a **Fill up · RM x** button (desktop bottom right, touch above the left thumb controls).
  It fills the tank for the price of what is missing, to 10 sen; a short wallet buys what it holds ("Fill RM a of RM b"),
  never debt. Wallet: "Fuel" under spending.
- The phone: the home grid's Vehicles tile says "Fuel 9% · low" or "Out of fuel" (or "Out of fuel · can in 12 s"); the
  Vehicles app shows "Fuel 62% · about 12 km left" on the vehicle's line and, with the tank low or empty, **Order a fuel
  can · RM x** (a quarter tank at 1.5 times the pump price plus RM 5: RM 8 for a hatch, poured in 20 real seconds later)
  and "Find the nearest petrol station" (E1a's search). At the pumps the Vehicles app also has "Fill up here · RM x".
- Prices (pump, a full tank): hatch RM 8, kapcai RM 2.80, pickup RM 9.60, taxi RM 9, saloon RM 9.90, SUV RM 10.80.
- Vehicles for hire, and traffic cars borrowed, are part full: 35-75 %, the same for the same parking place (or traffic
  car) every time. A hired vehicle keeps its tank when it is left and taken again; bought from the hire card, it keeps it.

**Changed**
- `src/play/fuel.ts` (new, pure): tanks by kind, `burn` by metres, `fuelLevel` / `fuelText` (never 0 % with fuel left,
  never 100 % short of full), `enginePull` (the empty-tank speed cap), `fillCost` / `fillUp` (10-sen steps, no debt),
  `forecourtAt`, the can (`canPrice`, `canOrder` low tanks only, `pourCan`, `canSeconds`), `foundTank(key)` (FNV-1a of
  the parking place or traffic car), `fuelPerMinute`.
- `src/play/economy.json` + `economy.ts`: the `fuel` section gets taxi, saloon and SUV tanks, `lowShare`, `limpKmh`,
  `forecourtM`, `hireMin` / `hireMax` and `can`; checks that `hireMin <= hireMax` and a can fits a low tank.
- `src/play/save2.ts`: `setCurrentVehicle` takes the tank (owned: `owned[].fuel`; hire and borrowed: `hire.fuel`). The
  fields were already in save v2 (E0); no migration.
- `src/vehicle/VehiclePhysics.ts`: `VehicleBody.cap` (m/s, Infinity by default) caps forward and reverse drive;
  `VehicleBody.odometer` (metres moved, summed in the step). No change with fuel off (cap stays Infinity).
- `src/vehicle/Driving.ts`: `fuel`, `useFuel()` (the gauge), `setFuel()`, the pull from damage and tank together, the
  rotating note.
- `src/play/Play.ts`: tanks follow every way of having a vehicle (take, hire, borrow, call, leave behind, restore,
  buy); the burn from the odometer, the forecourt check and the can's countdown at 4 Hz (real seconds, never game time);
  the Fill up button and U; the phone host's `fillUp` / `orderCan`; `status().vehicle.fuel`.
- `src/ui/Phone.ts`, `src/styles/main.css` (CRLF kept): the rows above; `#speedo-fuel`, `#fuel-fill`, the toast lifted
  above the button on touch at the pumps.
- `tools/dev/earn-rate.ts`: fuel per minute of work.
- Tests: `tests/unit/econ-e2a-fuel.test.ts` (12), `tests/e2e/econ-e2a.spec.ts` (5, desktop),
  `tests/e2e/econ-e2a-touch.spec.ts` (mobile-390 / mobile-360), `tests/e2e/econ-e2a-helpers.ts`; `econ-helpers.ts`'s
  HUD list has `fuel-fill`.
- Docs: `docs/FLAGS.md` (`fuel`), `docs/LIMITATIONS.md` (Fuel), `PLAN_ECONOMY.md` (E2a row, decision log, E5a cut down).

**Earn rate** (`tools/dev/earn-rate.ts`, 0.45 km a real minute): fuel costs RM 0.18 a minute in the hatch on deliveries
(10.6 % of RM 1.70), RM 0.09 on a kapcai (5.3 %), RM 0.20 in a taxi on fares (10.3 % of RM 1.98). The plan's target
(section 3, sources and sinks) is 8-10 % on deliveries: the hatch and the taxi land a little above it, the kapcai below;
E2b's upkeep is not in yet, so this is left for the simulated player (`tests/unit/economy-sim.test.ts`) to settle with the rest.

**Checks**
- Typecheck clean. **Unit 567/569**: `econ-e2a-fuel.test.ts` 12/12 (tanks per kind and the plan's prices, bad json
  refused, burn by distance, the gauge text, the empty-tank cap, every kind empty on grass, up a 12 % ramp and in reverse
  (never stranded), filling with a short wallet, the forecourt, the can, found tanks, fuel per minute, save v2 for every
  kind and every way of having a vehicle). The 2 failures are the known worktree-only ones ("landmark positions,
  orientation and scale follow the mapped features" and "Jalan Carpenter runs through the Harmony Arch...": they read
  data that a worktree does not have), not this change.
- **e2e, targeted** (Edge, one worker): `econ-e2a` 5/5 on the final code (a drive lowers the tank by the odometer and
  the gauge follows; empty: "OUT OF FUEL", Jalan China reached at no more than 8 km/h, the can from the phone charged once
  and refused a second time, poured after more than 16 s, full speed back, a reload keeps the tank; the forecourt: button,
  toast, U, a full tank refused, a RM 1.30 wallet buys RM 1.30 and is left at 0, the Wallet's Fuel line; a hired kapcai's
  own tank kept across leaving and taking it again; `?fuel=0`: no gauge, button, phone rows, no limp, the save left as
  it was). `econ-e2a-touch` 2/2 (mobile-390 and mobile-360: Fill up by tap, nothing overlaps the HUD, a 38 px button on
  top where tapped, the home grid fits upright, sideways and at 375x812 with the tank low, a can by taps). Before the
  review fixes, the regressions: `econ-e0` 2/2, `econ-e1b` 5/5, `street-cars` 4/4, `garage-purchase` 1/1, `m7-play` 3/3
  (`?econ=0`), `econ-e0-touch` 4/4, `econ-e1a-touch` 4/4, `econ-e1b-touch` 6/6; after them `m7-play` 3/3 again. No
  full e2e run (the change is held to the vehicle, the HUD and the phone; the targeted set covers each).
- No phone: the Huawei is EP's (the economy line does not use it).

**Performance**
Desktop bench (`tools/dev/drive-bench.ts`, production builds, medium quality, scenarios A stationary at Jalan China and
B the Jalan China lane, cold and warm; two pairs back to back, base `27ab0c9` from `git archive` with the same `public/`):
`bench/base-*.txt`, `bench/e2a-*.txt`.

| p95 ms | base run 1 | E2a run 1 | base run 2 | E2a run 2 |
|---|---|---|---|---|
| A cold | 26.1 | 24.7 | 24.0 | 25.6 |
| A warm | 22.7 | 25.1 | 25.4 | 23.0 |
| B cold | 27.5 | 26.2 | 25.4 | 25.4 |
| B warm | 24.3 | 25.0 | 24.6 | 25.8 |

No measurable change (the spread between runs of one build is as large as between the builds). Shader programs 87 in
every run of both (the gauge and the button are DOM); draw calls the same (259 cold, 308-322 warm); `play` 0.01-0.04 ms
a frame warm on both. Bundle: JS +8.9 kB (+3.2 kB gzipped), CSS +1.4 kB (+0.2 kB gzipped); no new request.

**Review** (one subagent read the diff before the commit)
- An empty tank first cut the engine to 35 % as well as capping the speed: a hatch, taxi or saloon on grass then could
  not beat rolling and grass resistance and stood still (stranded), and a pickup stalled on steep ramps. Now the engine
  keeps the pull damage leaves it and only the speed is capped; a unit test drives every kind, empty, on grass, up a
  12 % ramp and in reverse (it fails on the old rule).
- Reverse ignored the cap (an empty car reversed at 25 km/h): capped too.
- The phone said "about 0.0 km left" just above empty: now at least 0.1.

**Pitfalls**
- `VehicleBody.cap` is `Infinity` when not limping; Playwright passes `Infinity` through `evaluate` as `Infinity`, not
  `null`.
- The tank burns from the odometer, so anything that moves the car by placing it (`place`, reset, call your car) does not
  burn; `placeCar` in a test does not change the tank.
- The test driver (`driveRoute`) on a short lane rarely reaches top speed: "faster than the crawl" is asserted as
  above `limpKmh + 1` with `cap` back at Infinity, not a high speed.
- `money 1.25` in a test gives 1.2 (wallet 10 sen), so the partial-fill test uses RM 1.30.
- `src/styles/main.css` and `docs/LIMITATIONS.md` are CRLF: a Python text-mode rewrite turns them to LF.

**For E2b**
- `enginePull(fuel, powerAt(damage))` is where workshops' repairs and upgrades meet the tank: an upgrade multiplier should
  go into `VEHICLE_SPECS` (engine, top speed), not into `power`, so the empty-tank cap stays a cap.
- The forecourt check (`forecourtAt` + `STOPPED_TO_FILL`) is the pattern for a workshop bay: the same 4 Hz step, a group
  from `services.json`, a HUD button and a key.
- The mobile mechanic can reuse the can's real-second countdown (`canLeft` in Play.ts).

## E2b: workshops, upgrades and paint

Branch `claude/econ-e2b-workshops-054981` (worktree `econ-e2b-workshops-054981`), from `night/city-realism-2` at `36b9973`.
Status: **DONE** (commit in the Status row of `PLAN_ECONOMY.md`). One session; not split.

**What a player sees** (flags `workshops` and `paint`, on by default; off with `?econ=0`, `?workshops=0`, `?paint=0`)
- Stopped (under 0.5 m/s) at the wheel within 30 m of a mapped workshop (`services.json`: `car_workshop` for cars, 184
  of them; `moto_workshop` for the kapcai, 19) a toast says so and a **Workshop** button appears (desktop bottom right,
  touch above the left thumb controls; it gives way to the Fill up button), and O opens the phone on the **Workshop**
  screen. A spray or detailing shop (`paint`, 26) gives a **Spray shop** with paint only.
- The Workshop screen: the vehicle and its tiers ("Engine 1 · Brakes 0 · Tyres 0"); **Repair here · RM x** (the plan's
  formula: RM 8 + 52 x damage, kapcai x0.5, pickup and SUV x1.2, to 10 sen) with what the mechanic would charge;
  **Upgrades**: engine, brakes, tyres, the next tier and its price (RM 60-150-350 / 40-100-220 / 50-120-260, kapcai at
  half); a first tap asks "Confirm: ...", the second buys; **Paint · RM 35**: a card of eight solid colours (Hornbill
  yellow, the first car's, among them), pick one, then "Paint it ... · RM 35".
- Away from a bay, a damaged vehicle's Vehicles app has **Call a mobile mechanic · RM y** (the workshop price x1.5 + RM 10;
  "a workshop charges RM x") and "Find the nearest car (motorcycle) workshop" (E1a's search). The mechanic is paid at once
  and repairs the vehicle in use 30 real seconds later ("A mechanic is on the way: about n s"; the home tile says
  "Mechanic in n s"). One at a time. If the vehicle in use has changed by then, nothing is repaired and the money comes
  back (out of the Repairs line). A game saved while one is on the way saves the vehicle as repaired.
- Upgrades and paint are for the player's own vehicles: a hired or borrowed one is repaired, never upgraded or painted
  ("this one is not yours"), and drives with the stock handling even when an owned vehicle of the same kind is upgraded.
  Upgrades and paint stay with each owned vehicle (up to 8, any kind, duplicates too), parked or driven, and after a reload.
- With `?workshops=0` the phone repairs at once at the formula, as before E2b (the hatch's price is unchanged).
- Wallet: Repairs, Upgrades, Paint.

**What the upgrades do** (`economy.json` `upgrades.effect`, tiers 1-3, multipliers on `VEHICLE_SPECS`): engine x1.08 /
1.16 / 1.25 on `engine` (pull) and x1.03 / 1.06 / 1.10 on `maxSpeed`; brakes x1.1 / 1.2 / 1.3 on `brake`; tyres x1.06 /
1.12 / 1.2 on `lateralGrip`. Never on `power`: the empty-tank cap (E2a) and the damage share (`powerAt`) are unchanged.
Measured on the flat (unit test): 0-50 km/h falls by the engine factor plus 1.3-1.7 % at tier 1 (up to 4.6 % at tier 3:
rolling resistance does not grow with the engine, and the top speed rises with it); braking from 20 m/s at least 15 %
shorter at brakes tier 3; top speed up at engine tier 3.

**Changed**
- `src/play/workshop.ts` (new, pure): the bay (`bayAt`, `servicesAt`, `workshopFor`), `workshopRepair` / `mobileRepair` /
  `mechanicOrder`, upgrade prices and `nextUpgrade`, `upgradedSpec` (stock = the very same `VEHICLE_SPECS` object; others
  made once and frozen), `buyUpgrade` / `buyPaint` (owned vehicle in use only, the price shown, paid through `pay`, the
  save changed only after), `PAINT_COLOURS`.
- `src/play/workshopDesk.ts` (new): the game glue: the 4 Hz bay check, the button and O, the mechanic's real-second
  countdown, the phone's `WorkshopView`.
- `src/play/economy.json` + `economy.ts`: `repair.suvFactor`, `mobileSeconds`, `bayM`; `upgrades.effect` (rising tiers 1-2).
- `src/vehicle/Driving.ts`: `setVehicle(..., upgrades = STOCK)` sets the body's spec every time (not only on a change of
  kind), `upgrades` of the vehicle in use. Any caller that leaves upgrades out gets a stock vehicle (hire, borrow).
- `src/play/Play.ts`: the desk; owned upgrades on load and on taking an owned vehicle; `serial` bumped on take/borrow;
  `status().vehicle.workshop`; the old phone repair hidden with the desk; a pending mechanic saved as repaired; `refund`.
- `src/play/ledger.ts`: `refundSpending`. `src/ui/Phone.ts`: the Workshop screen, `openAt`, the mechanic rows.
  `src/styles/main.css` (CRLF kept): `#workshop-open`, the swatches.
- `tools/dev/earn-rate.ts`: repairs and the mechanic a minute, sink shares; `earningRate(offers, crashEvery)`.
- Tests: `tests/unit/econ-e2b-workshop.test.ts` (13), `tests/unit/economy-sim.test.ts` (+1),
  `tests/e2e/econ-e2b.spec.ts` (4, desktop), `tests/e2e/econ-e2b-touch.spec.ts` (mobile-390 / mobile-360),
  `tests/e2e/econ-e2b-helpers.ts`; `econ-helpers.ts`'s HUD list has `workshop-open`.
- Docs: `docs/FLAGS.md` (`workshops`, `paint`), `docs/LIMITATIONS.md` (Workshops and paint), `PLAN_N3.md` (N3-M4's repair
  item done here), `PLAN_ECONOMY.md` (E2 and E2b rows, decision log).

**Save**: no new field. `owned[].upgrades` and `owned[].paint` have been in save v2 since E0 and are read strictly (a tier is
a whole number 0-3, anything else is 0; unknown parts are dropped), so an E2a-era save loads as stock vehicles with their
colours; the unit test covers missing, out-of-range and junk values, 8 vehicles of all six kinds with duplicates, and a
hire bought (stock, with its paint). A hire (`hire`) has no upgrades field at all.

**The simulated player** (`tools/dev/earn-rate.ts`, `economy-sim.test.ts`; section 3's shares): fuel 10.6 % of delivery
pay in the hatch and 10.3 % of fares in the taxi: inside 8-10 % ±25 %, so E2a's open point is settled as it is. Repairs
at a workshop after the simulated player's crash in five jobs (6 m/s, damage 0.14, RM 15.30 each): **27 % of delivery pay,
23 % of fares**, above the plan's 5-15 %; at a crash in ten jobs 11.7 % / 10.1 %, inside it. By the mobile mechanic, 58 %.
The plan's repair formula is the owner's (the price table, "go with defaults") and E8 is the balance pass that retunes
`economy.json`, so the formula is not changed here; the new sim test holds fuel to its band, repairs to 5-15 % at a crash
in ten jobs and under a third at one in five, and the mechanic dearer but still leaving a gain.

**Checks**
- Typecheck clean. **Unit 583/583** (with the worktree's `node_modules` and `data-src/osm` junctions made by PowerShell;
  E2a's 2 "worktree-only" landmark failures were the junction, not the worktree). `econ-e2b-workshop.test.ts` 13/13,
  `economy-sim.test.ts` 5/5.
- **e2e, targeted** (Edge, one worker): `econ-e2b` 4/4 (the mechanic: price, one at a time, saved as repaired during the
  wait, done after more than 24 s; the bay: button, O, the Workshop screen, the cheaper repair, Wallet "Repairs"; a tier-1
  engine measured in Jalan China, 0-50 km/h 3.600 s -> 3.250 s, x1.108 for the factor 1.08, a confirm step, the price,
  "Engine 1"; river blue, confirmed, on the model; a reload keeps colour and engine; a hired hatch at the bay repaired,
  never upgraded or painted, stock beside an own hatch with a tier-2 engine that brings its engine when taken;
  `?workshops=0&paint=0` the old repair). `econ-e2b-touch` 2/2 (mobile-390 / mobile-360: the button 38 px+, on top, no HUD
  overlap; nothing wider than the phone; swatches 38 px+; repair, brakes tier 1 and paint by taps; the mechanic by taps;
  the home grid fits upright, sideways and at 375x812 with "Mechanic in n s").
- **Regressions**: desktop `econ-e0` (after the change below), `econ-e1a`, `econ-e1b`, `econ-e2a`, `street-cars`,
  `garage-purchase`, `m7-play` (`?econ=0`) 23/23; touch `econ-e0/e1a/e1b/e2a-touch`, `m7-play-touch` 18/18. No full e2e run.
- `econ-e0.spec.ts` changed: its Wallet check used the phone's instant repair, which E2b replaces with the mobile mechanic;
  it now calls the mechanic and expects its price.
- No phone (EP's).

**Performance** (desktop, production builds, medium, `drive-bench` scenarios A and B cold, two pairs alternating, base
`36b9973` from `git archive`; `bench-e2b/*.txt`): p95 A 26.1 / 29.4 ms base, 25.3 / 25.7 E2b; B 32.7 / 31.7 base,
28.2 / 27.8 E2b: no measurable cost (the base runs were the noisier). 87 shader programs and 259 draw calls in every run
(the button, screen and swatches are DOM; a repaint is a colour on the existing material). Bundle: JS +14.4 kB
(+4.3 kB gzipped), CSS +1.3 kB; no new request.

**Review** (one subagent read the diff): upgrades were lost on every reload: the constructor set up the saved vehicle
before the desk existed, and `upgradesOf` asked the desk. Now it reads the save. The e2e reload check failed on the same
bug before the fix. Also: the refund toast now names the kind the mechanic was called for.

**Known issues**
- Repairs take 27 % of delivery pay for the simulated player (above the plan's 5-15 %): left for E8 / the owner.
- A mechanic called for a vehicle the player then leaves for another is refunded on arrival; a reload before it arrives
  loses that refund (the save keeps no countdown).
- Upgrades do not change a vehicle's look or sound; with `?workshops=0` saved upgrades are kept but not applied.

**Pitfalls**
- At the wheel the world streams round the vehicle: teleporting the walker (`loadAt`) never loads a far place; move the
  car first (`toBay`, `carTo` in `econ-e2b-helpers.ts`).
- Functions passed to `k3d()` are sent as text: they cannot use the test's variables.
- In Git Bash, `cmd //c mklink /J` makes a junction to a bad target (`\C:\...`); use PowerShell `New-Item -ItemType Junction`.
- Python text-mode writes on Windows turn LF files into CRLF: open with `newline=''`.

