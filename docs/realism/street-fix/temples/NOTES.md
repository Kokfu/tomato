# Street fix round 2, place 14: the two temples of the east (Kaliamman on Jalan Ban Hock, Lim Fah San on Jalan Tabuan)

Branch `claude/street-fix-2`. Part of flag `streetfix`. Diagnostic `?tmfix=0` (not a flag) leaves this place out and keeps the rest of the street fix: it is the "before" of this place.
Gap list and scores: `GAPS.md`. Sheets (before | after | photograph): `pairs/` (High), `pairs-low/` (Low).
Scope: the survey's third item (`../east-survey/SURVEY.md`): the Sri Srinivasagar Kaliamman Temple south of Jalan Ban Hock (chunk 3_2) and the gate and wall of the temple on Jalan Tabuan (chunk 3_5), which the map names Lim Fah San.

## What changed

- **The switch and the rules** (`src/world/district/temples.ts`, no three.js): `tmEnabled()`, off under node and with `?tmfix=0`. The file holds both temples' measures and positions.
- **Kaliamman, a landmark model** (`src/world/landmarks/kaliamman.ts`, registered in `landmarks/index.ts` for way 269783494; it replaces the generator's gabled hall):
  - the street wall, 7 m south of the carriageway's centre line: 31 m west of the gate and 7 m east of it, maroon piers every 3.4 m, a maroon plinth and rail, cream panels 1.85 m high; the first bay west of the gate is the orange name board with four darker strips for its lines of writing; on the wall beside the gate a globe lamp on a post, a small lion, two arcs of a steel grille;
  - two gate piers 5.6 m apart where the mapped footway (way 1415533933) leaves the street, and paving from the wall to the temple;
  - an open hall east of the footway: six slim posts, a floor, a curved grey metal roof (5.2 by 10 m);
  - the stone tower east of the footway, against the small mapped roof beside it: a shaft with corner pilasters and a doorway, three diminishing tiers with blocks for the figures, a bulb dome with a gold finial, about 12 m;
  - on the mapped footprint: a plain hall 4.4 m high with a porch towards the street, the domed shrine over its street end (9 m), the coloured tower of five tiers over its far end (about 15.7 m).
- **Lim Fah San, in the chunk's structure mesh** (`src/world/district/TemplesMesh.ts`, called by `RoadBuilder.ts`):
  - the gate across the service road's short leg (way 644969445), 9.25 m behind the carriageway's centre line and parallel to the street: two piers, each a pair of red columns on cream plinths with a yellow fret panel between them, 5.8 m clear between the piers; a lower tiled roof 11.2 m long on a dark red beam 4 m up, two red lanterns under it; an upper tier with the yellow name board (three red marks for its characters) and a roof 6.8 m long; a pearl between two dragons of teal blocks on the upper ridge; about 7.2 m to the top. Drawn at every detail level (about 400 triangles);
  - the compound wall on the gate's line: 31 bays of 3 m south-east of the gate and three bays north-west of it, each a maroon foot, pale yellow to 1.15 m, a maroon rail, pale green to 2.3 m with a grilled window in a maroon frame, a ridge of orange-brown tiles with a yellow edge. Near chunks only;
  - a red fence 0.9 m high with a yellow fret, 1.3 m in front of the long part of the wall. Near chunks only.
- **Tools**: `tm-views.mts` -> `tm-views.json` (7 cameras), `tm-photo-map.json`.

## Status of what was drawn

| What | Status |
|---|---|
| Jalan Ban Hock's carriageway, the Kaliamman footprint, the footway into the compound; Jalan Tabuan's carriageways, the service road, the temple's name | Verified (OpenStreetMap), unchanged |
| Kaliamman: a street wall of maroon piers and cream panels with an orange name board beside the gate, a lion, an arched grille and a globe lamp on it | Verified form (ban-hock-07). Its line, length and every height: Approximate. The wall east of the gate: Inferred |
| Kaliamman: a stone tower in three tiers, a domed shrine, a taller coloured tower, an open hall under a curved metal roof | Verified that they exist and their rough form (ban-hock-07). Where each stands, its size, the number of tiers of the coloured tower: Approximate, read off one frame whose own position had to be reconstructed. The faces not photographed: Inferred |
| Lim Fah San: the gate's form (two tiled roofs, the board between, dragons, paired red columns with a fret panel, lanterns) | Verified form (tabuan-04). Its measures (read against a car in the frame through an unrecorded lens) and that it stands across the service road's short leg: Approximate |
| Lim Fah San: the wall's form (yellow below, green above, a maroon rail, grilled windows, a tile ridge) and the red fret fence in front | Verified form (tabuan-03, and the piece beside the gate in -04). That it stands between the street and the mapped service road (cars show through its windows): Approximate. Its length beyond the 25 m photographed: Inferred |

## Not done, and why

- The towers' sculpture (hundreds of figures) and the coloured tower's detail: plain blocks and bands.
- Lim Fah San's own buildings: the generator's sheds stand on the mapped roofs behind the wall.
- The filling station beside the gate, the brick lay-by in front of the fence, lantern columns, overhead wires.
- The Kaliamman compound's trees, its gate leaves and chain posts, chairs in the hall.
- Collision: the walls, the gate's piers, the stone tower and the open hall do not block the player.
- The rest of Jalan Ban Hock and Jalan Tabuan (the survey's item d): the generator's.

## Budgets

Low preset, triangles drawn, before -> after (thousand), same cameras:

| View | Before | After | Change |
|---|---|---|---|
| tm-kali | 109.9 | 112.1 | +2.0 % |
| tm-gate | 121.7 | 123.8 | +1.8 % |
| tm-wall | 151.7 | 153.3 | +1.1 % |
| tm-kali-air | 212.4 | 215.6 | +1.5 % |
| tm-kali-gate | 205.3 | 208.5 | +1.6 % |
| tm-gate-near | 120.1 | 123.8 | +3.1 % |
| tm-wall-air | 173.4 | 175.5 | +1.3 % |

Draw calls on Low: the same or one more (the Kaliamman landmark's own mesh, which uses the shared landmark material; the generator's hall it replaces was part of the chunk's building mesh). No new material or texture. Lim Fah San's gate, wall and fence add no draw call. Triangles: Kaliamman about 2,200; the gate about 400; the wall and fence about 1,800 in the near chunk (the unit test pins all three). High: 0.9 to 1.8 million triangles in both arms, inside the run-to-run spread of the chunk streaming.

## Verify

See `../PROGRESS.md`, section 14.
