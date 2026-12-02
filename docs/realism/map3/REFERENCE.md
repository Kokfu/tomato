# Land cover, roof palettes and street frontage: how to extend them (MAP-REALISM-03)

Everything below is behind the `realmap` flag (`src/flags.ts`): on by default in a browser, `?realmap=0` turns it off. Nothing here changes footprints, roads, the drive and walk graphs or colliders; the tests in `tests/unit/map3-realmap.test.ts` check that.

## 1. Land cover (`lc`)

**Data.** The pipeline runs once per data refresh:

1. `node tools/extract-map-data/fetch-sentinel2.ts [--force] [--max=12]` builds the cloud-masked Sentinel-2 L2A median composite in the world frame (10 m) at `data-src/sentinel2/`. It covers the whole chunk grid already, so a new district needs no refetch unless the grid grows.
2. `node tools/generate-world/build-landcover.ts --chunks=cx0,cz0,cx1,cz1` writes `lc` into the chunks of that rectangle and removes it everywhere else. `--all` does every chunk. `--png=<dir>` writes a satellite and class preview, and `--report=` a JSON of class shares and S2 means. It needs `data-src/canopy/` (fetch-canopy.ts).
   - Run it after any chunk rebuild, like `data:canopy`, because it rewrites the manifest hash.
   - The rectangle defaults to `LC_AREA` in `src/world/landcover.ts`. Today that is the core, chunks x −4..7, z −5..3 (108 chunks). The phase-1 pilot was `LC_PILOT`, x −1..2, z −3..0.
   - To add a district, widen `LC_AREA` (or pass `--chunks`) and rerun. The unit test reads `LC_AREA`.

**Model.** A node grid of 8 m, aligned to chunk corners and computed in world coordinates, so shared edges are identical. Each node stores:

