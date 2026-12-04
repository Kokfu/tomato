# Street cars: "drive the cars you find", without violence

Branch `claude/street-cars-0477db`, cut from `night/city-realism-2` @ `881a412`. Five steps, each playable and committed
on its own. No carjacking, no police; every car is hired, bought, called or borrowed from a friendly driver.

Design calls (sent to the owner on 2026-12-04; the owner kept all four as proposed the same day):

1. Several vehicles of one kind may be owned (two hatchbacks in different paints), up to 8 vehicles in all.
2. A hired hatchback can be bought for RM 650 (`economy.json` `vehicles.hatch`); the other kinds keep their prices.
3. Calling your car is free, with no cooldown. It refuses while driving, and when no safe kerb spot is near (the car
   stays where it was).
4. Borrowing a stopped traffic car costs a flat RM 3 tip, with no per-minute meter; it can then be bought at its kind's
   price. Taxis are not lent ("on shift"). A borrowed car left behind is an ordinary parked car that goes once far away.

## Step 1: found cars are noticeable

- The take prompt over a parked vehicle for hire now reads **E Hire this saloon** with the price under it
  (`RM 2.00 + RM 0.30 a minute`). `Driving.nearLabel` (set by Play, one cached string per kind) overrides the words;
  the player's own vehicle keeps "Enter Car".
- Minimap: the parked vehicles near the player are small squares, blue for hire, green for the player's own.
  `Minimap.vehicles` is **the same array** Play already rebuilds five times a second for drawing (`this.draw`, within
  170 m, capped by the life budget), so there is no scan of its own and no per-frame work beyond drawing up to 16 squares.
- Vehicles app: a toggle row `#ph-map-cars` ("Vehicles on the minimap: on/off"), kept per browser in
  `localStorage['k3d.mapCars']` (default on). Off with `?econ=0` / no `hire` flag (row hidden).
- Specs `econ-e1b(-touch)` now expect "Hire this kapcai".

## Step 2: buy the car you're hiring

- `src/play/ownership.ts` (pure, `tests/unit/street-cars-own.test.ts`): `buyPrice(kind)` from `economy.json`
  `vehicles` (new `hatch: 650`; kapcai = `usedKapcai`), `fleetFull` (`vehicles.fleetMax: 8`), `newOwnedId`
  (`kapcai-owned`, `kapcai-owned-2`...), and `buyHired`, which checks everything **before** `pay()` is called and
  changes the save only after the money is taken. A second press finds no hire: no second charge, no second vehicle.
  A stale confirmation (kind or price changed) is refused uncharged.
- The Gameplay-04 garage flow (`#ph-buy-hire` → `#ph-confirm-hire`, spec `garage-purchase.spec.ts`) now goes through
  it, for every kind and for a second vehicle of a kind the player already owns (the old one-per-kind rule is gone).
  The confirm button disables itself on the first press.
- The hire card on the phone's home screen has a small **Buy · RM x** chip on its meter line (`#ph-hire-buy`), which
  opens Vehicles with the confirmation already asked. It adds no height to the card (a full row did: `econ-e1b-touch`
  caught the home screen scrolling 35 px); not shown beside a job card, and hidden below 520 px of height (sideways
  phones), where the Vehicles app's own Buy button remains. The chip is 24 px tall: under the 38 px touch target the
  fit checks ask of the main buttons — fine as a shortcut, but worth a look on the real phone.
- Owned list names two of a kind "Car", "Car 2". The "Available vehicles" list shows every buyable kind with its price.
- Bought vehicle: its paint, damage and place come with it; it is the vehicle in use; saved at once.

## Step 3: call your car

