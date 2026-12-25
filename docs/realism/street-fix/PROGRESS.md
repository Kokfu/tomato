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
- Phone A/B (`OFFQ=wyfix=0`, `perf-phone-8/`, 2026-12-07): no measurable change on the bench routes; see "Phone, 2026-12-07" near the end.
- The corner lot is drawn yellow (its other face in a 2024 photograph); the 2015 photograph of this face shows it pink.
- Not built: the multi-storey car park behind the stage as a car park (it is a windowed tower block in the game; the generator has no car-park building), the 2015 boards of the row, street clutter, the east row (no photograph).

## 7. India Street

- A hand-built place already (night 1), so it was surveyed first from the six photographs' viewpoints and changed only where a photograph shows a clear gap. The full list: `india/GAPS.md`.
- The survey's first finding was not about India Street: at the High preset the canopy, its columns and the stalls drew black. The ambient-occlusion pass read every face whose stored normal points away from the camera as fully occluded. Fixed in the pass's normal material (`src/v5/pipeline.ts`); it also repairs a black gable on Lebuh Wayang. On nine views outside India Street 0.0 to 1.9 % of the pixels got clearly brighter and nothing else changed. This is very likely the cause of the rain tree's crown drawing black from below (the open item of place 4); that was not rechecked.
- Fixed from the photographs: the canopy is a flat deck of hexagon panes in a white frame (pale green, with yellow, green and dark panes) instead of a cloth vault; it runs 36 m further west, over the gateway, and ends in a raised lip over Jalan Market; two more columns carry it, and every column has four lower boughs; the gateway "Gerbang Perpaduan" stands in the west mouth (orange piers, yellow beam over a blue arch, honeycomb grilles, name board, tiled roof); The Rock Shop's lot is blue between a grey and an orange lot. Details: `india/NOTES.md`.
- Pairs: `india/pairs/pairs.jpg`, `india/pairs/<view>.jpg`. Before = `?infix=0` (which also puts the black faces back).
- Budgets: chunk -1_-1 at High, canopy 880 -> 5,256 triangles in the lane-marking mesh (2,072 at Low), structure 7,814 -> 8,566; no new material, texture or draw call. Unit 658 / 658, e2e 11 / 11 (`m5-india`, `district`, `landmarks`), build OK.
- Phone A/B (`OFFQ=infix=0`, `perf-phone-9/`, 2026-12-07): no measurable change on the bench routes; see "Phone, 2026-12-07" near the end. The Low preset has no ambient occlusion, so on the phone this measures the canopy (+1,192 triangles at Low) and the gateway only.
- Not built: the script "India Street Pedestrian Mall" in the arch, the floor's tile pattern, Lorong Ban Hock's stalls and sign, The Rock Shop's full-width fascia, the columns as clusters of tubes.

## 8. Jalan Gambier

- The Gambier row is part of the hand-built India Street place (night 1), so it was surveyed first from the photographs' viewpoints. Seven photographs: one shows the row (24 m of it, square on), one the floating mosque's name sign, four the river road by the Courthouse, one (2009) the inside of a derelict market shed 450 m to the west. The full list: `gambier/GAPS.md`.
- Fixed from the photograph of the row: it was a string of different shophouses with a parapet and an orange roof per lot; it is one building under one low roof of pale green sheet with a deep eave, red-brown piers, louvred openings under flat arches on the upper floor, pent roofs of clay tile or blue sheet over the pavement. The old mosque's gate stands in it (white portal, pointed green doorway, tiled panel with a medallion, curved board between two finials) on the lot at the mapped crossing; the boards and the white balustrade beside the gate are the photographed ones (boards are blank panels); a crossing is painted on the carriageway. The row is 6.1 m to the eave now (8.2 m before). Details: `gambier/NOTES.md`.
- The same form is carried along the whole Gambier frontage (about 270 m) by rule: only the 24 m around the gate are in a photograph.
- Fixed from the second photograph: the name sign of the floating mosque (cream plinth, three steel panels, a rail of letters, shrubs) on the riverside lawn. Its position is Approximate.
- Pairs: `gambier/pairs/pairs.jpg`, `gambier/pairs/<view>.jpg`. Before = `?gbfix=0`.
- Budgets: the block's row 4,714 -> 4,854 triangles near (232 -> 370 far), its roof 101 -> 127, the name sign 510 in the place's dressing mesh; no new material, texture or draw call. Unit 663 / 663, e2e 11 / 11 (`m5-india`, `district`, `landmarks`), build OK.
- Phone A/B (`OFFQ=gbfix=0`, `perf-phone-10/`, 2026-12-07): no measurable change on the bench routes; see "Phone, 2026-12-07" near the end.
- Not built: nose-in parking on an apron (the mapped carriageway has none), lettering, and everything on the river road by the Courthouse: white tents where the game draws four small houses by Square Tower, the white bank on Main Bazaar's corner (a grey block in the game), the stone-paved square (lawn in the game), the Brooke Memorial.

## 9. Jalan Bishopsgate: the lanterns

- The lane is hand-built (night 1) and read about 3.5 in place 3's survey; the one gap its two photographs show is the lanterns. Added: six lines of five red lanterns from row to row down to Main Bazaar, four larger ones by the west row at the Carpenter Street end, one line of small lamps above them. Details: `bishopsgate/NOTES.md`, gap list: `bishopsgate/GAPS.md`.
- Pairs: `bishopsgate/pairs/pairs.jpg`, `bishopsgate/pairs/<view>.jpg`. Before = `?bgfix=0`.
- Budgets: 918 triangles over two chunks in the existing dressing mesh; no new material, texture or draw call. Unit 666 / 666, e2e 11 / 11 (`district`, `landmarks`, `m5-carpenter`), build OK.
- Phone A/B (`OFFQ=bgfix=0`, `perf-phone-11/`, 2026-12-07): no measurable change on the bench routes; see "Phone, 2026-12-07" near the end.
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
  (Looked at 2026-12-05, `docs/perf-phone/NIGHT-BENCH.md`: these runs had the game's clock running on the phone, so E
  and F ran into dusk and night; with a dry day pinned the same builds measure A 35-36, C 33, E 22, F 21, as on 12-04.
  The on / off comparisons above are still fair: both arms ran at the same game hours.)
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

- Old town: the river road by the Courthouse (gambier-04 to -07: tents by Square Tower, the white bank on the corner, the paved square, the Brooke Memorial) and nose-in parking on Jalan Gambier (section 8 above); on Lebuh Wayang the car park behind the stage and the east row; on India Street the floor, Lorong Ban Hock and the arch's script (section 7 above); the phone A/B of places 6 to 9 was owed when this was written and was run on 2026-12-07 (no measurable change; "Phone, 2026-12-07" near the end).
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

# Round 2 (the night of 2026-12-05)

Branch `claude/street-fix-2`, in its own worktree, cut from `night/city-realism-2` at bd84342. Nothing merged into `night/city-realism-2` or `main`, nothing pushed. Flag for the trees: `trees` (`docs/FLAGS.md`).

**Read this first: the base.** The round-2 brief was written as if round 1 had stopped after place 5. It had not: places 6 to 9 (Lebuh Wayang, India Street, Jalan Gambier, the Bishopsgate lanterns) were done on `claude/street-fix`, local and unmerged. This branch was cut from `night/city-realism-2` as the brief says and `claude/street-fix` was then merged into it (1ee7260a, no conflicts), so round 2 stands on places 1 to 9. Merging `claude/street-fix-2` therefore brings `claude/street-fix` with it; `claude/street-fix` needs no merge of its own.

## Round 2 at a glance

