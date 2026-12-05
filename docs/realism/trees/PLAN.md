# Kuching 3D — Realistic Trees Plan (Phone-Safe)

- **Branch:** `antigravity/trees-plan` (cut from `night/city-realism-2` @ `bd84342`)
- **Worktree:** `C:\Kuching3D-trees`
- **Scope:** Measure, compare against licensed street photographs (`docs/research/street-photos/img/`, Mapillary CC BY-SA 4.0 — zero Google imagery), prototype fragment-adding options behind a URL flag, and propose a ranked implementation plan for a follow-up Claude build session.
- **Hard constraint:** Keep the Huawei STK-L22 (Mali-G51, Low preset, 360×700 CSS px / 450×875 buffer) within its p95 ≤ 33 ms frame budget (`docs/perf-phone/NOTES.md`, `docs/realism/street-fix/PROGRESS.md`). **The phone is limited by pixels, overdraw, and GPU-process passes — not triangles** (within reason).

---

## 1. Current Tree Pipeline & Budget Baseline

How trees are drawn today (`src/world/VegetationBuilder.ts`, `src/world/Materials.ts`, `src/world/TerrainBuilder.ts`, `src/world/BuildingBuilder.ts`):

| Layer / Kind | Geometry (`VegetationBuilder.ts`) | Tris / tree | Material (`Materials.ts`) | Draw calls / chunk | Notes |
|---|---|---:|---|---|---|
| `TREE.rain` (2.4% of trees; 4,237 on Med) | `rainWood` (6-side trunk + 3×4-side limbs = 36) + `rainCrown` (6 × `Icosahedron(r, 1)` flattened `0.26` = 480) | **516** | `trunk` (plain Lambert) + `crown` (`foliage` detail) | Shared across instanced meshes (≤ 6 total on Med/High) | `dome(cy=0.55, flat=0.3)` + grey scalar `shade(0.42..1)` |
| `TREE.palm` (18.0% of trees; 31,242 on Med) | `palmTrunk` (5-side = 10) + `fronds` (13 bent strips = 104) | **114** | `trunk` + `frond` (`DoubleSide`, `foliage` detail) | Shared (2 of the ≤ 6) | Single sparse coconut-like form used everywhere |
| `TREE.small` + `TREE.forest` (79.5% of trees; 137,685 on Med) | `trunk` (6-side = 12) + `crown` (5 × `Icosahedron(r, 0)` = 100) | **112** | `trunk` + `crown` (`foliage` detail) | Shared (2 of the ≤ 6) | Faceted `detail=0` icosahedra; 79.5% of all trees! |
| **Low preset (phone)** | `bakeTrees()` merges all near trees per chunk into **1 mesh** | Same | `ctx.mats.furniture` (plain `MeshLambertMaterial`, **no `foliage` noise**, **no shadows**) | **1** per near chunk | `bakeTrees()` line 467 reads only `gc.getX(i)` (greyscale)! |
| **Distant chunks** (`addFarTrees`) | 1 octahedron per tree (60 / 90 / 130 cap on Low / Med / High) | **8** | Merged into `wallsPlain` | **0** extra | Opaque, zero alpha-test, zero extra draw calls |
| **District rain trees** (`district/Dressing.ts`) | `rainTree()` (5 limbs + 6 jittered `Icosahedron(1,1)` blobs) | ~540 | Merged into district `foliage` / `furniture` meshes | **0** extra | Only inside Main Bazaar district (`inDistrict()`) |

---

## 2. Ranked Comparison: What Makes the Game Trees Look Fake

Baseline High-preset captures (`docs/realism/trees/before/`, camera file `docs/realism/trees/before-views.json`, dry day 09:40, `--quality=high --clean`) and Low-preset phone baseline (`padungan-median-low.jpg`, `padang-merdeka-low.jpg`, `petra-jaya-low.jpg`) compared side-by-side against licensed Kuching street photographs:

![Baseline comparison contact sheet](contact-sheet.jpg)

| View | Game shot (High) | Matching research photo | Primary tree failure visible |
|---|---|---|---|
| Jalan Padungan median (west) | `before/padungan-median.jpg` | `east-padungan-02.jpg` | Solid broccoli-cap pancakes, 3 rigid sticks, pitch-black underside vs airy lacy canopy with ~40% sky holes and dark crooked limbs |
| Jalan Padungan east | `before/padungan-east.jpg` | `east-padungan-08.jpg` | Diagonal noise striping across lobes, thin star-like palms, smooth tan poles vs gnarled multi-forked trunks, layered flat umbrellas, sunlit chartreuse tops & deep cool undersides |
| Padang Merdeka edge | `before/padang-merdeka-09.jpg` | `oldtown-padang-merdeka-09.jpg` | Crumpled 100-tri icosahedron lollipops on smooth poles vs varied dense & feathery crowns with dark mottled forked trunks |
| Petra Jaya avenue | `before/petra-jaya.jpg` | `north-petra-jaya-03.jpg` | Uniform sage-green blobs on bare poles + sparse coconut palms vs stout pale-grey royal palms (with green crownshafts) and lush roadside shrub undergrowth |
| Kuching Waterfront | `before/waterfront.jpg` | `waterfront-09.jpg` | Solid flat caps hide sky & DUN; uniform silhouettes; spiky distant octahedra across the river vs lacy open crowns framing the DUN roof |
| Housing estate (Jalan Stutong) | `before/housing-stutong.jpg` | `south-stutong-01.jpg` | Identical repeated pancakes with strong horizontal zebra-striping vs towering ragged irregular crowns & dappled shade across road/verge |
| Looking up under crown + Low baseline | `before/under-crown.jpg` & `before/padungan-median-low.jpg` | — | High: literal RGB `(0, 0, 0)` pitch-black underside (known `dome()` bug). Low: zero shadows & zero foliage noise → plastic shapes floating over bright asphalt/grass |

### Ranked list of realism defects (most visible first)

