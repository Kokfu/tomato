# MAP-REALISM-03: authentic Kuching environment (progress log)

The work is in worktree `.claude/worktrees/map-realism-03`, branch `claude/map-realism-03`, from `0e807e6`. It is **not committed, merged, pushed or deployed**: the brief says no commit until acceptance has been reviewed.

All of it sits behind one feature switch, `realmap` (`src/flags.ts`). It is on by default in the browser, `?realmap=0` returns to the baseline, and with no page (Node tests, tools) it is off.

How to extend it: `docs/realism/map3/REFERENCE.md`. Evidence: `docs/realism/map3/`.

## Status

| Phase | Status |
|---|---|
| 0 Baseline | done |
| 1 Land cover and roofs | **pilot passed**; extended to the core (108 chunks) |
| 2 Padungan frontage | done as a bounded experiment |
| 3 Landmarks | DUN and bridge done; Fort Margherita and Astana not evaluated |
| 4 Validation | unit and e2e green; real phone: p50/p95 within noise (+0 to +6 % p95), more >50 ms frames on E/F (see Performance); desktop under load |
| 5 Docs | this file, `REFERENCE.md`, references |

## Phase 0: baseline

**Baseline commit `0e807e6`** (night/city-realism-2, 2026-12-02).
- It is the newest commit on the realism line, and the newest that was benched on the real phone and passed (A +8.8 %, C/E/F about +3 %, museum hill +0 %; `6f4446c`).
- The deployed `6852418` is older and failed the phone check (+19 to 37 %). `0e807e6` adds only the corner-roof fix and three haze-shader performance fixes on top, with no geography change.
- The main checkout's uncommitted Which Cat? work (Astra) is untouched: the worktree was made from the commit.

**Briefing problems at the baseline:**
1. **Flat yellow-green ground: present.** The default for unmapped ground is rough grass `#6f843c`, and OSM residential is green. Overhead, woodland was *brighter* than built-up ground (luminance difference −2.5; Sentinel-2: +49).
2. **Red roofs: present.** Houses and terraces took clay-tile reds. Over the pilot footprints, 28 % of roof pixels are red/terracotta, against 3 % in Sentinel-2.
3. **Woods read as open grass: partly.** R2 plants the measured trees, but the crowns are pale mint over the same yellow-green.
4. **Regular kampung grain: present.** Not addressed.

**Sources and licences:**
- OSM (ODbL), Overture, Google Open Buildings 2.5D (CC BY 4.0), Meta/WRI CHMv2 (CC BY 4.0), Copernicus GLO-30.
- **New:** Copernicus Sentinel-2 L2A (free and open; "Contains modified Copernicus Sentinel data 2023, 2024, 2025, 2026") via Element 84 Earth Search, AWS Open Data. No account, key or Google source.
- **Photographs (reference only):** Wikimedia Commons and Flickr, CC BY / CC BY-SA. Listed in `roof-references.md` and `references-landmarks.md`. The three Esri-traced roof plans were not used.

**Architecture:**
- **Chunks:** 256 m JSON files, with offline post-passes adding fields in place (`ct`/`cm`/`cs` canopy, now `lc`). Meshes are built in a worker; flags reach it through the worker's name.
- **Terrain:** one mesh per chunk, painted from a land-use canvas whose hue picks the grass, earth or concrete photograph (`TerrainBuilder.ts`, `Materials.ts ground`).
- **Vegetation:** `VegetationBuilder.ts` (instanced, baked Low mesh, far crowns).
- **Roofs:** generic footprints are classified (`buildingType.ts`) and drawn by `TypedBuilding.ts`, with roof colour from a per-type list.
- **Overrides:**
  - Old-town rows with streetscape `a` use `Shophouse.ts` / `HeritageRow.ts`, and `CollisionWorld` insets their collider so the five-foot way is walkable.
  - Landmarks are drawn by their own models (`landmarks/*.ts`) behind `isProtectedLandmark`.
  - Hand-built places keep their own planting (`canopy-keep.ts`).

**Performance at the baseline** (real phone, Mali-G51, Low, p95 ms, from `6f4446c`): A 43.1, C 38.3, E 32.1, F 30.3, museum hill 28.3. **A and C already exceed the 33 ms target at the baseline.** That is a pre-existing problem, kept apart from this work.

## Phase 1: land cover and roofs

**Pilot:** chunks x −1..2, z −3..0 (Waterfront, Main Bazaar, river, DUN, north-bank woods, Kampung Boyan).
**Extension after the pilot passed:** the core, x −4..7, z −5..3 (old town, Padungan to the Great Cat, the north-bank kampungs, the edge of Petra Jaya).