| # | What | State | Commit |
|---|---|---|---|
| R2-1 | Bug: Jalan Ewe Hai's traffic drove along the old centre line | Fixed | ba158c90 |
| R2-2 | Bug: a rain tree's crown black from below | Fixed (the cause was cured by place 7; now tied to `trees` as well) | with R2-3 |
| R2-3 | The trees package (`trees`) | Done; blind verdict in; phone A/B: no measurable change | 49fa5546 |
| 10 | The edge of Padang Merdeka | Done (trees, kerb, lamps); buildings left; phone A/B: no measurable change | c5a82b58 |
| 11 | The Cat Column junction and the Great Cat's garden | Done; phone A/B: no measurable change | 4840090b |
| 12 | Jalan Padungan east of the gate (the dual carriageway) | Done (trees, median, kerb, lamps, footbridge, shelters); buildings left; phone A/B: no measurable change | 755053f1 |
| 13 | Jalan Tunku Abdul Rahman's hotel side and the Tua Pek Kong temple's wall | Done (paver footpath, rail, hedge, palms, tower, temple wall); the temple model and the podium left; phone A/B: no measurable change | 3188d911 |
| 14 | The two temples of the east (Kaliamman, Lim Fah San's gate and wall) | Done (wall, gate, towers, hall; gate, compound wall, fence); Lim Fah San's halls left; phone A/B: no measurable change | 13ebfa21 |

## R2-1. Jalan Ewe Hai: traffic on the redrawn street

- Two causes, both fixed. (a) `drive-graph.json` still carried the mapped centre line, up to 2.9 m north of the carriageway place 3 drew. `patchEweHaiGraph` (`src/world/district/eweHaiGraph.ts`) replaces that one edge's shape with the redrawn line when the car graph is loaded (`src/ui/Router.ts`); the file on disk is untouched, and with `?ehfix=0` or `?streetfix=0` nothing is patched. (b) Traffic keeps left of a one-way road's centre line by a quarter of its width when the road is 6.2 m or wider; Ewe Hai is 7.4 m between kerbs but only 3.4 m between its parking bays, so cars drove in the north bays. `ehLaneWidth` gives the traffic the lane's width there.
- Measured in the running game (`tools/dev/street-fix/eh-traffic.mts`, 90 s of traffic): before, vehicles 0.51 to 2.86 m north of the lane's centre; after, within 0.04 m of it.
- Proof that nothing else moved (`tests/unit/streetfix-ewehai-graph.test.ts`, 7 tests): only edge 1054 changes and its end nodes do not; a GPS route through the street, every job and every ride stop resolve as before; 200 city-wide trips have identical routes and lengths apart from the 3 that use the street (shorter by the line's 1.2 m).

## R2-2 and R2-3. The trees

Notes: `trees/NOTES.md`; gap list, scores and both blind rounds: `trees/GAPS.md`; sheets: `trees/pairs/pairs.jpg` (High), `trees/pairs-low/pairs.jpg` (Low).

- Built from the plan on `antigravity/trees-plan` (options A, B, D, the royal palm, the wind); none of its prototype code was merged or copied.
- **What you will see.** Rain trees with a flared bole, five crooked limbs and an umbrella of eleven clumps with sky between them (it was two or three discs on a V). Round-headed trees in two shapes on tapered trunks with a root flare. Rows of royal palms on the Petra Jaya median (38), on the first 460 m of the approach to it (42) and on the north verge at Jalan Padungan's far east end (36). Every crown yellower in the sun and darker, still green, underneath; trees differ more from one to the next. On Medium and High: bark, leaf noise without the slanted bands, crowns and fronds that sway. From under a crown: green, with sky between the clumps (it was one flat ceiling, black on High before place 7).
- **Honest scores.** Mine, nine views: 2.1 before, 2.8 after. Two blind rounds by subagents (18 sheets each, sides shuffled): the new trees were preferred on 12 of 18 sheets in round 1 (old on 2, both at low confidence; 4 ties), and after acting on round 1's defects on 16 of 18 in round 2 (old on 1, low confidence; 1 tie). Mean blind score in round 2: High 2.1 -> 2.9, Low 2.0 -> 2.7. No sheet scored above 3 in either round: the trees are better, and still a game's trees. What is still wrong, in the judges' order: crowns are coarse lumps with no leaf outline; limbs end in points; palm fronds are flat straps; a few colour outliers.
- **Cost.** One tree: rain 516 -> 666 triangles, round 112 -> 140 or 160, coconut palm 114 -> 134, royal palm 408 (116 in the city). Low preset: no new draw call, material or texture; triangles drawn +1.5 % to +10.5 % in seven of the nine views, +16 % at Padungan east and +20 % at Petra Jaya (over the 12 % guideline: the palm rows and woods). High preset: up to three more instanced meshes a chunk; where a view holds a wood the triangle count rises by a quarter to two thirds (Waterfront 883 -> 1,478 thousand with the far bank in view). The desktop held its 60 frames a second in every shot; a High drive bench was not run.
- **Left out on purpose**: leaf cards (the plan's phone numbers allow them on Low, but they cost a draw call a chunk there and need an occlusion fix on High: your call), far-tree impostors, shade decals, terrain-baked shade.
- Verify: typecheck clean; unit 680/680; e2e 21/21, run before the last colour and limb-tip tweaks (`district`, `landmarks`, `m5-padungan`, `m5-waterfront`, `shader-prep`, `touch-lowprep`, `m6-daynight`, `gps`); build OK.

### Phone A/B of the trees (`perf-phone-5/`)

`OFFQ=trees=0`, Low preset, full resolution, day, no rain, routes A, C, E, F, order on-1, off-1, off-2, on-2. p95 frame time in ms:

| Route | on-1 | on-2 | off-1 | off-2 | most triangles on / off (thousand) |
|---|---|---|---|---|---|
| A stationary | 35.5 | 35.7 | 36.9 | 35.8 | 439 / 425 |
| C block loop | 32.9 | 32.9 | 32.9 | 33.0 | 522 / 503 |
| E central loop | 21.4 | 21.4 | 21.3 | 21.5 | 576 / 563 |
| F fast trunk | 20.8 | 20.7 | 20.3 | 20.6 | 164 / 131 |

Median 16.7 to 18.2 ms in every arm. **No measurable change**: the two arms differ by less than the two runs of one arm on A, C and E; on F the trees arm is 0.3 ms slower at p95 (20.75 against 20.45), with 25 % more triangles on that route (the royal palm rows and roadside woods), still inside the 33 ms frame. Routes A and C read 35 and 33 ms in both arms, as in round 1's four benches: that is the phone's known state on those routes, not this change.
Caveats: the bench's build had the heavier rain tree (996 triangles; the committed one is 666), so the committed build costs less than measured; the first attempt failed with the phone's screen off (the page never became ready); the phone was woken and all four arms are from the retry, whose arm on-1 started with the processor above the 42 C cool-down target (45 to 47 C; its numbers match on-2, so it is kept); the desktop was taking shots during the bench (it only serves the files).


## 10. The edge of Padang Merdeka (2.0 -> 2.8; the seven views of the Padang itself 2.1 -> 3.2)

Notes: `padang/NOTES.md`; gaps and scores: `padang/GAPS.md`; sheets: `padang/pairs/pairs.jpg` (High), `padang/pairs-low/pairs.jpg`. Diagnostic: `?pmfix=0`.

- **What you will see.** The Padang is an open lawn under a ring of 46 very large rain trees (crowns 19 to 30 m across) that reach over Jalan Barrack and Jalan Tun Abang Haji Openg, where about 160 small round trees stood. On the Padang's side of the three roads next to the lawn: a kerb in black and white blocks with grass behind it (a paved footpath and a wide open drain before). The lamps by the lawn are dark green posts with two arms.
- **How.** The trees come from the measured canopy: the tallest crown tops become rain trees, each taking in the tops round it and drawn as wide as what it took in (`src/world/district/padang.ts`); the same giants on Low, Medium, High and in far chunks. The kerb is a new layout of the street-edge generator, used only where a kerb lies within 7.5 m of the lawn's mapped outline.
- **Honest limits.** Every giant is the kit's one rain tree, scaled: flatter than the real crowns, trunks upright and under the measured tops rather than at the kerb. Not done: the buildings round the Padang (the white colonial row on Jalan Barrack, Plaza Merdeka, the Post Office from this side), the path inside the lawn, the fence with white posts, the bend's brick pavement and hedge. Jalan McDougall's own kerbs are not next to the lawn and keep the generator's layout. No blind round for this place.
- **Cost.** Low: +1 % to +6 % triangles in the eight views measured, no new draw call, material or texture. High: unchanged or lower (46 trees in the shadow and occlusion passes in place of 163). Chunk 0_0's pin -70.
- Verify: typecheck clean; unit 684/684; e2e 21/21 (three timed out loading while the desktop was busy with shots and a build, and pass on an idle one); build OK.
- Phone A/B (`OFFQ=pmfix=0`, `perf-phone-6/`, Low, full resolution, day pinned, order on-1, off-1, off-2, on-2; finished 00:22 on 2026-12-06). p95 in ms, on-1 / on-2 against off-1 / off-2: A 36.0 / 37.2 against 34.6 / 36.6; C 32.9 / 32.7 against 32.9 / 32.8; E 21.7 / 21.7 against 21.4 / 21.7; F 20.7 / 21.0 against 20.7 / 21.0. Median 16.7 to 17.6 ms in every arm. **No measurable change**: on C, E and F the arms are equal; on A (the route that looks at the Padang) the two off runs differ by 2.0 ms and the arms' means by 1.0 ms, inside that spread. Most triangles on A: 440 thousand on, 432 off.

## 11. The Cat Column junction and the Great Cat's garden (five photographed views 2.3 -> 3.1)

Notes: `padungan-cats/NOTES.md`; gaps and scores: `padungan-cats/GAPS.md`; sheets: `padungan-cats/pairs/pairs.jpg` (High), `padungan-cats/pairs-low/pairs.jpg`. Diagnostic: `?ctfix=0`. These are the two ends of Jalan Padungan that place 4 surveyed and left.

- **What you will see.** The Cat Column as in the photograph: 9.3 m, the four white cats sitting on a wide slab 1.5 m up (they sat at its foot), a shaft with a raised relief, a capital of leaves and red flowers, a gold ribbon with scrolls under the blue crenellated block; it stands on a grass island with clipped ixora in flower. East of it the Kapit Hotel is three storeys, white with pink panels beside its windows and brown ledges. Across the junction the corner house is dark with a dark gable end, then a slate-blue, a green and a lilac lot; 21bistro is dark grey. Red lantern strings now run from the junction all the way to the gate. At the gate the Great Cat sits in a garden (bare earth, a horseshoe bed edged with upright logs, striped grasses, ixora, tall shrubs, the small clipped tree in its own bed, a white plinth with a plaque), with pink ears, nose and paw; six tall dark columnar trees stand by the gate's south end.
- **How.** One rule file (`src/world/district/padunganCats.ts`); the column and the garden are drawn into the two landmark meshes that were there, the strings and the hotel's panels into the chunks' structure mesh, the lots through the shophouse builder's lot table. The island's outline is whatever the mapped carriageways leave free. The hotel's third storey is a chunk patch at load.
- **Honest limits.** The column's measures are read off one photograph (no measured source); its key-fret relief is raised diamonds and the arms on its block are gold bars. The white hall with pointed windows north-west of the column is not drawn (it is not mapped as a building of its own). No junction paint, zebra crossing or signals. The hotel's Jalan Padungan face is inferred from its photographed west face. The Great Cat is still 2.5 m (it looks larger in the photograph; no measured height). The garden's planting is coarse lumps. No blind round for this place.
- **Cost.** Low: +0.2 % to +3.3 % triangles in the seven views measured; no new mesh, material or texture. About 6 thousand triangles in all. High: inside the run-to-run noise.
- Verify: typecheck clean; unit 691 / 691; e2e 17 / 17 (`district`, `landmarks`, `m5-padungan`, `icons`, `which-cat`; `m5-padungan` pinned the column under 9.5 m and now allows 10); build OK.
- Phone A/B (`OFFQ=ctfix=0`, `perf-phone-7/`, 2026-12-07): no measurable change on the bench routes; see "Phone, 2026-12-07" near the end.

## 12. Jalan Padungan east of the gate, the dual carriageway (eight photographed views 2.1 -> 3.1)

Notes: `padungan-east/NOTES.md`; gaps and scores: `padungan-east/GAPS.md`; sheets: `padungan-east/pairs/pairs.jpg` (High), `padungan-east/pairs-low/pairs.jpg`. Diagnostic: `?pefix=0`. The survey's item (a): about 700 m from the Jalan Petanak junction to where the street turns south.

- **What you will see.** North of the eastbound carriageway a kerb in black and white blocks and grass (a paved footpath, an open drain and a row of lamp columns before), with 14 very large rain trees right behind the kerb, their crowns over the road, and clumps of palms between them. The median is a clipped hedge behind each kerb with breaks, and behind it bushy palms, dark red cordylines, round bushes and a few tall slim trees; its lamp columns stand at its two edges and carry a pair of banners (the twin-arm columns down its middle and the columns on the outer kerbs are gone). West of the footbridge the median is plain grass, as photographed. The footbridge is a level covered deck on buff-yellow piers with flared heads, planters along its edge and a stair down along the road at each end, and you can walk over it (it was a bare ramp up to a point and down again). The two bus shelters have a pale curved roof and stand on a pad in the grass, a narrow footpath leading to them.
- **How.** One rule file (`src/world/district/padunganEast.ts`) and one mesh builder (`PadunganEastMesh.ts`) that draws into the chunks' structure mesh and paving layer. The rain trees come from the measured canopy by place 10's rule (12 of them; two more by rule at the footbridge, where the height map has no tops). The kerb is place 10's verge layout. The footbridge's mapped way and its walkable decks are re-shaped by a chunk patch at load, so the surface you walk on is the one drawn.
- **Honest limits.** Where each plant of the median stands is by rule, and the plants are coarse. The palms on the strip are the kit's single-stem palm (the photographs' is bushy, many-stemmed). Every measure of the footbridge is read off one photograph against the cars under it; its south stair is inferred (no photograph shows it). The banners are plain colour fields. Not done: the Shell station (no footprint is mapped), the white hotel block and the steel fence behind the verge, the stadium's fence and masts, direction signs, parking in front of the rows. The view at the Shell station stays at 2. On the Low preset no kerb is painted. No blind round for this place.
- **Cost.** Low: +3.5 % to +11.0 % triangles in the 12 views measured (the two highest: looking west along the median and from the air over the west end); draw calls unchanged; no new mesh, material or texture. About 7 thousand triangles in four chunks, of which the footbridge is 960 at every detail level. High: inside the run-to-run noise.
- Verify: typecheck clean; unit 703 / 703; e2e 19 / 19 (`district`, `landmarks`, `m5-padungan`, `m5-waterfront`, `shader-prep`, `touch-lowprep`, `gps`), and `district` and `m5-padungan` again (6 / 6) after the median's planting was cut back to its photographed start; build OK.
- Phone A/B (`OFFQ=pefix=0`, `perf-phone-12/`, 2026-12-07): no measurable change on the bench routes, which see little of this place; see "Phone, 2026-12-07, second sitting" near the end.

## 13. Jalan Tunku Abdul Rahman's hotel side and the Tua Pek Kong temple's wall (six photographed views 1.5 -> 3.1)

Notes: `tunku-abdul-rahman/NOTES.md`; gaps and scores: `tunku-abdul-rahman/GAPS.md`; sheets: `tunku-abdul-rahman/pairs/pairs.jpg` (High), `tunku-abdul-rahman/pairs-low/pairs.jpg`. Diagnostic: `?tafix=0`. The survey's item (b): the street's south side from the junction with Main Bazaar and Jalan Temple to Jalan Borneo, about 250 m, and the temple at the junction.

- **A correction first.** The research file and the survey name the temple at this junction "Hong San Si". The temple mapped where the two photographs stand is the Tua Pek Kong, which the game already had as a landmark; Hong San Si is at the top of Lebuh Wayang. The wall was added to the Tua Pek Kong.
- **What you will see.** In front of the hotel a footpath of red-brown pavers 3 m wide behind a kerb in black and white blocks (a narrow pale footpath and an open drain before), a galvanised guard rail in groups of panels at the kerb, a clipped hedge behind the footpath, slim posts with a solar panel, and tall palms on the lawn. The hotel is a white tower of 15 balcony storeys with a plain stair core at its east end (it was a grey slab 15 m high). The temple stands 2.4 m above the street on a terrace with a round corner, behind a wall with a red base, a blue band of relief with six dragons, white waves and clouds, a grey stone balustrade and pennants; the ground in front is red brick, and a stair on the plot's south-west side leads up.
- **How.** One rule file (`src/world/district/tunkuAbdulRahman.ts`), one mesh builder (`TunkuAbdulRahmanMesh.ts`) that draws into the chunks' structure mesh and paving layer, a new layout of the street-edge generator used only on this kerb, and the wall as part of the temple's landmark model (`src/world/landmarks/tuaPekKong.ts`).
- **Honest limits.** The tower's place and depth on the footprint and its height (15 storeys of 3.2 m over a 9 m podium, counted off two photographs) are approximate; its balconies are straight bands; the podium below it is still the generator's grey slab and the lawn is flat. The rail's panels, the hedge's ends, the posts and the palms are placed by rule. The relief is a rule, not a copy of the real one; the temple above the wall is the earlier plain model, without its pagoda roof or conifers. The stair is inferred (no photograph shows that side). The yellow edge line is not drawn. Three of the nine photographs (Jalan Borneo's footpath, the mall, the car park and its mural) lie outside the place and stay at 1.5; over all nine the mean goes from 1.5 to 2.6. Cameras of three photographs were moved from the carriageway onto the footpath where they were taken, and one recorded bearing was turned round (`GAPS.md` says which). On the Low preset no kerb is painted and the rail, hedge and posts are near-chunk detail. No blind round for this place.
- **Cost.** Low: +1.4 % to +9.2 % triangles in the 13 views measured (the two highest: the footpath from the air and the tower from the far kerb); draw calls unchanged (one view +1); no new mesh, material or texture. About 6 thousand triangles in two chunks, nearly all of it the tower (570 when far). High: inside the run-to-run noise.
- Verify: typecheck clean; unit 711 / 711; e2e 19 / 19 (`district`, `landmarks`, `m5-padungan`, `m5-waterfront`, `shader-prep`, `touch-lowprep`, `gps`); build OK.
- Phone A/B (`OFFQ=tafix=0`, `perf-phone-13/`, 2026-12-07): no measurable change on the bench routes, which see little of this place; see "Phone, 2026-12-07, second sitting" near the end.

## 14. The two temples of the east: Kaliamman on Jalan Ban Hock, Lim Fah San on Jalan Tabuan (three photographed views 1.0 -> 3.2)

Notes: `temples/NOTES.md`; gaps and scores: `temples/GAPS.md`; sheets: `temples/pairs/pairs.jpg` (High), `temples/pairs-low/pairs.jpg`. Diagnostic: `?tmfix=0`. The survey's item (c). One photograph of the first temple, two of the second.

- **What you will see.** South of Jalan Ban Hock, where a plain gabled hall stood on grass: a street wall of maroon piers and cream panels with an orange name board beside the gate, a lamp, a small lion and an arched grille on it; through the gate a paved forecourt, an open hall under a curved metal roof, a stone tower in three tiers with a bulb dome, a domed shrine and a taller tower in coloured tiers. On Jalan Tabuan, where there were sheds on grass: a Chinese gate with two tiled roofs, a yellow name board, dragons on the ridge, paired red columns and two lanterns over the temple's entrance road, and beside it a long compound wall, pale green over pale yellow with a maroon rail, a row of grilled windows and a ridge of tiles, a low red fence with a yellow fret in front.
- **The second temple has a name.** The research file calls it "the temple on Jalan Tabuan"; the map and the gate's own board say Lim Fah San.
- **How.** One rule file (`src/world/district/temples.ts`). Kaliamman is a landmark model (`src/world/landmarks/kaliamman.ts`) that replaces the generator's hall on the mapped footprint. Lim Fah San's gate, wall and fence are drawn into the chunk's structure mesh (`TemplesMesh.ts`), the gate at every detail level.
- **Where the cameras stand.** None of the three photographs was where the survey had it. The Kaliamman frame's recorded position is the temple itself and its bearing points away; the camera was put on the street in front of the gate. The Tabuan frames come from a moving car through an unrecorded wide lens; read against the cars in them the wall and gate are about 11 m away, and cars show through the wall's windows, so the wall stands between the street and the mapped service road (the first build had it behind that road, and the gate a third larger; both were redone). `temples/GAPS.md` says what was moved.
- **Honest limits.** Everything is placed and sized from three frames: where the Kaliamman towers and hall stand inside the compound, every height, the gate's measures, the wall's length beyond the 25 m photographed. The towers are plain tiers with blocks where the real ones are covered in sculpture. Lim Fah San's own halls are still the generator's sheds behind the wall; the filling station beside the gate, the lay-by, the lantern columns and the big tree at Kaliamman are not drawn. Lettering is not reproduced (strips and marks stand for it). The walls, gate piers and the stone tower do not block the player. No blind round for this place.
- **Cost.** Low: +1.1 % to +3.1 % triangles in the 7 views measured; draw calls the same or one more (the Kaliamman model is its own mesh on the shared landmark material); no new material or texture. Kaliamman about 2,200 triangles, the gate 400, the wall and fence 1,800 in the near chunk. High: inside the run-to-run noise.
- Verify: typecheck clean; unit 717 / 717; e2e 19 / 19 (`district`, `landmarks`, `m5-padungan`, `m5-waterfront`, `shader-prep`, `touch-lowprep`, `gps`); build OK.
- Phone A/B (`OFFQ=tmfix=0`, `perf-phone-14/`, 2026-12-07): no measurable change on the bench routes, which see little of this place; see "Phone, 2026-12-07, second sitting" near the end.

## Phone, 2026-12-07: the owed A/Bs of places 11 and 6 to 9 (`perf-phone-7/` to `perf-phone-11/`)

Run by the session that coordinates this round, through a subagent, 00:32 to 04:38 (commit 3484e773). Tables and verdicts: `perf-phone-7/OWED-AB-RESULTS.md`; arm files in the five folders.
Setup: the phone, Low preset, full resolution, day and dry weather pinned in both arms, routes A, C, E, F, arm order on-1, off-1, off-2, on-2, a build of e7044a61 (the head before place 12). p95 in ms, on-1 / on-2 against off-1 / off-2:

| Place | Off arm | Folder | A stationary | C block loop | E central loop | F fast trunk |
|---|---|---|---|---|---|---|
| 11 The Cat Column junction | `ctfix=0` | `perf-phone-7/` | 35.6 / 35.2 against 35.1 / 35.6 | 32.8 / 32.8 against 32.9 / 32.8 | 21.7 / 21.7 against 21.5 / 21.5 | 20.4 / 20.8 against 20.8 / 20.1 |
| 6 Lebuh Wayang | `wyfix=0` | `perf-phone-8/` | 35.7 / 35.4 against 34.2 / 36.0 | 33.1 / 33.2 against 32.8 / 33.1 | 21.3 / 21.5 against 21.4 / 21.7 | 20.4 / 20.7 against 20.6 / 20.2 |
| 7 India Street | `infix=0` | `perf-phone-9/` | 35.3 / 35.0 against 36.4 / 36.4 | 32.9 / 32.8 against 32.9 / 33.2 | 21.8 / 21.5 against 21.5 / 21.6 | 20.7 / 20.8 against 20.7 / 20.6 |
| 8 Jalan Gambier | `gbfix=0` | `perf-phone-10/` | 36.7 / 37.3 against 35.9 / 35.6 | 32.9 / 32.6 against 32.6 / 33.2 | 21.8 / 21.2 against 21.8 / 21.8 | 20.7 / 20.6 against 20.5 / 20.7 |
| 9 Jalan Bishopsgate | `bgfix=0` | `perf-phone-11/` | 35.1 / 34.7 against 36.3 / 36.3 | 32.7 / 32.5 against 32.8 / 32.9 | 21.6 / 21.6 against 21.5 / 21.3 | 20.6 / 20.7 against 20.8 / 20.7 |

**No measurable change** for all five on these routes.

- Route A. In the A/Bs of places 7, 8 and 9 the arms differ by 1.25 to 1.4 ms on the stationary route, and the sign changes (the default faster, slower, faster) with the same triangle count in both arms (440 thousand). The ten "on" arms are one unchanged build measured ten times, and they span 34.7 to 37.3 ms on that route. So this is drift between sittings, not the places.
- Not verified: that each `=0` parameter changed the scene on the phone. On route A the triangle counts are the same in both arms of every A/B, so the bench does not show that the route sees these places at all; as in round 1, "no measurable change" holds for the four bench routes only.

## Phone, 2026-12-07, second sitting: the A/Bs of places 12, 13 and 14 (`perf-phone-12/` to `perf-phone-14/`)

Run by the session that coordinates this round, through a subagent, 04:43 to 07:01, one sitting, no restart, no failed arm (commit 97fc4d1c). Tables, means and verdict: `perf-phone-12/OWED-AB-RESULTS.md`; arm files in the three folders.
Setup: as in the section above, on a build of 70c7068b (the head after place 14). p95 in ms, on-1 / on-2 against off-1 / off-2:

| Place | Off arm | Folder | A stationary | C block loop | E central loop | F fast trunk |
|---|---|---|---|---|---|---|
| 12 Jalan Padungan east | `pefix=0` | `perf-phone-12/` | 36.2 / 36.9 against 36.0 / 35.4 | 32.9 / 33.3 against 32.8 / 32.8 | 21.6 / 21.5 against 21.5 / 21.7 | 20.4 / 20.4 against 20.5 / 20.6 |
| 13 Jalan Tunku Abdul Rahman | `tafix=0` | `perf-phone-13/` | 37.6 / 34.9 against 36.2 / 36.0 | 32.8 / 33.0 against 33.3 / 33.1 | 21.6 / 21.7 against 21.5 / 21.6 | 20.7 / 20.9 against 20.4 / 20.6 |
| 14 The two temples of the east | `tmfix=0` | `perf-phone-14/` | 36.0 / 36.6 against 36.2 / 35.1 | 32.8 / 32.7 against 32.6 / 32.7 | 21.7 / 21.6 against 21.7 / 21.5 | 20.6 / 21.1 against 20.8 / 20.4 |

**No measurable change** on the bench routes for all three.

- Routes C, E and F: the arms' means differ by 0.3 ms or less in every A/B.
- Route A: the default build's mean is higher by 0.85, 0.15 and 0.65 ms. That is inside the drift of the unchanged default build on that route (its six runs here span 34.9 to 37.6 ms, 2.7 ms inside the A/B of place 13 alone; ten runs earlier the same night spanned 34.7 to 37.3 ms), and the triangle counts on A are the same in both arms (440 / 441 thousand).
- **What this does not show**: the cost of standing in the three places. The routes' triangle counts barely move between the arms, so the routes see little or nothing of Padungan east, Jalan Tunku Abdul Rahman's hotel side or the two temples. The Low triangle increases at the places' own views (+1.1 % to +11.0 %, desktop, in each place's `NOTES.md`) stay the only measure of that.
- Caveat: before 11 of the 12 arms the battery read 37 or 38 C against the bench's 36 C gate (processor and graphics were inside theirs); the same for both arms.

With this, no phone A/B is owed for places 6 to 14.

## Round 2: what is left (state at 07:03, 2026-12-07)

Done so far this round: the two bugs, the trees package, places 10 to 14, the survey of the east.

The phone. Nothing is owed: the A/Bs of places 6 to 14 are all in (the two sections above), no measurable change on the bench routes, and the phone is free. Not measured: the cost of standing in a place the routes do not pass (places 12 to 14, and the dense shop districts of round 1). The next free folder is `perf-phone-15/`. This branch does not hold the day pin, so pass `QUERY='time=day&rain=off'` and `OFFQ='time=day&rain=off&<x>fix=0'` to `tools/dev/street-fix/phone-ab.sh`.

Not started, in the brief's order:

1. Padungan and the east (research file 03; `east-survey/SURVEY.md`, cameras in `tools/dev/street-fix/east-views.json`). (a) is place 12 and (b) is place 13 (Jalan Tunku Abdul Rahman; its temple is the Tua Pek Kong, not Hong San Si), (c) is place 14 (the Kaliamman temple; the temple on Jalan Tabuan is Lim Fah San): all done. Left: (d) Song Thian Cheok, Ban Hock, Ellis, Tabuan (2: their gaps are the generator's, item 3). On Jalan Padungan east itself (`padungan-east/GAPS.md` 9, 11, 12, 14): the Shell station (not mapped), the white hotel block and the fence, the stadium side, direction signs. On Jalan Tunku Abdul Rahman (`tunku-abdul-rahman/GAPS.md` 10, 11, 14): the temple's own halls and roofs, the hotel's podium and lawn, the yellow edge line, and the mall, car park and Jalan Borneo footpath east of it. At the temples (`temples/GAPS.md` 5, 8 to 11): Lim Fah San's own halls, the filling station beside its gate, the lay-by and lantern columns, the Kaliamman compound's tree. Jalan Pending: six of its seven photographs lie off the mapped roads or beyond the built chunks.
2. The rest of the old town core: the river road by the Courthouse (tents in place of the four houses by Square Tower, the white bank on Main Bazaar's corner, the paved square, the Brooke Memorial: `gambier/GAPS.md` 8 to 11); the buildings round Padang Merdeka (`padang/GAPS.md` 6 to 9); Jalan McDougall's kerbs, the fence with white posts. At the Cat Column: the white hall north-west of it and the junction's paint (`padungan-cats/GAPS.md` 10, 11).
3. The repeating generator gaps (signboard bands, parking in front of shop rows, verges with hedges, planted medians, kampung lanes, `bwkerb` on Low), each behind a new flag with a blind verdict.

## Leaf cards (flag `leaves`, branch `claude/leaf-cards`, 2026-12-07)

The near crowns of rain trees and round-headed trees now break up into leaves (`leaves/NOTES.md`, sheets in
`leaves/pairs/` and `leaves/pairs-low/`). Each clump keeps a shrunk solid core wearing a code-drawn leaf tile and
carries small alpha-tested cards, drawn inside the existing crown meshes on every preset (no draw call added); far
trees shrink back to the old lumps in the vertex shader (70-120 m on Low). On High the GTAO normal pass and the
shadows honour the cards (leafy shadows on the road). Palms and the district `foliage` trees (the Waterfront) are
untouched. A rain tree 666 -> 808 triangles, a round crown 140 -> 192; Low's tree views +2 to +20 % triangles.

Blind verdict, two rounds of 18 shuffled sheets: the cards preferred on all 16 sheets that differ, both rounds (mean
score 2.8 against 1.9 on High, 2.8 against 1.7 on Low); the Waterfront pair identical. Still "lace round solid blobs":
no light through the middle of a crown, some floating lone cards and edge-on streaks seen from below.

Phone (Low, full resolution, on-1, off-1, off-2, on-2): routes A, C, F no measurable change; route E paid about
1-2 ms p95 in hitches as the bigger tree meshes streamed in. Cut (c5d24a26): the Low tree bake with cards now stores
36 bytes a vertex, as without (half floats, packed normals); route E, three arms a side: +0.5 ms p95, uploads equal,
medians equal. Left: that half millisecond (drawing), the district trees, open crowns, palm fronds. Not merged, not
pushed: the owner approves both.

# Round 3 (branch `claude/street-fix-3`, cut from `night/city-realism-2` at ad2391bc; 2026-12-07)

Priority 1 is the repeating generator gaps, one flag each, judged blind. Every flag goes in `src/flags.ts`,
`docs/FLAGS.md` and `LAB_FLAGS`.

**Shots and judging:**

- 18 cameras in `tools/dev/street-fix/gen-views.json`, with photos mapped in `gen-photo-map.json`:
  - West: Satok, Haji Taha.
  - South: Penrissen, Rock Road, Stutong, Zaidi Adruce.
  - East: Song Thian Cheok, Ban Hock, Tabuan.
  - North: the two kampung lanes, Petra Jaya and its approach.
- 101 survey cameras in `r3-survey-views.json`.
- Shots come from frozen production builds served by `vite preview` (so editing `src/` cannot reload a shot run), at
  1024 x 768, `life=0`, High and Low.
- Blind sheets come from `tools/dev/street-fix/blind-set.mts`: sides shuffled, the key kept apart, a Sonnet judge told
  neither the change nor which side is new.

## Generator flags: state

| Flag | Default | Blind verdict (new : old : same) | Notes |
|---|---|---|---|
| `signs` | on | round 1 5:3:10, round 2 **11:0:7** | `signs/NOTES.md`; board hash remixed after round 2 |
| `medians` | on | round 1 2:0:16, round 2 2:1:15 | `medians/NOTES.md`; preferred where a median is in frame; few views have one |
| `kampung` | **on** (`?kampung=0`) since the second try | first try 0:3:15; second try **6:0:2** | `kampung/NOTES.md`: no laterite, a narrow concrete edge, yellow bar groups, a lighter lane |
| `verges` | **off** (`?verges=1`) | round 1 7:5:6, round 2 **3:8:7** | `verges/NOTES.md`: not preferred, left off; what it would need is written there |
| `aprons` | **off** (`?aprons=1`) | not judged: nothing showed in the judged views | `aprons/NOTES.md`: the bays do draw (the old debug camera looked at the sky); too thin and far for the street cameras |
| `bwkerb` on Low | on (no new flag; `?bwkerb=0`) | **13:0:5** (Low) | `bwkerb-low/NOTES.md`; blocks in near chunks only; Low +1.2 to +5.3 % triangles in main-road views |

**Tests:**

- Unit: 751 (741 + 10 new: `streetfix-signs.test.ts`, `streetfix-roadside.test.ts`). The only failure in the full run
  was U1.4, the known flake under load, which passes alone.
- Re-pinned:
  - `c1-flag.test.ts`, chunk 0_0: +403 (signs +110, medians +293, kampung 0).
  - `v9-arcade.test.ts`, two hashes: the city atlas grew from 20 rows to 23, which scales v by 20/23. With 20 rows the
    old hashes hold.
  - `flags.test.ts`: the new flag names.

**Desktop Low budgets** (18 views, triangles; draw calls unchanged on every view):

| Flag | Triangles |
|---|---|
| signs | +0 to +3.3 % |
| medians | +0 to +0.2 % |

High counts swing by tens of percent between two shots of one build, so they are not reported.

**Flags awaiting the owner's approval:** `signs`, `medians` and (since its second try) `kampung`, on by default on this
branch; `bwkerb` now also on the Low preset. `verges` and `aprons` stay off.

**Verify** (kuching-verify, 2026-12-07):

- Typecheck clean.
- Unit tests 751.
- Targeted e2e in Edge, all 18 passed: `district`, `landmarks`, `m5-padungan`, `m5-waterfront`, `shader-prep`, `gps`
  on desktop-1920, `touch-lowprep` on mobile-390.
- Production build clean.

**Phone A/B owed** for `signs` and `medians` (the flags left on), into `perf-phone-15/` and `perf-phone-16/`.

**Not started this round:** priority 2 (the river road by the Courthouse, `gambier/GAPS.md` 8-11;
the buildings round Padang Merdeka, `padang/GAPS.md` 6-9; the Cat Column junction, `padungan-cats/GAPS.md` 10-11);
priority 3 (the east's leftovers).

## `bwkerb` on the Low preset (second session, 2026-12-07)

- The main roads' kerbs and medians are painted white with black blocks on Low too, as on Medium and High; blocks in
  near chunks only, far chunks get the white kerb alone. No new flag: `?bwkerb=0` gives the plain kerb on every preset.
  Medium and High unchanged. Notes, table and sheets: `bwkerb-low/NOTES.md`, `bwkerb-low/pairs-low/`.
- Blind verdict, 18 Low sheets: **13 new : 0 old : 5 same** (the "same" have no main-road kerb in frame).
- Desktop Low: +1.2 % to +5.3 % triangles in the views with main roads, 0 in the kampung views; draw calls unchanged.
  Chunk 0_0's pin (`c1-flag.test.ts`) +1,476 with a comment.
- Verify: typecheck clean, unit 752 / 752 (one new test: Low near and far), e2e 18 / 18 (`district`, `landmarks`,
  `m5-padungan`, `m5-waterfront`, `shader-prep`, `gps` on desktop-1920, `touch-lowprep` on mobile-390).
- Phone A/B (`OFFQ='bwkerb=0'`, `perf-phone-17/`): no measurable change; see "Phone, 2026-12-07, third sitting" below.

## `kampung`, second try (second session, 2026-12-07): now ON by default

- Changed: no laterite stroke; a concrete edge about 0.4 m a side; groups of five yellow bars across one half of the
  lane every 35 to 55 m (`kampungBars`, `marks` buffer); the lane 1.3 times lighter. Paints and the lane test as before.
- New cameras: `tools/dev/street-fix/kampung-views.json` (photos -01 to -05 and -10, two controls).
- Blind verdict, 8 High sheets: **6 new : 0 old : 2 same** (the controls). Scores 2 -> 3 in the kampung views.
- Desktop Low: -1.6 % to -3.5 % triangles in the kampung views, controls 0, draw calls unchanged; chunk 0_0 0.
- Flag flipped on by default (`src/flags.ts` `resolve('kampung')`, `docs/FLAGS.md`), so it now awaits the owner's
  approval with `signs`, `medians`.
- Left (judge and photographs): patched lane surface, poles and wires, fences, verandas and carports, plants; parked
  cars are the play code's.

## `aprons`: why the bays did not show

They draw. `shots.ts`'s `cam` looks up for a positive pitch, so the first session's top-down debug shot was of the sky.
Seen from above at Satok (`aprons/debug/`), the bays cross the service aisle and reach about a metre past it; from the
judged street cameras the 0.1 m lines are a pixel or less. Left off; what a judged try needs is in `aprons/NOTES.md`.

## Priority 2a: the river road by the Courthouse (second session, 2026-12-07)

- Fixed under `streetfix` (`?crfix=0` leaves it out; `court-river/NOTES.md`, sheets `court-river/pairs/`, `pairs-low/`):
  six small houses round the Square Tower are now white peaked market tents with a blue valance (open); the square
  between the road and the river is grey stone paving with outlined squares instead of lawn; the Brooke Memorial
  stands at its mapped node (stone pillar, stepped base, bollards and lions; its base blocks).
- Not done: the corner bank of Main Bazaar (gambier row 9): no footprint pinned to it from one angled photograph.
- Scores gb-04..07: 2.5 / 2.5 / 2.5 / 2.5 -> 2.5 / 3 / 3.5 / 3 (mean 2.5 -> 3.0), High and Low alike.
- Desktop Low +0.1 % to +0.6 % triangles, draw calls unchanged. Unit 756, e2e 18 / 18, build clean.
- Phone A/B (`OFFQ='crfix=0'`, `perf-phone-19/`): no measurable change; see "Phone, 2026-12-07, third sitting".

## Phone, 2026-12-07, third sitting: `signs`, `medians`, `bwkerb` (`perf-phone-15/` to `perf-phone-17/`)

Run by the second session through a Sonnet subagent, 19:35 to 22:10, one bench after another, no arm re-run, no
error or lost connection in the logs, thermal status 0 throughout. The phone, Low preset, full resolution, routes A, C,
E, F, arm order on-1, off-1, off-2, on-2 (the benches pin a dry day themselves). Builds: a10e5e86 (`dist-r3`) for 15
and 16; 23efec29 (`dist-r3b`) for 17. Tables (p95, median, most triangles): each folder's `AB-RESULTS.md`; the `.json`
traces stay out of git.

p95 in ms, on-1 / on-2 against off-1 / off-2, and on minus off (means of the two runs):

| Flag | Off arm | Folder | A | C | E | F | Mean of routes | Median, mean of routes |
|---|---|---|---|---|---|---|---|---|
| `signs` | `signs=0` | `perf-phone-15/` | 34.5 / 36.0 against 35.1 / 35.4 (+0.0) | 33.4 / 33.4 against 33.6 / 33.4 (-0.1) | 22.2 / 22.1 against 22.3 / 21.9 (+0.0) | 21.0 / 20.9 against 21.0 / 20.6 (+0.1) | 27.9 against 27.9 (+0.0) | 17.1 against 17.0 |
| `medians` | `medians=0` | `perf-phone-16/` | 34.7 / 35.3 against 35.6 / 35.4 (-0.5) | 33.2 / 33.4 against 33.4 / 33.2 (+0.0) | 22.1 / 22.0 against 22.0 / 22.3 (-0.1) | 21.0 / 20.8 against 20.6 / 20.6 (+0.3) | 27.8 against 27.9 (-0.1) | 17.1 against 17.0 |
| `bwkerb` (now on Low) | `bwkerb=0` | `perf-phone-17/` | 35.9 / 35.6 against 35.2 / 34.9 (+0.7) | 33.3 / 33.3 against 33.3 / 33.2 (+0.0) | 22.1 / 28.5 against 22.1 / 27.7 (+0.4) | 20.7 / 22.3 against 20.9 / 22.2 (-0.0) | 29.0 against 28.7 (+0.3) | 17.0 against 17.0 |

**No measurable change** for any of the three. Route A (standing still) moves most, +0.7 ms for `bwkerb` and -0.5 ms
for `medians`, the size of the spread between two runs of one arm on A. In bench 17 the second half (off-2, on-2) of
routes E and F is about 6 ms and 1.4 ms slower at p95 in both arms alike: a drift late in the sitting (the slow frames
are in the phone's "other" time, not render or chunk builds), balanced by the arm order. Most triangles, on / off
(thousand): `signs` A 451 / 449, E 592 / 594; `medians` E 593 / 589, F 168 / 164; `bwkerb` A 454 / 450, C 544 / 538,
F 173 / 165, so the kerb blocks are seen on the routes.

### The third sitting, continued: `crfix` (`perf-phone-19/`), 2026-12-07 23:10 to 00:11

Run by the second session itself, same setup, build a31da05b (`dist-cr2`), `OFFQ='crfix=0'`. p95 in ms, on-1 / on-2
against off-1 / off-2: A 36.3 / 35.6 against 34.2 / 36.7 (+0.5); C 33.2 / 33.3 against 33.1 / 33.2 (+0.1); E 29.7 / 22.2
against 29.3 / 25.2 (-1.3); F 21.9 / 21.8 against 22.1 / 22.2 (-0.3); mean of routes 29.2 against 29.5 (-0.2); median
17.0 against 17.1. **No measurable change.** Route E swung 22 to 30 ms between runs of one arm this late in the sitting,
in both arms (the drift seen in bench 17); the bench routes do not pass the river road by the Courthouse (most
triangles equal in both arms). The desktop was taking shots and building while it ran (it only serves the files).

The `kampung` bench (`perf-phone-18/`, first run, order on, off, off, on) read +1.7 ms on A and +2.2 ms on E with the
same triangle counts in both arms; it is being re-run in the reversed order (off, on, on, off) into `perf-phone-18b/`
to tell drift from cost: see "`kampung` on the phone" below.

## Priority 2b: the buildings round Padang Merdeka (second session, 2026-12-08)

- Fixed under `streetfix` (`?pbfix=0` leaves it out; `padang-buildings/NOTES.md`, sheets `padang-buildings/pairs/`,
  `pairs-low/`; `padang/GAPS.md` rows 6-9): Plaza Merdeka in tan and cream with arched windows and gabled bays (25 m,
  the N1-M5 portal kept); the General Post Office white with round-arched openings and hooded windows; the glass block on
  Jalan Barrack a white tower on a white podium; the beige slab the dark yellow-brown 1960s clinic with eaves over each
  storey and a lattice band; the pastel shophouse arcade south of it a white colonial row with columns and arched windows.
  Vertex colours in the dressing material; collision unchanged; no sign, name or logo.
- Scores kb-03, kb-04, kb-05, kb-06, kb-07, pm-02, pm-03: 1.5 / 2 / 3 / 3.5 / 2 / 2 / 2.5 -> 2.5 / 2.5 / 3.5 / 4 / 3 / 3 /
  3.5 (mean 2.4 -> 3.1).
- Desktop Low +0.3 % to +2.3 % triangles in the nine views; draw calls up to +3 where chunks -1_0 and -1_-1 are near
  (one dressing mesh each). Chunk 0_0's pin +993 (the Post Office).
- Verify, in a clean copy of the head plus only these files (the Cat Column session was editing the shared worktree and
  its saves reloaded the dev server mid-test in a first run): typecheck clean, unit 758, e2e 18 / 18, build clean.
- Not done: the mall's glass canopy and round middle arch, the curved glass corner building at Jalan Barrack's north
  end, the Post Office's portico, Jalan McDougall's kerbs and the fence with white posts.
- Phone (`perf-phone-20/`): no measurable change; see "Phone, 2026-12-08" below.

## Priority 2c: the Cat Column junction (third session, 2026-12-08)

- Fixed under `streetfix` (`?cjfix=0` leaves it out; `cat-junction/NOTES.md`, sheets `cat-junction/pairs/`,
  `pairs-low/`; `padungan-cats/GAPS.md` rows 10-11): the white hall north-west of the column, its gable to the junction
  (12 by 18 m cut out of the corner of the block it belongs to, OSM way 236513587; steep red-brown roof, dark
  bargeboards, pointed windows, string course; its walls block), drawn as its own landmark mesh `cat-hall` beside the
  column; west of the junction the zebra across Jalan Padungan past the mouth of Jalan Song Thian Cheok and the
  yellow line along the south kerb, in the road-marking mesh, on every preset.
- Scores ct-17, ct-03, cj-03b: 3.5 / 2.5 / 2.5 -> 4 / 3 / 3 (mean 2.8 -> 3.3), High and Low alike.
- Desktop Low: +108 triangles and +1 draw call where the hall is in view, nothing elsewhere.
- Verify, in a clean copy of 6158c2d1 plus only these files: typecheck clean; e2e 18 / 18 after one fix (the hall
  first lived in the column's mesh and the test that reads the column's height failed; it is a mesh of its own now:
  `m5-padungan` and `landmarks` re-run 8 / 8); build clean. Unit 767 / 767 in the worktree with 2b committed.
- Not done: the junction's traffic signals (traffic logic, the signals data's), stop lines, the paint east of the
  column.
- Phone (`perf-phone-21/`): no measurable change; see "Phone, 2026-12-08" below.

## Priority 3: the east's leftovers, three of them (third session, 2026-12-08)

- Fixed under `streetfix` (`?elfix=0` leaves all three out; `east-leftovers/NOTES.md`, sheets `east-leftovers/pairs/`,
  `pairs-low/`): the yellow edge line along Jalan Tunku Abdul Rahman's hotel-side kerb, on Low too
  (`tunku-abdul-rahman/GAPS.md` 11); the Tua Pek Kong's own buildings at the photographs' scale, low red halls with
  dark green-edged roofs and ridge figures, a porch, a rear hall, a two-tier pagoda, in place of the 10 m red model
  (row 10); at Lim Fah San five lamp columns behind the wall with stacked red lanterns and draped lantern strings
  (`temples/GAPS.md` 11).
- Scores ta-02, ta-04, ta-05, ta-06, tm-gate, tm-wall: 3 / 3 / 3 / 3 / 3 / 3.5 -> 3 / 3.5 / 3.5 / 3 / 3 / 4 (mean 3.1 ->
  3.3), High and Low alike.
- Desktop Low: +160 to +490 triangles at Tunku Abdul Rahman, +2,742 (+1.3 % to +1.9 %) at Lim Fah San; draw calls
  unchanged.
- Verify, in a clean copy of eef59df0 plus only these files: typecheck clean, e2e 18 / 18, build clean; unit 767 / 767
  in the worktree.
- Not done: Jalan Padungan east's rows 11, 12, 14 (the white block is the generator's building; the stadium side needs
  its own survey), Lim Fah San's own halls, the filling station and the lay-by (temples 8-10), the Kaliamman's tree
  (5).
- Phone (`perf-phone-22/`): no measurable change; see "Phone, 2026-12-08" below.

## `kampung` on the phone (`perf-phone-18/`, `perf-phone-18b/`; second session, 2026-12-08)

Build 23efec29 (`dist-r3b`), `OFFQ='kampung=0'`. p95 in ms, kampung on against off (means of two runs each), and the
difference:

| Run | Order | A | C | E | F | Mean of routes | Median |
|---|---|---|---|---|---|---|---|
| `perf-phone-18/` (22:10 to 23:08) | on, off, off, on | 36.3 / 34.6 (+1.7) | 33.1 / 33.2 (-0.1) | 27.1 / 24.9 (+2.2) | 22.1 / 22.1 (+0.1) | 29.7 / 28.7 (+0.9) | 17.0 / 17.1 |
| `perf-phone-18b/` (00:38 to 01:30) | off, on, on, off | 35.7 / 35.4 (+0.4) | 35.0 / 34.0 (+0.9) | 27.4 / 24.0 (+3.4) | 21.8 / 21.4 (+0.4) | 30.0 / 28.7 (+1.3) | 17.0 / 17.0 |

**Not settled; possibly a cost on route E.** Route E reads 2 to 3 ms higher at p95 with kampung on in both orders. Render
time per frame is the same in matched arms (6.25 against 6.20 ms on E in the first run; 8.06 and 8.25 against 8.13 in
the second), and so are triangles and draw calls; the difference follows the number of frames over 50 ms (34 and 35
against 32 and 33; 29 and 31 against 24), which the bench puts in the phone's "other" time, not in render or chunk
builds. The second run is weaker: the phone restarted on its own at 00:19 during a first attempt (discarded), and the
first arm of the re-run ran in a different state from the other three (153 draw calls and 598 thousand triangles at
most on E, against 227 and 701), which also makes 18b's numbers not comparable with the other benches of the night.
Medians are equal. A clean re-run on a rested phone (and a look at what on route E is kampung) is owed before calling
the flag free; until then it is the one flag of this round with a possible phone cost.

The phone's orientation, found after this was written (see the next section): in `perf-phone-18b/` the first `off` arm
ran in portrait and the other three in landscape, and landscape draws about 227 calls and 700 thousand triangles on E
against 153 and 597 in portrait. That accounts for the "different state" above. Matched in landscape, kampung on
against off on E is 27.4 against 25.9 (+1.5; one off arm). `perf-phone-18/` ran all in portrait (+2.2 on E, driven by
one on arm at 29.0, the other at 25.2). Route E's p95 also moved from 29.7 to 22.2 within the all-portrait `crfix`
bench `perf-phone-19/` with no cost from the flag. So E's p95 drifts by several ms on its own, and kampung's
+1.5 to +2.2 sits inside that drift. Still not settled, but weaker than it read. The re-run owed should pin portrait.

## Phone, 2026-12-08: `pbfix`, `cjfix`, `elfix` (`perf-phone-20/` to `-22/`; second session)

Build a946374a (`dist-r3c`, all three places in it), Low, full resolution, routes A, C, E, F, order on, off, off, on,
02:13 to 03:52 after the phone's own restart at 00:19. p95 in ms, on against off (means of two runs each), and the
difference:

| Flag | A | C | E | F | Mean of routes | Median |
|---|---|---|---|---|---|---|
| `pbfix` (20) | 35.8 / 35.6 (+0.1) | 33.9 / 34.8 (-0.9) | 25.0 / 27.2 (-2.2) | 21.3 / 21.7 (-0.4) | 29.0 / 29.9 (-0.9) | 17.1 / 17.0 |
| `pbfix` (20), landscape arms only | 35.9 / 35.7 (+0.3) | 34.7 / 34.9 (-0.2) | 27.8 / 27.3 (+0.6) | 21.7 / 21.7 (+0.0) | 30.0 / 29.9 (+0.2) | |
| `cjfix` (21) | 35.1 / 36.1 (-1.0) | 33.2 / 33.1 (+0.1) | 22.4 / 22.3 (+0.1) | 20.9 / 20.9 (+0.0) | 27.9 / 28.1 (-0.2) | 17.1 / 17.2 |
| `elfix` (22) | 35.2 / 36.0 (-0.8) | 33.1 / 33.3 (-0.1) | 22.4 / 22.4 (+0.0) | 21.0 / 20.9 (+0.1) | 27.9 / 28.1 (-0.2) | 17.1 / 17.1 |

**No measurable change for any of the three.** `pbfix`'s -2.2 on E is not the flag: its last arm (`on-2`) ran in
portrait (css 360 x 700) and the other three in landscape (780 x 280). Landscape draws about 228 calls and 700 thousand
triangles at most on E against 153 and 597, and E's p95 reads about 5 ms higher. With only the landscape arms
compared (one on, two off) the difference is +0.6 on E and +0.2 over the routes, with +8 thousand triangles at most
(708 against 700; the Padang walls, as on the desktop). Benches 21 and 22 ran all in portrait: within 0.1 ms on C, E
and F. The -1.0 and -0.8 on A, the stationary view, are in the flags' favour, with matched triangles; that is noise.

Pitfall for the next phone runs: the bench does not set the phone's orientation, and after the 00:19 restart the phone
sometimes ran in landscape. Read `css` in each arm's `meta` line (or the draw calls on E) before comparing arms, and
pin portrait before a run. Earlier benches that ran all in portrait (15 to 19, 21, 22) compare fine.

## `kampung` on the phone, re-run in portrait (`perf-phone-18c/`; second session, 2026-12-08 14:20 to 15:30)

Build of 6e861268 (`dist-r3c`, the same `src` as a946374a and as round 3's merge 1e75f268), `OFFQ='kampung=0'`, Low,
full resolution, routes A, C, E, F. Six arms in three alternating pairs, on, off, off, on, on, off. The phone's
auto-rotate was left as it was; the script waited for `ROTATION_0` before each arm and checked the page's css size
after it, ready to set aside and re-run an arm that ran in landscape: all six ran in portrait (360 x 700). p95 in ms,
on against off (means of three runs each):

| A | C | E | F | Mean of routes | Median |
|---|---|---|---|---|---|
| 36.1 / 35.6 (+0.5) | 33.2 / 33.2 (+0.0) | 22.3 / 22.5 (-0.2) | 20.9 / 20.8 (+0.0) | 28.1 / 28.0 (+0.1) | 17.1 / 17.1 |

**No measurable change; `kampung` is settled as free on the phone.** Route E, where 18 and 18b read +2.2 and +3.4, is
-0.2 here, with 153 to 154 draw calls, 596 to 600 thousand triangles and 6.07 to 6.28 ms render per frame in every arm.
Frames over 50 ms on E: 13.7 on against 16.7 off. A's +0.5 is the stationary view, within its arm-to-arm spread
(35.2 to 36.7). The earlier readings were the phone's orientation (18b) and E's own drift (18), not the flag. Round 3's
phone A/Bs are now all in: no flag of the round has a measurable phone cost.

# Round 4 (branch `claude/street-fix-4`, cut from `night/city-realism-2` at 39d24f92, 2026-12-13)

**Read this first, it changes two of the brief's rules on this machine:**

- **No Edge on this PC, and installing it would write to C:** (CLAUDE.md: nothing goes on C:). Chrome is installed, so
  every browser run of this round (e2e, shots, chunk budgets, sheets) ran in **Chrome** through `K3D_CHANNEL=chrome`.
  The dev tools hard-coded `msedge`; they now read `K3D_CHANNEL` like `playwright.config.ts` does (271a183d; unset
  still means Edge). Numbers measured in Chrome are marked so.
- **The keep-awake tool is not offered in this session** (`request_keep_awake` was not found). The machine stayed up on
  its own power settings; nothing else was changed.
- Paths: this is "boss" (CLAUDE.md), so builds, locks and temp are on D: (`D:/Projects/tomato-builds/sf4-*`,
  `bench.lock` there, `D:/Projects/tomato-tmp`), not the brief's `C:/Kuching3D-night-builds`.
- The desktop session was disconnected (RDP) all round: desktop frames cap at about 31.6 ms, so no desktop frame-time
  comparison is reported; triangles and draw calls are. The phone is not affected.

## R4-1. Round 4 brought in: the airport pass on, the revised parked car off

- Merged `claude/improve-4-cars` (ba3feb38, no conflicts). `airportfix` stays on (`?airportfix=0` is the airport as it
  was). `carfix` is **off by default** now (`?carfix=1` turns it on): not preferred blind, 7 new : 8 old : 13 tie
  (cf233ffe; `docs/FLAGS.md` says what it would need).
- Re-pinned `tests/unit/parked-car-mesh.test.ts` with a comment: the default and `?carfix=0` are the old car (94
  triangles), `?carfix=1` the revised one (120, 124 near the camera at High).
- Verification (Chrome): typecheck clean; unit tests 988 of 988; e2e `district`, `landmarks`, `m5-padungan`,
  `m5-waterfront`, `shader-prep`, `gps` on desktop-1920 (17 passed) and `touch-lowprep` on mobile-390 (1 passed);
  production build.
- Airport chunk `-2_30`, Low, `chunk-tris.mts` at -440, 7858 (Chrome): **80,758 triangles, 18 meshes** by default
  against 73,132 with `?airportfix=0`: **+10.4 %**, inside the 12 % budget. With `?carfix=1` on top it is 89,610
  (+22.5 %), one more reason the car stays off.
- Phone A/B of `airportfix` (routes A, C, E, F, G, K; `perf-phone-23/`): see the section below. **No measurable change.**

### Phone, 2026-12-13: `airportfix` (`perf-phone-23/`; written up by the second session)

Build `sf4-airport` (the merge with `carfix` off), `OFFQ='airportfix=0'`, Low, full resolution, routes A, C, E, F and
the two airport routes G (the airport drive) and K (standing at the kerb), order on, off, off, on, 03:40 to 05:17. Every
arm ran in portrait (css 360 x 700, read from each arm's meta line; the script's own `orientation.log` grep did not
match the JSON). p95 in ms, on against off (means of two runs each), and the difference:

| A | C | E | F | G airport | K kerb | Mean of routes | Median |
|---|---|---|---|---|---|---|---|
| 36.3 / 35.6 (+0.6) | 33.0 / 33.3 (-0.3) | 24.1 / 25.0 (-0.9) | 21.9 / 22.0 (-0.1) | 22.3 / 22.8 (-0.5) | 20.0 / 20.2 (-0.2) | 26.2 / 26.5 (-0.2) | 17.0 / 17.0 |

**No measurable change.** On the two routes that see the airport the flag reads 0.5 and 0.2 ms better, which is noise:
G's arms are 21.6 and 22.9 on against 22.8 and 22.7 off. Triangles at most: 349 against 347 thousand on G and 121
against 110 thousand at the kerb (K), with 64 and 51 draw calls in both arms. A's +0.6 is the stationary view within
its arm-to-arm spread (34.5 to 36.8). The driven routes drifted upward in the order the arms ran (E 22.4, 24.8, 25.2,
25.8; F 20.9, 22.0, 22.0, 22.9; G 21.6, 22.8, 22.7, 22.9): that is drift over the run, not the flag, and the order on,
off, off, on balances it. Frames over 50 ms: 19.5 on against 27.0 off on G, 22.0 against 27.0 on E. One caveat: the
last two arms (off-2 from 04:25, on-2 from 04:51) ran while this PC, which serves the phone its chunk files, was
building, shooting sheets and running e2e for `sarafix`. The drift began with the second arm, before that work
started, so nothing shows that the desktop load mattered, and nothing rules it out; one arm of each side overlapped
it. `AB-RESULTS.md` is the first session's Sonnet agent's (arms in run order, frames over 50 ms, triangles); the
second session computed the same table from the JSON with `tools/dev/street-fix/phone-ab-table.mjs` and every row
agrees. The raw JSON of the four arms (10 MB each) was moved by the second session to
`D:/Projects/tomato-tmp/sf4-phone-23-json/` (the script does not remove it).

## R4-2. The Spring's main entrance, tour view 10 (`springfix`, a48d9cca)

Notes, honesty table, budget and sheets: `spring/NOTES.md`, `spring/budget.json`, `spring/{dh,dl,ph,pl}/`,
`spring/blind/`, `spring/keys/`. Flag `springfix`, on by default, needs `places`; `?springfix=0` is N3-M2's portal.

- **What was fixed:** the flat navy wall became eight glass bays with mullions, a transom and a pair of sliding doors
  with a mat; the hall is seen through the glass (floor, ceiling lights, four shopfronts, a kiosk, figures); the canopy
  has a panelled soffit with downlights and a jointed fascia; the forecourt is paved out to the drop-off lane with a
  grating, 13 bollards, two benches, a bin, two potted shrubs and two round planters with shrubs and a small tree.
  Bollards, benches, planters, bin, pots and the glazed portal collide; the doors do not open. The camera did not move.
- **Blind verdict** (a Sonnet judge, 16 shuffled sheets, desktop and phone, High and Low): **new 8, old 0, tie 8**; the
  eight ties are the control views 16 and 15, which the flag does not touch. View 10 and the door camera: **2.5 -> 4**
  in every one of the four modes. Nothing broken seen.
- **Budget** (Chrome): chunk 5_9 +5.6 % triangles on Low (53,537 -> 56,550), +4.8 % on High; chunk 6_9 +1.5 % and
  +1.0 % (the two trees); meshes flat (15 / 14 on Low, 22 / 21 on High); view 10 on phone Low 57 draw calls in both arms.
- **Verification** (Chrome): typecheck; unit tests 994 of 994 (6 new in `streetfix-spring.test.ts`); e2e `district`,
  `landmarks`, `shader-prep`, `opmode`, `econ-e3c` (19 passed), `m5-padungan`, `m5-waterfront` (3 passed),
  `touch-lowprep` on mobile-390 (1 passed), `gps` (passed alone; it failed twice first, once on its hint under load and
  once when a notes file was saved during the run, neither in The Spring); production build `sf4-spring`.
- **Found on the way:** N3-M2's tiled path looked for a road in the building's chunk (5_9), but the lane is in chunk
  6_9, so the path ran 24 m, under the lane and beyond. `springfix` has no path; `?springfix=0` still has the old one.
  At High an upward normal on a ceiling goes black under the occlusion pass (`spring/NOTES.md`, "Three things").
- **Phone A/B (routes A, C, E, F; `perf-phone-24/`): no measurable change** (the section below).
- **What still reads wrong:** the mall's wall either side of the portal is one flat dark plane; the lower third of the
  phone frame is the lane's plain concrete (a mapped road); the figures in the hall are flat cut-outs.

### Phone, 2026-12-13: `springfix` (`perf-phone-24/`; started by the second session's agent, written up by the third)

Build `sf4-spring`, `OFFQ='springfix=0'`, Low, full resolution, routes A, C, E, F, order on, off, off, on, 05:18 to
06:22. Every arm ran in portrait (css 360 x 700, `phone-ab-table.mjs`; the script's own `orientation.log` is empty
again). p95 in ms, on against off (means of two arms each), and the difference:

| A | C | E | F | Mean of routes | Median |
|---|---|---|---|---|---|
| 35.6 / 35.4 (+0.2) | 33.3 / 33.3 (0.0) | 23.0 / 24.1 (-1.1) | 22.1 / 22.1 (0.0) | 28.5 / 28.7 (-0.2) | 17.1 / 17.1 |

**No measurable change.** E's -1.1 is one slow off arm (23.6 and 24.7 off against 23.1 and 22.9 on), not the flag:
none of the four routes passes The Spring's entrance. Triangles at most 460 / 461, 550 / 550, 603 / 603 and 171 / 168
thousand, draw calls 114 / 115, 103 / 103, 84 / 83, 68 / 67. This run did not drift upward in arm order as run 23 did
(E 23.1, 23.6, 24.7, 22.9). **All four arms overlapped desktop work of the third session** on this PC, which serves the
phone its chunk files: single looks at the parked car from a dev server (on-1, from 05:31), a build and three
four-mode sheet matrices of about five minutes each (off-1 05:44, off-2 05:55, on-2 06:09). The levels match run 23's
(A 36, C 33, E 24 to 25, F 22), so nothing shows the desktop work mattered. Table: `perf-phone-24/AB-RESULTS.md`;
the raw JSON (5 MB an arm) was moved to `D:/Projects/tomato-tmp/sf4-phone-24-json/`.

### Tour views 16 to 18 on the phone: what fills the frame (17 and 18 fixed in R4-2b below; 16 is item 4's)

Phone frames shot first, Low and High (`tools/dev/street-fix/phone-1618-views.json`):

- **17 (Saradise D1) and 18 (A2 front):** about 45 % of the frame is bare grey carriageway (no arrow, no hump, no
  crossing, no edge line) and 35 % is sky; the block and the parked cars are a strip on the left a quarter of the frame
  wide, where the ground floor reads as white wall with dark openings and two small yellow boards.
  **Plan (flag `sarafix`, on by default, needs `saradise`):** road paint on the one-way loop roads in the car park's own
  mesh (`landmarks/saradiseParking.ts`, `drawBays` already paints there): one-way arrows, a yellow and black speed hump
  and a zebra crossing at each block's lane mouth, a broken edge line; then the ground floor at 390 px: a continuous
  sign band with one coloured block per lot (no lettering beyond OSM's names), a darker five-foot way recess, lit
  shopfront glass. All of it APPROXIMATE (no licensed photograph of Saradise exists; S3b's labels stay).
- **16 (The Spring west):** 40 % sky; the lower half is the terrain's grass and paving smear with dark slab squares in
  the footpath. That is priority 4's ground work (4a `verges` edges, 4c the smear), not a Spring fix: do it there and
  re-shoot view 16 as one of its cameras.

## R4-2b. Saradise on the phone, tour views 17 and 18 (`sarafix`, 4cb2064c; second session)

Notes, honesty, budget and sheets: `saradise/NOTES.md`, `saradise/budget.json`, `saradise/{dh,dl,ph,pl}/`,
`saradise/blind/`, `saradise/keys/`. Flag `sarafix`, on by default, needs `saradise`; `?sarafix=0` is S3b's Saradise.

- **What was fixed:** paint on the thirteen one-way loop roads (a white edge line either side, 45 straight arrows, and
  at 27 crossing sites a yellow-barred hump followed by a zebra; the hump is paint, a car does not feel it), laid out by
  a pure rule along each mapped way and drawn in each chunk's road-marking mesh; the four blocks' ground floor (a
  signboard on nearly every lot in one of eight paints with no lettering, the five-foot way in shade, lit shop windows
  with a strip light, a darker door pane and posters on the glass). The cameras did not move. Everything is
  APPROXIMATE (no licensed photograph of Saradise exists); no name or logo was added.
- **Blind verdict** (a Sonnet judge told nothing, 20 shuffled sheets, desktop and phone, High and Low): **new 16, old 0,
  tie 4**; the four ties are the control view 16, which the flag does not touch. Views 17 and 18: 2.5 to 3 -> 3.5 in
  every mode. This was the second judging: a first judge preferred an earlier build 16 : 0 : 4 too but called the arrow
  in view 17 oversized and diagonal; the arrow was cut from 6 m to 4.5 m, the build frozen again and every sheet re-shot
  and re-shuffled for a second judge.
- **Budget** (Chrome): the five chunks +0.5 to +5.2 % triangles on Low (6_23 the most: 54,302 -> 57,115) and +0.3 to
  +3.8 % on High; meshes flat (15 / 14 on Low, 22 / 21 on High); views 17 and 18 on phone Low 62 and 72 draw calls in
  both arms.
- **Verification** (Chrome): typecheck; unit tests 1001 of 1001 (7 new in `streetfix-saradise.test.ts`); e2e `district`,
  `landmarks`, `shader-prep`, `opmode` (16 passed), `touch-lowprep` on mobile-390 (1 passed), `gps` (1 passed, first
  try); production build `sf4-sara`.
- **Found on the way:** the plan put the paint in the car park's own mesh; paint outside the road-marking mesh is hidden
  by the road's polygon offset at a low angle (round 3's finding), so it is drawn in `RoadBuilder`'s per-road pass. The
  unit test caught the rule's own clearance check stopping a metre short (a zebra in a back lane's mouth); fixed.
- **Phone A/B (routes A, C, E, F; `perf-phone-25/`): no measurable change** (the section after this one).
- **What still reads wrong** (the judge's words first): the posters on the glass are "placeholder colour blocks rather
  than real signage or goods"; the arrow in view 17 is still "large" and "a graphic pasted on" (it lies on a 35 m piece
  of road that runs 10 degrees off the camera's axis, which reads as about 45 degrees on screen from 8 m); the new edge
  line beside the covered drain reads as a double line; the boards are blank (the block model cannot tell which lots
  have a mapped name, so lettering could not be kept clear of them); the lower 40 % of both phone frames is still
  asphalt between the camera's feet and the arrow.

### Phone, 2026-12-13: `sarafix` (`perf-phone-25/`; third session, a Sonnet agent ran it)

Build `sf4-sara`, `OFFQ='sarafix=0'`, Low, full resolution, routes A, C, E, F, order on, off, off, on, 06:23 to 07:24.
Every arm ran in portrait (css 360 x 700). **No desktop work ran on this PC during the run.** p95 in ms, on against off
(means of two arms each), and the difference:

| A | C | E | F | Mean of routes | Median |
|---|---|---|---|---|---|
| 35.8 / 35.3 (+0.5) | 33.3 / 33.3 (+0.1) | 24.4 / 22.7 (+1.7) | 22.1 / 22.0 (+0.1) | 28.9 / 28.3 (+0.6) | 17.2 / 17.2 |

**No measurable change.** The only route that moves is E, the old-town loop (24.9 and 23.9 on against 22.6 and 22.8
off), and E cannot see the flag: its paint and ground floor are drawn only in Saradise's six chunks, 6 km south of
that loop, and E's triangles are the same in both arms (605 / 603 thousand at most, 84 / 83 draw calls). E's arms
spread as widely under flags that do not touch it either (22.4 to 25.8 in run 23, 22.9 to 24.7 in run 24), so +1.7 is
that route's arm-to-arm noise falling on one side. A's +0.5 is one fast off arm (34.7). Frames over 50 ms: 22.0 / 16.5
on E, 10.0 / 8.0 on C. None of the four routes drives through Saradise, so this run shows the flag costs nothing
elsewhere; what it costs at Saradise itself is the triangle budget above (at most +5.2 % in a chunk, draw calls flat).
Table: `perf-phone-25/AB-RESULTS.md`; raw JSON moved to `D:/Projects/tomato-tmp/sf4-phone-25-json/`.

## R4-3. The shared parked car, second try (`carfix` v2; built 2026-12-13, finished 2026-12-24)

Notes, verdict, budget and sheets: `cars/NOTES.md`, `cars/BLIND-VERDICT.md`, `cars/budget.json`, `cars/{dh,dl,ph,pl}/`,
`cars/merged/`. On by default; `?carfix=0` is the old car. The session that built it hit its usage limit on 2026-12-13 with
the work uncommitted; it was committed as found (2d31991e), checked and finished on 2026-12-24.

- **Blind verdict: new 18, old 2, tie 12**, decoded again from the judge's own rows. After the judged sheets only comments
  and the default changed; the views were re-shot from the merged build and look the same.
- **Budget:** the car alone at most +5.0 % (Low) and +10.2 % (High) in a chunk, meshes flat. **Over budget as a sum:** the
  airport chunk `-2_30` is +16.0 % on Low and +20.9 % on High over `night/city-realism-2`, with `airportfix` and the cars
  together.
- **Merge:** `night/city-realism-2` (685b08f7) merged in as 731f479a, no conflicts.
- **Verification** (merged branch; Edge, Vulkan): typecheck; unit tests 1022 of 1022; production builds; e2e 26 of 26:
  `district`, `m5-india`, `m5-padungan`, `landmarks`, `opmode`, `shader-prep`, `m5-waterfront`, `street-cars`, `gps` on
  desktop-1920 and `touch-lowprep` on mobile-390. The full suite was not run.
- **Bench** against a build of `night/city-realism-2`: no clear CPU cost.

  | Medium, 1080p, mean of 4 runs, base -> this branch | A Jalan China, standing | B Jalan China lane | K airport kerb | S Saradise |
  |---|---|---|---|---|
  | own work, ms a frame | 3.58 -> 3.35 | 3.93 -> 4.17 | 1.88 -> 1.76 | 2.22 -> 2.09 |
  | average draw calls | 265 -> 265 | 266 -> 265 | 119 -> 120 | 164 -> 166 |
  | peak triangles, thousand | 1171 -> 1171 | 1339 -> 1342 | 344 -> 381 (+10.8 %) | 558 -> 586 (+5.1 %) |

  Two alternating pairs (base, new, new, base), two runs each (one cold, one warm), `drive-bench.ts --scenarios=A,B,K,S --runs=2`,
  under the bench lock over Remote Desktop, GTX 1650. **No clear cost on the CPU side:** single runs of one build differ by more
  than the means do (B's rise is one run at 5.69 ms). Frame times are capped there and are not reported, so a GPU cost would
  show only as triangles. Raw: `D:/Projects/tomato-builds/bench-out/sf4/`.
- **Phone** (`perf-phone-26/`): the run stopped in its fourth arm. No cost seen; a full run of routes G and K is owed.
- **What still reads wrong:** simple boxes with no mirrors or handles, rows too uniform (no pickups or vans), eight-sided
  wheels close by.
- The changed `docs/screenshots/gps/*.png` of the earlier session are left uncommitted for the owner to decide.

## R4-4. The airport lighter; ground, verges, parking bays, railings (2026-12-24)

Started from f8c4e68a (`night/city-realism-2` after the merge of R4-1 to R4-3). Local on `claude/street-fix-4`, not merged, not pushed.

- **Airport chunk `-2_30` is inside 12 %** with `airportfix` and `carfix` together: Low +16.0 % -> **+10.9 %**, High +20.9 % ->
  **+11.9 %** over 685b08f7, meshes unchanged. Hidden and very small parts went; within a few metres of a parked car on High the wheel
  arches are plainer. Sheets and list: `airport-light/NOTES.md`.
- **Item 4, four blind verdicts** (Sonnet judges, desktop High, sides balanced and shuffled):

  | Flag | On : off : same | Default | Notes |
  |---|---|---|---|
  | `groundfix` | 7 : 1 : 6 | **on** | clean grass edges, no mustard smears, textured medians; shading only (`ground/NOTES.md`) |
  | `verges`, second try | 8 : 7 : 2 in all; **grass on views drawn by lot 3 : 7 : 2** | **off** | `verges/NOTES.md` |
  | `railings` (split off `verges`) | 6 : 1 : 3 on fresh views | **on** | Song Thian Cheok, Ban Hock (`railings/NOTES.md`) |
  | `aprons`, second try | 9 : 1 : 2 | **on** | painted parking bays on shop aisles (`aprons/NOTES.md`) |

  **Most picks for `railings` and `aprons` were low confidence:** small gains. `aprons` was changed once more after its verdict (no crossing
  bays where two rows face one aisle).
- **Budget:** `railings` and `aprons` together add at most +7.2 % (Low) and +6.3 % (High) in the 18 chunks measured (`4_2`, Jalan Song
  Thian Cheok), meshes flat; `groundfix` adds none. Table: `railings/budget.json`.
- **Verification:** typecheck; unit tests 1049 of 1049; production build; e2e 22 of 22 (`district`, `m5-india`, `m5-padungan`, `landmarks`,
  `shader-prep`, `m5-waterfront`, `street-cars` on desktop-1920, `touch-lowprep` on mobile-390). The full suite was not run, nor `gps` and `opmode`.
- **Bench** (f8c4e68a against this branch; Medium, 1080p; base, new, new, base, two runs each): no clear CPU cost.

  | Mean of 4 runs, base -> new | A Jalan China, standing | B Jalan China lane | K airport kerb |
  |---|---|---|---|
  | own work, ms a frame | 9.20 -> 9.30 | 9.73 -> 9.62 | 4.76 -> 4.55 |
  | peak triangles, thousand | 1166 -> 1170 | 1338 -> 1338 | 377 -> 364 |

  Single runs of one build differ by more than these means do. Own work is about 2.5 times the figures of R4-3, on both builds alike, so compare only within this
  table. Frame times are capped over Remote Desktop: **a GPU cost of the new ground shading would not show here**; the phone run has to tell.
  Raw: `D:/Projects/tomato-builds/bench-out/sf4-r2/`
- **Phone run owed** (next folder number 27): routes G and K for the parked cars and the airport, plus a route through Song Thian
  Cheok and the south for this item. Only phone-size pictures on the PC were taken, and only for the ground and the airport.

## R4-6. Trees (`rainvary`, `palmfronds`, `citytrees`; 2026-12-25)

Three steps, a flag and a commit each; everything is in `trees4/NOTES.md`, with pictures. Places and measured heights are unchanged.

| Step | What | Blind verdict High, desktop / Low, phone size (on : off : same) | Graphics time, Low / High |
|---|---|---|---|
| `rainvary` | sixteen shapes of rain tree instead of one | 6 : 4 : 6 / 6 : 1 : 6 (first tuning 1 : 9 : 6, retuned) | -1.0 % / +0.9 % (noise) |
| `palmfronds` | palm fronds with cut-out leaflets | 12 : 0 : 0 / 12 : 0 : 0 | +2.1 % / +4.9 % |
| `citytrees` | the old town's trees from the city's kit | 12 : 0 : 0 / 12 : 0 : 0 | **+11.9 %**, so off on Low / +5.1 % |

Triangles: at most +3.7 % in a chunk on Low (14_32), +8.6 % on High (1_-1); two meshes more in 1_-1 on High, flat elsewhere. **Phone run owed.**
New tools: `tools/dev/street-fix/tree-gpu.mts` (graphics time, old and new side by side), `shimmer.mts` (flicker in motion),
`tree-sample.mts` (cameras by lot).
**Flicker:** on Low the palms jump 6 to 34 % more than the solid strips while the view turns; on High no worse.
**Verification:** typecheck; unit tests 1081 of 1081; production build; e2e 22 of 22 (the same specs as R4-4). Not run: the full suite, `gps`, `opmode`.

## Round 4: state and flags awaiting the owner's approval

| Flag | Default | State |
|---|---|---|
| `airportfix` | on | merged from Astra's pass; chunk `-2_30` +10.4 %; phone A/B: no measurable change (`perf-phone-23/`) |
| `carfix` | on | second revision: blind 18 : 2 : 12; at most +5.0 % (Low), +10.2 % (High) in a chunk; phone run incomplete, G and K owed |
| `groundfix` | on | blind 7 : 1 : 6; shading only; phone run owed |
| `railings` | on | blind 6 : 1 : 3, mostly low confidence; phone run owed |
| `aprons` | on | blind 9 : 1 : 2, mostly low confidence; phone run owed |
| `rainvary` | on | blind 6 : 4 : 6 and 6 : 1 : 6 after a retune, mild; phone run owed |
| `palmfronds` | on | blind 12 : 0 and 12 : 0; phone run owed |
| `citytrees` | on (Medium, High) | blind 12 : 0 and 12 : 0; Low keeps the old trees: +12 % graphics time there |
| `verges` | off | two tries, not preferred |
| `springfix` | on | blind 8 : 0 : 8, budgets met; phone A/B: no measurable change (`perf-phone-24/`) |
| `sarafix` | on | blind 16 : 0 : 4, budgets met (at most +5.2 % in a chunk); phone A/B: no measurable change (`perf-phone-25/`) |

Commits (local, not pushed, not merged): ba3feb38 merge, cf233ffe `carfix` off, 271a183d tools read `K3D_CHANNEL`,
a48d9cca `springfix`, 4cb2064c `sarafix`. 2d31991e `carfix` v2, 731f479a merge of
`night/city-realism-2`. Priority 4 is done (R4-4). Next in order: 5 signs (another chat, `claude/street-signs`); 6 trees is done (R4-6); 7 and 8 the places, not started.
