# R2: trees from measured canopy (Meta / WRI High Resolution Canopy Height Map v2)

The figures up to the first "Not done" are the first R2 build (`5c581a6`); the later fixes are in "Second pass" at the end.

Branch `claude/modest-williams-d1fcdd`, on R1's `dfee09f`. Flag `canopy` (`?canopy=0` is R1's planting). Local commit
only: not pushed, not merged.

## What changed

Generated trees now stand where a 2019 satellite canopy model shows crowns of 3 m or more, at the measured height. The
invented planting (wood and park scatter, kerbside rows every 24-34 m, one lot tree per 30 m cell) is gone except in
the 10 % of the area the model did not observe. Mapped OSM trees (24) and the roundabout-island and median planting
(N2-M2 / S1) are unchanged. **Not measured: species.** The form of each tree (round, darker forest, palm, rain tree)
is chosen by rule.

| Piece | File |
|---|---|
| Fetch: public bucket, one tile, range reads, heights and mask | `tools/extract-map-data/fetch-canopy.ts` -> `data-src/canopy/` (gitignored, 6 MB) |
| Crown extraction and keep-out raster (pure) | `tools/generate-world/canopy.ts` |
| Build step: co-registration, 1 m grid per chunk, keep-outs, cap, chunk fields; `npm run data:canopy` (in `data:streetscape`) | `tools/generate-world/build-canopy.ts` -> `ct`, `cs`, `cm`; report `docs/realism/r2/canopy.json` |
| Chunk encoding, crown radius, flag | `src/world/canopy.ts`, `src/flags.ts` |
| Planting, sizes, preset shares, far thinning | `src/world/VegetationBuilder.ts` (`treeSites`, `canopySites`, `measure`) |
| Web-mercator and quadkey helpers added to R1's raster helpers | `tools/geo/raster.ts` |
| Diagnostics: alignment, map picture, tree report | `tools/dev/r2-offset.mts`, `r2-canopy-map.mts`, `r2-trees.mts` -> `docs/realism/r2/trees.json` |
| Unit tests (8) | `tests/unit/r2-canopy.test.ts` |

## Data

- Registry entry `dataforgood-fb-forestsv2` (AWS Open Data), licence **CC BY 4.0**; source imagery (c) Vantor. The
  task named a bucket `dataforgood-fb-forests`; that is the registry's id, the bucket is `dataforgood-fb-data`
  (`forests/v1/`, `forests/v2/`).
- **v2 chosen** over v1: same licence, newer model, a tiled Cloud-Optimised GeoTIFF (v1's Kuching tile is 428 MB in
  1-row strips with no overviews). A 900 m window of v1 was compared by eye: similar coverage, and v1 has no plateau
  artefact under cloud where v2 has one (see below). No ground truth to rank their accuracy.
- Downloaded: HTTP range reads of `forests/v2/global/dinov3_global_chm_v2_ml3/chm/1322333023.tif` (292 MB file; only
  the 6,206 x 10,386 px window and its mask, about 2 minutes) and its `metadata/1322333023.geojson` (19.5 MB, for the
  imagery date: **2019-07-15** over the whole area).
- **Mask:** 10 % of pixels are unobserved, in rectangular blocks (mostly south-west). Heights exist under the mask but
  are not trustworthy (one block is blank over a built-up area, one shows a straight-edged green plateau), so they are
  not used: those 16 m cells keep the old invented planting (`cm`, 34,519 cells in 320 chunks).

## Method