### Data (offline)
- `tools/extract-map-data/fetch-sentinel2.ts`:
  - STAC search on tile 49NDB, 2023 onwards, cloud below 30 %, one item per date: 12 scenes, 2023-05-31 to 2026-07-09.
  - SCL-clear pixels only; per pixel, the median scene by red + green, so all bands of a pixel come from one date.
  - Resampled bilinearly into the world frame at 10 m: `data-src/sentinel2/` (7.2 MB, gitignored). 100 % of pixels seen clear.
- `tools/generate-world/build-landcover.ts` computes one world-wide 8 m node grid with nodes on the chunk corners, so neighbouring chunks share edge samples exactly. Each node stores:
  - **vegetation of the open ground:** NDVI unmixed between 0.15 and 0.75, divided by (1 − footprint share);
  - **tree share:** CHMv2 ≥ 5 m;
  - **bare earth;**
  - **keep:** water, a hand-built place, or unobserved.
  - Unexplained built-up signal on residential or unmapped land is **unknown** (0.62 vegetation): mostly unmapped kampung houses.
- **Size:** `lc` is 2,186 bytes a chunk, about 850 bytes gzipped.
  - Core: 108 chunks, 236 kB raw, about 92 kB gzipped.
  - Whole map, if extended: 2.9 MB raw, about 1.1 MB gzipped.
  - Only `lc` changes in the chunk files (tested on every changed file against `0e807e6`).
- **Class shares, core:** keep/water 10.6 %, woodland 15.6 %, sparse 32.3 %, grass 20.7 %, bare 0.3 %, built 20.4 %.

### Runtime (`?realmap`)
- `src/world/landcover.ts`: decoder, classes, layer colours, `LC_AREA`, tree tone.
- `TerrainBuilder.ts`: in a chunk with `lc`, the canvas gets a built-up layer (not on keep nodes), grey OSM residential/school, then the vegetation layer (lawn → woodland floor by tree share; smoothstep alpha), then the bare layer.
  - Each layer is a 33 px canvas, bilinear, with half-cell overhang so node centres land on node positions.
  - Car parks, plazas, pitches and sand are repainted crisp. The ground under crowns is woodland floor.
  - **No new draw call, texture size, material or geometry.**
- `VegetationBuilder.ts`: crowns toned deeper (linear × 0.66/0.72/0.80) in land-cover chunks, except in `cm` cells (hand-built places, unobserved). Colours only.
- `src/world/arch/roofPalette.ts`: district polygons (old town, Padungan, north bank, suburbs) × building groups give weighted tables over 11 materials, picked deterministically from the building's stable hash.
  - Shares come from 12 licensed photographs (`roof-references.md`).
  - Worship, colonial, heritage rows, old-town shophouse rows, hand-built places and landmarks keep their own materials.
  - Citywide; colours and surface code only.

### Evidence
Overhead renders use the same camera, noon, dry, High (`tools/dev/map3-topdown.mts`). The comparison is aggregate only, never per pixel or per roof (`tools/dev/map3-compare.mts`).

| metric | pilot before | pilot after | core before | core after | Sentinel-2 |
|---|---|---|---|---|---|
| luminance correlation with S2, per 8 m block | −0.039 | **0.375** | −0.013 | **0.436** | 1 |
| greenness correlation | 0.545 | **0.605** | 0.429 | **0.516** | 1 |
| built − woodland luminance | −2.5 | **23.6** | 0.3 | **27.0** | 49.2 / 56.3 |
| roof pixels red/terracotta | 28.1 % | 23.4 % | 15.9 % | 11.1 % | 3.3 % |
| roof pixels grey + white | 35.5 % | 43.6 % | 31.2 % | 41.3 % | 74–77 % |

- Files: `shots/top-*.png`, `core-*.png`, `compare-pilot.json`, `compare-core.json`.
- The remaining red in the pilot is mostly Main Bazaar's hand-built heritage rows and the old-town shophouse rows (verified materials, left alone). The S2 roof shares are blurred at 10 m: a direction, not a target.
- **Pedestrian and oblique pairs:** `shots/pilot-pairs.jpg`, `pilot-pairs-kampung.jpg` (11:00, dry, High).
  - Kampung yards are worn grass and earth instead of a lawn, and the woodland floor is dark.
  - Kampung roofs are grey/blue/red/white metal, and the Waterfront paving is unchanged.
- **Seams:** none at chunk borders inside the area (`shots/seamcheck-after.png`, capture tiles offset from the chunk borders); edge nodes are identical by test. The area's outer edge shows the old paint beyond it.

