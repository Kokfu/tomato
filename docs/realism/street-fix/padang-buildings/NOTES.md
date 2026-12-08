# Street fix round 3, priority 2b: the buildings round Padang Merdeka

Under `streetfix`; `?pbfix=0` is a diagnostic that leaves this place out and keeps the rest of the street fix.
Code: `src/world/district/padangBuildings.ts` (which footprints, sizes, the labels), `PadangBuildingsMesh.ts` (the walls),
hooked into `BuildingBuilder.ts` (the generic building is not drawn in near chunks) and `Dressing.ts` (the walls go into
the dressing mesh; chunks -1_0 and -1_-1 get a dressing mesh of their own for it). Gap list: `../padang/GAPS.md` rows 6-9.

## The gap

Seen from Jalan Barrack and the Padang's north edge (photographs `oldtown-khoo-barrack-03` to `-07`,
`oldtown-padang-merdeka-02`, `-03`), the game had a blue glass office block, a beige slab with a glass band and a
pastel shophouse arcade with roller shutters where the photographs show a white tower on a white podium, a dark
yellow-brown 1960s block with deep eaves and a lattice band, and a white colonial row with columns and arched windows.
Plaza Merdeka was a ten-storey grid block; the photograph shows a five-storey mall in tan and cream with arched windows
and gabled bays. The General Post Office was a four-storey block with air-conditioner boxes; it is a long white
two-storey building with round-arched openings.

## What was built (all Approximate unless the label says Verified form)

| Footprint (OSM / chunk data) | Drawn as | Photograph |
|---|---|---|
| Plaza Merdeka (way 232212851) | two tan shop storeys (shop windows, arched first-floor openings), cream upper storeys to 25 m with rectangular and arched windows every 3.2 m, gabled bays standing 0.8 m forward with tall arched windows and dark pitched tops; the N1-M5 portal kept on its face | padang-merdeka-02 |
| Pejabat Pos Besar Kuching (way 233621860) | white, round-arched openings every 4.2 m below, hooded windows above, two cornices, parapet at 10.8 m | padang-merdeka-03 |
| Yayasan Sarawak Building (way 1296797905) | white two-storey podium with dark windows; a white tower set 12 m in, nine storeys of dark window ribbons, top at 42.4 m | khoo-barrack-05, -06 |
| Klinik Kesihatan Jalan Masjid (way 234201398) | dark yellow-brown, two storeys, green window frames, a deep eave slab over each storey, a band of lattice slats under the roof eave | khoo-barrack-06, -07 |
| The row south of it (seven footprints 1297581978-82, -96, -97) | white colonial: columns along the mapped arcade strip, light timber doors with fanlights, round-arched windows with mouldings above, cornice | khoo-barrack-03 |

Vertex colours in the existing dressing material: no texture, no new material. The footprints keep their collision; the
colonial row keeps its walkable arcade strip and the columns stand on it. No sign, name or logo is drawn.

## Proof

Cameras `tools/dev/street-fix/pb-views.json` (round 2's Padang cameras kb-03 to -07, pm-02, pm-03 at the photographs'
positions, plus two aerials), photo map `pb-photo-map.json`. Sheets before | after | photo: `pairs/` (High),
`pairs-low/` (Low), frozen build on `vite preview`, `life=0`.

Scores (mine, 1-5, High and Low read alike):

| View | Before | After | Why |
|---|---|---|---|
| kb-03 | 1.5 | 2.5 | white walls, round columns, arched windows with mouldings; the photograph is a close-up with motorcycles |
| kb-04 | 2 | 2.5 | white podium and colonial row in place of the glass block; the curved glass corner building is not drawn |
| kb-05 | 3 | 3.5 | the white tower over its podium, as in the photograph; ribbons a little heavy |
| kb-06 | 3.5 | 4 | the yellow-brown block on the left and the white tower behind it: the photograph's framing |
| kb-07 | 2 | 3 | colour, eaves over each storey and the lattice band read; the real eaves are deeper and layered, the wall darker |
| pm-02 | 2 | 3 | tan base, cream arched upper storeys, a gabled bay; no glass canopy, no round middle arch, the camera stands closer than the photograph's wide lens suggests |
| pm-03 | 2.5 | 3.5 | the long white arcade of the Post Office |

Mean 2.4 -> 3.1. No blind round (hand-built place; the brief asks blind verdicts for the generator flags).

## Cost (desktop Low, triangles drawn / draw calls)

| View | off | on | change |
|---|---|---|---|
| kb-03 | 175,862 / 83 | 179,583 / 84 | +2.1 % |
| kb-04 | 454,056 / 155 | 462,116 / 158 | +1.8 % |
| kb-05 | 662,615 / 188 | 670,675 / 191 | +1.2 % |
| kb-06 | 675,891 / 206 | 683,951 / 209 | +1.2 % |
| kb-07 | 138,850 / 73 | 142,047 / 72 | +2.3 % |
| pm-02 | 351,116 / 127 | 353,762 / 127 | +0.8 % |
| pm-03 | 592,942 / 152 | 594,686 / 152 | +0.3 % |
| pm-air | 565,249 / 177 | 573,309 / 180 | +1.4 % |
| pb-air | 497,426 / 172 | 505,486 / 175 | +1.6 % |

Draw calls: up to +3 in views of chunks -1_0 and -1_-1 (one dressing mesh each, with its shadow pass), none where only
the Post Office's chunk is near. Chunk 0_0's pin (`tests/unit/c1-flag.test.ts`): +993 triangles.

## Verify

Run in a clean copy of the branch head plus only this item's files, because the session working on the Cat Column was
editing the shared worktree at the same time (its saves reloaded the dev server's pages mid-test in a first run):
typecheck clean, unit 758 / 758, e2e 18 / 18 (`district`, `landmarks`, `m5-padungan`, `m5-waterfront`, `shader-prep`,
`gps` on desktop-1920, `touch-lowprep` on mobile-390), production build clean.

## Phone

`perf-phone-20/` (build a946374a, Low, routes A, C, E, F, on, off, off, on, 02:13 to 03:52 on 2026-12-08, after the
phone restarted on its own at 00:19): **no measurable change**. The table's -2.2 ms on route E is the phone's
orientation, not the flag: the last arm ran in portrait and the other three in landscape, which draws more. With only
the landscape arms compared, p95 on against off is A +0.3, C -0.2, E +0.6, F +0.0 ms (mean of routes +0.2), and E
draws +8 thousand triangles at most (708 against 700). Medians equal. Details: PROGRESS.md "Phone, 2026-12-08".

## Left

- Plaza Merdeka: the glass entrance canopy, the round middle arch with its glazed disc, the hotel tower behind; the
  mall's real height and set-back from the road.
- The curved glass corner building at the north end of Jalan Barrack (khoo-barrack-04, left), the Post Office's portico,
  the fence with white posts and the kerbs of Jalan McDougall (the brief's last line for 2b).
- The clinic's eaves are a single slab per storey; the photographs show deeper, layered eaves.
