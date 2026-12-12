# E9 notes: the tambang river ferry

Branch `lane3/e9-ferry` (worktree `.claude/worktrees/lane3-e9`), cut from `night/city-realism-2`. Lane 3 on boss
(`docs/BUILD_BOX_PLAN.md`). One session (Opus 5.5). Status: see the end of this file.

**What a player sees** (flag `ferry`, on by default; off with `?econ=0` or `?ferry=0`)
- A tambang lies moored at each of the nine mapped jetties, gently bobbing: a long low wooden boat, painted sides with a
  white stripe, a pitched canopy, benches, an outboard and a boatman at the stern (one paint a jetty).
- The first time the player walks within 30 m of a jetty: "Batu Jetty: a tambang waits at the jetty. Take the helm (E)
  and carry passengers across the river, RM 1.50 each." (on touch: "(tap the prompt)"). This is the plan's unlock,
  "Tambang: visit a jetty": the boats are there from the start, the toast is what the visit unlocks.
- On foot within 3.4 m of a moored tambang (and no vehicle in reach, which comes first): the prompt **Take the tambang**,
  "Passengers pay RM 1.50 each"; the controls line "E take the tambang". With a job in hand, a time trial or the
  stopping practice under way: "Finish or give up the job in hand first." (or the trial's / practice's line).
- E (or tapping the prompt) takes the helm; the car stays parked where it was. Passengers board at once: "3 passengers
  board for Fort Margherita Jetty across the river: RM 4.50 when you bring them alongside."; the HUD's job line
  "Tambang: 3 passengers to Fort Margherita Jetty · RM 4.50"; the beacon stands over the far jetty. Four passenger
  figures sit on the benches while passengers are aboard; the bow lamp is lit at night.
- At the helm: the speedometer (no fuel gauge; "AT THE JETTY" when alongside one), the driving touch controls (pedals,
  steering pad, EXIT, CAM; no RESET or HORN), the chase camera (V or CAM steps its distance), the controls line
  "W ahead · S astern · A D steer · Space full astern …". The boat makes about 13 km/h; it turns slowly at rest and
  better with way on; S stops it and then goes astern.
- It cannot leave the water: the bank, a deck lower than 4.5 m (piers, the Darul Hana Bridge's low ramps; its span is
  14 m up and is passed under), a wall or another tambang stop it, and it slides along them. A hard knock says why
  ("The bank: steer the tambang back into open water.", "Too low to pass under: go round the pier.").
- Alongside the far jetty (centre within 11 m of its mooring, under 1.3 m/s): "3 passengers paid RM 4.50 at Fort
  Margherita Jetty. Next: 5 passengers board for Batu Jetty across the river: RM 7.50 when you bring them alongside."
  The money goes to the Wallet's **River ferry** line and counts as a job done (`jobs.ferry` in the save, which the
  plan's "jobs done" unlocks count).
- E (or EXIT) steps ashore only alongside a jetty, at its boarding place; elsewhere: "Bring the tambang alongside a jetty
  to step ashore (nearest: Batu Jetty, 140 m)." or "Slow down to come alongside.". Passengers set down at a jetty that
  is not theirs pay nothing ("Your 3 passengers for … stay aboard for the next boat: no fare.").
- A tambang left at another jetty goes back to its own once neither it nor its jetty is within 260 m of the player.