### Problems found and fixed during the pilot
- The kampung ground first read as a bare grey plain. Cause: S2 sees unmapped houses there. Fixed by roof unmixing and the unknown-cover rule.
- The rule then greened a paved commercial plaza by the Waterfront. Fixed by limiting it to residential/unmapped land and by the smoothstep alpha.
- Hand-built places' ground was tinted. Fixed with keep zones from `canopy-keep.ts`.
- A line at x = 256 was a capture-tile artifact, not a seam.

## Phase 2: Padungan streets and frontage (bounded experiment)

**Area:** `FRONTAGE_AREAS` `padungan-p2`, x 1150..1340, z 600..840. Shophouse blocks 237530595, 951479876, 951479882, 951479880 and 4537196052019059; the terrace block 951479873/75/74/79 beside them.

**Streets (investigated, measured):** `streetFrontage()` marches straight out from each wall against the mapped carriageways (with widths) and the neighbours' edge context.
- Measured rooms between wall and carriageway edge in the area: 0.5–9.5 m.
- Most of these streets are OSM `service`.
- Five-foot ways and sidewalks: **no mapped data** (0 km of mapped sidewalks citywide), treated as unknown. No kerb, sidewalk or drain was added.
- Road geometry, the drive and walk graphs and colliders are untouched (tested).

**Frontage (`TypedBuilding.frontageWall`, `fireWalls`):** street walls are drawn lot by lot.
- Shophouse lots are about 5.2 m, terrace units about 6.6 m.
- Each lot has its own paint, upper window row and parapet step.
- Pilasters on the lot lines stand 0.12 m proud.
- Shophouses get one continuous canopy at the ground-storey head (a constant covered-walk height), with a fascia per lot. It is at most 2.2 m deep, always 0.6 m short of the nearest carriageway, and at least 2.7 m clear.
- Terraces get fire walls through the roof at the unit lines.
- Nothing is recessed into the footprint: a five-foot way inside the collider could not be entered.
- Old-town styling is not applied to kampung or detached houses.

**Evidence:** `shots/p23-pairs.jpg` (f1, f3, f4, f6), `exp-top-after.png`.
- The terrace row reads as units under fire walls.
- The shophouse rows gain a canopy line, parapet rhythm and per-lot paint.
- One building typed `terrace` (951479873) is drawn as a 6-storey block by R1's measured height; the frontage only adds lots to it.

**Cost (Node, deterministic, `tools/dev/map3-cost.ts`, `cost.json`):** +1,342 / +598 / +132 / +268 building triangles in chunks 4_2 / 4_3 / 5_2 / 5_3 at High, fewer at Low, none at far detail. A few ms more build time per chunk, in the worker. All other chunks: identical triangles.

## Phase 3: landmarks

References (`references-landmarks.md`): L1 HannoSEA 2009, CC BY-SA 4.0; L2/L3 Fabio Achilli 2018, CC BY 2.0; L4 Commons own work, CC BY-SA 4.0.
- **Darul Hana Bridge:** the invented yellow and orange "hornbill" beak and casque are gone. The mast is now two legs meeting at 20 % of its length, then one white shaft tapering to a slim hooked point, as photographed. Pier, anchor, published lean and length, stays and deck are unchanged; the model has no colliders and the walkable deck comes from road data. The e2e test "Darul Hana Bridge is traversable end to end" passes.
- **DUN:** the silhouette is already photo-based (V2). The roof metal goes from saturated orange gold to champagne/khaki (`0xd4bd86`, metalness 0.55, roughness 0.5). Same material and program, so no new shader compile.
- Evidence: `shots/p3-pairs.jpg` (deck view, Waterfront view).
- **Not done:** Fort Margherita and Astana, for time. DUN distance rendering was looked at in aerials only.

## Phase 4: validation

- `npm run typecheck`: clean.
- `npm test`: **496/496**.
  - 2 tests need `data-src/osm/kuching.json`, which a fresh worktree lacks. It was junctioned read-only from the main checkout; without it those 2 fail, as before this work.
  - `map3-realmap.test.ts`, 10 tests, covers:
    - flag and encoding;
    - `lc` exactly in `LC_AREA`, with ≥ 180 shared edges identical;
    - every changed chunk file equal to `0e807e6` apart from `lc`;
    - roof determinism and district shares;
    - tree tone;
    - building positions and indices identical flag on/off;
    - collision samples (inside-building at 1 m and 4 m, water, 1.5 m grid over 8 chunks) identical flag on/off;
    - frontage limits.