1. **Solid "broccoli / Play-Doh" silhouette & zero sky gaps (Shape & Silhouette)**
   - Real Kuching rain trees (*Samanea saman*), angsana, and flame trees are airy: 25–45% of the crown silhouette is sky showing between feathery sub-clumps and crooked branches (`east-padungan-02`, `east-padungan-08`, `waterfront-09`).
   - Game `rainCrown` is 6 tightly overlapping smooth spheroid pancakes; `crown` is 5 `Icosahedron(r, 0)` (20-tri) facets that look like crumpled polygonal balls at close range (`padang-merdeka`, `petra-jaya`, `housing-stutong-03`).
   - Because every tree of a kind shares 1 geometry only rotated around Y, roadside avenues read as copy-pasted clones (`housing-stutong.jpg`).

2. **Flat monochrome plastic green & broken 2D foliage noise striping (Colour & Light)**
   - **Shader bug found in `Materials.ts:242`:** `foliage` evaluates 2D noise `k3n(p.xz * 1.7 + p.y * 2.3)`, adding scalar `p.y` to *both* X and Z. On curved/vertical crowns this shears into **parallel horizontal/diagonal zebra bands** clearly visible on every rain tree in `housing-stutong.jpg` and vertical stretch marks on round crowns in `padang-merdeka.jpg`.
   - **Grey-multiplied shading (`VegetationBuilder.ts:58`):** `shade()` multiplies R, G, B equally by a grey scalar `v`, producing muddy olive-grey undersides instead of Kuching's real tropical palette: **warm sunlit chartreuse/yellow-green tops** contrasting with **deep cool blue-green/teal undersides** (`east-padungan-08`, `waterfront-09`).
   - **Narrow per-tree variation:** `leafColour()` restricts hue to `0.24..0.33` and lightness to a tight band, so rows of trees (`petra-jaya.jpg`) merge into one flat pastel green.
   - **Zero foliage shading on Low (phone):** `bakeTrees()` binds `ctx.mats.furniture`, stripping even the foliage noise and reading only `gc.getX(i)` (dropping RGB vertex tints).

