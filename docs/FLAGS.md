# Feature flags (N1-M1)

Flags are URL query parameters read once from `location.search` by `src/flags.ts`.
Since N1-M1 the merged features (and since N1-M5 the hero places) are **on by default** in a browser; `?name=0` turns one off (the previous accepted build).

| Flag | Feature | Off with |
|---|---|---|
| `v9` | Main Bazaar arcade (V9) and the sign fix | `?v9=0` |
| `ux1` | Controls quick guide | `?ux1=0` |
| `c1` | Upper China Street corner | `?c1=0` |
| `char` | Six-character picker (first launch shows the picker; "Change character" in the pause menu) | `?char=0` |
| `m5` | N1-M5 hero places: Kuching Waterfront promenade kit (paved walk, ring railing, festoon lights, palms, kapcai, Square Tower forecourt) the rest of Carpenter Street (Jalan China to Jalan Bishopgate), India Street (rows on both sides, canopy, diamond paving, stalls, mapped shop names) Jalan Gambier's parked cars, the Square Tower and Old Courthouse clock tower in their photographed forms, the Plaza Merdeka entrance, and Jalan Padungan (the Cat Column, the Great Cat, the open Chinatown gate, strong paint and fascia boards on the rows), the Kuching City Mosque with its cemetery, and the floating mosque in its photographed form | `?m5=0` |
| `life` | N1-M6 ambient traffic (cars and kapcai on the mapped carriageways) and walkers on footpaths and five-foot ways | `?life=0` |
| `m7` | N1-M7 play loop: parked vehicles to take (car, kapcai, taxi, pickup), delivery and taxi jobs from the phone, the wallet, collisions with the traffic, the horn, saved progress. Needs `life` for the parked vehicles (they are drawn with the traffic) | `?m7=0` |
| `roads` | N2-M2 true Kuching roads: kerbed roundabout central islands with grass and palms, splitter islands, give-way lines, kerbed grass/tree/lamp dual-carriageway medians with crossover gaps, `lanes` x 3.3 m and retuned Kuching widths, filleted junction corners, slip-lane gores, underground tunnel portals, and Satok suspension cables | `?roads=0` |
| `signals` | N2-M3 working traffic lights and road rules: per-approach signal poles (plus mast arms on wide roads), R/A/G heads on the clock the traffic obeys (one cycle per junction, main corridor and crossing road as two phases) with night glow, roundabout give-way, keep-left on 6.2 m+ one-way roads, and more ambient traffic on the larger roads. `?signals=0` is night 1's static poles and traffic rules | `?signals=0` |
| `inferredSignals` | N2-M3 inferred traffic lights at major unsignalled main-road crossroads from the audit (`docs/LIMITATIONS.md`); when `0`, only OpenStreetMap-mapped `highway=traffic_signals` junctions get signal poles and signal control | `?inferredSignals=0` |
| `lowmat` | P2 (PLAN_SOUTH.md) Low preset only: the V5 old-town section (Carpenter Street, Jalan China and its three landmark models) is drawn with Lambert twins of its PBR materials. Each twin runs the same shader patch (procedural plaster, tiles, timber, night windows, wet sheen), with Lambert light and a cheap analytic sky reflection and sun glint instead of GGX and the environment map. Medium and High are unchanged. Read by `src/v5/lowTier.ts` | `?lowmat=0` |
| `lowmerge` | P2, Low only: the three V5 landmark models' meshes are merged into the street's own mesh of the same material (about 30 fewer draw calls when they are in view). Read by `src/v5/lowTier.ts` | `?lowmerge=0` |
| `lowwires` | P2, Low only: the V5 overhead cables (18 mm tubes, sub-pixel on a phone) are drawn as one-pixel lines. Read by `src/v5/lowTier.ts` | `?lowwires=0` |
| `lowsort` | P2, Low only, **off by default**: opaque draws nearest first. Measured slower on the phone (more shader switches); kept to measure again. Read by `src/v5/lowTier.ts` | `?lowsort=1` |
| `skylast` | P2, every preset: the sky dome is drawn after the opaque surfaces instead of first, so its cloud shader runs only where sky is seen. Same picture. Read by `src/world/lighterFrames.ts` | `?skylast=0` |
| `lifecull` | P2, every preset: traffic, walkers and parked vehicles outside the last frame's view (by more than 5 m, 26 m at night for the headlight beams) are left out of the instanced draws, which drew every one of them in every view. Read by `src/life/LifeRender.ts` | `?lifecull=0` |
| `adapt` | P3 (PLAN_SOUTH.md), every preset: quality that adapts by itself. While the mean frame time over 3 s is above 22.5 ms the render scale steps down, 5 % at a time, never below 0.75 of the preset's pixel ratio (Low: 1.25, floor 0.9375); at the floor, if still over, the streets fill up to 65 % of the vehicles and walkers (none vanishes). It comes back, in reverse order, after 9 s or more under 18.5 ms. A display capped at 30 Hz, or a device not limited by pixels, gets its resolution back. Geography and collision never change. `?adapt=0` (or unticking "Adaptive quality" in Settings, which is saved) keeps the chosen preset as it is; `?adapt=1` forces it on. **Off by default in an automated browser** (`navigator.webdriver`), so tests, screenshots and benchmarks are repeatable. Not in `src/flags.ts`: read by `src/ui/AdaptiveQuality.ts` | `?adapt=0` |
| `lowcar` | P3, Low only: the player's car (every drivable kind) is drawn merged per moving part (body, each wheel, the kapcai's rider) with one Lambert material that keeps each part's colour, paint, damage tint, roughness and metalness, with an analytic sky reflection and sun glint instead of GGX and the environment map. About 7 fewer draw calls. Medium and High are unchanged. Read by `src/vehicle/lowCar.ts` | `?lowcar=0` |
| `worker` | P1 (PLAN_SOUTH.md) chunk building off the main thread: a Web Worker builds the terrain, roads, street edges, shore, buildings, hero districts, trees, street furniture and dressing of each chunk and hands over typed arrays; the main thread adds landmark models and labels, then uploads the new buffers a slice (about 1 MB) per frame before the chunk is shown. `?worker=0` is the P0 game (chunks built on the main thread in time-budgeted slices, uploaded in one frame). Not in `src/flags.ts`: read by `src/world/worker/ChunkWorkerClient.ts`; off where `Worker` or `OffscreenCanvas` is missing | `?worker=0` |
| `icons` | Kuching icons Q1-Q3 (`reports/Kuching history and local icons.md`, notes in `docs/night2/icons/NOTES.md`): the pair of bronze crocodiles on the waterfront by OSM node 12778741083 with water jets during the Darul Hana fountain show (20:30, 21:30, and 22:30 on Friday and Saturday, 15 min each); the banana fritter cart moved to OSM node 6169950885 without the invented umbrella, open 13:00-15:00 (wok, tray of fritters, a vendor and a queue of standing walkers) and covered outside those hours and in heavy rain; the Great Cat's electric-blue eyes and its festival outfit by date | `?icons=0` |

