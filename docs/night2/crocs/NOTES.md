# Icons round 3: the riverside steps and the crocodiles, rebuilt from photographs

> **Pose superseded (round 4):** the crocodiles now stand straight on level plinths with open jaws, from the owner's
> close-up: `docs/night2/crocs4/NOTES.md`. The steps below are unchanged.

The owner's two photographs showed that round 1's crocodiles were wrong in form and place. Flag `icons` (`?icons=0` =
none of it; it is also the "before" of the shots here, which this stretch looked like before round 3).

## What the references show
- **Owner's photo 1:** a crocodile in dark grey metal with a slight green patina, long and low, rows of raised scutes,
  splayed front legs gripping the stone, lying head down along the sloping top of a concrete cheek block at the side
  of a flight of steps; across the river the bridge (upper left) and the State Assembly (upper right).
- **Owner's photo 2:** from by the bridge, looking along the steps: wide grey steps straight into the water, no railing,
  people sitting on them; the State Assembly and the flagpole across the river; the small white riverside tower at the
  far end, the white tensile canopies, the Square Tower on the right.
- **Mapillary** (janvanbekkum, 14 Jan 2020, CC BY-SA 4.0, looked at only, nothing saved): camera at 1.56031 N
  110.34587 E looking north-west at the bridge; a crocodile on a sloping cheek block 3-5 m in front of it, the steps
  below, and a second dark shape on a cheek block by the bridge landing.
- **Sticky Mango Rice 2023** (read): "two" crocodiles "beside the Darul Hana footbridge", opposite the State Assembly;
  its "heads pointed upwards" contradicts the photographs, and its water-jet claim is stated without the author having
  seen it. Web searches ("Kuching Waterfront crocodile sculpture", "patung buaya tangga") found nothing more.
- **OSM:** no `steps` way here. The terrace follows the river area's bank vertices (relation 4422752) from the bridge's
  south landing (100.3, -253.8) past the Square Tower to the jetty jog at (172.2, -198.5), where the small tower is.
  OSM node 12778741083, round 1's guess, is 270 m east: not these crocodiles.

## What was built
- **Steps** (`src/world/landmarks/crocodiles.ts`, `TERRACE` / `terraceTreads` in `src/world/icons/places.ts`): 91 m
  along the bank, risers 0.2 m and treads 0.4 m from the promenade (1.8 m) into the water: 8 dry treads, 2 under water,
  mitred at the bank's two bends, closed at both ends. The ring railing is left out along it
  (`RoadBuilder.buildShore`). The dry treads are polygon decks (`CollisionWorld`): the player walks down to the water
  and stops there, as on a pier.
- **Two cheek blocks** across the steps (stations 7 m and 65.7 m from the bridge end), level on the promenade and then
  sloping with the stairs to 0.65 m above the treads at their river end; solid to walkers and the player.
- **Two crocodiles**, one per block: 4.5 m from tail tip to snout, elliptical body sections (flat and wide on the body,
  tall and narrow on the tail), four rows of scutes on the back and a double crest on the tail, splayed front legs
  gripping the block's sides, hind legs folded, eyes raised on the skull; dark gunmetal with a green-grey patina on top.
- **Removed:** round 1's stylised pair on plinths at OSM node 12778741083 with jaws raised, and the water jets.

| Item | Label | Basis |
|---|---|---|
| Steps along the bank from the bridge landing to the jetty, into the water, no railing | Verified (form, place) | photos 1-2, Mapillary |
| Terrace ends, risers 0.2 m, treads 0.4 m, count | Approximate | about nine steps above water in the Mapillary images |
| Crocodile on a cheek block at station 65.7 m | Verified (place within a few metres) | Mapillary camera position |
| Second crocodile at station 7 m (by the bridge landing) | Approximate | blog's "two" + a dark shape in the Mapillary image |
| Pose, material, colour, scutes, legs | Verified form | photo 1, Mapillary |
| Every dimension of the blocks and the crocodiles | Approximate | |
| Water jets | Removed | only an unwitnessed blog claim |

## Files
`src/world/icons/places.ts`, `src/world/landmarks/crocodiles.ts`, `src/world/RoadBuilder.ts`,
`src/world/CollisionWorld.ts`, `src/world/landmarks/index.ts` (comment), `tests/unit/icons.test.ts`,
`tests/e2e/icons.spec.ts`, `tools/dev/crocs-views.json`, `docs/FLAGS.md`, `docs/LANDMARKS.md`, this folder.

## Shots
`before/` (`?icons=0`) and `after/`, same build and cameras (`tools/dev/crocs-views.json`): c1 as photo 2 (on the steps
by the bridge, looking along them), c2 as photo 1 (behind the crocodile, looking across), c3 as the Mapillary image
(towards the bridge), c4 from above. Sheet: `before-after.jpg`.

## Numbers (dev build, desktop, `?icons=0` vs default)
| Where | Triangles | Meshes (draw calls) |
|---|---|---|
| Chunk `0_-1` (terrace) | 95,914 -> 95,310 (-604: steps, blocks and crocodiles 1,526; the railing left out about -2,130) | 28 -> 29 |
| Chunk `1_-1` (round 1's spot) | round 1's 1,360 (model + jets) gone | -2 |
No new material or shader program (shared landmark material). Within the per-place budget.

## Checks
`npm run typecheck`; `npm test` 344/344; e2e in Edge on port 5176 (another session's worktree holds 5174):
`icons.spec.ts` 4/4 (round-3 Q1 test: walk from the promenade down to the seventh step, decks on the dry treads, none
under water, cheek blocks solid) plus m5-waterfront, landmarks, m6-life, shader-prep and gameplay: 25/25 together.

## Not verified
- How many steps there really are, where the terrace ends exactly, and whether the second crocodile is where it is
  drawn (by the bridge landing) or elsewhere along the steps.
- The crocodiles' size (drawn 4.5 m with the tail; the photographs suggest about that, no measurement).
- The steps' look under real tides: the game's river is at a fixed level.
