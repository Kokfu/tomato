# S2: Grow the map south

Branch `claude/perf-south-s2-dde55c`, from the merge tip `7a984af` (P0–P3, night 3, the icons). **Status: in progress.**

## The new area

`DATA_BBOX` (`src/world/config.ts`): south 1.535 → **1.476**, north 1.580 → **1.584**; west 110.315 and east 110.380 unchanged.
The origin (1.5585 N, 110.3445 E) is unchanged, so every chunk key, hand-built place, tour camera and save keeps its
coordinates. Whole chunks: x −12..14, z −11..34 = **1,242 chunks** (was x −12..14, z −9..9 = 513), 6.912 × 11.776 km
= 81.4 km² (was 33.6 km²), 2.42× the old map.

## Data (fetched 2026-11-28)

The pre-S2 caches were copied from the main checkout's `data-src/` (never changed) and backed up in this worktree's
`data-src/backup-pre-s2/` before anything was overwritten.

- **OpenStreetMap** (`tools/extract-map-data/fetch-osm.ts`): 3 × 5 tiles of about 2.2 × 2.4 km (the old map used 3 × 2
  of the same size) × 4 feature groups = 60 Overpass requests. Each tile is cached under a name carrying its own bbox,
  so the old 3 × 2 parts (kept) are never mistaken for new tiles; `--resume` continues after a time-out.
  overpass-api.de was at capacity all afternoon (502), so `maps.mail.ru`'s Overpass mirror was added as a second
  endpoint. The `poi` group now also asks for `aeroway=*` (runway, taxiways, apron, terminal, gates) for S3; the
  generator draws none of it yet.
- **Overture Maps buildings and places**: the same release as before, **2026-10-21.0** (2026-11-18.0 also exists), on
  purpose: every one of the 32,733 old building features is in the new extract unchanged, so the old city's
  machine-detected footprints cannot move. 69,045 building features in the new box.
- **Copernicus DEM GLO-30**: the cached tile N01 E110 covers 1–2 N, 110–111 E, so the new box needed no new download.

## The generator is deterministic

Before the new data: the whole chain (`npm run data:build`, 20 s) re-run with the **old** bbox and the **old** data gives
513 of 513 chunks semantically identical to the committed ones (11 differ only in the key order inside a building
record; `tools/dev/s2-chunk-diff.mts` compares canonical JSON). So every difference below comes from the box or the data.

With the **new** bbox and the **old** OSM data, 460 of the 513 old chunks are identical; the 53 that differ are exactly
the two old edge rows (z = 9 and z = −9), in `ctx` (neighbouring roads within 100 m, now present), furniture in 7 and one
road and its deck in `5_9`. Interior chunks do not change from the growth itself.

## For S3: how OpenStreetMap maps the four places (data of 2026-11-28)

In S2 all four are ordinary generated city: OSM and Overture footprints drawn by the shared classifier and atlas, mapped
roads, no hand-built kit. `aeroway=*` ways are now in the OSM cache (`poi` group) but the generator ignores them.

### Kuching International Airport (1.479–1.497 N, 110.334–110.377 E)
- **Terminals** (`aeroway=terminal`, all buildings): way `166193440` "KIA Main Terminal (Landside)"
  (`building=airport_terminal`, `layer=1`, centre 1.4874, 110.3417), `233136282` "KIA Airside" (1.4869, 110.3419),
  `233135707` "VVIP Terminal", `233136922` "Hornbill Skyways" (`building=airport_terminal`), `233137197` "Police Air Wing".
- **Control tower** way `1359331041` (`aeroway=tower`, `building=yes`, 1.4878, 110.3437); about 20 **hangars**
  (`aeroway=hangar` + `building`, ways `13593310xx` / `13593533xx`) north of the runway at 1.480–1.489 N.
- **Kerb roads:** way `232514898` "Departure Hall" (`highway=unclassified`, one-way, 1.4891, 110.3434 → 1.4879, 110.3422)
  and `233113972` "Arrival Hall" (one-way, 1.4895, 110.3432 → 1.4879, 110.3392). Scenario G ends in the middle of the
  Departure Hall way. Access: trunk `190534057` / `69435916` "Jalan Masuk ke Lapangan Terbang Kuching" (one-way pair),
  `233138126` Jalan Lapangan Terbang (`trunk_link`), and `233128592` "Airport Perimeter Road" (tertiary).
- Nearby, in the same tiles: Kuching Sentral (way `233102161`, `shop=mall`, 4 levels) and its bus station
  (`545672101`), Raia Hotel (`1104438581`).
