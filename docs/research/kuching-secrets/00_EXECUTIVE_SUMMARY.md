# 00 · Executive summary: Kuching Secrets, "Only Locals Know"

Research, verification and planning only. **No game code, data or assets were changed; nothing is committed.**

- Checkout: `night/city-realism-2` at `2037aba`. The unmerged *perf-south* line (`claude/perf-south-merge2-3c1148`,
  `b3edccc`) was read for map coverage and phone numbers.
- Date of research: 2026-11-29.

## 1. Main findings

1. **The best Kuching secrets are already within reach, and they are behaviours more than buildings.**
   - The top of the ranking is the Great Cat's "angry eyes" story, the real crocodile cordon on the stairs beside the
     game's own bronze crocodiles (reported 26 Nov 2026), the penambang crossing, and the Satok bridge's collapse and
     return.
   - Each attaches a story or a small prop to something the game already has.
2. **Most of the brief's 35 headline items are outside today's map.** 22 of the 35 are inside it. Four more are only
   in the unmerged S2 map: the 3rd Mile hero, the kangaroo, Eco Mao and the Lucky cats. Six are outside both:
   - Matang (1.2 km west);
   - Bintawa (0.7 km east);
   - Samarahan, Serian and Santubong (far).
3. **Several brief claims did not hold up.**
   - No evidence was found for an "infamous" Matang roundabout, for "RM99 flight" adverts, or for Batman or Ultraman
     roadside performers.
   - The Zacharevic orangutans were painted over in 2022.
   - Batu Buaya is a crocodile-shaped rock, not a carving.
   - There is one kangaroo, not several.
   - The documented dangerous roundabout is Mile 15 on the Serian road (real deaths), which is not material for a comic
     challenge.
4. **Two sensitive points touch work that already shipped.**
   - The game's Gawai outfit for the Great Cat has a feathered beaded headband. In 2024 the Tun Jugah Foundation said
     Iban ceremonial headgear on the cat is taboo (KS-36). A Dayak reviewer should look at it.
   - The 2018 Waterfront "little Spider-Man" was a named seven-year-old. The game must not depict a child performer,
     and every costume must be original, not Marvel.
5. **The phone has no headroom in the old town** (A 33.0 ms by day against 33 ms; about 36 ms at night, accepted).
   Static secrets built as one merged mesh per chunk on shared materials are close to free. Encounters, stalls and
   the musical fountain each need their own gate (07).
6. **The architecture needs only three new pieces now:** a pure table, a 4 Hz proximity manager and a journal with a
   phone screen. They build on the existing icons pattern (`LandmarkManager` chunk trigger, `clockListeners`,
   `calendar.ts`). An encounter director (KS2) and stall table (KS3) come later. Achievement, seasonal and streaming
   managers are not needed (06 §6).
7. **Overlaps with existing plans.**
   - The brief's phase names E0-E7 collide with `PLAN_ECONOMY.md`'s E0-E10, so this package uses **KS0-KS7**.
   - Economy E6 (photo hunt), E7 (time trials) and E9 (tambang) overlap discovery features and should consume them
     rather than duplicate them (06 §7).

## 2. Current project readiness

| Area | Ready? | Why |
|---|---|---|
| Static props in hero districts | Yes | `Model` kit, chunk-keyed `LandmarkManager` builders, collision and vegetation hooks (icons pattern) |
| Timed and seasonal visibility | Yes | `CLOCK` / `clockListeners`, `calendar.ts` with 36 dated events (no runtime consumer yet) |
| Discovery tracking, journal | No | Nothing exists; small new module (KS1) |
| Animated performers | Partly | Skinned GLBs and the Rocketbox clip pipeline exist; walkers cannot gesture |
| Wildlife on water | Partly | Flat river, `inWater()`; no water physics needed for a surface swimmer |
| Stalls with queues | Partly | The fritter cart pattern exists; capped by 4 spare walker slots on Low |
| Historical mode | No | No era switch; few licensed photos |
| Wider map | Partly | S2 is built but not merged; east, west and north growth is not planned |
| Multiplayer | No | Out of scope |

## 3. Best implementation candidates

**Top 10** (10_TOP_10_IMPLEMENTATION_CANDIDATES.md):

1. **KS-07** Real crocodiles at the Waterfront: cordon now, swimmer later.
2. **KS-08 + KS-36** The Great Cat's angry eyes and wardrobe rows.
3. **KS-34** Penambang, now electric.
4. **KS-17** Satok Suspension Bridge, 1926 → 2004 → 2021.
5. **KS-45** The Cat Family fountain.
6. **KS-30** Choon Hui, Bourdain's "Yessssssss" laksa.
7. **KS-32** Ice kantong at Wayang Street.
8. **KS-55** The forgotten railway's ghost rails.
9. **KS-29** The red umbrella near Satok (folklore, handled gently).
10. **KS-67 + KS-68** The Kuching voice pack.

**Top 5 lowest-effort, highest-impact:**

1. **KS-08 + KS-36** Great Cat cards: no geometry.
2. **KS-07** Crocodile cordon sign: one prop on the existing terrace.
3. **KS-17** Satok bridge card: the bridge exists; a public-domain photo is available.
4. **KS-34** Penambang LED trim and card: an emissive strip on existing boats.
5. **KS-71** Red lanterns: wire the existing `red-lanterns` event to the V5 lanterns.

## 4. Major blockers

| Blocker | Affects |
|---|---|
| *perf-south* not merged (workers, S2 map) | All of KS1 (builder style); every S2 item |
| No map growth planned east, west or north | KS-04, KS-13, KS-79 |
| Living artists' permission | KS-11, KS-12, KS-44, KS-52 |
| Unverified 2026 existence | KS-10, KS-28, KS-42, KS-46, KS-47 and others (12 §2) |
| Cultural review needed | KS-36, KS-60, KS-65, KS-68, KS-26 |
| Phone night budget in the old town | KS-35 fountain, any night transparency |
| Walker slots on Low | KS-30, KS-32, KS-64, KS-66, KS-69 |
| Shared files with the economy plan | `Phone.ts`, `flags.ts` (E0); E6, E7, E9 |

## 5. Recommended next step

