# E0 notes: economy core

**What a player sees** (`?econ=1`, the default; `?econ=0` = night 2's game)
- The phone's home is a grid of apps: Jobs, Vehicles, Map, Wallet, with Save game and Pause menu under it. A job in hand shows above the grid.
- The Wallet lists money earned and spent by category, this session and in all.
- A night-2 save is carried over: the same money, job counts and vehicle (now the player's own).
- A reload puts the player where they last stood on foot (beside the vehicle, if they were driving). Leaving or hiding the page saves.
- Prices, fares and tips are the same as in night 2.

**Changed**
- `src/play/economy.json` + `economy.ts`: every price of the plan's table, checked on load (missing, unknown, out-of-range or misordered values are errors). `missions.ts` and `crash.ts` read the fares, par, tips and repair price from it.
- `src/play/ledger.ts` (new): money in and out by category.
- `src/play/save2.ts` (new): version 2 under `k3d.save2`, strict reading, migration from version 1. `save.ts` is unchanged.
- `src/play/Play.ts`, `src/ui/Phone.ts`, `src/styles/main.css`: ledger, Wallet, app grid, owned/other vehicle, walking place.
- `src/main.ts`, `src/vehicle/Driving.ts`: start at the saved walking place; a free spot beside the driven vehicle.
- `src/flags.ts`: `econ` and one reserved flag per later system. `START_PAINT` moved to `VehiclePhysics.ts`.
- `tools/dev/earn-rate.ts`, `econ-shots.ts` (new). `playwright.config.ts` reads `PUBLIC_PORT`.
- Tests: `economy.test.ts`, `economy-sim.test.ts`, `econ-e0.spec.ts`, `econ-e0-touch.spec.ts`. `m7-play.spec.ts` now runs with `?econ=0`; `m7-play-touch.spec.ts` runs with the economy on.

**Earning baseline** (`earn-rate.json`; offers sampled on the real map from six places, three seeds; 8 m/s, 25 s a job)

| Job | Offers | RM a minute (best / worst) | After a repair every fifth job | Median fare, approach, trip |
|---|---|---|---|---|
| Delivery | 45 | 1.68 (3.02 / 1.21) | 1.21 | RM 7.30, 960 m, 1663 m |
| Taxi fare | 46 | 1.98 (3.84 / 1.37) | 1.52 | RM 9.20, 870 m, 1628 m |

Section 1 of the plan measured RM 1.70 and 2.10. The script used then was not kept; `earn-rate.ts` replaces it.

**Phone cost against night 2** (`perf.json`, `bench-*.txt`; emulated phone, Low, 4x CPU, mean of quiet pairs 4 and 5; baseline / E0)

| Scenario | Average fps | p95 ms | Most draw calls |
|---|---|---|---|
| A Jalan China, cold / warm | 59.8 / 59.8, 59.9 / 59.7 | 18.4 / 18.3, 18.1 / 18.0 | 123 / 123, 145 / 152 |
| C block loop, cold / warm | 58.1 / 59.7, 54.0 / 59.7 | 19.9 / 18.1, 28.7 / 18.0 | 161 / 161, 165 / 165 |
| E central loop, cold / warm | 58.7 / 59.6, 59.8 / 59.6 | 18.7 / 18.0, 17.8 / 17.9 | 176 / 177, 176 / 176 |

No slowdown; both are at the 60 fps cap. Median frame 16.7 ms in both. Shader programs and compiles per scenario are the same. Load (3 runs, median): 7.8 s to 7.3 s, within noise. Bundle: JS +14.4 kB (+5.6 kB gzipped), CSS +0.9 kB.
Pairs 1-3 ran while other sessions loaded the machine (CPU 24-100%) and are not compared. The quiet wait checked CPU load only (its process check failed), and baseline run 4 began at 43%.
Warm A drew 7 more calls (+8k triangles) in E0 runs 4 and 5, and the same as the baseline in runs 1-3. Probably passing traffic; not confirmed.

**Checks**: typecheck clean; unit 350/350; `econ-e0` specs 6/6 (desktop-1920, mobile-390, mobile-360, by touch with the HUD check); gameplay, layout, UI, play and touch regression 19/20. The one failure (`gameplay.spec` W/A/S/D) also failed on a clean `eb521e8`, and night 2's final commit, which this branch is rebased on, changes that test.

**Known issues**
- `?econ=0` also reads fares and repair price from `economy.json`, so a later retune (E8) changes it too. `?m7=0` means no economy.
- Taking a vehicle is still free; it is saved as a hire, and the player's own vehicle left behind is not restored after a reload.
- A migrated player who had taken another kind owns only that vehicle (E1 decides about the hatchback).
- The per-system flags are reserved and unused. Walking position is saved beside the car while driving.

**Cuts**: no city tour (nothing in the world looks different; screens in `shots/`). Not tried on a real phone. Ride tip, surge hours and taxi, saloon and SUV fuel are not priced yet.
