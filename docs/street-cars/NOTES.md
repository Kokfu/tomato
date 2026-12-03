# Street cars: "drive the cars you find", without violence

Branch `claude/street-cars-0477db`, cut from `night/city-realism-2` @ `881a412`. Five steps, each playable and committed
on its own. No carjacking, no police; every car is hired, bought, called or borrowed from a friendly driver.

Design calls made with defaults (sent to the owner on 2026-12-04; change them in `economy.json` / here if overruled):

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
- The hire card on the phone's home screen has **Buy this one · RM x** (`#ph-hire-buy`), which opens Vehicles with
  the confirmation already asked. Not shown beside a job card (upright phone space, see `kuching-gameplay-04`).
- Owned list names two of a kind "Car", "Car 2". The "Available vehicles" list shows every buyable kind with its price.
- Bought vehicle: its paint, damage and place come with it; it is the vehicle in use; saved at once.