1. Answer the decisions in 08 §5.
2. Do a one-morning, one-evening site check (12 §8).
3. Then build **KS1** in its own worktree on the merged *perf-south* tip: the core, plus the ten static
   discoveries in 08 §3. It touches 4-6 lines of existing code.

**The smallest demonstration** is the core plus three secrets:
- the Great Cat card;
- the crocodile cordon sign and card;
- the Satok bridge card.

That is about one session's work, no new geometry beyond a sign, and essentially zero phone cost. It shows the whole
loop: walk up, toast, journal, sources.

## 6. Scoring

Weights as in the brief: recognition 25 %, map 20 %, technical 15 %, assets 10 %, mobile 10 %, gameplay 10 %,
evidence 5 %, permission 5 %. Each criterion is scored 1-5 (5 = most favourable), and the weighted score is
Σ(weight × score / 5), out of 100. Hard blockers are listed beside the score: a high score is **not** a green light
while a map, permission or historical blocker stands.

| ID | Candidate | Local recognition (25%) | Map coverage (20%) | Technical feasibility (15%) | Asset availability (10%) | Mobile suitability (10%) | Gameplay value (10%) | Evidence reliability (5%) | Permission readiness (5%) | Weighted | Hard blockers |
|---|---|---|---|---|---|---|---|---|---|---|---|
| KS-08 | The "angry" Great Cat of Padungan and its repaint | 5 | 5 | 5 | 5 | 5 | 3 | 5 | 4 | **95** | - |
| KS-68 | Sarawak Malay words in short barks | 5 | 5 | 5 | 5 | 5 | 3 | 5 | 4 | **95** | - |
| KS-17 | Satok Suspension Bridge: the 1926 original and the 2021 rebuild | 5 | 5 | 4 | 4 | 5 | 3 | 5 | 5 | **91** | HISTORICAL MODE (secondary: the historical part only) |
| KS-67 | Teh C peng special and the kopitiam vocabulary | 5 | 4 | 5 | 5 | 5 | 3 | 4 | 5 | **91** | - |
| KS-34 | Penambang (tambang) river boats, now partly electric | 5 | 5 | 3 | 4 | 4 | 5 | 5 | 5 | **90** | - |
| KS-07 | Real crocodiles at the Waterfront and the floating mosque | 5 | 5 | 3 | 3 | 4 | 5 | 5 | 5 | **88** | - |
| KS-70 | Kek lapis shops | 5 | 5 | 4 | 4 | 5 | 3 | 3 | 4 | **88** | - |
| KS-71 | Red lanterns before Chinese New Year | 5 | 5 | 4 | 5 | 4 | 2 | 4 | 5 | **88** | - |
| KS-36 | The Great Cat's festival wardrobe rows | 4 | 5 | 5 | 5 | 5 | 2 | 5 | 3 | **87** | - |
| KS-30 | Choon Hui Cafe: Bourdain's "Yessssssss" laksa | 5 | 4 | 4 | 4 | 4 | 4 | 5 | 4 | **86** | - |
| KS-31 | Ceylonese Restaurant's cheese naan | 4 | 4 | 5 | 5 | 5 | 3 | 3 | 4 | **84** | - |
| KS-48 | The Brooke Memorial (Kilometre Zero) | 3 | 5 | 5 | 5 | 5 | 2 | 5 | 5 | **84** | - |
| KS-23 | Wisma Saberkas, the 1985 computer mall | 4 | 4 | 5 | 5 | 5 | 2 | 4 | 4 | **83** | - |
| KS-45 | The DBKU Cat Family fountain | 5 | 4 | 3 | 4 | 4 | 3 | 5 | 5 | **82** | - |
| KS-59 | All Joy Bakery's last-day queue (30 Apr 2025) | 4 | 4 | 5 | 4 | 5 | 2 | 5 | 4 | **82** | - |
| KS-69 | Gula apong ice cream | 4 | 5 | 4 | 4 | 4 | 3 | 4 | 4 | **82** | - |
| KS-73 | Kuching taxi colours | 3 | 5 | 5 | 5 | 5 | 2 | 3 | 5 | **82** | - |
| KS-29 | "Janet", the woman in red near Satok | 5 | 4 | 3 | 4 | 4 | 4 | 4 | 3 | **81** | - |
| KS-32 | Ice kantong at Wayang Street (Ah Yong ABC) | 4 | 4 | 4 | 4 | 4 | 4 | 5 | 4 | **81** | - |
| KS-33 | Old Rex cucur udang (prawn fritters) | 4 | 3 | 5 | 5 | 5 | 3 | 4 | 4 | **81** | - |
| KS-22 | Electra House, the Open Air Market and the old fire-station watchtower | 4 | 4 | 4 | 4 | 4 | 3 | 5 | 5 | **80** | HISTORICAL MODE (secondary: the historical part only) |
| KS-55 | The forgotten railway: ghost rails at Jalan Market | 3 | 4 | 5 | 4 | 5 | 3 | 5 | 5 | **80** | - |
| KS-64 | The Satok weekend market (Medan Niaga Satok) | 5 | 4 | 3 | 3 | 3 | 4 | 5 | 5 | **80** | - |
| KS-65 | Hungry Ghost month roadside offerings | 4 | 5 | 4 | 4 | 4 | 2 | 4 | 3 | **79** | - |
| KS-10 | The giant black-and-white climbing cat opposite the Great Cat | 4 | 5 | 4 | 3 | 4 | 3 | 3 | 3 | **78** | REQUIRES PERMISSION (secondary: part of the item) |
| KS-46 | The Robo-Cats (scrap-metal cats) | 3 | 5 | 4 | 3 | 5 | 3 | 5 | 4 | **78** | - |
| KS-66 | Ramadan bazaar at dusk | 5 | 4 | 3 | 3 | 3 | 4 | 4 | 4 | **78** | - |
| KS-06 | Lowered car stuck on a speed bump | 3 | 4 | 4 | 4 | 5 | 3 | 5 | 4 | **76** | - |
| KS-12 | Ernest Zacharevic's orangutan murals, Jalan Power (2014-2022) | 4 | 4 | 4 | 3 | 5 | 3 | 5 | 1 | **76** | HISTORICAL MODE, REQUIRES PERMISSION (secondary: part of the item) |
| KS-40 | The gibberish-"Cantonese" delivery rider | 3 | 4 | 4 | 5 | 5 | 3 | 4 | 3 | **76** | - |
| KS-63 | The putu mayang motorbike seller | 3 | 5 | 4 | 4 | 5 | 2 | 3 | 4 | **76** | - |
| KS-77 | The "giant banana" tourists on the Waterfront (2022) | 2 | 5 | 5 | 5 | 5 | 2 | 5 | 2 | **76** | NOT RECOMMENDED |
| KS-47 | The Kucing Kucing bronze cats | 3 | 4 | 4 | 3 | 5 | 4 | 4 | 4 | **75** | - |
| KS-49 | The mouse-deer and crocodile relief wall | 2 | 5 | 5 | 3 | 5 | 3 | 4 | 4 | **75** | - |
| KS-18 | Star Cineplex at Medan Pelita | 4 | 4 | 4 | 2 | 5 | 2 | 4 | 4 | **74** | HISTORICAL MODE |
| KS-24 | The Saujana bus terminal | 3 | 4 | 4 | 4 | 5 | 2 | 4 | 5 | **74** | - |
| KS-44 | "I Love Kuching" girl-with-ginger-cat mural | 3 | 4 | 5 | 3 | 5 | 3 | 4 | 2 | **74** | REQUIRES PERMISSION |
| KS-09 | The bronze kangaroo at the Roxy Hotel, 3rd Mile | 4 | 3 | 4 | 2 | 5 | 3 | 4 | 4 | **72** | REQUIRES MAP EXPANSION |
| KS-19 | The Rex Cinema | 4 | 4 | 4 | 1 | 5 | 2 | 4 | 4 | **72** | HISTORICAL MODE |
| KS-35 | Darul Hana Musical Fountain | 4 | 5 | 2 | 3 | 2 | 4 | 4 | 4 | **72** | - |
| KS-42 | The golden-jubilee hands-and-hornbill monument | 3 | 4 | 4 | 3 | 5 | 2 | 4 | 5 | **72** | - |
| KS-43 | The Kenyalang Interchange hornbill | 4 | 3 | 4 | 3 | 4 | 2 | 5 | 5 | **72** | REQUIRES MAP EXPANSION |
| KS-14 | The "Lucky Kuching" painted cat trail | 3 | 3 | 4 | 3 | 5 | 4 | 4 | 3 | **70** | REQUIRES MAP EXPANSION, REQUIRES PERMISSION (secondary: part of the item) |
| KS-25 | The Gambier Street riverside wet market | 4 | 5 | 2 | 1 | 4 | 3 | 4 | 4 | **70** | HISTORICAL MODE |
| KS-26 | Puteri Santubong and Puteri Sejinjang | 5 | 1 | 4 | 3 | 5 | 3 | 4 | 3 | **70** | REQUIRES MAP EXPANSION |
| KS-52 | The Dock Lane waterfront-history mural (2026) | 2 | 5 | 5 | 2 | 5 | 3 | 3 | 2 | **70** | REQUIRES PERMISSION |
| KS-02 | Costumed photo performers at the Waterfront (2018 report) | 3 | 5 | 2 | 3 | 3 | 4 | 5 | 3 | **69** | REQUIRES PERMISSION (secondary: part of the item) |
| KS-16 | The old Satok Sunday market | 5 | 3 | 2 | 2 | 4 | 3 | 4 | 4 | **69** | HISTORICAL MODE |
| KS-20 | Cathay Cinema and Lorong Cathay | 3 | 4 | 4 | 3 | 4 | 2 | 4 | 4 | **69** | - |
| KS-54 | The Aurora Hotel and Kuching Plaza (Padang corner) | 4 | 5 | 2 | 1 | 4 | 2 | 4 | 4 | **68** | HISTORICAL MODE |
| KS-57 | Ting & Ting supermarket (1957-2019) | 3 | 4 | 4 | 2 | 5 | 2 | 3 | 4 | **68** | HISTORICAL MODE |
| KS-11 | "Eco Mao" glow-in-the-dark cat mural, ECO Mall Petra Jaya | 3 | 3 | 4 | 3 | 5 | 3 | 4 | 2 | **67** | REQUIRES MAP EXPANSION, REQUIRES PERMISSION (secondary: part of the item) |
| KS-60 | The boy deity at the Hong San Si fountain | 3 | 4 | 3 | 2 | 4 | 4 | 4 | 3 | **67** | - |
| KS-62 | The ice-cream man's bell (1950s street hawkers) | 3 | 3 | 4 | 3 | 5 | 2 | 3 | 5 | **67** | HISTORICAL MODE |
| KS-13 | The kotak fishing boat on the Bintawa roundabout | 3 | 2 | 4 | 3 | 5 | 2 | 5 | 5 | **65** | REQUIRES MAP EXPANSION |
| KS-28 | TAKUT haunted-house attraction, former Singgahsana Lodge | 2 | 4 | 4 | 3 | 5 | 3 | 3 | 2 | **65** | REQUIRES PERMISSION |
| KS-79 | The Cat Museum's cat-mouth entrance | 4 | 2 | 3 | 3 | 4 | 3 | 4 | 4 | **65** | REQUIRES MAP EXPANSION |
| KS-01 | Roadside costumed hero at the 3rd Mile roundabout | 4 | 3 | 2 | 3 | 3 | 4 | 3 | 3 | **64** | REQUIRES MAP EXPANSION, REQUIRES PERMISSION (secondary: part of the item) |
| KS-38 | The Christmas-light car | 2 | 4 | 3 | 4 | 3 | 3 | 5 | 4 | **64** | - |
| KS-76 | The elderly man at the Padungan traffic light (2025) | 1 | 5 | 4 | 4 | 5 | 1 | 5 | 1 | **63** | NOT RECOMMENDED |
| KS-05 | "Jemarahan": the Kuching-Samarahan jam | 4 | 1 | 3 | 4 | 3 | 3 | 4 | 5 | **62** | REQUIRES MAP EXPANSION |
| KS-21 | Kenyalang Theatre, Kenyalang Park | 3 | 4 | 3 | 1 | 5 | 2 | 2 | 4 | **62** | NOT RECOMMENDED |
| KS-50 | Serian's Guinness-record durian | 2 | 1 | 5 | 4 | 5 | 2 | 5 | 5 | **61** | REQUIRES MAP EXPANSION |
| KS-15 | The "shocked" water buffalo of Serian | 3 | 1 | 4 | 3 | 5 | 2 | 5 | 4 | **60** | REQUIRES MAP EXPANSION |
| KS-53 | Cat-motif manhole covers | 2 | 3 | 5 | 1 | 5 | 3 | 1 | 4 | **60** | NOT RECOMMENDED |
| KS-58 | Old Kuching bus liveries | 3 | 3 | 3 | 2 | 4 | 2 | 3 | 4 | **59** | HISTORICAL MODE |
| KS-75 | The sign-climbing TikTok trend (2025) | 2 | 3 | 3 | 4 | 5 | 2 | 4 | 2 | **59** | NOT RECOMMENDED |
| KS-72 | Swiftlet houses in old shophouses | 2 | 3 | 4 | 3 | 5 | 1 | 4 | 2 | **58** | NOT RECOMMENDED |
| KS-74 | The viral kolo mee stall helper (2025) | 3 | 2 | 4 | 3 | 5 | 1 | 4 | 1 | **58** | NOT RECOMMENDED, REQUIRES PERMISSION (secondary: part of the item) |
| KS-51 | Pending Point WWII liberation monument (2025) | 2 | 2 | 4 | 1 | 5 | 3 | 4 | 4 | **56** | REQUIRES MAP EXPANSION |
| KS-27 | Batu Buaya (the Crocodile Stone), Santubong | 3 | 1 | 4 | 1 | 5 | 3 | 3 | 3 | **55** | REQUIRES MAP EXPANSION |
| KS-04 | The "infamous" Matang roundabout | 2 | 2 | 2 | 4 | 4 | 4 | 1 | 5 | **54** | REQUIRES MAP EXPANSION |
| KS-37 | The traffic police station's stray cat | 2 | 2 | 3 | 3 | 4 | 2 | 5 | 4 | **54** | NOT RECOMMENDED |
| KS-56 | The Sylvia Cinema (1934) | 2 | 2 | 4 | 1 | 5 | 2 | 4 | 4 | **54** | HISTORICAL MODE |
| KS-61 | The Sungai Jaong carved boulders, Santubong | 2 | 1 | 4 | 2 | 5 | 2 | 5 | 4 | **53** | REQUIRES MAP EXPANSION |
| KS-41 | The Mile 15 Kuching-Serian roundabout | 3 | 1 | 2 | 4 | 4 | 2 | 5 | 2 | **52** | NOT RECOMMENDED |
| KS-39 | The dog that queued for nasi lemak | 2 | 2 | 2 | 3 | 4 | 3 | 3 | 4 | **51** | NOT RECOMMENDED |
| KS-03 | Other roadside superheroes (Batman, Ultraman and others) | 2 | 2 | 2 | 3 | 3 | 3 | 2 | 1 | **45** | NOT RECOMMENDED, REQUIRES PERMISSION (secondary: part of the item) |
| KS-78 | The Krokop wooden-house and Santubong resort ghosts | 1 | 2 | 3 | 3 | 5 | 2 | 1 | 2 | **45** | NOT RECOMMENDED |