- **Targeted e2e, desktop-1920: 34/34 passed** in 17.8 min (`e2e-targeted.txt`):
  - district (Main Bazaar walk, five-foot ways, blocking);
  - driving (V7 and V4);
  - gameplay (Darul Hana Bridge traversable, frame-rate independence, streaming);
  - landmarks;
  - m5-padungan, m5-waterfront;
  - shader-prep;
  - production.
- **Production build (`vite build`):** OK.
- **Mobile rendering (emulated 390 × 844, Low):** `shots/mobile-pairs.jpg`. The Waterfront, a kampung street and an aerial of the north bank all render with the switch on and off, with no page errors.
- **Coordinates:** `GeoProjection.ts` is unchanged; land cover is sampled through `worldToGeo` → UTM / Mercator. The chunk geography is byte-identical apart from `lc`.
- **Performance:** see below.

### Performance
**Desktop** (`docs/realism/map3/bench2/`, `drive-bench.ts`): Medium quality, scenarios A (stationary, old town) and E (central loop). Two runs each (cold, warm), two alternating pairs: base `0e807e6` → map3 → base → map3. Same machine, which was 45 % or more busy with other applications.

| | base p95 (4 runs) | map3 p95 (4 runs) | mean p95 | median frame |
|---|---|---|---|---|
| A | 28.1 / 30.2 / 29.3 / 31.0 | 31.7 / 29.8 / 34.3 / 32.6 | 29.7 → 32.1 (+8 %) | 25.2 → 26.5 |
| E | 21.7 / 21.8 / 21.9 / 22.6 | 22.6 / 21.7 / 24.0 / 23.6 | 22.0 → 23.0 (+4.5 %) | 16.8 → 16.9 |

- Both builds draw the same: max draw calls 294–399, max triangles 1,069–1,253 k, the same shader programs (87/86) and the same 2 compiles.
- Phase 1 adds no draw call, texture size, geometry or shader. Phase 2 adds geometry only in 4 Padungan chunks that neither route reaches. Phase 3 changes only material constants (same program).
- The ranges overlap. The last pair ran slowest for both builds as the PC's background load grew, so the A difference is not separable from noise on this machine. **It is reported, not hidden**, and is the first thing the phone bench should settle.
- **No resolution or quality was reduced.**
**Real phone** (`docs/realism/map3/phone/`, `phone-bench.sh`, Mali-G51, Low, full resolution, adaptive quality off): base `0e807e6` and map3 alternated, 3 pairs, 2026-12-02 13:14–15:40. Median of the 3 runs:

| Route | p50 base → map3 | p95 base → map3 | p95 runs base / map3 | >50 ms frames base → map3 |
|---|---|---|---|---|
| A stationary old town | 30.6 → 30.3 | 42.8 → 43.2 (+0.9 %) | 42.8 43.1 40.5 / 43.2 45.6 40.8 | 2 → 4 |
| C block loop | 27.1 → 27.2 | 38.7 → 38.8 (+0.3 %) | 39.7 38.7 38.2 / 38.8 38.8 38.4 | 26 → 31 |
| E central loop | 22.5 → 22.2 | 36.3 → 35.6 (−1.9 %) | 36.3 36.9 35.6 / 34.8 35.6 36.6 | 60 → 82 |
| F fast trunk | 26.4 → 26.7 | 39.7 → 41.9 (+5.6 %) | 39.7 36.2 41.0 / 44.3 41.9 40.6 | 49 → 61 |

