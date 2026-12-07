# Street fix round 3: `signs` (signboard bands on the shop rows)

Flag `signs`, on by default, `?signs=0` for the city as it was. Needs `shoprows` (the lot-by-lot shop rows of street
fix 5); nothing changes without it. Code: `src/world/arch/ShopSigns.ts` (the plan and the lettering, pure),
`src/world/arch/CityAtlas.ts` (three new atlas rows), `src/world/arch/TypedBuilding.ts` (`shopSigns`).

## The gap

Every shop row in the survey (`tools/dev/street-fix/r3-survey-views.json`, 101 cameras) had a clean wall between the
five-foot way and the first-floor windows. In the photographs, on Jalan Satok (west-satok-east-01, -02, west-satok-west-01),
Rock Road (south-rock-02), Penrissen (south-penrissen-01, -04), Song Thian Cheok, Ban Hock and Tabuan in the east, that
wall carries a signboard on nearly every lot. The boards are mostly white, then red, blue and yellow, and they often
stand on the front edge of the canopy. Some lots share one wide board, and some hang a vertical blade sign on the lot line.

## What was built

- **The plan** (`planSigns`, deterministic from the lot's hash, remixed with murmur3's finaliser):
  - About one lot in seventeen has no board.
  - About one in ten shares a wide board with its neighbour.
  - About one in eight has a blade sign on its left lot line.
  - About one three-storey lot in seven has a second, smaller board on the first floor.
  - Paints by weight: white 7, red 4, blue 3, yellow 2, and cream, green, orange and black 1 each.
- **Placement:**
  - Where the five-foot way has a canopy (Medium and High, near chunks), the board stands on the canopy's front edge,
    from just under its soffit to above its roof, the full width of the lot.
  - Elsewhere it sits on the wall 0.24 to 1.12 m over the ground storey's head (1.38 m for a wide board), 7 cm proud.
  - On Medium and High the boards get edges (foot, head, ends).
- **Lettering:** code-drawn into two new atlas rows (`ROW.signA`, `ROW.signB`, eight bands):
  - Strokes and blocks that read as Chinese characters, or as Malay or English words, from the street; never a real
    business name or logo.
  - Bands 0-2 carry light ink for dark boards; bands 3-7 carry dark ink for light boards.
  - The ink glows at night through the atlas's glow map.
- **The ground storey:** with the flag on it takes a third new row (`ROW.shopGroundBare`, a glazed transom with a grille
  instead of the atlas's painted boards). The canopy fascia takes the lot's own paint, shaded, instead of the old
  coloured band.
- **Cost:** boards are quads of the walls mesh, so no new mesh, material, texture or draw call.

The atlas grew from 20 rows to 23, which scales the v of every atlas-mapped wall by 20/23. The two V8.6 hashes of
`tests/unit/v9-arcade.test.ts` were re-pinned for that (with ROWS set back to 20 the old hashes hold).

## Blind verdict

18 shuffled sheets (`tools/dev/street-fix/gen-views.json`: west, south, east and north, including the kampung and
Petra Jaya views as controls), High, `life=0`, judged by a Sonnet subagent that knew neither which side was new nor
what had changed:

| Round | Build | New preferred | Old preferred | Same |
|---|---|---|---|---|
| 1 | boards on the wall only, traffic on | 5 | 3 | 10 |
| 2 | boards on the canopy edge, `life=0` | **11** | **0** | 7 |

- **Round 1** lost on three sheets. One was traffic (a pickup truck in one arm). In the other two the judge preferred
  the old coloured fascia bands to small wall boards with garbled glyphs.
- **Round 2:** the seven "same" are the views without near shop rows (the two kampung lanes, Rock Road's far end,
  Stutong, Satok west, Petra Jaya and its approach).
- **What the judge still finds wrong:**
  - The lettering is nonsense up close.
  - A board of one paint can repeat along a row.
  - Real fascias vary more in size, add logos, banners and hanging boards, and have bilingual lettering.
- After the round, the same red board with the same lettering on five lots in a row at Satok turned out to be a hash
  weakness: neighbouring lots' hashes shared high bits. `planSigns` now remixes the hash; the sheets in `pairs/` show
  the build before that fix.

Before | after | photograph: `pairs/` (High) and `pairs-low/` (Low), one strip per view plus `pairs.jpg`.

Scores (1-5, likeness to the photographs of the shop-row views; mine, from the sheets):

| Preset | Before | After |
|---|---|---|
| High | 2.0 | 2.8 |
| Low | 2.0 | 2.6 |

## Cost

- **Desktop Low** (1024 x 768, `life=0`, `?signs=0` -> default, 18 views): triangles +0.0 to +3.3 %, draw calls
  unchanged (one view -1, which is traffic-free noise).
- **High:** the counts swing by tens of percent between two shots of the same build (streaming and the GTAO pass), so
  they say nothing here.
- **Chunk 0_0** (pinned in `tests/unit/c1-flag.test.ts`): +110 triangles.
- **Phone:** see PROGRESS.md (Round 3).

## Left

- Readable, varied lettering (a bigger glyph set, bilingual pairs).
- Boards of several heights within a row.
- Hanging and banner signs.
- Light boxes at night.
- The terrace rows (`terrace` type) get no boards; they are houses in the photographs.
