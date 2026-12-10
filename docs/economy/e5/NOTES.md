# E5 notes: the dealer and a home

E5 runs as two sessions: **E5a** (the dealer: buying at a mapped dealer without hiring first, the used kapcai and the
taxi with its permit, where each owned vehicle stands) and **E5b** (a home: rent, sleeping, starting at home, buying the
house, and "bring it home").

## E5a: the dealer

Branch `claude/econ-e5a-dealer-c481e4` (worktree `econ-e5a-dealer-c481e4`), from `night/city-realism-2` at `a378be7b`
(E4 merged). Status: **DONE** in `cff13240` (local; not merged or pushed). One session.

Street cars (`docs/street-cars/NOTES.md`) had already made the saloon and SUV drivable, the vehicle on hire or borrowed
buyable (`ownership.ts` `buyHired`), the owned list with walk-to and the free "call your car", and the fleet of 8. E5a
reuses all of it (`buyPrice`, `fleetFull`, `newOwnedId`, callCar.ts's spot search) and rebuilds none of it.

**What a player sees** (flag `dealer`, on by default; off with `?econ=0` or `?dealer=0`; needs `hire` and `services`)
- On foot, or stopped at the wheel, within 30 m of a mapped car or motorcycle dealer: a toast ("On the forecourt of a
  motorcycle dealer, Jalan Nagor: press B for its stock." / "tap Dealer") and a **Dealer** button (key B), which opens
  the phone's Dealer screen. The Vehicles app has an **Open the motorcycle dealer** row there too.
- The Dealer screen: "a car dealer, Jalan Padungan Utara", then each kind in stock, cheapest first: "Saloon · RM 900.00",
  "Roomy and smooth on the highway"; the taxi "With its permit: take taxi fares in it, no hire"; the kapcai "Used,
  narrow and quick off the mark". A tap asks ("Confirm: buy the saloon · RM 900.00"), the second buys. A kind the wallet
  cannot pay for is greyed ("You have RM 100.00."); a full garage says so. Under the list: "Not in stock here: taxi, SUV.
  Other car dealers have them."
- Bought: "Kapcai bought for RM 180.00. Your kapcai is parked 12 m away, on the forecourt. The GPS walks you to it." (at
  the wheel: "Get out and walk to it to switch."; a taxi adds "Its permit comes with it: take taxi fares in it, with no
  hire."). Wallet: "Vehicles". The vehicle in use stays the one in use.
- The owned list (Vehicles app) now says where each vehicle stands: "Kapcai · Jalan Nagor · 340 m · walk to it to
  switch", "Car · Current vehicle · Jalan China · 1.1 km". At the wheel of it: "Current vehicle · Jalan Nagor".
- "Find the nearest..." a car or motorcycle dealer adds "On its forecourt, press B for its stock." to the GPS toast.
- "Available vehicles" (Vehicles app) now reads "Buy one at a car or motorcycle dealer (Find the nearest… on the Map
  app), or hire one and buy it."

**Rules** (`src/play/dealer.ts`, pure; `dealerDesk.ts` the glue; numbers in `economy.json` `dealer`, prices `vehicles`)
- Forecourt: the nearest `car_dealer` / `moto_dealer` of services.json within `dealer.forecourtM` (30 m, E2b's bay
  rule), looked for four times a second (a list of 156 places; no grid needed). On foot it always counts; at the wheel
  only below 0.5 m/s.
- Stock: a motorcycle dealer the used kapcai (`dealer.moto.kapcai` 1); a car dealer the hatchback (share 1: every one),
  saloon 0.8, taxi 0.5, pickup 0.6, SUV 0.4 (`dealer.car`), each by a hash of the place's index, so a dealer always has
  the same stock. On the map: 141 car dealers (hatch 141, saloon 119, taxi 61, pickup 80, SUV 56), 15 motorcycle
  dealers. The tuning check refuses a group with no share of 1 (a dealer could stock nothing).
- `buyAtDealer`: not stocked, the fleet full (8), the price changed since shown, no free place on the forecourt: each
  refused **before** `pay()`, nothing changed; then the money (refused when short). On success the vehicle joins
  `owned` new (no damage, full tank, no upgrades) with `at` its spot; `using` and `hire` are untouched.
- Hand-over: `Play.kerbSpot` (the search of "call your car", now shared with `callOwned`) round the dealer's mapped
  point: the parking rule's places in the 3x3 chunks and the kerbs of the nearest carriageway, 4-70 m, tested with
  `clear()` and 5.6 m from every other vehicle, the vehicle in use and the player. Found before the money is taken.
  Paint: the traffic's palette by place, the taxi `TAXI_PAINT`. Drawn as an owned parked vehicle at once.
- The taxi with its permit: an owned taxi is never on hire, so it has no meter, and taxi fares' one gate stays "be in
  a taxi" (section 3's unlocks): no new gate.
- Where each stands: `Play.whereOwned`: the vehicle in use (where it is), else its parked entry, else its saved `at`,
  else the start; the GPS's street name at it (`graph.snap` 80 m, a named stopping edge, the same as job places), else
  the old-town district (express.ts), and the distance (`whereLine`). Kept by 10 m cell (at most 256), worked out only
  when the list is drawn; before the road graph has loaded it shows the distance and draws again once it has.
- Save v2: **no new field, no migration.** `owned[].at` has been saved since E0 (the vehicle in use through
  `setCurrentVehicle`, the others when left or called); the purchase writes `at` and saves at once. Unit-tested: the
  bought kapcai's place reads back, a save from before E5a loads as it is, and the save's keys are those of
  `freshSave2`.

**Left for E5b: "bring it home"** (hook only)
- `dealer.ts` `bringHome(save, id)` returns `noHome` (or `notOwned`), and `Play.bringHome(id)` says "You have no home to
  bring it to yet." Nothing calls them yet. E5b replaces the body: the fee (economy.json `home`, a new key), the home's
  parking places (`home.roomParking` 1, `houseParking` 2), the vehicle's `at` set to the home's, the phone's row beside
  "Bring the ... here", and the plan's "stand where they were left or at home" (a vehicle `at: null` means "at home"
  in save v2; until E5b it means the Jalan China start).
- The rest of E5b: renting a room or a terrace house, rent per game day, sleeping to 07:00, starting at home, buying
  the house (E5's Done-when, second half).

**Numbers: the progression** (`node tools/dev/earn-rate.ts docs/economy/e5/earn-rate.json`, the `dealer` block; the
other kinds' numbers are unchanged)

`progression()` plays section 3's path: in the own hatch, deliveries and e-hail rides; then the used kapcai (RM 180),
with which express joins; then the taxi (RM 1,000), whose fares join; then the pickup (RM 1,100). Each stage is the
mean of its kinds a real minute, after workshop repairs at a crash in five jobs and the fuel of each vehicle.

| | kept a minute | minutes to buy (from a new game, one after another) | a careful player (no crashes) |
|---|---|---|---|
| own hatch: delivery, ride | RM 1.25 (1.90 gross) | used kapcai: **144** | 101 (RM 1.78 a minute) |
| + kapcai: express | RM 1.49 (2.15) | taxi: **815** (13.6 h) | 575 |
| + taxi: fares | RM 1.46 (2.12) | pickup: **1,569** (26 h) | 1,109 |

- Section 3's curve: a used kapcai within the first hour (RM 150-200 earned), a saloon or a taxi by five hours (RM
  1,000-1,300). Measured: **RM 114 earned in the first hour** (on the curve within its ±25 %, at the lower edge) but
  **RM 609 by five hours** (0.6x the curve); the kapcai comes at 2.4x the plan's minutes, the taxi at 2.7x.
- **A finding for E8, not tuned here:** the curve's later rates (RM 2.5-3 in the first hour, 3.5-4 by five hours) are
  not reached by any job kind yet (express, the best, is 2.67 gross); repairs at a crash in five jobs take about a
  quarter of the pay (E2b's finding); and adding fares (2.03) to the express stage lowers the mean, so the taxi does
  not raise what a minute keeps for a player who already rides express. Either the big prices come down (about 0.4x)
  or the mid-game rates rise; tours, courier rounds and the tambang (E6-E9) are meant to lift them.
- `economy-sim.test.ts` +3: the first hour on the curve; the purchase order and the kapcai raising the rate; the
  finding pinned at the measured values ±20 % (it fails, on purpose, once the curve is met).

**Tests**
- Unit: `tests/unit/econ-e5a-dealer.test.ts` (9: stock by dealer on the real map and its shares, the forecourt rule,
  buying a kapcai, every refusal before the money with nothing changed, the taxi, the place across a reload and an old
  save, the `bringHome` hook, the place line, the tuning check); `economy-sim.test.ts` +3; `economy.test.ts` key
  order (`dealer` after `vehicles`).
- e2e: `econ-e5a.spec.ts` (desktop, 3): on foot at the nearest motorcycle dealer (Jalan Nagor), B opens the Dealer
  screen, a used kapcai bought in two presses (RM 180 once, Wallet "Vehicles", the hatch still in use, parked within
  70 m of the dealer on clear ground, a walking route to it); the owned list shows both places; **after a reload it is
  in the owned list where it was handed over, taken with no hire fee or meter**, listed "Current vehicle · <street>";
  the taxi at the nearest car dealer that stocks one, reached at the wheel after "Find the nearest..." said "press B for
  its stock": bought (the permit line), the hatch left, the taxi taken with no hire, the Jobs app's taxi row open and
  its offers listed; `?dealer=0`: no button, no row, B does nothing, the owned list and Find as before.
  `econ-e5a-touch.spec.ts` (mobile-390 and mobile-360): on foot at the motorcycle dealer the Dealer button is on top,
  at least 38 px, inside the screen and overlaps nothing of the HUD (upright and sideways); the Dealer screen fits; the
  kapcai bought by two taps; the Vehicles app shows the dealer row and the place line, nothing wider than the phone; the
  home screen fits upright, sideways and at 375x812; no new shader program.
- `econ-helpers.ts` `HUD` adds `dealer-open`, so every touch spec's overlap check covers it.

**Results** (2026-12-10)
- `tsc --noEmit` clean. Unit **805/805** (`npm test` 804/805 while other sessions loaded the machine: U1.4, the known
  timing flake, "longest stretch 111.9 ms"; alone on a quiet machine it passed 3/3). Production `vite build` passes.
- e2e: **econ-e5a 3/3**, **econ-e5a-touch 2/2 (mobile-390, mobile-360)**. Regressions, desktop: econ-e0 to econ-e4b,
  garage-purchase, gps, driving, m7-play **54/54** (inside a longer run that also took in unrelated specs; of those,
  `passport` ("Target crashed") passed on a rerun, `character-p5` E1.1 (a 4x-CPU worst-frame check, 117 ms
  against 100 while other sessions loaded the machine) was not rerun, and `m6-life` "Low preset ... two vehicle kinds" **fails the same on the base `a378be7b`**: not E5a's);
  street-cars 4/4 and garage-purchase 1/1 after the fix below; econ-e1a, e1b, e2a, e2b 16/16 after it. Touch: every
  `econ-*-touch` spec (E0 to E5a) and m7-play-touch at mobile-390 and mobile-360 **42/42**.
- A regression found and fixed on the way: the owned list's street names load the road graph on first use, and the
  first version redrew the Vehicles screen when it had loaded, which dropped a purchase waiting for its confirmation
  (street-cars "hire -> buy from the hire card" failed). Now only the place lines change in place (`Phone.placesTick`),
  as the hire meter does.
- Bench (desktop, production builds, medium, `drive-bench` A and B cold, three pairs alternating base / E5a / E5a /
  base / E5a / base, base `a378be7b` from `git archive`, no other vite or Playwright process running; `bench/e5a-*.txt`):

  | p95 ms | base 1 | E5a 1 | E5a 2 | base 2 | E5a 3 | base 3 | mean base / E5a |
  |---|---|---|---|---|---|---|---|
  | A stationary | 24.3 | 25.5 | 28.1 | 32.1 | 28.8 | 26.8 | 27.7 / 27.5 |
  | B Jalan China lane | 26.7 | 26.7 | 28.3 | 28.4 | 28.9 | 28.8 | 28.0 / 28.0 |

  **No measurable cost.** 263-265 draw calls, the same triangles (1,161 k on A, 1,320-1,331 k on B), 87 programs (88 in
  E5a's second run, at ready already: the start-up variance E4a saw), no compiles after ready. `play` 0.04-0.13 ms a
  frame in both. **On E4b's +1.6 ms on B:** the base here is `a378be7b`, the same code E4b benched as its candidate, and
  it runs B at 28.0 ms mean (26.7-28.8) against E4b's 30.0 (28.9-31.4): today's base runs do not agree with E4b's
  candidate runs, which points to host drift on that day rather than a cost of cargo. All runs drift upward through a
  session (base 1 lowest, later ones higher), so only the alternation makes them comparable. Bundle: JS index
  1,681.38 -> 1,690.50 kB (+9.1 kB; gzip +2.6 kB). The phone check is EP's (no phone in this session).

**Pitfalls**
- After a reload the game starts where the walker was saved (at the dealer), so the own hatch a kilometre away is not
  placed: a spec must not wait for `driving.placed` there (wait for the bought vehicle's parked entry).
- A parked entry of the player's own may have `owned: null` (a vehicle left behind while on hire): the shared kerb
  search skips "its own old place" only for a real id (`id === null || r.owned !== id`), or a dealer hand-over would
  ignore those vehicles.
- `whereLine` says "here" within 15 m: a test that splits the line on " · " to find the street must allow for it.
- The worktree had no `node_modules` or `data-src/osm`: junctions to the main checkout's were made for the run and
  removed at the end with `cmd /c rmdir`. (Git Bash's `mklink /J` mangles the target: use PowerShell's `New-Item
  -ItemType Junction`.)

**Left**
- E5b: a home, and "bring it home" through the hook above.
- E8: the progression finding (vehicles at 2.4-2.7x the plan's minutes).
- EP: the phone check of the Dealer button and screen, and a purchase by touch on the real phone (deferred: no phone in
  this session); E4b's B +1.6 ms, which today's desktop runs do not reproduce (Results).
- `m6-life` "Low preset: two vehicle kinds" fails on `a378be7b` too (it expects one parked mesh; street cars added the
  saloon and SUV meshes): an old spec to re-pin, outside the economy line.
