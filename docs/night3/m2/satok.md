# N3-M2 place: Medan Niaga Satok, its weekend market and the Satok suspension bridge

Method: `kuching-district` (the Jalan China way). Code: `src/world/district/satok.ts` (pure layout), `src/world/landmarks/satokMarket.ts`
(model), `RoadBuilder.ts` `latticeLeg` (bridge). Flag `places` (`?places=0` = night 2).

## References (all CC BY-SA 4.0, Wikimedia Commons; recorded under `consulted` in `public/reference/manifest.json`)
| Photo | Author, date | Used for |
|---|---|---|
| [Medan Niaga Satok.jpg](https://commons.wikimedia.org/wiki/File:Medan_Niaga_Satok.jpg) | Medelam, 2024-07-26 | pointed ribbed-metal shell roofs (grey, some red) over low white blocks; steel-truss canopy; the name in white capitals on an orange-red board between orange piers; white canopy tents on the car park |
| [Satok Bridge.jpg](https://commons.wikimedia.org/wiki/File:Satok_Bridge.jpg) | 馬姥, 2023-08-13 | pylons: tapering steel lattice towers on white concrete bases |
| [Satok Suspension Bridge.jpg](https://commons.wikimedia.org/wiki/File:Satok_Suspension_Bridge.jpg) | Medelam, 2024-07-26 | confirms the lattice tower; dense hangers (about 1 m apart) not modelled |

A Flickr series "Satok weekend market, 2015" is on Commons (titles: fresh fish, squid, baby rabbits, an aquarium stall); only the
titles were read, as a hint at the kind of goods. No stall is copied from it. No Google imagery was used.

## Frame (mapped, OpenStreetMap)
- Marketplace: way 235781083 (`amenity=marketplace`, "Medan Niaga Satok"), 9 nodes, kept as `MARKET_RING` (world metres).
- Blocks: A 235780602 "FAMA HQ" (generic, an office), B 235779276 "Wet Market", C 235777840 "Dry Market", D 235780033 "Plaza &
  Cafetaria" (round), E 235777808 "Benteng Food Court". Night 2 drew E as an eight-storey glass block (typed `midrise`: a large
  untagged footprint by a main road); it is the building on the right of tour view 09.
- Car parks inside the marketplace: ways 235781536, 235781607, 235781686 (`amenity=parking`), crossed by mapped service aisles.
- Node 5168368221 "Sunday market (Satok Market)" lies 30 m east of the marketplace outline; the stalls stay inside it.

## Hall and stall table
| Item | Status | Basis |
|---|---|---|
| Hall outlines, names, positions | Verified (mapped) | OSM ways above |
| Shell roofs (pointed, ribbed metal, grey with a red one) | Verified form | Medelam 2024 |
| Shells per block (B, C, E: 3 each; D: one conical), sizes, which is red | Approximate | photo shows four shells behind one block; counts by block length |
| Low white walls with a teal band, white posts, orange piers mid-side | Verified form / Approximate | colours from the photo; heights, spacing invented |
| "MEDAN NIAGA SATOK" board | Verified text and colours | photo; on the wet market's face toward the tour camera (place approximate) |
| Stalls: white (some blue) pyramid canopies, a table facing the aisle, two crates | Verified form (canopies) / Approximate | tents seen on the car park in the photo; rows, colours and goods invented |
| Stall layout | Approximate | world-fixed grid along the wet market's long side, pairs of rows back to back with a 3.6 m aisle, a gap every 5 stalls, 3.4 m clear of every road edge, 2.2 m from buildings, only on car parks whose middle is inside the marketplace; at most 44 per chunk, the ones nearest the halls first |
| Bridge pylons: lattice on a white base | Verified form | 馬姥 2023 |
| Panel count, taper, base size | Approximate | |

The market stands every day: the game has no day of the week. Ambient parked cars still use the aisles beside the service roads;
stalls block walkers and parked-car placement through `satokObstacles`.

## Numbers
- Triangles (Medium, high detail, `chunk-tris.mts`): `-10_1` 22,335 -> 24,323 (+8.9 %), `-11_1` 14,574 -> 15,982 (+9.7 %),
  bridge chunk `-9_1` 15,944 -> 16,328 (+2.4 %). One extra draw call in each of `-10_1` and `-11_1` (the shared landmark material).
- Stalls: 44 + 44 = 88; about 32 triangles each.
