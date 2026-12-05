# The waterfront opposite Main Bazaar: the gap list (street fix, place 2)

Reference: `docs/research/street-photos/01-main-bazaar-waterfront.md` section 4, photographs `img/waterfront-03..11` (from the street towards the river, 2019-12, Mapillary, raito, CC BY-SA 4.0), `waterfront-13` (Marufish, CC BY-SA 2.0), `waterfront-21, -22` (Yeo Jiun Tzen, CC BY-SA 4.0), `waterfront-23` (Graystravels, CC BY-SA 4.0).
Game cameras: `tools/dev/street-fix/wf-views.json` (written by `wf-views.mts`). Each street camera stands on the median at the photograph's station along the street and looks the photograph's compass heading. The photographs' GPS is a few metres off, so what is left and right of centre can differ by a few metres.
Shots: `before/` is the build with `?wfkit=0` (place 1 in, this kit out), `after/` the default build. `pairs/<view>.jpg` is before | after | photograph; `pairs/pairs.jpg` is all of them.

## What the photographs show and the game did not

| # | Gap (before) | Evidence | Fixed? |
|---|---|---|---|
| 1 | The management office was a dark glass octagon with a flat roof. It is a round lime-green building with cream trim under a two-tier bell-cast roof. | wf-03, waterfront-13 | Yes, on its mapped footprint |
| 2 | The service building was a beige gabled house. It is a low pale blue-green building with a blue roof and green columns. | wf-04 | Yes, on its mapped footprint |
| 3 | The pavilion was a flat grey roof on thin posts. It is a white hall of square columns under large peaked tents, with white panels and a pair of doors towards the street. | wf-05 | Yes, on its mapped footprint |
| 4 | Nothing between the pavilion and the east end but two beige houses. The photographs show a ticket booth, two red-posted stall arcades, the green-and-yellow pagoda-roofed kiosk, a gazebo, a two-tier red Chinese pavilion and painted kiosks. | wf-06..11 | Yes: two on mapped footprints, eight placed from the photographs (Approximate positions) |
| 5 | No hedge. A clipped hedge about a metre high runs behind the footpath from the ticket booth east, with ways in. | wf-06..11 | Yes |
| 6 | The Chinese History Museum was a white three-storey arcaded block. It is a pink single-storey building with pale pilasters, a cornice and parapet with urns, and pedimented dark doors. | wf-museum-s, -n | Yes, on its mapped footprint; massing simplified |
| 7 | Cars parked along the river-side kerb in every photograph. | wf-03, -05, -08, -09 | No: parked cars belong to `src/play/`, which this run leaves alone |
| 8 | Lamp banners and decorative arches over the street, road signs (P signs), bike racks. | wf-03, -04, -07, -08 | No |
| 9 | Brand boards on the kiosks and stalls. | wf-07..09 | No: no brand artwork is drawn |
| 10 | The promenade paving, ring railing, festoon lamps, palms and rain trees. | waterfront-01, -14 | Already built (N1-M5); not changed |
| 11 | Jetties, the river stairs with crocodile spouts, the ferry landing, the round timber restaurant. | waterfront-14, -17, -19, -20 | No: the research file gives no position for any of them; the mapped pier and decks are drawn as before |
| 12 | The Square Tower's surroundings. | waterfront-15, -16 | Already built (N1-M5 forecourt); not changed |

## Scores (1 = nothing in common, 5 = the same place at a glance)

| View | Subject | Before | After | Why |
|---|---|---|---|---|
| wf-03 | management office | 1.5 | 3.5 | green round building, bell-cast roof with a lantern; real roof is flatter and has a wider veranda |
| wf-04 | service building | 2 | 3 | colours and roof right; the real one is longer and sits behind railings and bins |
| wf-05 | tensile pavilion | 1.5 | 3.5 | white columns, door panel, two large peaks; real tents are curved cloth with dark caps |
| wf-06 | ticket booth | 1 | 3 | booth with a silver hood, hedge, stall arcade behind; real booth is larger in frame (GPS offset) |
| wf-07 | stall arcade, pagoda kiosk | 1.5 | 3.5 | red posts under a dark roof, green-and-yellow kiosk, hedge |
| wf-08 | pagoda kiosk, stalls | 1.5 | 3 | same structures; no boards, no bike racks, no P sign |
| wf-09 | stalls, gazebo | 2 | 3 | long red-posted arcade and a gazebo behind the hedge |
| wf-10 | Chinese pavilion | 1 | 3.5 | two-tier red pavilion with green roofs behind the hedge, blue kiosk |
| wf-11 | kiosks | 1 | 3 | painted kiosks under dark hip roofs; the real ones are a tighter cluster with tarpaulins |
| wf-museum-s | museum from the street | 1 | 3 | pink, single storey, pilasters, cornice; the real entrance has a canopy and an iron fence |
| wf-museum-n | museum from the lawn | 1 | 3 | same; the real front has a taller centre with three pedimented openings |

Mean of the 11 pairs: **1.4 before, 3.2 after**. Scored by the model that made the change; not a blind test.
Views without a photograph (`wf-walk-*`, `wf-air-*`, `wf-museum-w`, `-e`, `-air`) are in `pairs/` as before | after only.
