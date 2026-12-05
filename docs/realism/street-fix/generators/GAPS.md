# The west, the north bank and the south: the gap list (street fix, place 5)

Reference: `docs/research/street-photos/04-west-north-bank.md` and `05-south-suburbs.md` (dashcam frames of 2017-2018, Mapillary, CC BY-SA 4.0). These parts of the city are generator-made, so the question here is which differences repeat everywhere.
Game cameras: `tools/dev/street-fix/p5-views.json` (written by `p5-views.mts`): 13 photographs, each camera on the nearest mapped road within 15 m of the photograph's position, 1.6 m left of its centre line, looking along the photograph's heading.
Shots: before = the build before this place, after = the default build. `pairs/<view>.jpg` is before | after | photograph; `pairs/pairs.jpg` is all of them.

## What repeats in the photographs and the game did not have

| # | Gap (before) | Evidence | Fixed? |
|---|---|---|---|
| 1 | A shop-office row was one box with one paint (brick-red on Jalan Satok, beige at Penrissen). The rows are lots about 5-6 m wide, each with its own paint: cream and white, pastels, some saturated yellow, pink, red and green. | satok-e02, penrissen-01, zaidi-01, rock-01 | Yes, city-wide: flag `shoprows` |
| 2 | Kerbs of the main roads were plain grey. They are painted in black and white blocks on Jalan Satok, the Petra Jaya roads, Jalan Rock. | satok-w01, haji-taha-03, petra-02, zaidi-01 | Yes for trunk, primary and secondary roads: flag `bwkerb` (not on the Low preset) |
| 3 | A wide grey footpath runs beside every main road. Most of these roads have a grass verge to the kerb, with hedges and clipped shrubs, and no footpath. | satok-w01, satok-e08, haji-taha-03, petra-02 | No |
| 4 | Signboard bands, big name signs, LED screens on the shop rows; glazed stair bays and coloured stripes. | penrissen-01, zaidi-01 | No (a painted fascia per lot only, where there is room for a canopy) |
| 5 | Parking in front of the rows, full of cars. | satok-e02, penrissen-01 | No (`src/play/` holds the parked cars) |
| 6 | Kampung lanes have no kerb and no drain; the houses are brightly painted and stand at the lane. | kampung-01 | No |
| 7 | Planted medians (hedge, shrubs, palms), yellow rumble bars before junctions, blue gantry signs. | satok-e01, petra-02, rock-01 | No |
| 8 | Tabuan Tranquility is outside the built world. | tt-03 | No |

## Scores (1 = nothing in common, 5 = the same place at a glance)

Six views were judged blind, as the brief asks for generator fixes: `tools/dev/blind-pair.ts` put before and after side by side with the sides shuffled, and a second model that did not know which was which compared both with the photograph.

| View | Subject | Before | After | The blind judge |
|---|---|---|---|---|
| p5-satok-e02 | painted shop row, Jalan Satok | 2.5 | 3.5 | chose after: varied lot paints against one salmon slab |
| p5-penrissen-01 | shop-office row over a car park | 2.5 | 3.5 | chose after: narrow lots in several paints with a canopy line |
| p5-zaidi-01 | shop rows both sides, Jalan Tun Ahmad Zaidi Adruce | 3 | 3.5 | chose after: coloured lots and the striped kerb |
| p5-satok-w01 | verge of Jalan Satok | 3 | 3.5 | chose after: the striped kerb |
| p5-rock-01 | Jalan Rock, median and far rows | 3 | 3 | no visible difference (the rows are far away) |
| p5-haji-taha-03 | wide divided road | 3 | 3 | no difference in likeness: the kerb blocks are there, the hedge and the striped median are not |

Mean of the 6 blind pairs: **2.8 before, 3.3 after**; after chosen 4 times, no difference twice, before never. The judge reported no artefacts.
Not judged blind (my own reading): p5-petra-02 the kerb only (2.5 -> 3); p5-satok-e01, -e08, -w07, p5-penrissen-03, p5-kampung-01 no change worth a score; p5-tt-03 is empty.
