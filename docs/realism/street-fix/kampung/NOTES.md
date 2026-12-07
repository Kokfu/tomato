# Street fix round 3: `kampung` (kampung lanes): OFF by default

Flag `kampung`, **off by default**; `?kampung=1` turns it on. The blind judge did not prefer it, so it is left off.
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

## Next try (not done)

- Keep the paints.
- Drop the laterite stroke.
- Keep a narrow concrete edge strip (the photographs show one), without the kerb and the drain.
- Judge again on more kampung views: north-kampung-lorong-merdeka-01 to -04 and -10 have no game camera yet.

## Cost

- **Desktop Low** (18 views): triangles -4.4 to 0 % (no kerbs or drains on the kampung lanes), draw calls unchanged.
- **Chunk 0_0:** 0.