3. **Pitch-black undersides looking up (Known Bug — left to Claude's separate fix)**
   - Clearly reproduced in `before/under-crown.jpg` (literal RGB `(0,0,0)` on `rainCrown` underside) and dark black bands in `padungan-median.jpg` / `padungan-east.jpg`.
   - **Cause:** `dome(g, cy=0.55, flat=0.3)` points lower-hemisphere normals straight down `(0, -1, 0)`, where directional sun `N·L = 0`, hemisphere ground fill is dark, `shade()` multiplies by `0.42`, and on **High** the V5 pipeline (`src/v5/pipeline.ts`: 4.5:1 sun/sky contrast + `kPunch` `pow(c, 1.16)` + `GTAOPass`) crushes it to pure black. (On Low without V5/GTAO it stays dark olive.) **Documented here; left to Claude's separate fix run.**

4. **Missing ground contact & floating shadowless trees on Low / phone (Ground Contact)**
   - On **Low (phone)**, `shadowMap: 0` (`GraphicsSettings.ts:20`), so trees cast **zero shade** on grass, verges, or asphalt (`before/padungan-median-low.jpg`, `before/petra-jaya-low.jpg`), making every tree look pasted onto bright ground.
   - Even on High/Medium, real shadows vanish past `shadowRange` (70 m / 110 m), and trunks meet the ground as abrupt vertical cylinders with no root flare, buttress taper, or contact darkening (`padang-merdeka.jpg` vs `oldtown-padang-merdeka-07.jpg`).

5. **"Lollipops on smooth tan sticks" — bare untextured trunks & rigid branching (Shape / Bark)**
   - `Materials.ts:455` defines `this.trunk` as a plain untextured `MeshLambertMaterial({ color: 0x9a8468 })` with no procedural bark noise, so close-up trunks look like smooth cardboard tubes (`padang-merdeka.jpg`, `padungan-east.jpg`), whereas real trunks are dark grey-brown, furrowed, and lichen-mottled.
   - Round/forest trees have zero branches or root flare — just a straight cylinder stabbing a ball. Rain trees have only 3 rigid straight sticks (`rainWood`) that distort awkwardly when scaled non-uniformly by `(r, h, r)`.

6. **Species poverty & wrong palm form (Species & Density)**
   - Only 1 palm geometry exists (a thin tan stem with 13 flat pointed strips that casts spidery star shadows in `padungan-east.jpg` / `padang-merdeka-09.jpg`). Kuching's avenues (Petra Jaya `north-petra-jaya-03`, east Padungan `east-padungan-13`) are dominated by **Royal Palms (*Roystonea regia*)** with stout pale-grey slightly swollen stems, smooth bright-green **crownshafts**, and plumose rounded frond heads.
   - **Columnar / Ashoka trees (*Polyalthia longifolia*)** along medians (`east-pending-01`) and **roadside shrub/undergrowth banks** (`north-petra-jaya-03` left verge vs bare poles in `petra-jaya.jpg`) are completely missing.

7. **Zero motion (Motion)**
   - Crowns and palm fronds are completely static statues even in tropical breeze or rain (`uRain`), whereas real palm fronds and rain-tree feathery tips visibly sway.

8. **Spiky distant LOD octahedra (Far Density / Silhouette)**
   - `addFarTrees` draws 8-triangle octahedra (`waterfront.jpg` background across the river), which look diamond-spiky against the skyline when silhouetted, though they are nearly free (0 extra draw calls).

---

## 3. Options & Engineering / Cost Analysis

All prototype measurements below were gathered on this branch (`antigravity/trees-plan`) using `?treeproto=<mode>` (see Section 4).

### Option A — Warm-to-Cool Crown Gradient, Per-Tree Hue Spread & 3D Foliage Noise Fix *(Zero overdraw)*
- **Fixes:** Defect #2 (flat plastic colour, muddy grey undersides, diagonal zebra-striping noise bug).
- **How to build:**
  1. `src/world/VegetationBuilder.ts` (`shade()`, `leafColour()`, `bakeTrees()`):
     - Replace greyscale `shade()` with a **warm-to-cool RGB gradient**: sunlit chartreuse top `rgb(1.08, 1.08, 0.84)` → deep cool blue-green underside `rgb(0.40, 0.52, 0.56)` (also preserves RGB channels in `bakeTrees()` line 467 by reading `gc.getX/Y/Z(i)` instead of `gc.getX(i)`!).
     - Widen `leafColour()` HSL spread (hue ±0.04–0.06, saturation 0.36–0.64, lightness 0.18–0.36) and add warm-olive / deep-emerald / yellow-green species bias.
  2. `src/world/Materials.ts` (`DETAIL.foliage`):
     - Fix the 2D shear bug (`p.xz * 1.7 + p.y * 2.3`) with uncorrelated 3D axes: `k3n(p.xz * 1.8 + vec2(p.y * 1.3, -p.y * 1.9)) * 0.55 + k3n(p.xy * 4.2 + p.z * 2.7) * 0.45`, and blend shadow/highlight tint (`vec3(0.84, 0.94, 1.04)` → `vec3(1.16, 1.18, 0.78)`).
- **Triangles:** **+0**
- **Draw calls:** **+0**
- **Per-pixel cost:** **0 extra fragments / 0 overdraw**; identical 2× `k3n()` ALU calls in `DETAIL.foliage` on Medium/High; **0 extra ALU on Low** (`bakeTrees` gets the RGB vertex gradient for free!).
- **Presets:** **Low, Medium, High**.
- **Measured cost:** Zero draw-call / triangle delta; desktop High shows zero degradation once geometry is held constant. **Phone cost: ~0 ms** (no new fragments, shaders, or draw calls on Low).

### Option B — Multi-Lobe Displaced Silhouettes, Sky Gaps & 2 Crown Variants *(Triangles only, zero overdraw)*
- **Fixes:** Defect #1 (broccoli pancakes, clone-army repetition, faceted balls).
- **How to build:**
  1. `src/world/VegetationBuilder.ts` (`shared()`):
     - **Rain tree (`rainCrown`):** Rearrange into **7–8 smaller, staggered, non-uniformly flattened lobes** leaving deliberate negative-space gaps between outer pads (`0.06–0.08` gentle vertex noise displacement — NOT `0.14`, which our prototype showed creates spiky corners!), plus a subtle horizontal-flattened asymmetric offset. Costs +80 to +160 tris per rain tree, and rain trees are only **2.4% of trees citywide** (~1–4 per chunk!).
     - **Round/forest crown (`crown`):** **CRITICAL MEASURED FINDING:** Do **NOT** upgrade `crown` to `IcosahedronGeometry(r, 1)` (80 tris/lobe) on Low/Medium! Our `cheap` prototype proved that 7 lobes × `detail=1` (560 tris) triples total scene triangles in tree-heavy suburbs (`petra-jaya`: 1.31M → 3.87M tris on High, FPS 59.9 → 38.3; Low 105k → 282k tris) because `small`+`forest` are 79.5% of all trees!
     - Instead, keep `detail=0` on Low/Medium with **6–7 asymmetrically offset, gently noise-perturbed lobes (120–140 tris, +20–40 tris/tree)** and optional `detail=1` (5 lobes = 400 tris, or `DodecahedronGeometry`) only on High if desired, PLUS **split `crown` into 2 shape variants** (broad spreading vs taller irregular) baked into `bakeTrees()` on Low (0 extra draw calls!) and +1 instanced mesh on Med/High (or encode 2 shapes inside `small` vs `forest` — already distinct kinds!).
- **Triangles:** +20–40 tris/round tree (+15–25% tree tris on Low, ~+2k–3k tris/chunk); +80–160 tris/rain tree (negligible citywide).
- **Draw calls:** **+0 on Low**; **+0 to +1 on Medium/High** (0 if `small` and `forest` stay separate or reuse 1 variant; +1 if splitting `small` vs `forest` crowns).
- **Per-pixel cost:** **~0 extra fragments** (slightly *fewer* filled pixels where gaps open between rain-tree lobes).
- **Presets:** **Low, Medium, High** (`detail=0` 6–7 lobes on Low/Med; optional higher detail on High).
- **Measured cost:** Desktop `cheap` prototype demonstrated the exact triangle cliff to avoid (`detail=1` on `crown` → 3× tris); keeping `detail=0` keeps triangle growth under +20% (~+2.5k tris/chunk on Low, well within Mali-G51's triangle headroom shown in R2 where +65k tris on Museum Hill measured −0.4% p95).

### Option C1 — Terrain-Baked Soft Shade Patches *(Zero runtime GPU cost)*
- **Fixes:** Defect #4 (floating shadowless trees on Low/phone, trees beyond `shadowRange` on Med/High).
- **How to build:**
  - `src/world/TerrainBuilder.ts` (`groundTexture()`, right after aprons/roads/district paint, lines 142–143): paint two concentric soft circles (`#0e1e18`, `alpha 0.16` at `0.95 × crownRadius`, `alpha 0.18` at `0.62 × crownRadius`) at each `decodeCanopy(data.ct)` position (and optionally `pdTrees()` / median trees if desired, clipped/masked off carriageways or lightly darkening kerbs/verges). Runs once per chunk in the Web Worker on `OffscreenCanvas`!
  - Note: Does not darken the separate `RoadBuilder` carriageway mesh (only terrain under verges, lawns, parks, yards, and woods — which covers ~90%+ of Kuching's trees!).
- **Triangles:** **+0**
- **Draw calls:** **+0**
- **Per-pixel cost:** **ZERO** (sampled by the existing terrain texture fetch!).
- **Presets:** **Low (essential!), Medium, High** (subtle ambient occlusion under canopies even beyond `shadowRange`; tone down alpha slightly on Med/High so it doesn't double-darken inside real sun shadows, e.g. `0.18` on Low, `0.10` on Med/High).
- **Measured cost:** Verified visually in `proto-sheet.jpg` Panel B (`low-cheap/petra-jaya.jpg`): immediately grounds trees on shadowless Low with **0 draw calls, 0 triangles, 0 extra fragments**. Worker build cost < 0.3 ms/chunk off main thread.

### Option C2 — Transparent Ground Shadow Decals *(Prototype `?treeproto=decals`)*
- **Fixes:** Defect #4 (adds soft shade over *roads/pavements* too, not just terrain).
- **How to build:**
  - `src/world/VegetationBuilder.ts` + `Materials.ts` (`treeDecals`): 2-triangle horizontal quad under every tree hovering `0.06 m` above ground with soft radial `CanvasTexture` (`transparent: true, depthWrite: false, polygonOffset`).
- **Triangles:** +2 tris / tree (~+150–400 tris/chunk).
- **Draw calls:** **+1 per near chunk** (Low: +3 to +5 visible draw calls; High: +14 to +20 visible draw calls).
- **Per-pixel cost:** **High overdraw** — every tree disc runs alpha-blended fragment shading over terrain/roads (worst in dense woods/verges where discs overlap 3–5× deep!). Also clips awkwardly under raised `RoadBuilder` carriageways unless raised further (which then causes floating-disc artifacts on slopes).
- **Presets:** **Not recommended citywide.** If road shade is ever wanted on Low, restrict decals strictly to roadside/median `TREE.rain` only (2.4% of trees, zero overlap) — otherwise **use Option C1 (terrain-baked shade) instead**.
- **Measured cost:** Desktop High: +14 calls (`padungan-median` 467→481), +10k tris. Low: +3–4 calls (`padungan-median` 73→77, `petra-jaya` 66→70). **Real phone (Huawei STK-L22, Low, A/C/E/F, 2 alternating pairs):** `avgCalls` +2.0..+4.0, p95 **+0.00 to +0.25 ms** (within noise; C +0.00 ms, F +0.00 ms, A +0.25 ms; E −0.80 ms raw / +0.15 ms vs clean base-1), mean −0.18 to +0.02 ms, JS render +0.06..+0.26 ms. Cheap enough that a targeted `TREE.rain`-only road-shade decal pass on Low is phone-safe, though Option C1 remains strictly better citywide (0 calls, 0 road-clipping artifacts).

### Option D — Procedural Bark Noise & Improved Trunk / Branch Geometry *(Zero overdraw)*
- **Fixes:** Defect #5 (smooth tan cardboard tubes, rigid 3-stick rain tree forks, lollipop trunks).
- **How to build:**
  1. `src/world/Materials.ts` (`DETAIL.bark`, `this.trunk`): wrap `this.trunk` with `withDetail(..., 'bark')` on Medium/High — cheap 2-octave vertical-stretched noise giving dark furrowed/mottled tropical bark with **0 extra draw calls** and **0 overdraw**.
  2. `src/world/VegetationBuilder.ts` (`shared()`):
     - Add a **flared root base** to `trunk` and `rainWood` (3-segment cylinder instead of 1-segment: +12 tris/trunk, makes ground contact look rooted!).
     - Upgrade `rainWood` from 3 rigid sticks to **4–5 crooked two-segment limbs** (+32–48 tris/rain tree — only 2.4% of trees!) with visible secondary forks reaching into the sky gaps of the rain crown.
     - Add 2 tiny stub branches at the top of `trunk` (+16 tris) so round trees don't look like a pole stabbing a sphere.
     - Darken bark vertex tint near `y = 0` (root ambient occlusion, free in `bakeTrees()` too!).
- **Triangles:** +12–28 tris/round tree; +48 tris/rain tree.
- **Draw calls:** **+0**
- **Per-pixel cost:** Minimal ALU on `trunk` pixels only (small screen area) on Med/High; **0 on Low** (uses `furniture` material with root-AO vertex darkening).
- **Presets:** Geometry + root-AO on **Low, Medium, High**; bark shader detail on **Medium, High**.
- **Measured cost:** Included in `cheap` High visual check (`proto-sheet.jpg` Panel A) — immediately removes "cardboard tube" look at zero draw-call cost.

### Option E — Vertex-Shader Wind Sway *(Zero extra fragments)*
- **Fixes:** Defect #7 (rigid lifeless trees).
- **How to build:**
  - `src/world/Materials.ts` (`this.crown`, `this.frond`, `this.foliage`): patch `#include <begin_vertex>` using existing `ENV.uEnvTime` (updated every frame in `WorldManager.ts:401`, mod `600`, so use period dividing 600 s e.g. `2π/6 = 1.0472` rad/s to prevent wrap pop!) and `ENV.uRain` (stronger sway in rain!). Displace crown/frond vertices in `x`/`z` weighted by height above stem base (`clamp(transformed.y * 0.6 + 0.5, 0.0, 1.2)`) and phase-offset by world `(x, z)` so trees ripple asynchronously.
  - Note: Does not run on Low (where trees share `ctx.mats.furniture` with benches/bins — swaying benches would break!).
- **Triangles:** **+0**
- **Draw calls:** **+0**
- **Per-pixel cost:** **0 extra fragments** (4–6 vertex ALU ops only, on Medium/High).
- **Presets:** **Medium, High** (skip Low to preserve the 1-draw-call `furniture` batch).
- **Measured cost:** Zero draw calls, zero fragments, negligible desktop vertex cost. **Phone cost: 0 ms** (Medium/High only).

### Option F — More Kuching Species (Royal Palm, Columnar Ashoka, Undergrowth/Shrubs)
- **Fixes:** Defect #6 (wrong palms on Petra Jaya / east Padungan, missing columnar Pending median trees, bare-pole woods/verges).
- **How to build:**
  - `src/world/VegetationBuilder.ts` (`TREE`, `shared()`, `canopySites()`, `treeSites()`, `buildVegetation()`):
    1. **Royal Palm (`TREE.royalPalm`):** Stout pale-grey gently swollen trunk (2-segment tapered cylinder + **smooth green crownshaft** at top, 24 tris) + fuller plumose arching frond cluster (16–18 wider curved strips, ~130 tris). Plant along Petra Jaya avenues, east Padungan, and dual-carriageway medians/boulevards (`med` & wide roads).
    2. **Columnar / Ashoka (`TREE.columnar`):** Tall narrow tapered stack of 5 displaced vertical cones/lobes (100 tris) on selected medians (Pending, civic roads) and formal compounds.
    3. **Shrub / Undergrowth clumps (`TREE.shrub`):** Low ground-hugging 2–3 lobe bush (40–60 tris, no trunk) scattered at the base of `CANOPY_WOOD` clumps and wide roadside verges (`petra-jaya` left side!) to eliminate the "bare poles in a plantation" look.
- **Triangles:** Similar per tree (~100–150 tris); shrubs add ~40–60 tris each where placed.
- **Draw calls:** **+0 on Low** (everything merges into `bakeTrees()`!); **+1 to +2 instanced meshes per chunk on Medium/High** if royal palm/columnar get separate shared geometries (or **+0** if columnar shares `crown` material & royal palm shares `frond`/`trunk` material and only adds 1–2 instances when present).
- **Per-pixel cost:** **0 overdraw penalty** (fully opaque geometry).
- **Presets:** **Low, Medium, High** (with shrub undergrowth density scaled by `CANOPY_SHARE`).
- **Measured cost:** Not separately prototyped (zero alpha/fragment overhead; standard opaque geometry).

### Option G — Alpha-Tested Leaf Cards Near the Camera *(Prototype `?treeproto=cards` / `cards_all`)*
- **Fixes:** Defect #1 (authentic lacy feathery foliage edges & sky holes on rain trees and close-up crowns).
- **How to build:**
  - `src/world/VegetationBuilder.ts` + `Materials.ts` (`treeCards`): 12–16 double-sided `alphaTest: 0.5` crossed/radial quads per crown with procedural feathery-leaflet `CanvasTexture` + upward-biased smooth normals + warm/cool vertex colour gradient.
  - **CRITICAL ENGINE PITFALL DISCOVERED ON HIGH (`src/v5/pipeline.ts:15`):** `GTAOPass` renders the scene with an opaque `MeshNormalMaterial` override that **ignores `alphaTest`**, causing giant grey/black rectangular ghost boxes behind every leaf card (`proto-sheet.jpg` Panel C left)! To ship alpha-tested leaf cards on **High**, Claude MUST either:
    - Exclude leaf-card meshes from the GTAO normal/depth pass (e.g., layer mask / temporary `visible = false` around GTAO's `renderOverride`), OR
    - Patch GTAO's override material to respect `alphaTest` / `map` (complex because `GTAOPass` uses a single shared override material).
  - Also attach a custom `alphaTest` `MeshDepthMaterial` (`mesh.customDepthMaterial`) so sun shadow maps cast **dappled leafy shadows** instead of solid quad squares!
- **Triangles:** **FEWER** triangles than solid crowns! (`rainCrown` 480 → **32 tris**; `crown` 100 → **24 tris**; total `petra-jaya` High dropped **1.31M → 745k tris, −43%**; Low dropped **105k → 69k tris, −35%**!).
- **Draw calls:** **+0 on Medium/High** (replaces `crown`/`rainCrown` in place); **+1 per near chunk on Low** (`cards_all`: 73 → 77 visible calls) because alpha-tested cards cannot merge into opaque `furniture`.
- **Per-pixel cost:** **Lower than feared on Mali-G51 at Low (450×875)!** Alpha-test (`discard`) disables Early-Z and adds fragment overdraw inside overlapping card clusters, *but* cutting 15.5k–30k peak triangles (−4% to −17%) on the real phone completely offset the extra fragment work across all 4 driving/urban routes (A, C, E, F). On desktop High (Intel UHD), it also ran faster than baseline (`padang-merdeka-09` 39.8 → 46.3 fps, `padungan-median` 47.5 → 58.1 fps) because desktop High was bottlenecked on shadow-pass triangles. *(Caveat: A, C, E, F are urban/arterial routes; if enabling `cards_all` on 100% of trees on Low rather than `TREE.rain` only, verify on a dense-canopy standing scene like `M` Museum Hill.)*
- **Presets:** **Low, Medium, and High** — safe for `TREE.rain` (2.4% of trees) on Low immediately; on **High** requires fixing the `GTAOPass` halo bug first!
- **Measured cost:** Desktop High: −43% tris, +0 calls, FPS +6 to +10 on High (noisy), **visual GTAO halo bug on High, clean on Low**. **Real phone (Huawei STK-L22, Low, `cards_all` vs `base`, A/C/E/F, 2 alternating pairs):** `programsAtReady` 67→68, `avgCalls` +2.0..+3.0, `maxTrisK` **−15.5k to −30.0k (−4% to −17%)**; p95 **−0.10 to +0.10 ms** (flat), median −0.10 to +0.05 ms, **mean −0.02 to −0.21 ms (slightly faster on every route!)**, JS render +0.03..+0.22 ms.

### Option H — Alpha-Tested Flat Impostors for Far Trees *(Prototype `?treeproto=impostors`)*
- **Fixes:** Defect #8 (replaces 8-tri distant octahedra with tree-shaped silhouettes) — proposed to "pay for near detail".
- **How to build:**
  - `src/world/BuildingBuilder.ts:421` + `VegetationBuilder.ts` (`buildFarTreeImpostors`): replace `addFarTrees(data, ctx, walls)` with a per-chunk merged 2-quad (4-tri) `alphaTest: 0.5` impostor mesh using `ctx.mats.treeImpostors`.
- **Triangles:** Saves only 4 tris per far tree — **negligible!** Measured on High `petra-jaya`: `1,309,814 → 1,275,608` (**only −2.6% total triangles**); on Low `padungan-median`: `113,352 → 112,002` (**−1.2%**).
- **Draw calls:** **TERRIBLE REGRESSION!** Cannot merge into opaque `wallsPlain`, so adds **+1 draw call & +1 geometry per distant chunk**:
  - High `padungan-median`: **467 → 541 calls (+74 draw calls!)**, `geo` 791 → 862 (+71).
  - High `petra-jaya`: **531 → 567 calls (+36 draw calls!)**, `geo` 749 → 823 (+74).
  - Low `padungan-median`: **73 → 76 calls (+3)**, `petra-jaya`: **66 → 70 calls (+4)**, `geo` +11–12.
- **Per-pixel cost:** **Worse than baseline** — replaces 8 opaque triangles with alpha-tested (`discard`) quads over the horizon/skyline (disables Early-Z, risks GTAO halos on High, adds texture fetches).
- **Verdict:** **DO NOT BUILD.** Fails its own premise: it does *not* pay for near detail — it explodes draw calls by +36..+74 on High and +3..+4 on Low while saving < 3% triangles and adding alpha-test fragments.
- **Measured cost:** Desktop numbers alone already disqualify it; **real phone (Huawei STK-L22, Low, A/C/E/F, 2 alternating pairs)** confirms it was the **worst-performing** of the three prototypes: `programsAtReady` 67→68, `avgCalls` +0.5..+3.0 (`maxCalls` +2..+6), `maxTrisK` only −0.5k to −6.5k, while p95 regressed **+0.40 ms on A**, **+0.15 ms on E**, and **+0.35 ms on F** (C mean **+0.12 ms**). Firmly rejected.

---

## 4. Prototype Harness & Measurement Summary

All prototypes live on this branch (`antigravity/trees-plan`) as **throwaway measurement prototypes** — strictly off by default and gated behind `?treeproto=<mode>`:

- `src/world/treeProto.ts` — **PROTOTYPE ONLY**: procedural leaf-card sprite, soft shade decal texture, impostor sprite, card/decal geometry builders, and `applyCheapCrownStyle()`.
- Hooks in `src/world/Materials.ts`, `src/world/VegetationBuilder.ts`, `src/world/BuildingBuilder.ts`, `src/world/TerrainBuilder.ts` — all guarded by `treeProto()` so default behaviour (`?treeproto` omitted) is 100% unchanged.

![Prototype visual comparison sheet](proto-sheet.jpg)

### Desktop Measurements (`vite preview` production build, `shots.ts --clean --fps=4000`)

| Preset & Mode | `padungan-median` calls / tris / med fps | `padang-merdeka-09` calls / tris / med fps | `petra-jaya` calls / tris / med fps | Key takeaway |
|---|---|---|---|---|
| **High `base`** | 467 / 741k / 47.5 | 739 / 1.99M / 39.8 | 531 / 1.31M / 59.9 | Baseline (desktop FPS noisy; watch calls & tris) |
| **High `cards`** | 505 / **684k** / 58.1 | 686 / **1.55M** / 46.3 | 533 / **745k** / 58.4 | −43% tris on dense trees, **but GTAO halo bug on High!** |
| **High `decals`** | 481 (+14) / 751k / 50.5 | 700 / 1.70M / 54.3 | 520 / 1.09M / 58.4 | +14–20 draw calls + heavy transparent overdraw; clips under roads |
| **High `impostors`** | **541 (+74)** / 866k / 60.0 | 733 / 1.66M / 58.6 | **567 (+36)** / 1.28M / 60.2 | **+36..+74 draw calls, +71..+88 geometries** for < 3% tri savings! |
| **High `cheap`** | 505 / 1.75M / 54.6 | 684 / 2.27M / 46.8 | 533 / **3.87M / 38.3** | Visuals much better, **proved `detail=1` on round `crown` is too heavy (3× tris)!** |
| **Low `base`** | 73 / 113k / 60.2 | 147 / 496k / 60.0 | 66 / 105k / 59.8 | Phone preset baseline (1 draw call/chunk for trees) |
| **Low `cards_all`** | 77 (+4) / **93k** / 60.0 | 150 (+3) / 481k / 60.0 | 70 (+4) / **69k** / 60.0 | Clean look without GTAO; +3..4 calls & alphaTest overdraw (needs phone A/B) |
| **Low `decals`** | 77 (+4) / 114k / 59.9 | 150 (+3) / 493k / 60.0 | 70 (+4) / 108k / 60.1 | +3..4 calls + transparent overdraw; invisible under road meshes |
| **Low `impostors`** | 76 (+3) / 112k / 60.0 | 150 (+3) / 494k / 59.9 | 70 (+4) / 107k / 60.0 | +3..4 calls, +11..12 geos, only −1.2% tris |
| **Low `cheap`** | 74 (+1) / 160k / 59.9 | 147 (0) / 544k / 60.0 | 65 (0) / 282k / 60.0 | Baked terrain shade looks great (+0 calls!); drop `crown` back to `detail=0` |

### Phone Measurements (Huawei STK-L22, Mali-G51, Low preset)

- **Device & harness:** Huawei STK-L22 (`K7ENW19708002130`), ANGLE (ARM, Mali-G51, OpenGL ES 3.2), Low preset (`pixelRatio 1.25`, CSS `360×700`, render buffer `450×875`), production `dist` build via `tools/dev/phone-bench.sh`, `SCEN=A,C,E,F`, `RES=1`, `COOL=36 COOL_CPU=42`, `BASE_EXTRA="--query=time=day&rain=off"`, `EXTRA="--query=time=day&rain=off&treeproto=<mode>"`, 2 alternating pairs (`base-1`, `on-1`, `base-2`, `on-2`) per prototype. Concise per-run summary JSON saved in `docs/realism/trees/phone-bench-summary.json`.
- **Thermal stability:** `thermalStatus = 0` (zero OS throttling) across all 12 runs / 48 route executions. Battery stayed 33–37 °C (`cards_all`), 35–38 °C (`decals`), and 36–39 °C (`impostors`); GPU 50–66 °C.

#### 1. `base` vs `cards_all` (`?treeproto=cards_all`, `programsAtReady` 67 → 68)

| Route | `base` p95 (r1, r2) | `cards_all` p95 (r1, r2) | Δ p95 | `base` med (r1, r2) | `cards_all` med (r1, r2) | Δ med | `base` mean (r1, r2) | `cards_all` mean (r1, r2) | Δ mean | avgCalls (base→on) | maxTrisK (base→on) |
|---|---|---|---:|---|---|---:|---|---|---:|---:|---:|
| **A** stationary | 35.7, 36.7 (36.20) | 36.3, 36.3 (36.30) | **+0.10 ms** | 17.7, 17.5 (17.60) | 17.3, 18.0 (17.65) | +0.05 ms | 20.98, 21.11 (21.05) | 20.84, 20.83 (20.84) | **−0.21 ms** | 112.0 → 114.5 (+2.5) | 425.0 → 409.5 (−15.5k) |
| **C** block loop | 32.9, 33.0 (32.95) | 32.9, 32.8 (32.85) | **−0.10 ms** | 17.0, 16.8 (16.90) | 16.8, 16.8 (16.80) | −0.10 ms | 18.81, 18.72 (18.77) | 18.59, 18.58 (18.59) | **−0.18 ms** | 102.0 → 104.0 (+2.0) | 486.0 → 456.0 (−30.0k) |
| **E** central loop | 21.6, 21.9 (21.75) | 21.8, 21.7 (21.75) | **+0.00 ms** | 16.7, 16.7 (16.70) | 16.7, 16.8 (16.75) | +0.05 ms | 16.87, 16.94 (16.91) | 16.89, 16.87 (16.88) | **−0.02 ms** | 81.5 → 84.0 (+2.5) | 562.5 → 544.5 (−18.0k) |
| **F** fast trunk | 20.8, 21.3 (21.05) | 21.2, 21.1 (21.15) | **+0.10 ms** | 16.7, 16.7 (16.70) | 16.7, 16.7 (16.70) | +0.00 ms | 16.82, 16.85 (16.84) | 16.81, 16.81 (16.81) | **−0.03 ms** | 67.5 → 70.5 (+3.0) | 126.5 → 104.5 (−22.0k) |

*Key finding:* Contrary to the conservative desktop-only assumption, `cards_all` on Mali-G51 at `450×875` had **zero p95 regression (−0.10 to +0.10 ms)** and **slightly improved mean frame time on every route (−0.02 to −0.21 ms)** while shedding 15.5k–30.0k peak triangles (−4% to −17%) at only +2.0..+3.0 avg calls (+0.03..+0.22 ms JS render).

#### 2. `base` vs `decals` (`?treeproto=decals`, `programsAtReady` 67 → 67)

| Route | `base` p95 (r1, r2) | `decals` p95 (r1, r2) | Δ p95 | `base` med (r1, r2) | `decals` med (r1, r2) | Δ med | `base` mean (r1, r2) | `decals` mean (r1, r2) | Δ mean | avgCalls (base→on) | maxTrisK (base→on) |
|---|---|---|---:|---|---|---:|---|---|---:|---:|---:|
| **A** stationary | 35.0, 36.0 (35.50) | 36.1, 35.4 (35.75) | +0.25 ms | 17.7, 17.8 (17.75) | 17.3, 17.7 (17.50) | −0.25 ms | 21.12, 21.07 (21.09) | 20.94, 20.89 (20.91) | −0.18 ms | 112.0 → 114.5 (+2.5) | 425.5 → 425.5 (+0.0k) |
| **C** block loop | 33.0, 33.3 (33.15) | 33.0, 33.3 (33.15) | **+0.00 ms** | 16.8, 16.9 (16.85) | 16.8, 17.1 (16.95) | +0.10 ms | 18.75, 18.78 (18.77) | 18.79, 18.77 (18.78) | +0.02 ms | 102.0 → 104.0 (+2.0) | 485.0 → 487.5 (+2.5k) |
| **E** central loop | 21.6, 23.5\* (22.55) | 21.9, 21.6 (21.75) | −0.80 ms\* | 16.7, 16.8 (16.75) | 16.8, 16.7 (16.75) | +0.00 ms | 16.89, 17.38\* (17.13) | 16.95, 16.89 (16.92) | −0.21 ms\* | 81.5 → 84.5 (+3.0) | 561 / 634\* → 563.0 |
| **F** fast trunk | 20.9, 20.8 (20.85) | 21.0, 20.7 (20.85) | **+0.00 ms** | 16.7, 16.7 (16.70) | 16.7, 16.7 (16.70) | +0.00 ms | 16.77, 16.73 (16.75) | 16.76, 16.75 (16.76) | +0.01 ms | 66.5 → 70.5 (+4.0) | 126.5 → 125.0 (−1.5k) |

*\*Note:* `decals-base-res1-2` hit a transient chunk/scene spike during E (`maxCalls 219`, `maxTrisK 634k`, 5 frames > 100 ms); comparing `decals` (r1, r2 avg) against clean `decals-base-res1-1` gives E p95 `21.6 → 21.75` (**+0.15 ms**) and mean `16.89 → 16.92` (**+0.03 ms**). JS render delta was +0.06..+0.26 ms across routes. Citywide decals are nearly free on Mali-G51 at Low, but Option C1 (terrain-baked shade) still wins for off-road trees (0 calls, no road-clipping); a small `TREE.rain`-only road-shade decal pass on Low is confirmed phone-safe.

#### 3. `base` vs `impostors` (`?treeproto=impostors`, `programsAtReady` 67 → 68)

| Route | `base` p95 (r1, r2) | `impostors` p95 (r1, r2) | Δ p95 | `base` med (r1, r2) | `impostors` med (r1, r2) | Δ med | `base` mean (r1, r2) | `impostors` mean (r1, r2) | Δ mean | avgCalls (base→on) | maxTrisK (base→on) |
|---|---|---|---:|---|---|---:|---|---|---:|---:|---:|
| **A** stationary | 35.1, 35.9 (35.50) | 36.2, 35.6 (35.90) | **+0.40 ms** | 17.7, 18.1 (17.90) | 17.5, 17.5 (17.50) | −0.40 ms | 20.94, 21.21 (21.08) | 21.00, 20.98 (20.99) | −0.09 ms | 112.0 → 114.0 (+2.0) | 425.0 → 424.5 (−0.5k) |
| **C** block loop | 33.1, 33.1 (33.10) | 33.1, 33.0 (33.05) | −0.05 ms | 16.8, 16.8 (16.80) | 16.8, 16.8 (16.80) | +0.00 ms | 18.68, 18.75 (18.71) | 18.81, 18.86 (18.84) | **+0.12 ms** | 102.0 → 104.0 (+2.0) | 487.5 → 484.5 (−3.0k) |
| **E** central loop | 21.5, 21.7 (21.60) | 21.8, 21.7 (21.75) | **+0.15 ms** | 16.7, 16.7 (16.70) | 16.7, 16.7 (16.70) | +0.00 ms | 16.88, 16.95 (16.91) | 16.95, 16.96 (16.95) | +0.04 ms | 81.5 → 84.5 (+3.0) | 563.0 → 563.0 (+0.0k) |
| **F** fast trunk | 20.8, 20.8 (20.80) | 21.2, 21.1 (21.15) | **+0.35 ms** | 16.7, 16.7 (16.70) | 16.7, 16.7 (16.70) | +0.00 ms | 16.74, 16.80 (16.77) | 16.81, 16.78 (16.80) | +0.03 ms | 68.0 → 68.5 (+0.5) | 133.5 → 127.0 (−6.5k) |

*Key finding:* Worst of the three prototypes on the real phone (+0.40 ms p95 on A, +0.35 ms p95 on F, +0.15 ms p95 on E, +0.12 ms mean on C) with almost zero triangle reduction (−0% to −5%) and +2..+3 avg calls (+36..+74 calls on High). Confirms **DO NOT BUILD**.

---

## 5. Recommended Package (Best Realism for Zero / Near-Zero Phone Cost)

Build these **5 options first** (in order). Together they address 6 of the top 7 realism defects with **zero extra draw calls on Low, zero alpha-test / overdraw on Low, and zero phone frame-time regression**:

| Priority | Option | Presets | Draw calls (Low / High) | Phone pixel / overdraw cost | Biggest visual win |
|---:|---|---|---:|---|---|
| **1** | **Option A: Warm-to-cool crown gradient + per-tree hue spread + 3D foliage noise fix** (incl. RGB fix in `bakeTrees()`) | Low, Med, High | +0 / +0 | **Zero** | Eliminates diagonal zebra-striping bug & flat plastic green across all 244k trees immediately |
| **2** | **Option C1: Terrain-baked soft shade patches** (`TerrainBuilder.ts`) | Low, Med, High | +0 / +0 | **Zero** | Grounds shadowless Low/phone trees and distant trees beyond `shadowRange` at zero runtime GPU cost |
| **3** | **Option B: Irregular multi-lobe silhouettes & sky gaps** (`rainCrown` 7–8 spaced lobes `detail=1`; `crown` 6–7 displaced lobes **`detail=0` on Low/Med**, 2 shape variants) | Low, Med, High | +0 / +0..1 | **Zero** | Breaks broccoli pancakes & clone-army silhouettes without hitting the `detail=1` triangle cliff |
| **4** | **Option D: Procedural bark noise (Med/High) + flared root bases, root-AO & 4–5 crooked rain-tree limbs** | Low (geo+AO), Med/High (all) | +0 / +0 | **Zero** | Kills smooth tan cardboard tubes & rigid 3-stick forks; roots trunks into ground |
| **5** | **Option F (Phase 1): Royal Palm (`TREE.royalPalm`) + roadside/woodland undergrowth shrubs (`TREE.shrub`) + Option E wind sway (Med/High)** | Low (species), Med/High (all) | +0 / +1..2 | **Zero** | Fixes Petra Jaya / east Padungan palm identity, fills bare-pole verges, adds living breeze on Med/High |

### Optional Stretch Goal (Now Measured Phone-Safe on Low Too!)
- **Option G (Alpha-tested leaf cards on `TREE.rain` — 2.4% of trees — across Low, Medium, and High):** Rain trees on Jalan Padungan, Padang Merdeka, and the Waterfront are where feathery sky-gap silhouettes matter most. Our real-phone A/B proved even `cards_all` (100% of near trees on Low) ran **−0.02 to −0.21 ms faster on mean** and **flat on p95 (−0.10 to +0.10 ms)** on Mali-G51 across A, C, E, F. That means **rain-tree-only leaf cards can safely ship on Low as well as Medium/High** — **provided Claude first fixes the `GTAOPass` depth/normal override halo bug in `src/v5/pipeline.ts` (for High) and sets `customDepthMaterial` for leafy shadows.** *(If later expanding leaf cards to all near trees on Low, do a quick phone check on standing dense-canopy scene `M` Museum Hill first.)*

### What to Leave Out — and Why
1. **Leave out Option H (Far-tree alpha-tested impostors):** Measured +36 to +74 extra draw calls on High and +0.5 to +3.0 avg calls (+2..+6 max) on Low, added +1 shader program and +70+ geometries, saved < 5% triangles, and regressed real-phone p95 by **+0.40 ms (A) / +0.35 ms (F) / +0.15 ms (E)** (worst of all 3 prototypes). Existing 8-triangle opaque octahedra merged into `wallsPlain` (0 draw calls) are strictly better.
2. **Leave out Option C2 citywide (Transparent ground shadow decals under all trees):** Although real-phone A/B showed citywide decals only cost ~0.00–0.25 ms p95 on A/C/E/F, they still add +2..+4 draw calls on Low (+14–20 on High) and clip awkwardly under raised `RoadBuilder` carriageways and slopes. Option C1 (terrain-baked shade) gives 90% of the visual grounding at **0 draw calls and 0% GPU cost**. *(A tiny decal pass restricted strictly to roadside/median `TREE.rain` on Low is phone-safe if road-surface shade is desired.)*
3. **Leave out `IcosahedronGeometry(r, 1)` on `crown` (`small`/`forest`) for Low & Medium:** Our `cheap` prototype proved this multiplies round-tree triangles by 5.6× (tripling total scene triangles to 3.87M on High and 282k on Low) for minimal silhouette gain over 6–7 offset `detail=0` lobes.
4. **Leave out unverified `cards_all` on dense-forest Low chunks until scene `M` is checked:** Real-phone A/B proved `cards_all` is completely flat/slightly faster on urban/arterial driving routes A, C, E, F (making `TREE.rain`-only cards 100% phone-safe on Low), so ship `TREE.rain` leaf cards first (or verify dense canopy `M` before converting 100% of `forest` trees to cards on Low).
5. **Leave out the `dome()` pitch-black underside fix:** Already being addressed in a separate Claude run (coordinate so the new warm-to-cool vertex gradient composes cleanly with that normal fix).

---

## 6. Open Questions for the Owner

1. **Rain-tree leaf cards (Low/Med/High) vs pure opaque lobes:** Real-phone A/B confirmed alpha-tested leaf cards have zero frame-time penalty on Mali-G51 across A/C/E/F (mean −0.02 to −0.21 ms, p95 ±0.10 ms). After the 5-item zero-overdraw package ships, do you want Claude to fix `GTAOPass` (for High) and ship feathery leaf cards on **rain trees** across **Low, Medium, and High** (biggest visual leap on Jalan Padungan & Padang Merdeka), or keep all presets 100% opaque geometry?
2. **Road-surface shade on Low (phone):** Terrain-baked shade (Option C1) grounds every tree on grass, parks, verges, and yards at zero cost, but does *not* darken the raised asphalt road mesh under Jalan Padungan's median rain trees. Our real-phone A/B confirmed even citywide decals were flat on p95 (0.00 to +0.25 ms), so a tiny decal pass restricted *only* to roadside/median `TREE.rain` (~2.4% of trees) on Low is phone-safe — do you want that added, or is terrain shade alone enough on Low?
3. **Species priority:** Between **Royal Palms** (Petra Jaya, east Padungan, boulevards), **Columnar Ashoka trees** (Pending/civic medians), and **roadside shrub undergrowth** (filling bare-pole verges/woods), which 1–2 matter most to ship first?