1. **Co-registration** (`r2-offset.mts`, the R1 method: shift the vectors, count canopy on them; the right shift
   minimises it). One shift does not fit: the offset jumps at an imagery seam near 110.367 E. West of it the vectors
   must be read **2 m west, 4 m north** (canopy on footprints and carriageways 4.76 % -> 3.74 %, the same in every
   250 m column from the western edge to the seam: east -3..0, north 3..5); east of it 1 m west, 1 m south
   (4.12 % -> 4.08 %, i.e. it fits). 326 of 1,316 chunks use the eastern shift; the build prints the seam map.
   Footprints alone and road centrelines alone disagree by about 3 m east / 4 m north everywhere, so a few metres of
   error remain; the combined figure is what matters for keeping trunks off both. The 24 mapped OSM trees are too few
   to decide anything (mean canopy height at them 10.9 m unshifted).
2. **Grid:** 1 m, per chunk with a 12 m margin; unobserved = no canopy.
3. **Keep-outs** (a trunk may not stand there): carriageways + 1.2 m, footways + 0.4 m, footprints + 1.5 m (landmarks and
   hand-built blocks + 6 m), water + 1 m, pier decks, pitches, roundabout islands and medians, mapped trees (3.5 m),
   the Waterfront's paved walk, The Spring's car parks and covered walk, Saradise's plots, the airport car park and
   aerodrome, Satok market, Plaza Merdeka's forecourt, the Main Bazaar district. At run time also the V5 section,
   the Padungan cats and the crocodiles, as before.
4. **Crowns:** local maxima of the 3 x 3 mean, tallest first, spacing 1.35 x crown radius (3.5-9 m; radius
   1 + 0.28 h, 1.8-6 m); a candidate needs canopy on 45 % of its 5 x 5 m and 70 % of the local maximum. Height = the
   raw maximum within 1 m.
5. **Cap and thinning:** at most 320 crowns a chunk (spacing widened evenly, crowns widened to keep the cover). The
   stored order is an even skeleton first, so a prefix covers the chunk: High draws all, **Medium 70 %, Low 40 %**,
   distant chunks at most 130 / 90 / 60 (eight triangles each).
6. **Forms and sizes** (`canopySites`, `measure`; chosen, not measured): the top of every tree is the measured height.
   A crown of 9 m or more within 16 m of a trunk, primary, secondary or tertiary road is a rain tree (60 %); a crown of
   5-15 m with no other crown within 6 m may be a palm (45 %); the rest are round crowns, darker from 9 m. Round crowns
   are 0.85 x (0.8-1.15) of the spacing radius, widened where thinned (at most 1.25 near, 1.6 far), and fill the upper
   half to two thirds of the height. No new geometry, material or mesh: the same instanced trees as before (one baked
   mesh per chunk on Low), and chunks have slightly fewer tree meshes in total.

## Trees before and after

398,140 crowns found, **234,741 stored** (408 chunks thinned); 1,244 of 1,316 chunks have canopy trees. Drawn trees
summed over every chunk (`trees.json`, the game's own `treeSites`):

| Preset | Near trees `?canopy=0` -> on | Distant | Median / p90 / max per chunk, on | Tree triangles per near chunk, mean (max) |
|---|---|---|---|---|
| High | 88,087 -> **244,159** | 88,087 -> 143,524 | 179 / 315 / 645 | 11,539 -> 22,536 (62,016 -> 92,720) |
| Medium | 75,697 -> **173,164** | 75,697 -> 101,569 | 126 / 221 / 502 | 10,225 -> 16,086 (51,804 -> 70,872) |
| Low | 37,318 -> **98,602** | 37,318 -> 64,160 | 72 / 126 / 242 | 5,274 -> 9,196 (24,792 -> 34,850) |

Drawn height (top of the tree), Medium, all chunks:

| Height | 3-6 m | 6-9 m | 9-12 m | 12-15 m | 15-20 m | 20-30 m | 30 m + |
|---|---|---|---|---|---|---|---|
| Before (invented) | 9,530 | 22,127 | 33,442 | 10,598 | 0 | 0 | 0 |
| After (measured) | 47,842 | 54,590 | 34,236 | 18,637 | 13,710 | 3,961 | 188 |

Forms, Medium (rain / palm / small / forest): 12,220 / 20,614 / 16,122 / 26,741 -> 4,237 / 31,242 / 90,540 / 47,145.
The tallest (54 m, 37 crowns of 36 m or more) are on the forested hill by the museum (chunk 0_4) and in the far
south-west; plausible for hill forest, not verified.

## City tour before / after and realism

The fixed 19 views, R1's four elevated views and six new R2 views (`r2-views.json`: four streets and two elevated
shots where the planting changes most), desktop 1366x768 Medium and phone 390x844 Low (`--time=9.67 --rain=0`,
`?adapt=0`), baseline = `dfee09f` build: `desktop-base/`, `desktop-r2/`, `phone-base/`, `phone-r2/`,
`sheet-desktop.jpg`, `sheet-phone.jpg`.

