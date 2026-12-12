# Boss data-src (lane 1b), 2026-12-12

`D:\Projects\tomato\data-src` now holds the whole city's source data (DATA_BBOX 1.476-1.5863 N, 110.3145-110.38 E).
Worktrees link to it: `cmd /c mklink /J data-src "D:\Projects\tomato\data-src"` (remove the worktree's own
`data-src\overrides` first; the main checkout's copy is the same tracked file).

| Folder | Fetched with | What |
|---|---|---|
| `osm/kuching.json` | `fetch-osm.ts` (5 resumes: Overpass 502/504 all night) | 27,790 elements, OSM base 2026-12-11T19:05Z |
| `osm/pois.json`, `osm/street.json` | `fetch-pois.ts`, `fetch-street.ts` | 3,291 POIs (base 2026-12-12T04:19Z), 55 bus stops |
| `overture/buildings.geojsonl`, `places.geojsonl` | `overturemaps` CLI 1.0.3 in `data-src/venv`, **release 2026-10-21.0** (the release the committed world used; `fetch-overture.ts` alone takes the newest, 2026-11-18.0) | 70,451 buildings; 14,696 places |
| `dem/` | `fetch-dem.ts` | Copernicus GLO-30 tile N01 E110 |
| `openbuildings/` | `fetch-openbuildings.ts` | Open Buildings 2.5D 2023, 1 m |
| `canopy/` | `fetch-canopy.ts` | Meta/WRI CHM v2 |
| `sentinel2/` | `fetch-sentinel2.ts` | `s2_world.bin` |

Not reproduced: `grow-report.json` (written by `grow-strips.ts`, not needed). OSM is a fresh fetch, not the extract the
committed chunks were built from, so **do not run `npm run data:build`** expecting the same world: chunk files would
change (see the S2 notes on byte-stable chunks). Generators that only read data-src (as `build-fruit.ts`) are fine.

## build-fruit.ts

`src/play/fruitSellers.json`: 8 -> **11** fruit sellers; the 3 new ones are in the south (Jalan Benggang, Jalan Batu
Kawa, Lorong 3), which the old north-only extract missed (HANDOFF open issue). `tests/unit/econ-e12b-durian.test.ts`
re-pinned to 11 (3 south of z 3500). Unit 948/948; `econ-e12b` e2e 2/2.

With the full data-src the two unit tests that read `data-src/osm/kuching.json` (landmarks, n2-m2-roads) pass again.