## 7. Rankings

### Overall best discoveries

1. KS-08 The "angry" Great Cat of Padungan and its repaint (95; READY NOW)
2. KS-68 Sarawak Malay words in short barks (95; READY NOW)
3. KS-17 Satok Suspension Bridge: the 1926 original and the 2021 rebuild (91; READY NOW)
4. KS-67 Teh C peng special and the kopitiam vocabulary (91; READY NOW)
5. KS-34 Penambang (tambang) river boats, now partly electric (90; READY WITH ASSETS)
6. KS-07 Real crocodiles at the Waterfront and the floating mosque (88; REQUIRES SYSTEM DEVELOPMENT)
7. KS-70 Kek lapis shops (88; READY WITH ASSETS)
8. KS-71 Red lanterns before Chinese New Year (88; READY NOW)
9. KS-36 The Great Cat's festival wardrobe rows (87; READY NOW)
10. KS-30 Choon Hui Cafe: Bourdain's "Yessssssss" laksa (86; READY WITH ASSETS)

### Best implementable immediately (in the current map, no permission or map blocker, KS1)

1. KS-08 The "angry" Great Cat of Padungan and its repaint (95; READY NOW)
2. KS-17 Satok Suspension Bridge: the 1926 original and the 2021 rebuild (91; READY NOW)
3. KS-34 Penambang (tambang) river boats, now partly electric (90; READY WITH ASSETS)
4. KS-07 Real crocodiles at the Waterfront and the floating mosque (88; REQUIRES SYSTEM DEVELOPMENT)
5. KS-71 Red lanterns before Chinese New Year (88; READY NOW)
6. KS-36 The Great Cat's festival wardrobe rows (87; READY NOW)
7. KS-48 The Brooke Memorial (Kilometre Zero) (84; READY WITH ASSETS)
8. KS-23 Wisma Saberkas, the 1985 computer mall (83; READY NOW)
9. KS-45 The DBKU Cat Family fountain (82; READY WITH ASSETS)
10. KS-59 All Joy Bakery's last-day queue (30 Apr 2025) (82; READY WITH ASSETS)