- **p50 and p95: no regression.** All within the +15 % limit used for earlier phone checks, and the run-to-run ranges overlap on every route.
- **Pre-existing overruns:** every route is over 33 ms p95 on the **baseline** today (A 42.8, C 38.7, E 36.3, F 39.7). The phone ran warmer than the earlier `6f4446c` check (GPU 49–63 °C), which lifts E and F above that check's 32.1/30.3. These overruns are not caused by this work.
- **Stalls:** more frames over 50 ms on E (+37 %) and F (+24 %). Frames over 100 ms are unchanged (C 1 → 1, E 0 → 0 in the medians) and no run has a frame over 200 ms on map3 (base run 1 C had one).
  - The extra time is in `other` (outside the app's JS: compositor and GPU wait); render ms per frame and chunk build ms are the same.
  - Route F lies outside the land-cover area (chunks z 6..10) and the frontage area; there map3 only changes roof colours, with identical geometry and programs. So the F difference is most likely device noise, but it is **reported, not explained away**: a longer bench would be needed to settle it.
- **Identical work:** draw calls, triangles, shader programs (71–72) and the one late compile are the same for both builds. That compile is pre-existing: the Carpenter Street harmony-arch plaque, on C and E.
- **No resolution or quality was reduced.**
- **Node, deterministic** (`cost.json`): building triangles are unchanged outside the 4 frontage chunks. Build time per chunk is within noise outside them, a few ms more inside them (in the worker).

## Changed files

- **Source:**
  - `src/flags.ts` (+`realmap`)
  - `src/world/types.ts` (`lc`)
  - `src/world/landcover.ts` (new)
  - `src/world/TerrainBuilder.ts`
  - `src/world/VegetationBuilder.ts`
  - `src/world/arch/roofPalette.ts` (new)
  - `src/world/arch/frontageRow.ts` (new)
  - `src/world/arch/TypedBuilding.ts`
  - `src/world/BuildingBuilder.ts`
  - `src/world/landmarks/darulHanaBridge.ts`
  - `src/world/landmarks/dun.ts` (CRLF kept)
- **Data:** `public/data/kuching/chunks/*.json` (108 files, `lc` only), `public/data/kuching/manifest.json` (hash and attribution).
- **Tools (new):**
  - `tools/extract-map-data/fetch-sentinel2.ts`
  - `tools/generate-world/build-landcover.ts`
  - `tools/geo/png.ts`
  - `tools/dev/map3-topdown.mts`
  - `tools/dev/map3-compare.mts`
  - `tools/dev/map3-cost.ts`
- **Tests:** `tests/unit/map3-realmap.test.ts`, `tests/unit/map3/{geometry,collision}.ts`, `tests/unit/flags.test.ts`.
- **Docs:** this file, `docs/realism/map3/*`.
- **Not in git:** `data-src/sentinel2/` (fetched), and the `data-src/canopy` and `data-src/osm` junctions to other checkouts.

## Owner review fix (2026-12-03)

The owner reviewed on/off pairs (`docs/realism/map3/review/realmap-review.jpg`: off, first version, fixed; Low, 09:40, dry) and asked for two fixes before accepting:
- **Kampung yards and verges read as sand lots** (views 01, 02, 05). Most kampung nodes are 0.35 to 0.5 vegetation cover (grass between unmapped houses). The first ramp (0.25 to 0.85) left them mostly the warm built-up colour, which the terrain shader reads as concrete, so they looked beige. Fix: the vegetation layer ramps in from 0.12 to 0.5 cover, and built-up / residential ground is neutral grey instead of beige (`landcover.ts`). Paving under 0.15 cover stays paving. The woodland floor is unchanged.
- **Blue metal roofs too saturated up close** (view 09). Fix: the four blues move 40 % toward grey, like sun-faded paint (`roofPalette.ts`). The material shares are unchanged.

Satellite check, core, same top-down camera as `core-after` (`shots/compare-core-fix.json`; the PNG is not kept):

| metric | baseline | first version | fixed | Sentinel-2 |
|---|---|---|---|---|
| luminance correlation | −0.013 | 0.436 | **0.414** | 1 |
| greenness correlation | 0.429 | 0.516 | **0.451** | 1 |
| built − woodland luminance | 0.3 | 27.0 | **25.5** | 56.3 |
| roof pixels blue | | 3.1 % | **1.5 %** | 0.8 % |
| roof pixels red/terracotta | 15.9 % | 11.1 % | **10.9 %** | 3.3 % |

The ground gives back a little of its satellite match for a kampung that reads as worn grass at street level. Colours only: no geometry, draw call, texture or shader change. Typecheck clean, unit 496/496.

## Outstanding defects and limits

1. **Phone stalls:** the real-phone p50/p95 show no regression, but frames over 50 ms rose on E and F (F is outside every changed area, so most likely noise). Only one device was tested, the Mali-G51; no iOS or high-end Android.
2. **Desktop frame times are noisy:** the PC was 45–76 % busy with other applications.
3. The land-cover area has a visible edge where the old paint begins (outer border of `LC_AREA`). Extending to the whole map costs about 1.1 MB gzipped.
4. Built-up ground is still more yellow overhead than S2 (render built [157,150,126] vs S2 [176,170,164]). Some of that is the warm noon light, which applies to every surface.
5. Roof reds are still above S2 in the old town (verified heritage rows). The Padungan palette rests on inferred [A] evidence (no elevated photo).
6. Frontage is in one experiment area only. Typed `terrace` sometimes means a measured tall block. Canopies and lots are inferred, not mapped.
7. Fort Margherita and Astana are not evaluated. The kampung grain is still regular.
8. Housekeeping: `docs/realism/map3/bench/` holds one partial, superseded run (the first bench, stopped). It can be deleted.

## Next unfinished task
Owner review of the before/after pairs (`docs/realism/map3/shots/`) and of the phone result, then commit on approval. After that: Fort Margherita and Astana against photographs, and a decision on extending `lc` citywide.