- Vehicles app: under each owned vehicle, **Bring the Car here** (`#ph-call-<id>`, "Free · parked at the nearest safe
  kerb"), on foot only. Free, no cooldown (owner default 3).
- `src/play/callCar.ts` (pure, `tests/unit/street-cars-call.test.ts`): the places tried are every place of the parking
  rule in the 3×3 chunks round the player (`parkingSpots(d, tints, every = true)`: the taken share is unchanged, the
  rest are added; any kind beside a service road, a kapcai also at a residential kerb) plus `kerbPoses` at both kerbs of
  the nearest mapped carriageway (not a bridge), every 5 m for 30 m either way, facing along the way on its side.
  `chooseSpot` tests them nearest first, 4–70 m from the player, at most 40.
- `Play.callOwned` tests each with the same `clear()` the parking rule uses (walls, water, buildings, other
  carriageways at centre/front/back, flat unroofed ground) plus: 5.6 m from every other parked vehicle and from the
  vehicle in use, and not over the player. Only a place that passed is used, so the vehicle cannot be lost: with none,
  "No safe kerb near here… it stays where it is." Already within 35 m: "already close by".
- The vehicle in use is moved with `Driving.adopt`; any other owned one is re-made as a parked vehicle there (its old
  parked entry and any pending restore are dropped) and its saved `at` updated. A walking route is set to it, then saved.

## Step 4: saloon and SUV are drivable

- `DriveKind` gains `saloon` and `suv` (`DRIVE_KINDS` order: the four old kinds first, so nothing about them moves).
  Tuning (`VEHICLE_SPECS`), the four old kinds unchanged:
  - saloon: the taxi's body and footprint without the sign, engine 5.0 (taxi 4.9, hatch 5.2), top 31 m/s.
  - SUV: kit `suv` footprint (2.15 × 0.91 half), wheel radius 0.35, engine 4.7, brake 10, steer 0.58 @ 2.25 rad/s,
    grip 8.0, off-road 1.0 / 0.22 (hatch 1.5 / 0.32, pickup 0.7 / 0.16): between the hatchback and the pickup.
  - unit test pins the ordering (off the mark hatch > saloon > pickup, hatch > SUV > pickup; SUV top speed between)
    and that physics, traffic `SIZE` and the kit wheelbases agree.
- Driven models: `CarModel` STYLE `saloon → 'saloon'` (no taxi sign), `suv → 'suv'`; both kit bodies already existed
  for traffic. Made lazily on first use like the other kinds; same four materials (no new shader program).
- Parked: the parking rule turns part of its hatchback share into saloons (9 %) and SUVs (7 %) beside service roads;
  every place that held a kapcai, pickup or taxi still does, and the starters are unchanged. `PARKED_KINDS` adds the
  two kinds so they have a mesh on every preset.
- Hire: the ordinary rate (RM 2 + RM 0.30 a minute). Buy: `vehicles.saloon` RM 900, `vehicles.suv` RM 1800 (already in
  `economy.json`). `KIND_WORD` gives "SUV" (not "suv") inside sentences; KIND_NAME `Saloon`, `SUV`.
- Saves: `saloon`/`suv` are valid kinds in v2 and v1 saves; an older build reading a save with one drops that vehicle
  (its own parser rejects unknown kinds) and falls back to its first owned one — never a crash.
- Cost: a parked saloon/SUV instance is 1,554 / 1,574 triangles (hatch 1,550), drawn in the shared `life-vehicles-N`
  InstancedMesh of its kind with the shared car material. The parked budget per preset is unchanged (Low 6), so the
  triangle count is the same order; the only addition is up to two more instanced draw calls on Low when a saloon or
  SUV is in view (Low had no saloon/SUV mesh before; `mesh.visible` stays false while none is drawn). No per-frame work.

## Step 5: borrow a stopped traffic car

- On foot, with no parked vehicle in reach, a stopped traffic vehicle within `ENTER_RANGE` of its outline gives the
  prompt **E Ask to borrow this saloon** · `RM 3.00 tip · no meter`. Looked for three times a second among the traffic
  vehicles within 8 m (a ring of at most ~30), and dropped at once if it starts to move.
- `src/play/borrow.ts` (pure, `tests/unit/street-cars-borrow.test.ts`): `borrowable(v)` = stopped (< 0.15 m/s) and
  not edging past something (`past`/`ghost`), not just bumped by the player (`halt`), not gone, not a taxi ("on shift").
  `borrowedKind` maps each traffic kind to the drivable kind (every traffic kind is drivable now); `borrowTip` =
  `economy.json vehicles.borrowTip` (RM 3).
- `Play.borrow` checks again at the moment E is pressed, refuses under a deck (the car would be put on top of it), then
  `Traffic.remove(v)` takes it out of the sim in the same step (junction permission released; the ring refills by the
  usual spawning). The player's vehicle becomes that kind and paint at its exact pose; the previous vehicle stays behind
  (shared `leaveBehind()` with `take()`). The driver "strolls off" — simply gone, no animation, no violent wording.
- It is a `Hire` with `borrowed: true` (saved; older saves have no such field and read as before): the tip once to
  the ledger's "Vehicle hire", no meter, phone card "Saloon borrowed · No meter", buyable at its kind's price like a hire.
- Left behind (the player takes another vehicle), it is an ordinary parked car marked `borrowed`: taking it again is
  free (they still have the keys); it is forgotten beyond 250 m, and it is never saved, so it is not the player's
  unless bought.

## Verification (2026-12-04)

- `tsc --noEmit`: clean. Production `vite build`: passes.
- Unit (`npm test`): 541 / 543. The two failures (`landmark positions…`, `Jalan Carpenter runs through the Harmony
  Arch…`) read `data-src/osm/kuching.json`, which is gitignored and absent from this worktree; nothing here touches
  them. New: `street-cars-own`, `street-cars-call`, `street-cars-borrow` (14 tests); `play.test.ts` pins the six kinds.
- E2E (Edge, GPU, own port per checkout): `tests/e2e/street-cars.spec.ts` 4 / 4 — hire prompt + minimap squares +
  toggle; hire → "Buy this one" on the hire card → confirm → reload keeps it, charged once, no duplicate; call your car
  (brought ≤ 70 m, free, saved where it stands, not in water or a building); borrow a stopped traffic car (tip once,
  same kind, gone from the traffic, no meter, still borrowed after a reload).
- Worktree note: it has no `node_modules` of its own; a junction to the main checkout's was added (ignored by git).
  Remove it with `cmd /c rmdir node_modules` before `git worktree remove`.
- Regression specs: `econ-e0`, `econ-e1b`, `garage-purchase`, `m7-play` (desktop) and `econ-e0-touch`,
  `econ-e1b-touch` (mobile-390/360): 21 / 21 after the chip fix (the first run failed `econ-e1b-touch` "hire by taps"
  on both sizes: home screen scrolled 35 px because of the full-width Buy row).

## Step 4 cost (desktop probe, not the phone)

The phone-speed session's `drive-bench` was running on the Huawei (`--adb=K7ENW19708002130`) the whole time, so no
phone A/B was run (the brief: never at the same time). Instead a one-off probe (not committed) stood by a parked
saloon/SUV and read `renderer.info` (median of 9 samples), then redrew the same parked vehicles as hatchbacks:

| preset | with saloon/SUV | same vehicles as hatchbacks | difference |
|---|---|---|---|
| Low | 204 calls, 632,767 tris | 203 calls, 635,069 tris | **+1 draw call**, triangles within noise |
| High | 539 calls, 1.14 M tris | 502 calls, 0.95 M tris | not meaningful: traffic and walkers moved between samples |

Low is the phone's preset: one more instanced draw call while a saloon or SUV is parked in view, nothing per frame.
A real-phone A/B (`tools/dev/phone-bench.sh`, balanced pairs) is still owed once the phone is free.
Screenshots (untracked): `reports/street-cars/hire-prompt-{low,high}.png`, `driving-saloon.png`.

## Phone A/B (Huawei STK-L22, 2026-12-04)

Builds of `7b3d447` (before street cars) and `9ef9f67` (street cars merged), `tools/dev/phone-ab.sh`, 4 balanced
rounds, scenarios A C E F, Low, adaptation off (full resolution), `time=day&rain=off`. Raw runs in
`C:/Kuching3D-night-builds/sc-ab`.

| scen | p95 before / after (median of 4) | mean frame ms before / after | draw calls |
|---|---|---|---|
| A | 36.4 / 35.9 | 21.02 / 21.05 | 114 / 114 |
| C | 33.1 / 33.4 | 18.81 / 18.83 | 103 / 103 |
| E | 21.9 / 21.8 | 16.96 / 16.91 | 82 / 81 |
| F | 21.0 / 21.0 | 16.81 / 16.85 | 67 / 67 |

No measurable change: mean frame times differ by at most 0.05 ms, within the run-to-run spread; draw calls and
triangles match. (A and C sit over 33 ms here because adaptation is off; with it on, the phone-speed work measured them at 27.4 and 23.1 ms
p95 before street cars, and this A/B shows street cars add nothing to that.)
