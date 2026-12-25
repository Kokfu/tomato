# Kuching 3D: overnight plan, night 3 (life, places, night, feel)

**Run this after night 2** (`PLAN_N2.md`): these features sit on the road network, which night 2 corrects. The rules, budgets,
orchestration and context rule of `PLAN.md` apply, as amended by `PLAN_N2.md` (local commits only, frozen tour cameras, `?flag=0`
switches, +15 % triangles per chunk, a place over the +12 % guide gets LOD first). Image sources: `docs/MAP_SOURCES.md`.
Branch `night/city-realism-3` from the end of night 2; results in `docs/night3/<milestone>/`, report `docs/night3/REPORT.md`.
Baseline: the production build of night 2's last commit, measured in N3-M0 with bench scenarios A, C and E.

## Status

| # | Milestone | Model | Status | Commit | Result |
|---|---|---|---|---|---|
| N3-M0 | Baseline of night 2's end | Sonnet Medium | TODO | | |
| N3-M1 | People where the player looks | Fable High, built by Opus 5.6 | PARTIAL | `4d59ed92` `a1f83a05` `8a042f47` `0c15781e` `efdee742` `be5971f3` `c42ac6ab` (branch `claude/n3-people`, not merged) | `docs/night3/n3-m1/NOTES.md`. `?people`: the same number of walkers where the player sees them, India Street and five-foot ways included (views 01-06 and 13: median 2-9 people, before 0-4; view 03 is thin); `?busyroads`: three or more vehicles in the trunk-road view 89 % of the time on Medium (before 49 %), 33 % on Low; `?jobpeople`: a person at each end of a job, places by mapped category or mapped shop name; the N3-M4 freight failure was a race in the test, fixed. `life` +0.1 to 0.2 ms a frame. 1062 unit. `?takecars`: the 96 parked cars of the hand-built streets can be taken (`docs/night3/n3-m1/PARKED.md`, branch `claude/parked-take`, `86bc5c10` `d0a0fcca` `4dfd37ab` `89c492ed`, not merged). Left: phone run owed |
| N3-M2 | The weakest places | Opus 5.5 (out of order, parallel) | DONE | `f11f151` (branch `night/n3-m2-weak-places`; merged into `perf-south` by the merge session, `docs/south/merge/NOTES.md`) | `?places=1`: Satok halls with shell roofs + 88 weekend stalls + lattice pylons, The Spring frontage, mosque forecourt cleared (3 ML footprints), chunk-border context (flips across a border 24.1 % -> 15.5 %, = inside 15.8 %; 0 in tour), V5 threshold walls; views 08/09/10 = 4.5/4.5/4 (mean 4.2); phone p95 A/C/E -26.5 %/-11.4 %/0 %, ready -1.5 %; worst chunk +9.7 %; parking bays moved after E1 |
| N3-M3 | Night and rain done properly | Fable High, built by Opus 5.5 | PARTIAL | `f6df8a7` (branch `night/n3-m3-night-rain`; merged into `perf-south` by the merge session, `docs/south/merge/NOTES.md`) | `?nightlight=1`: nearest lamps/shops/headlights light walls, people, vehicles (6+2 uniforms, Low 3+1); roof mask keeps rain off arcades, five-foot ways, India St canopy; one wet look (seam fixed), warm tint, streaks on Medium+; river on High, daytime-rain pools fixed. Night set 4.0 (base 3.5), **rain set 3.9** (base 3.3; Satok, view 13). Phone cold p95 A/C/E -24/-24/+1 % (day, noisy), on/off at night in rain -6/+2/+1 %; ready +0.5 %; 339 unit, 10 e2e |
| N3-M4 | Feel: collisions, reactions, a second job | Fable High, built by Opus 5.6 | DONE | `26e2764a` `2f96e483` `b0dcdc9c` `d6549538` (branch `claude/n3-feel`, not merged) | `docs/night3/n3-m4/NOTES.md`. `?dodge`: walkers step aside, run from 30 km/h, look round at the horn; `?kerbbump`: kerbs and drains rock the vehicle, driving and loads bit-identical; `?campull`: camera out of walls, columns, upper floors and the head; upright phone HUD free of overlaps at 375x812 and 360x800. 1030 unit; e2e touch 46/46, desktop 79/82 (2 fail on the base too, 1 freight failure not reproduced, unexplained); +0.03-0.06 ms a frame, draw calls and triangles unchanged. Owed: real phone run |
| N3-M5 | Docs and night-3 report | Sonnet Medium | TODO | | |

## Milestones

### N3-M0: Baseline
- Production build of night 2's end at `C:/Kuching3D-night-builds/n2-final`; three alternating phone pairs (A, C, E); the tour.

### N3-M1: People where the player looks
- Walkers in India Street, the Main Bazaar arcades and the five-foot ways of the hand-built streets. Known cause: shop display boxes
  (`CollisionWorld.frontObstacles`) sit across the arcade walking line, so `clearRun` rejects nearly every run; and India Street is
  a mapped area, not a way, so it gets no route at all. Keep a clear lane and add routes along the India Street spine.