**Rules** (`src/play/ferry.ts`, pure, unit-tested; numbers in `economy.json` `ferry`, unchanged from E0's reservation)

| rule | value |
|---|---|
| passengers | 1 to 6, uniform (`passengersMin`, `passengersMax`) |
| fare | RM 1.50 a passenger (`perPassenger`), to the 10 sen as every fare |
| where to | one of the 3 nearest jetties on the other bank within 900 m (`across`) |
| alongside | centre within 11 m of the far mooring, under 1.3 m/s |
| boarding reach | 3.4 m from the hull's outline |
| visit | within 30 m of a jetty's boarding place |
| waiting passengers | fixed per jetty until carried: stepping ashore and back does not choose others (no re-rolling a short, full crossing) |

**The jetties** (`src/play/jetties.json`, 1 kB, made by `node tools/generate-world/build-jetties.ts` from
`data-src/osm/pois.json` and the shipped chunks; never by `data:build`). All nine mapped `amenity=ferry_terminal` nodes
are kept with their mapped names (public places, as landmarks are). For each, on the game's own `CollisionWorld`
(`tools/generate-world/river-world.ts`, shared with the tests): the mooring is the hull pose nearest the terminal that
lies free with 0.5 m to spare, under no deck lower than the 4.5 m headroom, with a 16 m lane straight ahead of the bow
(the first run put bows a metre from a pier finger: five boats could not get under way), scored on open water 8-32 m
ahead; the boarding place is the nearest free standing spot on dry ground or a pier deck 0.6-3.0 m from the hull; the
bank is a flood fill of dry ground (a deck is not land, so the bridges do not join the banks), bank 0 the spawn's.

| jetty | bank | across (3 nearest, by simulated crossing time) |
|---|---|---|
| Pangkalan Haji Omar | city | Fort Margherita 59 s, Pangkalan Sapi 151 s, Gersik 167 s |
| Pangkalan Panjang | city | Sg Bedil 91 s, Kampong Tanjung 111 s, Pangkalan Sapi 133 s |
| Batu Jetty | city | Fort Margherita 63 s, Pangkalan Sapi 73 s, Sg Bedil 115 s |
| Boyan-Gersik Jetty | city | Gersik 96 s, Fort Margherita 111 s, Pangkalan Sapi 205 s |
| Jetty Kampong Tanjung | across | Pangkalan Panjang 124 s, Batu Jetty 251 s (only two within 900 m) |
| Pangkalan Sg Bedil | across | Pangkalan Panjang 88 s, Batu Jetty 110 s, Haji Omar 208 s |
| Pangkalan Sapi | across | Batu Jetty 68 s, Pangkalan Panjang 131 s, Haji Omar 151 s |
| Fort Margherita Jetty | across | Haji Omar 59 s, Batu Jetty 63 s, Boyan-Gersik 112 s |
| Gersik Jetty | across | Boyan-Gersik 89 s, Haji Omar 167 s, Batu Jetty 247 s |

Every one of the 26 crossings offered has a route over open water (unit test) and was sailed by a simulated helmsman on
the shipped collision without touching anything but water.

**Decisions taken here (the owner may overrule)**
1. **Not a `DriveKind`.** The plan says "a boat `DriveKind`". `DriveKind` is the union of the player's road vehicles and
   is read in about 18 files: hire and its meter, fuel and the pumps, workshops and paint, the dealer and owned vehicles,
   the home's parking, the save's vehicle, records, the street cars. A tambang in that union would have to be excluded
   from each (no tank, no hire, no workshop, no parking at home, not saved as "the vehicle"), and driving it through
   `Driving.active` would park, collide and meter the player's car as if it were the boat. Instead the tambang is its
   own controllable, `FerryDesk` (`src/play/ferryDesk.ts`), owned by Play: main.ts treats "at the helm" as driving for
   the HUD, the touch controls, the camera, the controls line and world streaming, and the car stays where it was left.
   Everything the plan asks of the `DriveKind` (water physics on the river surface, banks as walls, the touch pedals) is
   there; nothing else in the economy changes.
2. **Water physics.** `src/vehicle/BoatPhysics.ts` (`BoatBody`): an outboard with forward thrust tapering to nothing at
   4.6 m/s against linear and quadratic drag (it settles at 3.7 m/s, 13 km/h, a loaded tambang's pace), astern 0.8,
   a stop force 1.9 when the throttle opposes the way on, the handbrake key as full astern; a tiller that turns with
   the water flowing past (0.42 rad/s at full way, a third of it at rest with the throttle open), reversed going astern;
   sideways drift damped. 13 probes along the hull's outline must all be on loaded water under no low deck, and the hull's
   box clear of walls and the other boats; a blocked move slides along one axis or stops with a small bounce. Bobbing,
   pitch and roll are drawn only. Fixed sub-steps of 1/60 s.
3. **Headroom 4.5 m.** The canopy is 1.9 m; the first rule (deck under the canopy) let moored boats lie under 2 m pier
   decks. 4.5 m keeps the boat out from under every pier and the low bridge ramps, and lets it under the Darul Hana
   Bridge's span (14 m).
4. **The boat.** `src/vehicle/TambangModel.ts`, built in code with the V5 kit (no download): hull, planking, benches,
   posts, canopy, outboard, boatman, bow lamp and four passengers, 742 triangles. All nine are one
   `InstancedMesh` drawn with LifeRender's vehicle material (`vehicleMaterial()`, now exported; the same
   `customProgramCacheKey`, so no new program: the e2e checks the program object is the traffic's). Instance colour
   through `iPaint`, the passengers folded away when `iPaint.w` is 2 (moored or empty), the bow lamp lit at night by the
   material's existing glow rule. One draw call when any tambang is within 700 m, none otherwise; frustum-culled.
5. **Earnings** (the plan's rule: no job kind over 1.5x the RM 1.90/min median). The crossings chain with no dead time
   (arriving boards the next passengers), so the rate is the fare over the mean leg. A simulated helmsman sailed all 26
   legs (mean 125 s, 3.6 m/s); weighting each jetty by how often the passengers' random choices bring the boat there (the
   chain's stationary share), the mean leg is 117 s and the mean fare RM 5.25 (3.5 passengers): **RM 2.70/min, 1.42x**
   for a perfect helmsman who loses no time docking; with 15 s or 30 s lost a crossing, RM 2.39 (1.26x) or RM 2.15
   (1.13x). Under the rule as tuned; no change made. Finding for E8b: of all kinds the ferry is the closest to the cap
   for a skilled player, and the short legs (Haji Omar or Batu Jetty to Fort Margherita, about 60 s) pay about RM 5/min
   when they come up; if the balance pass wants it lower, `perPassenger` RM 1.30 gives 1.23x at zero overhead.
6. **The camera.** The car's `ChaseCamera`, now typed on a small `ChaseTarget` (position, heading, speeds) that both
   bodies satisfy.

**Code**
- `src/play/ferry.ts` (rules, the water route search used by tests), `src/play/ferryDesk.ts` (boats, boarding, the helm,
  paying), `src/play/jetties.json`; `src/vehicle/BoatPhysics.ts`, `src/vehicle/TambangModel.ts`.
- `src/world/CollisionWorld.ts`: `overhead(x, z)`, the lowest walkable surface over a point (steps, deck segments, deck
  polygons; Infinity in the open).
- `src/vehicle/Driving.ts`: the board prompt (`boardLabel`, shown when no vehicle is in reach, also before the car is
  placed), `helm(on)`, `gauge()`, `ashorePrompt()`, `standing()` (the parked car's upkeep without the prompt);
  `#hud.at-helm` hides RESET and HORN.
- `src/play/Play.ts`: creates the desk, pays (`credit('ferry')`, `jobs.ferry`, the cash sound, a save), the job line,
  the beacon (the trial's marker path), the walker's saved place at the helm (the nearest jetty's boarding place), jobs
  and trials refused at the helm, no parked vehicle "in reach" from the boat.
- `src/main.ts`: E / the prompt / EXIT (`boardOrLeave`), the helm in the frame loop (steps, draw after the step so boat
  and camera agree, streaming round the boat), the touch layout, the controls line (`walk-boat`, `boat`,
  `boat-ashore` in `src/ui/ControlsHelp.ts`), teleports and resets put the player ashore first.
- Tools: `tools/generate-world/build-jetties.ts`, `tools/generate-world/river-world.ts`.

**Tests**
- Unit `tests/unit/econ-e9-ferry.test.ts` (15): the boat on a stub river (top speed, steering sign and rate, driven at the
  bank it stops and slides with every pose afloat, a low deck stops it and a high bridge does not, loading and edge,
  walls); the rules; the shipped jetties (nine, both banks, moorings free with a clear lane, boarding places within
  reach on ground or deck, every crossing routable); `overhead` against every deck segment over the water; a random
  helmsman for 90 s from every jetty never off the water; Batu Jetty to Fort Margherita along the route.
- e2e `tests/e2e/econ-e9-ferry.spec.ts` (desktop-1920): the Done-when (prompt, controls line, visit toast, one instanced
  mesh with the traffic's program; E aboard, the HUD and beacon; E refused mid-river; across through the input path and
  paid, every frame afloat; full ahead at the bank stops it; alongside again, E ashore at the boarding place; saved;
  the Wallet line) and `?ferry=0`.
- e2e `tests/e2e/econ-e9-touch.spec.ts` (mobile-390): tapped aboard, the whole crossing made with CDP touches on the gas,
  brake and steering pad (gas and steer fingers held, the brake finger put down and lifted), paid, EXIT ashore, no HUD
  overlap at the jetty, at the helm or ashore.
- Helpers `tests/e2e/econ-e9-helpers.ts`: the route in node on the shipped chunks, an in-page helmsman on Input's touch
  fields that checks `canLie` every frame.

**Pitfalls**
- A mooring must be checked for a lane ahead, not only for water far ahead: a pier finger a metre off the bow held five
  boats fast.
- The traffic's vehicle program key is `life-vehicle-nl` with the night lights on: compare the program object, not the
  key string.
- Showing the paid toast and then the next passengers' toast in the same frame hides the first: one combined toast.
- The Darul Hana Bridge and the piers are decks: under them `groundAt` reports the deck, so a boat rule must ask for
  the deck above the water (`overhead`), not the ground.

**Performance** (bench lock held for every run; build `D:/Projects/tomato-builds/e9` from `afc3a946`; on/off in one
build: the ferry on (default) against `?ferry=0`, alternating, which isolates the tambang from the branch's other
differences with lane 1's baseline build `d8436b16`; raw in `D:/Projects/tomato-builds/bench-out/e9-{phone,desktop}/`)

Phone (the Done-when: "the phone budget holds at the Waterfront, scenario E"): HUAWEI Y9 Prime 2019 over `--cdp`,
`tools/dev/phone-bench.sh` with `SCEN=E RES=1`, Low, full resolution, adaptation off, day pinned, cold page per run.
The bench tab was brought to the front over CDP as each page opened (a reused tab with a new URL too). The battery sat
at 33-34 °C on USB charge, so after the first run the cooling gate was 33 °C (`COOL=33`; lane 1's E row started at 33).

| run | median ms | p95 ms | p99 ms | worst ms | >50 ms | >100 ms | programs at ready / at the end |
|---|---|---|---|---|---|---|---|
| ferry on, 1 | 16.8 | 22.3 | 32.9 | 99.4 | 15 | 0 | 69 / 72 |
| `?ferry=0`, 1 | 16.8 | 22.4 | 34.2 | 98.7 | 19 | 0 | 68 / 72 |
| ferry on, 2 | 16.8 | 22.4 | 34.0 | 89.7 | 15 | 0 | |
| `?ferry=0`, 2 | 16.8 | 22.3 | 34.0 | 74.9 | 22 | 0 | |
| lane 1 baseline E (`d8436b16`) | 16.8 | 22.3 | 32.9 | 81.6 | 19 | 0 | 68 at ready |

No measurable cost: the budget holds. The one program more at ready is not a new one: the end-of-run program key lists
are identical (72 = 72); a moored tambang in view at the spawn compiles the traffic's vehicle program before the first
traffic vehicle does.

Desktop, on the console (`query session`: `>console ... Active` before and after), Medium, 1920x1080, E cold + warm,
two invocations a side, alternating. Lane 1's `drive-bench.ts` (with `K3D_CHANNEL`, not on this branch) was run from an
untracked temporary copy, deleted after.

| run | median ms | p95 ms | worst ms | >50 | render ms/frame | avg draw calls | max tris (k) | play ms/frame | programs |
|---|---|---|---|---|---|---|---|---|---|
| on 1, cold / warm | 17.5 / 17.4 | 18.1 / 18.1 | 42.0 / 23.7 | 0 / 0 | 2.62 / 2.64 | 236 / 235 | 1168 / 1176 | 0.03 | 87 |
| off 1, cold / warm | 17.5 / 17.6 | 18.1 / 18.1 | 48.5 / 24.1 | 0 / 0 | 2.68 / 2.77 | 235 / 236 | 1185 / 1157 | 0.02 | 87 |
| on 2, cold / warm | 17.4 / 17.5 | 18.1 / 18.1 | 53.6 / 23.2 | 1 / 0 | 2.71 / 2.75 | 238 / 239 | 1164 / 1167 | 0.03 | 87 |
| off 2, cold / warm | 17.4 / 17.4 | 18.1 / 18.1 | 39.8 / 22.8 | 0 / 0 | 2.61 / 2.56 | 235 / 233 | 1161 / 1155 | 0.02 | 87 |

p95 is vsync-held (18.1). Render ms/frame within the 0.1-0.2 ms spread between invocations; +1 to +3 draw calls with
the ferry on (its one instanced mesh, drawn when a tambang is in view); triangles within noise (nine tambang are 6.7 k);
the desk's per-frame work 0.01 ms. The single 53.6 ms frame (on 2, cold) is a cold-page hitch the warm runs do not
repeat (off 1 cold had 48.5 ms).

**Verification**
- `npm run typecheck` clean; `npm test` 963/963.
- `econ-e9-ferry.spec.ts` 2/2 (desktop-1920), `econ-e9-touch.spec.ts` 1/1 (mobile-390).
- Regression of what main.ts and Driving changed: desktop-1920 driving, m7-play, street-cars, econ-e1b, gps, ui 26/27
  in one run; the one failure, `driving.spec.ts:448` (R reset: the first-drive hint toast "Press T for the phone"
  where "Back on the road" was expected), passes alone: a toast race under load, not this change. mobile-390
  touch-drive, m7-play-touch, econ-e0-touch, econ-e1a-touch, econ-e7-touch 7/7.
- Job kinds: the ferry is not a `JobKind`, so the pinned kind lists of the e3b / e4a / e4b / e11b specs are untouched.

**Status: DONE** in `afc3a946` (local, on `lane3/e9-ferry`; not merged or pushed). All four Done-when points are met.

**For the owner**
1. Not a `DriveKind` (decision 1 above): say if the tambang should become one anyway (much more code in hire, fuel,
   workshops, dealer, home and save, for no gameplay change).
2. The ferry earns up to 1.42x the median for a perfect helmsman (decision 5): within the rule; left at RM 1.50 a
   passenger. E8b may lower it (RM 1.30 gives 1.23x).
3. Passengers are figures on the benches, not N3-M1's walkers boarding from the jetty (the plan: "people from N3-M1 if it
   has run, otherwise the stop marker"): walkers walking onto the boat would need a boarding animation; say if wanted.