- N1-M6 (not flags, but address parameters): `?time=auto|day|evening|night` or `?time=<hour 0..24>` and
  `?rain=auto|off|on` set the time of day and the rain at start-up; they win over the saved settings
  (`localStorage['k3d.time']`, `['k3d.rain']`). Without either, the day passes and it rains now and then, except in
  an automated browser (`navigator.webdriver`), which starts on a frozen dry day at 09:40 so that tests, screenshots
  and benchmarks are repeatable.
- Icons (not flags, but address parameters): `?date=YYYY-MM-DD` sets the game's date (default: today in Kuching, UTC+8;
  an automated browser uses 2026-11-28, no festival); `?catOutfit=cny|raya|gawai|deepavali|christmas|none` forces the
  Great Cat's outfit whatever the date.
- Any value other than `0` (or no value) means on. `?char=<id>` is still a developer link for one character.
- Without a `location` (node unit tests, tools) every flag is off, so the data tables stay at their V8.6 values.
- `?lab=1` is kept as an alias and changes nothing now.
- Tests and tools that must not meet the picker seed `localStorage['k3d.character'] = 'man'`.
- P2 diagnostics (not flags): `?lowsurf=0` flattens the Low twins' procedural surface detail, only to measure what it costs.
- P3 diagnostic (not a flag): `?adaptforce=<scale step 0..5>,<detail step 0..1>` holds those adaptive-quality steps and adapts nothing, to measure what each step costs and how it looks.
