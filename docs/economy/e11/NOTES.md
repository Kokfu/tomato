# E11 notes: the airport and Kuching Sentral

E11 runs as two sessions: **E11a** (the airport: the Arrival Hall taxi queue with fixed zone fares, the arrivals
board, deadline transfers in real seconds) and **E11b** (Kuching Sentral: bus-arrival bursts, the dawn surge, the
airport shuttle fare, bus-parcel counters).

## E11a: the airport

Branch `claude/econ-e11a-airport-be7f9a` (worktree `econ-e11a-airport-be7f9a`), from `night/city-realism-2` at
`febc23fa` (E5 merged). Status: **DONE** in `0c8e43ba` (local; not merged or pushed). One session.

**What a player sees** (flag `airportJobs`, on by default; off with `?econ=0` or `?airportJobs=0`)
- In a car with a boot (hatchback, saloon, SUV, taxi, or the pickup with its bed), stopped (under 1 m/s) at the
  Arrival Hall kerb of the S3c airport (the lay-by under the departure deck, the inner arrival lane or the Arrival Hall
  road, along the hall): "You joined the taxi queue at the Arrival Hall: 2 cars ahead. Next flight: from Miri, lands in
  2:41." Driving off the kerb: "You left the taxi queue at the Arrival Hall."
- On a kapcai there: "Two suitcases do not fit on a kapcai: the taxi queue is for cars with a boot." The queue is not
  joined. (On foot nothing happens.)