### Best low-cost discoveries (small complexity, technical >= 4, mobile >= 4)

1. KS-08 The "angry" Great Cat of Padungan and its repaint (95; READY NOW)
2. KS-68 Sarawak Malay words in short barks (95; READY NOW)
3. KS-17 Satok Suspension Bridge: the 1926 original and the 2021 rebuild (91; READY NOW)
4. KS-67 Teh C peng special and the kopitiam vocabulary (91; READY NOW)
5. KS-70 Kek lapis shops (88; READY WITH ASSETS)
6. KS-71 Red lanterns before Chinese New Year (88; READY NOW)
7. KS-36 The Great Cat's festival wardrobe rows (87; READY NOW)
8. KS-30 Choon Hui Cafe: Bourdain's "Yessssssss" laksa (86; READY WITH ASSETS)
9. KS-31 Ceylonese Restaurant's cheese naan (84; READY NOW)
10. KS-48 The Brooke Memorial (Kilometre Zero) (84; READY WITH ASSETS)

### Best city-centre discoveries (hero districts)

1. KS-08 The "angry" Great Cat of Padungan and its repaint (95; READY NOW)
2. KS-34 Penambang (tambang) river boats, now partly electric (90; READY WITH ASSETS)
3. KS-07 Real crocodiles at the Waterfront and the floating mosque (88; REQUIRES SYSTEM DEVELOPMENT)
4. KS-70 Kek lapis shops (88; READY WITH ASSETS)
5. KS-71 Red lanterns before Chinese New Year (88; READY NOW)
6. KS-36 The Great Cat's festival wardrobe rows (87; READY NOW)
7. KS-48 The Brooke Memorial (Kilometre Zero) (84; READY WITH ASSETS)
8. KS-69 Gula apong ice cream (82; READY WITH ASSETS)
9. KS-65 Hungry Ghost month roadside offerings (79; READY WITH ASSETS)
10. KS-10 The giant black-and-white climbing cat opposite the Great Cat (78; READY WITH ASSETS)

