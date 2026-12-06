# Street fix round 2, place 12: Jalan Padungan east of the gate (the dual carriageway)

Branch `claude/street-fix-2`. Part of flag `streetfix`. Diagnostic `?pefix=0` (not a flag) leaves this place out and keeps the rest of the street fix: it is the "before" of this place.
Gap list and scores: `GAPS.md`. Sheets (before | after | photograph): `pairs/` (High), `pairs-low/` (Low).
Scope: the dual carriageway from the Jalan Petanak junction to where Jalan Padungan turns south, about 700 m (chunks 6_2 to 9_2), the survey's first item (`../east-survey/SURVEY.md`). Stations below are metres along the eastbound carriageway's centre line from its west end (`PE_LINE`).

## What changed

- **The switch and the rules** (`src/world/district/padunganEast.ts`, no three.js): `peEnabled()`, off under node and with `?pefix=0`. The file holds the street's line, the median's hedges and planting, the verge, the lamp rule, the strip's trees, the footbridge's plan and its chunk patch.
- **The north kerb** (`peVergeWidth`, read by `StreetEdges.ts`): between stations 138 and 700 the eastbound carriageway's north kerb is the verge layout place 10 made for the Padang: a kerb in black and white blocks, then 3.2 m of grass, where the generator drew a 3 m paved footpath and an open drain.
- **The strip's rain trees** (`peRainTrees`, read by `VegetationBuilder.ts`): place 10's rule on the strip north of the kerb. The tallest measured crown tops (11 m or more) seed a rain tree, each takes in the tops within 11 m and is drawn 8.5 to 12.5 m in radius: 12 trees between stations 280 and 640, the same on every preset and in far chunks. Two more by rule at the footbridge (stations 157 and 189), where the height map holds no tops and east-padungan-11 shows them.
- **Palms** (`peSites`): eight clumps of three palms on the strip (by the bus shelter, between the rain trees), and on the median a palm every 40 m, every other one a round-headed tree where the median is 6 m wide.
- **The median** (`peHedges`, `pePlants`, drawn by `PadunganEastMesh.ts` into the chunk's structure mesh): from station 104 to 646 a clipped hedge behind each kerb in runs of 13 m with 3 m breaks (the two rows' breaks never face each other; a hedge breaks round a lamp column), and behind it every 8 m a bushy palm, a tuft of dark red cordyline, a round clipped bush or, rarely, a tall slim columnar tree; a cordyline or a bush in each break of the north hedge. Nothing tall within 11 m of the footbridge. The generator's own planting of medians is left out there.
- **Lamp columns** (`peLamp`, read by `StreetFurniture.ts`): the 19 twin-arm columns down the median's middle and the 19 single columns on the two outer kerbs are not drawn; the 21 single columns at the median's two edges stay, each with a pair of banners (plain colour fields, a pale foot).
- **The bus shelters** (`peShelter`): the two mapped shelters on the strip have a pale curved roof (five stepped slabs) and stand on a paved pad that reaches the footpath.
- **The footpath**: a 1.5 m path through the strip, 6.6 m behind the kerb, from the footbridge's stair to station 690, left out where a lane crosses the strip. In the chunk's paving layer.
- **The footbridge** (way 232143130; `peBridge`, `patchPadunganEastData`, `buildBridge`): the mapped way was drawn as a ramp up to a point and down again, ending on the north kerb. The chunk patch re-shapes the way and its walkable decks at load into a level deck 5.65 m up, from 3.6 m beyond the south kerb to 4.6 m beyond the north one, with a straight stair 11.5 m long at each end running along the road (the north one westwards, as photographed; the south one eastwards, away from the mouth of Jalan Tan Sri Datuk William Tan). The road builder still draws the walking surface and its collision from that way; its generic sides, rails and piers are replaced by: deep pale edge beams, red-brown rails, planters on the beams, thin steel posts and a long flat roof with a deep pale fascia, three buff-yellow piers with flared heads (under each landing and at the median's north edge), steps, stringers and a pier under each stair. Drawn at every detail level (about 960 triangles).
- **Tools**: `pe-survey.mts` (the corridor's roads, the line between the carriageways, the measured tops along it), `pe-check.mts` (rule-placed trees against the carriageways), `pe-views.mts` -> `pe-views.json` (16 cameras), `pe-photo-map.json`.

## Status of what was drawn

| What | Status |
|---|---|
| The two carriageways, their widths, the service road, the footbridge's line, the bus stops | Verified (OpenStreetMap), unchanged |
| A painted kerb and grass, not a footpath, north of the eastbound carriageway; no lamp columns there | Verified (east-padungan-08 .. -11, -15). The grass's width, where the verge begins and ends: Approximate |
| Very large rain trees right behind the north kerb between stations 280 and 640 | Verified: crown tops of 12 to 16 m in the canopy height map, and the trunks in -07, -08, -09, -15. Which tops are one tree, its spread, its form: Approximate |
| The two rain trees by the footbridge | Verified that a trunk stands at the kerb under the bridge and another beyond it (-11); their positions and sizes: Approximate |
| Palm clumps on the strip | Verified form (-08, -09, -10); positions Approximate; the palm itself is the kit's single-stem palm (the photographs' is bushy and many-stemmed) |
| The median: clipped hedge along the kerb with gaps, bushy palms, red cordylines, round bushes, columnar trees | Verified form (-08 .. -11, -16). Where each stands, every size: Approximate (by rule) |
| The median west of station 104 is plain grass | Verified (-12) |
| Lamp columns only at the median's edges, with banners | Verified (-08 .. -11, -16). The banners' colours: Approximate; their wording: not reproduced |
| The shelter's curved roof, its pad, the narrow footpath | Verified form (-08, -10). The footpath's line: Approximate |
| The footbridge: level deck, long flat roof with a deep fascia on thin posts, buff-yellow piers with flared heads, planters, the north stair coming down westwards on its own pier | Verified form (-11; the roof's length in -12) |
| Every measure of the footbridge (deck 5.65 m up, roof 2.75 m above it and 4.2 m wide, stair 11.5 m), that the deck reaches 4.6 m past the north kerb | Approximate: read off -11 against the cars under it; the mapped way ends on the kerb |
| The south stair | Inferred: no photograph shows it |

## Not done, and why

- The Shell station of -12: no footprint is mapped, and nothing is drawn where the photograph has it.
- The blocks along the street (the white hotel block of -07 and -15, the rows behind their parking aprons): the generator's. Parking in front of shop rows is a generator gap (`../generators/GAPS.md`).
- The steel fence behind the verge (-15), the stadium's fence, masts and marquees (-16), direction signs and advertising boards.
- Jalan Datuk Abang Abdul Rahim east of the turn (-13, -14): the royal palms are the trees package's; the towers are generic blocks.
- Black and white kerbs on the Low preset (no kerb is painted there; `bwkerb` on Low is on the generator list).

## Budgets

Low preset, triangles drawn, before -> after (thousand), same cameras:

| View | Before | After | Change |
|---|---|---|---|
| pe-07 | 121.6 | 125.9 | +3.6 % |
| pe-08 | 143.9 | 149.2 | +3.7 % |
| pe-09 | 188.8 | 201.0 | +6.4 % |
| pe-10 | 209.1 | 223.2 | +6.7 % |
| pe-11 | 231.4 | 247.2 | +6.8 % |
| pe-12 | 167.5 | 181.2 | +8.2 % |
| pe-15 | 178.1 | 184.4 | +3.5 % |
| pe-16 | 129.3 | 143.5 | +11.0 % |
| pe-bridge-sw | 181.1 | 192.2 | +6.1 % |
| pe-median | 159.4 | 172.3 | +8.1 % |
| pe-air-w | 158.7 | 175.2 | +10.4 % |
| pe-air-e | 168.6 | 181.0 | +7.4 % |

Draw calls on Low: the same in every view, within one (65 to 138). No new mesh, material or texture: everything goes into the chunks' structure mesh, paving layer, furniture mesh and tree meshes. The place's own meshes: about 7,200 triangles over four chunks (the unit test pins 4,000 to 11,000). High: 1.0 to 1.8 million triangles in both arms, inside the run-to-run spread of the chunk streaming (a view this place does not touch, pe-13, read 595, 601 and 782 thousand in three runs).

## Verify

See `../PROGRESS.md`, section 12.
