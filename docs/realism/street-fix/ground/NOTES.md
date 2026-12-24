# The ground: grass edges, muddy smears, flat medians (`groundfix`, 2026-12-24)

On by default; `?groundfix=0` is the old ground. **Blind verdict: new 7, old 1, same 6** (`BLIND-VERDICT.md`). Shading only:
no triangle, draw call or data change. Code: `src/world/Materials.ts` (`DETAIL.ground2`, `DETAIL.concrete2`).

## The gap

- **Muddy smears.** The ground's texture is painted at 0.5 m a texel (1 m on Low), so where grass meets paving, or the
  laterite fringe beside a road, two or three texels blend. The old shader read that blend as red earth and drew it as a mustard
  smear: at the airport, at The Spring (tour view 16), and at most kerb ends in the south.
- **Flat medians.** The grass of medians, islands and kerbed verges is not terrain but road-layer mesh in one flat green, which
  is most of what the southern dual carriageways show.

## What changed

- **Terrain (`ground2`):** the blend is resolved into grass or paving along a narrow ragged line, each side in its own
  surface's colour, with a dark foot to the grass. Grass washed with laterite counts as worn grass, not earth. Lawns get soft dry and light
  stretches. It costs no extra texture read.
- **Medians and islands (`concrete2`):** the green of the lowest road layer gets the terrain's grass photograph and the same
  stretches. Up to two extra reads of a texture already loaded (one on Low), only on those pixels.

## Limits

- The one lost sheet (airport verge): some worn patches looked believable, and they are gone.
- The new edge can look a little too regular on open grass (the airfield).
- Six of the 14 views look the same with or without it: there the frame is mostly road.
- Judged on desktop High only. I looked at Low and phone-size pictures myself (`low.jpg`, `phone-high.jpg`): the same gain, nothing
  broken. The real phone has not run it: **phone run owed**.
