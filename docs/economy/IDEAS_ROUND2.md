# Kuching 3D economy, round 2: more ways to make money

**What this is.** A paper design, written 2026-11-29 while S3 builds the south. Nothing here is built. It adds earning ideas
to `PLAN_ECONOMY.md` section 2 (e-hailing with surge, kapcai express, pickup cargo, courier round, tour guide, photo hunt,
time trials, tambang) and does not repeat them. Every price is invented. Places are real only by category or by a name
OpenStreetMap maps, as in the plan's rules. `PLAN_ECONOMY.md` is unchanged.

**Where the numbers come from.**
- **OSM**: the S2 worktree's `data-src/osm/kuching.json` + `pois.json` + `street.json`, fetched 2026-11-28, de-duplicated by
  element id. **Overture**: its `data-src/overture/places.geojsonl` (release 2026-10-21.0), counted by `taxonomy.primary`.
  Box 1.476–1.584 N, 110.315–110.380 E. "Old" means north of 1.535 N (the box of the plan's section 2), "south" means what S2
  added. Script: `docs/economy/round2/count-places.cjs` (run it on the S2 worktree's `data-src`). Where the plan's section 2
  counted the same thing, my "old" count mostly agrees (66 hotels, 9 jetties, 16 artworks). Two do not: alleys (201 here,
  202 in the plan) and malls (19 here, 17 in the plan). I did not trace why.
- **Job sites**: `public/data/kuching/jobs.json` has 1,708 sites on `night/economy-1` and 3,267 on S2 (food 813 → 1,536,
  hotels 193 → 273, shops 246 → 544).
- **Events**: `EVENTS` in `src/world/icons/calendar.ts` (on `claude/perf-south-merge2-3c1148` and the S2 branch): 36
  events, 11 with street closures. Counted for 2026 by `eventOnDate`, leaving out the daily cruises and the city-wide or
  season-long entries: **90 days have at least one city event, 60 of them a mapped closure**.
- **Earn rates**: measured in E0 (`docs/economy/e0/NOTES.md`): **RM 1.68 a minute delivering, 1.98 on taxi fares**,
  tips included, for a careful driver at 8 m/s with 25 s a job for stops and menus (`tools/dev/earn-rate.ts`). My estimates
  use the same method and also include full tips. For trips with more than 4 km of trunk road I use 11 m/s instead, because
  the S2 route driver averaged 15.3 m/s on the airport route (`docs/south/s2/NOTES.md`, scenario G). These are paper
  numbers; E8's measuring script should replace them.

## 0. Three things found while counting, which shape everything below

1. **`night/economy-1` has neither the south nor the calendar.** It forked from night 2 at `1ce6b8e`. Its `DATA_BBOX` still
   ends at 1.535 N, and it has no `src/world/icons/`. So every airport, mall, Sentral and festival idea needs the
   perf-south line (P0–P3, night 3, icons, S2, S3) merged into the economy branch first. E1's `services.json` should be
   generated once, from the big map, after that merge; otherwise it is generated twice (open question 1).
2. **The game clock is too fast for appointments.** A game hour is 45 s by day and 20 s at night (`SECONDS_PER_HOUR`,
   `dayCycle.ts`). The airport is 9.4 km from the Waterfront by road, 614 s at road speeds: **13 game hours** of driving by
   day. A flight "landing at 14:20" or a school run "before 08:00" cannot be met by a game-clock time. So every deadline
   below is in **real seconds** ("check-in closes in 9:30"). The game hour only decides *which kind* of demand is up
   (morning, lunch, night). Open question 2 asks whether to slow the clock instead.
3. **Per-kilometre fares pay more per minute on fast roads.** The fares are tuned on old-town trips at 8 m/s. The airport
   route is 4.9 km of trunk and 4.2 km of primary road. At the taxi rate (RM 4 + 3.20 a km, 30 % tip), a 10 km trip at
   11 m/s with the median 870 m approach pays **RM 2.69 a minute, 1.36x the taxi baseline**, only because the road is fast. The plan's rule is that no job pays more
   than 1.5x the median, and long trips sit close to that limit. **Proposal:** above 5 km, the per-km rate falls to two
   thirds, for every job kind (the same trip then pays RM 2.29 a minute, 1.16x). Also, `earn-rate.ts` should use the route
   driver's road-class speeds instead of a flat 8 m/s, so that the tool sees this.

## 1. The ideas

Each idea has: what the player does / why it is fun / real-map data / code it builds on / phone cost / effort, and a verdict.
Phone cost means against the Mali-G51 at 33 ms. The plan's rules apply: no new shader program, no per-frame work beyond a
4 Hz grid lookup, route searches only on a phone action. An idea with "none" adds numbers, DOM and existing instances only.

### Airport and bus station (need the merge; S3c makes them look right)

**1. Airport arrivals: the taxi queue** (keep). Join the queue at the Arrival Hall kerb. The phone shows the arrivals board:
*"a flight lands in 1:40"*, one roughly every 150 real seconds, fewer at night. When it lands, the cars at the front of the
queue get a passenger with luggage, so a car with a boot is needed (taxi, hatch, saloon, SUV, or the pickup's bed). A
kapcai is refused: "two suitcases do not fit on a kapcai". The fare is **fixed by zone**, as at an airport taxi counter:
zone A up to 4 km (Kuching Sentral, Boulevard, Saradise), zone B 4–7 km (AEON Kuching Central, CityONE, Vivacity, The
Spring), zone C 7–10.5 km (the old town and the Waterfront). After a zone-A fare, the player goes back to the head of the
queue if they return within 4 real minutes, so short fares are not a punishment.
*Fun:* a calm, long drive into town on the new trunk roads, a reason to have a car with a boot, and the most "arrival"
feeling a Kuching game can give.
*Data:* OSM: 5 `aeroway=terminal` (the KIA Main Terminal (Landside) way `166193440` among them), 10 `aeroway=gate`, 13 jet
bridges, the Arrival Hall way `233113972` and the Departure Hall way `232514898`, both one-way kerbs, and the KIA car park
way `233133939` (S2 notes). Overture: 6 `airport_terminal`, 4 `airline` (business names, never shown). Distances from
the kerb, straight line: Sentral 1.4 km, Saradise 2.7, Spring 5.5, Waterfront 7.7 (9.4 km by road).
*Code:* `missions.ts` (a kind `airport` with a zone table instead of `fareFor`), `sites.ts` (the kerb as a fixed `Site`),
the phone (board and queue position), and `parked.ts` / LifeRender for the waiting taxis.
*Phone cost:* none. The queue is 3–5 rule-parked taxis drawn as parked instances. Luggage is not drawn. Zone distances are
looked up from a table, so no route search is made when the offer appears; the trip is routed once, when the job is
accepted. **M**.

**2. Deadline transfers: catch the flight, the sunset cruise, the fountain show** (keep). Pick a traveller up at a hotel
and get them to the place before a deadline the phone counts down in real seconds. **Departure Hall**: check-in closes, a
zone fare plus an on-time bonus. **The 17:30 sunset cruise** (calendar event `sunset-cruise`, OSM node `4227733033`): offered
from 16:00 game time by day. **The 20:30 Darul Hana fountain show** (the OSM opening hours in `showStarts`). Late means no
bonus and −0.1 star, never a fail screen. The deadline is the road time at 9 m/s plus 60 s, so a careful driver makes it.
*Fun:* a ticking clock without a chase. The departure is also the airport queue's way back to town, so a round trip pays
both ways.
*Data:* 88 OSM `tourism=hotel` (66 old, 22 south) and 20 guest houses; Overture 291 `hotel`; the cruise jetty node and the
show's hours as above.
*Code:* idea 1's zone table, `missions.ts` (a `deadline` field next to `par`), calendar.ts (`showStarts`, the cruise event).
*Phone cost:* none. **S** once idea 1 exists.

**3. Kuching Sentral: bus arrivals and bus parcels** (keep). Long-distance express buses arrive at Kuching Sentral in bursts
(one every 3 real minutes). Two or three passengers with bags want to go home to a taman or to a hotel, on the meter
(the taxi rate, or e-hail in any car with a boot). Fares taken between 05:00 and 08:00 game time pay x1.2, for the
overnight buses. Two smaller pieces: a 1.7 km Sentral ↔ airport shuttle fare (RM 9), and **bus parcels**. Express-bus
companies take parcels; a courier round (plan E6) can start at a bus company's parcel counter instead of a post office.
*Fun:* the south's second hub, homes in the tamans as destinations (not only hotels and shops), and a dawn rhythm.
*Data:* OSM: 5 `amenity=bus_station`: Kuching Sentral (way `233102161` is also `shop=mall`, 4 levels; bus station
`545672101`), Kuching City Center Bus Station (Saujana), the K21 stop to Kubah, Boulevard Transit Point and Biaramas
Express; 55 `highway=bus_stop` (37 old, 18 south). Overture: 10 `bus_station`, among them "Kaunter 1 (Bus Asia Cargo
Services)" at Sentral, 11 `shipping_center` and 27 `freight_and_cargo_service`. One Overture "Terminal Bas @Kuching
Sentral" sits 5.7 km north of the real one, so OSM positions are used. Homes: 25 named `landuse=residential` areas
(6 south) and 1,132 `building=house`.
*Code:* idea 1's queue and board, `missions.ts` taxi fares, the courier round's source list (E6).
*Phone cost:* none. **M** with idea 1 (shares the board and queue); **S** alone.

### E-hail hot spots (fold into E3; work on the old map, grow with the merge)

**4. Downpour pick-ups at bus stops** (keep). When rain is above 0.5, people waiting at mapped bus stops hail a ride, and
the request names the stop. Trips are short (0.5–2 km) to homes and shops, in any car (the kapcai is left out because a
pillion in a downpour is a chore). Rain falls about 22 % of play: dry spells of 5–11 min, showers of 1.5–3 min
(`dayCycle.ts`). The request is made while it rains, and its surge is fixed when the offer is shown.
*Fun:* "it is pouring, go out" now has a place to go; the stops along the trunk roads come alive.
*Data:* 55 OSM `highway=bus_stop` + 50 `public_transport=platform` (they overlap; S2 adds 18 stops in the south).
*Code:* E3's ride kind and surge, `world.weather.rain`, the stops as `Site`s in `services.json`.
*Phone cost:* none. **S**.

**5. Mall closing time and the late cinema** (keep). At 22:00 game time a burst of 3–4 ride requests appears at the
entrances of the malls near the player, with a closing surge of x1.25 inside the x2 cap. A burst stays on the phone for 2
real minutes, because a night game hour lasts only 20 s. Three malls have a cinema, so their burst comes later and is
bigger. In daytime, mall pick-ups are ordinary e-hail offers with the plan's "near hotels and malls" surge.
*Fun:* a night rhythm that makes the big malls of the south matter (The Spring, Vivacity, AEON, CityONE).
*Data:* 35 OSM `shop=mall` (19 old, 16 south), 10 `department_store`; Overture 85 `shopping_mall`; 3 OSM `amenity=cinema`
(at Riverside, The Spring and CityONE). The Spring and Vivacity entrances come from S3a/b (S2 notes: The Spring's
frontage edge 5, Vivacity's frontage on Jalan Wan Alwi).
*Code:* E3's surge table, the clock's `clockListeners` (fires on the hour), sites.
*Phone cost:* none. **S**.

**6. Skill levels and streaks** (keep). Each job kind has a level: one level for every 10 clean jobs of that kind (on time,
no collision), +4 % on that kind's pay per level, up to +20 % at level 5 (50 jobs). A streak: after three on-time jobs in a
row, the fourth job's tip is 20 % higher; a collision ends the streak. The plan's star rating keeps deciding *which*
offers come; levels decide *how much* a kind pays.
*Fun:* the vehicle you favour gets you better pay, and every clean drive counts.
*Data:* none (the ledger's job counts by kind, E0).
*Code:* `ledger.ts` counts, `missions.ts` `payout`, save v2 (a level per kind).
*Phone cost:* none. **S**.

### Food and on foot (fold into E6's courier engine)

**7. Food-court stack** (keep). At a food court, collect 2–3 orders from different stalls at once (the stalls are invented;
the food court is mapped), drop them in any order, and race the cooling: each order's tip clock starts at the pick-up, so
the third drop's tip is the hardest. The flag fall is paid once per stack, plus the delivery per-km rate and RM 1.50 a
drop on each leg. That keeps a short-legged stack from paying three flag falls.
*Fun:* route planning in five minutes, at the eateries of the new south.
*Data:* 31 OSM `amenity=food_court` (7 old, 24 south). Clusters: 8 round Precinct 88 / ONEJaya (1.517–1.519 N, for example
Peach Garden, ON3 Kopitiam, Top 10 Food Court) and 3 at 1.503–1.505 N, 110.350 E (Expert Food Court, Premier Food Republic,
Excellent Delight). Saradise has no mapped food court, but 89 Overture food places stand within 300 m of its centre (of 287 places);
round Precinct 88 it is 83 of 213.
*Code:* E6's courier (several stops, legs routed one at a time), `missions.ts` tips.
*Phone cost:* none. **S** after E6.

**8. Tapau runner in the old town, on foot** (keep). Short take-away runs on foot, from a kopitiam to an office or a shop
within 400 m. They go through India Street's pedestrian mall, the five-foot ways, the steps, and streets an event has
closed. On the first and third Sunday mornings, the Car Free Morning closes the Padang Merdeka loop, and walking is the
only way through. Paid at a lower flag fall (RM 1.50 + RM 2.60 a km) with a runner's par (15 s + 1 s per 4 m), and no fuel
or hire to pay.
*Fun:* the hand-built old town at walking pace, the best-looking part of the game; something to do before owning a kapcai.
*Data:* OSM 10 `highway=pedestrian` (all old), 312 `footway` (226 old), 24 `steps`, 490 `service=alley` (201 old);
Overture 393 `coffee_shop` (202 old); the `car-free-morning` event (24 Sundays in 2026, 06:00–09:00, closes the Padang
Merdeka loop, Heroes' Monument, Pangkalan Sapi and Dataran Ibu Pertiwi).
*Code:* deliveries on foot already work (`missions.ts`); this adds a short band of offers and a runner's par for the walker
(`PlayerController` run 5.2 m/s), and the walk graph.
*Phone cost:* none. **S**.

### Routine and reputation

**9. Regular customers and contracts** (keep). After three deliveries to the same mapped place, it may offer a contract on
the phone. Examples: "lunch for an office, once each game day, for 5 game days"; "a pharmacy run from a clinic"; "a school
run from a taman to a school, mornings"; later, "a hotel's airport transfer". One contract job appears at the start of each
game day and must be done before the next day starts (13 min 25 s of play), not by a game-clock time (point 0.2). It pays
the normal fare x1.1, and a retainer of RM 10 when all five days are done. A missed day ends the contract; nothing is
charged.
*Fun:* the city starts to know you; a reason to come back to the same street.
*Data:* 241 OSM `office=*` (109 old), 26 `office=government`; 66 `amenity=school` (21 south) and Overture 84 `school`;
38 clinics, 50 pharmacies, 4 hospitals (Hospital Umum Sarawak, Timberland, Borneo Medical Centre, Normah).
*Code:* save v2 (contracts list), `missions.ts`, the game-day counter of E5's rent.
*Phone cost:* none. **M**.

**10. Shared rides** (maybe). An e-hail ride with a second passenger picked up on the way. Each pays 75 % of a solo fare,
and the first one's tip drops if the detour is long. *Fun:* small route puzzles inside a ride. *Data:* the same as e-hail.
*Code:* E6's several-stop job applied to rides. *Phone cost:* one more route search per offer (the detour), spread over
frames. **S–M**. Maybe because it is courier-plus-ride and adds little that ideas 7 and 4 do not already give.

### Calendar and seasons (need the calendar merged)

**11. Festival and event jobs** (keep). While a calendar event runs (on the real date, as the icons do it, at its hours each
game day), three things happen. (a) Rides to and from the event's place pay an event surge of x1.25 inside the x2 cap.
(b) Its closed streets (`closes[]`) are taken out of routes and traffic, reusing E7's "keep traffic off these edges". (c)
Event-specific work: deliveries out of the Kuching Festival Food Fair (22 Jul–16 Aug, 17:00–23:00), crowd rides home
after the Christmas parade, the regatta and the New Year countdown, and closure-only routes for kapcai express and the
tapau runner. The events of 2026 by days: Food Fair 26, Car Free Morning 24, regatta tents 23, Padungan CNY street festival
10, regattas 6, and 17 one- or two-day processions, parades, fireworks and festivals (18 days).
*Fun:* the real city's year shows up in the job list; a reason to play on festival days.
*Data:* 36 events, 11 with closures; 90 event days and 60 closure days in 2026 (section "Where the numbers come from").
The automated browser's fixed date (2026-11-28) has none, so tests use `?date=`.
*Code:* `activeEvents(date, hour)`, the closures by street name matched to drive-graph edges, E3's surge and E7's traffic
exclusion.
*Phone cost:* none for jobs. Matching closures to edges is done once, at load. Event visuals belong to the icons work,
not the economy. **M**.

**12. Durian season runs** (keep, small). During durian season (calendar `durian-season`, 1 Nov–31 Dec, confidence S;
running today), pickup cargo has a second source: durian loads from fruit sellers and farmers' markets to homes and
restaurants. **Hotels refuse them** (no `stay` destinations), as many hotels in Malaysia ban durians (common knowledge, not sourced
here). A durian load is
3 load units that bruise: every knock costs a share of the load's value, as with all cargo.
*Fun:* a seasonal, unmistakably local job, with a joke built in.
*Data:* OSM 7 `shop=greengrocer`, 3 `seafood`; Overture 14 `farmers_market`; the restaurant and house destinations of
`jobs.json`.
*Code:* E4's cargo (load units, condition), calendar.ts. *Phone cost:* none. **S** after E4.

**13. Pre-wedding photo shoot** (maybe). Drive a couple and their photographer to three photo spots (the Waterfront,
the Darul Hana bridge, Fort Margherita, the Old Courthouse). At each, frame the couple with the phone camera; shots in
low sun pay a golden-light bonus of RM 5. Pre-wedding shoots at the Waterfront are a familiar sight (not sourced here).
*Fun:* the hero places at sunset. *Data:* Overture 20 `event_photography_service`, 11 `wedding_planning`, 202
`party_and_event_planning`; the 33 public landmarks. *Code:* E6's tour and photo check; two standing people at each stop
(the `fritterQueue` way: walkers appended, no extra draw call), only if N3-M1's people exist. *Phone cost:* none.
**M**. Maybe because it is the tour guide with a new story; it is better as a tour variant than as its own system.

### Passive income (needs the owner's word: the plan bans "loans or investments")

**14. Rent your spare vehicle out** (keep, small). List an owned vehicle you are not driving with a mapped car rental
place. It leaves the world and earns per game day while you play: kapcai RM 2, hatch or saloon RM 5, pickup or SUV RM 7.
It comes back with 3 % wear a day (a repair of about RM 1.60 for a hatch). At most two vehicles can be listed. There is no
income while the game is closed: the city's clock runs only while you play. A rented car nets about RM 3 a game day after
wear and road tax, about **RM 0.23 a minute**. It never repays a RM 900 saloon (that would take 65 hours); it pays the
upkeep of the vehicle you keep anyway. That is honest about what passive income can be without breaking the curve.
*Fun:* a reason to own a second vehicle; an entry in the Wallet that grows on its own.
*Data:* OSM 4 `amenity=car_rental`; Overture 36 `car_rental_service` (26 south, 12 within 2.5 km of the airport kerb).
*Code:* E5's owned list, save v2, E2's wear and repair. *Phone cost:* none (one fewer parked vehicle). **S**.

**15. A night-market pitch you supply** (maybe). Rent a pitch for an evening (RM 8), stock it by pickup at dusk from a
market (a cargo run you pay for), and let it sell while you do other jobs nearby; collect the takings at closing. The
takings depend on the stock's condition and on being there to open and close.
*Fun:* a small business of your own, in a very Kuching place.
*Data:* this answers the plan's cut ("no mapped night market") only in part. OSM still maps none, but Overture has 4
`night_market`: Pasar Malam Sungai Maong, Neon Trend Market (by Kuching Sentral), Satok Uptown, Green Glow Night Market. Also
5 OSM `amenity=marketplace`.
*Code:* E4 cargo, save v2, sites; it needs crowds at the stall (N3-M1).
*Phone cost:* a crowd at the stall (walkers, existing instances; but more of them in view at night, which is already the
heavy case). **L**. Maybe: it is stock-and-sell play, it reads as an investment, and it needs people.

### Cut

| Idea | Why cut |
|---|---|
| Airport touts and unlicensed "kereta sapu" fares | illegal; the queue in idea 1 is the legal version |
| Tow truck and roadside rescue | a new vehicle model, and the traffic AI never breaks down or crashes, so there is nothing to tow (L) |
| Mini-games on foot: car wash, dog walking, valet parking | new animations or models (draw calls), no driving; parking bays are not mapped (121 `amenity=parking` are areas) |
| Lottery stalls, buy-low-sell-high goods trading | gambling or chance-priced trading, banned by the plan (Overture maps 15 `lottery_vendor`, left unused) |
| Charter flights from the Hornbill Skyways terminal | flying is new physics and camera (L); the airfield is not drawn yet |

## 2. How the kept ideas fit the money model

Baseline (E0, tips included): **delivery RM 1.68 a minute, taxi RM 1.98**. Same method: 8 m/s (11 m/s on trunk-heavy trips),
25 s a job, the approach unpaid, full tip. The plan's dominance rule is no kind above 1.5x the median rate. The x2 surge cap
stays.

| # | Idea | Worked example | RM/min | vs baseline | Feeds which spend | Brakes |
|---|---|---|---|---|---|---|
| 1 | Airport arrivals | zone C RM 28 + 15 % tip, 9.4 km at 11 m/s, 60 s in the queue: RM 32.20 in 940 s | 2.06 | 1.04x taxi | hire or buy a car with a boot (taxi RM 1,000, saloon 900); fuel: a round trip is 19 km, nearly a hatch tank (RM 8) | fixed zone fares (no long-trip windfall); the queue wait; one flight every ~150 s |
| 1 | (zone A, returning to the queue) | RM 11.50 for 2.9 km, then 362 s back | 0.85 | 0.43x | | head-of-queue return; zone A is the way to Saradise and Boulevard jobs instead |
| 2 | Departure transfer | RM 26 + 5 on time, 960 m approach, 9.4 km: 1,000 s | 1.86 | 0.94x taxi | same as 1 | deadline at 9 m/s + 60 s; late costs the bonus and 0.1 star |
| 1+2 | Airport round trip | RM 63.20 in 32.3 min | 1.96 | 0.99x taxi | | long, calm, about the taxi rate on purpose |
| 3 | Sentral arrival | 4 km home on the meter at 8 m/s, a 60 s wait instead of the approach: RM 21.80 in 585 s | 2.24 | 1.13x taxi | taxi permit, fuel | one burst every 3 min, 2–3 fares; long trips taper above 5 km (Sentral → old town, 10 km at 11 m/s: 2.83, 1.43x untapered; 2.41, 1.22x tapered) |
| 4 | Bus stop in rain | 1.2 km at rain x1.4: RM 9.60 in 213 s | 2.70 | 1.36x taxi | own hatch, repairs (wet grip), fuel | only while raining (~22 % of play); rain surge capped at x1.4 for these, not the plan's x1.6 (at x1.6 it is 1.57x, over the rule) |
| 5 | Mall closing burst | 2 km at night x1.2 × closing x1.25: RM 13.70 in 300 s | 2.73 | 1.38x taxi | own hatch, fuel | 3–4 requests once a game evening, 2 real minutes; adds about RM 0.30–0.60 a minute over a session |
| 6 | Levels and streaks | +4 % a level per kind, max +20 % | ×1.0–1.2 | | upgrades (a faster car keeps streaks) | inside the plan's curve: it is one of the means by which the rate rises from 2 to 3.5–4 at 5 hours, not an extra on top |
| 7 | Food-court stack | 3 drops of 0.8 km, flag fall once: about RM 18.50 in 520 s | 2.13 | 1.27x delivery | kapcai (hire, then buy RM 180) | flag fall once per stack; the third order's tip decays from the pick-up |
| 8 | Tapau runner (foot) | 300 m trip, 200 m approach, run 5.2 m/s: RM 3.20 in 121 s | 1.58 | 0.94x delivery | nothing (that is the point); later clothes | lower flag fall on foot; offers only within 400 m |
| 9 | Contracts | the normal fare x1.1 + RM 10 retainer per 5 game days | +0.2 | ≈1.0x | home (a contract customer near home), rating | one contract job per game day; at most 2 contracts at once |
| 11 | Event jobs | rides at the event place, x1.25 | ≈2.5 | ≤1.25x | paint, clothes (festival colours), fuel | only on event days, at event hours (Food Fair: 21 % of a game day; Christmas parade: 8 %); inside the x2 cap |
| 12 | Durian runs | cargo price unchanged: 2 km, 3 units, 90 % condition, 20 s to load: RM 17.10 in 415 s | 2.47 | 1.47x delivery | pickup (RM 1,100), repairs | no extra multiplier; **note: the plan's own cargo price is already about 1.5x on a 2 km run (1.55x without the loading time), so E8 must check cargo** |
| 14 | Vehicle rental | hatch RM 5 a game day − wear − road tax | 0.23 | 0.12x | dealer (the second vehicle), road tax | at most 2 listed; only while playing; wear |

**Where they sit in the plan's sources.** Ideas 1–5 and 11 go into "e-hail and taxi fares" (35 %), and they will push it
higher. To keep the split, the airport and Sentral fares are fixed or tapered, and the hot spots are bursts, not
standing surges. Ideas 7–8 go into "deliveries" (35 %); 9 and 12 go into "cargo, tours" (25 %). Ideas 6 and 14 are not
sources of their own: 6 multiplies the others, and 14 is under 0.5 RM a minute.

**What they add to the sinks.** The south makes trips longer, so **fuel** rises. A hatch's 20 km tank covers one airport
round trip, so fuel goes from the plan's 8–10 % to about 12–13 % for an airport player. That is fine, and it is a reason
to buy a kapcai for town work. Longer drives at speed mean harder hits, so **repairs** rise too. **Hire** of a car with a
boot becomes a real cost until one is owned (taxi hire RM 0.45 a minute is 23 % of the airport rate). That is the strongest
push toward buying a vehicle.

**Rules to keep it from breaking.**
- The long-trip taper (point 0.3) for every kind, decided before E3 sets the ride prices.
- No hot spot is a standing surge: bursts with a count and a real-time window (ideas 4, 5), or event hours (11).
- Fixed fares at the airport, so the fastest roads do not make the best-paid minutes.
- Multipliers stack inside the x2 cap. Levels and streaks are counted in the simulated player of
  `tests/unit/economy-sim.test.ts`, so the curve's band (±25 %) is checked with them on.
- Passive income is capped below 0.5 RM a minute in total, earns only while playing, and has wear.
- E8's balance pass reports every new kind's rate, as the plan already requires for every kind.

## 3. Ranked top 6, and where each goes in E1–E10

| Rank | Idea | Why | Slot | Needs first |
|---|---|---|---|---|
| 1 | **Airport runs** (1 arrivals queue + 2 deadline transfers) | The biggest new place on the map and the most Kuching-specific "arrive in the city" job. It uses the S2 kerb roads that scenario G already drives, and the round trip pays about the taxi rate without a windfall. | **New E11 "Airport and Kuching Sentral"**, after E5 (it needs a hired or owned car with a boot, and the dealer's taxi) | the merge (point 0.1); S3c for the airport to look like one (the logic works on S2's kerbs) |
| 2 | **Kuching Sentral arrivals and bus parcels** (3) | It shares the board and queue with 1, adds taman homes as destinations and a dawn rhythm, and the parcel counter is a natural courier source. | **E11**, with 1 | the merge; Sentral is generated city today, which is enough |
| 3 | **E-hail hot spots: downpour bus stops and mall closing** (4, 5) | The cheapest way to make the weather and the clock pay, and it gives the plan's "rain, go out and drive" a place to go. | **Fold into E3** (rides and surge) | nothing for the old town (37 stops, 19 malls); the merge for the south's 16 malls; S3a/b for The Spring and Vivacity entrances |
| 4 | **Skill levels and streaks** (6) | Every job gets a reason to drive cleanly, for a few numbers in the save; it is how the curve's rate rises. | **Fold into E3**, beside the star rating | nothing |
| 5 | **Festival and event jobs, with the durian season** (11, 12) | The icons' calendar already knows 36 real events and 90 event days in 2026; the job list should know them too. | **New E12 "The city's calendar"**, after E7, because it reuses E7's "keep traffic off these edges" for closures; durians in E12 on top of E4's cargo | the merge (the calendar is not on `night/economy-1`) |
| 6 | **Regular customers and contracts** (9) | A routine and a sense of being known, at almost no balance risk. It gives the game day (E5's rent clock) a second use. | **New E13 "Regulars"**, after E6 (it uses the courier and pharmacy and office sites) | E5's game-day counter |

**Near misses:** the food-court stack (7) and the tapau runner (8) are both S and both fit E6's several-stop courier
engine. Fold them into E6 if it runs with time to spare. Rental income (14) folds into E8's balance pass once E5's owned
vehicles exist. Shared rides (10), the wedding shoot (13) and the night-market pitch (15) stay "maybe".

**Proposed order** (existing milestones unchanged, new ones slotted): merge → E1 → E2 → E3 (+ hot spots, levels) → E4 → E5
→ **E11** → E6 (+ stack, runner if time) → **E13** → E7 → **E12** → E8 (+ rental, balance with everything) → E9 → E10.
The cut line of the plan moves: E0–E5 + E11 is "the economy on the whole map"; E6 onwards can move or drop one at a time.

## 4. Open questions for the owner

1. **Merge before E1?** May `night/economy-1` take the perf-south line (P0–P3, night 3, icons, S2, then S3) before E1
   starts? Without it, no south or festival idea can be built, and E1's `services.json` would be made twice. The default
   I would suggest: yes, after S3 is DONE, as one merge commit.
2. **The clock.** Keep 45 s a game hour by day and use real-second timers for flights, buses and deadlines (this doc's
   default)? Or slow the clock (for example 120 s a game hour) so that "the flight lands at 14:20" can be literal? Slowing
   it changes rent, road tax and the plan's per-game-day prices.
3. **Names on boards.** May a flight or a bus say where it comes from ("a flight from Kuala Lumpur", "the bus from
   Sibu")? Those are place names, not businesses. Or keep it to "a flight" and "a long-distance bus"? Airline and bus
   company names stay out under the no-business-names rule.
4. **The long-trip taper** (above 5 km at two thirds of the per-km rate, for every kind), and `earn-rate.ts` measuring at
   road-class speeds: agreed?
5. **Passive income.** The plan bans "loans or investments". Is renting out an owned vehicle (14) allowed? Is a
   night-market pitch (15) allowed, or is it an investment?
6. **Event dates.** Events follow the real date (the icons' rule), so most days have none (90 event days in 2026). Is that
   right? Or may a player choose a festival day in the settings (as `?date=` does for testing)?
7. **Rain surge.** Cap short bus-stop rides at x1.4 (not the plan's x1.6) to stay under the 1.5x rule. Agreed? Or keep x1.6
   for all rides and accept that rain is the best time to work?

## Summary: the top 6

1. **Airport runs**: a taxi queue at the Arrival Hall with fixed zone fares, and deadline drops at the Departure Hall (plus
   the sunset cruise and the fountain show). About RM 1.96 a minute for the round trip, the taxi rate. New E11.
2. **Kuching Sentral**: bursts of bus passengers to taman homes on the meter, a dawn bonus, and bus-company parcel counters
   as a courier source. About RM 2.24 a minute for a fare from the station. In E11.
3. **E-hail hot spots**: people at the 55 mapped bus stops in a downpour, and mall closing bursts at 22:00. RM 2.70 a
   minute in short bursts. Into E3.
4. **Skill levels and streaks**: +4 % a level per job kind up to +20 %, and a streak tip. Inside the existing curve. Into E3.
5. **The city's calendar**: event surges, closures and Food Fair deliveries from the icons' 36 real events (90 event days in
   2026), and durian runs that hotels refuse. New E12, after E7.
6. **Regulars and contracts**: places that ask for you each game day for five days, with a retainer. Small money, real
   routine. New E13, after E6.

Two decisions come before any of it: merge the south and the calendar into the economy branch, and agree that deadlines
run in real seconds because the game clock is too fast for appointments.
