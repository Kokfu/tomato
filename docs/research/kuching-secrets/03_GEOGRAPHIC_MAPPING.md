# 03 · Geographic mapping

## 1. The playable map today

| Line | `DATA_BBOX` | Chunks | State |
|---|---|---|---|
| `night/city-realism-2` (this checkout, `2037aba`) | 1.535-1.580 N, 110.315-110.380 E (`src/world/config.ts:15`) | 513 (6.9 × 4.9 km) | Main line |
| *perf-south* (`claude/perf-south-merge2-3c1148`, `b3edccc`) | **1.476**-**1.584** N, 110.315-110.380 E | 1,242 | S2 done 2026-11-29; **not merged**; S3a-c (The Spring, Vivacity, Saradise, airport) and S4 chained to run |

The origin (1.5585 N, 110.3445 E) stays the same on both lines, so lat/lon converts with `geoToWorld` either way.

**Hero districts** (hand-built to the Jalan China standard, `m5` flag):
- Main Bazaar and the Waterfront promenade.
- Carpenter Street / Jalan China (V5).
- India Street and Jalan Gambier.
- Plaza Merdeka and the Old Courthouse.
- Jalan Padungan with the Cat Column and the Great Cat.
- The City Mosque.
- The floating mosque.

**Landmark models:** Darul Hana Bridge, DUN, Fort Margherita, Astana, Tua Pek Kong, Borneo Cultures Museum, Square
Tower, Old Courthouse, the bronze crocodiles, and the Satok suspension bridge cables (`roads`).

**Everything else** is generic OSM / Overture geometry.

## 2. Coverage of the 79 candidates

"Hero district" means detailed geometry already exists around the place. "Generic area" means its roads and buildings
exist with a generic look. "S2 branch only" means it is built on *perf-south* and available once the owner merges it.
"Outside" means it needs map growth that no plan covers today.

| Coverage | Count | Candidates |
|---|---|---|
| Yes: hero district | 23 | KS-02, KS-07, KS-08, KS-10, KS-25, KS-34, KS-35, KS-36, KS-44, KS-46, KS-47, KS-48, KS-49, KS-52, KS-54, KS-63, KS-65, KS-66, KS-69, KS-70, KS-71, KS-76, KS-77 |
| Yes: generic area | 22 | KS-12, KS-16, KS-17, KS-18, KS-20, KS-21, KS-22, KS-23, KS-24, KS-28, KS-29, KS-30, KS-31, KS-32, KS-33, KS-42, KS-45, KS-55, KS-57, KS-59, KS-60, KS-64 |
| S2 branch only | 5 | KS-01, KS-09, KS-11, KS-14, KS-43 |
| No (outside) | 11 | KS-04, KS-05, KS-13, KS-15, KS-26, KS-27, KS-41, KS-50, KS-51, KS-61, KS-79 |
| n/a (no fixed place) | 16 | KS-03, KS-06, KS-37, KS-38, KS-39, KS-40, KS-53, KS-58, KS-62, KS-67, KS-68, KS-72, KS-73, KS-74, KS-75, KS-78 |
| Site gone | 2 | KS-19, KS-56 |

## 3. Clusters

| Cluster | Candidates | Note |
|---|---|---|
| **Waterfront / Darul Hana / Jalan Gambier** (hero) | KS-02, KS-07, KS-25, KS-34, KS-35, KS-46, KS-47, KS-49, KS-52, KS-69, KS-77 | The densest cluster. Chunk `0_-1` is the heavy one (07 §5) |
| **Jalan Market / Electra House / Open Air Market** (generic, beside the India Street hero) | KS-12, KS-20, KS-22, KS-24, KS-55, KS-59 | Five lost-Kuching items within 150 m: a natural "Lost Kuching" walk |
| **Old Courthouse / Padang Merdeka** (hero) | KS-48, KS-54 | |
| **Carpenter / Temple / Wayang Street** (V5 hero + generic east) | KS-18, KS-19, KS-28, KS-31, KS-32, KS-44, KS-60, KS-65, KS-71 | Hong San Si is not modelled |
| **Padungan** (hero) | KS-08, KS-10, KS-36, KS-45 (approach), KS-30 (Ban Hock, one block south) | The "Cat City" core |
| **Satok** (generic) | KS-16, KS-17, KS-29, KS-64 | The rebuilt bridge exists |
| **Petra Jaya** (generic) | KS-42; KS-11 and KS-79 just north (S2 / outside) | |
| **3rd Mile / Kenyalang / Saradise** (S2) | KS-01, KS-09, KS-14, KS-43 | After the merge |
| **Outside** | KS-04 Matang (1.2 km W), KS-13 Bintawa (0.7 km E), KS-79 Cat Museum (0.3 km N of S2), KS-05 Samarahan, KS-15/KS-50 Serian, KS-26/27/61 Santubong, KS-41 Mile 15, KS-51 Pending | |

