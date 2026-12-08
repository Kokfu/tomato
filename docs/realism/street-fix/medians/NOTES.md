# Street fix round 3: `medians` (planted medians, rumble bars)

Flag `medians`, on by default, `?medians=0` for the city as it was. Code: `src/world/StreetEdges.ts`
(`plantedMedian`, the rumble bars in `stopLine`).

## The gap

- The generator drew the side of a dual carriageway that faces the other half as a black-and-white kerb with a paved
  strip behind it.
- In the photographs (south-stutong-01, south-penrissen-08, the Petra Jaya approach, Jalan Song Thian Cheok) that strip
  is grass, often with a clipped hedge, shrubs or palms.
- Main roads paint yellow rumble bars across the lane before a junction (south-penrissen-08,
  north-kampung-lorong-merdeka-05), and the generator had none.

## What was built

- **Planted median:** where the gap to the other carriageway is at least 1.2 m. Every 2 m along the run the gap is
  probed, and the median is drawn to its middle from both sides:
  - a painted kerb (black blocks on white, not on Low);
  - grass;
  - a clipped hedge, 0.72 m tall, in pieces with gaps, where the half-width is 1.6 m or more;
  - mixed planting (round shrubs, bushy palms, cordylines) where it is 2.4 m or more.
- **Rumble bars:** on trunk, primary and secondary approaches 34 m or longer, seven yellow bars 0.3 m wide and 1.2 m
  apart, from 12 m before the stop line, in the chunk's `marks` buffer.
- **Hedges:** shared with `verges`. Each piece has a body, a bevel all round and a lighter, sunlit top, with its colour
  varied per piece.
- **Cost:** everything is vertex-coloured quads of the structure mesh or road paint, so no new mesh, material or draw
  call.

## Blind verdict

18 shuffled sheets (`tools/dev/street-fix/gen-views.json`), High, `life=0`, Sonnet judge:

| Round | Build | New preferred | Old preferred | Same |
|---|---|---|---|---|
| 1 | dark hedges, no rumble bars | 2 | 0 | 16 |
| 2 | softer hedges, rumble bars | 2 | 1 | 15 |

- **Preferred:** where a median is in frame (Stutong, Penrissen, the Petra Jaya approach) the planted median wins.
- **The one loss** (Rock Road's far end) was the kerb blocks, which read better in the old build at that distance.
- **Few views contain a median**, so most sheets are the same.
- **What the judge still wants:**
  - chunkier striped kerbs;
  - potted plants, topiary and palms in the median;
  - softer, uneven hedges.

Before | after | photograph: `pairs/` (High), `pairs-low/` (Low).

Scores (1-5, the median views; mine): High 2.0 -> 2.6, Low 2.0 -> 2.4.

## Cost

- **Desktop Low** (18 views, `?medians=0` -> default): triangles +0.0 to +0.2 %, draw calls unchanged.
- **Chunk 0_0:** +293 triangles (`tests/unit/c1-flag.test.ts`).
- **Phone:** see PROGRESS.md.

## Left

- The kerb of a raised median (taller, with a chunkier stripe).
- Palms in a regular row where the photographs show one: only the Petra Jaya rows have them (`royalPalms.ts`).
- Fences on some medians.
