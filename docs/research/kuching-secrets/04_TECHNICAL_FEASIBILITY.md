# 04 · Technical feasibility

Each candidate is assessed against the code as it stands on `night/city-realism-2` at `2037aba`, plus the unmerged
*perf-south* line (`b3edccc`) where noted. Section 1 lists what exists. Section 2 lists the constraints. Section 3 holds
the 20 questions for every candidate. Section 4 explains how the feasibility status was assigned.

## 1. What already exists (inventory, with file references)

| System | Where | What a discovery can reuse |
|---|---|---|
| World streaming | `ChunkManager` (`src/world/ChunkManager.ts:71`): 256 m chunks, ring `lowRadius`, full detail inside `highRadius` (:251); build stages terrain → water → roads → shore → buildings → landmarks (:435) → upload; `*decorate()` adds vegetation, furniture, dressing, labels (:465); per-frame job budget 8 / 6 / 14 / 40 ms (walk / drive / fly / loading, :247) | Chunk-keyed builders; anything outside the ring costs nothing |
| Chunk workers | *perf-south only*: `src/world/worker/*` (`chunkWorker.ts`, `adopt.ts`, `workerEnv.ts`). **Not on this branch**: here all chunk building runs on the main thread (`docs/PERFORMANCE.md:145`) | Builders must be worker-safe once merged |
| Landmarks | `LandmarkManager.register` (`LandmarkManager.ts:45`, `chunks?: string[]` trigger :24); `registerLandmarks()` (`landmarks/index.ts:25`); glTF `LANDMARK_REGISTRY` (`registry.ts:122`) with distance LOD (`LandmarkModels.ts:83`) and canvas plaques (`modelMaterials.ts:52`) | Static sculptures, plaques |
| Procedural modelling | `Model` kit (`landmarks/kit.ts:178`), `.mesh()` one draw call (:389); `buildCrocodiles` (`landmarks/crocodiles.ts:175`) as the worked example | Every statue in the catalogue |
| Icons pattern | `src/world/icons/places.ts` (TERRACE :22, `CROC_KEY` :24, `crocObstacles` :115, `FRITTER_OPEN` :136, `fritterOpen` :139, `fritterPeople` :156); `calendar.ts` (`OUTFIT_WINDOWS` :31, `EVENTS` :163, `activeEvents` :229, `pageCalendar` :245) | The template for the secrets layer |
| Coordinates | `geoToWorld` / `worldToGeo` (`GeoProjection.ts:93,99`), origin 1.5585 N 110.3445 E | Lat/lon in data |
| Time, weather | `CLOCK`, `clockListeners`, `envListeners`, `ENV` uniforms (`env.ts:6-33`); `dayCycle.ts` (`phaseAt` :74, `withSmoke` :112, `startModes` :196); frozen 09:40 dry day under `navigator.webdriver` (`main.ts:88`); `__k3d.setTime/setRain` (`main.ts:930`) | Hours, rain, night, deterministic tests |
| People | `Life` (`Life.ts:60`), `LIFE_BUDGET` (:38; Low 9 walkers); `LifeRender` walker `InstancedMesh` with a **vertex-animation texture** (stand frame + 12 walk frames, `WALK_FRAMES` :141, `walkerMaterial` :355); `maxWalkers = walkers + 4` (:417) | Standing queues (no draw call); walkers cannot perform (stand or walk only) |
| Skinned characters | `GlbCharacter` (`GlbCharacter.ts:129`, mixer :229), 9 GLBs in `public/models/characters/` (405-792 KB; clips Idle, Walk, Run, Turn, Jump); Rocketbox clips retargeted onto the MPFB rig (`docs/ASSETS.md`) | One costumed performer at a time |
| Vehicles and traffic | `RoadQuery.nearestDrivable` (`RoadQuery.ts:46`) → way id, name, width; `VehicleBody` (`VehiclePhysics.ts:140`); traffic with roundabout give-way (`life/traffic.ts:153, 385-497`); `RouteGraph.isRoundabout` (`ui/Router.ts:260`), `EDGE_ROUNDABOUT` (:38); taxi paint `TAXI_PAINT` (`LifeRender.ts:31`) | Roundabout lap detection is buildable; **no speed bumps exist** |
| Roundabout data | Chunk `rbi` islands, `spl`, `gwl`, `med` (`world/types.ts:121-130`), unnamed; names only in `docs/night2/audit/AUDIT.md` §2 | Monument on an island (KS-42) |
| Water | Flat river at `WATER_LEVEL = 0` (`config.ts:10`), shader-only waves (`Materials.ts:93-103`); `collision.inWater(x, z)` (`CollisionWorld.ts:270`); moored tambang `boat()` (`district/Dressing.ts:168`) in district chunks only | A swimmer on the surface; boats as props. **No water physics** (economy E9 plans a boat `DriveKind`) |
| Collision | `CollisionWorld.addChunk` (:119) with pure obstacle functions (`crocObstacles` :161); `setDynamicWall` (:106), `setExtraWalls` (:101), `setExtraFloors` (:111); `groundAt`, `resolve`, `rayWalls` (:228-415) | Plinth colliders, line-of-sight tests |
| Play loop and UI | `Play` (`play/Play.ts:66`), jobs from `public/data/kuching/jobs.json` (sites + 8 groups, no item names), `stepJob` 4×/s (:514), beacon (:709); `save.ts` (`k3d.save` v1); `Phone` (`ui/Phone.ts:48`); toast (`GameMenu.ts:232`); `PlacePanel` 7 m prompt (`main.ts:604`); `Minimap.routeTo` (:261); `landmarks.json` (34 entries); `Credits.ts` | Journal screen, toast, GPS route to a secret |
| Missing entirely | No journal, achievements, collectibles, NPC dialogue, animal NPCs, speed bumps, water physics, audio beyond `Sfx.ts`, or historical mode | Each one is a cost line below |