| Field | Bits | Source |
|---|---|---|
| vegetation of the open ground | 4 | NDVI unmixed between 0.15 and 0.75, divided by (1 − footprint share) |
| tree share | 4 | CHMv2 ≥ 5 m |
| bare earth | 3 | red/green with low NDVI, not under footprints |
| keep | 1 | the earlier paint stays: open water (NDWI), a hand-built place (the canopy pass's keep zones: Waterfront, Plaza Merdeka, The Spring, Saradise) or no clear observation |

- Unexplained built-up signal (no mapped footprint) on residential or unmapped land counts as unknown: it becomes 0.62 vegetation. These are mostly unmapped kampung houses. Commercial forecourts and plazas stay paving.
- All thresholds are in `LC_RULES`.

**Runtime.** `TerrainBuilder.groundTexture()` paints the layers in this order:

1. rough grass, as before
2. the built-up layer: `LC_COLOURS.built`, except on keep nodes
3. OSM land use (residential and school get grey tints from `LC_AREA_TINT`)
4. the vegetation layer, then the bare layer. Each layer is a 33 px canvas stretched with half-cell overhang. Vegetation alpha is a smoothstep from 0.25 to 0.85 cover, so 10 m pixels with tree bleed over paving stay paving.
5. crisp OSM surfaces: parking, plaza, pitch, sand
6. canopy floor, airfield, roads, aprons, as before

`VegetationBuilder` tones crown colours with `LC_TREE_TONE` in land-cover chunks, except in `cm` cells (hand-built places, unobserved). Colours stay inside the terrain shader's hue rule: green means grass, warm means earth, grey means concrete.

**Checking a new district.**

1. Render top-down before and after with matching settings: `node tools/dev/map3-topdown.mts out.png --url=...?realmap=0 --x0= --z0= --cols= --rows=`, then the same without `?realmap=0`.
2. Compare: `node tools/dev/map3-compare.mts before.png after.png --out=compare.json`. It reports per-class mean colours, the per-8 m-block luminance and greenness correlation with Sentinel-2, the built − woodland contrast, and the roof colour families. Higher correlations and a contrast closer to S2's are better. Never judge a single pixel or a single roof.
3. Seams: shoot with tile borders offset from chunk borders (for example `--x0=-128`). A line that sits on a capture-tile border is the capture, not the data.

**Asset size.** 2,186 bytes per chunk in the JSON, about 850 bytes gzipped (+12 % on an average chunk download).

| Extent | Raw | Gzipped |
|---|---|---|
| Pilot (16 chunks) | 35 kB | |
| Core (108 chunks) | 236 kB | about 92 kB |
| Whole map (1,316 chunks) | 2.9 MB | about 1.1 MB |

The GPU cost is nil: same canvas size, same material, no new draw call.

## 2. District roof palettes (`src/world/arch/roofPalette.ts`)

- `DISTRICTS`: coarse polygons in world metres (old town, Padungan, north bank). Everything else is `suburbs`.
- `ROOF_TABLE[district][group]`: material weights. The groups are pitched homes, kampung, flat, industrial and school. Worship, colonial and open roofs keep their own.
- `ROOF_MATERIALS`: colours (as seen from above), surface (corrugated metal or plain/tile) and a rust range.
- `pickRoof(type, x, z, hash)`: deterministic from the building's stable hash; it uses a remix, so the old colour bits do not correlate with it.

**Adding a district:**

1. Add a polygon to `DISTRICTS`, placed before the polygons it overlaps.
2. Add its row to `ROOF_TABLE`, with evidence in `roof-references.md`: licensed photos only, [O]/[A] marked.
3. Run the unit test. It checks the drawn shares against the table where a sample chunk has 150 or more homes, so add a sample chunk for the district.

Hand-built places, heritage rows, old-town shophouse rows (streetscape `a`) and landmarks never reach `pickRoof`.

## 3. Street frontage (`src/world/arch/frontageRow.ts`)

**Where.** Only in `FRONTAGE_AREAS`: today `padungan-p2`, x 1150..1340, z 600..840. Only for typed `shophouse` and `terrace` buildings, and only at near detail.

**Which walls.** `streetFrontage(ring, data, ox, oz)` marches straight out from three points on each wall, in 0.25 m steps up to 14 m, against the chunk's carriageways and its neighbours' (EdgeContext).

- A wall is a frontage if a carriageway that runs along it (|cos| ≥ 0.8) is in front of it.
- Its room is the distance to the first carriageway of any kind.
- Walls with less than 0.3 m of room stay plain.
- OSM maps many estate and shophouse-block streets as `service`, so service roads count as streets.

**What is drawn** (`TypedBuilding.frontageWall`, `fireWalls`):

- Lots of about 5.2 m (shophouse) or 6.6 m (terrace unit). Each lot has its own paint, upper window row and parapet step (0 / 0.2 / 0.35 / 0.7 m).
- Pilasters on the lot lines, 0.34 m wide and 0.12 m proud of the wall.
- On shophouses, one continuous canopy at the ground-storey head (a constant covered-walk height), with a fascia per lot. It is `min(2.2, room − 0.6)` deep, at least 0.9 m, and at least 2.7 m clear above the walk.
- On terraces with a gable roof, fire walls at the unit lines, 0.32 m above the roof.

**What is not drawn.** Nothing is recessed into the footprint. A five-foot way inside the collider would be a walk nobody could enter. Rows that really have one should go through the streetscape `a` annotation, which insets the collider and the facade together (`CollisionWorld`, `Shophouse.ts`).

**Extending.** Add an area to `FRONTAGE_AREAS`, then check:

- the cost: `node --experimental-transform-types tools/dev/map3-cost.ts <keys>` (building triangles and build ms, flag off and on);
- the collision test, with the new keys added to `tests/unit/map3/collision.ts`;
- street-level shots.

Old-town styling is not applied here. Kampung houses, detached houses and modern blocks keep the typed generator.

## 4. Landmarks (phase 3)

See `MAP_REALISM_PROGRESS.md`, phase 3. Landmark models are in `src/world/landmarks/*.ts`. Anchors come from the mapped OSM features and `landmark-sites.json`; changes keep those and the bridge decks (`b.f & 1` road decks and `build-graph --decks`) untouched.
