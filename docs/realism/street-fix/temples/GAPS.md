# Place 14, the two temples of the east: the gap list

Reference: `docs/research/street-photos/03-padungan-east.md` sections 6 and 9; photographs `img/east-ban-hock-07` (Mapillary, morgana88, 2016, CC BY-SA 4.0) and `img/east-tabuan-03`, `-04` (Mapillary, raito, 2019, CC BY-SA 4.0). One photograph of the first temple, two of the second.
**The second temple's name.** The research file and the survey call it "the temple on Jalan Tabuan". The map names it (Lim Fah San Temple, OpenStreetMap node 1426490371) and the gate's board in -04 carries the same three characters.

Game cameras: `tools/dev/street-fix/tm-views.json` (written by `tm-views.mts`). None of the three stands where the survey (`east-views.json`) had it:

- **ban-hock-07.** Its recorded position is the temple itself and its recorded bearing (0 degrees) points away from the temple. The photograph was taken from Jalan Ban Hock's south carriageway looking south-south-west at the compound's wall, in front of the gate. The camera is put there (bearing 202 degrees), so that the gate's pier, the name board and the towers fall where the photograph has them.
- **tabuan-03, -04.** Frames from a moving car looking sideways. The lens is not recorded; read against the cars in the frames it is wide (about 90 degrees across) and the wall and the gate are about 11 m away, which puts the car in the median-side lane of the south-west carriageway. The cameras stand in that lane. -04's is 6 m further south-east along the street than recorded, so that the gate's pier falls where the photograph has it.

Four views have no photograph (each temple from the air, the Kaliamman gate from the kerb, Lim Fah San's gate from the median).
Shots: before = `?tmfix=0`, after = the default build, same commit, High (`pairs/`) and Low (`pairs-low/`).

## What the photographs show and the game did not

| # | Gap (before) | Evidence | Fixed? |
|---|---|---|---|
| 1 | Kaliamman: the temple was the generator's gabled hall with arched windows on open grass. It is a compound of stone towers: a tall tower of buff-orange stone in three diminishing tiers crowded with figures, a lower shrine under a large dome, a taller many-coloured tower behind. | ban-hock-07 | Partly: a stone tower of three tiers with a bulb dome, a domed shrine and a coloured tower of five tiers on a plain hall. Blocks stand for the figures. Where each stands is read off the one photograph |
| 2 | No wall. Along the street a wall of maroon piers and rails with cream panels, an orange name board beside the gate, a small lion, an arched steel grille and a globe lamp on it. | ban-hock-07 | Yes: 31 m of wall west of the gate and 7 m east of it; the board with four strips for its lines of writing; lion, grille, lamp. The wording is not reproduced |
| 3 | No gate, the footway crossed grass. The gate is at the board's east end and opens on a paved forecourt. | ban-hock-07 | Yes: two gate piers where the mapped footway leaves the street, paving from the wall to the temple. No gate leaves, no chain posts |
| 4 | No hall. An open hall under a curved grey metal roof stands east of the towers. | ban-hock-07 | Yes: six posts, a floor, a curved roof. Its place and size are approximate; no chairs |
| 5 | Kaliamman: the large tree behind the wall, the palms. | ban-hock-07 | No |
| 6 | Lim Fah San: no gate. A gate with two tiers of orange-brown tiled roof, a yellow name board between them, dragons on the upper ridge, red columns in pairs with a yellow fret panel between each pair, red lanterns. | tabuan-04 | Yes: across the service road's short leg, 9.25 m behind the carriageway's centre line. Three marks stand for the board's characters; blocks stand for the dragons |
| 7 | Lim Fah San: houses and sheds on open grass. Along the street a compound wall washed pale yellow below and pale green above, a maroon rail between, windows with grilles, a ridge of glazed tiles; in front a low red fence with a yellow fret. | tabuan-03, -04 | Yes: 93 m of wall south-east of the gate on the gate's line, 9 m north-west of it, the fence in front of the long part. Its length is inferred from the map (to about 10 m short of the service road's exit); the photographs show about 25 m of it |
| 8 | Lim Fah San: the temple's own buildings (a red and white hall of two storeys with tiled roofs behind the gate). | tabuan-04 | No: the generator's sheds on the mapped roofs |
| 9 | The filling station north-west of the gate (canopy, shop, price board). | tabuan-04 | No |
| 10 | Brick-paved lay-by between the kerb and the fence, where a car is parked. | tabuan-03 | No (grass) |
| 11 | Lamp columns with red lantern ornaments and strings of lanterns across the street; overhead wires. | tabuan-03, -04 | Round 3 (priority 3, `../east-leftovers/NOTES.md`): five lamp columns with stacked lanterns and draped strings between them. No overhead wires |

## Scores, the author's reading (1 = nothing in common, 5 = the same place at a glance)

| View | Before | After | Why |
|---|---|---|---|
| tm-kali (the Kaliamman wall and towers) | 1 | 3 | the gate pier, the orange board, the lamp, the lion and the grille, the cream wall running on, the stone tower over the gate and the dome to its right; the towers are plain where the real ones are sculpture, no tree, the hall's roof is a dark edge on the left |
| tm-gate (Lim Fah San's gate) | 1 | 3 | the gate's two roofs and paired red columns with the fret panel at the left edge, the tile-ridged wall beside it; no filling station on the right, no red hall behind, plain blocks for the dragons |
| tm-wall (Lim Fah San's wall) | 1 | 3.5 | green over yellow wall with its maroon rail, the row of windows, the tile ridge, the red fence with a yellow fret, palms behind; no lantern columns, grass where the lay-by is |

Mean of the three photographed views: **1.0 before, 3.2 after**. No blind round was run for this place.