### Best viral encounters (category A)

1. KS-08 The "angry" Great Cat of Padungan and its repaint (95; READY NOW)
2. KS-07 Real crocodiles at the Waterfront and the floating mosque (88; REQUIRES SYSTEM DEVELOPMENT)
3. KS-36 The Great Cat's festival wardrobe rows (87; READY NOW)
4. KS-06 Lowered car stuck on a speed bump (76; READY WITH ASSETS)
5. KS-40 The gibberish-"Cantonese" delivery rider (76; READY WITH ASSETS)
6. KS-02 Costumed photo performers at the Waterfront (2018 report) (69; REQUIRES SYSTEM DEVELOPMENT)
7. KS-01 Roadside costumed hero at the 3rd Mile roundabout (64; REQUIRES MAP EXPANSION)
8. KS-38 The Christmas-light car (64; REQUIRES SYSTEM DEVELOPMENT)
9. KS-05 "Jemarahan": the Kuching-Samarahan jam (62; REQUIRES MAP EXPANSION)
10. KS-04 The "infamous" Matang roundabout (54; REQUIRES MAP EXPANSION)

### Best historical recreations

1. KS-17 Satok Suspension Bridge: the 1926 original and the 2021 rebuild (91; READY NOW)
2. KS-22 Electra House, the Open Air Market and the old fire-station watchtower (80; READY WITH ASSETS)
3. KS-12 Ernest Zacharevic's orangutan murals, Jalan Power (2014-2022) (76; HISTORICAL MODE)
4. KS-18 Star Cineplex at Medan Pelita (74; HISTORICAL MODE)
5. KS-19 The Rex Cinema (72; HISTORICAL MODE)
6. KS-25 The Gambier Street riverside wet market (70; HISTORICAL MODE)
7. KS-16 The old Satok Sunday market (69; HISTORICAL MODE)
8. KS-54 The Aurora Hotel and Kuching Plaza (Padang corner) (68; HISTORICAL MODE)
9. KS-57 Ting & Ting supermarket (1957-2019) (68; HISTORICAL MODE)
10. KS-62 The ice-cream man's bell (1950s street hawkers) (67; HISTORICAL MODE)

### Best future gameplay experiences (gameplay >= 4)

1. KS-34 Penambang (tambang) river boats, now partly electric (90; READY WITH ASSETS)
2. KS-07 Real crocodiles at the Waterfront and the floating mosque (88; REQUIRES SYSTEM DEVELOPMENT)
3. KS-30 Choon Hui Cafe: Bourdain's "Yessssssss" laksa (86; READY WITH ASSETS)
4. KS-29 "Janet", the woman in red near Satok (81; REQUIRES SYSTEM DEVELOPMENT)
5. KS-32 Ice kantong at Wayang Street (Ah Yong ABC) (81; READY WITH ASSETS)
6. KS-64 The Satok weekend market (Medan Niaga Satok) (80; REQUIRES SYSTEM DEVELOPMENT)
7. KS-66 Ramadan bazaar at dusk (78; REQUIRES SYSTEM DEVELOPMENT)
8. KS-47 The Kucing Kucing bronze cats (75; READY WITH ASSETS)
9. KS-35 Darul Hana Musical Fountain (72; REQUIRES SYSTEM DEVELOPMENT)
10. KS-14 The "Lucky Kuching" painted cat trail (70; REQUIRES MAP EXPANSION)

### Best mobile-friendly additions (mobile = 5, in the current map)

1. KS-08 The "angry" Great Cat of Padungan and its repaint (95; READY NOW)
2. KS-17 Satok Suspension Bridge: the 1926 original and the 2021 rebuild (91; READY NOW)
3. KS-70 Kek lapis shops (88; READY WITH ASSETS)
4. KS-36 The Great Cat's festival wardrobe rows (87; READY NOW)
5. KS-31 Ceylonese Restaurant's cheese naan (84; READY NOW)
6. KS-48 The Brooke Memorial (Kilometre Zero) (84; READY WITH ASSETS)
7. KS-23 Wisma Saberkas, the 1985 computer mall (83; READY NOW)
8. KS-59 All Joy Bakery's last-day queue (30 Apr 2025) (82; READY WITH ASSETS)
9. KS-33 Old Rex cucur udang (prawn fritters) (81; READY NOW)
10. KS-55 The forgotten railway: ghost rails at Jalan Market (80; READY WITH ASSETS)

## 8. Final report