- The Jobs app has a sixth row, **Airport**, above E-hail rides: "In the queue · 2 ahead · next flight in 2:41" (or "at
  the head", "Needs a car with a boot", "Taxi queue and transfers"), updated in place each second.
- The **Airport** screen: the queue line ("In the taxi queue at the Arrival Hall: 2 cars ahead. The cars move up as
  flights land."), or a row "Go to the Arrival Hall kerb" (the GPS) when away; the **arrivals board**, four flights by
  place of origin only ("From Kuala Lumpur · lands in 5:08", "From Sibu · landed · 2 for taxis"), counting down in place;
  the fixed fares ("zone A (up to 4 km) RM 13.00 · B (4-7 km) RM 21.00 · C (7-10.5 km) RM 29.00, plus a tip. After a
  zone A fare, come back within 4:00 for the head of the queue."); the transfer rule; then the transfer offers.
- A flight lands: its passengers take the cars ahead first ("A flight from Sibu landed: its passengers took the cars
  ahead. 1 car ahead now."). With the player at the head, the next passenger is theirs, with no tap: "A passenger from
  Kota Kinabalu with two suitcases: to Hotel X. Zone B, fixed fare RM 21.00 + tip; ..." The GPS leads to the drop-off.
  Paid: "Airport fare paid: zone B RM 21.00 + RM 3.20 tip." After zone A: "Back at the Arrival Hall within 4:00: the
  head of the queue." Wallet: "Airport".
- **Transfers** (any car with a boot, anywhere): a traveller at a hotel within 1.2 km for the **Departure Hall**
  (zones B and C only, at the zone fare, any hour), the **17:30 sunset cruise** (12:00-17:30, to the cruise jetty) or
  the **20:30 fountain show** (17:30-20:30, to the Waterfront road for the show), the last two on the taxi meter. The
  card: "The 17:30 cruise leaves 4:12 after the pick-up · on time RM 4.00 more · on the meter · ...", fare "RM 12.20 +
  RM 4.00 on time". At the pick-up the clock starts ("Traveller aboard with their luggage. Take them to the cruise
  jetty, Kuching Waterfront. The 17:30 cruise leaves in 4:12: on time pays RM 4.00 more."); the HUD's job line counts
  down ("... · The 17:30 cruise leaves in 3:51", then "late by 0:12: no on-time bonus"). On time: "Sunset cruise transfer
  paid: RM 12.20 + RM 4.00 on time." Late: "Flight transfer paid: RM 21.00, late: no on-time bonus. Rating 4.4 ★
  (late)". No fail screen; the traveller is always delivered.
- No airline is named anywhere: flights are "from Kuala Lumpur", never a carrier or a flight number.

**Rules** (`src/play/airport.ts`, pure; `airportDesk.ts` the glue; numbers in `economy.json` `airport`, prices
`fares.airport`, tip `tips.airport`)
- Boot kinds: `BOOT_KINDS` = hatch, saloon, SUV, taxi, pickup (every drivable kind but the kapcai; the pickup's luggage
  rides in its bed). Checked when joining the queue, accepting a transfer and at each stage.
- The kerb: a frame along the Departure Hall viaduct (OSM way 842851036; `t` along it from its east end, `s` across,
  positive toward the terminal). The queue zone is `t` 0-150, `s` -19 to 0, and below the deck (`y` under deck height
  minus 4), so a car on the departure deck above is not in the queue. The kerb site for the GPS is on way 233113972
  "Arrival Hall" at `t` 75.
- Flights: one every `flightSeconds` (150 s) of play, give or take `flightSpread` (30 %), half as often from 23:00 to
  06:00 (`nightFlights` 2), each with 2-4 passengers for taxis (`paxMin` / `paxMax`); four on the board; a landed flight
  stays on it for 45 s. Real seconds of play (`play.time`), not the game clock.
- The queue is **counted, not drawn**: joining puts 1-3 cars ahead (`queueMin` / `queueMax`; none within
  `returnSeconds` (240 s) of a zone A drop-off). Each landing's passengers take the cars ahead first; one left over is
  the player's. The passenger is assigned with no tap (the queue is the acceptance).
- Zones by road distance from the kerb: A up to 4 km, B 4-7, C 7-10.5 (`zoneAKm` ...). The passenger's drop-off: a
  zone picked by weight (A 0.3, B 0.3, C 0.4), then a hotel, office, shop, clinic, sight or public landmark in that
  zone (six tries, then any zone). Fares RM 13 / 21 / 29 (`fares.airport.zoneA` ...), tip 15 % (`tips.airport`, the
  rating's tip rules), the streak as any fare.
- Transfers: `deadline = round(trip / deadlinePace + deadlineExtra)` = road metres / 9 m/s + 60 s, from the pick-up.
  On time (`job.time <= deadline`) pays the on-time bonus (Departure Hall RM 5 `onTimeDeparture`, the shows RM 4
  `onTimeShow`) in place of a tip, not raised by the streak; late pays the fare alone and counts as late for E3b's
  rating (-0.1). The Departure Hall only for trips in zones B and C (zone A is too short to need a deadline); the shows
  for trips of 800-6,000 m (`showTripMin` / `Max`). Windows: the cruise from 12:00 until 17:30, the show from 17:30
  until 20:30 (`economy.ts` refuses a window that ends after its show).
- Mapped places: the Departure Hall drop-off is on way 842851036 at `t` 8, the top of its ramp: the covered deck is a
  bridge edge, where no GPS route ends. The cruise jetty is OSM node 4227733033 "Cruise Boat Service", on the pontoon
  over the river; the drop-off is the nearest point of Jalan Main Bazaar (38 m, at the jetty's gate). The fountain show
  is node 6874457285 "Water and Lightshow", in the river; the drop-off is the nearest stopping road, Jalan Main Bazaar
  196 m off, across the promenade.
- Save: no new field. The job kind `airport` is in save v2's `JOB_NAMES` (old saves read 0 airport jobs and levels); a
  saved job in hand keeps its zone, flight, transfer, deadline and bonus (`readJob` checks them).

**Numbers: airport work against the other kinds** (`node tools/dev/earn-rate.ts docs/economy/e11/earn-rate.json`,
the `airport` block; day, level 0, the five kinds as E5b left them)

| RM per real minute | rate | vs median of the five (1.97) |
|---|---|---|
| delivery / taxi / e-hail / express / cargo | 1.79 / 2.03 / 2.00 / 2.67 / 1.88 | |
| airport queue fares (wait at the kerb, trip, no approach) | **1.98** (A 1.80, B 1.98, C 2.05) | 1.02x |
| queue loop (with the empty drive back to the kerb) | **1.15** | 0.59x |
| transfers (approach, trip, all 54 on time) | **1.63** (Departure Hall 1.68, cruise 1.58, show 1.57) | 0.83x |
| round trip: a zone C fare out, a Departure Hall transfer back | **1.83** | 0.93x |

- Queue wait: 127 s by day on average (75 s from the head of the queue), 253 s and 150 s at night.
- The loop: 43 % of its time is the empty drive back to the kerb (9 % waiting). Fuel on the loop RM 0.22 a minute.
- Income shares (an hour split evenly between the three source groups, airport work as a third of fares):
  deliveries and express 36.8 %, fares 32.2 %, cargo 31.0 % (target 35 / 35 / 25); the airport is 31 % of fares with
  the round trip, 22 % with the loop (then 38.2 / 29.6 / 32.2).
- **Findings for E8:** the queue's fares are on the median only when the next fare starts at the kerb; driven back
  empty, the airport pays 0.59x. A transfer from town back to the airport (the round trip) closes most of that gap, so
  the airport's use is as a link between town jobs, not a loop. Transfers sit at 0.83x with every one on time: the
  on-time bonus is the difference between them and the meter. Not tuned further: E8 owns the balance.

**Tests**
- Unit (`tests/unit/econ-e11a-airport.test.ts`, 14): boot kinds; the kerb and Departure Hall on their mapped roads, the
  queue at ground level and the hall on the deck; the jetty and show nodes and their drop-offs on the drive graph;
  flights, night gaps and the board; no airline in the code's text (a list of carriers that fly to Kuching, scanned in
  `airport.ts`, `airportDesk.ts`, `Phone.ts`, `Play.ts`); the queue; zones and fares; passenger offers on the real map;
  the queue's payout and tip; transfer rules and windows; transfers on the real map; on-time and late payout and rating;
  `readJob` and old saves; the tuning checks. `economy-sim.test.ts` +2: the queue rate within 25 % of the median, all
  zones served, waits in bounds; transfers all on time and within 0.6-1.5x, the loop pinned at 1.15 (+-25 %).
- e2e `tests/e2e/econ-e11a.spec.ts` (desktop, 4): the queue joined in a hatchback, moved by a landed flight, a
  passenger at the zone's fixed fare with the airport tip, back to the head after zone A; the kapcai refused; the cruise
  on time (+RM 4, rating up) and the Departure Hall late (no bonus, rating -0.1, dropped on the deck); `?airportJobs=0`.
- e2e `tests/e2e/econ-e11a-touch.spec.ts` (mobile-390, mobile-360): the Airport row and screen by taps, nothing wider
  than the phone upright, sideways and at 375x812, the board on screen, no airline, a passenger with nothing over the
  HUD, no new shader program. The Airport screen scrolls down on a small phone, so the checks are sideways only.
- Screens: `shots/mobile-360-jobs.png`, `shots/mobile-360-airport.png`.

**Results** (2026-12-10)
- `npm run typecheck` clean; `npm test` **835/835** (econ-e11a-airport 14/14, economy-sim 32/32).
- e2e: **econ-e11a 4/4** (desktop-1920), **econ-e11a-touch 2/2** (mobile-390, mobile-360).
- Regressions, one clean run each with no file saved while it ran (the Phone.ts wording change came before both):
  - touch: every `*-touch` spec plus `touch.spec.ts`, mobile-390 and mobile-360: **56/60** (10.8 min).
  - desktop: `econ-e0` to `econ-e5b` and `econ-e11a`, `gameplay`, `driving`, `ui`, `garage-purchase`, `street-cars`,
    `m7-play`, `gps`: **72/75** (28.7 min).
  - All seven failures were pinned lists that now name the new kind: the standing line's "cargo 0, airport 0"
    (`econ-e3b` 2, `econ-e3b-touch` 2 per project) and the levels list with an economy flag off (`econ-e4a`'s
    `?express=0`, `econ-e4b`'s `?cargo=0` now end in `airport`). The six pins were updated, as E4b did for cargo, and
    the changed specs rerun: desktop 13/13 (`econ-e3b`, `econ-e4a`, `econ-e4b`, `econ-e11a`), touch 6/6 (`econ-e3b-touch`,
    `econ-e11a-touch`, both projects). The sixth Jobs row broke no layout check (`fits` on the Jobs screen and the home
    grid held in every touch spec). `econ-e11a`'s `?airportJobs=0` test now checks the same (no `airport` level or count).
  - The ui, gps and touch specs rewrote tracked PNGs in `docs/screenshots/`: restored with `git checkout`.
- Bench (desktop, production builds, medium, `drive-bench` A and B, cold and warm, three pairs alternating base / E11a /
  E11a / base / E11a / base, base `febc23fa` from `git archive`, no other vite or Playwright process running;
  `bench/e11a-*.txt`):

  | p95 ms | base 1 | E11a 1 | E11a 2 | base 2 | E11a 3 | base 3 | mean base / E11a |
  |---|---|---|---|---|---|---|---|
  | A stationary cold | 35.2 | 29.3 | 29.1 | 26.5 | 27.5 | 28.1 | 29.9 / 28.6 |
  | B Jalan China lane cold | 32.3 | 30.2 | 30.0 | 30.5 | 29.3 | 28.2 | 30.3 / 29.8 |
  | A warm | 30.1 | 30.4 | 26.1 | 29.5 | 29.3 | 28.0 | 29.2 / 28.6 |
  | B warm | 29.4 | 30.2 | 28.6 | 29.0 | 29.0 | 29.5 | 29.3 / 29.3 |

  **No measurable cost.** 263-264 draw calls cold (317-329 warm), the same triangles, 87-88 programs at ready in both
  builds (88 in the first two runs, 87 after: the start-up variance E4a and E5a saw), no compiles after ready; `play`
  0.02-0.08 ms a frame in both. Base's first A (35.2) is the session's first run; without it A cold reads base 27.3 /
  E11a 28.6, the same +1.3 E5b noted, so flag pairs on the E11a build followed: three pairs, flag off / on / on / off / on / off (`?airportJobs=0`, `bench/e11a-flag-*.txt`):

  | p95 ms, E11a build | off 1 | on 1 | on 2 | off 2 | on 3 | off 3 | mean off / on |
  |---|---|---|---|---|---|---|---|
  | A cold | 28.2 | 28.5 | 29.6 | 31.1 | 29.2 | 30.0 | 29.8 / 29.1 |
  | B cold | 29.9 | 28.8 | 30.9 | 31.6 | 30.7 | 31.0 | 30.8 / 30.1 |
  | A warm | 27.9 | 32.9 | 30.2 | 31.4 | 31.5 | 29.7 | 29.7 / 31.5 |
  | B warm | 28.7 | 33.4 | 31.8 | 31.4 | 31.8 | 33.1 | 31.1 / 32.3 |

  Cold runs favour the flag on by 0.7 ms, warm runs the flag off by 1.2-1.8, with `play` 0.07-0.09 ms a frame both ways
  and the base / E11a warm means equal (29.2 / 28.6, 29.3 / 29.3): the signs disagree and every run of the session
  drifted up (all flag runs sit above the first set), so this is the host's noise, not a cost of the airport. **No cost
  found.** EP's phone A/B should recheck warm A.
- Bundle: JS index 1,705.99 -> 1,723.49 kB (+17.5 kB; gzip +5.9 kB). No mesh, material or shader program: the queue is
  counted, the board is phone text.
- The phone check is EP's: no phone in this session.

**Pitfalls**
- The flag is `airportJobs`, not `airport`: S3c's `airport` flag (the terminal's visuals, LAB_FLAGS) had the name.
- The covered Departure Hall deck is a bridge edge of the drive graph, never a stopping edge, so no GPS route ends on
  it: the drop-off is at the top of the ramp (`t` 8), still on the deck (`y` 31), not the arrival lanes below.
- The cruise jetty node is over the water: a GPS route to it fails ("No mapped road connection from here") because the
  hop from the road crosses the river. Mapped points on pontoons or in the river need their road point as the goal.
- The kerb's two levels share x and z: tell them apart by the car's `y` (ground about 20.5-20.9, deck 29.5-31.3).
- The night window is 23:00-06:00: a sim sampling "night" at 22:00 measured a day.

**Left**
- E8: the loop finding above (0.59x driven back empty; transfers 0.83x).
- EP: the phone check of the Airport screen and the queue by touch on the real phone (no phone in this session).
- The queue's cars are not drawn (a count on the phone): parked taxis at the kerb would be a visual follow-up.
- E11b: Kuching Sentral, and the airport shuttle fare (done below).

## E11b: Kuching Sentral

Branch `claude/econ-e11b-sentral-9f5b24` (worktree `econ-e11b-sentral-9f5b24`), from `night/city-realism-2` at
`29d8b402` (E11a merged). Status: **DONE** in `f047db5d` (local; not merged or pushed). One session.

**What a player sees** (flag `sentral`, on by default; off with `?econ=0` or `?sentral=0`)
- Kuching Sentral is mapped: OSM node 4394277355 (amenity=bus_station, "Kuching Sentral") at world (-1320, 8467), the
  terminal way 545672101 inside its mall (way 233102161), on the airport road 2.4 km north of the Arrival Hall. The
  **taxi rank** is the nearest stopping road point, on "Jalan Masuk ke Lapangan Terbang Kuching" at (-1304.8, 8411.8),
  57 m from the node: 2.45 km by road to the Arrival Hall kerb (1.52 km back), 2.41 km to the Departure Hall, 9.7 km to
  the Waterfront. Reached by the GPS from the old town.
- Long-distance buses come in every 180 s of play (give or take 30 %; half as often 23:00-05:00), "from Sibu", "from
  Miri", "from Pontianak" ...: place names only, never a bus company or a counter's name. Each brings 2-3 passengers who
  want a taxi home; they wait 2:30 at the rank. A player in a car with a boot within 2.5 km, with no job in hand, is
  told: "The bus from Sibu is in at Kuching Sentral: 3 passengers want a taxi. Phone, Jobs, Kuching Sentral." (at dawn
  "..., at the dawn rate x1.2.").
- The Jobs app has a seventh row, **Kuching Sentral**, after Airport: "3 passengers waiting · 2:14 left" or "Next bus
  from Miri in 1:52" (" · needs a car with a boot" on a kapcai or on foot), updated in place each second.
- The **Kuching Sentral** screen: at dawn "Dawn: the overnight buses' fares are x1.2 until 08:00"; a row "Go to Kuching
  Sentral" (the GPS) when away; the **bus board**, three buses by town ("From Sibu · arrives in 2:41", "From Miri · in · 3
  waiting for a taxi · 2:05 left"), counting down in place; the rule; then the waiting passengers as offers: "to terrace
  houses, Jalan X", "The bus from Sibu · 2:05 left · on the meter · 1.2 km away · 4.5 km trip", fare "RM 13.40 + tip".
- Taken: "Fare accepted. Collect the passenger off the bus from Sibu: the taxi rank, Kuching Sentral." At the rank:
  "Passenger aboard with their bags. Take them to X. Full tip inside N s." Paid: "Bus passenger fare paid: RM 13.40 +
  RM 4.00 tip." (dawn: "(dawn x1.2)" after the fare). Wallet: "Kuching Sentral". A passenger another taxi took: "That
  passenger has gone: they found another taxi."
- **The airport shuttle**: a quarter of the buses bring one passenger who flies on: "to Departure Hall, Kuching
  International Airport", "airport shuttle, fixed fare", RM 9.00 + tip, dropped up on the departure deck (as E11a's
  Departure Hall transfer). "Airport shuttle paid: RM 9.00 + RM 2.70 tip."
- **Bus parcels**: within 3 km of the rank, the Food delivery screen's first offer is a parcel off the buses: "from the
  bus parcel counter, Kuching Sentral", "Bus parcel · ...", to a home, office, shop, hotel, clinic or school 0.6-3.5 km
  away, at the delivery fare. "Parcel accepted. Collect it at the bus parcel counter, Kuching Sentral." / "Parcel
  collected from the counter. Deliver it to X." / "Parcel delivered: ...". It counts as a delivery.
- A kapcai at the rank is told of no bus; the screen says "Bags and a kapcai do not mix: bus passengers ride in a car
  with a boot." On foot: "Bus passengers and their bags ride in a car with a boot: get into a car first."

**Rules** (`src/play/sentral.ts`, pure; `sentralDesk.ts` the glue; numbers in `economy.json` `sentral`, prices
`fares.sentral`, tip `tips.sentral`)
- A new job kind `sentral` ("Bus passenger", skill "Sentral"): its own level, streak, stat count, ledger line ("Kuching
  Sentral") and save v2 job count. Rated (E3b) like the taxi. Boot kinds as E11a (`BOOT_KINDS`), checked when told of a
  bus, accepting and at each stage.
- Buses: one every `busSeconds` (180 s) of play +-`busSpread` (30 %), x`nightBuses` (2) from `nightFrom` 23:00 to
  `nightTo` 05:00; `paxMin`-`paxMax` (2-3) passengers each; three on the board (`board`); the passengers wait
  `waitSeconds` (150 s). Towns (`BUS_ORIGINS`): Sibu (x3), Miri, Bintulu (x2), Sri Aman, Sarikei, Betong, Serian, Mukah,
  Saratok, Lundu, Limbang, Pontianak, Bandar Seri Begawan. Real seconds of play.
- "Taman homes" are services.json `flats` (52) and `terrace` (278): the game data has no named residential areas, so a
  home is named by its street. At the bus's arrival each passenger draws a home by straight distance between
  `tripMin` / `stretch` (1,000 / 1.6 m) and `tripMax` (7,000 m), no home twice (`tries` 6); the road trip is searched
  when the screen opens, and an offer whose road trip falls outside 1-7 km is dropped.
- Fares: the taxi meter of the road trip (`fareFor('taxi')`), x`dawnFactor` (1.2) for a bus that came in from
  `dawnFromHour` 05:00 until `dawnToHour` 08:00 (fixed at the arrival, so a dawn fare stays x1.2 after 08:00); tip
  `tips.sentral` 30 % (the taxi's share, the rating's rules), the streak as any fare.
- The shuttle: one passenger on `shuttleShare` (25 %) of buses, Sentral to the Departure Hall (E11a's `DESTINATIONS
  .departure`, at the top of its ramp), fixed `fares.sentral.shuttle` RM 9, never the dawn rate. Priced against E11a:
  2.27-2.41 km by road, the meter would be RM 11.30 and E11a's zone A RM 13, so the shuttle is the cheap fixed fare
  (`economy.ts` refuses a shuttle dearer than zone A). The other way, a passenger at the airport queue for Sentral is
  already zone A (1.5 km by road): RM 13.
- Parcels: `PARCELS` (the counter, at the rank's point) is a pick-up source for the delivery job; within `parcelM`
  (3 km) a parcel offer (`parcel: true`) heads the delivery list, to a flat, terrace, office, shop, hotel, clinic or
  school `parcelTripMin`-`parcelTripMax` (0.6-3.5 km), at the delivery fare. **E6 hook:** `PARCEL_COUNTERS` (now the
  one counter) is the list E6's courier can take its pick-ups from; `parcelOffer` is the offer maker.
- Save: no new field. `sentral` joined save v2's `JOB_NAMES` (older saves read 0); a saved job in hand keeps `bus`,
  `shuttle`, `dawn` and `parcel` (`readJob` checks them: `bus` only on sentral, a shuttle never at the dawn rate,
  `parcel` only on a delivery).
- No bus company: no name appears in the code's text or on the phone (a list of the companies and parcel counters at
  Sentral, and the words "ekspres", "kaunter", "cargo services", scanned in the unit test and on the phone in e2e).

**Numbers: Sentral work against the other kinds** (`node tools/dev/earn-rate.ts docs/economy/e11/earn-rate.json`,
the `sentral` block; day, level 0)

| RM per real minute | rate | vs median of the five (2.0) |
|---|---|---|
| delivery / taxi / e-hail / express / cargo | 1.79 / 2.03 / 2.00 / 2.67 / 1.88 | |
| rank fares (84; wait for the bus, trip, no approach) | **2.58** (best 3.62, worst 1.73; median trip 4.5 km, mean 5.1) | 1.29x |
| rank fares at dawn (x1.2) | **3.09** | 1.55x |
| rank loop (with the empty drive back to the rank) | **1.32** | 0.66x |
| dawn loop | **1.58** | 0.79x |
| the airport shuttle (fixed RM 9, 2.27 km) | **2.89** (9 samples) | 1.45x |
| bus parcels from the counter (at the rank) | **2.66** (1.49x the delivery rate) | 1.33x |
| bus parcels after a fare (driven back to the counter) | **0.99** (8 samples) | 0.50x |

- The wait for a bus: 4 s by day on average (a bus is in most of the time: 180 s apart, passengers wait 150 s), 61 s at
  night. The loop: 49 % of its time is the empty drive back to the rank. Fuel on the loop RM 0.21 a minute.
- Income shares (an hour split evenly between the three source groups, the Sentral loop and E11a's round trip each a
  share of fares): deliveries and express 37.8 %, fares 30.4 %, cargo 31.8 % (target 35 / 35 / 25); the airport is
  25.5 % of fares, Sentral 18.4 %.
- Progression (E5a's ladder, the Sentral loop as one of each stage's jobs): kapcai 144 -> 157 min, taxi 815 -> 897,
  pickup 1,569 -> 1,706; earned in hour 1 RM 114 -> 102, hour 5 RM 609 -> 546; the hatchback's net 1.25 -> 1.15 a minute.
  Sentral slows the ladder: the loop's empty back leg costs more than the long fares bring.
- **Findings for E8:** the rank's fares pay 1.29x the median (long trips to the tamans with no approach, and a bus is
  nearly always in), but only as the first job of a trip out: driven back empty it is 0.66x. At dawn the fares are 1.55x,
  over the 1.5x rule; the dawn loop is 0.79x. The shuttle is short and fixed (1.45x with no approach). Parcels from the
  counter pay 1.49x the delivery rate on the spot but 0.50x when the player drives back for them. Like the airport,
  Sentral is a place to start a trip out of town, not a loop. Not tuned further: E8 owns the balance.

**Tests**
- Unit (`tests/unit/econ-e11b-sentral.test.ts`, 13): the rank on the mapped road near the station node; reachable from
  the old town, the airport kerb and the Departure Hall; buses, night gaps and the board; no bus company in the code's
  text (`sentral.ts`, `sentralDesk.ts`, `Play.ts`, `Phone.ts`, `economy.json`); passengers (2-3, homes once, a shuttle
  on at most one); the Done-when on the real map (2-3 fares to flats and terraces on the meter); dawn x1.2 and its
  window; the shuttle fare against zone A; parcels and `PARCEL_COUNTERS`; the desk with a fake host (told, kapcai
  refused, take, expiry); `readJob` and old saves; the flag; the tuning checks. `economy-sim.test.ts` +3: rank fares
  within the bounds and pinned 2.58, waits; the shuttle at its fixed fare, parcels pinned 2.66; dawn x1.2 (3.09) and
  the loop (1.32). `economy.test.ts`: the section list gains `sentral`.
- e2e `tests/e2e/econ-e11b.spec.ts` (desktop, 4): the Done-when in a hatchback at the rank (board by towns, a bus with 3
  passengers, 2-3 offers on the meter to flats and terraces, one taken home, the meter and the 30 % tip, the Wallet line);
  06:00: the dawn line and x1.2 fares, the shuttle RM 9 to the deck, a bus parcel first among the deliveries and paid;
  the kapcai refused; `?sentral=0`.
- e2e `tests/e2e/econ-e11b-touch.spec.ts` (mobile-390, mobile-360): the row and screen by taps, nothing wider than the
  phone upright, sideways and at 375x812, the board on screen, no bus company, a passenger taken with nothing over the
  HUD, no new shader program.
- Screens: `shots/mobile-360-jobs-sentral.png`, `shots/mobile-360-sentral.png`.

**Results** (2026-12-11)
- `npm run typecheck` clean; `npm test` **851/851** (econ-e11b-sentral 13/13, economy-sim +3).
- e2e: **econ-e11b 4/4** (desktop-1920, twice after the GPS fix below), **econ-e11b-touch 2/2** (mobile-390,
  mobile-360).
- Regressions, one clean run each with no file saved while it ran:
  - touch: every `*-touch` spec plus `touch.spec.ts`, mobile-390 and mobile-360: **60/62** (10.2 min). Both failures
    were `econ-e3b-touch`'s pinned profile levels line, which now ends "· Sentral level 0, 10 clean to the next":
    updated, and rerun with `econ-e11b-touch` 6/6.
  - desktop: `econ-e0` to `econ-e5b`, `econ-e11a`, `econ-e11b`, `gameplay`, `driving`, `ui`, `garage-purchase`,
    `street-cars`, `m7-play`, `gps`: **79/79** (27.1 min). The other pinned lists (`econ-e3b`'s standing line,
    `econ-e3b-touch`'s, the levels lists in `econ-e4a`'s `?express=0` and `econ-e4b`'s `?cargo=0`) had been updated
    for `sentral` before the run.
  - The ui, gps and touch specs rewrote tracked PNGs in `docs/screenshots/`: restored with `git checkout`.
- Bench (desktop, production builds, medium, `drive-bench` A and B, cold and warm, three pairs alternating base / E11b /
  E11b / base / E11b / base, base `29d8b402` from `git archive`, no other vite or Playwright process of the session
  running; the host was busy with other desktop apps, about 47 % CPU; `bench/e11b-*.txt`):

  | p95 ms | base 1 | E11b 1 | E11b 2 | base 2 | E11b 3 | base 3 | mean base / E11b |
  |---|---|---|---|---|---|---|---|
  | A stationary cold | 23.7 | 24.2 | 35.0 | 28.9 | 34.7 | 31.8 | 28.1 / 31.3 |
  | B Jalan China lane cold | 26.6 | 27.9 | 37.5 | 37.1 | 35.6 | 31.1 | 31.6 / 33.7 |
  | A warm | 26.8 | 34.9 | 32.4 | 39.6 | 34.3 | 25.5 | 30.6 / 33.9 |
  | B warm | 30.6 | 30.2 | 32.9 | 37.3 | 34.0 | 33.2 | 33.7 / 32.4 |

  Base alone spans 23.7-39.6: the means disagree in sign (B warm favours E11b), so flag pairs on the E11b build
  followed: off / on / on / off / on / off (`?sentral=0`, `bench/e11b-flag-*.txt`):

  | p95 ms, E11b build | off 1 | on 1 | on 2 | off 2 | on 3 | off 3 | mean off / on |
  |---|---|---|---|---|---|---|---|
  | A cold | 34.0 | 31.9 | 27.3 | 24.3 | 27.1 | 24.6 | 27.6 / 28.8 |
  | B cold | 36.3 | 29.7 | 27.8 | 26.1 | 26.4 | 30.7 | 31.0 / 28.0 |
  | A warm | 34.9 | 28.7 | 26.0 | 25.0 | 25.1 | 28.8 | 29.6 / 26.6 |
  | B warm | 33.5 | 29.7 | 27.2 | 25.5 | 27.1 | 28.8 | 29.3 / 28.0 |

  The flag on is lower in three columns of four (up to -3.1) and +1.1 in A cold; `play` is 0.02-0.09 ms a frame in
  every run, base, E11b, on and off; 263-264 draw calls cold (316-329 warm) in all; 87-88 programs at ready in both
  builds and both flag states (88 in one run of each, as E11a saw), no compiles after ready. **No cost found**: the
  spread is the host's. EP's phone A/B should recheck.
- Bundle: JS index 1,723.48 -> 1,736.68 kB (+13.2 kB; gzip 578.02 -> 581.54, +3.5 kB). No mesh, material or shader
  program: the buses and passengers are counted, the board is phone text.
- The phone check is EP's: no phone in this session.

**Pitfalls**
- Node's type-strip mode (the unit tests run the `.ts` files as they are) refuses constructor parameter properties
  (`constructor(private readonly host: X)`): `ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX`. `sentralDesk.ts` uses a plain field.
- The shuttle share is per bus, not per passenger: drawn per passenger, half the buses had a shuttle.
- A pick-up at the rank completes at once (the car is already there): an e2e test waits for stage `dropoff`, not
  `finishStage('pickup')`, and the "accepted" toast may already be replaced by the pick-up's.
- **Fixed a GPS race (Play.ts `route`)**: `Minimap.routeTo` drops a request made while another is loading
  (`routeBusy`). A pick-up reached at once asks for the drop-off's route while the pick-up's is still loading, so the GPS
  kept pointing at the rank (the e2e drop-off waited 20 s for a route; 2 runs in 2). `Play.route()` now queues its
  requests one after another (`routing`), so the drop-off's comes last. Any job whose pick-up is where the car stands
  had this (an E11a kerb passenger too, in principle).
- The bus terminal's parcel counters in the Overture places carry a company's name: the counter is named by what it
  is ("the bus parcel counter, Kuching Sentral"), never from the data.
- A fresh worktree has no `data-src/osm` or `node_modules`: four older unit tests fail on missing files until both are
  linked (junctions to the main checkout; remove them with `cmd /c rmdir` before removing the worktree).

**Left**
- E8: the findings above (dawn fares 1.55x; the loop 0.66x; parcels 0.50x after a fare; progression slower with Sentral).
- E6: take the courier's pick-ups from `PARCEL_COUNTERS` (one counter now).
- EP: the phone check of the Kuching Sentral screen by touch on the real phone (no phone in this session).
- The buses and passengers are not drawn (the board is phone text); buses at the bays would be a visual follow-up.