- More traffic on trunk roads: three or more vehicles in frame on the Jalan Tun Abang Haji Openg view, still lower on Low.
- A person waiting at every job pick-up and drop-off, who gets in or takes the parcel. Job labels use the mapped category
  ("a kopitiam", "a bakery", "a guesthouse") instead of one word for all food or all lodging, and a mapped shop name where
  OpenStreetMap or the existing `places/*.json` gives one. Never an invented name.
- The parked cars of the hand-built streets (Jalan China, Carpenter Street, Main Bazaar, Jalan Gambier, India Street) can be taken:
  move them out of the baked meshes into the `src/play/parked.ts` pool as one shared list of spots. **Done** (`takecars`), with each car drawn
  by its street's mesh until it is taken; India Street has none.
- ~~Save the player's walking position too, not only the car (`src/play/save.ts`).~~ **Done in `PLAN_ECONOMY.md` E0**
  (`k3d.save2`, `src/play/save2.ts`, branch `night/economy-1`).
- Walkers step out of the player's car's way, or at least are not driven through.
- **Done when:** tour views 01–06 and 13 show people, the trunk-road view shows traffic, and a job starts and ends with a person.

### N3-M2: The weakest places (Jalan China method, `kuching-district`)
- Satok: the weekend market (stall rows, canopies, the suspension bridge if a licensed photograph exists).
- The Spring: a real frontage and entrance facing the tour camera (view 10 scores 3).
- ~~Parking bays from `amenity=parking`, with parked vehicles; rule-parked cars must not stand on footpaths (seen at Satok).~~
  **Moved to after economy milestone E1** (it changes the parked-vehicle pool, `src/play/parked.ts`); see the decision log.
- City Mosque: two machine-detected Overture footprints stand in front of the entrance as small houses; widen the landmark's
  protection area so its forecourt is clear.
- Building type must not flip at a chunk border: the `kampung`, main-road and river distances look only inside the chunk
  (`src/world/arch/buildingType.ts`); give them a margin from the neighbouring chunks.
- Open shopfronts of the hand-built streets can be walked into (hollow inside): close them with a collision line at the threshold.
- Brand or tenant names (for example at The Spring) only from a licensed photograph or mapped data; otherwise category words.
- **Done when:** views 08, 09 and 10 score at least 4, and no chunk-border flip shows in the tour.

### N3-M3: Night and rain done properly
- Lamp, shop and headlight light falls on walls, people and vehicles, not just the ground (a cheap scheme: a few nearest lights as
  uniforms, or baked light cards; no per-light shadow).
- Rain stops under roofs, arcades, the India Street canopy and five-foot ways (a small top-down roof mask is enough).
- Wet roads pick up lit signs with a cheap warm tint scaled by wetness and night; no planar or screen-space reflection on phones.
- The wet-road look must match where the hand-built Jalan China road meets the city roads (a hard diagonal seam shows in rain);
  check the river shader in daytime rain (reported black) and headlight cones in daylight.
- **Done when:** the night and rain tour sets score at least 4 and the phone budget holds.

### N3-M4: Feel
- Kerbs and drains bump the car, computed from the distance to the road edge (`RoadQuery`), not thousands of collision boxes;
  walkers step aside, run from a speeding car and react to the horn (no gore).
- The third-person camera pulls in instead of clipping into pillars or the player's head.
- Phone HUD: nothing overlaps at 375x812 (speedometer, car prompt, wallet, phone menu, top bar).
- Vehicle damage builds up and costs money to repair. *(done in `PLAN_ECONOMY.md` E2: workshops and the mobile mechanic, E2b)*
- A second job type that uses the vehicle differences: for example, a kapcai food run through the old town's narrow lanes against
  the clock, or a pickup cargo run. *(done in `PLAN_ECONOMY.md` E4: kapcai express, E4a, and pickup cargo, E4b)*
- **Done when:** an e2e test plays the new job on desktop and on the emulated phone.

### N3-M5: Docs and report
- README, LIMITATIONS and ASSETS updated; full e2e in the background; `docs/night3/REPORT.md` like night 1's (before/after against
  night 2's tour, score trend, perf table, known issues, the next night's plan, "open this first").

## Decision log
(one line each: date-time, milestone, decision, reason)
- 2026-11-26 plan: these milestones were night 2's M1-M4; moved to night 3 so they are built on corrected roads. Traffic signals
  moved to night 2 (roads).
- 2026-11-28 N3-M2: ran out of order (before N3-M0 and N3-M1), in parallel with the economy track (E0/E1) and N3-M3, on its own
  branch `night/n3-m2-weak-places` from night 2's end (`1ce6b8e`), baseline `n2-m3-final` (checked identical to a fresh `eb521e8`
  build: 976 files, only the build stamp differs). Flag `places`.