| # | Question | Answer |
|---|---|---|
| 1 | Total candidates researched | **79** (35 from the brief + 44 additional) |
| 2 | Additional discoveries found | **44** (34 worth considering; 10 assessed and not recommended) |
| 3 | Verified candidates | **46** VERIFIED (plus 19 LIKELY, 6 COMMUNITY REPORTED, 4 FOLKLORE, 4 UNVERIFIED) |
| 4 | Inside the current playable map | **45** (23 in hero districts, 22 in generic areas); 5 more only in the unmerged S2 map. 18 of the mapped ones still have no exact coordinate (03 §5) |
| 5 | Ready for implementation | **10** READY NOW (each on top of the small KS1 core, except KS-73, which needs none, and KS-71, which needs only the calendar hook) |
| 6 | Need additional assets | **21** as primary status (29 including secondary) |
| 7 | Need new gameplay systems | **8** primary (11 including secondary) |
| 8 | Need geographic expansion | **15** (5 of them need only the S2 merge) |
| 9 | Unresolved licensing or permission issues | **11** flagged REQUIRES PERMISSION (primary or secondary); **17** including the excluded privacy and IP cases |
| 10 | Top 10 | §3 |
| 11 | Top 5 lowest-effort, highest-impact | §3 |
| 12 | Recommended architecture | `src/secrets/`: a pure table + chunk-keyed builder + 4 Hz manager + `k3d.secrets` journal + a phone screen; KS2 one-actor encounter director; KS3 stall table (06) |
| 13 | Relative effort | KS1 M + about 10 × S; KS2 L; KS3 L; KS4 XL (mostly map work); KS5 M (inside economy E6/E7); KS6 L per overlay (08 §4) |
| 14 | Main performance risks | Old-town night budget; Waterfront chunk `0_-1` build cost; walker slots on Low; new shader programs; transparent fountain jets (07 §5) |
| 15 | Research limitations | Social media login-walled (not bypassed); several Sarawak Tribune / Malay Mail fetches failed; no photos viewed; no site visit; Commons licences partly unretrieved (02 §4, 12) |
| 16 | Recommended next phase | KS1, after the *perf-south* merge and the owner's decisions |

### Decision table

