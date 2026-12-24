# Street fix rounds 3 and 4: `verges` (grass verges with hedges): OFF by default

## Round 4, second try (2026-12-24): still off

**Blind verdict (17 sheets, High, Sonnet judge, `round4/`): on 8, off 7, same 2.** That total hides two different things:

| Part of the sheets | Verges on | Off | Same |
|---|---|---|---|
| Grass, 12 views drawn by a seeded lot (`tools/dev/street-fix/verge-sample.mts`) | 3 | **7** | 2 |
| Grass, 2 old views whose photograph shows grass (Petra Jaya) | **2** | 0 | 0 |
| The railing, 3 views (Song Thian Cheok, Ban Hock) | **3** | 0 | 0 |

- **Grass and hedges lost the fair draw, so `verges` stays off.** The judge read the hedges as "a smooth green sausage" and liked
  the footpath's detail, though it also wrote that a footpath in open country "looks placed".
- **The railing became its own flag, `railings`,** and was judged again on fresh views (`railings/NOTES.md`).

What changed since round 3 (`?verges=1`): the grass is painted into the terrain (High only) instead of a flat strip; the
hedges are rounded and swept, on about a third of the roads; the town test reads the street (a town building within 38 m on either side,
no more than 60 m along), so shop streets keep the footpath. About 31 % of the main roads' sides get a verge.

What a third try would need: hedges with leaves (the `leaves` cards), something on the grass (trees, a drain, signs), and photographs of
the drawn roads, because without one the judge rewards detail.

---

# Round 3

Flag `verges`, **off by default**; `?verges=1` turns it on. The blind judge did not prefer it, so it is left off, as
the brief says. Code: `src/world/StreetEdges.ts` (`LAYOUT_GRASS`, `hedges`, `shrubs`) and `src/world/roadside.ts`
(`townAt`).

## The gap

- Outside the old town, nearly every road view in the survey has the generator's wide grey footpath and open drain.
- In the south and the north (south-rock-05, south-stutong-01, west-haji-taha-03, the Petra Jaya approach), many main
  roads have a kerb, then grass, often a clipped hedge or shrubs, and no paving.

## What was built

- **The verge:** on tertiary and larger roads outside the districts, where nothing stands within 4.5, 8 and 12 m
  behind the kerb, the kerb is followed by a grass verge of 2.4 to 2.55 m. Half the roads also get a clipped hedge in
  pieces; the other half get a shrub now and then (none on Low).
- **Town streets keep the footpath:** a shop row, office block, mall, colonial building or warehouse within 30 m.
  This rule was added after round 1.
- **Collision:** the verge stays walkable; nothing is added to collision.

## Blind verdict

18 shuffled sheets, High, `life=0`, Sonnet judge:

| Round | Build | Verges preferred | Footpath preferred | Same |
|---|---|---|---|---|
| 1 | first version | 7 | 5 | 6 |
| 2 | town streets keep the footpath, softer hedges, duller grass | 3 | 8 | 7 |

- **Round 1:** verges won where the photo shows grass (Satok west, Haji Taha, Tabuan, the Petra Jaya approach, Rock
  Road's far end, Penrissen 04, Petra 02). They lost on the east town streets (Song Thian Cheok 01 and 06, Ban Hock),
  where a railed footpath runs, and on two shop-row views.
- **Round 2:** the judge found the hedges crude blocks and the flat grass strip a painted slab, and preferred the
  footpath even on some views whose photo shows grass. The east town streets still lost: their shop rows stand more
  than 30 m from parts of the kerb.

Contact sheets (before | after | photograph): `pairs/pairs.jpg` (High), `pairs-low/pairs.jpg` (Low).

## What it would need

- Grass that is not a flat strip: the terrain's own grass texture at the verge (a ground-texture stroke in
  `TerrainBuilder.ts`, like the laterite edge of `kampung`), not a vertex-coloured strip.
- Hedges that are not boxes: a rounded or leaf-carded hedge (the `leaves` technique).
- A railing on the footpath of the east town streets (Song Thian Cheok, Ban Hock), which the photographs show and which
  is the actual gap there.
- A town test that reads the street, not the nearest building (shop rows along the road's own length).

## Cost

- **Chunk 0_0** with `?verges=1`: -962 triangles (a footpath, drain and covers replaced by grass).
