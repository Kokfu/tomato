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

## E5b: a home

Branch `claude/econ-e5b-home-38f766` (worktree `econ-e5b-home-38f766`), from `night/city-realism-2` at `6874fbc6` (E5a
merged). Status: **DONE** in `de365936` (local; not merged or pushed). One session. Closes E5.

**What a player sees** (flag `home`, on by default; off with `?econ=0` or `?home=0`; needs `hire` and `services`)
- On foot within 40 m (`home.doorM`) of a mapped block of flats (services.json `flats`, 52 on today's map) or terrace
  street (`terrace`, 278): a toast ("a block of flats, Jalan Song Kheng Hai: rooms to let. The phone's Home app has the
  rent.").
- The phone's home screen has a fifth app, **Home**: the grid turns to three columns upright (still two rows,
  so a job's route and cancel rows above it still fit; a wide tile under the four did not, by 46 px), five sideways, its line "Rent a room", "Rent here", "A room, rented · 1.2 km" or "Rent owed". It fits 360x800, 390x844 and
  375x812 upright and sideways with the activities rows above it.
- The Home app: "Day 3 · 07:00"; without a home "No home yet. Rent a room in a block of flats, later a terrace house, and
  at last buy one. The game starts at home; you sleep there."; at a block of flats "Rent a room here · RM 6.00" ("RM 6.00 a
  game day, the first now · 1 parking place"); at a terrace street "Rent this terrace house · RM 10.00" and "Buy this
  terrace house · RM 4,500.00", greyed with "Needs 21 game days of rent paid on time: 5 so far." until three game weeks of
  rent were paid on time (section 3's unlocks). Two taps each, as the dealer. "Find a block of flats" and "Find terrace
  houses" (with the gate's count) route the GPS to the nearest by road (the second is new: terrace streets are not on the
  Map's list, E1a's decision).
- With a home: a card ("A room, rented", "a block of flats, Jalan Song Kheng Hai · here", "RM 6.00 a game day, taken at
  midnight · paid up", "Parking: 1 place · empty"), **Sleep until 07:00** (at home, on foot, no job in hand, from 20:00
  through the night: "Wake at 07:00 tomorrow (a game day passes).") and **Go home** (the GPS at the wheel, else a walking
  route). After sleeping: "You slept until 07:00. Day 3: rent paid, RM 6.00."
- Each midnight in play: "Day 2: rent paid, RM 6.00." (Wallet "Home"). An owned house: "Yours: no rent."
- The Vehicles app, under each owned vehicle not at home and not being driven: **Bring the Car home · RM 5.20** ("Parked
  on your home's place, wherever you are"; greyed when the home's places are taken or the wallet is short). Its place line
  then reads "At home · Jalan ... · 20 m".
- After a reload with a home, the game starts at its door; the vehicles brought home stand on its parking places.

**Rules** (`src/play/home.ts`, pure; `homeDesk.ts` the glue; numbers in `economy.json` `home`)
- A room in a block of flats: RM 6 a game day, one parking place; a terrace house RM 10, two; buying one RM 4,500 (section
  3's table). Taking a home pays the first game day now (counted as on time). Terrace houses, rented or bought, need
  `unlocks.houseWeeksRentPaid` x `upkeep.daysPerWeek` = 21 game days of rent paid on time, counted in all (not in a row).
  Every check before the money (not a home place, buying a room, already the home, the gate, a changed price, no
  parking place found, the wallet), nothing changed on a refusal. Moving gives up the old home (its vehicles stay where
  they stand); owning a house refuses any other home. Buying the terrace house rented keeps its door and places.
- **A game day** is the running clock passing midnight in play (23:xx to 0:xx while the clock runs on its own: a jump of
  the clock by the settings or a test hook is not one), or a night slept through. `book.day` counts them (saved since E0,
  never moved before E5b). The game hour is not saved: a reload starts at the usual hour, as before.
- **Rent** falls due at each game day: taken at once if the wallet holds it and nothing is owed (a day on time). If not,
  the day is owed; owed days are paid, late (not on time), oldest first, as soon as the wallet can (checked four times a
  second). After `home.graceDays` (3) owed days the landlord lets the home go: no fail screen, no debt kept, the vehicles
  stay where they stand, and the Home app says so once. An owned house costs nothing by the day.
- **Sleeping**: at home (within `doorM` of the door), on foot, with no job in hand, from `home.bedHour` (20:00) until
  `home.wakeHour` (07:00): the clock moves to 07:00 (`world.setTime` in its own mode: running stays running; a test's or
  bench's frozen day stays frozen); from before midnight a game day passes and its rent is taken. Night only, so the days
  that open terrace houses are days played (a first version let a player nap 21 times at noon for the gate).
- **The door and the start**: where the player stood when taking the home (beside the vehicle at the wheel); a reload
  starts there (`Play.resume`; main.ts's checks for water and buildings unchanged).
- **Parking places**: found when the home is taken, while its street is loaded, with "call your car"'s kerb search
  (`kerbSpot`, sized for an SUV, else a hatchback), each 5.6 m clear of the others; kept in the save. With none, nothing
  is charged. A vehicle of the player's own is "at home" while it stands within 3 m of one: no flag of its own.
- **Bring it home** (E5a's hook; `dealer.ts` re-exports `home.ts` `bringHome`): RM 4 + RM 1 a km straight line
  (`home.bringBase`, `bringPerKm`: the plan names no fee), to a free place. A parked vehicle leaves the street and is put
  back at home once that ground has loaded (the saved game's own `restore` path); the vehicle in use, on foot, is taken
  off its place (`Driving.stow`) and placed at home as at the start. Not while driving it.
- **Save v2**: `home` is now `{ site, x, y, z, heading, tier, owned, paidTo, parking[] }` (its services.json place, the
  door, rent paid to which game day, its places) and `rentOnTime` is new. **Migration**: the old reserved shape (`{ x, z,
  tier, owned, paidTo }`, written by no build) and any damaged value read as no home yet; a save without `rentOnTime`
  reads 0; at most the tier's number of places are kept; only a house can be owned; rent is never paid beyond today. v1
  saves migrate with no home, as before.
- No new mesh, material or shader program: the vehicles at home are the existing parked or own vehicles.

**Numbers: the home on the progression** (`node tools/dev/earn-rate.ts docs/economy/e5/earn-rate.json`, the `home`
block; `homeProgression`, on E5a's path; the other blocks are unchanged)

| | the path (a crash in five jobs) | a careful player | section 3's curve |
|---|---|---|---|
| room affordable (first day's rent in hand) | **5 min** | 3 | within 1 hour |
| terrace houses open (21 game days of rent on time) | **287 min** (201 sleeping every night) | 285 (199) | a terrace to rent by 5 hours |
| the house bought, after the used kapcai | **4,538 min (76 h)** | 2,841 | 15-20 hours |
| the house bought, after kapcai, taxi and pickup | **6,711 min (112 h)** | 4,208 | |

- A game day is 13.4 real minutes of play (9.3 sleeping through the night), so the room's RM 6 is **RM 0.45 a real
  minute: 36 % of what the hatch stage keeps** (RM 1.25), against the plan's rent share of 10-15 % of spending (section
  3's sinks). The terrace's RM 10 is RM 0.75 a minute.
- **A finding for E8, not tuned here:** the room and the terrace's gate land on the curve, but the house comes at 4-5x
  the plan's hours: the rent by the game day is dear next to today's rates (section 1 reckoned RM 25 earned a game day;
  the sim keeps RM 16.8), and the mid-game rates are E5a's finding again. Either rent comes down (about RM 2-3 a game
  day for a 10-15 % share) or the rates rise; the house price itself (4,500) is reachable in about 50 h of saving at
  today's kapcai rate without rent.
- `economy-sim.test.ts` +2: the room and the terrace's gate on the curve; the finding pinned at the measured values
  ±20 % (it fails, on purpose, once the curve is met).

**Tests**
- Unit: `tests/unit/econ-e5b-home.test.ts` (12: the prices and the map's homes, the door rule, renting a room, every
  refusal before the money with nothing changed, a game day's rent, owed rent paid late and the home let go after three
  days, the terrace gate and moving and buying, sleeping's hours, "bring it home" and E5a's hook, the save read back and
  older saves with no home yet, damaged homes, the tuning check); `economy-sim.test.ts` +2.
- e2e: `econ-e5b.spec.ts` (desktop, 4): a room rented at the nearest block of flats by two presses (RM 6, Wallet "Home",
  the door where the player stood, one clear parking place); too early to sleep by day; **a game day passing (the clock
  run over midnight) takes the rent**; **sleeping from 22:00 moves the clock to 07:00** and takes the next day's rent; the
  hatch in Jalan China brought home for its fee (RM 5.20) and placed on the home's place; walked away, **reloaded: the
  game starts at the home's door**, the hatch on its place, money, day and home as saved. A terrace house bought with
  21 days on time (RM 4,500), "Yours: no rent.", a game day takes nothing, a reload starts there. A room rented with an
  empty wallet left: midnight leaves 1 day owed (toast, Home app line), money coming in pays it late. `?home=0`: no app,
  no rows, the usual start despite a saved home, no rent at midnight. `econ-e5b-touch.spec.ts` (mobile-390, mobile-360):
  the home screen with the Home app fits upright, sideways and at 375x812, before and with a home; the Home screen fits;
  a room rented, sleeping and "Bring the Car home" by taps; nothing overlaps the HUD; no new shader program.
- Older specs changed: `econ-e0.spec.ts` lists five apps (Home the fifth); `econ-e5a.spec.ts`'s `?dealer=0` test adds
  `home=0` (the home also shows where each vehicle stands, for "At home"), and its kapcai test now waits for the walking
  route after buying and for the place data before its reload (two races of its own, found here on the base too: Results).

**Results** (2026-12-10)
- Typecheck clean; unit **819/819** (`node --test "tests/unit/*.test.ts"`, with `econ-e5b-home` 12 and
  `economy-sim` +2).
- e2e `econ-e5b.spec.ts` desktop **4/4**; `econ-e5b-touch.spec.ts` mobile-390 and mobile-360 **2/2**.
- Regressions, clean runs with no file saved while they ran (the first runs were mixed by edits: see Pitfalls):
  - touch: every `*-touch` spec plus `touch.spec.ts`, mobile-390 and mobile-360: **58/58** (9.5 min).
  - desktop: `econ-e0` to `econ-e5b`, `gameplay`, `driving`, `ui`, `garage-purchase`, `street-cars`, `m7-play`, `gps`:
    **69/71** (27.7 min). The two failures:
    - `econ-e4a` back-lane run: the GPS route wait, E4a's known job-step race. It passed 3/3 run alone.
    - `econ-e5a` kapcai: below.
- The first desktop run (65/67) failed `econ-e0` (it listed four apps) and `econ-e5a`'s `?dealer=0` (the place lines
  are now the home's too): both specs updated. The first touch run found the wide Home tile pushing Save and Pause below
  the fold with a job in hand: the grid became three columns.
- **`econ-e5a` kapcai test** (it buys a kapcai, then reloads), run alone because E5b touches what it checks:
  - E5b: 3 runs, then 5: 3 of 8 failed, each on a request failed by the test's own `page.reload()`: `jobs.json` cut off
    while the place names were loading. The Vehicles screen's place line starts `Play.load()` (a stack logged in a copy
    of the spec) and the spec's `PLACE` pattern also accepts the line before the street names arrive.
  - Base `6874fbc6`: 2 of 5 failed (the walking route not yet set right after buying, line 45), then 2 of 8 in the
    logged copy (one each way). The `jobs.json` fetch comes at the same moments in both builds (about 8 s before the
    reload, 4.4 s after it).
  - Both races were already in E5a's spec. It now waits for the route and for the place data before its reload:
    **15/15** (the 3 tests x5) after.
- **Bench**: desktop, production builds, medium, `drive-bench` A and B, base `6874fbc6` (a detached worktree);
  `bench/e5b-*.txt`. Three pairs alternating base / E5b / E5b / base / E5b / base, with no vite or Playwright of ours
  running:

  | p95 ms | base 1 | E5b 1 | E5b 2 | base 2 | E5b 3 | base 3 | mean base / E5b |
  |---|---|---|---|---|---|---|---|
  | A stationary, cold | 28.6 | 29.7 | 30.3 | 29.5 | 29.7 | 27.7 | 28.6 / 29.9 |
  | B Jalan China lane, cold | 30.4 | 29.3 | 28.6 | 29.4 | 28.2 | 29.0 | 29.6 / 28.7 |
  | A, warm | 27.6 | 27.2 | 27.5 | 27.9 | 27.2 | 28.4 | 28.0 / 27.3 |
  | B, warm | 27.9 | 28.3 | 28.1 | 29.1 | 27.8 | 27.9 | 28.3 / 28.1 |

  - A cold read **+1.3 ms**, over the 1 ms line, while B cold read -0.9 and warm -0.7 / -0.2. The rest matched across
    all six runs:
    - draw calls 263-264 cold, 317-328 warm;
    - triangles (1,157-1,164 k on A, 1,318-1,331 k on B);
    - programs (87 or 88 at ready in both, the start-up variance E5a saw);
    - no compiles after ready;
    - `play` 0.06-0.08 ms a frame on A, 0.03-0.04 on B, the HomeDesk's 4 Hz check included.
  - To settle A, two more pairs (E5b / base / base / E5b, `e5b-7` to `-10`) ran on a host that had turned busy (the
    owner's other apps at about 20 % CPU): six frames over 50 ms in base's stationary scene, one run's A at 23.9 and its B
    at 32.4. Over all ten runs: A cold +0.5, B cold +2.5 (standard deviation 2-4 ms).
  - Then the same E5b build, home on against `?home=0`, three pairs (`e5b-flag-*`), still on the busy host: A cold +9.5
    (one run of 66.8 ms with 19 frames over 50 ms standing still), B cold -2.7, warm -2.9 / -1.7. `play` was 0.07-0.16 ms
    with the home on and 0.09-0.11 off.
  - **No cost found.** Within these runs nothing of the home's shows: the same draw calls, triangles, programs and
    `play` time; the difference lives in the browser's and GPU's share and swings both ways. A cold's +1.3 in the quiet
    set is noted, not explained. EP's phone A/B should recheck it.
- Bundle: JS +15.5 kB (gzip +5.0 kB), CSS +0.5 kB. No new mesh, material or shader program.
- The phone check is EP's: no phone in this session.

**Pitfalls**
- The phone's own home screen is `screen === 'home'`: the Home app's screen is `'house'`, its ids `ph-app-home`,
  `ph-take-rent` / `ph-take-buy`, `ph-sleep`, `ph-go-home`, `ph-bring-<id>`, `ph-home-*` for its card.
- An automated browser freezes the clock at 09:40: a spec passes midnight with `setTime(23.97)` then `setTime('auto')`,
  and freezes it again after (`econ-e5b-helpers.ts` `passMidnight`). The game day counts only while the clock runs.
- The usual start (no saved walker) is about 117 m from the car in Jalan China, not at it.
- `button.primary` is yellow with `!important` (main.css), so a primary phone row's `.ph-sub` in the muted colour is
  hard to read; the Home rows set it to `inherit` (the dealer's and workshop's confirm rows still have it: a follow-up).
- A fifth app as a wide tile under the four pushed Save and Pause 46-53 px below the fold upright with a job and a hire
  card above the grid (econ-e0/e1b/e3a/e3b touch); three columns keep two rows, and the tiles in them are a little tighter
  (20 px icon, sub line at most two lines) so a wrapped sub line does not grow the rows (it did by 2 px at 360x800).
- Saving a source file while a Playwright run is going reloads the page under a running test (vite): only a run with no
  edits during it counts.

**Left**
- E8: the rent and house finding above (with E5a's progression finding).
- EP: the phone check of the Home app, renting and sleeping by touch on the real phone (no phone in this session).

