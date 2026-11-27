# N3-M2 notes: the weakest places

Run out of order, in parallel with the economy track and N3-M3, on `night/n3-m2-weak-places` (from `1ce6b8e`, night 2's end).
Flag `places` (`?places=0` = night 2). Places in detail: `satok.md`, `the-spring.md`. Shots and scores: `CRITIQUE.md`.

**What a player sees**
- **Satok (view 09):** Medan Niaga Satok's halls are low white market blocks with orange piers under pointed shell roofs (grey,
  one red), not an eight-storey glass block. 88 weekend-market stalls (white and blue canopies, tables, crates) stand in rows on
  the market's mapped car parks; they block walkers. The board "MEDAN NIAGA SATOK" hangs on the wet market. The suspension
  bridge's pylons are lattice towers on white bases. All from licensed Commons photographs (`satok.md`).
- **The Spring (view 10):** the camera now faces a frontage: glazed ground floor under a deep white canopy with "THE Spring" on
  its fascia, an entrance portal, a Toys"R"Us board, panel cladding with ribbon windows, planters and a paved path to the road.
- **City Mosque (view 08):** the two machine-detected "houses" in front of the entrance (and a third against the north-west wall)
  are gone; the lawn runs to the entrance canopy, and graves keep off the cleared ground.
- **Chunk borders:** building types no longer change at a chunk line (see below).
- **Shopfronts:** the open shopfront of Carpenter Street row N2 (and N3's end lot) can no longer be walked into.

**Changed**
- `tools/generate-world/build-context.ts` (new, last step of `npm run data:streetscape`): writes `ChunkData.ctx` (the neighbouring
  chunks' major roads, streets, shoreline and "Kampung" roads within 100 / 40 / 100 / 170 m, whole metres) and `BuildingData.cl`
  (machine-detected footprints within 16 m of the City Mosque). Rewrote all 513 chunk files and the manifest hash
  (`61a328ad3a` -> `b439ee3b76`; a second run gives the same hash); nothing was regenerated, so `jobs.json`, the drive graph and the places are unchanged.
- `src/world/arch/buildingType.ts`: with `places`, distances include `ctx`; "in a kampung" = within 160 m of a Kampung road.
- `src/world/district/places3.ts` (flag, load patch), `satok.ts`, `theSpring.ts` (pure layout); `src/world/landmarks/satokMarket.ts`,
  `theSpring.ts` (models), registered in `landmarks/index.ts`; `ChunkManager.ts` (load patch), `CollisionWorld.ts` (stall boxes),
  `RoadBuilder.ts` (lattice pylons), `PlaceIndex.ts` + `Labels.ts` (signs, two board styles), `mosqueGraves.ts` (keep-clear zones),
  `src/v5/V5Scene.ts` (threshold walls on every hand-built row), `types.ts`, `src/flags.ts` (one flag).
- Tools: `tools/dev/type-flips.ts` (flip rates, `--tour`), `tools/dev/shopfront-probe.mts` (walk-in test), `tools/dev/n3-m2-views.json`;
  `tools/dev/shots.ts` now keeps an `=` inside `--url` (a `?flag=0` URL used to lose its `=0`, so the flag stayed on: any earlier
  "before" shot taken through `shots.ts --url=...?x=0` was really an "after" shot); `playwright.config.ts` reads `PUBLIC_PORT`.
- Docs: `FLAGS.md`, `LIMITATIONS.md`, `public/reference/manifest.json` (4 Commons photographs under `consulted`).
- Tests: `tests/unit/n3-m2-places.test.ts` (new, 9 tests), `flags.test.ts`.

**Checks**
- Unit 341/341. e2e 24/24 (`e2e.txt`: landmarks, m5-mosques, m5-carpenter, district, gameplay, shader-prep) and production 2/2
  (`e2e-production.txt`). Typecheck clean. Baseline `n2-m3-final` checked identical to a fresh `eb521e8` build (976 files).
- Border flips (`type-flips.json`): near-identical neighbours across a border differed in 24.1 % of 1,372 pairs (14.7 % inside a
  chunk); with the context 15.5 % (15.8 % inside). 902 of 29,059 untagged footprints change type. In the 14 tour views: 0 / 0.
- Walk-in probe (`shopfront-probe.txt`): N2 3/3 and N3 1 walkable before, 0 after; the 3 remaining walk-ins are mapped passages.

| Budget (vs `n2-m3-final`) | n2-m3-final | n3-m2 | Delta / limit |
|---|---|---|---|
| Phone cold p95 A, median of 3 pairs | 24.5 ms | 18.0 ms | -26.5 % / +15 % |
| Phone cold p95 C | 20.1 ms | 17.8 ms | -11.4 % / +15 % |
| Phone cold p95 E | 17.8 ms | 17.8 ms | 0 % / +15 % |
| Frames > 200 ms (A / C / E, 3 runs) | 1,0,0 / 15,1,0 / 34,0,0 | 1,0,0 / 6,0,0 / 1,0,0 | pair 1 noisy for both |
| Ready, median of 3 (`load-probe.txt`) | 2827 ms | 2785 ms | -1.5 % / +20 % |
| Shader programs at ready / after pan | 80 / 82 | 80 / 82 | 0 new |
| Triangles, worst place chunk | `-11_1` 14,574 | 15,982 | +9.7 % / +12 % guide |
| Chunk JSON, average (raw / gzip) | 11.15 / 3.86 KiB | 12.06 / 4.27 KiB | +8.2 % / +10.6 % (about +15 % vs `n1-final`; limit +35 %) |
| First-visit download | — | app 2.15 MB, data 0.59 MB | targets 3 MB / 2.5 MB |

The bench routes (A, C round Jalan China; E the central loop) do not pass Satok or The Spring; the deltas above are machine noise
around a change that does not touch them (pair 1 ran on a busy machine, pairs 2-3 sit at the ~17.7 ms floor).

**Known issues**
- Seen from the side, the shells read as tall pitched roofs; goods are flat boxes; the stalls stand every day.
- A generic roadside tree stands in The Spring's forecourt in front of the doors; the glazing is one flat tone.
- The third cleared mosque footprint may be a real annex (no photograph of that side).
- The 160 m kampung distance moves 808 footprints between `house` and `kampung` away from any border too.
- No `?places=0` shots are in this folder: the ones taken were wrong (the `shots.ts` bug above) and the bench lock was busy when
  they could have been retaken. The before frames are N2-M3's tour (`docs/night2/m3/`), taken on the same baseline build.

**Cut / moved:** parking bays from `amenity=parking` with parked vehicles, and the rule-parked cars on Satok's footpaths, moved to
after economy milestone E1 (it changes `src/play/parked.ts`). The bridge's 1 m hanger spacing was not modelled.