**Scoring was blind**, as in R1: a fresh reviewer agent saw each pair as A/B, sides and pair order shuffled (keys in
`raw/`), knowing only that the two differ in generated trees, and scored each side 1-5. 34 pairs (18 desktop, 16 phone;
views where the pictures do not differ were left out, so these means are over changed views only).

- **Round 1** found no gain: mean **2.63 -> 2.63** (desktop 2.67 -> 2.78, phone 2.59 -> 2.47; elevated 2.50 -> 3.00,
  street level 2.70 -> 2.46; after preferred in 12, before in 15). Worst problems: huge faceted crowns at the kerb
  (thinned chunks were widened up to 1.7 x), tall identical crowns on bare poles ("a timber stand"), palms poking
  through neighbouring crowns. Before that round I had already deepened the crowns, which by eye sat like lollipops.
- **Fix round:** crowns drawn at 0.85 x the spacing radius and more uneven; near widening capped at 1.25 (1.6 far);
  rain-tree form for 60 % of crowns of 9 m or more beside larger roads; palms only where no other crown is within 6 m.
- **Round 2** (final, a new reviewer): mean **2.46 -> 2.72 (+0.26)**; after preferred in **23**, before in 9, same in 2.

| Final round | n | Before -> after | After / before / same |
|---|---|---|---|
| All | 34 | 2.46 -> 2.72 | 23 / 9 / 2 |
| Desktop | 18 | 2.53 -> 2.78 | 12 / 5 / 1 |
| Phone | 16 | 2.38 -> 2.66 | 11 / 4 / 1 |
| Elevated | 11 | 2.23 -> **3.00** | 11 / 0 / 0 |
| Street level | 23 | 2.57 -> **2.59** | 12 / 9 / 2 |

| View | Desktop before -> after | Phone before -> after |
|---|---|---|
| 01 Waterfront | **3.5 -> 2.5** | **3.0 -> 2.0** |
| 06 Plaza Merdeka | 3.0 -> 2.5 | (unchanged) |
| 08 Kuching Mosque | 2.5 -> 2.5 | 2.0 -> 2.5 |
| 11 Residential (Overture) | 2.0 -> 3.0 | 2.5 -> 2.0 |
| 12 Trunk road | 3.0 -> 3.5 | 3.0 -> 3.0 |
| 15 Vivacity | 2.5 -> 3.0 | 2.5 -> 3.0 |
| 16 The Spring west | 3.0 -> 2.5 | 2.5 -> 2.0 |
| 18 Saradise A2 | **3.0 -> 2.0** | 2.5 -> 2.0 |
| R1-a Padungan riverfront | 2.5 -> 3.0 | 2.5 -> 3.0 |
| R1-b Petra Jaya | 2.5 -> 3.5 | 2.5 -> 3.0 |
| R1-c Satok | 2.5 -> 3.0 | 2.5 -> 3.0 |
| R1-d Southern suburbs | 2.0 -> 2.5 | (unchanged) |
| R2-a Street, east suburb | 2.0 -> 2.5 | 2.0 -> 2.5 |
| R2-b Street, south-west | 2.5 -> 2.0 | 2.0 -> 2.5 |
| R2-c Road by the airport | 2.5 -> 3.0 | 2.5 -> 3.0 |
| R2-d Street, museum hill | 2.5 -> 3.0 | 2.5 -> 3.0 |
| R2-e Hill, elevated | 2.0 -> 3.0 | 2.0 -> 3.0 |
| R2-f Suburb, elevated | 2.0 -> 3.0 | 1.5 -> 3.0 |

