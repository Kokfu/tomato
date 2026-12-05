# Street fix: progress (overnight run of 2026-12-05)

Brief: `FABLE_STREET_FIX_PROMPT.md`. Research: `docs/research/street-photos/`. Branch `claude/street-fix` (worktree `C:\Kuching3D-street-fix`), cut from `night/city-realism-2`. Local commits only: nothing merged, nothing pushed.
Flag: `streetfix` (on by default in a browser, `?streetfix=0` = the build before; `docs/FLAGS.md`).

## Places

| # | Place | State | Score before -> after | Commit |
|---|---|---|---|---|
| 1 | Main Bazaar shophouse row | DONE | frontal pairs 1.8 -> 3.6 (19 pairs), street pairs 2.5 -> 3.4 (4 pairs) | b9a6060 |
| 2 | Waterfront opposite Main Bazaar | DONE | 1.4 -> 3.2 (11 pairs) | acb2efe |
| 3 | Old town core (file 02): Ewe Hai Street only | DONE: Ewe Hai Street rebuilt; Carpenter, China, Bishopsgate surveyed and left | 1.6 -> 3.1 (7 pairs) | 9f9270a |
| 4 | Padungan and the east (file 03): Jalan Padungan west of the gate, the gate | DONE for that street; the Cat Column junction surveyed and left; the rest of file 03 not looked at | 2.2 -> 3.2 (6 fixed pairs; 2.1 -> 2.9 over all 8) | 7e6ae4f |
| 5 | West, north bank, south (files 04, 05): systemic generator fixes | DONE: two generator fixes, flags `shoprows` and `bwkerb`; the other repeating gaps listed and left | blind pairs 2.8 -> 3.3 (6 pairs; after chosen 4 times, no difference twice) | 28dac78 |
| 6 | Old town leftovers (file 02 section 6): Lebuh Wayang | DONE: the opera stage opposite the temple, the west row's six lots; Yang Choon Tai (Carpenter Street) surveyed and left | 1.5 -> 3.5 (2 fixed pairs; 2.4 -> 3.4 over all 4) | 96576f2 |
| 7 | Old town leftovers (file 02 section 7): India Street | DONE: the hexagon-pane canopy out past a new gateway, The Rock Shop's lots, black faces at the High preset; the floor and Lorong Ban Hock left | 1.8 -> 3.1 (6 pairs) | 3cdc77a |
| 8 | Old town leftovers (file 02 section 8): Jalan Gambier | DONE for the street: the row as one building under a green roof, the old mosque's gate, a crossing, the floating mosque's name sign; the river road by the Courthouse surveyed and left | 1.3 -> 3.3 (2 fixed pairs; 2.1 -> 2.8 over all 6) | 004b728 |
| 9 | Old town leftovers (file 02 section 4): Jalan Bishopsgate | DONE: lanterns over the lane; the lane itself was hand-built already | 3.0 -> 3.5 (2 pairs) | 5c13d87 |

## 1. Main Bazaar shophouse row

- Fixed: the lot table of Nos 26-73 from the 19 frontal photographs (storeys, paint, windows, tops, awnings, 22 boards), the numbering (lane between Nos 40 and 41; a 33rd lot width in the third block for the white corner block), three modern four-storey lots, a quieter rule for the unphotographed Nos 1-25, turf median, painted shutters. Details: `main-bazaar/NOTES.md`, table: `main-bazaar/LOT_TABLE.md`.
- Pairs: `main-bazaar/pairs/pairs.jpg` (all), `main-bazaar/pairs/<view>.jpg`. Gap list and per-pair scores: `main-bazaar/GAPS.md`.
- Budgets: buildings of the two chunks -8.3 % and -6.2 % triangles (fewer, not more), no new mesh, material or texture. Unit 627 / 627, e2e 6 / 6, build OK.
- Phone A/B: see the phone section below (one run covers places 1 and 2).

## 2. The waterfront opposite Main Bazaar