| Candidate | Verified | Current Map | Asset Ready | Complexity | Mobile Risk | Score | Recommended Phase |
|---|---|---|---|---|---|---|---|
| KS-08 The "angry" Great Cat of Padungan and its repaint | VERIFIED | Yes: hero district | Yes (none needed) | S | Low | 95 | KS1 Static discoveries |
| KS-68 Sarawak Malay words in short barks | VERIFIED | n/a (no fixed place) | Yes (none needed) | S | Low | 95 | KS1 Static discoveries |
| KS-17 Satok Suspension Bridge: the 1926 original and the 2021 rebuild | VERIFIED | Yes: generic area | Mostly (simple model / texture) | S | Low | 91 | KS1 Static discoveries |
| KS-67 Teh C peng special and the kopitiam vocabulary | LIKELY | n/a (no fixed place) | Yes (none needed) | S | Low | 91 | KS1 Static discoveries |
| KS-34 Penambang (tambang) river boats, now partly electric | VERIFIED | Yes: hero district | Mostly (simple model / texture) | S | Low | 90 | KS1 Static discoveries (KS1 card and LED trim; rides with economy E9) |
| KS-07 Real crocodiles at the Waterfront and the floating mosque | VERIFIED | Yes: hero district | Needs a custom model | S + M | Low | 88 | KS1 Static discoveries (KS1 cordon sign and card; KS2 swimmer) |
| KS-70 Kek lapis shops | LIKELY | Yes: hero district | Mostly (simple model / texture) | S | Low | 88 | KS3 Culture and atmosphere |
| KS-71 Red lanterns before Chinese New Year | LIKELY | Yes: hero district | Yes (none needed) | S | Low | 88 | KS1 Static discoveries (Needs only the calendar hook, not the KS1 core) |
| KS-36 The Great Cat's festival wardrobe rows | VERIFIED | Yes: hero district | Yes (none needed) | S | Low | 87 | KS1 Static discoveries |
| KS-30 Choon Hui Cafe: Bourdain's "Yessssssss" laksa | VERIFIED | Yes: generic area | Mostly (simple model / texture) | S | Medium | 86 | KS3 Culture and atmosphere |
| KS-31 Ceylonese Restaurant's cheese naan | LIKELY | Yes: generic area | Yes (none needed) | S | Low | 84 | KS3 Culture and atmosphere |
| KS-48 The Brooke Memorial (Kilometre Zero) | VERIFIED | Yes: hero district | Yes (none needed) | S | Low | 84 | KS1 Static discoveries |
| KS-23 Wisma Saberkas, the 1985 computer mall | VERIFIED | Yes: generic area | Yes (none needed) | S | Low | 83 | KS1 Static discoveries |
| KS-45 The DBKU Cat Family fountain | VERIFIED | Yes: generic area | Mostly (simple model / texture) | M | Low | 82 | KS1 Static discoveries |
| KS-59 All Joy Bakery's last-day queue (30 Apr 2025) | VERIFIED | Yes: generic area | Mostly (simple model / texture) | S | Low | 82 | KS1 Static discoveries |
| KS-69 Gula apong ice cream | VERIFIED | Yes: hero district | Mostly (simple model / texture) | S | Medium | 82 | KS3 Culture and atmosphere |
| KS-73 Kuching taxi colours | COMMUNITY REPORTED | n/a (no fixed place) | Yes (none needed) | S | Low | 82 | KS1 Static discoveries |
| KS-29 "Janet", the woman in red near Satok | FOLKLORE | Yes: generic area | Mostly (simple model / texture) | S | Low | 81 | KS2 Animated encounters |
| KS-32 Ice kantong at Wayang Street (Ah Yong ABC) | VERIFIED | Yes: generic area | Mostly (simple model / texture) | S | Medium | 81 | KS3 Culture and atmosphere |
| KS-33 Old Rex cucur udang (prawn fritters) | VERIFIED | Yes: generic area | Yes (none needed) | S | Low | 81 | KS3 Culture and atmosphere |
| KS-22 Electra House, the Open Air Market and the old fire-station watchtower | VERIFIED | Yes: generic area | Mostly (simple model / texture) | S | Low | 80 | KS3 Culture and atmosphere |
| KS-55 The forgotten railway: ghost rails at Jalan Market | VERIFIED | Yes: generic area | Mostly (simple model / texture) | S | Low | 80 | KS1 Static discoveries |
| KS-64 The Satok weekend market (Medan Niaga Satok) | VERIFIED | Yes: generic area | Needs a custom model | M | Medium | 80 | KS3 Culture and atmosphere |
| KS-65 Hungry Ghost month roadside offerings | LIKELY | Yes: hero district | Mostly (simple model / texture) | S | Low | 79 | KS3 Culture and atmosphere |
| KS-10 The giant black-and-white climbing cat opposite the Great Cat | VERIFIED | Yes: hero district | Needs a custom model | S | Low | 78 | KS1 Static discoveries |
| KS-46 The Robo-Cats (scrap-metal cats) | VERIFIED | Yes: hero district | Needs a custom model | S | Low | 78 | KS1 Static discoveries |
| KS-66 Ramadan bazaar at dusk | LIKELY | Yes: hero district | Needs a custom model | M | Medium | 78 | KS3 Culture and atmosphere |
| KS-06 Lowered car stuck on a speed bump | VERIFIED | n/a (no fixed place) | Mostly (simple model / texture) | S | Low | 76 | KS3 Culture and atmosphere |
| KS-12 Ernest Zacharevic's orangutan murals, Jalan Power (2014-2022) | VERIFIED | Yes: generic area | Needs a custom model | S | Low | 76 | KS6 Historical Kuching |
| KS-40 The gibberish-"Cantonese" delivery rider | LIKELY | n/a (no fixed place) | Yes (none needed) | S | Low | 76 | KS5 Interactive gameplay |
| KS-63 The putu mayang motorbike seller | COMMUNITY REPORTED | Yes: hero district | Mostly (simple model / texture) | S | Low | 76 | KS3 Culture and atmosphere |
| KS-77 The "giant banana" tourists on the Waterfront (2022) | VERIFIED | Yes: hero district | Yes (none needed) | - | - | 76 | Not recommended |
| KS-47 The Kucing Kucing bronze cats | LIKELY | Yes: hero district | Needs a custom model | S | Low | 75 | KS1 Static discoveries |
| KS-49 The mouse-deer and crocodile relief wall | LIKELY | Yes: hero district | Needs a custom model | S | Low | 75 | KS3 Culture and atmosphere |
| KS-18 Star Cineplex at Medan Pelita | VERIFIED | Yes: generic area | References missing | S | Low | 74 | KS6 Historical Kuching |
| KS-24 The Saujana bus terminal | VERIFIED | Yes: generic area | Mostly (simple model / texture) | S | Low | 74 | KS3 Culture and atmosphere |
| KS-44 "I Love Kuching" girl-with-ginger-cat mural | VERIFIED | Yes: hero district | Needs a custom model | S | Low | 74 | KS3 Culture and atmosphere |
| KS-09 The bronze kangaroo at the Roxy Hotel, 3rd Mile | LIKELY | S2 branch only | References missing | S | Low | 72 | KS4 Wider geography |
| KS-19 The Rex Cinema | VERIFIED | Site gone | References missing | S | Low | 72 | KS6 Historical Kuching |
| KS-35 Darul Hana Musical Fountain | VERIFIED | Yes: hero district | Needs a custom model | M | High | 72 | KS3 Culture and atmosphere |
| KS-42 The golden-jubilee hands-and-hornbill monument | LIKELY | Yes: generic area | Needs a custom model | S | Low | 72 | KS1 Static discoveries |
| KS-43 The Kenyalang Interchange hornbill | VERIFIED | S2 branch only | Needs a custom model | S | Low | 72 | KS4 Wider geography |
| KS-14 The "Lucky Kuching" painted cat trail | VERIFIED | S2 branch only | Needs a custom model | S | Low | 70 | KS4 Wider geography |
| KS-25 The Gambier Street riverside wet market | VERIFIED | Yes: hero district | References missing | L | Medium | 70 | KS6 Historical Kuching |
| KS-26 Puteri Santubong and Puteri Sejinjang | FOLKLORE | No (outside) | Needs a custom model | S | Low | 70 | KS4 Wider geography |
| KS-52 The Dock Lane waterfront-history mural (2026) | LIKELY | Yes: hero district | References missing | S | Low | 70 | KS3 Culture and atmosphere |
| KS-02 Costumed photo performers at the Waterfront (2018 report) | VERIFIED | Yes: hero district | Needs a custom model | M | Medium | 69 | KS2 Animated encounters |
| KS-16 The old Satok Sunday market | VERIFIED | Yes: generic area | References missing | L | Medium | 69 | KS6 Historical Kuching |
| KS-20 Cathay Cinema and Lorong Cathay | VERIFIED | Yes: generic area | Needs a custom model | S | Low | 69 | KS3 Culture and atmosphere |
| KS-54 The Aurora Hotel and Kuching Plaza (Padang corner) | VERIFIED | Yes: hero district | References missing | M | Low | 68 | KS6 Historical Kuching |
| KS-57 Ting & Ting supermarket (1957-2019) | LIKELY | Yes: generic area | References missing | S | Low | 68 | KS6 Historical Kuching |
| KS-11 "Eco Mao" glow-in-the-dark cat mural, ECO Mall Petra Jaya | VERIFIED | S2 branch only | Needs a custom model | S | Low | 67 | KS4 Wider geography |
| KS-60 The boy deity at the Hong San Si fountain | FOLKLORE | Yes: generic area | References missing | M | Low | 67 | KS2 Animated encounters |
| KS-62 The ice-cream man's bell (1950s street hawkers) | COMMUNITY REPORTED | n/a (no fixed place) | Needs a custom model | S | Low | 67 | KS6 Historical Kuching |
| KS-13 The kotak fishing boat on the Bintawa roundabout | VERIFIED | No (outside) | Needs a custom model | S | Low | 65 | KS4 Wider geography |
| KS-28 TAKUT haunted-house attraction, former Singgahsana Lodge | VERIFIED | Yes: generic area | Needs a custom model | S | Low | 65 | KS3 Culture and atmosphere |
| KS-79 The Cat Museum's cat-mouth entrance | LIKELY | No (outside) | Needs a custom model | M | Low | 65 | KS4 Wider geography |
| KS-01 Roadside costumed hero at the 3rd Mile roundabout | LIKELY | S2 branch only | Needs a custom model | M | Medium | 64 | KS4 Wider geography |
| KS-38 The Christmas-light car | VERIFIED | n/a (no fixed place) | Mostly (simple model / texture) | S | Medium | 64 | KS3 Culture and atmosphere |
| KS-76 The elderly man at the Padungan traffic light (2025) | VERIFIED | Yes: hero district | Mostly (simple model / texture) | - | - | 63 | Not recommended |
| KS-05 "Jemarahan": the Kuching-Samarahan jam | VERIFIED | No (outside) | Mostly (simple model / texture) | L | Medium | 62 | KS4 Wider geography |
| KS-21 Kenyalang Theatre, Kenyalang Park | COMMUNITY REPORTED | Yes: generic area | References missing | - | - | 62 | Not recommended |
| KS-50 Serian's Guinness-record durian | VERIFIED | No (outside) | Mostly (simple model / texture) | S | Low | 61 | KS4 Wider geography |
| KS-15 The "shocked" water buffalo of Serian | VERIFIED | No (outside) | Needs a custom model | S | Low | 60 | KS4 Wider geography |
| KS-53 Cat-motif manhole covers | UNVERIFIED | n/a (no fixed place) | References missing | - | - | 60 | Not recommended |
| KS-58 Old Kuching bus liveries | COMMUNITY REPORTED | n/a (no fixed place) | References missing | M | Low | 59 | KS6 Historical Kuching |
| KS-75 The sign-climbing TikTok trend (2025) | LIKELY | n/a (no fixed place) | Mostly (simple model / texture) | - | - | 59 | Not recommended |
| KS-72 Swiftlet houses in old shophouses | LIKELY | n/a (no fixed place) | Needs a custom model | - | - | 58 | Not recommended |
| KS-74 The viral kolo mee stall helper (2025) | LIKELY | n/a (no fixed place) | Needs a custom model | - | - | 58 | Not recommended |
| KS-51 Pending Point WWII liberation monument (2025) | VERIFIED | No (outside) | References missing | S | Low | 56 | KS4 Wider geography |
| KS-27 Batu Buaya (the Crocodile Stone), Santubong | FOLKLORE | No (outside) | References missing | S | Low | 55 | KS4 Wider geography |
| KS-04 The "infamous" Matang roundabout | UNVERIFIED | No (outside) | Mostly (simple model / texture) | M | Low | 54 | KS5 Interactive gameplay |
| KS-37 The traffic police station's stray cat | VERIFIED | n/a (no fixed place) | Needs a custom model | - | - | 54 | Not recommended |
| KS-56 The Sylvia Cinema (1934) | LIKELY | Site gone | References missing | S | Low | 54 | KS6 Historical Kuching |
| KS-61 The Sungai Jaong carved boulders, Santubong | VERIFIED | No (outside) | References missing | S | Low | 53 | KS4 Wider geography |
| KS-41 The Mile 15 Kuching-Serian roundabout | VERIFIED | No (outside) | Mostly (simple model / texture) | - | - | 52 | Not recommended |
| KS-39 The dog that queued for nasi lemak | COMMUNITY REPORTED | n/a (no fixed place) | Needs a custom model | - | - | 51 | Not recommended |
| KS-03 Other roadside superheroes (Batman, Ultraman and others) | UNVERIFIED | n/a (no fixed place) | Needs a custom model | - | - | 45 | Not recommended |
| KS-78 The Krokop wooden-house and Santubong resort ghosts | UNVERIFIED | n/a (no fixed place) | Needs a custom model | - | - | 45 | Not recommended |

