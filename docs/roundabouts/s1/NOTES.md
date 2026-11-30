# S1 notes: fix the roundabouts

2026-11-30, branch `claude/roundabouts-s1-66f5d0` from `dd61eed` (S0 and the owner's list). The owner's list is S0's
first pass ("Use your first pass", recorded in `dd61eed`). Every fix is in the generator or the renderer, none by hand
for one roundabout, and no `data-src/overrides/roads.json` entry was needed: no fault was in one roundabout's OSM data.

**Sheets for the owner:** `sheet-1.jpg` to `sheet-4.jpg` (22 fixed roundabouts: before / after from above, then before /
after at a driver's eye, S0's camera and framing) and `sheet-5.jpg` (40, 41, 53 before / after the map growth, below; cells in `cells-grow.json`). Shots in `before/shots/` and `after/shots/` (only the cells on the
sheets are kept; `tools/dev/roundabouts-s0.mts shoot` re-makes the rest).

## What was fixed, and why it was wrong

| # | Fault (S0's list) | Cause, confirmed in the data | Fix (file) |
|---|---|---|---|
| 52 | P1: a building covers the ring | OSM way 1055706257 (`building=apartments`, `layer=1`) is mapped over its own 13 m drop-off ring; nothing trimmed a building off a carriageway | Mapped outlines are trimmed by the ring carriageway (+0.5 m kerb). The block keeps its other 7,625 m2 and gets a round bay over the ring (`tools/generate-world/roundabout-clear.ts`, `build.ts` §2c) |
| 62, 45 | P1: a building crowds the approach | Machine-detected footprints: #62's stilt house 1.4 m from the lane edge (its posts and eaves over the drain) and its neighbour 11 % on the lane; #45's 36 m2 footprint 30 % on the approach. `overture.ts` drops one only from 50 % on a carriageway | Within 35 m of a ring, machine outlines keep 2 m from the carriageway (drain and verge): trimmed (#62: 4 and 40 m2), or dropped when less than half or under 12 m2 is left (#45) (same files) |
| 36, 51, 55 | P2: a house on the island | Google footprints inside the ring (no centre line crosses them, so conflation kept them) | A machine footprint inside a ring is dropped, unless the ring also holds a mapped building (a city block: Bulatan Engleham, #12, keeps Transit Inn and its other footprints) |
| 20 | P1: underpass lines across the island | The underpass is mapped as `tunnel=yes, layer=-1` under the ring plus five untagged trunk ways between, the open cut in the island; untagged ways were drawn at grade, with portal ramps and walls at both ends | `osm.ts` `markOpenCuts`: a small group of carriageways reachable only through deep tunnels (shares no node with the rest of the network, touches deep tunnels at 2+ nodes) is tagged like the tunnels around it. On this map it matches exactly those five ways (pinned in a test). Island-side portals 22 → 13; ambient traffic already skipped tunnels, so no driving changes |
| 1, 25, 56 (and 4, 13, 43 ...) | P2: loose pale slivers | Two things: splitter remnants of 1.8-7 m2 left after the arms are cut out, and the concrete verge paint of a one-way entry / exit pair filling the gap between them | Splitters need ≥ 8 m2 and a thickness ≥ 1.2 m (hull width or 4 × area / perimeter). Where no kerbed splitter fits, the gap becomes a painted ("ghost") island: surfaced like the carriageway, outline painted white (`build-roads-true.ts`, new chunk field `gis`, `RoadBuilder.ts`). 72 → 54 kerbed splitters, 29 painted islands |
| 1, 56 and most rings | P2: a lamp on the island | `build-streetscape.ts` §2a puts lamps on alternating sides of every street, the ring included | A lamp on an island whose nearest carriageway is the ring is mirrored to the outer verge, or moved up to 9 m round it when an arm is there; dropped only when no clear spot exists (`build-roads-true.ts` §1b): 100 moved, 11 dropped. Lamps beside roads that cross a big island stay (#46, #59) |
| 2, 7, 10, 15, 17, 21-24, 26-29, 32-34, 37, 39, 45, 48, 56, 57 | P2: small ring = flat green dot | The kerb (0.13 m, 0.2 m top) was there but low, and the central palm's crown (2.6-3.7 m radius) covered the 4 m island from above | Island kerbs 0.22 m with a 0.3 m painted top (medians and splitters unchanged); an island under 110 m2 gets a low tree instead of the palm (`RoadBuilder.ts`, `VegetationBuilder.ts`) |
| 50 | P2: 5 m ring, a blob with a dot | A 5.3 m `service` loop: no room for an island, the "dot" was ground showing through a 0.4 m hole in the asphalt | A ring with no island becomes a mini-roundabout: a flush white disc (new chunk field `mrb`, `RoadBuilder.ts`) |
| 16, 19, 35, 42, 46, 51, 58, 59 | P3: machine-like planting | A 13 m jittered grid over every large island | Islands > 2,500 m2 are thinned by a smooth 45 m noise into clumps (each with a rain tree) and open lawn (`VegetationBuilder.ts`) |

## Owner's agreement (2026-12-01)

The owner looked at all five before/after sheets (`sheet-1.jpg` to `sheet-5.jpg`: the 21 fixes in ca4a679 and 40, 41,
53 after the map growth in 048b408) and answered **"Agree, close S1"**. S1 is closed; nothing was pushed or merged.

**Still open after S1:**
- **Traffic unit-test host:** in `traffic`'s "a signal at every junction" test, two approaches can get green into the
  same street at once (signal nodes take no hold). S1's fix stops the deadlock breaker from making it worse; the merge
  itself is a follow-up. In the game, signals come from `signals.json` junction boxes.
- **#41's island is bare grass** where the cut-off version (before the growth) had palms: the whole island's planting
  now follows the island rules. The owner was told and asked for no change.
- **Phone A/C stay above S2** by about 1.1-1.7 ms on the S0, ca4a679 and grown builds alike, each benched the same day
  as the others: a note on the phone's condition since S2's evening, not an S1 cost.

## What is left, and why

- **40, 41, 53: fixed by growing the map (owner: "Grow both (c)")**, see "Map growth" below. Before, the chunk grid
  (the whole chunks inside `DATA_BBOX`) ended at z = -2,816 and x = -3,072: #40 and #41 crossed the north edge (they
  reach 1.5843 N), #53 (110.31502 E) lay west of the last whole column.
- **P3, the dark strips by the flyovers (46, 59, 51, 9): not a fault.** They are the decks' own shadows on the lawn
  (the ramps are elevated); kept. #46's `trunk` across the island is a real road; #9's two roads too.
- **#9's yellow box on the ring** and odd island shapes (#12 is a mapped city block, #25 a long island, #61, #38): not
  changed; the shapes are the mapped ones.
- **Painted islands and the mini disc live in one chunk** (the one holding their centre): at a chunk border the far
  chunk's detail level decides whether they show. Far away (low-detail chunks) the old verge paint still shows.
- The angular asphalt around small rings (junction corner fillets) is unchanged.

## Map growth for 40, 41 and 53 (owner: "Grow both (c)")

`DATA_BBOX` north 1.584 → **1.5863**, west 110.315 → **110.3145** (`src/world/config.ts`; origin unchanged, so every
chunk key, hand-built place, tour camera and save keeps its coordinates). Chunks x −13..14, z −12..34: **1,242 → 1,316**
(one row north, one column west and their corner).

**Only the two new strips were fetched** (`tools/extract-map-data/grow-strips.ts`, new; log `raw/grow-strips*.txt`):
north 1.584–1.5863 N × 110.3145–110.38 E and west 1.476–1.584 N × 110.3145–110.315 E, with the same Overpass queries
as the whole-map fetch (now shared in `overpass-queries.ts`) and the same Overture release, 2026-10-21.0. Cached
elements come first and win, so the old map keeps S2's OSM data (2026-11-28) and footprints exactly; the strips are
OSM of **2026-11-30T09:53–10:31Z** (each tile checked against the 3-day staleness limit; overpass-api.de was at
capacity again, two resumes from the cached parts). Added: 363 OSM elements (27,419 → 27,782), 27 POIs, no bus stop,
1,406 Overture buildings (69,045 → 70,451), 93 Overture places. The pre-growth caches are in
`data-src/backup-pre-s1grow/` (not in git).

**The old map did not change:** `tools/dev/s2-chunk-diff.mts` against the ca4a679 chunks (`raw/chunk-diff-grow.json`):
1,180 of 1,242 identical; the 62 that differ are all in the old edge row (z = −11) and column (x = −12), in `ctx`
(neighbouring roads within 100 m, now present; 62), furniture (8: lamps and signs following the edge roads), and two
chunks' road and deck (`-12_12`, `-12_13`: ways 645286276/8/80, same OSM, their neighbours now exist). No building
changed; no interior chunk changed. 65 roundabout groups (64), 66 islands; the S1 rules apply to the new ones
(23 trimmed, 5 dropped as before; lamps moved 100 → 104).

| | ca4a679 | grown |
|---|---|---|
| Chunks | 1,242 | **1,316** |
| Chunk files | 13.02 MB (gzip 4.67) | 13.64 MB (gzip 4.89) |
| Place files | 786, 1.97 MB | 820, 2.00 MB |
| Whole-map files (drive and walk graphs, height, overview, signals, ...) | 3.38 MB (gzip 1.32) | 3.54 MB (gzip 1.39) |
| **All map data** | 18.37 MB | **19.17 MB (+0.80 MB)** |

#40 (89.7 m, secondary), #41 (70.2 m, primary) and #53 (11.8 m, service) are whole: islands, kerbs and arms, no
building over a ring, no ring lamp on an island (`tools/dev/roundabouts-s1-probe.mts --only=40,41,53`). #53 sits about
60 m from the new west edge (the edge shows in its top-down shot).

**Pinned tests, each checked on the ca4a679 data with this code first** (the grown data swapped out, all 20 tests of the
three files pass): `v9-arcade`'s digest of every chunk with buildings (the new chunks add buildings: re-pinned);
`n3-m2-places` "chunk borders", night 2's flag-off border-flip ratio 1.400 → 1.340 with the new edge pairs (2,579 →
2,764; threshold 1.35 → 1.3, the flag-on bound unchanged); `traffic` "vehicles do not drive into each other (a signal at
every junction)": below.