- 2026-11-28 N3-M2: "Parking bays from `amenity=parking`, with parked vehicles" (and the rule-parked cars on Satok's footpaths) moved
  to after economy milestone E1, which changes the parked-vehicle pool (`src/play/parked.ts`). The stalls only add collision boxes, so
  parked-car placement already keeps off them.
- 2026-11-28 N3-M2: the chunk-border margin is data, not runtime lookups: `tools/generate-world/build-context.ts` (new, last step of
  `data:streetscape`) writes each chunk's neighbouring major roads, streets, shoreline and "Kampung" roads within 100 / 40 / 100 /
  170 m (`ChunkData.ctx`, whole metres; +8.2 % raw chunk JSON, +0.91 KiB per chunk on average). Only the chunk files and the manifest hash
  change; no chunk was regenerated and `jobs.json`, the drive graph and the places are untouched. "In a kampung" became a distance
  (160 m to a Kampung road) instead of "anywhere in the chunk", the only way to have no border at all.
- 2026-11-28 N3-M2: the City Mosque's protection is a clear margin of 16 m round its mapped outline for machine-detected footprints
  only (`LANDMARK_CLEAR`), marked in the data (`BuildingData.cl`) because the two houses lie in the next chunk; three are cleared
  (the two in front of the entrance and one 2.7 m from the north-west wall).
- 2026-11-28 N3-M2: Satok's halls and The Spring are chunk landmark models on the shared landmark material (one draw call each, no
  new shader program); the stalls ride in the Satok model, capped at 44 per chunk to keep `-11_1` under the +12 % guide (64 gave +14 %).
- 2026-11-28 N3-M2: of the hand-built shopfronts, only V5 rows N2 (whole lot) and N3 (end lot) could be walked into; Jalan China,
  Carpenter east, Main Bazaar, India Street, Gambier and Padungan were already closed at the threshold. Every lod-0 V5 row now gets
  the shopfront and pier walls the N1-M5 rows had.
- 2026-11-28 N3-M3: built before N3-M0 to N3-M2, in parallel with the economy (E0) and N3-M2, on its own branch
  `night/n3-m3-night-rain` from night 2's end (`1ce6b8e`); measured against `C:/Kuching3D-night-builds/n2-m3-final` (night 2's
  last code, `eb521e8`), not an N3-M0 baseline, which did not exist yet. Phone pairs A, C, E as N3-M0 prescribes.
- 2026-11-28 N3-M3: light on walls by a few nearest lights as uniforms (6 + 2 headlights; Low 3 + 1), not baked light cards:
  it also lights people and moving vehicles, compiles nothing at nightfall and costs nothing by day (every slot empty).
- 2026-11-28 N3-M3: shop light comes from the shopfront line of every shophouse-row unit (one in four closed, by building id),
  not from mapped shops: lit interiors are drawn on every row already, and no shop name or position is invented.
- 2026-11-28 N3-M3: the roof mask is a depth pass from above, drawn only while wet and every few metres of camera movement,
  instead of tagging covered floors in the builders: it covers every roof, arcade, awning, canopy and bridge with no data change.
- 2026-11-28 N3-M3: lamp pools and headlight patches follow the darkness of the hour, not rain's "lamps on": in daytime rain
  they were beige shapes. Signs, windows and lamp heads still light up under a storm sky.
- 2026-11-28 N3-M3: the river black on High was the ambient-occlusion pass reading a mesh without normals (any weather, not
  rain); fixed with up-normals on the water mesh.
- 2026-11-28 N3-M3: hard terrain (forecourts, brick, earth) shines wet like a road, a little less: Satok's forecourt was the
  weakest rain view. Status PARTIAL: the night set reaches 4.0, the rain set 3.9 (Satok's empty forecourt and view 13's camera,
  which sees trees, not the river); the rest of "Done when" (the phone budget) holds.
- 2026-12-24 N3-M4: the kerb ride is an offset on the drawn body, not a force: ordinary driving over a kerb can then never count as
  a crash or cost a load. Columns and upper floors hold off the camera only (read from the chunk data), so nobody's walk changes.
- 2026-12-24 N3-M4: vehicle damage and the second job were already done in the economy (E2, E4); N3-M1 stays for later.
- 2026-12-24 N3-M1: the number of walkers and vehicles stays as it was; they are placed where the player looks. More of them would have cost
  the phone, and most of the old ones stood behind walls or the camera. The people at a job are only seen: no rule, time or pay knows them.
- 2026-12-24 N3-M1: a regular's contract keeps to the category ("a bakery"): the game does not say of a real business that it hired or
  dismissed anyone. Status PARTIAL: the parked cars of the hand-built streets are in street files that others were changing.
- 2026-12-25 N3-M1: a street's parked car stays in that street's mesh until the player takes it, instead of moving into the pool: the pool
  draws 6 to 16 vehicles of other models, so most of the 96 cars would have gone. The list of spots is shared, as planned. On Jalan Main
  Bazaar the traffic now keeps clear of the parked row, which it used to drive through.