## 9. Answers to the brief's closing questions

**What can we implement immediately?**
- After a one-session KS1 core:
  - the Great Cat cards (KS-08 / 36);
  - the crocodile cordon (KS-07, part 1);
  - the Satok bridge card (KS-17);
  - the penambang card and LED trim (KS-34);
  - the voice pack (KS-67 / 68);
  - the red lanterns (KS-71);
  - taxi colours, once a photo confirms them (KS-73).
- Then, with small models: the Cat Family fountain (KS-45), the Brooke Memorial (KS-48), the ghost rails (KS-55), the
  Robo-Cats (KS-46) and the All Joy shutter (KS-59).
- All are in the current map with no permission blocker.

**What should wait until existing core features are done?** KS1 itself should wait for:
- the owner's *perf-south* merge, after S3/S4, because chunk builders move into workers;
- economy E0, because both touch `Phone.ts` and `flags.ts`.

Stalls (KS3) wait for the walker-slot rule. Driving challenges wait for PLAN_SOUTH S1 roundabouts and economy E7.

**What can be developed independently in an experimental worktree?**
- The KS1 core and static secrets: new files plus 4-6 hook lines.
- The KS2 crocodile swimmer and red-umbrella glimpse: their own module, after KS1.
- KS6 era-switch prototypes for the Satok bridge.

**What should wait until the map expands?**
- After the S2 merge: KS-01, KS-09, KS-11, KS-14, KS-43.
- Only if the owner grows the map: KS-04 Matang, KS-13 Bintawa, KS-79 Cat Museum.
- Effectively parked: KS-05, KS-15, KS-50, KS-26, KS-27, KS-61.

**What should wait until NPC, traffic or multiplayer systems mature?**
- NPC: costumed performers (KS-01 / 02, which need a skinned actor and wave or dance clips); the boy deity (KS-60,
  which also needs Hong San Si).
- Traffic: the Christmas-light car (KS-38), the putu mayang kapcai (KS-63), the Matang challenge (KS-04, E7).
- Multiplayer: shared hunts, which need stable ids and daily seeds now and no server work yet (KS7).

**Which discoveries should not be implemented, and why?**
- KS-03 (no evidence beyond franchise costumes);
- KS-21 (no dates or photos);
- KS-37 (no place);
- KS-39 (unverified place);
- KS-41 (real deaths);
- KS-53 (unverified);
- KS-72 (legal dispute, could point at owners);
- KS-74 / KS-76 / KS-77 (identifiable or vulnerable private people);
- KS-75 (rewards a dangerous stunt);
- KS-78 (self-contradicting single source).

Also never: Marvel or DC costumes, a child performer, real number plates, or bank and brand marks.

**What would create the strongest emotional connection with Kuching residents?** Things they have argued about,
queued for or been warned about:
- the Great Cat's face and outfits;
- the real crocodile beside the fake ones;
- Bourdain's laksa;
- the Satok bridge that fell and came back;
- the RM1 boat across the river;
- the red umbrella on a rainy night;
- hearing "kamek" in the game.

**What is the smallest implementation that would demonstrate the value?** The KS1 core with three secrets (§5): walk to
the Great Cat, the crocodile stairs and the Satok bridge. Each gives a toast, a journal entry and a sourced card. It is
one session of work and adds about one draw call on the phone, from the sign.
