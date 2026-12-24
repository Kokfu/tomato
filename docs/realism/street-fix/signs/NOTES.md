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


# Round 4: `signs2` (the second pass)

Flag `signs2`, on by default, `?signs2=0` for round 3's signs. Needs `signs` and `shoprows`. Code:
`src/world/arch/ShopSigns2.ts` (plan and lettering, pure), `src/world/arch/ShopSigns2Mesh.ts` (the quads), the sign
rows of `src/world/arch/CityAtlas.ts`, the night light in `src/world/Materials.ts`.

## What was built

- **Lettering:** real type at twice the height. Each board is put together from cells side by side: 14 names, 8 marks,
  4 blade signs, 2 mall names. The words are trades in Malay, English and Chinese ("KEDAI KOPI", "HARDWARE",
  "FOTOSTAT"). A phone without a Chinese font gets the Latin arrangement instead of empty boxes.
- **Board heights:** six heights from 0.78 to 1.42 m within a row, 1.45 m on a two-lot board; one board in five is
  narrower than its lot. About one lot in seventeen has none.
- **Blade signs:** a tall one or a small box sign on about one lot line in five.
- **Upper boards:** on about three lots in ten of a three-storey row, on the spandrels above.
- **Night:** 48 % light boxes, 12 % lit letters only, 20 % floodlit, 20 % dark, at four brightnesses.
- **Malls:** the 31 generic malls mapped as large retail carry one lit box, "PASARAYA" or "SUPERMARKET".
- **Terrace rows:** a small board over about one door in seven on through roads. Built, but **off** (see the verdict).
  `?signs2parts=terrace,mall` draws exactly the parts named, for a look.

**What is not real:** no board says who trades on a lot. The words are drawn from the lot's hash, not from any record
of the street. No business name, brand or logo is used, and no Google imagery was consulted.

## Blind verdict

70 shuffled sheets (`signs2-matrix.mts`, `signs2-sheets.mts`, views in `signs2-views.json`), day and night, 1024 x 768
and 390 x 844, High and Low. Two Sonnet subagents, one for day and one for night, knew neither which side was new nor
what had changed.

| Part | New preferred | Old preferred | Same | Result |
|---|---|---|---|---|
| Shop rows, day | 21 | 0 | 3 | on |
| Shop rows, night | 22 | 0 | 2 | on |
| Mall boxes, day and night | 10 | 0 | 0 | on |
| Terrace boards, day and night | 0 | 12 | 0 | **off** |

- By preset the shop rows went 25 to 0 (3 the same) on High and 18 to 0 (2 the same) on Low.
- The "same" sheets are wide roads where the boards are a few pixels high.
- The night judge first gave five sheets (15 to 19) under shifted numbers. It read those five again, and the table uses
  the second reading. The picks for each picture did not change.
- The mall wins are narrow (4 against 3 out of 10): the box says what the block is, but it lies across a window.

**Put right after the verdict:** the characters for "fast food" stood beside other trades (now "welcome"); one name
could hang twice on one lot; the same blade sign came back two lots on. The final build went to a third
judge: 16 more shuffled sheets, High on desktop and Low at phone size, day and night. The shop rows won 12 to 0, and
the 4 sheets of a terrace row were the same, as they should be with those boards off. That judge saw no repeated word on
a shop, asked for a trade word instead of the large "welcome", and noted crowding where a blade sign, an upper board and
a shop board meet.

Before | after: `pairs-r4/` (final build; the two mall strips and `rejected-terrace-08.jpg` are from the build first judged).

## Cost

- **Triangles** (`signs2-tris.mts`, every chunk with a sign, against round 3's signs; landmark models are left out of the
  totals, so the shares are upper bounds):

| Preset | Chunks touched | Mean | Most | Largest share |
|---|---|---|---|---|
| Low | 978 | +188 | +1,254 | +6.0 % (chunk -9_0) |
| High | 972 | +106 | +788 | +3.1 % (chunk -2_31), then +2.4 % |

- **Chunk 0_0** (pinned in `tests/unit/c1-flag.test.ts`): +66.
- **Draw calls:** the same in both arms in all 28 Low pairs, desktop and phone sizes. On High 21 of the 42 pairs are the
  same. The other 21 differ by 31 to 49 calls in both directions, because the sun's shadow map is drawn every other
  frame and a count catches it or not.
- **Texture:** the city atlas is 32 rows of 128 px instead of 23 (4,096 px tall, 2,048 on Low), about 39 % more memory
  for that one texture and its night layer. No new material, mesh or texture.
- **Frame times** were not compared: they are capped over Remote Desktop.

## Tests

On the final code (`188c3a29`):

- Typecheck and production build clean.
- `npm test`: 1,050 of 1,051. The one failure, G2.15 in `char-p5-g2.test.ts`, is a stall timer that missed on a busy PC;
  the file passed three times out of three when run alone.
- Browser specs, one at a time under the bench lock, on the GTX 1650 (Vulkan): `district` 4, `landmarks` 6, `m5-india` 1,
  `m5-padungan` 2, `shader-prep` 3 (all `desktop-1920`) and `touch-lowprep` 1 (`mobile-390`): 17 of 17 passed. The rest
  of the browser suite was not run.

## Left

- **Phone run owed:** no real phone was used in round 4.
- The mall box should keep clear of the windows (a parapet or a pylon sign), and the blocks have no other shop detail.
- The judges' largest remaining complaint is under the boards: every shopfront is the same shutter or the same black
  bay with eight coloured squares, and the five-foot way has little depth.
- Boards on the upper floors still read as stuck on; the photographs have frames, brackets and cables.
- Banners, and boards hanging under the canopy.
- The small blue name plates over the shop doors (for example "7-Eleven") are not part of this work; they are in both
  arms.
