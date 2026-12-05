# Main Bazaar shophouse row: the gap list (street fix, place 1)

Reference: `docs/research/street-photos/01-main-bazaar-waterfront.md`, photographs `img/mainbazaar-01..19` (frontal, 2024-09-26, Mapillary, filipb, CC BY-SA 4.0) and `mainbazaar-26..31` (along the street, 2018-05-21, Mapillary, ronny_mile, CC BY-SA 4.0).
Game cameras: `tools/dev/street-fix/mb-views.json`, written by `tools/dev/street-fix/mb-frontage.mts --views=`. Each frontal camera stands 12.5 m out from the lot the photograph is centred on (eye 1.5 m, 68 degrees), because the photographs' own GPS positions are off by 2 to 8 m.
Shots: `before/` is the build with `?streetfix=0`, `after/` the default build, both High, 10:00, 1024 x 768. `pairs/<view>.jpg` is before | after | photograph; `pairs/pairs.jpg` is all of them.

## What the photographs show and the game did not

| # | Gap (before) | Evidence | Fixed? |
|---|---|---|---|
| 1 | Storeys the wrong way round: the game had 22 three-storey lots and 49 two-storey ones, drawn in groups of 2 to 4 identical lots. The photographs show three storeys as the norm east of No 26: 28 lots of three storeys, 17 of two, 3 modern blocks of four. | every frontal pair | Yes: per lot, from the table |
| 2 | Paint: white and cream groups with a tint. The street is one strong paint per lot: orange, yolk yellow, cobalt, light blue, pink, maroon, forest green next to whites. | mb-02, -08, -10, -13 | Yes |
| 3 | Upper windows: three shuttered openings per floor everywhere. The photographs show two casements, a wide lattice band, louvred pairs, arched pairs, recessed balconies, by lot. | mb-03, -05, -11, -15 | Yes: twelve window types on one atlas cell |
| 4 | No modern lots. Three stand in the row: the louvre-screen block (Star Company, No 30), the glass block (No 50), the lattice-screen block (Kek Lapis Mama Su, No 58). | mb-02, -10, -13 | Yes |
| 5 | Tops: a parapet on most lots. The photographs show oversailing eaves with a dark soffit on most, a cornice on some, a parapet on few, flat roofs on the modern lots. | mb-01..19 | Yes |
| 6 | Boards: only the mapped names, some on the wrong lot (a 7-Eleven board on No 56, Kelvin Gallery on No 32). | mb-12, -13, -17 | Yes: 22 boards read in the photographs, on their lots |
| 7 | Awnings: the same striped canvas on every other lot. The photographs show plain canvas, painted zinc, tiled pent roofs, flat canopies, or none. | mb-05, -08, -10 | Yes |
| 8 | Numbering: the second block ended at No 39. The lane is between Nos 40 and 41 (the painted 28, 49, 51 and 66 and the addressed 41, 55, 58 count out that way). | mb-06, -07 | Yes |
| 9 | East corner: the row ended with a generic tower. The photographs show a white two-bay rebuilt block (Peanuts Anchovies) after the pink No 71. | mb-19 | Yes: counted on as Nos 72-73 |
| 10 | Median: pink pavers. It is turf between the black-and-white kerbs. | mb-27, -29, -30 | Yes |
| 11 | Shutters: factory silver. The photographed ones are brown, green and grey paint. | mb-03, -14 | Yes |
| 12 | Street clutter: air-conditioner units, cables, banners, hanging signs, potted plants, bins on the five-foot way edge. | all | Partly: one AC unit and a downpipe per lot. The rest is left. |
| 13 | Boards are plain lettering. The real ones carry Chinese characters, logos and photographs. | mb-09, -11 | No (no invented artwork) |
| 14 | Nos 1-25: no frontal photograph. | - | Rule moved toward the photographed lots; still Approximate |
| 15 | Parking: the research text says nose-in. The 2024 photographs show cars parallel to the kerb in marked bays, as the game already has. | mb-01..19 | Nothing to fix: the photograph wins |

## Scores (1 = nothing in common, 5 = the same place at a glance)

| View | Lots | Before | After | Why |
|---|---|---|---|---|
| mb-01 | 26-29 | 1.5 | 3.5 | storeys, the four paints and three boards now match; the real fronts are busier (banners, ACs) |
| mb-02 | 29-33 | 1.5 | 4 | Star Company louvre block between the orange lots, light-blue lot with green shutters, yellow lot |
| mb-03 | 32-35 | 1.5 | 3.5 | same lots; the stucco panels of No 32 are flat colour panels |
| mb-04 | 35-38 | 2 | 3 | paints and boards right; the real lots have glazed balconies and big banners the game leaves out |
| mb-05 | 37-40 | 2 | 3.5 | cobalt and yellow lots, 99 Elegance and F.L.N boards |
| mb-06 | 39-41 | 2 | 3.5 | the lane now opens after No 40, cobalt lot at its west corner |
| mb-07 | 40-42 | 2 | 3.5 | two-storey pale green corner with the optician and massage boards; the real corner has a hanging sign |
| mb-08 | 43-46 | 1.5 | 3.5 | maroon ornate lot, blue supermart lot; ornament simplified |
| mb-09 | 46-49 | 2 | 3.5 | cream and yellow three-storey lots, boards on the right lots |
| mb-10 | 48-51 | 1.5 | 4 | green Forest Craft lot, yellow Thian Seng lot, glass block |
| mb-11 | 51-54 | 2 | 3.5 | white arched lot, red and orange lots; real boards are much larger |
| mb-12 | 53-56 | 2 | 3.5 | Borneo Adventure on its lot, the 7-Eleven board gone |
| mb-13 | 56-59 | 1.5 | 4 | lattice-screen block of Mama Su, blue and peach lots, Borneo Adventure |
| mb-14 | 58-61 | 1.5 | 3.5 | Kim Yong balcony lot, teal lot, lattice block |
| mb-15 | 60-63 | 2 | 3.5 | grey Soon Lee lot, balcony lot, white two-storey lots |
| mb-16 | 63-66 | 2 | 3 | white two-storey run; the real lots differ by small details the table does not carry |
| mb-17 | 66-69 | 2 | 3.5 | white lots with red, green and blue shutters, Kelvin Gallery on its lot |
| mb-18 | 68-71 | 2 | 3.5 | pink balcony lot and the cream lot |
| mb-19 | 70-73 | 1.5 | 4 | white corner block with its board, pink two-storey with orange shutters, pink balcony lot |
| mb-27 | street, west | 2.5 | 3.5 | turf median; the row reads as separate painted lots |
| mb-29 | street, middle | 2.5 | 3.5 | same; the real street has banners and decorative arches over it |
| mb-30 | street, east | 2.5 | 3.5 | turf median with planters; tree canopy was already right |
| mb-31 | street, east end | 2.5 | 3 | little of the row is in this frame; the museum side is place 2 |

Mean of the 19 frontal pairs: **1.8 before, 3.6 after**. Mean of the 4 street pairs: **2.5 before, 3.4 after**.

Scored by the model that made the change, looking at the three images side by side. Not a blind test.
No pair reaches 5: the photographs are full of things the game does not draw (cables, air-conditioners in rows, banners, board artwork, weathering by lot).
Views without a photograph (`mb-w1..w4`, `mb-walk`, `mb-aerial`, `mb-aerial2`) are in `pairs/` as before | after only and are not scored.