**A traffic fault the growth exposed (fixed in `src/life/traffic.ts`).** The drive graph is renumbered by the growth, so
the test's seeded traffic changed: 478 overlapping samples of 26,805 (1.8 %, limit 1 %), almost all three cars stacked
at one spot in the suburb (−1750, 980), far from the new strips. Cause: in that test every junction is a signal; two
cars from two approaches got green together at a Y merge and entered the same street side by side (signal nodes take
no "hold", so neither yields). Each then counted the other as its blocker, the deadlock rule saw a ring of two, and
after 8 s **both** were let through and ignored **every** vehicle, so both drove into the car waiting at the red line.
The ca4a679 graph had the same spot with the same ids, for 6 samples. Fix: only one vehicle of a deadlock ring is let
through, and it ignores only the ring's vehicles (`Vehicle.through`); it still brakes for the queue at the line. 0.7 %
after (179 of 25,377), and on the ca4a679 data unchanged (it never formed a ring there). **Left (follow-up):** the
merge itself, two approaches green into one street at once in the synthetic every-junction-a-signal host (in the game
signals come from `signals.json` junction boxes).

## Traffic still goes round
- N2-M3 give-way scenes and the life and driving specs: `signals.spec.ts`, `m6-life.spec.ts`, `driving.spec.ts`
  15/15 (desktop-1920).
