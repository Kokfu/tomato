# N3-M2 place: The Spring Shopping Mall's frontage

Method: `kuching-district`. Code: `src/world/district/theSpring.ts` (face, signs), `src/world/landmarks/theSpring.ts` (model).
Flag `places` (`?places=0` = night 2's generic mall).

## Reference
| Photo | Author, date, licence | Used for |
|---|---|---|
| [The Spring Shopping Mall Kuching.jpg](https://commons.wikimedia.org/wiki/File:The_Spring_Shopping_Mall_Kuching.jpg) | TheSpringKuching (the mall's own account), 2025-06-12, CC BY-SA 4.0 | white-silver aluminium panel cladding, thin dark ribbon windows, deep white canopy over a glazed ground floor, "THE Spring" high on the facade, tenant boards (Toys"R"Us among them), forecourt trees and planters |

The photograph does not say which face it shows. No Google imagery was used.

## Frame (mapped)
- Outline: way 166091377 (`building=retail`, `building:levels=4`, 14.2 m), 31 vertices. Persiaran Spring runs round it.
- The tour camera of view 10 stands on the grass verge 15 m east of edge 5 (66.5 m long, facing east-north-east) and looks west at it.
  Night 2 showed a blank beige generic-mall wall there (score 3).
- Tenants mapped as points inside (survey 2020-10-06). Within 25 m of edge 5: Toys"R"Us (node 6447214587, 51 m along the face),
  Watsons (node 6447389291, 62 m along).

## Element table
| Item | Status | Basis |
|---|---|---|
| Outline, height, storeys, name | Verified (mapped) | OSM |
| Panel cladding, ribbon windows, canopy over glazing on the long faces (40 m and more) | Verified form | photo |
| Panel joints every 3.2 m, ribbon heights | Approximate | |
| Entrance on face 5 at 68 % along: glazed portal 13 m wide in a white frame, canopy 4.6 m deep on two columns, doors | Approximate | no photograph of this face; it faces the road and the tour camera |
| "THE Spring" on the canopy fascia and high at the face's north end | Verified text (mapped name, the photo's casing); place approximate | plain lettering, no logo |
| Boards "TOYS"R"US" and "WATSONS" | Verified names (mapped; Toys"R"Us also in the photo); place approximate | kept in the nodes' order along the face, moved clear of the portal |
| Forecourt paving, two planters, path to the road (stops at the first mapped carriageway) | Approximate | photo shows planted forecourt |

## Numbers
- Triangles (Medium, high detail): `5_9` 36,476 -> 36,736 (+0.7 %; the model replaces the generic mall's windows), one extra
  draw call. Neighbouring `6_9` 24,945 -> 24,661.
