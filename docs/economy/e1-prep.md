# E1 preparation: `services.json`

The data half of milestone E1 (`PLAN_ECONOMY.md`): `public/data/kuching/services.json`, the places where money can be spent
or picked up. Nothing in the game reads it yet.

- Generator: `npm run data:services` (`tools/generate-world/build-services.ts`; rules in `tools/generate-world/services.ts`,
  tests in `tests/unit/services.test.ts`). It is the last step of `data:build`. `--report` prints the table below.
- Inputs: `data-src/osm/kuching.json` and `pois.json` (fetched 2026-11-14/15), `data-src/overture/places.geojsonl`
  (release 2026-10-21.0), `data/places-overrides.json` (empty today), the chunk files and `drive-graph.json` of night 2's end
  (`5b259da`).
- Result: **429 places, 10,991 bytes** (4,449 gzipped). Two runs give byte-identical files.

## File size: below the estimate

The plan guessed 20 to 30 kB. The file is **11 kB**: the budget (under 30 kB) holds, the lower end of the guess does not.
Taking Overture places at every confidence gives only 17.0 kB (739 places), and at 0.5 gives 14.3 kB (595). Nothing was added
to reach a size.

## Format

```json
{ "v": 1, "groups": ["fuel", "..."], "streets": ["Jalan ...", "..."], "sites": [x, z, group, street, "..."] }
```

Four integers per place: world x and z in whole metres (the place itself, not the road point), index into `groups`, index into
`streets` (-1: no named public road within 80 m; 9 places). `streets` holds only the 202 mapped road names that are used, so
the file does not depend on the numbering inside `drive-graph.json`. No business name, brand or house number is written.

Groups in order: `fuel`, `car_workshop`, `moto_workshop`, `paint`, `car_dealer`, `moto_dealer`, `clothes`, `flats`,
`terrace`, `cargo`, `courier`, `jetty`.

## Counts

"OSM" counts unique elements across the two extracts. "Overture" counts places inside the map box.

| group | OSM | Overture (all) | Overture (confidence >= 0.75) | after de-duplication | after road filter |
|---|---|---|---|---|---|
| fuel | 30 | 51 | 40 | 35 | **33** |
| car_workshop | 53 | 132 | 58 | 101 | **88** |
| moto_workshop | 10 | 19 | 9 | 17 | **15** |
| paint | 0 | 45 | 13 | 13 | **13** |
| car_dealer | 19 | 143 | 47 | 59 | **57** |
| moto_dealer | 6 | 18 | 6 | 11 | **11** |
| clothes | 15 | 132 | 32 | 36 | **29** |
| flats | 22 | 0 | 0 | 22 | **16** |
| terrace (see below) | 0 | 0 | 0 | 116 | **116** |
| cargo | 17 | 64 | 28 | 43 | **36** |
| courier | 4 | 29 | 9 | 12 | **11** |
| jetty | 9 | 0 | 0 | 9 | **4** |

After the road filter, for other Overture limits:

| group | >= 0.75 (used) | >= 0.5 | all |
|---|---|---|---|
| fuel | 33 | 39 | 41 |
| car_workshop | 88 | 130 | 152 |
| moto_workshop | 15 | 21 | 23 |
| paint | 13 | 30 | 43 |
| car_dealer | 57 | 90 | 129 |
| moto_dealer | 11 | 18 | 23 |
| clothes | 29 | 58 | 104 |
| flats | 16 | 16 | 16 |
| terrace | 116 | 116 | 116 |
| cargo | 36 | 53 | 62 |
| courier | 11 | 20 | 26 |
| jetty | 4 | 4 | 4 |

### Differences from the plan's section 2 counts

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
machine-detected outlines, so this is an estimate. Landmark buildings are skipped. 2,043 terrace footprints; 1,390 have a
named **residential** road of the main network within 60 m; **116** streets have 4 or more. Each gives one place: the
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

1. **Jetties: only 4 of 9 pass the 60 m filter.** Dropped, with the distance to the nearest public road: Pangkalan Panjang
   (61 m), Batu Jetty (69 m), Gersik Jetty (70 m), Pangkalan Sapi (98 m), Fort Margherita Jetty (167 m). E9 wants all nine:
   either exempt `jetty` from the filter or read the jetties separately.
2. Other known drops: 2 petrol stations (65 m and 93 m from a public road), 6 blocks of flats (64 to 108 m, reached by
   service roads), several cargo sources. A wider limit, or allowing service roads, for these groups would keep most.
3. **Cache version.** `services.json` is in `computeDataHash` (`vite.config.ts`), like `jobs.json`. But `Play.load()` asks
   for `jobs.json` with `world.manifest.hash`, which covers neither file. Fetch `services.json` with `withDataVersion(url)`
   (the build hash), or add both files to the manifest hash.
4. `ServicesFile` and `SERVICE_GROUPS` live in `tools/generate-world/services.ts`; that module also holds Node-free build
   rules. Move the type and group list to `src/play/` when wiring the game, and import them back into the tool.