## 4. Map expansion each candidate would need

| Expansion | Candidates | Is it in a plan? |
|---|---|---|
| Merge *perf-south* (S2: south to 1.476 N, north to 1.584 N) | KS-01, KS-09, KS-11, KS-14 (part), KS-43 | Built; the merge is the owner's call |
| S3b Saradise | KS-14 (Saradise cats) | Yes (PLAN_SOUTH S3b) |
| East to about 110.39 E | KS-13 Bintawa; probably KS-51 Pending | **No** |
| West to about 110.30 E | KS-04 Bulatan Matang (way 54244412, 110.30409 E) | **No** |
| North to about 1.59 N | KS-79 Cat Museum (1.58668 N) | **No** |
| Regional (Samarahan, Serian, Santubong) | KS-05, KS-15, KS-50, KS-26, KS-27, KS-61, KS-41 | **No** |

`docs/DEVELOPMENT_ROADMAP.md` already suggests a wider box of 1.48-1.62 N, 110.28-110.44 E. That box would take in
Matang, Bintawa, Pending and the Cat Museum. It is a suggestion in that file, not an approved plan.

## 5. Location uncertainties

- **Positions taken from blogs, not OSM:** KS-47 (Kucing Kucing), KS-49 (relief wall), KS-22 (tower; consistent with
  OSM nodes), KS-44 (Street Art Cities pin, which disagrees with The Star's "Jalan Wawasan").
- **Matches inferred from names:** KS-09 (Roxy Hotel Kuching node ↔ the kangaroo hotel); KS-18 (PELITA Car Park
  Complex ↔ Medan Pelita); KS-42 (Bulatan Datuk Patinggi Abang Haji Abdillah ↔ the jubilee monument).
- **No position found:** KS-01 (which corner), KS-02, KS-10 (which tree), KS-13 (roundabout unnamed; police-station
  anchor), KS-14 (each cat), KS-19, KS-25 (footprint), KS-27, KS-32 (stall spot), KS-33 (Jalan Nanas or Jalan Rubber),
  KS-35 (exact jets), KS-51, KS-52.
- **Stale OSM data:** the orangutan mural nodes 3670584385 / 3670584386 still map removed art. Node 12778741083 is
  not the crocodiles (memory: icons round 3).
- **Google Maps / Street View must not be used to fix any of these**: eyes-only. Use OSM, Mapillary (CC BY-SA, credit)
  or a site visit.

## 6. Every candidate's location

| ID | Candidate | Neighbourhood | Lat | Lon | Coordinate source / OSM | Coverage | Geometry today |
|---|---|---|---|---|---|---|---|
| KS-01 | Roadside costumed hero at the 3rd Mile roundabout | 3rd Mile (Batu 3) | 1.52132 | 110.33713 | OSM Overpass 2026-11-29 (roundabout, not the performer); way/68194492 (roundabout ring) | S2 branch only | Roundabout ring and approaches exist on the perf-south S2 branch only (generic roads, no hero dressing). A 2026 Sarawak Tribune quote mentions an underpass at 3rd Mile, so check the S2 geometry against today's layout. |
| KS-02 | Costumed photo performers at the Waterfront (2018 report) | Waterfront | null | null | null | Yes: hero district | The Waterfront promenade is a hand-built hero place (m5 promenade kit). |
| KS-03 | Other roadside superheroes (Batman, Ultraman and others) | null | null | null | null | n/a (no fixed place) | No fixed place. |
| KS-04 | The "infamous" Matang roundabout | Matang | 1.5723 | 110.30409 | OSM Overpass 2026-11-29; way/54244412 "Bulatan Matang" | No (outside) | About 1.2 km west of the map edge (110.315 E). Jalan Matang inside the map ends at the edge. |
| KS-05 | "Jemarahan": the Kuching-Samarahan jam | Tabuan / Samarahan | null | null | OSM Overpass 2026-11-29; ways 237478858.. "Kuching / Samarahan / Asajaya Expressway" (roundabouts at about 1.457-1.493 N, 110.440-110.488 E) | No (outside) | Entirely outside both bboxes (east of 110.38 E). |
| KS-06 | Lowered car stuck on a speed bump | null | null | null | null | n/a (no fixed place) | Any mapped car-park entrance; the game has no speed bumps. |
| KS-07 | Real crocodiles at the Waterfront and the floating mosque | Waterfront | 1.56101 | 110.34345 | Project OSM snapshot (floating-mosque centroid as anchor); way/568501301 (floating mosque, used as anchor); terrace TERRACE in src/world/icons/places.ts | Yes: hero district | River, terrace and floating mosque all exist. The water is a flat plane at y = 0 with shader-only waves; collision.inWater(x, z) gives the river test. |
| KS-08 | The "angry" Great Cat of Padungan and its repaint | Padungan | 1.55352 | 110.35869 | Project OSM snapshot; node/4332185093 | Yes: hero district | ALREADY IN GAME: the Great Cat (src/world/landmarks/padungan.ts) with blue eyes under the icons flag (EYE_BLUE) and the old eyes with ?icons=0. |
| KS-09 | The bronze kangaroo at the Roxy Hotel, 3rd Mile | 3rd Mile | 1.52157 | 110.33563 | Nominatim via research agent; node/12167746280 "Roxy Hotel Kuching" (matching it to the kangaroo hotel is LIKELY, not stated) | S2 branch only | Inside the S2 bbox (perf-south line), about 100 m from Bulatan Batu Tiga; generic buildings. |
| KS-10 | The giant black-and-white climbing cat opposite the Great Cat | Padungan | null | null | null | Yes: hero district | Padungan is a hero place; street trees exist (VegetationBuilder). |
| KS-11 | "Eco Mao" glow-in-the-dark cat mural, ECO Mall Petra Jaya | Petra Jaya / Semariang | 1.58243 | 110.33096 | OSM; way/353432619 "ECO Mall Petra Jaya" | S2 branch only | The mall is 250 m north of this branch's north edge (1.580) and inside the S2 bbox (north 1.584); generic building. |
| KS-12 | Ernest Zacharevic's orangutan murals, Jalan Power (2014-2022) | Jalan Power / Gambier | 1.55976 | 110.3426 | Project OSM snapshot; node/3670584385, node/3670584386 (stale: map the removed art) | Yes: generic area | The wall is inside the map, beside generic buildings near Electra House. |
| KS-13 | The kotak fishing boat on the Bintawa roundabout | Bintawa | null | null | OSM; Anchor: node/12260707752 "Balai Polis Bintawa" 1.56662, 110.38647 (the roundabout itself is unnamed) | No (outside) | About 0.7 km east of the map edge (110.38 E) on both branches. |
| KS-14 | The "Lucky Kuching" painted cat trail | Saradise / Kuching South | null | null | OSM; MBKS HQ way/129257603 (1.54883, 110.36390) is an anchor only | S2 branch only | MBKS office is inside this branch's map; Saradise (planned S3b) and Hui Sing are S2-only. |
| KS-15 | The "shocked" water buffalo of Serian | Serian | null | null | OSM; Anchor: node/11365480041 "AmBank Serian" 1.16704, 110.56610 | No (outside) | About 45 km south-east of the map; not in any plan. |
| KS-16 | The old Satok Sunday market | Satok | null | null | Project OSM snapshot; New site way/235781083 Medan Niaga Satok (1.55502, 110.32163); OSM node/5168368221 "Sunday market (Satok Market)" 1.55483, 110.32222 | Yes: generic area | Jalan Satok and Medan Niaga Satok are inside the map (generic). |
| KS-17 | Satok Suspension Bridge: the 1926 original and the 2021 rebuild | Satok | 1.5553 | 110.3239 | Wikipedia infobox (1°33'19"N 110°19'26"E); no OSM object matched, an exception to the OSM-first rule | Yes: generic area | ALREADY IN GAME: the rebuilt bridge with suspension cables (N2-M2 `roads` flag). |
| KS-18 | Star Cineplex at Medan Pelita | Chinatown (Wayang Street) | 1.55679 | 110.34816 | OSM; way/233691104 "PELITA Car Park Complex" (match to Medan Pelita is LIKELY by inference) | Yes: generic area | Car park building exists as a generic OSM building. |
| KS-19 | The Rex Cinema | Chinatown | null | null | null | Site gone | Site probably under the car park (KS-18). |
| KS-20 | Cathay Cinema and Lorong Cathay | Jalan Market / Khoo Hun Yeang | 1.55882 | 110.34224 | Project OSM snapshot; way/1297589085 "Lorong Cathay" | Yes: generic area | Lane and the retail units along it exist as generic OSM buildings. |
| KS-21 | Kenyalang Theatre, Kenyalang Park | Kenyalang Park | null | null | OSM; Anchor: way/272516866 Kenyalang Shopping Centre (1.53797, 110.36233) | Yes: generic area | Kenyalang Park is at the south edge of this branch's map (generic). |
| KS-22 | Electra House, the Open Air Market and the old fire-station watchtower | Jalan Market | 1.55907 | 110.34246 | OSM + penang-traveltips; Electra House way/233689192; Open Air Market Food Court node/4971806383; tower 1.55907, 110.34246 (blog, consistent with OSM) | Yes: generic area | Electra House and the food centre are generic OSM buildings; the tower is not modelled. |
| KS-23 | Wisma Saberkas, the 1985 computer mall | Jalan Tun Abang Haji Openg | 1.53694 | 110.34011 | Project OSM snapshot; way/102409318 | Yes: generic area | Generic tower at the south edge of this branch's map. |
| KS-24 | The Saujana bus terminal | Jalan Market | 1.55811 | 110.34187 | Project OSM snapshot; node/4428414689 bus station; way/233166665 car park | Yes: generic area | Generic car-park building exists. |
| KS-25 | The Gambier Street riverside wet market | Jalan Gambier | null | null | Project OSM snapshot; Jalan Gambier way/217916874 (centre 1.56026, 110.34391) | Yes: hero district | Jalan Gambier is part of the India Street / Gambier hero place; the site is now promenade. |
| KS-26 | Puteri Santubong and Puteri Sejinjang | Santubong | 1.733 | 110.333 | Wikipedia (degree-minute precision only) | No (outside) | Far outside; at most a horizon silhouette from riverside viewpoints (sightline not verified). |
| KS-27 | Batu Buaya (the Crocodile Stone), Santubong | Santubong | null | null | null | No (outside) | Far outside. |
| KS-28 | TAKUT haunted-house attraction, former Singgahsana Lodge | Temple Street | 1.55712 | 110.34841 | Project OSM snapshot; node/2445202362 "Singgahsana Lodge" | Yes: generic area | Generic building near the Carpenter Street hero section. |
| KS-29 | "Janet", the woman in red near Satok | Satok | 1.5553 | 110.3239 | Bridge coordinate (Wikipedia) | Yes: generic area | Satok and the rebuilt bridge are in the map. |
| KS-30 | Choon Hui Cafe: Bourdain's "Yessssssss" laksa | Ban Hock / Padungan | 1.553 | 110.35453 | Project OSM snapshot; node/4455858989 (node/11296571790 looks like a duplicate) | Yes: generic area | Generic shophouse one block south of the Padungan hero place. |
| KS-31 | Ceylonese Restaurant's cheese naan | Green Hill / Temple Street | 1.55629 | 110.34877 | Project OSM snapshot; node/6151742887 | Yes: generic area | Generic building near the Carpenter Street hero section. |
| KS-32 | Ice kantong at Wayang Street (Ah Yong ABC) | Wayang Street | null | null | Earlier report; Anchor: Hong San Si way/269780570 (1.55751, 110.34775) | Yes: generic area | Wayang Street is generic; Hong San Si is not modelled. |
| KS-33 | Old Rex cucur udang (prawn fritters) | Jalan Nanas | null | null | null | Yes: generic area | Jalan Nanas is in the map (generic). |
| KS-34 | Penambang (tambang) river boats, now partly electric | Waterfront | 1.56231 | 110.34612 | OSM (earlier report); Pangkalan Sapi node/8374126473 (one of nine mapped ferry_terminal jetties) | Yes: hero district | ALREADY IN GAME as moored static props (boat() in src/world/district/Dressing.ts), district chunks only. |
| KS-35 | Darul Hana Musical Fountain | Waterfront | 1.56097 | 110.34703 | Project OSM snapshot; node/6874457285 "Water and Lightshow" | Yes: hero district | The river and bridge exist. calendar.ts has showOn/showStarts data with no runtime caller. |
| KS-36 | The Great Cat's festival wardrobe rows | Padungan | 1.55352 | 110.35869 | Project OSM snapshot; node/4332185093 | Yes: hero district | ALREADY IN GAME: outfits by date (padungan.ts dress(), calendar.ts OUTFIT_WINDOWS). |
| KS-37 | The traffic police station's stray cat | null | null | null | null | n/a (no fixed place) | Station not located. |
| KS-38 | The Christmas-light car | Batu Kawa | null | null | null | n/a (no fixed place) | Any road (ambient traffic). |
| KS-39 | The dog that queued for nasi lemak | null | null | null | null | n/a (no fixed place) | - |
| KS-40 | The gibberish-"Cantonese" delivery rider | null | null | null | null | n/a (no fixed place) | - |
| KS-41 | The Mile 15 Kuching-Serian roundabout | Mile 15 | null | null | null | No (outside) | Far south of the S2 bbox. |
| KS-42 | The golden-jubilee hands-and-hornbill monument | Petra Jaya | 1.57164 | 110.35128 | OSM Overpass 2026-11-29; way/129145455 (roundabout); anchor Wisma Bapa Malaysia way/129257627 | Yes: generic area | The roundabout is inside this branch's map; the island exists as an `rbi` polygon under the `roads` flag. |
| KS-43 | The Kenyalang Interchange hornbill | Kenyalang | 1.50389 | 110.34817 | Earlier report (OSM); way/1323740326 | S2 branch only | Inside the S2 bbox only. |
| KS-44 | "I Love Kuching" girl-with-ginger-cat mural | Old town | 1.55755 | 110.3456 | Street Art Cities pin (unverified) | Yes: hero district | The pin falls in or beside the Jalan China / Carpenter (V5) hero section; check the wall. |
| KS-45 | The DBKU Cat Family fountain | Padungan approach | 1.55774 | 110.35263 | Project OSM snapshot; node/3592612107 "Cat Statue" | Yes: generic area | Inside the map between the Waterfront and Padungan hero places; not modelled. |
| KS-46 | The Robo-Cats (scrap-metal cats) | Jalan Gambier | 1.56023 | 110.34254 | Project OSM snapshot; node/4227733032 | Yes: hero district | Beside the Jalan Gambier hero street. |
| KS-47 | The Kucing Kucing bronze cats | Waterfront east | 1.55771 | 110.34936 | Blog (360tour), not OSM | Yes: hero district | Waterfront promenade (hero). |
| KS-48 | The Brooke Memorial (Kilometre Zero) | Old Courthouse | 1.55997 | 110.34517 | Project OSM snapshot; node/2415167359 | Yes: hero district | Next to the Old Courthouse hero model. |
| KS-49 | The mouse-deer and crocodile relief wall | Waterfront | 1.56048 | 110.34494 | Blog (360tour); DBKU toilet node/5157079925 | Yes: hero district | Waterfront promenade. |
| KS-50 | Serian's Guinness-record durian | Serian | 1.17432 | 110.56584 | OSM; way/1225566716 "Durian Statue of Serian" | No (outside) | Far outside. |
| KS-51 | Pending Point WWII liberation monument (2025) | Pending | null | null | null | No (outside) | Pending Point is not located; probably at or beyond the east edge. |
| KS-52 | The Dock Lane waterfront-history mural (2026) | Main Bazaar | null | null | null | Yes: hero district | Dock Lane runs off Main Bazaar (hero). |
| KS-53 | Cat-motif manhole covers | null | null | null | null | n/a (no fixed place) | - |
| KS-54 | The Aurora Hotel and Kuching Plaza (Padang corner) | Padang Merdeka | 1.5563 | 110.34398 | Project OSM snapshot; Merdeka Palace way/237064138; Plaza Aurora way/234237204 | Yes: hero district | Next to the Plaza Merdeka hero place. |
| KS-55 | The forgotten railway: ghost rails at Jalan Market | Jalan Market / Brooke Dockyard | 1.55966 | 110.34108 | OSM (Brooke Dockyard as anchor); Brooke Dockyard way/1295417435 (anchor; the remnant position is not yet fixed) | Yes: generic area | Jalan Market and Brooke Dockyard are inside the map (generic). |
| KS-56 | The Sylvia Cinema (1934) | null | null | null | null | Site gone | - |
| KS-57 | Ting & Ting supermarket (1957-2019) | Tabuan | null | null | null | Yes: generic area | Jalan Tabuan is in the map (generic). |
| KS-58 | Old Kuching bus liveries | null | null | null | null | n/a (no fixed place) | - |
| KS-59 | All Joy Bakery's last-day queue (30 Apr 2025) | Jalan Market | 1.55903 | 110.34222 | Project OSM snapshot; node/12022234507 "All Joy Bakery" | Yes: generic area | Generic shophouse. |
| KS-60 | The boy deity at the Hong San Si fountain | Wayang Street | 1.55751 | 110.34775 | Earlier report; Hong San Si way/269780570 | Yes: generic area | Hong San Si is not modelled (generic). |
| KS-61 | The Sungai Jaong carved boulders, Santubong | Santubong | null | null | null | No (outside) | Far outside. |
| KS-62 | The ice-cream man's bell (1950s street hawkers) | Old town | null | null | null | n/a (no fixed place) | - |
| KS-63 | The putu mayang motorbike seller | India Street / Gambier | null | null | null | Yes: hero district | India Street / Gambier hero place; kapcai traffic exists. |
| KS-64 | The Satok weekend market (Medan Niaga Satok) | Satok | 1.55502 | 110.32163 | Project OSM snapshot; way/235781083 | Yes: generic area | Marketplace polygon in the map (generic halls). |
| KS-65 | Hungry Ghost month roadside offerings | Carpenter Street | null | null | null | Yes: hero district | Carpenter Street hero; the calendar has `hungry-ghost-month` and `qiang-gu` events (no runtime consumer). |
| KS-66 | Ramadan bazaar at dusk | India Street / Plaza Merdeka | null | null | null | Yes: hero district | India Street and Plaza Merdeka are hero places. |
| KS-67 | Teh C peng special and the kopitiam vocabulary | null | null | null | null | n/a (no fixed place) | - |
| KS-68 | Sarawak Malay words in short barks | null | null | null | null | n/a (no fixed place) | - |
| KS-69 | Gula apong ice cream | Waterfront | null | null | null | Yes: hero district | Waterfront promenade. |
| KS-70 | Kek lapis shops | Main Bazaar / Petra Jaya | null | null | OSM; Bakeries node/5501267421, node/4977026921 (earlier report) | Yes: hero district | Main Bazaar hero rows. |
| KS-71 | Red lanterns before Chinese New Year | Old town | null | null | null | Yes: hero district | Lantern geometry exists in the V5 kit (src/v5/*); calendar.ts has `red-lanterns` with no runtime consumer. |
| KS-72 | Swiftlet houses in old shophouses | null | null | null | null | n/a (no fixed place) | - |
| KS-73 | Kuching taxi colours | null | null | null | null | n/a (no fixed place) | Taxis exist in traffic and as parked vehicles (m7). |
| KS-74 | The viral kolo mee stall helper (2025) | null | null | null | null | n/a (no fixed place) | - |
| KS-75 | The sign-climbing TikTok trend (2025) | null | null | null | null | n/a (no fixed place) | - |
| KS-76 | The elderly man at the Padungan traffic light (2025) | Padungan | null | null | null | Yes: hero district | - |
| KS-77 | The "giant banana" tourists on the Waterfront (2022) | Waterfront | null | null | null | Yes: hero district | - |
| KS-78 | The Krokop wooden-house and Santubong resort ghosts | null | null | null | null | n/a (no fixed place) | - |
| KS-79 | The Cat Museum's cat-mouth entrance | Petra Jaya | 1.58668 | 110.33403 | Nominatim via research agent; node/1184975272 "Muzium Kucing" | No (outside) | About 300 m north of the S2 north edge (1.584). |