## 2. Constraints that shape every assessment

1. **Phone headroom in the old town is near zero** (07 §1). KS1 must add at most one draw call and no shader program
   in scenes A and C.
2. **Four spare walker slots on Low**, already used by the fritter queue. More queues need a nearest-stall rule.
3. **Chunk `0_-1` (Waterfront)** is the heaviest decor build. Keep build work out of it.
4. **The worker line is not merged.** Code written today against main-thread builders needs `adopt()` once merged,
   so build KS1 on the merged tip.
5. **Economy plan overlaps:** `Phone.ts` and `flags.ts` (E0), photo hunt (E6), time trials (E7), tambang (E9).
6. **Roundabout geometry may change** (PLAN_SOUTH S1, deferred).
7. **Tests are deterministic**: frozen date 2026-11-28 and a frozen 09:40 dry day under automation. Every timed or
   random secret needs a forcing parameter.

## 3. The 20 questions for every candidate

Column key:

| Col | Question | Col | Question |
|---|---|---|---|
| 1 | Inside the current playable map? | 11 | Water physics? |
| 2-3 | Does the road or building exist, and is it accurate enough? | 12 | Lighting or day/night changes? |
| 4 | Reusable existing assets | 13 | Extra geographic data? |
| 5 | Reusable animation | 14 | Historical reconstruction? |
| 6 | New GLB? | 15 | Mobile: OK / watch / risk |
| 7 | New gameplay system | 16 | Copyright, privacy, cultural concerns |
| 8 | NPC AI? | 17 | Can it be built independently? |
| 9 | Vehicle AI? | 18 | Conflicts with ongoing work |
| 10 | Collision changes? | 19 | Right for the current phase? |
| | | 20 | Prerequisites |

"opt" means optional.

