# Street fix round 3: `kampung` (kampung lanes): ON by default after a second try

Flag `kampung`, **on by default** since the second try (below); `?kampung=0` gives the old lanes. The first try lost
blind (0 to 3) and was left off; the second won 6 to 0.
Code: `src/world/roadside.ts` (the lane and house tests, the paints), `RoadBuilder.ts` (no street edges on a kampung
lane), `TerrainBuilder.ts` (no concrete apron, a dusty edge), `BuildingBuilder.ts` / `arch/TypedBuilding.ts` (paints).

## The gap

The lanes of the north-bank kampungs (north-kampung-lorong-merdeka-01 to -05, -10) differ from the generator's version:

| | Photographs | Generator |
|---|---|---|
| Lane edge | worn tarmac meeting the ground, a strip of concrete at most, an open drain only here and there | the town's kerb, small drain and concrete apron |
| Houses | lilac, pink, teal, yellow, green and timber | grey-green |

## What was built

- **Which lane is a kampung lane** (inferred). The map names no kampung near Lorong Merdeka, and its houses stand in a
  regular grid, so neither a name nor the house angles can be used. A residential or service lane counts when most of
  its vertices pass all of these tests:
  - within 35 m there are at least four small houses (typed kampung, or a house or terrace under 260 m²), making up
    three in four of the buildings there;
  - no town building stands within 30 m;
  - the mapped water's edge is within 150 m (the kampungs line the river and its creeks).
- **Coverage:** 385 of 18,809 residential and service lanes, in 82 chunks. Lorong Merdeka 11 and Lorong Sungai Bedil 2
  pass; no lane of the old town does (`tests/unit/streetfix-roadside.test.ts`).
- **On such a lane:**
  - no kerb, footpath or drain;
  - no concrete apron in the ground texture, but a laterite edge 0.7 m wide;
  - small houses beside it are painted from a brighter list.

## Blind verdict

One round, 18 shuffled sheets, High, `life=0`, Sonnet judge (shot from a build where `verges` was still on in both
arms): new **0**, old **3**, same 15, counting the two kampung views and the noise elsewhere.

- **p5-kampung-01** and **kampung-lorong-merdeka-05** went to the old build, with low confidence.
  - The judge found the laterite edge an orange stain and preferred the drain and concrete apron as tidier.
  - It also said the new house colours were closer to the photographs' vivid houses.
- **The other differences** (rock-02, the Petra Jaya approach; and Petra 02 and Zaidi the other way) are kerb shading
  noise between two shots. `kampung` does not touch those roads.

Sheets: `pairs/` and `pairs-low/` (the two kampung views and `pairs.jpg`).

## Next try (as planned after the first round; done in the second try below)

- Keep the paints.
- Drop the laterite stroke.
- Keep a narrow concrete edge strip (the photographs show one), without the kerb and the drain.
- Judge again on more kampung views: north-kampung-lorong-merdeka-01 to -04 and -10 have no game camera yet.

## Cost

- **Desktop Low** (18 views): triangles -4.4 to 0 % (no kerbs or drains on the kampung lanes), draw calls unchanged.
- **Chunk 0_0:** 0.

## Second try (second session, 2026-12-07)

What changed (the paints and the lane test are as before):

- **No laterite stroke**: the orange fringe the judge read as a stain is gone (`TerrainBuilder.ts`).
- **A narrow concrete edge**, about 0.4 m a side, painted in the ground texture where the town's lanes have their wide
  apron (north-kampung-lorong-merdeka-01, -02 show a pale concrete strip, then grass).
- **Yellow bar groups** (`StreetEdges.ts` `kampungBars`, in the chunk's `marks` buffer): five bars 0.35 m wide, 1.2 m
  apart, across one half of the lane, the half alternating, a group every 35 to 55 m by the lane's hash; none on a
  lane under 30 m (north-kampung-lorong-merdeka-02, -05 show such groups). Two triangles a bar.
- **A lighter lane surface**: the kampung lane's vertex colour times 1.3 (the photographs' worn chip seal is paler than
  the town's asphalt).

Cameras: `tools/dev/street-fix/kampung-views.json` (photos -01 to -05 and -10, from the 101-camera survey, plus
satok-east-02 and rock-02 as controls), photos in `kampung-photo-map.json`.

Sheets: `pairs-2/` (High) and `pairs-2-low/` (Low), before = `?kampung=0`, after = `?kampung=1`, same frozen build.

**Blind verdict** (Sonnet judge, 8 sheets, sides shuffled with seed 917, key `blind-key-2.json`, verdict
`verdict-blind-2.md`): **new 6, old 0, same 2** (the two controls). The judge: the new lanes have the photographs'
painted houses and an unkerbed edge with grass to the lane; the yellow bars match. Still wrong: the lane is a smooth
uniform grey (no patches, stains or cracks), the lanes are empty (no parked cars, motorbikes, bins, fences, plants,
wires or poles), the houses are plain boxes without verandas or carports, the grass too clean.

Scores (mine, High, 1-5): kampung views 2 -> 3 (the kerbed town lane with dull houses becomes a lane with painted
houses, grass to the edge and the bar groups; still too clean and empty); controls 3 -> 3, unchanged.

**Cost** (desktop Low, triangles drawn; draw calls unchanged): kampung views -1.6 % to -3.5 % (no kerbs and drains;
the bars add 10 triangles a group), the controls 0. Chunk 0_0 (the c1-flag pin): 0 (no kampung lane there).

**Left** (from the judge and the photographs): patched and stained lane surface, timber poles and overhead wires, fences
and gates at the lane, verandas, carports and steps on the houses, potted plants; parked cars on the verges are the
play code's (`src/play/`).

**Phone** (`?kampung=0` against the default, Low, full resolution; `../perf-phone-18/` order on, off, off, on and
`../perf-phone-18b/` the reverse): render time per frame on the routes is the same in both arms (route E 6.25 against
6.20 ms in the first run). Route E's p95 reads higher with kampung on in both runs (+2.2 and +3.4 ms), with the same
triangles and draw calls in matched arms; the difference follows the count of frames over 50 ms, which are phone-side
("other" time, not render or chunk builds) and drifted through the sitting. The second run is weaker evidence: the phone
had restarted before it and its first arm ran in a different state (153 draw calls against 227 in the other three).
Then: not settled: no render cost measured, but a clean re-run on a rested phone is owed before calling it free.

**Re-run, settled: no measurable change** (`../perf-phone-18c/`, 2026-12-08 14:20 to 15:30, build of 6e861268, six
arms on, off, off, on, on, off, every arm checked in portrait, css 360 x 700, before it started and from its page size
after). p95 on against off (three arms each): A 36.1 / 35.6 (+0.5), C 33.2 / 33.2 (+0.0), E 22.3 / 22.5 (-0.2), F 20.9 /
20.8 (+0.0), mean of routes +0.1 ms; medians equal; on route E 153 to 154 draw calls, 596 to 600 thousand triangles and
6.07 to 6.28 ms render per frame in every arm. The earlier +2.2 and +3.4 on E were the phone, not the flag: 18b mixed
landscape and portrait arms (the "different state" above was the orientation), and E's p95 drifted between 22 and 30 ms
on its own in the all-portrait benches of that night.
