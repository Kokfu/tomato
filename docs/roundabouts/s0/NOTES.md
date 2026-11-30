# S0 notes: every roundabout, shot for the owner to mark

2026-11-30, branch `claude/roundabouts-s0-be6c87` from `de7d45c`. No game code changed.

**Sheets to mark:** `sheet-1.jpg` to `sheet-6.jpg` (12 roundabouts a page: from above, then a driver's eye). Name the bad
cells by the yellow number and say in a line what looks wrong. A game screenshot with the minimap visible is as good.

**Owner's list (2026-11-30):** shown the sheets and the first pass below, the owner answered "Use your first pass". The
first-pass table is therefore S1's list, at all three priorities. The owner named no cells and added no faults of their
own, so its caveats stand: some rows are probably correct as mapped (flyovers, #9's roads, #12's shape), and the
small-ring and sliver rows rest on a few close looks. S1 checks each before changing it.

## How the shots were taken
- Tool `tools/dev/roundabouts-s0.mts` (`list`, `shoot`, `sheet`); one `vite build` of this branch for all 128 shots
  (`shots/NN-top.jpg`, `shots/NN-eye.jpg`), served by Vite's preview on port 4187 inside the tool and stopped with it.
- Desktop Edge (D3D11), 960x720, default preset (Medium), `?time=day&rain=off&date=2026-11-28&life=0`. Traffic and
  walkers are off so that nothing hides the road. HUD hidden. The camera is taken over in the page.
- Top: straight down, north up, ring plus about 40 m of approaches, **haze off** (it washes out a high camera).
- Eye: 1.5 m above the road on one approach (the biggest entry road long enough), about 20-39 m back, facing the ring
  centre, with the game's own haze. One approach only: a fault on another arm shows only from above.
- Rebuild: `node tools/dev/roundabouts-s0.mts list docs/roundabouts/s0 --osm=<kuching.json of 2026-11-28T13:25:20Z>`,
  then `shoot docs/roundabouts/s0 --dist=<build>` and `sheet docs/roundabouts/s0`. The OSM cache is not in git; this run
  read the `perf-south-s4-101265` worktree's `data-src/osm/kuching.json`. `list.json` holds the details.

## The list: 64 roundabouts
`junction=roundabout` / `circular` ways (tunnels excluded) grouped by shared nodes, as `build-roads-true.ts` does, with a
point inside the data bbox. 64 equals `roads-report.json`'s `roundaboutGroups`. No `highway=mini_roundabout` node is in
the data. 1-39 are the audit's numbers (all found). 40-64 are new, numbered north to south, **all from S2's growth**:
40-42 north of the old 1.580 N edge, 43-64 south of the old 1.535 N edge. #31 and #36, cut at the old north edge, are
now whole.

| # | OSM way | Name (or connecting streets) | Diam | Class | lat, lon | Source | Sheet |
|---:|---|---|---:|---|---|---|---:|
| 1 | `263172781` | (unnamed: Jalan Ong Guan Poh × Jalan Nanas Barat × Lorong Nanas Barat 1) | 23.3 m | residential | 1.54948, 110.32872 | audit | 1 |
| 2 | `71163272` | (unnamed) | 14.9 m | residential | 1.5548, 110.35603 | audit | 1 |
| 3 | `71043076` | (unnamed) | 28.4 m | tertiary | 1.55511, 110.35154 | audit | 1 |
| 4 | `233940806` | Jalan Hospital | 23.7 m | tertiary | 1.5449, 110.33932 | audit | 1 |
| 5 | `129145587` | (unnamed: Jalan Matang) | 67.4 m | primary | 1.55637, 110.3243 | audit | 1 |
| 6 | `68323813` | (unnamed: Jalan Tan Sri Datuk Ong Kee Hui × Jalan Taman Budaya) | 50.8 m | secondary | 1.54858, 110.34528 | audit | 1 |
| 7 | `654986526` | (unnamed) | 11.9 m | residential | 1.53877, 110.36227 | audit | 1 |
| 8 | `637464804` | (unnamed) | 16.9 m | residential | 1.56, 110.35146 | audit | 1 |
| 9 | `69063568` +7 | (unnamed: Jalan Abell × Jalan Padungan × Jalan Central Timur) | 105.3 m | primary | 1.55356, 110.35927 | audit | 1 |
| 10 | `234205228` | (unnamed: Lorong Satok 7 × Lorong Rubber 10) | 14.7 m | residential | 1.55216, 110.33517 | audit | 1 |
| 11 | `69353531` | (unnamed: Lorong Nanas No. 4 × Jalan Rambutan × Lorong Rubber 3) | 23.6 m | residential | 1.55008, 110.33614 | audit | 1 |
| 12 | `233689881` +3 | Bulatan Engleham | 148.3 m | primary | 1.55249, 110.34925 | audit | 1 |
| 13 | `234855089` +2 | (unnamed) | 32.1 m | tertiary | 1.55926, 110.32565 | audit | 2 |
| 14 | `235320887` | (unnamed: Jalan Petanak × Jalan Blacksmith) | 47.4 m | tertiary | 1.55561, 110.36176 | audit | 2 |
| 15 | `243958214` | (unnamed: Jalan Ang Cheng Ho) | 13.6 m | residential | 1.55315, 110.36315 | audit | 2 |
| 16 | `102631452` | (unnamed: Jalan Demak × Jalan Tun Salahuddin) | 137.8 m | trunk | 1.56603, 110.35635 | audit | 2 |
| 17 | `243958287` | (unnamed: Jalan Ang Cheng Ho × Lorong Ang Cheng Ho 7) | 14.2 m | residential | 1.55307, 110.36476 | audit | 2 |
| 18 | `640004980` | (unnamed) | 20.2 m | service | 1.56776, 110.35643 | audit | 2 |
| 19 | `129145455` | Bulatan Datuk Patinggi Abang Haji Abdillah bin Datuk Bandar Abang Haji Mohammad Kassim | 163.4 m | primary | 1.57164, 110.35128 | audit | 2 |
| 20 | `54244417` | Bulatan Datuk Temenggong Abang Kipali bin Abang Akip | 174.3 m | trunk | 1.56889, 110.32092 | audit | 2 |
| 21 | `1270315300` | (unnamed: Lorong Darul Hana Utara 2 × Lorong Darul Hana Utara 2A × Lorong Darul Hana Utara 2B) | 16.6 m | residential | 1.56715, 110.36639 | audit | 2 |
| 22 | `1270318171` | (unnamed: Lorong Darul Hana Utara 2A × Lorong Darul Hana Utara 2A 4 × Lorong Darul Hana Utara 2A 1) | 14.8 m | residential | 1.56833, 110.36653 | audit | 2 |
| 23 | `1270320592` | (unnamed: Lorong Darul Hana Utara 2A × Lorong Darul Hana Utara 2A 6 × Lorong Darul Hana Utara 2A 3) | 17.9 m | residential | 1.56888, 110.36658 | audit | 2 |
| 24 | `1186659753` | (unnamed: Lorong Darul Hana Utara 2B 6 × Lorong Darul Hana Utara 2A 2B) | 15.1 m | residential | 1.56488, 110.36971 | audit | 2 |
| 25 | `1270358627` | (unnamed: Lorong Darul Hana Utara 2A 10 × Lorong Darul Hana Utara 2A 8 × Lorong Darul Hana Utara 2A) | 24.6 m | residential | 1.56956, 110.36664 | audit | 3 |
| 26 | `1270362185` | (unnamed: Lorong Darul Hana Utara 2A 2B × Lorong Darul Hana Utara 2B 1) | 14.8 m | residential | 1.56632, 110.36942 | audit | 3 |
| 27 | `1270356141` | (unnamed: Lorong Darul Hana Utara 2A × Lorong Darul Hana Utara 2A 12 × Lorong Darul Hana Utara 2A 9) | 17.8 m | residential | 1.57026, 110.36669 | audit | 3 |
| 28 | `1270362184` | (unnamed: Lorong Darul Hana Utara 2A 2B × Lorong Darul Hana Utara 2A 2 × Lorong Darul Hana Utara 2A 2A) | 15 m | residential | 1.56757, 110.36953 | audit | 3 |
| 29 | `1270356148` | (unnamed: Lorong Darul Hana Utara 2A × Lorong Darul Hana Utara 2A 14 × Lorong Darul Hana Utara 2A 11) | 17.2 m | residential | 1.57083, 110.36674 | audit | 3 |
| 30 | `187775282` | (unnamed: Jalan Pending) | 29.1 m | primary | 1.55037, 110.3727 | audit | 3 |
| 31 | `129613881` | (unnamed) | 46.3 m | residential | 1.58, 110.34659 | audit | 3 |
| 32 | `1270356150` | (unnamed: Lorong Darul Hana Utara 2A × Lorong Darul Hana Utara 2A 16 × Lorong Darul Hana Utara 2A 13) | 17.2 m | residential | 1.5714, 110.36678 | audit | 3 |
| 33 | `1270358626` | (unnamed: Lorong Darul Hana Utara 2A 12 × Lorong Darul Hana Utara 2A 10B) | 14.7 m | residential | 1.57014, 110.36823 | audit | 3 |
| 34 | `1270358625` | (unnamed: Lorong Darul Hana Utara 2A 14 × Lorong Darul Hana Utara 2A 10B) | 14.5 m | residential | 1.57072, 110.36827 | audit | 3 |
| 35 | `129613869` | Bulatan Datuk Menteri Abang Haji Mohammad Zin bin Haji Salleh | 170.4 m | trunk | 1.57816, 110.3326 | audit | 3 |
| 36 | `54254288` | Bulatan Datuk Amar Abang Haji Suleiman bin Haji Taha | 171.9 m | trunk | 1.57985, 110.3513 | audit | 3 |
| 37 | `1270358624` | (unnamed: Lorong Darul Hana Utara 2A 2A × Lorong Darul Hana Utara 2A 16) | 15 m | residential | 1.57125, 110.36922 | audit | 4 |
| 38 | `833615114` +1 | (unnamed: Jalan Datuk Abang Abdul Rahim) | 27.8 m | tertiary | 1.55245, 110.37505 | audit | 4 |
| 39 | `828966941` | (unnamed) | 16.9 m | residential | 1.57152, 110.37492 | audit | 4 |
| 40 | `129613946` | (unnamed: Jalan Tan Sri Abang Ikhwan Zaini) | 89.7 m | secondary | 1.58386, 110.31706 | **new**, S2 north, cut by the map edge | 4 |
| 41 | `129613891` | (unnamed: Jalan Semariang) | 70.2 m | primary | 1.5838, 110.33259 | **new**, S2 north, cut by the map edge | 4 |
| 42 | `129145462` | (unnamed: Jalan Bako × Jalan Demak × Jalan Diplomatik) | 131.1 m | trunk | 1.58097, 110.37072 | **new**, S2 north | 4 |
| 43 | `832758437` | (unnamed) | 36.9 m | tertiary | 1.53317, 110.34399 | **new**, S2 south | 4 |
| 44 | `272510294` | (unnamed) | 25 m | residential | 1.53112, 110.34736 | **new**, S2 south | 4 |
| 45 | `646362902` | (unnamed) | 14.3 m | residential | 1.53078, 110.366 | **new**, S2 south | 4 |
| 46 | `69424498` | Bulatan Uplands | 214 m | primary | 1.53043, 110.35922 | **new**, S2 south | 4 |
| 47 | `272513005` | (unnamed) | 24.2 m | residential | 1.53013, 110.34738 | **new**, S2 south | 4 |
| 48 | `833973488` | (unnamed) | 15.4 m | service | 1.52852, 110.37076 | **new**, S2 south | 4 |
| 49 | `644888081` | (unnamed) | 18.6 m | service | 1.52662, 110.3673 | **new**, S2 south | 5 |
| 50 | `644850765` | (unnamed) | 5.3 m | service | 1.5256, 110.34808 | **new**, S2 south | 5 |
| 51 | `68194492` +9 | Bulatan Batu Tiga | 173.1 m | trunk | 1.52089, 110.33657 | **new**, S2 south | 5 |
| 52 | `835848794` | (unnamed) | 13 m | service | 1.51792, 110.33042 | **new**, S2 south | 5 |
| 53 | `269786448` | (unnamed) | 11.8 m | service | 1.51581, 110.31508 | **new**, S2 south, outside the built map | 5 |
| 54 | `172052001` | Lorong Song 1B2A | 23.8 m | residential | 1.51281, 110.37371 | **new**, S2 south | 5 |
| 55 | `68024679` | Bulatan Taman Hui Sing | 92.4 m | trunk | 1.51232, 110.34368 | **new**, S2 south | 5 |
| 56 | `836529329` | (unnamed) | 16.9 m | residential | 1.51086, 110.35429 | **new**, S2 south | 5 |
| 57 | `352467724` | (unnamed: Jalan Dogan × Jalan Arang × Lorong Arang 13) | 17.1 m | residential | 1.51037, 110.32772 | **new**, S2 south | 5 |
| 58 | `69354461` | (unnamed: Jalan Stutong × Jalan Stutong Baru × Jalan Setia Raja) | 101.6 m | primary | 1.50507, 110.37377 | **new**, S2 south | 5 |
| 59 | `190532532` | Bulatan Kenyalang | 198.8 m | trunk | 1.50395, 110.3481 | **new**, S2 south | 5 |
| 60 | `566860316` | (unnamed: Jalan Saradise) | 28.2 m | secondary | 1.50391, 110.36078 | **new**, S2 south | 5 |
| 61 | `739841104` | (unnamed) | 26.8 m | residential | 1.50144, 110.33825 | **new**, S2 south | 6 |
| 62 | `274928894` | (unnamed: Lorong Kampung Cemerlang 1) | 25.9 m | residential | 1.50056, 110.35082 | **new**, S2 south | 6 |
| 63 | `836831083` | (unnamed) | 22.1 m | tertiary | 1.49908, 110.35987 | **new**, S2 south | 6 |
| 64 | `233129195` | (unnamed) | 27.7 m | service | 1.47962, 110.33925 | **new**, S2 south | 6 |

## S1's list: Claude's first pass, adopted by the owner (written by Claude, not marked cell by cell)
From the sheets, with the suspects opened at full size. The small-ring and sliver rows rest on a few close looks, not on
a look at each one.

| Priority | # | Category | What looks wrong |
|---|---|---|---|
| 1 | 53 | chunk clipping | Nothing there at all: both shots are empty. The ring is west of the built chunk grid |
| 1 | 40, 41 | chunk clipping | Cut by the map edge: part of the ring ends in blank grey |
| 1 | 52 | other (building on the ring) | No roundabout to be seen: a large building covers it and the road runs into its glass front |
| 1 | 62, 45 | other (building on the road) | A building crowds the approach (#62: a stilt house with its posts at the lane; #45: a wall at the lane's edge) |
| 1 | 20 | lines across the island | The underpass ways still cross the island as flat road strips with plain grey wall slabs |
| 2 | 36, 55, 51 | other (building in the island) | A house or slab stands on the island (#36: two, one 414 m²). All are machine-detected footprints (Google Open Buildings), not mapped in OSM |
| 2 | 1, 56, 25 | splitter islands | Small pale triangles or slivers loose in the asphalt that read as litter, not as islands |
| 2 | 2, 7, 10, 15, 17, 21-24, 26-29, 32-34, 37, 39, 45, 48, 56, 57 | kerb / island shape | Small rings: a flat green dot with little or no visible kerb, in an angular patch of asphalt; one palm as wide as the island |
| 2 | 50 | island shape | 5 m "ring": no island, just a blob of asphalt with a dot |
| 2 | 1, 56 (more in the code table) | other (lamp in the island) | A street lamp stands on the island |
| 3 | 46, 59, 51 | lines across the island | Flyovers cross the island (bridges in OSM, so probably right). From above, hard dark green strips beside the decks look wrong; #46 also has a `trunk` way across it that is not tagged as a bridge |
| 3 | 9 | lines across the island / other | Two roads cross the island (mapped `primary`, probably real); yellow box paint lies on the ring |
| 3 | 12 | island shape | Reads as a city block with buildings, not a roundabout (the mapped shape and Transit Inn are real) |
| 3 | 25, 61, 38 | island shape | Long or egg-shaped island; #25 reads as a stretch of median between side streets |
| 3 | 16, 19, 35, 42, 46, 51, 58, 59 | other (planting) | The large islands carry the same even scatter of palms and shrubs and look machine-planted |

I saw no tree standing in a carriageway. Give-way lines show on the entries I looked at; I did not check them arm by arm
(`list.json` has the count per ring: #35 has 2 for 8 arms, #40 and #52 have 1, #53 none).

## Where each kind of fault likely comes from (a starting point for S1)
Read from the code and the data; **none was proved by changing code**.

| Fault | Likely place |
|---|---|
| Map edge (40, 41, 53) | `DATA_BBOX` (`src/world/config.ts`) and the chunk grid from `tools/generate-world/build.ts`: no chunk exists west of x = -3072 or north of z = -2816, though ring ways are fetched beyond. `clipPolysToChunks` in `build-roads-true.ts` drops what has no chunk. A data / bbox decision, not road geometry |
| Building on ring or road (52, 62, 45) | OSM / Overture footprints against class-default road widths (`roadWidthTrue` in `osm.ts`). `build-roads-true.ts` only subtracts buildings from the island polygon; nothing removes or trims a building over a carriageway. A scan (road centre and edges inside a footprint near the ring) also flagged 8, 9, 12, 20, 46, 54, 55, which I did not confirm by eye |
| Building in the island (36, 51, 55) | Overture machine footprints (`s: 2` in the chunk data) kept by `build.ts`; candidates to drop inside a ring |
| Lamp in the island | `build-streetscape.ts` §2a places lamps clear of roads only, and runs before `build-roads-true.ts` makes the islands. `rbi` polygons holding a street lamp: 1, 3-6, 9, 11-14, 16, 17, 20, 21, 23, 25, 27, 29, 31, 32, 35, 38-41, 43, 44, 46, 47, 51, 54-63 (on big islands crossed by roads some lamps are legitimate) |
| Island kerb hard to see | `buildKerbedPolys` (`src/world/RoadBuilder.ts`): the kerb wall is `quad()`, single-sided, its facing following the ring's winding, so it may face into the island; the 0.2 m top lip is only 8 mm above the turf cap (`topH = KERB_H - 0.008`, `KERB_H` 0.13 in `StreetEdges.ts`) and may be covered on uneven ground. Check both |
| Loose splitter slivers | `build-roads-true.ts` splitter wedge: carriageway ribbons are cut out of it and any remainder from 1.8 m² is kept, then paved by `buildKerbedPolys(..., grassTop=false)`. A minimum width would remove them |
| Underpass lines (20) | `tpr` portals (`build-roads-true.ts` §3) and their drawing in `RoadBuilder.ts`; the non-tunnel `trunk` ways across the island are drawn at grade |
| Dark strips by flyovers (46, 59, 51) | Deck shadows or the ground under ramps (`bridgeStructure` in `RoadBuilder.ts`, `TerrainBuilder.ts`): not diagnosed |
| Small-ring apron and island size | `TRUE_ROUNDABOUT_DEFAULTS` (`osm.ts`, 5.6 m residential) and the island cut (`hwRing + 0.04`); junction corner fillets in `RoadBuilder.ts` |
| Tiny ring (50) | OSM data (a 5 m `service` loop); perhaps no roundabout treatment under about 8 m |
| Yellow box on the ring (9) | `build-streetscape.ts` §2b': a box on the junction nearest each mapped signal, with no roundabout exception |
| Island planting | `VegetationBuilder.ts` (a central palm plus a 13 m grid inside `rbi`) |

I saw no fault I could pin on `StreetEdges.ts` (it skips drains inside islands) or `TerrainBuilder.ts` (it paints islands
green).
