# Street fix round 3, priority 2a: the river road by the Courthouse

Part of `streetfix`; `?crfix=0` is a diagnostic that leaves this place out. Code: `src/world/district/courtRiver.ts`
(the data and its labels), `WaterfrontKitMesh.ts` (`tent`, `memorial`), `TerrainBuilder.ts` (`paintDistrict`: the
paving), `BuildingBuilder.ts` and `CollisionWorld.ts` (the tents replace the generic buildings and do not block),
`props.ts` (the memorial's base blocks). Cameras: `tools/dev/street-fix/cr-views.json` (gb-04 to gb-07 of place 8, an
aerial and a view across the square), photos in `cr-photo-map.json`.

## The gaps (from `../gambier/GAPS.md` rows 8 to 11)

| # | Gap (before) | Evidence | Now |
|---|---|---|---|
| 8 | Six small orange-roofed houses stand round the Square Tower. They are white peaked market tents with a blue valance. | gambier-05, -06 | Fixed: the six machine-detected footprints there are tents (modules of about 5 m, eave 2.7 m, white peaks, blue valance, thin posts); open, no collision |
| 9 | The corner building of Main Bazaar is a grey block; it is a white three-storey bank with ribbon windows and a blue fascia. | gambier-04, -05 (angled) | **Not done**: no footprint could be pinned to it from one angled photograph; the photo shows a real bank's name and logo, which the game may not draw |
| 10 | The square between the road and the river is lawn; it is grey stone paving with large squares outlined in light stone. | gambier-07 | Fixed: painted into the ground texture from the road's footpath to the promenade, x 40 to 145, squares 3.6 m on an 8.5 m grid along the road |
| 11 | The Brooke Memorial is missing. | gambier-06 | Fixed: at the mapped node (OSM 2415167359), a stone pillar about 8.3 m on two steps and a corniced pedestal, a ring of stone bollards with four lions (blocks) on the corners; the base blocks |

## Scores (1-5, the same on High and Low; sheets `pairs/`, `pairs-low/`)

| View | Before | After | Why |
|---|---|---|---|
| gb-04 | 2.5 | 2.5 | a tent replaces the house at the left edge; the bank and the warehouse are still missing |
| gb-05 | 2.5 | 3 | the row of white tents with blue valances behind the paved square, the memorial at the right edge |
| gb-06 | 2.5 | 3.5 | Square Tower with tents beside it, the memorial with its bollards on the right, as in the photograph |
| gb-07 | 2.5 | 3 | stone paving with outlined squares instead of lawn; the stone renders paler and softer than the photograph's |

Mean 2.5 before, 3.0 after. Scored by the model that made the change; not a blind test.

## Cost

Desktop Low (`cr-views.json`, triangles drawn; draw calls unchanged in every view): +0.1 % (gb-04, -05, -06,
cr-square), +0.2 % (cr-air), +0.6 % (gb-07): about 640 triangles in all (tents and memorial in the kit's furniture
buffer, no new mesh or material). The paving is texture only.

## Verify

Typecheck clean; unit 756 / 756 (3 new in `tests/unit/streetfix-court-river.test.ts`); e2e 18 / 18 (`district`,
`landmarks`, `m5-padungan`, `m5-waterfront`, `shader-prep`, `gps` on desktop-1920, `touch-lowprep` on mobile-390);
build clean. Phone A/B (`OFFQ='crfix=0'`, `../perf-phone-19/`): no measurable change (p95 mean of routes A, C, E, F 29.2 ms on against 29.5 off; median 17.0 against 17.1); table in PROGRESS.md "Round 3".

## Left

- The corner bank (row 9): needs its footprint; draw it white with ribbon windows and a blue fascia with code-drawn
  strokes only.
- The paving is soft (ground texture resolution) and lighter than the stone; a mesh of slabs would be crisper.
- The memorial's chain, inscriptions and carved lions; tables and stock under the tents; people on the square.
