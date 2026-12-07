# Street fix, place 9: Jalan Bishopsgate, the lanterns

Branch `claude/street-fix`. Part of flag `streetfix`. Diagnostic `?bgfix=0` (not a flag) leaves this place out and keeps the rest of the street fix: it is the "before" of this place.
Gap list and scores: `GAPS.md`. Pairs: `pairs/<view>.jpg`, `pairs/pairs.jpg`.
Scope: lanterns over the lane (chunks 1_0 and 1_-1). The rows, the road and everything else are the hand-built place of night 1, unchanged.

## What changed

- **The data and the switch** (`src/world/district/bishopsgate.ts`): the lane's centre line (the mapped way's four points), the stations of the lines, `bgEnabled()`, off under node, off with `?bgfix=0`.
- **The lanterns** (`BishopsgateMesh.ts`, into the district's dressing mesh, as Ewe Hai Street's are): six lines across the lane at 9, 21, 33, 45, 57 and 69 m from the Carpenter Street end, each with five red lanterns under a gold cap, ends 6.4 m above the road, 0.5 m of sag, 8.6 m of span. The first line also carries four larger lanterns with tassels by the west row. One line of seven small lamps crosses at 3 m, 1.5 m higher.

## Status of what was drawn

| What | Status |
|---|---|
| Red lanterns on lines across the lane, down to Main Bazaar; the cluster of large ones at the west row; the line of small lamps | Verified form (bishopsgate-01, -02; 2015) |
| How many lines, their stations, lanterns per line, heights | Approximate |

## What the photographs do not settle

- Whether the lanterns hang all year (the photographs are from May 2015) and whether they still hang today.
- How many lines there are and where: the photographs have no position and show the lane end on.

## Left for later

- Hanging signboards and the lamp on its arm (`GAPS.md` 4, 5).

## Verification

- Typecheck clean. Unit: 666 / 666 (new `tests/unit/streetfix-bishopsgate.test.ts`, 3 tests: off under node and with `bgfix=0`, the lines against the mapped way and clear of traffic, mesh normals and budget).
- E2E (Edge, `desktop-1920`): `district`, `landmarks`, `m5-carpenter` 11 / 11. Production build: OK.
- Budget: 918 triangles over two chunks in the existing dressing mesh. No new material, texture or draw call. The lowest lantern is 5.5 m above the road, the large lanterns' tassels 4.75 m.
- Phone A/B: owed. Off arm: `OFFQ=bgfix=0`.