| ID | 1 In map | 2-3 Geometry | 4 Reuse | 5 Anim | 6 New GLB | 7 New system | 8 NPC | 9 Veh AI | 10 Coll | 11 Water | 12 Light | 13 Geo data | 14 Hist | 15 Mobile | 16 IP / privacy / culture | 17 Indep. | 18 Conflicts | 19 Now? | 20 Prerequisites |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| KS-01 | S2 branch only | Roundabout ring and approaches exist on the perf-south S2 branch only (generic roads, no hero dressing). A 2026 Sarawak Tribune quote mentions an underpass at 3rd Mile, so check the S2 geometry against today's layout. | Character GLBs (casual-character.glb 405 KB, adult-man.glb); Idle clip; RoadQuery for kerb placement | new clip or procedural arm wave | reuse character GLB | Encounter actor slot (one skinned NPC with an arm-wave pose), schedule and probability | Y | N | Y (one capsule) | N | N | N | N | watch | Spider-Man is a Marvel/Disney character: an original costume only, no web pattern, spider emblem or the red-blue scheme. The performer is a private individual: no name or likeness. | After dep. | S2 merge pending; PLAN_SOUTH S0/S1 may change roundabout geometry | Later | Merge of perf-south (S2) into the main line; KS1 core; KS2 encounter actor |
| KS-02 | Yes: hero district | The Waterfront promenade is a hand-built hero place (m5 promenade kit). | Promenade kit, character GLBs, clock (evenings), walker crowd. ADULT OR MASCOT PERFORMER ONLY | new clip or procedural arm wave | reuse character GLB | Encounter actor slot with a photo interaction | Y | N | Y | N | N | N | N | watch | The article names a minor with school and village: never use them. Recreate only a fictional adult or mascot-style performer in an original costume; do not depict a child earning money. | Y | Waterfront chunk 0_-1 is already the heaviest decor build (150 ms); keep the actor out of the chunk build | Later | KS1 core; KS2 encounter actor |
| KS-03 | n/a (no fixed place) | No fixed place. | Folds into KS-01/KS-02 as costume variety | new clip or procedural arm wave | reuse character GLB | Same as KS-01 | Y | N | Y | N | N | N | N | watch | Marvel characters; private individual | - | - | No | - |
| KS-04 | No (outside) | About 1.2 km west of the map edge (110.315 E). Jalan Matang inside the map ends at the edge. | RouteGraph.isRoundabout / EDGE_ROUNDABOUT, traffic give-way, economy E7 time-trial checkpoints | n/a | no | Roundabout lap detector and challenge rules | N | Y | N | N | N | Y (west expansion) | N | OK | None | After dep. | Economy E7 time trials; PLAN_SOUTH S0/S1 roundabout fixes | Later | West map growth; owner names the roundabout; S1 roundabout fixes |
| KS-05 | No (outside) | Entirely outside both bboxes (east of 110.38 E). | Traffic density knobs; billboard texture slot | n/a | no | Congestion scenario on a far-east corridor | N | Y | N | N | N | Y (large east expansion) | N | watch | A parody "RM99 flight" billboard must be clearly fictional, with no airline marks | Y | Not on any map plan | Later | East expansion (not planned) |
| KS-06 | n/a (no fixed place) | Any mapped car-park entrance; the game has no speed bumps. | Parked-vehicle instance (LifeRender), hatch/sedan body, car-park polygons from OSM | n/a | no (parked-vehicle instance) | None (a staged, static vignette) | N | N | Y (setDynamicWall for the car) | N | N | N | N | OK | No real number plate, no bank brand, no model badge | Y | - | Later | KS1 core |
| KS-07 | Yes: hero district | River, terrace and floating mosque all exist. The water is a flat plane at y = 0 with shader-only waves; collision.inWater(x, z) gives the river test. | Bronze crocodile terrace (icons), CLOCK, rain, inWater(), Model kit for a low-poly body, lamp-glow material for eyes | new (procedural swim) | no (procedural) or CC0 model | A single moving actor on the water surface (path, surfacing, dive), night-gated and rare; plus a static AWAS sign and tape (no system) | Y | N | N | Y (surface only, no physics) | Y (night, eye glint) | N | N | OK | None | Y | Waterfront chunk 0_-1 is the heaviest build; the actor must be its own small mesh outside the chunk build | Y | KS1 core for the sign; KS2 for the swimmer |
| KS-08 | Yes: hero district | ALREADY IN GAME: the Great Cat (src/world/landmarks/padungan.ts) with blue eyes under the icons flag (EYE_BLUE) and the old eyes with ?icons=0. | Existing model, EYE / EYE_BLUE, outfits by date | n/a | no (procedural Model kit) | Only the KS1 discovery card | N | N | exists | N | opt | N | N | OK | Volunteer artist named in press: use the role only | Y | - | Y | KS1 core |
| KS-09 | S2 branch only | Inside the S2 bbox (perf-south line), about 100 m from Bulatan Batu Tiga; generic buildings. | Model kit (bronze material from the crocodiles) | n/a | no (procedural Model kit) | None beyond KS1 | N | N | Y | N | opt | N | N | OK | Sculpture on private hotel frontage, viewable from the road: freedom of panorama likely applies (s.13(2)(d), not legally verified); no hotel branding needed | After dep. | S2 merge | Later | S2 merged; one photo for pose and size |
| KS-10 | Yes: hero district | Padungan is a hero place; street trees exist (VegetationBuilder). | Padungan hero kit, a street tree, Model kit | n/a | no (procedural Model kit) | None beyond KS1 | N | N | Y | N | opt | N | N | OK | Private commercial artwork: freedom of panorama probably covers a public-view sculpture, but confirm it still stands and consider asking the owner | Y | - | Y | Site check (2026 existence) |
| KS-11 | S2 branch only | The mall is 250 m north of this branch's north edge (1.580) and inside the S2 bbox (north 1.584); generic building. | Night uniforms (uNight) for an emissive layer; facade decal | n/a | no (texture) | None beyond KS1 | N | N | N | N | Y (emissive at night) | N | N | OK | A living artist's mural: whether s.13(2)(d) covers reproducing a painting is unverified; ask the artist or the mall | After dep. | S2 merge | Later | S2 merged; permission; wall face and size |
| KS-12 | Yes: generic area | The wall is inside the map, beside generic buildings near Electra House. | Facade decal; KS6 era switch | n/a | no (procedural) | Then and Now mode | N | N | Y | N | N | Y | Y | OK | Reproducing a living artist's removed work needs his permission (freedom of panorama covers works permanently on show, which this no longer is) | Y | - | Later | KS6; permission |
| KS-13 | No (outside) | About 0.7 km east of the map edge (110.38 E) on both branches. | Model kit; boat() in Dressing.ts as a starting hull | n/a | no (procedural Model kit) | None | N | N | Y | N | opt | Y (east edge growth) | N | OK | Heritage replica craft in public view | Y | Not on any map plan | Later | East growth to about 110.39 E |
| KS-14 | S2 branch only | MBKS office is inside this branch's map; Saradise (planned S3b) and Hui Sing are S2-only. | One cat mesh reused in colourways; journal sets (a "trail") | n/a | no (procedural Model kit) | Collectible set in the journal | N | N | Y | N | opt | N | N | OK | Sponsored artwork; trademark of the trail name: ask the organiser | Y | PLAN_SOUTH S3b builds Saradise | Later | S2/S3b; positions from a site visit |
| KS-15 | No (outside) | About 45 km south-east of the map; not in any plan. | Model kit | n/a | no (procedural Model kit) | None | N | N | Y | N | opt | Y (a separate town) | N | OK | Public statue | Y | No plan covers Serian | Later | A Serian map (not planned) |
| KS-16 | Yes: generic area | Jalan Satok and Medan Niaga Satok are inside the map (generic). | Stall kit (KS3) in a KS6 era | n/a | no (procedural) | Then and Now mode | N | N | Y | N | N | Y (old footprint) | Y | watch | Photos found are all rights reserved | Y | - | Later | KS6; licensed photos |
| KS-17 | Yes: generic area | ALREADY IN GAME: the rebuilt bridge with suspension cables (N2-M2 `roads` flag). | Existing bridge; KS1 card | n/a | no (procedural) | KS1 card now; the 1926 bridge in KS6 | N | N | Y | N | N | Y | Y (original) | OK | Public-domain archive photo | Y | - | Y | KS1 core (card); KS6 (original) |
| KS-18 | Yes: generic area | Car park building exists as a generic OSM building. | KS1 card on the car park | n/a | no | Card now; no geometry | N | N | N | N | N | N | N | OK | Operator brand: refer in text only | Y | - | Later | KS1 core |
| KS-19 | Site gone | Site probably under the car park (KS-18). | Card text at the car park | n/a | no | KS6 for any geometry | N | N | N | N | N | N | Y | OK | No reusable photo | Y | - | Later | Licensed photo before any model |
| KS-20 | Yes: generic area | Lane and the retail units along it exist as generic OSM buildings. | HeritageRow/atlas shopfront textures; standing walkers | n/a | no | None beyond KS1 | N | N | N | N | N | N | N | OK | Do not name vendors | Y | - | Later | KS1 core |
| KS-21 | Yes: generic area | Kenyalang Park is at the south edge of this branch's map (generic). | - | n/a | no | - | N | N | N | N | N | N | N | OK | - | - | - | No | Evidence (years, photos) |
| KS-22 | Yes: generic area | Electra House and the food centre are generic OSM buildings; the tower is not modelled. | Model kit (tower), card; KS6 for the chimneys | n/a | no (procedural) | None now | N | N | Y | N | N | Y | Y | OK | Public heritage structure | Y | - | Later | KS1 core |
| KS-23 | Yes: generic area | Generic tower at the south edge of this branch's map. | KS1 card only | n/a | no | None | N | N | N | N | N | N | N | OK | - | Y | - | Y | KS1 core; NO interior (none documented) |
| KS-24 | Yes: generic area | Generic car-park building exists. | Bus-stop furniture (StreetFurniture), signs | n/a | no | None | N | N | N | N | N | N | N | OK | - | Y | - | Later | Confirm 2026 state |
| KS-25 | Yes: hero district | Jalan Gambier is part of the India Street / Gambier hero place; the site is now promenade. | KS6 era switch, stall kit | n/a | no (procedural) | Then and Now | N | N | Y | N | N | Y (footprint) | Y | watch | No open-licence photo; 2008 measured drawings by students exist (SHS) | Y | - | Later | KS6; licensed photos or drawings |
| KS-26 | No (outside) | Far outside; at most a horizon silhouette from riverside viewpoints (sightline not verified). | Sky / far-horizon layer (would need a new impostor); KS1 card at a viewpoint | reuse walker frames | no | Horizon impostor | Y | N | N | N | Y | N | N | OK | Shared Malay Sarawakian legend: tell it respectfully, "locals say"; no gameplay powers | Y | - | Later | Check whether Santubong is visible from the old town (terrain, haze) |
| KS-27 | No (outside) | Far outside. | - | reuse walker frames | no | - | Y | N | N | N | Y | Y | N | OK | Heritage site; do not invent a carved crocodile | Y | - | Later | A Santubong map (not planned) |
| KS-28 | Yes: generic area | Generic building near the Carpenter Street hero section. | Facade sign via Labels | n/a | no | None | N | N | N | N | N | N | N | OK | Business brand; only if it still operates and with consent | Y | - | Later | Confirm it operates |
| KS-29 | Yes: generic area | Satok and the rebuilt bridge are in the map. | Walker frames and shader, Rain, CLOCK | reuse walker frames | no | Rare night encounter: a figure with a red umbrella at the edge of view that is gone when approached | Y | N | N | N | Y (night, rain) | N | N | OK | Never imply a real victim; no gore; "locals say" tone; avoid Chinese burial-practice mockery | Y | - | Later | KS2 encounter director |
| KS-30 | Yes: generic area | Generic shophouse one block south of the Padungan hero place. | fritterQueue pattern (standing walkers), CLOCK hours, Labels shop sign | reuse standing walkers | no (procedural cart) | A data-driven "stall hours + queue" behaviour (generalising the fritter cart) | Y | N | Y | N | N | N | N | watch | Public business; Bourdain named only as a public fact on a card | Y | Walker slots: on Low the 4 spare slots are used by the fritter queue | Later | KS1 core; queue slot budget |
| KS-31 | Yes: generic area | Generic building near the Carpenter Street hero section. | KS1 card; a food-delivery order label (jobs.json sites carry no item names: needs a small text table) | n/a | no | None | N | N | N | N | N | N | N | OK | Public business | After dep. | Economy plan owns delivery-job text | Later | KS1 core |
| KS-32 | Yes: generic area | Wayang Street is generic; Hong San Si is not modelled. | Fritter-cart pattern: pushcart model, CLOCK hours, rain shut, queue | reuse standing walkers | no (procedural cart) | Generalised stall behaviour | Y | N | Y | N | N | N | N | watch | Public business; owner not named | Y | Walker slots | Later | KS1 core; stall generalisation |
| KS-33 | Yes: generic area | Jalan Nanas is in the map (generic). | KS1 card linking KS-18/19 | n/a | no | None | N | N | N | N | N | N | N | OK | Public business | Y | - | Later | Address check |
| KS-34 | Yes: hero district | ALREADY IN GAME as moored static props (boat() in src/world/district/Dressing.ts), district chunks only. | Moored boat props; night uniforms for LED trim; KS1 card | n/a | no (existing boat prop) | A ride needs a boat DriveKind: owned by economy E9 (PLAN_ECONOMY.md) | N | N | N | Y (E9) | Y | N | N | OK | Boatmen not named | After dep. | Economy E9 tambang ferry | Y | KS1 core; E9 for rides |
| KS-35 | Yes: hero district | The river and bridge exist. calendar.ts has showOn/showStarts data with no runtime caller. | calendar.ts show times, lamp-glow material, bridge LEDs, CLOCK | reuse walkers | no | Animated water jets (instanced quads or a particle strip), colour cycling, an audio cue | Y | N | Y | Y (visual only) | Y | N | N | risk | Music must be original or royalty-free | Y | Phone is pixel-bound: transparent jets add overdraw at night in scene A/C | Later | Current show times; KS3 night budget |
| KS-36 | Yes: hero district | ALREADY IN GAME: outfits by date (padungan.ts dress(), calendar.ts OUTFIT_WINDOWS). | Existing outfits; KS1 card | n/a | no | None | N | N | N | N | N | N | N | OK | SENSITIVITY: the shipped Gawai outfit has a beaded headband with hornbill feathers (padungan.ts:255-260). Ask a Dayak reviewer whether it reads as ceremonial headgear. | Y | - | Y | Cultural review of the Gawai outfit |
| KS-37 | n/a (no fixed place) | Station not located. | - | n/a | no | Animal NPCs do not exist | N | N | N | N | N | N | N | OK | Recent death; keep out unless as a respectful card | - | - | No | Location |
| KS-38 | n/a (no fixed place) | Any road (ambient traffic). | LifeRender vehicle instance, night uniforms, calendar (December) | n/a | no (parked-vehicle instance) | A per-instance emissive pattern for one traffic car | N | Y (ambient) | Y | N | Y | N | N | watch | Owner named in press: role only; no plate; no make badge | Y | LifeRender material key (new program) | Later | KS3 |
| KS-39 | n/a (no fixed place) | - | - | n/a | no | Animal NPCs do not exist | N | N | N | N | N | N | N | OK | - | - | - | No | Evidence; animal system |
| KS-40 | n/a (no fixed place) | - | Phone (src/ui/Phone.ts) message rows in delivery jobs | n/a | no | A few flavour strings | N | N | N | N | N | N | N | OK | Do not copy his content or persona; no delivery-platform brand | After dep. | Economy plan owns the phone job screens | Later | Coordinate with economy E3/E6 |
| KS-41 | No (outside) | Far south of the S2 bbox. | - | n/a | no | - | N | Y | N | N | N | Y | N | OK | Real deaths: a comic challenge would be in poor taste | - | - | No | - |
| KS-42 | Yes: generic area | The roundabout is inside this branch's map; the island exists as an `rbi` polygon under the `roads` flag. | Roundabout island polygon (rbi), Model kit, LandmarkManager chunk trigger | n/a | no (procedural Model kit) | None beyond KS1 | N | N | Y | N | opt | N | N | OK | Public monument | After dep. | PLAN_SOUTH S1 may regenerate roundabout islands | Y | Confirm it stands (2026) and its roundabout |
| KS-43 | S2 branch only | Inside the S2 bbox only. | Model kit, night glow | n/a | no (procedural Model kit) | None | N | N | Y | N | Y | N | N | OK | Public | After dep. | S2 merge | Later | S2 merged |
| KS-44 | Yes: hero district | The pin falls in or beside the Jalan China / Carpenter (V5) hero section; check the wall. | Facade decal | n/a | no (texture) | None | N | N | N | N | opt | N | N | OK | A living artist's mural: ask before reproducing it | Y | V5 section facades are hand-built | Later | Wall located; permission |
| KS-45 | Yes: generic area | Inside the map between the Waterfront and Padungan hero places; not modelled. | Model kit; water plane material for the basin; lamp glow for floodlights | n/a | no (procedural Model kit) | None beyond KS1 | N | N | Y | Y (static basin) | Y | N | N | OK | Public sculpture (s.13(2)(d)) | Y | - | Y | KS1 core |
| KS-46 | Yes: hero district | Beside the Jalan Gambier hero street. | Model kit, metal material | n/a | no (procedural Model kit) | None | N | N | Y | N | Y | N | N | OK | Public sculpture | Y | - | Y | KS1 core |
| KS-47 | Yes: hero district | Waterfront promenade (hero). | Bronze material from the crocodiles; one cat mesh in three poses | n/a | no (procedural Model kit) | Journal set | N | N | Y | N | opt | N | N | OK | Public sculpture; sculptor spelling uncertain | Y | Waterfront chunk weight | Y | Position check |
| KS-48 | Yes: hero district | Next to the Old Courthouse hero model. | Model kit (granite) | n/a | no (procedural Model kit) | None | N | N | Y | N | opt | N | N | OK | Public; Commons photos | Y | - | Y | KS1 core |
| KS-49 | Yes: hero district | Waterfront promenade. | Relief texture on a small block | n/a | no (texture) | None | N | N | N | N | opt | N | N | OK | Public; maker unknown | Y | - | Later | Photo |
| KS-50 | No (outside) | Far outside. | Model kit | n/a | no (procedural Model kit) | None | N | N | Y | N | opt | Y | N | OK | Public | Y | - | Later | Serian map (not planned) |
| KS-51 | No (outside) | Pending Point is not located; probably at or beyond the east edge. | Model kit | n/a | no (procedural Model kit) | Trail set in the journal | N | N | Y | N | opt | N | N | OK | Public memorial: respectful tone | Y | - | Later | Location and photos |
| KS-52 | Yes: hero district | Dock Lane runs off Main Bazaar (hero). | Facade decal | n/a | no (texture) | None | N | N | N | N | opt | N | N | OK | Living artist: permission | Y | - | Later | Wall located; permission |
| KS-53 | n/a (no fixed place) | - | Road decal | n/a | no (texture) | - | N | N | N | N | opt | N | N | OK | - | - | - | No | A photo from a site visit |
| KS-54 | Yes: hero district | Next to the Plaza Merdeka hero place. | KS1 card now; KS6 building | n/a | no (procedural) | Then and Now | N | N | Y | N | N | Y | Y | OK | No licensed photo yet | Y | - | Later | Photos |
| KS-55 | Yes: generic area | Jalan Market and Brooke Dockyard are inside the map (generic). | Road decal / two rail strips; KS1 card with the PD photo | n/a | no (procedural) | None | N | N | Y | N | N | Y | Y | OK | PD and CC BY-SA photos (credit) | Y | - | Y | Exact remnant position from the CC BY-SA photo |
| KS-56 | Site gone | - | Card | n/a | no | KS6 | N | N | N | N | N | N | Y | OK | - | Y | - | Later | Site |
| KS-57 | Yes: generic area | Jalan Tabuan is in the map (generic). | Card | n/a | no | KS6 | N | N | N | N | N | N | Y | OK | Business name in text | Y | - | Later | - |
| KS-58 | n/a (no fixed place) | - | Vehicle kit (bus body would be new) | n/a | no (procedural) | KS6 | N | Y (props) | Y | N | N | Y | Y | OK | Company names in text only | Y | - | Later | Photos |
| KS-59 | Yes: generic area | Generic shophouse. | Shutter texture from the facade atlas; KS1 card | n/a | no | None | N | N | N | N | N | N | N | OK | Business name: text only; shutter without a logo | Y | - | Y | Check what occupies the unit in late 2026 |
| KS-60 | Yes: generic area | Hong San Si is not modelled (generic). | Walker shader, fountain basin | reuse walker frames | no | Night encounter (KS2) | Y | N | N | N | Y | N | N | OK | A deity: respectful, no comedy, no "catch the ghost" | Y | Needs the temple model (earlier report B4) | Later | Hong San Si model; KS2 |
| KS-61 | No (outside) | Far outside. | - | n/a | no (procedural) | - | N | N | Y | N | N | Y | Y | OK | Protected heritage: depict respectfully | Y | - | Later | Santubong map |
| KS-62 | n/a (no fixed place) | - | Sfx (src/play/Sfx.ts) | n/a | no (procedural) | KS6 ambient | N | N | Y | N | N | Y | Y | OK | - | Y | - | Later | KS6 |
| KS-63 | Yes: hero district | India Street / Gambier hero place; kapcai traffic exists. | Ambient kapcai instance (LifeRender kapcai kind) with a box | n/a | no (parked-vehicle instance) | Route bias for one ambient kapcai | N | Y (ambient) | Y | N | N | N | N | OK | Seller not named | Y | LifeRender instancing (box as a new part) | Later | KS3 |
| KS-64 | Yes: generic area | Marketplace polygon in the map (generic halls). | calendar weekdays rule, standing walkers | reuse standing walkers | no (procedural cart) | Stall kit (canopy rows, tables, crowd) on a weekly schedule | Y | N | Y | N | N | N | N | watch | Photograph vendors only with consent (references) | Y | Walker slots | Later | KS3 stall kit |
| KS-65 | Yes: hero district | Carpenter Street hero; the calendar has `hungry-ghost-month` and `qiang-gu` events (no runtime consumer). | calendar EVENTS, smoke haze, V5 kit | reuse walkers | no | None (ambient props by date) | Y | N | Y | N | opt | N | N | OK | HIGH sensitivity: ambient only, never interactive, never disruptable by the player | Y | - | Later | A community reviewer |
| KS-66 | Yes: hero district | India Street and Plaza Merdeka are hero places. | calendar, stall kit | reuse standing walkers | no (procedural cart) | Stall kit (shared with KS-64) | Y | N | Y | N | N | N | N | watch | Halal food only on these stalls; no alcohol | Y | Walker slots | Later | KS3 stall kit; Ramadan 2027 dates |
| KS-67 | n/a (no fixed place) | - | Delivery-job labels; KS1 cards | n/a | no | A small text table | N | N | N | N | N | N | N | OK | Mark pork stalls carefully; halal drinks stall in the same shop | After dep. | Economy plan owns job text | Y | KS1 core |
| KS-68 | n/a (no fixed place) | - | KS1 cards, phone messages, toasts | n/a | no | None | N | N | N | N | N | N | N | OK | No caricature or mock accents; short lines; a Sarawak Malay speaker should check every line | Y | - | Y | Native-speaker review |
| KS-69 | Yes: hero district | Waterfront promenade. | Stall pattern, weekend-night queue | reuse standing walkers | no (procedural cart) | Generalised stall behaviour | Y | N | Y | N | N | N | N | watch | Business names in text only | Y | Walker slots; Waterfront chunk | Later | KS3 stall generalisation |
| KS-70 | Yes: hero district | Main Bazaar hero rows. | Shopfront atlas (V9 Main Bazaar), delivery job | reuse standing walkers | no (procedural cart) | None | Y | N | Y | N | N | N | N | OK | Shop names in text only | Y | - | Later | - |
| KS-71 | Yes: hero district | Lantern geometry exists in the V5 kit (src/v5/*); calendar.ts has `red-lanterns` with no runtime consumer. | V5 lanterns, calendar EVENTS | reuse walkers | no | Wire one event to extra lantern strings | Y | N | Y | N | opt | N | N | OK | - | Y | V5 section owner | Y | Lantern instancing cost check |
| KS-72 | n/a (no fixed place) | - | - | n/a | no | - | N | N | N | N | N | N | N | OK | Legal and neighbourhood dispute; pointing at buildings could defame owners | - | - | No | - |
| KS-73 | n/a (no fixed place) | Taxis exist in traffic and as parked vehicles (m7). | TAXI_PAINT in src/life/LifeRender.ts | n/a | no | None | N | Y (paint only) | N | N | N | N | N | OK | No company marks | After dep. | Economy E3 e-hailing touches taxis | Y | Confirm the colours with a photo |
| KS-74 | n/a (no fixed place) | - | - | n/a | no | - | N | N | N | N | N | N | N | OK | A private individual made famous for her looks: no likeness, no reference | - | - | No | - |
| KS-75 | n/a (no fixed place) | - | - | n/a | no | - | N | N | N | N | N | N | N | OK | Rewarding a dangerous, illegal stunt | - | - | No | - |
| KS-76 | Yes: hero district | - | - | n/a | no | - | N | N | N | N | N | N | N | OK | A vulnerable private person: never depict | - | - | No | - |
| KS-77 | Yes: hero district | - | At most an NPC line at the fritter cart about raw pisang tanduk | n/a | no | - | N | N | N | N | N | N | N | OK | Identifiable private tourists: never depict them | - | - | No | - |
| KS-78 | n/a (no fixed place) | - | - | reuse walker frames | no | - | Y | N | N | N | Y | N | N | OK | Could attach a ghost story to a real business | - | - | No | - |
| KS-79 | No (outside) | About 300 m north of the S2 north edge (1.584). | Model kit | n/a | no (procedural Model kit) | Interior would be new | N | N | Y | N | opt | Y (small north growth) | N | OK | Public building | Y | - | Later | North edge to about 1.59 N |

## 4. How the status was assigned

| Status | Rule used |
|---|---|
| READY NOW | Needs only existing models or systems plus the KS1 core (a card, a text line, a paint or an event wire-up). No new model |
| READY WITH ASSETS | Fits the existing patterns (kit model, decal, stall pattern) but needs a new model, texture or text set |
| REQUIRES SYSTEM DEVELOPMENT | Needs the KS2 encounter director, the KS3 stall kit, animated water jets or a new vehicle effect |
| REQUIRES MAP EXPANSION | The place is outside `DATA_BBOX` on this branch (S2-only places count here until the merge) |
| REQUIRES PERMISSION | A living artist's mural, a business brand or a sponsor's designs |
| HISTORICAL MODE | Gone or changed; only honest in a labelled Then & Now mode (a card is allowed now) |
| NOT RECOMMENDED | Insufficient evidence, a real tragedy, a vulnerable or identifiable private person, or a dangerous stunt |

| Status | As primary status | Primary or secondary | Candidates (primary) |
|---|---|---|---|
| READY NOW | 10 | 10 | KS-08, KS-17, KS-23, KS-31, KS-33, KS-36, KS-67, KS-68, KS-71, KS-73 |
| READY WITH ASSETS | 21 | 29 | KS-06, KS-10, KS-20, KS-22, KS-24, KS-30, KS-32, KS-34, KS-40, KS-42, KS-45, KS-46, KS-47, KS-48, KS-49, KS-55, KS-59, KS-63, KS-65, KS-69, KS-70 |
| REQUIRES SYSTEM DEVELOPMENT | 8 | 11 | KS-02, KS-07, KS-29, KS-35, KS-38, KS-60, KS-64, KS-66 |
| REQUIRES MAP EXPANSION | 15 | 15 | KS-01, KS-04, KS-05, KS-09, KS-11, KS-13, KS-14, KS-15, KS-26, KS-27, KS-43, KS-50, KS-51, KS-61, KS-79 |
| REQUIRES PERMISSION | 3 | 11 | KS-28, KS-44, KS-52 |
| HISTORICAL MODE | 10 | 12 | KS-12, KS-16, KS-18, KS-19, KS-25, KS-54, KS-56, KS-57, KS-58, KS-62 |
| NOT RECOMMENDED | 12 | 12 | KS-03, KS-21, KS-37, KS-39, KS-41, KS-53, KS-72, KS-74, KS-75, KS-76, KS-77, KS-78 |

**Note on "READY NOW".** No discovery system exists yet, so "ready now" means ready once the small KS1 core exists
(06 §3). Without that core, only three items can ship with zero new code:

- **KS-71**: wire the existing `red-lanterns` event to the V5 lanterns.
- **KS-73**: taxi paint data.
- **KS-07**: the AWAS sign, as one more prop on the existing terrace builder.

### Notes on the candidates the brief singled out

- **KS-01 / KS-02 / KS-03 costumed heroes.**
  - Walkers can only stand or walk (vertex-animation texture). A waving or dancing performer therefore needs a
    skinned `GlbCharacter` with a Rocketbox `m_wave_*` or `m_dancing_*` clip, retargeted the way the existing clips
    were (05 §3).
  - Use one actor at a time, an original costume, and no child.
  - 3rd Mile is only in the S2 map.
- **KS-04 Matang roundabout.**
  - Detectable today with `RouteGraph.isRoundabout(edge)` plus the swept angle round the `rbi` centroid.
  - But Bulatan Matang is 1.2 km outside the map, and no evidence of "infamy" was found.
- **KS-06 lowered car.**
  - No speed-bump system is needed: a staged vignette (a hump mesh plus one tilted parked-car instance with a
    `setDynamicWall` footprint) is enough.
- **KS-07 crocodile.**
  - The river is a flat y = 0 plane with shader waves, so a swimmer needs no physics: a path inside `inWater`,
    bobbing and yaw.
  - The bronze crocodiles and terrace already exist, so the November 2026 cordon is a sign and tape on existing
    stairs.
- **KS-35 musical fountain.**
  - The show times are already data (`showOn` / `showStarts` in `calendar.ts:105-112`) with no caller.
  - The cost is the jets: transparency on a pixel-bound phone at night.
- **KS-34 penambang.**
  - Moored boats exist (district chunks only).
  - Moving boats belong to economy E9.