- `tools/dev/roundabouts-s1-traffic.mts`: the player stands on an approach of nine fixed rings (1, 20, 25, 45, 50, 51,
  52, 56, 62) for 45 s on each build. **0 vehicles stuck (still ≥ 25 s) on either build**; vehicles through the ring
  after / before: 9/8, 24/20, 10/7, 4/4, 0/0, 22/23, 0/0, 5/1, 1/1 (50 and 52 are dead-end service loops traffic never
  enters). The longest waits (13 s) are cars stopping for the player standing in the road, on both builds.
- The drive graph changed only where the open cut is now tunnel (145,818 → 145,782 edge ints, 39,648 → 39,632 node
  ints); `graph.json` and `drive-graph.json` of the final build are byte-identical to the build the probe drove.
- After the map growth (the traffic fix in), the same probe at the nine rings plus 40, 41 and 53 (`raw/traffic-grow.txt`):
  **0 stuck at all twelve**; through the ring 10, 25, 8, 1, 0, 22, 0, 7, 2 and #40 2, #41 4, #53 0 (a service loop
  traffic never enters); longest waits 3-20 s (cars stopping for the player in the road). `signals.spec.ts` and the
  N2-M3 give-way scenes are in the full e2e run below.

## Checks
- Typecheck clean. Unit tests **414/414** (new `tests/unit/s1-roundabouts.test.ts`, 4 tests; each fails on the S0 data).
- Two unit tests pinned to the old data, both checked on the S0 data with this code first (they pass there):
  `v9-arcade` (digest of every chunk with buildings; 23 trimmed and 5 dropped footprints move it) and `n3-m2-places`
  "chunk borders" (night 2's flag-off border-flip ratio 1.401 → 1.400, 2 pairs fewer; the threshold 1.4 → 1.35).
- `npm run data:validate` 11/11: trimmed footprints are checked to lie inside their source outline instead of vertex
  by vertex (2 mapped, 21 machine-detected).
- The generator is deterministic: S1's code without its changes reproduced the committed data byte for byte (only
  timestamps differ).
