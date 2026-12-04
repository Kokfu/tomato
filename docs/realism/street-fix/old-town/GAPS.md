# Old town core, Ewe Hai Street: the gap list (street fix, place 3)

Reference: `docs/research/street-photos/02-old-town-core.md` section 5, photographs `img/oldtown-ewe-hai-04..10` (2024-09, Mapillary, filipb, CC BY-SA 4.0).
Game cameras: `tools/dev/street-fix/ot-views.json` (written by `ot-views.mts`). The photographs are ultra-wide and their recorded position and heading are unreliable (two lie inside buildings), so each camera stands on the street's centre line at the station read off the photograph and looks along the street the way the photograph does.
Shots: `before/` is the build with `?ehfix=0` (places 1 and 2 in, this place out), `after/` the default build. `pairs/<view>.jpg` is before | after | photograph; `pairs/pairs.jpg` is all of them.

Only Ewe Hai Street was done of the old town core. Carpenter Street, China Street, Bishopsgate, Wayang Street and India Street were not looked at this run.

## What the photographs show and the game did not

| # | Gap (before) | Evidence | Fixed? |
|---|---|---|---|
| 1 | The carriageway was a 4 m lane hugging the north row (under its awnings), with a 4.7 m paved strip and an open drain on the south side. The street is asphalt from five-foot way to five-foot way. | eh-04, -05, -06 | Yes: centre line moved midway between the two rows, 7.4 m kerb to kerb |
| 2 | No paint. The street has parking bays on both kerbs marked by white corner ticks, one-way arrows in the lane, a yellow box with a cross at the west mouth. | eh-05, -06, -07, -10 | Yes |
| 3 | No lanterns. Strings of red lanterns cross the street from wall to wall. | eh-06, -08, -10 | Yes: six strings |
| 4 | The north row's west block was mixed generic lots. It is one cream two-storey block with teal casements, grey pilasters and five-foot-way pillars painted orange and pink. | eh-06, -07 | Yes (pillar murals are flat colour) |
| 5 | Both rows stood on their block's one mean ground level: on this sloping street the north row's ground floors were up to 2.5 m below the road (it read as one storey), others floated. | eh-05, -06 | Yes: each lot stands at the street level of its own front |
| 6 | The south row was the generic shophouse row (blue shutters, wide bays). Its west end is a white building with terracotta louvred shutters and roller doors, a grey lot with a balcony next to it. | eh-06 | Yes for those three lots; the rest follows the heritage rule (no photograph settles them) |
| 7 | The building at the east end of the north row was cream with arched windows. It is yellow with grey shutters. | eh-04 | Yes |
| 8 | The temple on the bend was a cream two-storey block with arched windows. It is a red-walled Chinese temple under a swept tile roof with an ornate ridge. | eh-04, -08 | Partly: red walls, green eave, tile roof, gold ridge on the mapped footprint. One hall only; no dragons, no front court |
| 9 | Parked cars on both kerbs in every photograph. | all | No: parked cars belong to `src/play/`, which this run leaves alone |
| 10 | Overhead cables, hanging signs, shop boards, cafe furniture, the trees at the south kerb. | eh-05, -07, -08 | No |
| 11 | The dark timber house at the west mouth (south side). | eh-07, -10 | No: it is outside the two rows; still a grey gabled building |
| 12 | Lot-by-lot paint of the middle of both rows. | eh-05 | Four north lots from eh-05; the rest stays the rule (Approximate) |

## Scores (1 = nothing in common, 5 = the same place at a glance)

| View | Subject | Before | After | Why |
|---|---|---|---|---|
| eh-04 | east end, temple side | 1.5 | 3 | yellow building, red temple wall, bays; the real temple roof is ornate, cars fill the street |
| eh-05 | middle, looking east | 2 | 3 | asphalt kerb to kerb, bay ticks, lanterns, white lots on the left; right side is rule-made |
| eh-06 | west third, looking east | 1.5 | 4 | cream block with orange and pink pillars, teal windows, arrow, lanterns, white building with terracotta shutters |
| eh-07 | west mouth | 1.5 | 3.5 | yellow box, the cream corner block and its pillars; the timber house on the left is not built |
| eh-08 | towards the temple | 1.5 | 3 | red temple, lantern string, bays; the real view is full of trees and cars |
| eh-09 | south five-foot way | 1 | 2.5 | a walkable arcade beside the street now (the old camera spot was inside a shop); no shutters, fans or cafe board |
| eh-10 | west mouth, looking west | 2 | 2.5 | the yellow box only; these buildings are outside the place |

Mean of the 7 pairs: **1.6 before, 3.1 after**. Scored by the model that made the change; not a blind test.
`eh-air-e`, `eh-air-w` (no photograph) are in `before/` and `after/` only.
