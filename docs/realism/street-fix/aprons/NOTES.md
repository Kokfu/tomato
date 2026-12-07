# Street fix round 3: `aprons` (paving and bays in front of shop rows): OFF by default, not judged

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
   them, and the cause is not known. **Look at this first:** take a camera over Satok's rows at (-905, 576).

## What the cars would need (src/play/, not touched)

- Parked cars in the bays: one instanced car per bay, a few bays left empty. The bays' centres would come from
  `shopApron`'s plan (lot by lot, 2.5 m apart, 5 m deep, at right angles to the wall).
- Collision boxes for the parked cars, so the player's car stops at them.
- Traffic: cars turning in and out of the aisle (life/traffic). The aisle is already a service road in the road graph.
