# Street fix rounds 3 and 4: `aprons` (painted parking bays by shop rows): ON by default since 2026-12-24

## Round 4, second try

On by default; `?aprons=0` turns it off. **Blind verdict: on 9, off 1, same 2** (12 sheets, High, `round4/`; the judge's sheets are
numbered, `round4/key.json` tells which side was which). Only 2 of the 9 were marked high confidence: the judge called the gain small.

- **What it draws:** where the map's service road runs along a shop row it is the car park's aisle, and parallel bays (5.6 x 2.2 m)
  are painted along its shop side, with a line along their open side that leaves a lane beside them. An aisle of 8.4 m or more
  gets right-angled bays. Paint only: no cars, no collision.
- **Dropped:** round 3's flat paving and tarmac slabs in front of rows without an aisle (untextured patches up close).
- **How it got here:** a first look with right-angled bays across the whole aisle won 9 : 2 : 1, but the judge named real
  faults (bars across the only lane, doubled lines between neighbours, lines over the kerb). The bays were redrawn and a new judge
  saw the redrawn ones; that is the verdict above.
- **Changed after the verdict:** where two rows face each other across one narrow aisle their bays crossed in a ladder shape (the one
  lost sheet, Penrissen). Now only the first row gets bays there. Looked at by me, not judged again.
- **Still weak:** without parked cars the bays look empty, and from across the main road they can barely be seen.

---

# Round 3: OFF by default, not judged

Flag `aprons`, **off by default**; `?aprons=1` turns it on. Code: `src/world/arch/TypedBuilding.ts` (`shopApron`) and
`src/world/arch/frontageRow.ts` (`APRON_AISLE`, the `aisle` set of `streetFrontage`). Paint and paving only, as the
brief asked.

## The gap

In the photographs of the suburban shop rows (west-satok-east-02, south-penrissen-01), the five-foot way is followed by
a row of painted parking bays at right angles to the row, then the car park's aisle, then the road. The generator has
bare ground or the service road's tarmac there.

## What was built

1. **First version:** for a wall with room before the first carriageway, the walk is paved to the canopy's edge. Where
   5.4 m or more is left before the road's edge, tarmac follows with a row of 2.5 m bays and a line at their far end.
   - Across the city about 6,400 shop walls have that room (`tools/dev/tmp-probe` probes, not kept).
   - In the 18 judged views it changed nothing visible. At Satok and Penrissen the map draws the car park's aisle as a
     `service` road against the five-foot way, 0 to 2.5 m from the wall, so there is no room.
2. **Second version** (in the code, not shot from the street): where the first carriageway in front, on all three
   probes, is a parallel service road within 6 m (`APRON_AISLE`), the bays are painted on the aisle's near side, over
   its surface. In node, chunk -4_2 (Satok) gains about 2,500 triangles with it. A top-down debug shot did not find
   them, and the cause is not known. **Settled in the second session (below): they draw; the debug camera was looking at the sky.**

## What the cars would need (src/play/, not touched)

- Parked cars in the bays: one instanced car per bay, a few bays left empty. The bays' centres would come from
  `shopApron`'s plan (lot by lot, 2.5 m apart, 5 m deep, at right angles to the wall).
- Collision boxes for the parked cars, so the player's car stops at them.
- Traffic: cars turning in and out of the aisle (life/traffic). The aisle is already a service road in the road graph.

## Why the bays did not show (second session, 2026-12-07)

They do draw. The `cam` of `tools/dev/shots.ts` looks **up** for a positive pitch and down for a negative one, so the
"top-down" debug shot of the first session (pitch about +1.4) was of the sky. With pitch -1.45, 45 m over (-895, 570),
and -0.5 from 14 m up, `?aprons=1` against `?aprons=0` (`debug/apron-top-pair.jpg`, `debug/apron-oblique-pair.jpg`):

- Over the service aisle in front of the three-storey Satok row: a row of 2.5 m bays across the aisle, with a line at
  their far end. They run 5 m from the aisle's near edge, so with the 4 m aisle of the map they reach about a metre into
  the grass behind it. A next try should stop them at the aisle's far edge (`room` + the aisle's width - 0.1).
- In front of the low row next to it (the first version's case, room to spare): a tarmac apron with bays; from above it
  reads as two large rectangles rather than a row of bays, because the bay lines are 0.1 m wide and the row is short.
- The 18 judged cameras stand across the main road at eye height (1.3 m), 25 to 40 m from the rows, where 0.1 m lines on
  the aisle are a pixel or less: this is why the blind sheets showed nothing.

Still off by default: to be judged it needs cameras on the aisle or the five-foot way, wider lines (0.15 m) and the
bays clipped to the aisle. Not done this round (priority 2 came first).
