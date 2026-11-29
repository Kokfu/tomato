# E1 preparation: `services.json`

The data half of milestone E1 (`PLAN_ECONOMY.md`): `public/data/kuching/services.json`, the places where money can be spent
or picked up. Nothing in the game reads it yet.

- Generator: `npm run data:services` (`tools/generate-world/build-services.ts`; rules in `tools/generate-world/services.ts`,
  tests in `tests/unit/services.test.ts`). It is the last step of `data:build`. `--report` prints the table below.
- Inputs: the `data-src` caches of S2 (`PLAN_SOUTH.md`; OSM and Overture re-fetched for the box grown south to the airport,
  Overture release 2026-10-21.0), `data/places-overrides.json` (empty today), and the chunk files and `drive-graph.json` of
  S2 as merged into the economy line by EM (`3d33197`).
- Result (EM, 2026-11-29, the big map): **913 places, 23,564 bytes** (8,911 gzipped). Two runs give byte-identical files.
  The first file (E1-prep, night 2's box, `5b259da`) had 429 places, 10,991 bytes; 416 of them are still in the new file at
  the same place and group, and the other 13 are terrace streets whose chosen footprint moved.

## File size: inside the estimate, near the budget

The plan guessed 20 to 30 kB. On the big map the file is **23.6 kB**, under the 30 kB budget. Lowering the Overture limit
would break it: at 0.5 the file is 29.5 kB (1,209 places), at every confidence 33.9 kB (1,438). Keep 0.75, or shorten the
format, before adding groups.

## Format

```json
{ "v": 1, "groups": ["fuel", "..."], "streets": ["Jalan ...", "..."], "sites": [x, z, group, street, "..."] }
```

Four integers per place: world x and z in whole metres (the place itself, not the road point), index into `groups`, index into
`streets` (-1: no named public road within 80 m; 22 places, 9 on the old box). `streets` holds only the 429 mapped road names (202 on the old box) that are used, so
the file does not depend on the numbering inside `drive-graph.json`. No business name, brand or house number is written.

Groups in order: `fuel`, `car_workshop`, `moto_workshop`, `paint`, `car_dealer`, `moto_dealer`, `clothes`, `flats`,
`terrace`, `cargo`, `courier`, `jetty`.

## Counts

"OSM" counts unique elements across the two extracts. "Overture" counts places inside the map box. The big map (S2's box,
from EM on); the last column is the first file's count on night 2's box (1.535-1.580 N, 110.315-110.380 E).

| group | OSM | Overture (all) | Overture (confidence >= 0.75) | after de-duplication | after road filter | old box |
|---|---|---|---|---|---|---|
| fuel | 48 | 78 | 60 | 56 | **54** | 33 |
| car_workshop | 124 | 223 | 97 | 193 | **177** | 88 |
| moto_workshop | 10 | 30 | 13 | 21 | **19** | 15 |
| paint | 0 | 75 | 27 | 27 | **26** | 13 |
| car_dealer | 75 | 322 | 100 | 146 | **141** | 57 |
| moto_dealer | 6 | 26 | 10 | 15 | **15** | 11 |
| clothes | 36 | 217 | 59 | 77 | **58** | 29 |
| flats | 60 | 0 | 0 | 60 | **52** | 16 |
| terrace (see below) | 0 | 0 | 0 | 261 | **261** | 116 |
| cargo | 43 | 119 | 59 | 92 | **81** | 36 |
| courier | 9 | 53 | 22 | 28 | **25** | 11 |
| jetty | 9 | 0 | 0 | 9 | **4** | 4 |
| **all** | | | | | **913** | 429 |

After the road filter, for other Overture limits (big map):

| group | >= 0.75 (used) | >= 0.5 | all |
|---|---|---|---|
| fuel | 54 | 62 | 66 |
| car_workshop | 177 | 246 | 277 |
| moto_workshop | 19 | 31 | 33 |
| paint | 26 | 52 | 71 |
| car_dealer | 141 | 223 | 299 |
| moto_dealer | 15 | 25 | 31 |
| clothes | 58 | 106 | 175 |
| flats | 52 | 52 | 52 |
| terrace | 261 | 261 | 261 |
| cargo | 81 | 108 | 121 |
| courier | 25 | 39 | 48 |
| jetty | 4 | 4 | 4 |
| file | 913, 23.6 kB | 1,209, 29.5 kB | 1,438, 33.9 kB |

### Differences from the plan's section 2 counts (night 2's box)

- Fuel: the plan's "18 OSM ways + 29 nodes" is 18 ways, and 29 *named* elements in `pois.json` (12 nodes and 17 of those
  ways): **30** distinct OSM elements. Overture has 42 `gas_station` plus 9 under the basic category `gas_station` or
  `fueling_station` only (51).
- Car dealers: 18 nodes and 1 relation (19; the plan says 20).

## Category rules (all inferred from the plan's data lists unless noted)