The two reviewers' baselines differ by 0.17 on the same pictures, so differences under about a quarter point are noise;
the elevated gain showed in both rounds (+0.50, +0.77), the street-level result in neither as a gain (-0.24, +0.02).

So, honestly: **the city from above is clearly better** (real canopy in yards, on the hills and the river banks in
place of bare lawn and kerb rows), **street level is a wash** and **worse at some hand-built places**. Worst problems
left (final round):
1. **The waterfront view** (01): the measured band of 12-16 m trees between Jalan Gambier and the river now hides the
   DUN and the bridge. The canopy is in the raster; the game's crowns are solid, a real rain tree is not.
2. **Same-height round crowns on bare poles** where a wood is thinned (hill by the museum): no undergrowth.
3. **Trees out of bare sand** (south-west): unmapped ground is drawn tan whatever grows on it.
4. **Hand-built places lost planting** the old rules put there (Saradise A2, The Spring west, Plaza Merdeka): the canopy
   (2019) has none there, or the keep-outs removed it.
5. Crowns are crude at close range (a 100-triangle round crown reads as faceted when large).

## Verification (kuching-verify) and budgets (PLAN.md; baseline = R1's `dfee09f` build)

All budgets hold.

| Check | Result |
|---|---|
| `npm run typecheck` | clean |
| `npm test` | **474 / 474** (466 before + 8 in `tests/unit/r2-canopy.test.ts`). Two pins adjusted: `flags.test.ts` lists `canopy`; the C1a chunk measure (`tests/unit/c1/measure.ts`) runs with `canopy=0`, so its pinned V8.6 total is unchanged (with canopy on, chunk 0_0 has 2,432 triangles fewer than that pin: seen when the test first ran) |
| `?canopy=0` | R1 exactly: all 1,316 chunk files equal `dfee09f`'s once `ct`, `cm`, `cs` are removed; the old size formulas are unchanged (unit test and the pinned chunk total) |
| `build-canopy.ts` run twice | byte-identical chunk files |
| e2e (own server) | **32 / 32** on the final code: district, gameplay, landmarks, shader-prep, m5-waterfront, m5-padungan, m5-mosques, m5-plaza, layout (desktop-1920, laptop-1366), production. The full suite was not run |
| Real phone (Mali-G51, Low, `phone-bench.sh`, A/C/E/F cold, **2 alternating pairs**; limit p95 <= baseline + 15 %, no compile stall over 200 ms) | p95 medians **A +2.5 %, C -0.4 %, E +1.5 %, F -0.2 %** (table below). No late program compile over 200 ms (worst 155 ms, baseline 169). One non-compile frame over 200 ms per E run in **both** builds (385 / 394 ms base, 390 / 540 ms R2: 45 geometries first drawn, no new program) |
| Desktop 1366x768 Medium, 29 tour views (median >= 0.85 x baseline and >= 50) | median 60 in every view, both builds (vsync cap); lowest sample 51.6 once (view 14; 58-60 on two re-runs) |
| Start-up to `ready` (`load-probe`, 4 alternating runs; limit +20 %) | median 4.97 s -> 4.63 s (within run-to-run spread); no frame over 200 ms in the look-round |
| Chunk JSON (limit +35 %) | raw 14.12 -> 15.09 MB (**+6.9 %**), gzip 5.05 -> 6.03 MB (**+19.4 %**; base64 packs poorly). First visit map data 1.09 -> 1.12 MB gzip |
| Triangles per full-detail chunk, 493 chunks sampled (`s2-chunk-tris`, limit average +60 %) | Medium mean 22,245 -> 27,760 (**+25 %**), Low 14,052 -> 17,824 (**+27 %**). Largest chunk +3 % / +2 % (the old town). **146 / 142 single chunks rise by more than 60 %** (light chunks with dense canopy, e.g. 14_-9 5.7 k -> 28.4 k) |
| Draw calls | no new mesh type; tree meshes over the sampled chunks 8,628 -> 8,190 (Medium). Phone tour maximum 103 -> 103, desktop 361 -> 362 |
| New downloads | none besides the chunk fields |

