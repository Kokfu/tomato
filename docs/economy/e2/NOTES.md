# E2 notes: fuel, workshops, upgrades and paint

E2 runs as two sessions: **E2a** (fuel) and **E2b** (workshops, upgrades, paint). E2a is DONE; E2b is TODO.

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
