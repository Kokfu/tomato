# Geographic sources

All source coordinates are WGS84 (EPSG:4326). Nothing in the world is positioned by hand.

## 1. OpenStreetMap (primary source for everything horizontal; the only source for roads, water and land use)

| | |
|---|---|
| Used for | Roads, paths, bridges, building footprints, river and water bodies, land use, parks, trees, piers, landmark positions and names |
| Official URL | https://www.openstreetmap.org |
| Access method | Overpass API (https://overpass-api.de), one-time tiled extract cached locally; the browser never contacts it |
| Dataset version | OSM base timestamps `2026-11-28T12:25Z`-`13:28Z` (S2 refetch in 60 tiles; recorded in `manifest.json` and `data-src/osm/kuching.meta.json`; before S2: `2026-11-14T16:38:21Z`) |
| Coverage used | 1.476-1.584 N, 110.315-110.380 E (about 6.9 x 11.8 km: central Kuching south to the airport; S2, 2026-11-28; was 1.535-1.580 N) |
| CRS | EPSG:4326 |
| Attributes available | highway class, name, oneway, bridge, layer, tunnel/covered, lanes and width (rare), building type, building:levels and height (rare), natural/landuse/leisure classes |
| Nature of the data | Volunteer-mapped, largely traced from aerial imagery. Positions are mapped, not surveyed; typical positional accuracy of imagery-traced features is a few metres |
| Licence | Open Database License (ODbL) 1.0 |
| Attribution | "(c) OpenStreetMap contributors" shown permanently in the HUD, on the start screen and in the pause menu, linking to https://www.openstreetmap.org/copyright |

The generated chunk files are a "produced work / derivative database" of OSM data. If you
redistribute them, keep the attribution and the ODbL notice.

An alternative import path via a Geofabrik extract (https://download.geofabrik.de/asia/malaysia-singapore-brunei.html)
is described in `DEVELOPMENT_ROADMAP.md`; it yields the same OSM data in `.osm.pbf` form.

## 2. Copernicus DEM GLO-30 (elevation)

| | |
|---|---|
| Used for | Terrain height grid |
| Official URL | https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM (public mirror: https://registry.opendata.aws/copernicus-dem/) |
| Tile | `Copernicus_DSM_COG_10_N01_00_E110_00_DEM` |
| Version | GLO-30 public release (TanDEM-X acquisitions 2010-2015) |
| Resolution | 1 arc-second, about 30 m |
| CRS | EPSG:4326 horizontal, EGM2008 geoid heights |
| Nature of the data | Measured radar surface model (DSM): includes roofs and tree canopy. Stated absolute vertical accuracy < 4 m (90 % linear error) |
| Processing here | Resampled to a 16 m grid, minimum-filtered and blurred to approximate bare ground, shifted so the river surface is 0 m, blended to a constant 1.8 m bank level within about 150 m of water. The result is an **estimate** of the ground, not a survey |
| Licence | Free of charge for any use under the Copernicus DEM licence; attribution required |
| Attribution | "(c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved" (in `manifest.json`; short form in the HUD) |

## 3. Overture Maps buildings theme (machine-detected footprints where OSM has no building)

| | |
|---|---|
| Used for | Building footprints **only where OpenStreetMap has no building**: 25,990 of the 29,593 footprints in the world (17,657 Microsoft ML Buildings, 8,333 Google Open Buildings). Overture features whose source is OpenStreetMap are not used; OSM buildings come from the OSM extract directly |
| Official URL | https://docs.overturemaps.org (schema and attribution: https://docs.overturemaps.org/attribution/) |
| Access method | `overturemaps` Python CLI, one-time bbox download cached in `data-src/overture/buildings.geojsonl` (`tools/extract-map-data/fetch-overture.ts`); the browser never contacts Overture |
| Dataset version | Release `2026-10-21.0` (recorded in `manifest.json` as `overtureRelease` and in `data-src/overture/buildings.meta.json`) |
| Coverage used | Same bbox as OSM |
| CRS | EPSG:4326 |
| Attributes available | Source dataset per feature; `height` on 3 and `num_floors` on 56 features, all of them OSM-sourced, so **no machine-detected footprint has any height information**; no building type |
| Nature of the data | **Machine-detected** outlines derived from aerial / satellite imagery by Microsoft (Global ML Building Footprints) and Google (Open Buildings, confidence 0.65-0.90 in this extract). They are real detections, not surveyed or human-mapped: outlines are regularised or rounded, neighbouring buildings can be merged into one outline, positions can be offset by a few metres, and false positives or demolished buildings can occur |
| Processing here | Conflated with OSM in `tools/generate-world/overture.ts` (rules in `DATA_COVERAGE.md`); outlines simplified with a 0.3 m tolerance; every such building is labelled in the chunk data (`s`: 1 Microsoft, 2 Google) and drawn in a plain grey style |
| Licence | Buildings theme: ODbL 1.0. Per source, as stated by Overture: OpenStreetMap, ODbL; Microsoft Global ML Building Footprints, ODbL; Google Open Buildings, CC BY 4.0 |
| Attribution | "(c) OpenStreetMap contributors, Overture Maps Foundation" in the HUD and on the full map; Microsoft and Google are credited on the start screen, in the settings panel, in `manifest.json` and in `README.md` |

What the attribution documentation says (https://docs.overturemaps.org/attribution/, read on
2026-11-15):

- Buildings: "License for theme: ODbL".
- Sources listed for the theme include "(c) OpenStreetMap contributors. Available under the Open
  Database License", "Global ML Building Footprints. Licensed by Microsoft under the Open Database
  License" and "Google Open Buildings. Available under CC BY 4.0" (plus Esri Community Maps, USGS
  and others that do not occur in this extract).
- The only attribution string on the page is the one Overture uses in its own Explore tool for
  ODbL data: "(c) OpenStreetMap contributors, Overture Maps Foundation". The page gives no
  buildings-specific string and does not say where attribution must be shown.
- Crediting Overture itself is optional: for publications "you may choose to add the following
  citation ...: Overture Maps Foundation, overturemaps.org".

Two differences between Overture's page and the upstream publishers were found and are recorded
here rather than resolved: Microsoft's own repository
(https://github.com/microsoft/GlobalMLBuildingFootprints) says "This data is licensed by Microsoft
under the CDLA Permissive 2.0", while Overture lists it under ODbL; and Google's page
(https://sites.research.google/gr/open-buildings/) offers the data under CC BY-4.0 or ODbL v1.0
at the user's choice, while Overture lists CC BY 4.0 only. Neither upstream page gives a required
attribution wording. This project follows the terms as distributed by Overture (ODbL for the
theme) and credits all three parties; both readings permit this use with attribution. This is a
description of what the pages say, not legal advice.

The generated chunk files therefore contain data derived from two ODbL databases (OSM and the
Overture buildings theme). If you redistribute them, keep the attribution lines from
`manifest.json` and the ODbL notice.

## 3b. Business and street-furniture points (V2)

- **OpenStreetMap named POIs**: `tools/extract-map-data/fetch-pois.ts` (Overpass, one request,
  `out center meta` so each record carries its last-edit date). 1,546 elements: 1,403 named shops /
  amenities / tourism / offices, 113 traffic signals, 21 crossings, 5 benches, 3 bollards, 1 street
  lamp. Licence ODbL 1.0. Cached in `data-src/osm/pois.json`.
- **Overture Maps Places** (optional): `overturemaps download --type=place` for the same bbox,
  7,702 features, mostly Meta-derived (CDLA-Permissive-2.0). Used only as unverified, inspect-only
  records with confidence at least 0.75; never as signage. See `SHOP_IDENTITY.md`.
- **Not used**: Google Maps / Google Places data or imagery of any kind. The app only links out to
  Google Maps.

## 3c. Google Open Buildings 2.5D Temporal (building heights, R1)

| | |
|---|---|
| Dataset | Google Open Buildings 2.5D Temporal Dataset v1 (Earth Engine id `GOOGLE/Research/open-buildings-temporal/v1`), band `building_height`: height above the terrain in metres (0-100 m, capped at 100), predicted from stacks of Sentinel-2 images around 30 June of each year |
| Year used | 2023 (the latest), imagery 2023-01-01 to 2023-12-27 per the tile manifests |
| Used for | A measured height (`oh` in the chunk files) for every footprint whose height was a default: 52,817 of the 66,635 footprints in the world. OSM `height` / `building:levels` tags still win; landmark sites are never sampled. Applied at load with `?heights` (on by default) |
| Access method | Public Google Cloud Storage bucket `open-buildings-temporal-data` (no Earth Engine account, no key): `v1/manifests/<s2cell>_EPSG_32649_2023_06_30.json` lists the Cloud-Optimised GeoTIFF tiles; `tools/extract-map-data/fetch-openbuildings.ts` reads band 1 of the six tiles that cross the area from each tile's 1 m overview (a 2x2 mean of the 0.5 m pixels) with HTTP range requests and writes `data-src/openbuildings/building_height_2023_1m.tif` (Int16 decimetres, UTM 49N, 22.8 MB, gitignored) and `openbuildings.meta.json`; the browser never contacts Google |
| Resolution and accuracy | Pixels 0.5 m, **effective resolution about 4 m** (Google). Google states a mean absolute error of 1.5 m, evaluated only in North America, Europe and Japan (no ground truth in the Global South; tall buildings may have large errors). Our own spot check against the OSM tags here: `docs/realism/r1/NOTES.md` |
| Sampling | `tools/generate-world/openbuildings.ts`: the raster is co-registered to the footprints per 512 m cell and per footprint source (it sits 3.5-6.5 m north of them), then the median of the built pixels at least 1.5 m inside each outline, with validity and plausibility rules; rounded to storeys at run time |
| Licence | Dual: CC BY 4.0 **or** ODbL 1.0, at the user's choice. **This project uses it under CC BY 4.0**, as Overture already distributes Google's footprints under CC BY 4.0 |
| Attribution | "Google Open Buildings 2.5D Temporal Dataset (CC BY 4.0)" on the start screen credits line with Google's footprints, in `docs/ASSETS.md` and in `README.md`; citation requested by Google: W. Sirko et al., "High-Resolution Building and Road Detection from Sentinel-2", arXiv:2310.11622, 2023 |

## 3d. Meta / WRI High Resolution Canopy Height Maps v2 (trees, R2)

| | |
|---|---|
| Dataset | High Resolution Canopy Height Maps, version 2 (CHMv2), Meta and World Resources Institute: canopy height in whole metres predicted from very-high-resolution satellite imagery (a DINOv3 model trained against airborne and GEDI lidar), with a mask of unobserved pixels |
| Release chosen | v2 (2026) over v1 (2024): the same licence, newer model, Cloud-Optimised tiles with overviews (v1's tile for Kuching is 428 MB in 1-row strips). No spot check against ground truth was possible here |
| Access method | AWS Open Data, no account: `https://dataforgood-fb-data.s3.amazonaws.com/forests/v2/global/dinov3_global_chm_v2_ml3/chm/1322333023.tif` (292 MB). `tools/extract-map-data/fetch-canopy.ts` reads only the blocks over the area by HTTP range requests (about 2 minutes) and writes `data-src/canopy/canopy_height_v2.tif`, `canopy_mask_v2.tif` (uint8, EPSG:3857, 6,206 x 10,386 px, gitignored) and `canopy.meta.json`; the browser never contacts AWS |
| Imagery date | 2019-07-15 over the whole area (the tile's `metadata/1322333023.geojson`): trees cleared or planted since are not seen |
| Resolution and coverage | 1.19 m pixels; 90 % of the area observed, the rest masked (cloud) in rectangular blocks. 21 % of the observed pixels are canopy of 3 m or more |
| Used for | Tree crowns (`ct` in the chunk files): `tools/generate-world/build-canopy.ts` (`npm run data:canopy`, part of `data:streetscape`). The raster is co-registered first: west of a seam in its imagery (about 110.367 E) it sits 2 m west / 4 m north of the mapped footprints and roads (they are read 2 m west and 4 m north of their place), east of it 1 m west / south. Not read round four hand-built places (`tools/generate-world/canopy-keep.ts`). Applied at load with `?canopy` (on by default) |
| Accuracy | Meta reports its error metrics against lidar elsewhere in the world; none for Sarawak was found. Treat heights as a few metres either way; palms, young trees and dense forest are the harder cases |
| Licence | **CC BY 4.0** (AWS Registry of Open Data, `dataforgood-fb-forestsv2`) |
| Attribution | "Meta and World Resources Institute (WRI), High Resolution Canopy Height Maps v2, CC BY 4.0; source imagery © Vantor" (credits panel, start screen, `manifest.json`, `README.md`, `docs/ASSETS.md`). Citation: J. Brandt et al., arXiv:2603.06382 (2026) |

## 4. Reference material for landmark models

Landmark models are original procedural geometry. Their positions and footprints come from OSM;
their appearance is an approximation informed by public descriptions. Sources per landmark are
listed in `LANDMARKS.md`. No Google Maps imagery, Street View textures or third-party 3D models
are used.

## 5. Character model

See `ASSETS.md` for the source, author and licence of the player character.

## What is measured, mapped, inferred or estimated

| Element | Status |
|---|---|
| Road centre lines, junctions, connectivity | Mapped (OSM) |
| Road widths | Mapped for 6 ways with a `width` tag; otherwise **inferred** from lane count or road class |
| Sidewalks | Only mapped footways are drawn; none are invented. OSM has no `footway=sidewalk` ways in this area |
| Lane centre dashes | **Decorative**, not mapped |
| Building footprints | Mapped (OSM) for 3,603 buildings; **machine-detected** (Microsoft / Google via Overture, lower quality, labelled per building) for 25,990 |
| Building heights | Mapped for 5 buildings (`height`), **derived** for 92 (`building:levels` x 3.3 m + 1 m); since R1 **measured** for 52,817 (Google Open Buildings 2.5D Temporal 2023, effective resolution about 4 m, rounded to whole storeys of the building type); **estimated** by type and footprint for the remaining 13,717 (no valid or plausible measurement) and with `?heights=0` |
| Roof shapes, facades, colours | **Procedural**, not mapped |
| River and water outlines | Mapped (OSM) |
| Bridge positions and alignment | Mapped (OSM) |
| Bridge deck heights and ramps | **Inferred** (OSM has no deck elevations) |
| Terrain | **Estimated** from a measured 30 m surface model |
| River bank height (1.8 m), quay walls | **Assumed** constant |
| Individually mapped trees | Mapped (19 trees) |
| Other trees | Since R2 **measured** positions and heights from the Meta / WRI canopy height map (2019 imagery), forms chosen by rule; **procedural** only in the cells that map did not observe, on roundabout islands and medians, and with `?canopy=0` |
| Landmark positions | Mapped (centre of the matching OSM feature) |
| Landmark architecture | **Approximate** original models |