- `worker-compare` (Low and Medium, the usual places plus seven fixed rings): only the known differences, as on the S0
  build (the sign texture's `flipY`, kerbs and roads at a chunk border, varying run to run). An intermittent
  `glGetProgramiv` warning appears on the S0 build too (2 of 3 runs).
- Code review by a subagent: no crash or data corruption; fixed what it found (lamps now also avoid splitters, painted
  islands and the ring itself; island size no longer judged on chunk pieces; a vacuous test rewritten; the sliver
  metric; painted islands suppress the arms' kerbs; roof canopies do not make a "city block"; open-cut connectivity
  counts shallow tunnels).
- e2e full suite **179/179** (desktop-1920, laptop-1366, mobile-390, mobile-360), no re-runs needed (ca4a679).
- After the map growth: typecheck clean, unit **414/414**, `data:validate` 11/11, e2e full suite **179/179**, no re-runs needed.
- `worker-compare` after the growth (Low and Medium, the usual places, seven rings and the spots of 40, 41, 53;
  `raw/worker-compare-*`): the same two known kinds as on the ca4a679 build run the same afternoon (the sign texture's
  `flipY`; roads, kerbs and furniture at a chunk border, in chunks that change run to run): ca4a679 Low 4 / Medium 7
  border chunks of 226 / 365, grown 16 / 14 of 275 / 438 (more chunks visited, four of them on the new edge). Nothing
  else.
- Code review of the growth (a subagent): fixed a run of `grow-strips.ts` that fails part-way not being resumable (the
  bbox every strip is worked out from is now written last), an unchecked meta rewrite, and `fetch-street.ts`'s retry
  backoff (3 s, as before the shared module). Noted, not changed: a deadlock whose released vehicle then meets a queue
  feeding the ring can take another 8 s round to clear (the old rule cleared it at once, by letting every vehicle
  through everything).

## Phone (Huawei STK-L22, Low, adaptation on, `--settle=60`, day, 3 cold runs)

| Scene | S1 final, p95 per run | median | S2 (budget +0.5) | S0 build, same afternoon |
|---|---|---|---|---|
| A stationary | 34.6 / 34.7 / 34.4 | **34.6** | 33.0 (33.5) | 34.6 / 34.4 / 34.6 → **34.6** |
| C block loop | 33.4 / 33.2 / 33.4 | **33.4** | 32.0 (32.5) | 33.3 / 33.2 / 33.4 → **33.3** |
| E central loop | 29.6 / 30.3 / 30.4 | **30.3** | 29.9 (30.4) | |
| F fast trunk | 30.0 / 29.1 / 28.8 | **29.1** | 30.1 (30.6) | |
| G airport | 29.7 / 29.5 / 29.5 | **29.5** | 30.1 (30.6) | |

**A and C miss the letter of the budget (+1.6 and +1.4 ms over S2), but S1 costs nothing there:** the S0 build,
benched right after on the same phone, gives the same 34.6 and 33.3 ms. The phone ran about 1.5 ms slower in the old
town this afternoon than on S2's evening (thermal readings normal, `thermalStatus` 0). E, F and G are within budget.
Frames over 100 ms: 0-1 per scene per run, on both builds. Raw: `raw/day/`, `raw/day-before/`, `raw/*-series.txt`.

**Phone A/B after the map growth** (same phone and settings, the same evening: the grown build, then the ca4a679 build
with `K3D_DATA` on its data, 3 cold runs each; raw `raw/day-grow/`, `raw/day-ca4a679/`, `raw/day-{grow,ca4a679}-series.txt`):

| Scene | grown, p95 per run | median | ca4a679, p95 per run | median | S2 (budget +0.5) |
|---|---|---|---|---|---|
| A stationary | 34.7 / 34.2 / 34.7 | **34.7** | 34.9 / 34.6 / 34.9 | **34.9** | 33.0 (33.5) |
| C block loop | 33.1 / 33.1 / 33.2 | **33.1** | 33.1 / 32.9 / 33.2 | **33.1** | 32.0 (32.5) |
| E central loop | 29.7 / 30.1 / 30.4 | **30.1** | 30.3 / 30.3 / 30.1 | **30.3** | 29.9 (30.4) |
| F fast trunk | 29.1 / 28.9 / 29.7 | **29.1** | 29.4 / 28.8 / 29.3 | **29.3** | 30.1 (30.6) |
| G airport | 29.9 / 29.5 / 29.4 | **29.5** | 29.3 / 29.7 / 29.4 | **29.4** | 30.1 (30.6) |

The growth costs nothing on the phone: every scene within 0.2 ms of ca4a679 benched straight after. A and C stay above
S2's evening by the same 1.1-1.7 ms as the ca4a679 and S0 builds (phone drift, not S1). Frames over 100 ms: 0-1 per
scene per run on both builds. Load 6.9-8.2 s on both.

## Tools
`tools/dev/roundabouts-s1-probe.mts` (buildings, lamps, splitters per ring, `--data=` for another build),
`roundabouts-s1-traffic.mts`, `roundabouts-s1-sheets.mts` (before/after sheets from `cells.json`). Builds outside the
repo: `C:/Kuching3D-night-builds/s1-before` (S0 data and code), `s1-final`.