- Fixed: a kit of ten small models between the river-side carriageway and the promenade. Six stand on mapped footprints (management office, service building, tensile pavilion, pagoda kiosk, stall arcade, Chinese History Museum); eight are placed from the photographs at Approximate positions (ticket booth, second stall arcade, gazebo, Chinese pavilion, four kiosks); a clipped hedge with gaps. Details: `waterfront/NOTES.md`.
- Pairs: `waterfront/pairs/pairs.jpg`, `waterfront/pairs/<view>.jpg`. Gap list and scores: `waterfront/GAPS.md`.
- Budgets: the kit is 3,670 triangles over three chunks (423 / 1,271 / 1,976), drawn into the existing dressing mesh: no new material, texture or draw call. Unit 631 / 632 in the full run (the one failure is U1.4, the known timing test that fails under load; it passes alone), e2e 11 / 11 (`district`, `m5-waterfront`, `landmarks`), build OK.
- The tensile pavilion is a hall the player walks through: columns and the door panel block, the open bays do not.
- Not built: parked cars at the river-side kerb (`src/play/` is out of bounds), banners, bike racks, boards with brand artwork, jetties and river stairs (the research has no positions for them).

## 3. Old town core: Ewe Hai Street

- Fixed: the carriageway (the mapped centre line hugged the north row; it now runs midway between the rows, 7.4 m kerb to kerb), parking bays, one-way arrows and the yellow box, six lantern strings, the cream corner block with orange and pink pillars, the white building with terracotta shutters, the yellow east building, the red temple on the bend. Both rows now stand at the street's level lot by lot (the north row's ground floors were up to 2.5 m under the road). Details: `old-town/NOTES.md`.
- Pairs: `old-town/pairs/pairs.jpg`, `old-town/pairs/<view>.jpg`. Gap list and scores: `old-town/GAPS.md`.
- Budgets: buildings of chunk 1_0 +6.3 % triangles (budget +12 %), lanterns and temple 1,846 triangles in the existing dressing mesh, paint in the existing road-marking mesh; no new material, texture or draw call. Unit 637 / 637, e2e 11 / 11 (`district`, `m5-waterfront`, `landmarks`), build OK.
- Traffic still follows the mapped centre line (`drive-graph.json`, shared with the jobs' routing, left alone): cars drive 2.3 m north of the new centre, on the left of the one-way carriageway.
- Surveyed after Ewe Hai Street, from the photographs' viewpoints (no change made): Carpenter Street, China Street and Bishopsgate are hand-built already (M5 / V7: mixed lots, boards, lanterns, parked cars, the gate) and read about 3.5 against `oldtown-carpenter-01..06`, `oldtown-china-01..02`, `oldtown-bishopsgate-01..02`. Their photographs are from 2015 with approximate viewpoints and settle no lot. Ewe Hai Street was the one generic street of the core, so the run moves on to place 4.
- Not looked at: Wayang Street, India Street and its lanes, Jalan Gambier, the Padang Merdeka edge (file 02 sections 6 to 11). On Ewe Hai Street: parked cars, cables, boards, the temple's court and roof ornament, the timber house at the west mouth.

## 4. Jalan Padungan west of the gate

- Fixed, on the 400 m of dual carriageway from the bend east of the Cat Column to the gate: the median (14 rain trees, ixora hedges, terracotta pots, old-style green lamp posts in place of the highway lamps), 13 lantern strings from row to row, parking bays along the shops and arrows on both carriageways, 28 lots near the gate painted from the photographs (the white and pink block is three storeys now; Tian Lee Food Centre is cream with arched windows), the gate in its photographed colours (navy tile, yellow eaves, rose panels, pale piers), the clock pillar on its island. Details: `padungan/NOTES.md`.
- Pairs: `padungan/pairs/pairs.jpg`, `padungan/pairs/<view>.jpg`. Gap list and scores: `padungan/GAPS.md`. Before = `?pdfix=0`.
- Budgets: hedges, pots and lanterns are 6,998 triangles over four chunks (519 / 5,709 / 609 / 161) in the existing structure mesh; paint in the existing road-marking mesh; the trees are ordinary tree sites. No new material, texture or draw call. Unit 644 / 644, e2e 17 / 17 (`district`, `icons`, `landmarks`, `m5-padungan`, `which-cat`), build OK.
- Not built: parked cars in the bays (`src/play/` is out of bounds), cables and signs, the Cat Column junction (photographs 03 and 04), the Great Cat's garden, the gate's inscriptions and swept roof corners.
- Found on the way: a rain tree's crown draws black seen from directly below (the tree kit, older than this run). It shows now that a street has trees over the carriageway. Not fixed.
- The research text has `east-padungan-18` looking east; it looks west, back through the gate.
- Not looked at in file 03: the east end of the waterfront, Jalan Song Thian Cheok, Ban Hock Road, the hotel blocks.

## 5. The west, the north bank and the south: two generator fixes

- These parts are generator-made, so the fixes are in the generators and change the whole city. 13 dashcam photographs of files 04 and 05 were matched with game cameras (`tools/dev/street-fix/p5-views.mts`); the two differences that repeat most were fixed, each behind its own flag (`docs/FLAGS.md`).
- `shoprows`: every generic shophouse block is drawn lot by lot on its street walls (one paint per 5 m lot from the photographed paints, stepped parapet, pilaster bands, a canopy with a fascia per lot where there is room). The lot-by-lot frontage of MAP-REALISM-03 phase 2 existed for one rectangle in Padungan only; it now covers 7,197 of the 7,310 shophouse blocks (70,664 lots), with a wider rule for what counts as a street wall. `?shoprows=0` is the build before.
- `bwkerb`: the kerbs of trunk, primary and secondary roads are white with black blocks. Not on the Low preset. `?bwkerb=0` is the build before.
- Pairs: `generators/pairs/pairs.jpg`, `generators/pairs/<view>.jpg`. Gap list and scores: `generators/GAPS.md`; details and numbers: `generators/NOTES.md`.
- Scores are from a blind test this time (`tools/dev/blind-pair.ts`, sides shuffled, judged by a second model that did not know which side was which): the new build was chosen in 4 of 6 views, no difference seen in 2 (far rows, and a road where the kerb alone does not carry the likeness), the old build never.
- Budgets: the generic-building mesh of a dense shop chunk grows from about 3,000 to about 9,000 triangles near the camera (Satok -4_3: 3,302 -> 9,172; Penrissen -5_21: 1,935 -> 4,627); far chunks are identical. The whole of a near chunk was not totalled, so the +12 % rule is not shown either way: the phone decides. No new mesh, material, texture or draw call. Unit 649 / 649 (one pinned count re-derived: chunk 0_0 +228 triangles), e2e 22 / 22 (`district`, `driving`, `landmarks`, `m5-padungan`), build OK.
- Not done, seen in the same photographs: grass verges with hedges in place of the wide footpath beside main roads, signboards and name signs on the rows, parking in front of the rows, kampung lanes without kerb or drain, planted medians, yellow rumble bars. Tabuan Tranquility is outside the built world.

## 6. Lebuh Wayang (Theatre Street)

- The four photographs carry no position. Two are on this street: the stage with the green roof (placed at the east kerb opposite the Hong San Si Temple, on the street end of a mapped block) and the west row north of Jalan Ewe Hai (placed by the hostel mapped at "1 Wayang Street"). The other two are the gateway and stage of Yang Choon Tai on Carpenter Street, a finished landmark: surveyed (about 3.5 and 3), left. How each was placed: `wayang/GAPS.md`.
- Fixed: the opera stage the street is named after, where the game drew the end of a generic shop row (green tiled roof with a dragon ridge, open front under a teal awning, cafe tables, a black tent, potted shrubs, a lantern string; a plain shed over the rest of the block); the west row's six lots from the photograph (two storeys except the brown north lot; flat-topped louvre lot, black, salmon, white with a balcony, brown). Details: `wayang/NOTES.md`.
- Pairs: `wayang/pairs/pairs.jpg`, `wayang/pairs/<view>.jpg`. Before = `?wyfix=0`.
- Budgets: buildings of chunk 1_0 54,108 -> 51,266 triangles (-5.3 %), the stage 1,171 triangles in the existing dressing mesh; no new material, texture or draw call. Unit 653 / 653, e2e 12 / 12 (`district`, `landmarks`, `m5-carpenter`, `m5-waterfront`), build OK.
- Phone A/B owed: another session was benching the phone when this place closed. Off arm: `OFFQ=wyfix=0`.
- The corner lot is drawn yellow (its other face in a 2024 photograph); the 2015 photograph of this face shows it pink.
- Not built: the multi-storey car park behind the stage as a car park (it is a windowed tower block in the game; the generator has no car-park building), the 2015 boards of the row, street clutter, the east row (no photograph).

## 7. India Street

- A hand-built place already (night 1), so it was surveyed first from the six photographs' viewpoints and changed only where a photograph shows a clear gap. The full list: `india/GAPS.md`.
- The survey's first finding was not about India Street: at the High preset the canopy, its columns and the stalls drew black. The ambient-occlusion pass read every face whose stored normal points away from the camera as fully occluded. Fixed in the pass's normal material (`src/v5/pipeline.ts`); it also repairs a black gable on Lebuh Wayang. On nine views outside India Street 0.0 to 1.9 % of the pixels got clearly brighter and nothing else changed. This is very likely the cause of the rain tree's crown drawing black from below (the open item of place 4); that was not rechecked.
- Fixed from the photographs: the canopy is a flat deck of hexagon panes in a white frame (pale green, with yellow, green and dark panes) instead of a cloth vault; it runs 36 m further west, over the gateway, and ends in a raised lip over Jalan Market; two more columns carry it, and every column has four lower boughs; the gateway "Gerbang Perpaduan" stands in the west mouth (orange piers, yellow beam over a blue arch, honeycomb grilles, name board, tiled roof); The Rock Shop's lot is blue between a grey and an orange lot. Details: `india/NOTES.md`.
- Pairs: `india/pairs/pairs.jpg`, `india/pairs/<view>.jpg`. Before = `?infix=0` (which also puts the black faces back).
- Budgets: chunk -1_-1 at High, canopy 880 -> 5,256 triangles in the lane-marking mesh (2,072 at Low), structure 7,814 -> 8,566; no new material, texture or draw call. Unit 658 / 658, e2e 11 / 11 (`m5-india`, `district`, `landmarks`), build OK.
- Phone A/B owed: another session's `drive-bench` held the phone when this place closed. Off arm: `OFFQ=infix=0`. The Low preset has no ambient occlusion, so on the phone this measures the canopy (+1,192 triangles at Low) and the gateway only.
- Not built: the script "India Street Pedestrian Mall" in the arch, the floor's tile pattern, Lorong Ban Hock's stalls and sign, The Rock Shop's full-width fascia, the columns as clusters of tubes.

## 8. Jalan Gambier

- The Gambier row is part of the hand-built India Street place (night 1), so it was surveyed first from the photographs' viewpoints. Seven photographs: one shows the row (24 m of it, square on), one the floating mosque's name sign, four the river road by the Courthouse, one (2009) the inside of a derelict market shed 450 m to the west. The full list: `gambier/GAPS.md`.
- Fixed from the photograph of the row: it was a string of different shophouses with a parapet and an orange roof per lot; it is one building under one low roof of pale green sheet with a deep eave, red-brown piers, louvred openings under flat arches on the upper floor, pent roofs of clay tile or blue sheet over the pavement. The old mosque's gate stands in it (white portal, pointed green doorway, tiled panel with a medallion, curved board between two finials) on the lot at the mapped crossing; the boards and the white balustrade beside the gate are the photographed ones (boards are blank panels); a crossing is painted on the carriageway. The row is 6.1 m to the eave now (8.2 m before). Details: `gambier/NOTES.md`.
- The same form is carried along the whole Gambier frontage (about 270 m) by rule: only the 24 m around the gate are in a photograph.
- Fixed from the second photograph: the name sign of the floating mosque (cream plinth, three steel panels, a rail of letters, shrubs) on the riverside lawn. Its position is Approximate.
- Pairs: `gambier/pairs/pairs.jpg`, `gambier/pairs/<view>.jpg`. Before = `?gbfix=0`.
- Budgets: the block's row 4,714 -> 4,854 triangles near (232 -> 370 far), its roof 101 -> 127, the name sign 510 in the place's dressing mesh; no new material, texture or draw call. Unit 663 / 663, e2e 11 / 11 (`m5-india`, `district`, `landmarks`), build OK.
- Phone A/B owed. Off arm: `OFFQ=gbfix=0`.
- Not built: nose-in parking on an apron (the mapped carriageway has none), lettering, and everything on the river road by the Courthouse: white tents where the game draws four small houses by Square Tower, the white bank on Main Bazaar's corner (a grey block in the game), the stone-paved square (lawn in the game), the Brooke Memorial.

## 9. Jalan Bishopsgate: the lanterns

- The lane is hand-built (night 1) and read about 3.5 in place 3's survey; the one gap its two photographs show is the lanterns. Added: six lines of five red lanterns from row to row down to Main Bazaar, four larger ones by the west row at the Carpenter Street end, one line of small lamps above them. Details: `bishopsgate/NOTES.md`, gap list: `bishopsgate/GAPS.md`.
- Pairs: `bishopsgate/pairs/pairs.jpg`, `bishopsgate/pairs/<view>.jpg`. Before = `?bgfix=0`.
- Budgets: 918 triangles over two chunks in the existing dressing mesh; no new material, texture or draw call. Unit 666 / 666, e2e 11 / 11 (`district`, `landmarks`, `m5-carpenter`), build OK.
- Phone A/B owed. Off arm: `OFFQ=bgfix=0`.
- The photographs are from May 2015: whether the lanterns hang all year, and today, they do not show. Not built: hanging signboards, the lamp on its arm.

## Phone (Huawei, Low, full resolution, routes A, C, E, F; `perf-phone-1/`)

Order on-1, off-1, off-2, on-2 (off = `?streetfix=0`). p95 frame time in ms; the median was about 17 ms in every run.

| Route | on-1 | on-2 | off-1 | off-2 |
|---|---|---|---|---|
| A stationary | 35.8 | 37.0 | 35.6 | 35.9 |
| C block loop | 32.9 | 33.2 | 33.2 | 33.0 |
| E central loop | 31.5 | 31.9 | 29.1 | 31.3 |
| F fast trunk | 35.0 | 33.7 | 37.6 | 35.6 |

- No measurable change from the street fix: every on / off difference is inside the run-to-run spread of the same arm (E: 29.1 and 31.3 with it off).
- Routes A and F were over the 33 ms budget that night with the street fix off as well, so that is not this branch's doing. Worth a look on its own.
- Place 3 (Ewe Hai Street), second A/B, same order, off = `?ehfix=0` (`perf-phone-2/`), p95 ms:

| Route | on-1 | on-2 | off-1 | off-2 |
|---|---|---|---|---|
| A stationary | 36.7 | 35.2 | 35.4 | 35.1 |
| C block loop | 33.0 | 33.1 | 33.1 | 33.0 |
| E central loop | 31.7 | 30.1 | 25.8 | 30.2 |
| F fast trunk | 32.1 | 34.4 | 35.7 | 34.3 |

  No measurable change from place 3: C is identical, A and F overlap, and E's off arm alone spans 25.8 to 30.2. A and F are over 33 ms in both arms again.

- Place 4 (Jalan Padungan), third A/B, same order, off = `?pdfix=0` (`perf-phone-3/`), p95 ms; the median was 16.8 to 18.1 ms in every run:

| Route | on-1 | on-2 | off-1 | off-2 |
|---|---|---|---|---|
| A stationary | 37.3 | 36.9 | 33.9 | 34.7 |
| C block loop | 32.9 | 32.9 | 33.0 | 33.4 |
| E central loop | 30.3 | 31.5 | 31.0 | 29.6 |
| F fast trunk | 37.5 | 34.0 | 33.8 | 32.1 |

  C and E: no change. A and F read 1 to 3 ms higher with place 4 on, and the two arms do not overlap. That is not explained by what is drawn: route A stands on Jalan China, 1.3 km from the changed street, and both arms draw the same scene there (425 thousand triangles, 112 or 113 draw calls; F 125 thousand and 108 or 109). A is a 10 second sample, and it measured 35 to 37 ms in both arms of the two earlier A/Bs. Recorded as measured: not shown to be free, not shown to cost. A repeat of A and F would settle it.
- Place 5 (`shoprows`, `bwkerb`), fourth A/B, same order, off = `?shoprows=0&bwkerb=0` (`perf-phone-4/`), p95 ms; the median was 16.8 to 18.0 ms in every run:

| Route | on-1 | on-2 | off-1 | off-2 |
|---|---|---|---|---|
| A stationary | 35.3 | 36.0 | 37.1 | 35.7 |
| C block loop | 33.2 | 32.9 | 33.3 | 33.2 |
| E central loop | 29.6 | 31.2 | 29.4 | 29.5 |
| F fast trunk | 36.8 | 35.5 | 34.3 | 37.1 |

  No measurable change on these routes: every on / off difference is inside the spread of one arm. Two limits. The painted kerb is not drawn on Low, so this measures the shop rows only. And the four routes run through the old town and along a trunk road, where there are few generic shop blocks: the most triangles drawn are the same in both arms (A 426 / 425 thousand, C 486 / 487, E 569 / 568, F 125 / 123). The dense shop districts (Satok, Penrissen) are on no bench route, so their cost on the phone is not measured.
  This build has place 4 in both arms and A reads 35.3 to 37.1 ms in all four runs: the 33.9 and 34.7 of place 4's off arm look like the odd ones out, which points to run-to-run spread for that A/B's difference on A (F is still open).

## What is left

- Old town: the river road by the Courthouse (gambier-04 to -07: tents by Square Tower, the white bank on the corner, the paved square, the Brooke Memorial) and nose-in parking on Jalan Gambier (section 8 above); on Lebuh Wayang the car park behind the stage and the east row; on India Street the floor, Lorong Ban Hock and the arch's script (section 7 above); the phone A/B of places 6 to 9 (`OFFQ=wyfix=0`, `OFFQ=infix=0`, `OFFQ=gbfix=0`, `OFFQ=bgfix=0`): another session's `drive-bench` held the phone through the whole third run of 2026-12-05 as well.
- Padungan: the Cat Column junction, the rest of file 03 (section 4 above).
- West, north bank, south: the repeating gaps not fixed (section 5 above); the painted kerb on the Low preset; a phone measurement in a dense shop district (no bench route goes through one).
- City-wide: a rain tree's crown drew black from directly below; place 7's fix at the High preset very likely cures it, not rechecked.
- Waterfront: see the list above.
- Main Bazaar: street clutter (cables, banners, hanging signs), board artwork, the plaster ornament of Nos 32 and 45, the side-street face of the corner block.

## What could not be settled

- Nos 1-25 of Main Bazaar have no frontal photograph: they stay Approximate.
- The house numbers of the corner block (drawn as Nos 72-73) are counted, not read.
- Ewe Hai Street: the paint of the middle lots of both rows, the temple's plan, where the lantern strings hang.
- Waterfront: the positions of the eight placed structures (good to about 8 m), and whether the 2019 kiosks still stand.
- Jalan Padungan: the lots west of the white block, the number and stations of lantern strings and trees.
- Which shop lot has which paint (drawn from the photographed paints by a hash), and whether every secondary road's kerb is painted.
- Lebuh Wayang: that the stage stands exactly on the street end of the mapped block (placed from what is behind it in the photographs), what the rest of that block is, the row's paints today (the photograph is from 2015).
- India Street: where exactly the gateway stands and how far the canopy reaches over Jalan Market (the photographs' positions are metres off); the canopy's east end (no photograph).
- Jalan Gambier: whether the row outside the photographed 24 m looks the same; where the gate stands to better than a lot (the mapped lane meets the road 16 m east of the mapped crossing); where the floating mosque's name sign stands; what stands on the old market shed's site today.
- Jalan Bishopsgate: how many lines of lanterns there are and where, and whether they hang all year (the photographs are from May 2015).
- Scores of places 1 to 4 and 6 to 9 are the author's own reading of before | after | photograph, not a blind test; place 5's six pairs were judged blind.
