# Street fix: progress (overnight run of 2026-12-05)

Brief: `FABLE_STREET_FIX_PROMPT.md`. Research: `docs/research/street-photos/`. Branch `claude/street-fix` (worktree `C:\Kuching3D-street-fix`), cut from `night/city-realism-2`. Local commits only: nothing merged, nothing pushed.
Flag: `streetfix` (on by default in a browser, `?streetfix=0` = the build before; `docs/FLAGS.md`).

## Places

| # | Place | State | Score before -> after | Commit |
|---|---|---|---|---|
| 1 | Main Bazaar shophouse row | DONE | frontal pairs 1.8 -> 3.6 (19 pairs), street pairs 2.5 -> 3.4 (4 pairs) | b9a6060 |
| 2 | Waterfront opposite Main Bazaar | DONE | 1.4 -> 3.2 (11 pairs) | COMMIT2 |
| 3 | Old town core (file 02), shophouse streets first | not started | | |
| 4 | Padungan and the east (file 03) | not started | | |
| 5 | West, north bank, south (files 04, 05): systemic generator fixes | not started | | |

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

## Phone (Huawei, Low, full resolution, routes A, C, E, F; `perf-phone-1/`)

PHONE1

## What is left

- Places 3 to 5 (old town core, Padungan and the east, the systemic generator fixes).
- Waterfront: see the list above.
- Main Bazaar: street clutter (cables, banners, hanging signs), board artwork, the plaster ornament of Nos 32 and 45, the side-street face of the corner block.

## What could not be settled

- Nos 1-25 of Main Bazaar have no frontal photograph: they stay Approximate.
- The house numbers of the corner block (drawn as Nos 72-73) are counted, not read.
- Waterfront: the positions of the eight placed structures (good to about 8 m), and whether the 2019 kiosks still stand.
- Scores are the author's own reading of before | after | photograph, not a blind test.
