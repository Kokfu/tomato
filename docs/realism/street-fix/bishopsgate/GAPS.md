# Jalan Bishopsgate: the gap list (street fix, place 9)

Reference: `docs/research/street-photos/02-old-town-core.md` section 4, photographs `img/oldtown-bishopsgate-01`, `-02` (Commons, Marufish, 2015-05-13, CC BY-SA 2.0).
The lane is hand-built already (night 1). Place 3's survey read it at about 3.5 against these photographs and listed one gap: no lanterns. This place adds them and nothing else.
The photographs carry no position: both look north down the lane from its Carpenter Street end to the assembly building's roof. Game cameras: `tools/dev/street-fix/bg-views.json` (written by `bg-views.mts`), on the mapped centre line near that end.
Shots: `before/` is the build with `?bgfix=0`, `after/` the default build, both at the High preset. `pairs/<view>.jpg` is before | after | photograph; `pairs/pairs.jpg` is all of them.

## What the photographs show and the game did not

| # | Gap (before) | Evidence | Fixed? |
|---|---|---|---|
| 1 | Nothing hangs over the lane. Red lanterns hang on lines from row to row, all the way down to Main Bazaar. | bishopsgate-01, -02 | Yes: six lines of five lanterns |
| 2 | A cluster of four larger lanterns hangs at the west row near the Carpenter Street end. | bishopsgate-02 | Yes, on the first line |
| 3 | A line of small lamps crosses the lane above the lanterns at that end. | bishopsgate-02 | Yes |
| 4 | Cars parked along the west kerb; hanging signboards on both rows (a round restaurant sign, vertical boards with characters). | bishopsgate-01, -02 | No: parked cars are `src/play/`'s; the names are from 2015 and not verified for today |
| 5 | A lamp on a long arm from the west row. | bishopsgate-02 | No |

## Scores (1 = nothing in common, 5 = the same place at a glance)

| View | Subject | Before | After | Why |
|---|---|---|---|---|
| bg-02 | the lane from the Carpenter Street end, portrait | 3 | 3.5 | the narrow lane, mixed rows and the roof at its end were there; now the large lanterns hang top left and small ones recede down the lane; no parked cars, no hanging signs |
| bg-01 | the same, landscape | 3 | 3.5 | lanterns across the lane in front of the roof, as in the photograph |

Mean of the two pairs: **3.0 before, 3.5 after**. Scored by the model that made the change; not a blind test.
`bg-n` and `bg-mid` have no photograph (before | after only).
