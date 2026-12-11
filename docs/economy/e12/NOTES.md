# E12 notes: the city's calendar (events, durian runs)

Branch `claude/econ-e12-calendar-f5393a` (worktree `econ-e12-calendar-f5393a`), from `night/city-realism-2` at
`23bb8a2a` (E6/E7 integration merged). Status: **DONE**, in two commits as the plan proposed: **E12a** `960de403`
(events), **E12b** `1bb5ee5d` (durian runs) with `d80ff9a9` (the durian spec's types), and the close-out commit
(earn-rate block, these notes, the bench, the plan rows). Local; not merged or pushed. One session (Opus 5.5). E13
(regulars) ran in parallel in another worktree; section 6 lists the files both touch.

## 1. What a player sees

**E12a, flag `events`** (on by default; off with `?econ=0` or `?events=0`)
- The day is the real date in Kuching (calendar.ts `pageCalendar`: `?date=YYYY-MM-DD` for tests; an automated browser
  uses the fixed 2026-11-28, which has no event); the hour is the game's. Each event runs at its hours every game day of
  its dates.
- When one starts, a toast: "Kuching Festival Food Fair is on: rides to and from it pay x1.25; Food Fair deliveries on
  the phone." (with "Its streets are closed: the GPS goes round." when it closes any), and after a parade, the regatta or
  the countdown: "The City Christmas Parade is over: its crowd wants rides home (Phone: E-hail rides, x1.25)."
- **Event surge.** An e-hail ride whose pick-up or drop-off is within 400 m of a running event's place (its OSM
  elements) is surged x1.25 more, multiplied with rain, the hour and the hotel/mall factor and held to the x2 cap and
  the rating's cap like every surge. The offer card says "Surge x1.25 · city event" (or "x1.5 · night, city event").
- **Closed streets.** While an event's closure is in force its streets are taken out of every route search on the drive
  graph (`RouteGraph.block`: offers, the GPS, Find the nearest; no route ends on one either) and out of the ambient
  traffic (E7's `Traffic.close('event:<id>', edges)`: vehicles on them leave, none spawns or turns onto them, those at
  their ends hold). A job in hand gets its route again when closures change.
- **Food Fair deliveries.** Within 3.5 km of the fair while it runs, the delivery list starts with two deliveries "from
  a stall, Kuching Festival Food Fair" to homes, offices, hotels, clinics and schools 0.6-4 km away (straight line), at
  x1.25 the delivery fare (the tip and the level on top as for any delivery). Card: "Food Fair x1.25 · ...".
- **Crowd rides home.** In the game hour after the Christmas parade (21:30), the Dragon Boat and Sarawak Regattas'
  racing days (18:00) and the New Year countdown (02:00), within 3.5 km, the ride list starts with two rides "from the
  crowd" to homes (blocks of flats, terrace houses), with the event surge. Card: "Crowd going home · ...".
- No new job kind, phone row or save field: Food Fair deliveries are deliveries, crowd rides are rides (a saved job keeps
  its `event` id). The Jobs screen keeps its seven rows.

