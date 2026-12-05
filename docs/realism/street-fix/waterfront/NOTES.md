# Street fix, place 2: the waterfront opposite Main Bazaar

Branch `claude/street-fix`. Part of flag `streetfix`. Diagnostic `?wfkit=0` (not a flag) leaves this kit out and keeps the rest of the street fix: it is the "before" of this place.
Gap list and scores: `GAPS.md`. Pairs: `pairs/<view>.jpg`, `pairs/pairs.jpg`.

## What changed

- **Waterfront kit** (`src/world/district/waterfrontKit.ts` for where, `WaterfrontKitMesh.ts` for the models). Ten small models in vertex colours, drawn into the district's existing dressing mesh: no new material, texture or draw call.
- **Six mapped footprints** are now drawn by the kit when their chunk is near (the generic building stays for far chunks, and its footprint stays the collision shape, except the pavilion's):

| Footprint | Model | Status |
|---|---|---|
| way 233688666 (octagon) | round green management office, cream trim, two-tier bell-cast roof | position Verified (map), form Verified form |
| Overture 4505601149814868 | pale blue-green service building, blue hip roof, green columns | same |
| way 236940290 | white tensile pavilion: square columns, beam, two large peaks, door panel to the street | same |
| Overture 4560651747771568 | green-and-yellow pagoda-roofed kiosk, six-sided | same |
| Overture 4760545476649875 | red-posted stall arcade under a dark hip roof | same |
| way 233689473 | Chinese History Museum: pink, single storey, pale pilasters, cornice, parapet, urns, pedimented doors | position Verified (map), form Verified form, massing Approximate |

- **Eight placed structures** the map does not have (`WF_PLACED`): ticket booth, a second stall arcade, gazebo, two-tier red Chinese pavilion, four painted kiosks. Form from the photographs; **position Approximate** (read off each photograph's station and view angle, good to about 8 m).
- **Clipped hedge** behind the brick footpath from the ticket booth to the east end, with five gaps. It has no collision (it is stepped through), so no path is cut.
- Collision: the placed booth, stalls and kiosks block (`wfObstacles`, added to the district's prop obstacles). The gazebo and the Chinese pavilion are open. The tensile pavilion is a hall the player walks through: its footprint no longer blocks (`wfOpen` in `CollisionWorld`), its perimeter columns and the two closed street-side panels do (`pavilionObstacles`; mesh and collision share `pavilionLayout`).

## What the photographs do not settle

- The exact position of the eight placed structures, and how many kiosks stand at the east end (the 2019 frames show a cluster).
- Whether all of it still stands: the frames are from 2019-12.
- The museum's plan: the photographs show three faces; the fourth and the roof are guessed (flat behind the parapet).
- Jetties, river stairs, the ferry landing and the round timber restaurant: the research file has photographs but no positions. Not built.

## Left for later

- Parked cars at the river-side kerb (`src/play/` is out of bounds for this run), street banners and arches, bike racks, P signs.
- Boards on the stalls and kiosks (no brand artwork is drawn).
- The museum's iron fence and entrance canopy.

## Verification

- Typecheck: clean. Unit: 632 tests, 631 pass in the full run; the one failure is U1.4 (the known timing test that fails under load) and it passes alone. New: `tests/unit/streetfix-waterfront.test.ts` (5 tests: off by default under node, placing, hedge, footprints and collision, geometry with normals).
- E2E (Edge, `desktop-1920`): `district`, `m5-waterfront`, `landmarks` 11 / 11.
- Production build: OK.
- Budget: the kit is 3,670 triangles over three chunks (0_-1 423, 1_-1 1,271, 1_0 1,976) in the existing dressing mesh. No new material, texture or draw call. Six generic buildings are no longer built in near chunks.
- Phone: one A/B covers places 1 and 2: `../PROGRESS.md`, raw files in `../perf-phone-1/`.
