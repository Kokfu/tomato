# R1: measured building heights (Google Open Buildings 2.5D Temporal)

Branch `claude/realism-r1-heights-b3b777`, cut from `night/city-realism-2` at 55f8e57. Flag `heights` (`?heights=0` is
S1's guessed storey count). Local commit only: not pushed, not merged.

## What changed

Every footprint whose height was a default (no OSM `height` / `building:levels` tag) now takes the height Google Open
Buildings 2.5D Temporal predicted for it in 2023, rounded to whole storeys of its building type. That is
**52,817 of the 66,635 footprints (79.3 %)**. The skyline is no longer invented: the Padungan hotels, Petra Jaya's
government towers, Satok's tower and the southern malls stand at measured heights (up to 85.6 m, the Sheraton), and
the residential districts get their measured one- or two-storey split instead of a hash.

| Piece | File |
|---|---|
| Generic raster helpers (UTM, GeoTIFF read/write with deflate, sample in a ring with inset and fallbacks, point sample, quantile): reusable for canopy heights | `tools/geo/raster.ts` |
| Fetch: public bucket, 1 m overview, band `building_height`, merged across S2 cells | `tools/extract-map-data/fetch-openbuildings.ts` |
| Co-registration and per-footprint measurement (rules in `OB_RULES`) | `tools/generate-world/openbuildings.ts` |
| Build step 2d: `oh` (cm) on each footprint with a default height; report in `build-report.json` (`openBuildings`, `stats.bMeasured`) | `tools/generate-world/build.ts` |
| Load patch: `hs` 2 + `oh` -> `h = oh`, `hs = 3`, with the exclusions below; flag `heights` | `src/world/heights.ts`, `src/world/worker/chunkData.ts`, `src/flags.ts` |
| Storey rounding of a measured height per type; a measured height is believed for a block only above 18 m | `src/world/arch/buildingType.ts` (`measuredMassing`, `MEASURED_STOREYS`) |
| Report: coverage, spot check, histograms with the game's own classifier and massing | `tools/dev/r1-heights.mts` -> `docs/realism/r1/heights.json` |
| Alignment diagnostic | `tools/dev/r1-offset.mts` |
| Unit tests (8) | `tests/unit/r1-heights.test.ts` |

## Data access (no account)

The dataset is public in Google Cloud Storage, so Earth Engine was not needed and no account was created:
`gs://open-buildings-temporal-data/v1/manifests/<s2cell>_EPSG_<utm>_<year>_06_30.json` lists one S2 cell's tiles
(Cloud-Optimised GeoTIFF, 3 bands, 25,000 px of 0.5 m, 15 overviews). Kuching (UTM 49N) lies on two S2 cells, `31fbc`
and `31fb4`, six tiles. The fetch reads band 1 (`building_height`) from each tile's 1 m overview with HTTP range
requests in about 70 s and writes `data-src/openbuildings/building_height_2023_1m.tif` (7,411 x 12,315 px, Int16
decimetres, deflate, 22.8 MB) plus `openbuildings.meta.json`. The 1 m overview was checked against the 0.5 m pixels
on a 256 m window in the old town: every overview pixel is the exact mean of its 2 x 2 (65,536 of 65,536), so nothing
is lost that the 4 m effective resolution had. Where the two cells' tiles overlap the larger value wins (a pixel on a
cell's edge mixes the -99 nodata into its mean and comes out low or negative). Every pixel of the area is covered.

Licence: CC BY 4.0 **or** ODbL 1.0 at the user's choice; this project uses **CC BY 4.0** (as Overture already passes on
Google's footprints). Credited in `src/ui/Credits.ts`, the start screen, `manifest.json` and `README.md`; citation
W. Sirko et al., arXiv:2310.11622 (2023). Google states 1.5 m mean absolute error, evaluated only in North America,
Europe and Japan, and heights capped at 100 m.

## Method

1. **Co-registration.** The raster does not sit on the footprints. Shifting OSM footprints of 100-1,000 m2 over the
   raster and counting built pixels (>= 1.5 m) inside them (`tools/dev/r1-offset.mts`) peaks well away from zero:
   OSM north of the river about (+1 E, +3.5 N) m, south of it (+1, +5), Microsoft (+2, +6.5), Google (-2, +5); the
   built share at zero shift is 0.82 against 0.91 at the peak. So the shift is estimated per 512 m cell and per
   footprint source (80 footprints of 60-3,000 m2 per cell, 2 m search over -8..8 E, -4..12 N, refined to 1 m; under
   25 footprints, or more than 4 m from the citywide shift, takes the citywide one). Citywide: OSM (1, 5), Microsoft
   (2, 6), Google (-2, 5); 385 of 386 cells keep their own. The footprints move onto the raster only to be read.
   This lifted the share of footprints with a valid height from 70.8 % to 79.4 %, with the unbuilt group falling from
   16,295 to 9,369.
2. **Sampling.** Pixel centres at least 1.5 m inside the outline (holes excluded), because at a 4 m effective
   resolution the edge pixels mix roof with ground or neighbour; under 4 such pixels, every inside pixel; a footprint
   smaller than a pixel reads the pixel under its centroid. Of the 53,202 measured in the build (before the cut to the area's chunks), 48,202 were read from
   the inset pixels and 5,000 from all inside pixels.
3. **Validity.** Pixels under 1.5 m count as "no building". Under half the pixels built: no measured height (Open
   Buildings does not see a building there in 2023). The height is the **median** of the built pixels; it must be
   2.5-100 m and at most 5 x the square root of the footprint area.
4. **Rounding at run time.** The building type is classified as before, except that a measured height makes an
   untagged block a mid-rise only above 18 m (a 4-storey shophouse row measures 15-17 m; 15.5 m would turn rows into
   blocks of flats). The measured height minus a roof allowance (about half the type's pitched-roof rise: house 1.1 m,
   kampung 1.0, school 1.2, warehouse 0.6, flat roofs 0) is rounded to whole storeys with the type's own ground and
   upper storey heights (the same ones the guess used: shophouse 3.9 + 3.3 m, house 3.1 + 3.0, midrise 4.4 + 3.2,
   mall 5.6 + 5.2 ...), so the facade atlas stays one storey per row and the wall top lands within half a storey of the
   measured eaves. Kampung houses keep their stilts. Worship, colonial and open-roof forms keep the height itself.
5. **Left as they were:** OSM-tagged heights (5 `height`, 92 `building:levels`), the 4 registered landmark sites (never
   sampled), the old-town rows the streetscape pass annotated (`a`), every footprint in the Main Bazaar district, and
   the buildings the hand-built places size themselves (V5 section and Jalan China blocks, The Spring, Vivacity,
   Saradise's blocks and pavilions, the airport terminal and tower). The patch runs first in `patchChunkData`, so the
   district patches still set their own heights over it.

## Coverage

Of the **66,635** footprints in the world (S1's 1,316 chunks), `tools/dev/r1-heights.mts`:

| Group | Footprints | Share |
|---|---|---|
| Measured height applied (`oh`; the build stored 52,817, the tool re-sampling the centimetre outlines finds 52,782) | 52,817 | 79.3 % |
| OSM-tagged (`height` 5, `building:levels` 92): tag kept | 97 | 0.1 % |
| Open Buildings sees no building there in 2023 | 9,367 | 14.1 % |
| Median under 2.5 m (sheds, carports, small houses blurred into the ground) | 4,369 | 6.6 % |
| Too slender for the footprint (a neighbour's tower bleeding in) | 16 | 0.02 % |
| Landmark sites (never sampled) | 4 | |

By source: OSM 9,577 of 9,980 (96 %), Microsoft 31,365 of 35,682 (88 %), Google 11,875 of 20,973 (57 %). Google's
footprints are the weak group: 70 % of them are under 50 m2, and under 50 m2 half read as "no building" even after
registration (sheds, kiosks, carports, false positives; and a 4 m effective resolution cannot resolve a 5 x 8 m roof).
Every footprint without a measurement keeps S1's guess, so nothing is worse than before for lack of data.

## Spot check against the OSM tags (the only references; none invented)

The reference set is every OSM building here with a `height` (5) or a usable `building:levels` (90 of 92; one is
"unbuilt" in 2023 and one reads under 2.5 m). Their measured heights are computed exactly like everyone else's
(registration, inset pixels, built-pixel statistic) but not applied: in the game the tags win. Candidate statistics
were compared; the median was chosen:

| Statistic of the built pixels | `building:levels` (n 90): MAE in storeys | bias | exact / within one storey | MAE in m vs levels x 3.3 + 1 | `height` (n 5): MAE | bias |
|---|---|---|---|---|---|---|
| **median (used)** | **1.10** | +0.48 | 35 / 71 | **3.73 m** | **7.69 m** | +5.77 m |
| p60 | 1.22 | +0.69 | 38 / 70 | 4.17 m | 7.70 m | +6.06 m |
| p75 | 1.48 | +1.12 | 39 / 70 | 5.11 m | 7.87 m | +6.41 m |
| p90 | 1.84 | +1.69 | 40 / 65 | 6.34 m | 8.30 m | +7.30 m |

(Storeys from a measured height use the project's own conversion of levels, levels x 3.3 m + 1 m, inverted. Without
registration the median scored 1.01 storeys / 3.52 m on 89 references: registration costs the tagged, mostly large OSM
buildings a little and buys the small machine-detected ones a lot; see Coverage.)

By tagged level count, the median of the measured medians: 1 level 6.5 m (n 10), 2 levels 8.0 m (29), 3 levels 9.5 m
(16), 4 levels 13.0 m (21), 5 levels 19.6 m (6), 7 levels 20.9 m (2), 8 levels 39 m (1), 9 levels 51 m (4), 12 levels
58 m (1). So the measurement **compresses** the low range: one-storey buildings read high (a pitched roof, and the
4 m blur of a small footprint), three-storey ones read low. Towers come out in the right range.

The five `height` tags: three houses tagged 7, 7 and 8 m read 5.3, 4.8 and 7.1 m (errors 1.7, 2.2 and 0.9 m, which is
Google's own 1.5 m figure); the two Canaan Square blocks, tagged `height=11.5` and `building:levels=B1,G.1,2,3`, read
26.1 and 30.6 m. The tag and the measurement disagree by 15 and 19 m; I cannot tell which is right without a
photograph (the tag's own level list implies about 15 m above ground, so both may be off). That pair is most of the
7.69 m MAE; without it the three houses' MAE is 1.6 m.

## Heights before and after (what is drawn, from the game's own classifier and massing)

Drawn wall height of all 66,632 typed buildings (`?heights=0` vs on):

| Drawn height | 0-3 m | 3-6 m | 6-9 m | 9-12 m | 12-15 m | 15-20 m | 20-30 m | 30-45 m | 45-60 m | 60-100 m |
|---|---|---|---|---|---|---|---|---|---|---|
| Before (guess) | 11,348 | 25,580 | 23,617 | 4,277 | 1,533 | 71 | 164 | 42 | 0 | 0 |
| After (measured) | 9,751 | 36,322 | 17,593 | 1,953 | 497 | 209 | 178 | 88 | 28 | 13 |

Mean drawn height 5.01 -> 4.50 m; tallest 40.6 -> 84.4 m. Storeys: 1 storey 36,928 -> 44,572, 2 storeys
23,953 -> 19,160, 3-4 storeys 5,507 -> 2,401, 5 or more 244 -> 499 (up to 26). The guess made a third of the
city 2-4 storeys by hash; the measurement says most of Kuching's houses are single-storey and that the 3-4 storey
blocks are fewer, while the real towers (hotels, government buildings, condominiums) rise to 50-85 m.

Building types. The classifier now reads a measured height in three places: above 18 m an untagged block is a
mid-rise (15.5 m for a mapped height); above 10 m a residential footprint is a block of flats; under 5.55 m (one
storey once rounded) a footprint the size-and-road rules would have made a shophouse row or a mid-rise becomes a house
(up to 420 m2) or a warehouse/workshop. Citywide, of 66,632 typed buildings: shophouse -> warehouse 1,607, shophouse ->
house 722, shophouse -> mid-rise 79, house -> mid-rise 73, terrace -> mid-rise 46, warehouse -> mid-rise 29, mid-rise ->
warehouse 24, mid-rise -> terrace 17 (`building=apartments` footprints measured at 10 m or under, which lost the 15 m
default that made them blocks), and 26 others. Totals: shophouse 7,309 -> 4,901, warehouse 882 -> 2,484, mid-rise
238 -> 450, house 37,943 -> 38,592.

The single-storey rule came from the blind review (below): without it 2,337 footprints were drawn as one-storey
shophouse rows with shopfronts, which Kuching hardly has.

## City tour before / after and realism

The fixed tour (`tools/dev/city-tour.json`, 19 views) plus four R1 views (`docs/realism/r1/r1-views.json`: elevated
third-person shots of the Padungan riverfront from across the river, Petra Jaya, Satok and the southern suburbs, aimed
at the tallest measured clusters), desktop 1366x768 Medium and phone 390x844 Low (`--time=9.67 --rain=0`,
`?adapt=0`), baseline = 55f8e57 build, after = this build: `desktop-base/`, `desktop-r1/`, `phone-base/`, `phone-r1/`,
sheets `sheet-desktop.jpg`, `sheet-phone.jpg` (every pair) and `sheet-desktop-changed.jpg` (the views that change).

Fourteen of the nineteen fixed views do not change at all: the old town, the M5 places, The Spring, Vivacity,
Saradise and the airport are hand-built or excluded on purpose. What changes is the generated city behind and around
them, and the skyline.

**Scoring was blind.** A reviewer agent saw each before/after pair as A/B in random order (keys in `raw/`), knowing
only that the two differ in generated building heights, and scored each image 1-5 against what Kuching looks like.
A first round (desktop) found one regression, which was fixed before the final round: 2,337 footprints measured as
one storey were drawn as one-storey shophouse rows with shopfronts ("not a real Kuching type"), and an apartment
block measured at 11 m had become a pitched terrace. Final round (desktop and phone, 16 pairs):

| View | Desktop before -> after | Phone before -> after | Reviewer's preference on heights |
|---|---|---|---|
| 09 Satok | 2.5 -> 2.5 | **3.0 -> 2.5** | before (the block behind the market: guessed 4 storeys, measured 2) |
| 11 Residential (Overture only) | 3.0 -> 3.0 | 3.0 -> 3.0 | before, slightly (a guessed 3-storey shophouse is a measured single-storey workshop now) |
| 12 Trunk road (Jalan Tun Abang Haji Openg) | 3.0 -> 3.0 | 3.0 -> 3.0 | before, slightly (the row on the right: guessed 4 storeys, measured 6.0 m = 2) |
| 13 River to the DUN | 3.0 -> 3.0 | 3.0 -> 3.0 | after, slightly |
| other 15 fixed views | unchanged | unchanged | no visible difference |
| R1-a Padungan riverfront | **2.5 -> 3.5** | **2.5 -> 3.0** | after: "the 15-25 storey hotel and office cluster Kuching's riverfront actually has" |
| R1-b Petra Jaya | **2.5 -> 3.0** | 2.5 -> 2.5 | after on desktop (a government tower on the horizon); on the phone a fog-coloured slab cancels it |
| R1-c Satok tower | 3.0 -> 3.0 | 3.0 -> 3.0 | same |
| R1-d Southern suburbs | 3.0 -> 3.0 | 3.0 -> 3.0 | same |

So, honestly: **the skyline is now real and reads better** (R1 views desktop mean 2.75 -> 3.13, phone 2.75 -> 2.88),
while **street level is unchanged on desktop and slightly worse on the phone** (fixed-tour mean over 19 views:
desktop unchanged, phone -0.03; one view down half a point). The street-level losses are where the measurement says a
block is lower than the guess made it; I have no reference to say which is right, and the spot check (measured
three-storey buildings read about 9.5 m, i.e. low) suggests the measurement may round some 3-storey rows down to 2.

Worst problems the review found, all made more visible by tall buildings rather than caused by the heights:
1. **Fog-coloured "ghost slabs"**: distant towers poke above the haze as flat pale rectangles with hard edges (R1-b
   desktop centre, R1-b phone upper left, R1-c phone). **Fixed in the fix round below** (the cause was a fog colour
   brighter than the sky). First guess at the time: most likely fully fogged far-chunk walls, which
   were hidden below the horizon line while nothing was taller than 40 m. Follow-up: look at how the haze treats tall
   far geometry against the sky.
2. **An untextured tower** (R1-a, left of the cluster): a far-chunk building in the plain wall material, no windows. **Fixed
   in the fix round below.**
3. **A 2-3 storey long block on the kampung bank** left of the DUN (view 13): measured, but it reads wrong; unverified.
4. **A lone 25-storey tower** behind the Satok slab (R1-c): real per the measurement (71 m, unnamed), but isolated.

## Verification (kuching-verify) and budgets (PLAN.md)

| Check | Result |
|---|---|
| `npm run typecheck` | clean |
| `npm test` | **466 / 466** pass (458 before + 8 in `tests/unit/r1-heights.test.ts`). No data-pinned test moved: under Node the flags are off, so `patchMeasuredHeights` does nothing and the pins (c1-flag, v9-arcade digests) read the same chunks; the baseline 458 passed on the old data first |
| `?heights=0` | restores S1 exactly: the 1,217 changed chunk files differ from 55f8e57 only by `oh` (checked: 52,817 values, nothing else), and every classifier change is gated on `hs` 3, which only the patch sets |
| e2e (own server, hashed port) | **30 / 30** pass: district, landmarks, gameplay, shader-prep, m5-waterfront, m5-padungan, m5-mosques, layout (desktop-1920, laptop-1366), production (first visit: app 2.44 MB + map data 1.09 MB gzip). The full suite was not run |
| Production build | `npx vite build` OK |
| Desktop FPS, 1366x768 Medium, 23 tour views (limit: median >= 0.85x baseline and >= 50) | median 60 in every view, before and after (vsync cap); lowest sample 54 fps in R1-b Petra Jaya (baseline 59.8) |
| Emulated phone, `drive-bench --mobile --quality=low --cpu=4`, scenarios A, C, E, F, cold + warm, 2 alternating pairs (limit: p95 <= baseline + 15 %, 0 compile stalls over 200 ms) | change of the median p95 per scenario run: **-1.8 % to +3.2 %** (`perf/bench-summary.md`); 0 frames over 200 ms; the one late program (a Lambert variant at Main Bazaar, frame 22-50 ms) compiles in the baseline too |
| Start-up to `ready` (`load-probe`, 3 alternating runs; limit +20 %) | median 4.00 s -> 4.34 s (**+8 %**); runs 4.00 / 3.90 / 4.59 vs 3.79 / 4.75 / 4.34 s, so within the run-to-run spread; no frame over 200 ms in the look-round |
| Chunk JSON (limit +35 %) | +3.5 % (13.64 -> 14.12 MB over 1,316 chunks; gzip +3.3 %) |
| Triangles per chunk (limit +60 %) | -3.4 % to +5.5 % in six changed chunks (3_0 Padungan hotels +5.5 %); no new mesh or draw call |
| New downloads | none (no texture, model or file; `oh` rides in the chunk files) |

Not measured: the real phone (no device on adb this session), so the phone numbers are the emulated profile only.

## Fix round: ghost slabs and plain far towers (owner-approved follow-up)

The review above found two rendering faults that tall measured buildings exposed. Both are fixed at the cause, with
no new draw call, mesh, texture or shader program (the existing programs change source).

**1. Ghost slabs: the haze was brighter than the sky behind it.** Probed in the running game (`tools/dev/r1-fog-probe.mts`):
- three.js uploads `fogColor` **sRGB-encoded when it draws straight to the canvas** (Low and Medium; its "unlit uniform"
  colour space), and our fog chunk (atmosphere.ts) tone-maps and encodes it again; the sky dome gets the same horizon
  colour as a plain uniform, linear. Measured at R1-b: fog 0.788 vs sky horizon 0.584 (green 0.847 vs 0.687), so
  fully hazed geometry came out clearly lighter than the sky right behind it. While nothing stood taller than 40 m it
  only showed as a pale band where the streamed world ends; 80 m towers made it a pale flat slab with hard edges.
  On High (drawn into a render target for GTAO) three.js hands the colour over linear, which is why High never had it.
- The haze also had one colour, the horizon's, while the dome above the horizon turns bluer, gets the sun's glow and
  carries clouds.

Fix (`src/world/atmosphere.ts`, `WorldManager.applyLight`): the haze takes **the dome's own colour in the direction
you look**, worked out per vertex from the *linear* horizon: the dome's horizon-to-zenith gradient, the broad glow
around the sun and the mean of its clouds (mean cover and brightness per cloud-cover setting, measured offline from
the dome's own noise; not the disc, stars or single clouds). Below the horizon it is the linear horizon colour. The
values (`SKY_FOG`: horizon, zenith + cover, cloud mean, sun glow and direction) are shared by reference by every
program that draws with haze: they are added to every built-in shader's uniforms and to `UniformsLib.fog` (water),
and a program without them reads zeros and keeps the old colour. Cost: a few ALU per vertex, one more varying, no
per-pixel work beyond what was there. Result: a fully hazed tower is the colour of the sky behind it, so distant
towers fade out instead of standing as slabs, and the haze band at the edge of the world is gone; within the haze
ramp (60-100 % of the reach) towers keep a fading silhouette and facade. The whole haze is a touch darker and bluer
on Low and Medium than before (it now matches High and the sky).

**2. Plain far towers.** Far chunks (beyond the full-detail ring) draw walls in the plain far-wall material, one quad
per wall, no atlas. Fix (`src/world/arch/TypedBuilding.ts`, `Materials.wallsPlain`): in far chunks a typed building of
`FAR_WINDOWS` (4) storeys or more gets three quads per wall, a plain ground storey, the upper storeys and the parapet;
the upper-storeys quad carries `(bay, -1 - storey - 100 x style)` in uv (plain walls keep uv 0). The far-wall shader,
already compiled, draws a cheap window grid from it by day (style from the building's atlas row: punched windows, a
ribbon, or a curtain wall of glass and spandrels, colours taken from the atlas paint), fading to its mean when a window
is smaller than a pixel, and lights the same cells at night (before, far walls had only a world-position grid at night
and nothing by day). Cost: 21,472 more triangles over all 1,316 chunks' far builds (+2.0 % of far building
triangles; worst chunk 3_0, +508), measured offline with the same builder.

Re-shot (Medium 1366x768 and phone Low 390x844, baseline = dfee09f build, after = this commit): R1-a/b/c and the tour
views with a distant skyline (01, 09, 12, 13) by day, and R1-a/b at dusk (18:36), night (21:30) and in rain, in
`docs/realism/r1/fix/` (`desktop-base/`, `desktop-fix/`, `phone-base/`, `phone-fix/`; blind key `blind-key.json`).
High was checked on R1-a/b (no change of note: that path was already linear).

**Blind A/B** (a reviewer agent, 26 shuffled pairs, told only that the two differ in how distant scenery is drawn):
the fix was preferred in 15 pairs, the same in 11, **never worse**. Every fault it named (flat pale boxes, a pale band
along the horizon, a blank grey far tower, pale slabs behind the waterfront cluster) was on the dfee09f side.

| View | Desktop dfee09f -> fix | Phone dfee09f -> fix |
|---|---|---|
| R1-a Padungan riverfront | 3.0 -> 3.5 | 3.5 -> 3.5 |
| R1-b Petra Jaya | 2.5 -> 3.5 | 2.0 -> 3.0 |
| R1-c Satok tower | 3.0 -> 3.5 | 3.5 -> 3.5 |
| R1-a / R1-b at dusk | 3.0 -> 3.5 / 1.5 -> 3.0 | 2.0 -> 3.0 / 1.0 -> 3.0 |
| R1-a / R1-b at night | 2.5 -> 3.0 / 1.5 -> 3.0 | 2.5 -> 3.0 / 1.0 -> 3.0 |
| R1-a / R1-b in rain | 2.5 -> 3.5 / 2.0 -> 3.5 | 2.5 -> 3.5 / 2.0 -> 3.5 |
| Tour 01 / 09 / 12 / 13 | 3.5 / 3.5 / 3.5 / 3.5, unchanged | 01: 3.0 -> 3.5 (a ghost-like pale landmark shape behind the bridge before); 09, 12, 13 unchanged at 3.0 |

Means: R1-a/b/c by day 2.83 -> 3.50 (desktop), 3.00 -> 3.33 (phone); dusk / night / rain 2.17 -> 3.25 (desktop),
1.83 -> 3.17 (phone); all 26 pairs 2.60 -> 3.29. (The blind scores of the first R1 round are a different reviewer
and set; compare within a round.) Remaining nits it named: the far curtain-wall tower in R1-a reads "a little too
crisp for its distance".

**Verification and budgets of the fix round** (numbers in `docs/realism/r1/fix/perf.json`):

| Check | Result |
|---|---|
| `npm run typecheck`, `npm test` | clean; **469 / 469** (466 + 3 in `tests/unit/r1-haze-far.test.ts`: uniforms shared by reference in every hazed shader and in UniformsLib.fog, linear-horizon fallback, cloud means, far window marks only on 4+ storeys in far chunks) |
| e2e (own server) | **23 / 23**: shader-prep, landmarks, district, gameplay, production, m5-padungan (desktop-1920) |
| Draw calls, programs | no new mesh, material, texture or program; the far-wall and fog shaders changed source only. Late compiles during the phone bench: the same one Lambert variant at Main Bazaar in both builds (4 per build), none new |
| Emulated phone, `drive-bench --mobile --quality=low --cpu=4`, A/C/E/F cold + warm, 2 alternating pairs vs dfee09f (limit +15 %) | change of the median p95 per scenario run **-34.5 % to +13.2 %**; mean p95 over all 16 runs 61.2 ms (dfee09f) vs 53.6 ms (fix). The PC was loaded by other sessions during this run (dfee09f's own runs of one scenario spread 47-103 ms; frames over 200 ms: 126 dfee09f, 88 fix), so read it as "no measurable cost", not as a speed-up |
| Desktop FPS, 1366x768 Medium, R1-a/b/c/d and tour 01, 05, 13, 15, 2 alternating pairs | median 60 in every view for both builds; lowest sample 58 (fix) / 52 (dfee09f) |
| Triangles | far builds +2.0 % citywide (+21,472 over 1,316 chunks), worst chunk +508 (3_0); near chunks unchanged |
| High preset | R1-a/b checked: no change of note (already linear) |

Not measured: the real phone (the R2 session held it during this round; the emulated profile only).

## Not done / follow-ups

- (Fixed in the fix round above: ghost slabs of tall far towers, untextured far towers.)
- `building_presence` was not used: built pixels are those of 1.5 m or more. Google recommends masking with presence;
  a second band from the same tiles would cost one more fetch and could rescue some of the 9,367 "no building" cases.
- The measurement compresses 1-storey (high) and 3-storey (low) buildings; a per-type correction would need
  references we do not have (the OSM tags here are 97 buildings, mostly in the centre).
- The Main Bazaar district, the streetscape's old-town rows, every landmark and the hand-built places keep their
  heights by design; the old-town rows' storey counts are still the streetscape pass's estimates.