**E12b, flag `durian`** (on by default; off with `?econ=0` or `?durian=0`)
- In durian season (1 November to 31 December, the calendar's `durian-season`) the cargo list (E4b) ends with one more
  offer: a **durian load** of 3 units from a fruit seller or a mapped market within 3 km, to a home (a block of flats,
  terrace houses) or a restaurant 0.6-4 km away. **Never to a hotel.** Card: "Durian season · bruises: every knock
  costs pay · Load 3 units · ..."; booking toast "Cargo booked: 3 units of durians. Load it at a fruit seller, Jalan
  Padungan."
- Priced and carried as every cargo run (RM 6 + 3.50 a km + RM 2 a unit, no dawn rate; the load in the bed, the pickup
  heavier) and it bruises as every load does: a knock costs it `cargo.knock` + `perDamage` x damage of its condition, and
  the run pays its fare times the condition left (a 6 m/s knock: 76 %).
- The automated browser's date (28 Nov) is in the season, so the older E4b desktop spec runs with `?durian=0` (its
  offers are E4b's own); the touch spec is unchanged (the durian load is last).

## 2. Sources: what is checked and what is approximate

The events, dates and hours are the icons' timed-event table, `EVENTS` in `src/world/icons/calendar.ts`, built from
`research_notes/Kuching viral sights and river life/festivals_and_events.md` (each entry's confidence V / S / U / I is
there; the cited pages are Borneo Post, DayakDaily, UKAS, Malay Mail and others). E12 adds, in `src/play/events.ts`
(`EVENT_PLACES`, each entry with an `approx` line):
- **Places** from OSM elements (coordinates read from `data-src/osm` in 2026-12): the Food Fair on the MBKS grounds
  (Jubilee Ground way 129257601, the Community Hall way 1299069288, DBKS way 129257603; the notes say "MBKS civic grounds
  at the far east end of Jalan Padungan"), Padang Merdeka way 1296797907, Hiang Thian Siang Ti way 1388134054, Hong San
  Si way 269780570, the Great Cat node 4332185093, Tun Jugah way 234240273, the Square Tower way 817868530, the Astana
  way 353344429, and four points along the Waterfront. Jobs start from each place's first point, the one nearest a road
  (the Community Hall on Jalan Padungan for the fair: Jubilee Ground's middle is 180 m from one).
- **Closed streets** are the calendar's `closes` names matched to drive-graph road names, only inside a circle round the
  event (its footprint), so a long road is closed only near it.
  - **Checked (V):** the New Year countdown, 16:00-02:00: Jalan Main Bazaar, Jalan Market, Lebuh Jawa, Jalan Gambier
    (Borneo Post, 27 Dec 2025, for the 2026 countdown). The Christmas parade's loop (Jalan Padungan, Jalan Tunku Abdul
    Rahman, Lebuh Temple, Lebuh Wayang, Jalan Tabuan, Jalan Ban Hock) and "traffic affected 7-9 pm" (Borneo Post, 4
    Dec 2025). Jalan Carpenter for the Siang Ti procession; Wayang Street for Seng Ong Kong; Jalan Gambier for the
    regatta tents; the Kuan Ti Kong route's mapped streets (Borneo Post, 2 Aug 2026).
  - **Approximate:** the 2026 Christmas parade date (5 Dec, the first Saturday, inferred from 2025) and its footprint
    (1 km round its middle, so Jalan Padungan east of the MBKS grounds and Jalan Tabuan far south stay open); the
    Gawai Niti Daun march route (no closure list was found: the 1.2 km from Tun Jugah to the Square Tower, 14:45-17:30);
    the Car Free Morning's roads (the exact list is not published: the roads round Padang Merdeka; its north-bank part
    has no matching mapped road); Kuan Ti Kong and Seng Ong Kong are moving processions, closed for their whole hours;
    the countdown's Jalan Wawasan and the road by Wisma Pelita are not matched; the Darul Hana Bridge is a footbridge.
  - **Not modelled:** the Food Fair publishes **no road closure** (parking overspill only), so it closes nothing. The
    Padungan CNY festival closes one side of Jalan Padungan (traffic still runs the other way). The marathon's route is
    unknown.
- **Durian season:** the calendar's `durian-season` (1 Nov-31 Dec, confidence S, "roadside trucks"). Hotels refusing
  durians is common knowledge in Malaysia, not sourced here (as the plan's idea 12 says).
- **Fruit sellers:** `src/play/fruitSellers.json`, 8 places, from `tools/generate-world/build-fruit.ts`: OpenStreetMap
  `shop=greengrocer` (3) and Overture Maps `farmers_market` at confidence 0.75 or more (6), de-duplicated and kept near
  an open public road as services.json's places are; position and street only, never a name. **Approximate:** they come
  from the main checkout's `data-src`, which is the older extract (north of 1.535 N), so the south has no fruit seller;
  services.json's 5 mapped markets are sources too. Rebuild with `node tools/generate-world/build-fruit.ts` once the
  south's `data-src` is at hand.

## 3. How it works (code)

- `src/play/events.ts` (pure): `EVENT_PLACES`; `runningEvents` / `closingEvents` / `crowdEvents(date, hour)` (an event
  that runs past midnight counts on the next date too, as calendar.ts `activeEvents` does); `eventAt` / `toOrFrom`;
  `closureEdges(graph, place)`; `eventOffers('delivery' | 'ride', ...)`.
- `src/play/eventsDesk.ts`: once a second, the events of the page's date at the game hour; when the closures change it
  blocks and unblocks them on every drive graph it is given (the game's, the traffic's: `loadRouteGraph` caches by URL,
  so the GPS's is the game's) and closes and opens them for the traffic, then asks Play to route a job in hand again.
- `src/ui/Router.ts`: `block(id, edges)` / `unblock(id)` / `isBlocked(e)` / `blockedIds`. A per-edge counter, null
  with no closure (the search is then exactly as before). The A* skips blocked edges and a route never ends on one; it
  may start on one (the player standing on a closed street drives off it).
- `src/play/rides.ts`: `SurgeAt.event` and `surgeOffer(..., event)`: `events.factor` in the product, why `event`
  ("city event"), inside the same caps.
- `src/play/durian.ts` (pure): `durianSeason(date)`, `fruitSellers()`, `durianOffer(...)` (drops filtered to
  `DURIAN_TO`: flats, terrace, food).
- `economy.json`: `events` (factor 1.25, placeM 400, reachM 3500, crowdHours 1, fairOffers 2, crowdOffers 2, tripMin
  600, tripMax 4000, tries 4) and `durian` (units 3, nearM 3000, tripMin 600, tripMax 4000), checked by economy.ts.
- `missions.ts`: `Offer.event` and `Offer.durian`, kept by `readJob`; a saved job may start at a `fruit` place.

**A limit:** a start or a destination whose only way out is a closed street has no route while the closure lasts. Offers
are then simply not made there (their road check fails); a GPS route from such a spot says "No road route from here
yet" until it opens. A fallback that lets a route leave through a closed street was not built (it would put closed
streets back into routes).

## 4. Tests

- Unit: `tests/unit/econ-e12a-events.test.ts` (12) and `econ-e12b-durian.test.ts` (6): the table against the calendar
  and the drive graph, the hours (the Food Fair, the countdown past midnight, the parade's closure hours, the crowds),
  nothing on the automated date at any hour, the surge inside the x2 and rating caps, the closures in no route (and the
  same routes after unblocking), the desk with the traffic and two graphs, the Food Fair's and the crowd's offers, the
  saved jobs; the season, the sellers, the durian offer, 300 offers from all over the map with hotels among the places
  and none to a hotel, the knock's cost.
- e2e desktop `econ-e12a.spec.ts` (3): a Food Fair day at 19:00 (Food Fair deliveries first at x1.25, every ride to or
  from the fair surged and only those, the delivery card, a Food Fair job taken); New Year's Eve at 20:00 (the four
  streets closed for the traffic and the graph, 600 frames with no vehicle on them and no intrusion, the offers' routes
  and the GPS route free of them, all open again at noon); the automated date (the same delivery, ride and taxi offers
  as with `?events=0`). `econ-e12b.spec.ts` (2): twelve draws, the durian load last, never to a hotel, priced as cargo;
  one carried, knocked once, paid fare x 76 %; out of season and `?durian=0`, none.
- e2e touch (mobile-390/360): `econ-e12a-touch.spec.ts` (Jobs at seven rows or fewer, fitting, none squeezed; the Food
  Fair delivery card fits and is taken by a tap; nothing overlaps the HUD) and `econ-e12b-touch.spec.ts` (the durian card
  last, fitting, taken by a tap, delivered whole for its whole fare).
- Pinned lists updated: `economy.test.ts`'s section list. No job kind was added, so the e3b/e4a/e4b/e11b job-kind pins
  are unchanged. `econ-e4b.spec.ts` opens with `?hotspots=0&durian=0`: the automated date is in durian season, and
  its pinned cargo draws assume the E4b offer list without the durian load.

REGRESSION_AND_BENCH

## 6. For the merge with E13

Files both milestones touch (E12's changes are additive): `src/play/Play.ts` (the desk's construction after the trials
desk, one line in `update`, the ride, delivery and cargo offer blocks, the offer card and booking toast text),
`src/play/missions.ts` (`Offer.event` / `durian` after `stops`, two lines in `readJob`, `'fruit'` in the saved-site
list), `src/play/economy.json` and `economy.ts` (the `events` and `durian` sections after `trials`),
`tests/unit/economy.test.ts` (the section list), `src/flags.ts` (`events`, `durian` after `trials` in ECON_SYSTEMS),
`tools/dev/earn-rate.ts` (the `calendar` block at the end), `docs/FLAGS.md` (two rows after `trials`). Not touched:
`Phone.ts`, `save2.ts`.