Phone p95 in ms, each run (`perf/bench.json`):

| Scenario | R1 baseline | R2 | change of medians |
|---|---|---|---|
| A stationary | 28.8 / 27.9 | 28.5 / 29.6 | +2.5 % |
| C old-town block loop | 28.2 / 28.8 | 28.3 / 28.5 | -0.4 % |
| E central loop | 33.2 / 32.9 | 33.6 / 33.5 | +1.5 % |
| F fast trunk road | 31.6 / 31.7 | 31.6 / 31.6 | -0.2 % |

E sits at P3's old 33 ms line in both builds. An earlier set of 3 pairs on the build before the crown tuning
(`perf/bench-first-build.json`) gave -0.3 / -2.8 / +0.9 / -0.3 %, though its thermal gate failed from the second pair on.

**What the phone routes do not cover:** all four run through central Kuching. In the densest canopy the Low preset
draws far more triangles than before (phone tour: south-west street 14 k -> 39 k, museum hill 59 k -> 105 k, still
under the old town's 417 k); no drive scenario passes those places.

Tour triangles per view: on the phone (stable) median 99,902 -> 117,631, maximum 403,916 -> 417,214, views over
250 k 3 -> 3. Desktop per-view totals swing between two values on either build (the shadow pass, e.g. view 14
600 k or 1.09 M on the baseline), so they are not used as a measure.

## Not done / follow-ups

- **Views the old planting served better** (list above): lower the crown density of the Waterfront band or open its
  crowns; give the tour's hand-built places their own planting again where a photograph shows it.
- **Undergrowth and ground:** thinned woods and the tan unmapped ground under measured canopy need a shrub layer or a
  green ground paint where `ct` is dense (a terrain-texture change, no triangles).
- **Crown shape:** a large round crown is faceted at close range; a second near-field crown mesh would cost draw calls.
- **Species** are still invented; mapped data has 24 trees.
- **Unobserved 10 %** keeps the invented planting. The v1 release could fill it (a second download of about 65 MB).
- **Co-registration** leaves a few metres of error (footprints and roads disagree by about 5 m); the seam is handled
  per chunk, so a chunk straddling it is a few metres off on one side.
- Heights have no ground truth here.

## Files outside the repo

`data-src/` (copied from R1's worktree, plus `data-src/canopy/`), builds `C:/Kuching3D-night-builds/r2-base`, `r2`,
`r2b`, `r2c` (the final one).

## Second pass: the street-level views that got worse (owner: "Yes, fix them")

### Causes
- **Waterfront (01):** the measured 12-16 m trees on the lawn by Jalan Gambier, drawn as solid rain trees, hid the DUN
  and the Darul Hana bridge.
- **Plaza Merdeka (06), The Spring west (16), Saradise A2 (18):** the earlier planting by rule had gone, and the 2019
  imagery shows little or nothing there (Saradise is newer than the imagery); at The Spring a measured tree also stood in
  front of the name.
- **Street, south-west (R2-b):** a very large mapped commercial polygon is painted as paving, so real scrub and woodland
  stood on bare tan ground.
- **Thinned woods:** equal round crowns on bare poles, like a timber plantation.

### Fix
- `tools/generate-world/canopy-keep.ts` (new): round four hand-built places **no canopy is read and the earlier planting
  stays** (their 16 m cells are set in `cm`, as unobserved cells are): the Waterfront (the Jalan Gambier lawn and 40 m
  round the paved walk), Plaza Merdeka's entrance (48 m), The Spring (90 m round its car parks and walk), Saradise (80 m
  round its plots). 1,584 cells in 24 chunks (waterfront 291, plaza 27, Spring 358, Saradise 908). The extents are
  chosen by hand. This trades measured trees for composed views in these places.
- `TerrainBuilder.ts`: the ground under measured crowns is painted rough grass (a soft rim and a fuller centre), under
  the roads and building aprons. All 1,243 chunks with canopy; no triangles, no new texture.
- `VegetationBuilder.ts`, woods (`CANOPY_WOOD`): a round crown with 3 or more others within 2.7 crown radii (x the
  thinning) is drawn up to 14 % above or below its measured height, with a 1.2 x thicker trunk and its own shade; its
  crown reaches further down and varies more in width in proportion to its distance from a carriageway (nothing at 8 m,
  all of it from 24 m), so roadsides keep their clear trunks. On Medium 90,500 of 164,506 canopy trees (55 %); their
  mean drawn height equals the mean measured one (9.37 m). Same meshes and triangles. **This departs from "drawn height =
  measured height"** for those trees.
  A first version (crowns lowered to 0.76 x only) was dropped: its rule caught 3 of the 67 tall trees on the museum hill,
  and a looser road rule walled in streets.

Data: 234,741 -> **234,199** stored crowns (397,597 found), 1,243 chunks with canopy trees; only the 24 chunk files and
the manifest hash change. Drawn trees (High / Medium / Low): 244,014 / 173,143 / 98,588 near, 143,463 / 101,608 /
64,171 distant. Tree triangles per near chunk, mean (max): 22,553 (92,720) / 16,119 (70,872) / 9,212 (34,850). Drawn
height, Medium: 3-6 m 54,073, 6-9 m 51,852, 9-12 m 32,024, 12-15 m 18,967, 15-20 m 12,235, 20-30 m 3,793, 30 m + 199.

### Blind review, three versions side by side
A new reviewer saw each of 35 views as three panels (R1 `dfee09f`, first R2 `5c581a6`, final), order shuffled per
view, told only that they may differ in trees and ground (`raw/blind-review-3.json`, key beside it). This reviewer
scores differently from the first two, so compare along the rows only.

| Views | n | R1 | First R2 | Final | Final vs R1: up / down / same | Final vs first R2 |
|---|---|---|---|---|---|---|
| All | 35 | 2.50 | 2.66 | **2.81** | 18 / 3 / 14 | 8 / 0 / 27 |
| Desktop | 18 | 2.42 | 2.69 | 2.86 | 11 / 0 / 7 | 4 / 0 / 14 |
| Phone | 17 | 2.59 | 2.62 | 2.76 | 7 / 3 / 7 | 4 / 0 / 13 |
| Street level | 24 | 2.54 | 2.54 | **2.77** | 9 / 2 / 13 | 8 / 0 / 16 |
| Elevated | 11 | 2.41 | 2.91 | 2.91 | 9 / 1 / 1 | 0 / 0 / 11 |

| View (desktop / phone) | R1 | First R2 | Final |
|---|---|---|---|
| 01 Waterfront | 3.0 / 3.0 | 2.0 / 2.0 | **3.0 / 3.0** |
| 06 Plaza Merdeka | 2.5 / 2.0 | 2.5 / 2.0 | **2.5 / 2.0** |
| 16 The Spring west | 2.5 / 3.0 | 2.0 / 2.5 | 2.5 / 3.0 |
| 18 Saradise A2 | 3.0 / 3.0 | 2.5 / 2.5 | 3.0 / 3.0 |
| R2-b Street, south-west | 1.5 / 2.0 | 2.0 / 2.5 | 3.0 / 3.0 |
| R2-e Hill, elevated | 2.0 / 2.5 | 3.0 / 3.0 | 3.0 / 3.0 |

- **Still below R1** (3 of 35, all phone, 3.0 -> 2.5): 11 residential (one large faceted crown at the edge), R1-c Satok
  from above (repeated umbrella crowns), R2-a street, east suburb (like crowns on thick poles hide the shophouses).
- **The wood change is not confirmed by the score:** by eye the museum hill now reads as a dense, uneven wood, but the
  reviewer gave R2-e the same 3.0 as the first R2 and still noted pole-like trunks in both.
- Reviewers differ: an intermediate round of this pass (another reviewer, before the wood rule was corrected) gave
  2.54 / 2.60 / 2.77.

Pictures: `desktop-fix/`, `phone-fix/`, `sheet-desktop-fix.jpg`, `sheet-phone-fix.jpg` (first R2 | final). Build
`C:/Kuching3D-night-builds/r2h`.

### Phone at the densest canopy (museum hill, view R2-d)
New standing scenario `M` of `drive-bench.ts`; Mali-G51, Low, cold page, 3 alternating pairs, battery gate 36 C
(`perf/bench-museum-hill.json`). Limit: p95 <= R1 + 15 %.

| Build | p95 ms, each run | p95 median | median frame | triangles in view | draw calls |
|---|---|---|---|---|---|
| R1 `dfee09f` | 28.6 / 27.9 / 27.5 | 27.9 | 17.7 | 66 k | 74 |
| Final | 29.0 / 27.5 / 27.8 | **27.8 (-0.4 %)** | 18.4 (+4 %) | 131 k | 75 |

No frame over 100 ms; one over 50 ms in one run of the final build (60.6 ms), none in R1's.

Two faults of the bench found on the way, fixed in `drive-bench.ts`: a failed run exited 0 with an empty log
(`process.exit` in `finally`), and the game's saved position on the bench origin put the player at the last standing
scene, so the car was never placed and every run after the first timed out. Runs now start without a saved game.

### Verification of the second pass (kuching-verify; baseline = R1 `dfee09f`)

| Check | Result |
|---|---|
| `npm run typecheck` | clean |
| `npm test` | **476 / 476** (2 new: the kept places, the wood rule) |
| `?canopy=0` | all 1,316 chunk files equal `dfee09f`'s once `ct`, `cm`, `cs` are removed |
| e2e (the same 10 specs, own server) | 31 / 32 on the final code; "the river blocks walking" timed out waiting for the start screen while another session was benchmarking on this PC, and passed when run again alone (40 s) |
| Triangles per full-detail chunk (493 sampled) | Medium +24.8 %, Low +26.8 % mean (limit +60 %); 146 / 142 light chunks still over +60 % |
| Desktop 1366x768 Medium, 29 tour views | every view at 0.85 x R1 or better and at 50 fps or more. The two lowest: view 14 (44.8 R1, 50.8 final) and view 03 (59.9 R1, 54.0 final), with another session loading the PC (`perf/desktop-second-pass.json`) |
| Start-up (`load-probe`, 4 alternating runs; limit +20 %) | `ready` median 6.97 s -> 7.16 s (+2.7 %), interactive 7.01 -> 7.63 s (+8.9 %); no frame over 200 ms in the look-round |
| Phone, museum hill | p95 -0.4 % (table above) |
| Phone, routes A/C/E/F | **not repeated** for this pass (the figures above are the first R2 build's): the pass changes tree shapes, 24 chunks and the ground painting done while a chunk is built, which runs in the chunk worker, off the main thread; its cost on the drive routes is not measured |

### Not done / follow-ups
- Large faceted crowns near the camera; rows of like crowns on thick poles in suburbs (the three phone views below R1).
- Species are still invented; the 10 % unobserved area still has the invented planting.
- Phone drive routes on this build (see above).