| group | OpenStreetMap | Overture (taxonomy primary, else basic category) |
|---|---|---|
| fuel | `amenity=fuel` | `gas_station`, `fueling_station` |
| car_workshop | `shop=car_repair`, `tyres`, `car_parts` | `automotive_repair`, `tire_dealer_and_repair` |
| moto_workshop | `shop=motorcycle_repair` | `motorcycle_repair` |
| paint | none mapped | `auto_detailing`, `auto_body_shop` |
| car_dealer | `shop=car` | `auto_dealer`, `used_auto_dealer` |
| moto_dealer | `shop=motorcycle` | `motorcycle_dealer` |
| clothes | `shop=clothes` | `clothing_store`, `fashion_boutique`, `mens_`, `womens_`, `childrens_clothing_store` |
| flats | `building=apartments` | none |
| terrace | building classifier | none |
| cargo | `shop=hardware`, `doityourself`, `amenity=marketplace` | `hardware_store`, `building_supply_store`, `public_market`, `freight_and_cargo_service` |
| courier | `amenity=post_office` | `post_office`, `shipping_center`, `freight_and_cargo_service` |
| jetty | `amenity=ferry_terminal` | none |

Judgement calls, for the E1 session to change if wanted:

- `car_parts` counts as a workshop because the plan lists it there; Overture's `auto_parts_store` (66) does not.
- Added beyond the plan's lists: `fueling_station` (8 Petronas and Shell listings), `auto_body_shop`, the three clothing
  sub-categories, Overture `hardware_store`, `building_supply_store`, `public_market` and `post_office`.
- Left out: car washes, window tinting, `automotive_service`, oil change, restoration; bridal, lingerie, shoe, jewellery and
  other fashion shops; `farmers_market`, `night_market`, `warehouse_club_store`, wholesalers, factories; `man_made=pier`
  (56 ways) and Overture's one pier.
- A `freight_and_cargo_service` is both a cargo source and a courier depot (two entries at one position).
- An element with several values (`shop=car;car_repair`) is in each group. `disused=yes` and `abandoned=yes` are skipped.
- Overture limit 0.75: the same as the place files that `jobs.json` is built from.
- OSM nodes are fetched only when named (`pois.json`), so unnamed shop and fuel *nodes* are missing; unnamed ways are in.

### Terrace streets (inferred, not mapped)

A footprint is a terrace when `typedBuildings()` (`src/world/arch/buildingType.ts`) types it `terrace`; most are
machine-detected outlines, so this is an estimate. Landmark buildings are skipped. On the big map 4,664 terrace footprints;
3,152 have a named **residential** road of the main network within 60 m; **261** streets have 4 or more (old box: 2,043,
1,390, 116). Each gives one place: the
footprint closest to all the others on that street (a real building). OSM `building=terrace` (3 ways) and the named
residential areas (tamans) are not used separately.

### De-duplication

OSM entries are taken first, then Overture by falling confidence; a later entry is dropped when it duplicates a kept one of
the same group. Names are compared (as in `build-places.ts`) but never written.

| group | same source | across sources | matching names |
|---|---|---|---|
| fuel | < 60 m | < 60 m | < 100 m |
| shops, workshops, dealers, cargo, courier | < 12 m | < 30 m | < 100 m |
| jetty | < 12 m | < 30 m | not compared |
| flats, terrace | never (mapped building by building) | - | - |

Two petrol listings naming different companies stay two stations from 15 m apart. Within 12 m, neighbouring shopfronts of
one group become one entry, as in `jobs.json`.

### Road filter

As in `jobs.json`: within 60 m of a drive-graph edge that a car may stop on (not a service road, tunnel or building passage)
in the largest connected component. The filter runs after de-duplication. Street: the nearest *named* such road within 80 m.

## For the E1 and later sessions

1. **Jetties: only 4 of 9 pass the 60 m filter** (the same four on the big map). Dropped on night 2's box, with the distance to the nearest public road: Pangkalan Panjang
   (61 m), Batu Jetty (69 m), Gersik Jetty (70 m), Pangkalan Sapi (98 m), Fort Margherita Jetty (167 m). E9 wants all nine:
   either exempt `jetty` from the filter or read the jetties separately.
2. Other known drops (night 2's box; on the big map 2 petrol stations and 8 blocks of flats are dropped): 2 petrol stations (65 m and 93 m from a public road), 6 blocks of flats (64 to 108 m, reached by
   service roads), several cargo sources. A wider limit, or allowing service roads, for these groups would keep most.
3. **Cache version.** `services.json` is in `computeDataHash` (`vite.config.ts`), like `jobs.json`. But `Play.load()` asks
   for `jobs.json` with `world.manifest.hash`, which covers neither file. Fetch `services.json` with `withDataVersion(url)`
   (the build hash), or add both files to the manifest hash.
4. `ServicesFile` and `SERVICE_GROUPS` live in `tools/generate-world/services.ts`; that module also holds Node-free build
   rules. Move the type and group list to `src/play/` when wiring the game, and import them back into the tool.
