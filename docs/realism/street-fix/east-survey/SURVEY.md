# Padungan and the east: a survey before any fix (street fix round 2, 2026-12-07)

What the game shows today from the cameras of every photograph in `docs/research/street-photos/03-padungan-east.md` sections 2 to 9, apart from the views places 4 and 11 already cover. Nothing was changed for this survey.

- Cameras: `tools/dev/street-fix/east-views.json` (51 views), written by `photo-views.mts` from the research tables; a position more than 1.5 m off every mapped carriageway was moved onto the nearest one within 14 m. Photo map: `east-photo-map.json`.
- Sheets (game | photograph, High preset, commit 4840090b): `survey-1.jpg` to `survey-6.jpg` here, written by `survey-sheet.mts`.
- Scores are the author's reading (1 = nothing in common, 5 = the same place at a glance).

| Street | Views | Reads | What is there | What the photographs show and the game does not |
|---|---|---|---|---|
| Jalan Padungan, the dual carriageway east of the gate | padungan-07 to -16 | 2 | Two carriageways, a grass median with lamp columns, rows set back, a footbridge as a bare deck, a few rain trees and one row of royal palms | Huge rain trees and clumps of palms on the grass strip between the carriageway and the shops' service road; the median as a clipped hedge with dense planting behind it; black and white kerbs on both sides; the footbridge's roof and yellow piers; the bus shelter; the Shell station (-12); the glass towers at the far east (-13, -14) |
| Jalan Tunku Abdul Rahman | tunku-abdul-rahman-01 to -09 | 1.5 to 2 | The road, lamp columns, generic slabs where the hotels are, a red pavilion for Hong San Si | The red-brown paver footpath behind a steel guard rail, hedges and lawns in front of white balconied towers; the temple's red wall with the dragon mural and stone balustrade; the mall's podium and the car park's white terraces |
| Jalan Song Thian Cheok | song-thian-cheok-01 to -07 | 2 | A dual carriageway, generic blocks and shop rows | The steel fence along the median, black and white kerbs, the red-brick footpath, tall trees; the 1960s blocks on columns; the maroon-podium tower |
| The Padungan / Abell junction | abell-junction-01, -02 | 2 | The junction with its yellow box | The rain trees on the island and verge, the glass office block, the stall tents |
| Jalan Ban Hock | ban-hock-01 to -06 | 2 | The road and median, generic rows | The ornamental double lamp posts, pots on the median, the wooded hillside with its railing, the hawker shop under a sheet awning (-01) |
| Kaliamman temple, Jalan Ban Hock | ban-hock-07 | 1 | A shed on bare ground | The orange gopuram towers and the maroon wall |
| Jalan Pending | pending-01 to -07 | 1 to 1.5 | Six of the seven photographs lie 46 m or more from any mapped carriageway or beyond the built chunks | A median of tall columnar trees, shop rows with canopies (-01, -04); the street is at the edge of the city as built |
| Jalan Ellis, Jalan Central Timur | ellis-central-01 to -04 | 2 | Roads, signals, generic blocks | The 1970s flats with deep balconies, the splitter islands paved red and yellow |
| Jalan Tabuan | tabuan-01, -02, -05 | 2 to 2.5 | Rain trees on the verge (-01), set-back blocks | The white three-storey block with window bands behind its car park, Wisma Beetex, overhead wires |
| The temple on Jalan Tabuan | tabuan-03, -04 | 1 | Houses on grass | The green and yellow compound wall with a glazed-tile ridge, the paifang gate beside a petrol station |

No street here is hand-built or reads 3.5: none is skipped.

## What to do, in order of what it buys

1. **Jalan Padungan east of the gate** (place 12): one street frame over about 900 m (chunks 6_2 to 9_2), ten photographs from one drive. The strip of rain trees and palms, the hedge median, the painted kerbs, the footbridge's roof and piers, the bus shelter. Mostly planting and street furniture: little guesswork.
2. **Jalan Tunku Abdul Rahman's footpath and the Hong San Si wall** (place 13): the paver footpath, guard rail, hedge and lawn along the hotels; the temple's mural wall. The hotel towers themselves need footprints and heights checked first (`near-survey.mts`).
3. **The two temples** (Kaliamman's gopurams, the Tabuan gate and wall): landmark models where the game has a shed or nothing; each needs its mapped footprint found first.
4. The gaps that repeat on every street above belong to the generator, behind new flags: a hedge or a steel fence on a median, black and white kerbs on medians, verge trees where the photographs show rows, blocks set back behind a parking apron.
