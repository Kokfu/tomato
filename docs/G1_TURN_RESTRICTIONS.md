# G1: OSM turn-restriction metadata on the car routing graph

Status: **conditionally accepted by the owner on 2026-11-19 as a frozen data snapshot** (data only). G2 (restriction-aware routing) is **parked**; nothing in `src/` reads the data, so GPS routing is exactly V8.6.

The acceptance covers the shipped snapshot only: the 338 supported restrictions and their classification, the 29 documented warnings, the current `drive-graph.json` (sha256 `a36afbe023bd8539…`), the preserved V8.6 road topology, walking graph, chunks, landmarks and routing behaviour, and the 131 passing unit tests. It does **not** mean the data-refresh pipeline passed independent QA: the final independent review (review 6) rejected it with two Major and two Minor findings, listed under [Known issues](#known-issues-independent-review-6) below.

> **REFRESH FROZEN.** Do not refresh, replace, recompile from changed OSM source data, or publish newly generated restriction data until the separate hardening milestone in [`G1_REFRESH_HARDENING.md`](G1_REFRESH_HARDENING.md) has been approved and completed. The commands under "Source and how to refresh it" describe the pipeline as built; they are not cleared for use.
>
> Guard (fail closed, full-output freeze): every graph write goes through `guardedGraphWrite` and must be byte for byte the frozen snapshot; `npm run data:graph` starts with a read-only preflight; `data:build`, `data:all`, `data:fetch`, `data:streetscape`, `data:places` and `data:restrictions:fetch` are refused outright; `build-graph.ts --drive` refuses to run without `--restrictions`. Nothing can silently drop or alter the frozen `restrictions` key or the graphs; see [The freeze guard](#the-freeze-guard-fail-closed-no-override) and [Source data (not in Git)](#source-data-not-in-git).

## Known issues (independent review 6)

Found by the independent reviewer (Codex) on 2026-11-19 and reproduced by the orchestrator. Neither Major affects the frozen snapshot, which has been independently verified six times, but their severity stands: each lets malformed or wrongly compiled data reach a written graph on a future refresh. **The pre-write checker cannot independently prove every compiler decision**: it proves member structure, member identity against the source relation, the mapping onto graph topology, conflict detection and coverage of the relations it can identify. It does not prove the integrity of the extract envelope, vehicle applicability or the reasons for exclusions.

| # | Severity | Finding |
|---|---|---|
| R6-1 | **Major** | **Source records can disappear before the coverage check.** `parseRestrictionData`, `normaliseOverpassElements` and the compiler silently skip a non-array `elements`, `null` or id-less entries, and a repeated relation id (first copy wins). The gate's coverage check runs on the same filtered list, so: `elements = {}` builds and writes a graph with 0 rules; a relation entry replaced by `null` vanishes with no diagnostic; a second record with the same id and a different value is ignored. The fetcher cannot produce these (it refuses Overpass errors and empty results and writes an array plus its sha256), so it takes a hand-edited extract with a regenerated digest, but nothing in the build rejects it. |
| R6-2 | **Major** | **The gate verifies member mapping, not applicability, and does not substantiate exclusions.** If the source relation carries `except=*`, `type=restriction:<vehicle>` or a conditional tag, the compiler excludes it (`unsupported_tag`), but the gate accepts a compiled tuple for it. A valid rule moved from `rules` to `excluded` (e.g. as `outside_graph`) with matching counts also passes. Only a compiler fault would trigger this, the same fault model as the review-4 and review-5 Majors. |
| R6-3 | Minor | **Malformed input can still throw or diagnose inconsistently.** A sparse member array (a JavaScript hole) passes the parser because `.every()` skips holes. A malformed member-way `nodes` value throws (`k.includes is not a function`) and a tuple with `arcs: null` makes the gate throw, both before any write. `members: null` gives `malformed_member_shape` from the parser but `malformed_missing_member` after ingestion. A numeric `restriction` value yields a non-string excluded field and blocks the build on schema diagnostics. In `--compare-ref`, a tag value whose `toString` is not callable throws while sorting. |
| R6-4 | Minor | **Ban-versus-only conflict headings can name the higher relation id first** (e.g. only_* `1` and ban `13`: the message starts with relation 13). Errors are still reported; only the wording and sort key differ from the only/only case. |

Required fixes and regression tests for all four are part of the refresh-hardening milestone. **R6-1 and R6-2 (Major) and R6-3 and R6-4 (Minor) remain open and unchanged in severity; the freeze guard below does not fix them, it only stops the snapshot being silently dropped or altered.**

## The freeze guard (fail closed, no override)

`tools/generate-world/restrictions-freeze.ts` holds the frozen constants (all **full 64-hex sha256** values held in code, never prefixes, never compared against files that may have been modified) and pure, **total** check functions (they take file contents, return error strings and never throw, even on `null`, throwing getters or revoked proxies; they never touch the network). Its only file access is `atomicGraphWrite` (private exclusive staging file, see below), used by `guardedGraphWrite` after every check passed.

| Constant | Value |
|---|---|
| `FROZEN_KEY_SHA256` | sha256 of `JSON.stringify(graph.restrictions)` of the shipped graph: `b4167243b8cbe1f0fca950c2eff0cc2033ef2c4c6c305d1bda7b5e0f263570c0` |
| `FROZEN_RULES`, `FROZEN_COMPILER` | 338, `g1.1` |
| `FROZEN_EXTRACT_SHA256` | `43f6305c4593cc4784618f5a1d02138b794f3ce0312ec0c1484d2e15d4322595` |
| `FROZEN_DATE_PIN` | `2026-11-14T16:38:21Z` (extract, its meta and the road meta) |
| `FROZEN_ROAD_SHA256` | `bc57e3afd6fd84160135c7622cf633ac6d71049d92a5a4b6cfb0e1340d36855e` |
| `FROZEN_DRIVE_GRAPH_SHA256` | `a36afbe023bd8539cfd34953bea3333d534fdcdf27ab1aaa95b23125a40f0d0b` (the complete shipped `drive-graph.json`) |
| `FROZEN_WALK_GRAPH_SHA256` | `9c24b2fadd81f4edc0c7b4a3974736d3208291f896fedf9c56e2b5bdc4860d71` (the complete shipped `graph.json`) |
| `FROZEN_EXTRACT_META_SHA256` | `a43f128c3e99399887a1b88be36acb3d295616274509a00114228a072b00dfbf` (closes the `query` / `osmBase` gap) |
| `FROZEN_ROAD_META_SHA256` | `805cb4729760e13fa627964388e976280dea4c6858e07746666e5da137bc333f` |

(The V8.6 graph, i.e. the drive graph with `restrictions` stripped, hashes to `be39a7329951c99e8768b4c856c2e9d9503f8f18cb773e5df49970e4ff04a398`.)

- `checkFrozenKey`: the key is present, an object, hashes to `FROZEN_KEY_SHA256`, has 338 rules, compiler `g1.1` and the frozen extract hash.
- `checkFrozenSources`: the four `data-src/osm` inputs exist and are the frozen files by **full-file hash**, including both metas; the date pins match.
- `checkGraphOutput('drive' | 'walk', text)`: the COMPLETE output must hash to the frozen graph hash. `checkShippedGraph` adds that to the key checks and requires `restrictions` to be the **last** key.
- **`guardedGraphWrite(kind, path, text)`** is the one production write of a graph. Any difference from the frozen snapshot throws "... nothing written" and never calls the writer; otherwise it publishes through a private staging file (next section), so an interrupted run never leaves a truncated graph. `build-graph.ts` has no write of its own, so **every** write produces the exact frozen bytes: a changed road graph with an unchanged restriction key (for example renamed road names) is refused too, and no run can leave the walking or driving graph partially updated.

Where it runs:
- `node tools/generate-world/restrictions-preflight.ts` (read-only, exit 1 on any failure, file-read errors reported as failures) checks the four source files, the shipped drive graph (full hash, key last, frozen key) and the shipped walking graph. It is the first command of `npm run data:graph`.
- **Refusals:** `node tools/generate-world/restrictions-preflight.ts --refuse <script>` always exits 1. It is the first command of `data:build`, `data:all`, `data:fetch`, `data:streetscape`, `data:places` and `data:restrictions:fetch`, so they fail immediately, before any fetcher, world generator or data-writing command. The original chain stays behind the refusal (`refusal && <chain>`); the hardening milestone restores a script by deleting that one command.
- `npm run data:graph` = preflight, then `build-graph.ts --decks`, then `build-graph.ts --drive --restrictions`. `build-graph.ts --drive` exits before any work without `--restrictions`, checks the four source caches before any work, throws "nothing written" without the extract, checks the compiled key and then writes only through `guardedGraphWrite`.
- `npm run build`, `typecheck`, `test` and `data:validate` are unchanged.

**There is no override**: no flag, no environment variable, no silent cache refresh, no automatic download. A future refresh changes the frozen constants in code and unlocks the refused scripts, as explicit steps of the hardening milestone ([`G1_REFRESH_HARDENING.md`](G1_REFRESH_HARDENING.md)). While frozen, a road-cache refresh also fails closed, because the key's arcs depend on the road topology.

### Guard contract (owner-approved)

*The guard prevents accidental regeneration through the npm scripts and the graph builders, and any change to the frozen graphs is detected by `npm test` and by git; it is not tamper-proof against hostile local command-line arguments or deliberate filesystem manipulation.*

### Staging mechanism (`atomicGraphWrite`)

- The staging file is `.<basename>.<pid>.<32 hex random>.staging` in the **same directory** as the destination (same filesystem, so the rename is atomic). The old predictable `<path>.tmp` name is no longer used at all.
- It is created exclusively (`openSync(path, 'wx')`, O_CREAT|O_EXCL), so an existing file, hard link or symlink at that name is never opened or reused. On `EEXIST` it retries with a new random name (8 attempts), then throws without touching anything. Any other open error is thrown immediately.
- Bytes are written only through that file descriptor, fsynced and closed. The staged file is then re-read and must hash to the complete frozen sha256 of its graph kind (the constant used by `checkGraphOutput`); only then `renameSync(staging, path)`.
- On any failure (open, write, fsync, close, verify, rename) only the staging file this invocation created is removed; the live graph and every other file (including a pre-existing `*.tmp` or `*.staging`) are untouched.
- The file-system operations are an injectable object (`GraphWriteOps`, defaults to `node:fs`) so the tests simulate each failure.
- **Residual limitation:** a hard kill (power loss, `SIGKILL`) between creating and renaming can leave one uniquely named `.staging` file next to the graph. It is never published and is not cleaned up automatically; delete it by hand.
- **Accepted residual risk (Codex review 9, not fixed):** review 9 reported one Major finding: if `close()` of the staging descriptor itself fails, `atomicGraphWrite` does not close that descriptor again, so it can stay open until the process exits. Atlas reproduced it independently: the live drive and walking graphs stayed unchanged, the staging file was removed, and the descriptor remained open until process termination. The owner accepted it as a residual risk for this short-lived CLI workflow (2026-11-19); it is **not** declared fixed. The close-failure test in `tests/unit/restrictions-freeze.test.ts` was left unchanged. A proper error-path resource-handling review is tracked in [`G1_REFRESH_HARDENING.md`](G1_REFRESH_HARDENING.md).

### Other notes

- `fetch-restrictions.ts` also rewrites `data-src/osm/kuching-restrictions.meta.json` (query, osmBase, fetchedAt). A changed meta alone makes the guard refuse (`checkFrozenSources` hashes both metas), so a fetch that changed only the meta already blocks `data:graph`.
- **Pre-existing V8.6 limitations, not resolved by G1:** (1) `npm run build -- --outDir public/data/kuching --emptyOutDir` makes vite delete the graphs; (2) `perf:traverse --out=<graph>` rewrites any JSON path it is given. Both need explicit hostile arguments; any resulting change to the frozen graphs is detected by `npm test` and git. See the backlog in [`G1_REFRESH_HARDENING.md`](G1_REFRESH_HARDENING.md).

## Source data (not in Git)

`data-src/` is gitignored. Every cache any generator uses (sha256 values are the full-file digests; sizes in bytes):

| Path under `data-src/` | Bytes | sha256 | Provenance |
|---|---|---|---|
| `osm/kuching.json` (road cache) | 5,959,296 | `bc57e3afd6fd84160135c7622cf633ac6d71049d92a5a4b6cfb0e1340d36855e` | OSM via Overpass; fetchedAt 2026-11-14T16:40:11.040Z; osmBase 2026-11-14T16:38:21Z; bbox 1.535,110.315,1.58,110.38; 12,180 elements; ODbL 1.0 |
| `osm/kuching.meta.json` | 488 | `805cb4729760e13fa627964388e976280dea4c6858e07746666e5da137bc333f` | its meta |
| `osm/pois.json` | 451,186 | `69368464f67f1dbe15c2c597b6f9a547bfa0fda6240b3646f380007c8fe90ae1` | OSM via Overpass; fetchedAt 2026-11-15T02:57:07.764Z; osmBase 2026-11-15T02:56:02Z; same bbox; 1,546 elements; ODbL 1.0 |
| `osm/pois.meta.json` | 311 | `e29970b2eb9fa54110b92b4988d3876d7a5e5541b50cc15b71d614df7d14a0c3` | its meta |
| `osm/kuching-restrictions.json` (restriction extract) | 376,335 | `43f6305c4593cc4784618f5a1d02138b794f3ce0312ec0c1484d2e15d4322595` | pinned to datePin 2026-11-14T16:38:21Z; returned osmBase 2026-11-19T03:22:45Z; fetchedAt 2026-11-19T03:23:54.406Z; overpass-api.de; 367 relations, 503 ways, 2,627 nodes; ODbL 1.0 |
| `osm/kuching-restrictions.meta.json` | 1,063 | `a43f128c3e99399887a1b88be36acb3d295616274509a00114228a072b00dfbf` | its meta (query, osmBase, fetchedAt, counts) |
| `osm/parts/` | 24 files | n/a | fetch intermediates of `fetch-osm.ts` (6 tiles x roads/buildings/nature/poi); not read by the generators once `kuching.json` exists |
| `dem/Copernicus_DSM_COG_10_N01_00_E110_00_DEM.tif` | 33,197,889 | `a84ca168f5269e8f7c130afba9514a13d02d3c40ab9ea8661c11f11a370958f9` | Copernicus DEM tile, fetched by `fetch-dem.ts` |
| `dem/dem.meta.json` | not present in this worktree | `d9693a69ba2635216a253ea523550754ef6d16d0777fb38e6802b6a99e62e45b` | its meta |
| `overture/buildings.geojsonl` | 18,249,285 | `b2edeab8c7bd895a82559a9b851c0532c04983250c86807b70ca5fffb52412de` | Overture Maps buildings, fetched by `fetch-overture.ts` |
| `overture/buildings.geojsonl.state` | not present in this worktree | `e0e83bdd7478c5807d336869deae58c8c17d474957ceb9e0cc61f4e393747250` | fetch state |
| `overture/buildings.meta.json` | not present in this worktree | `d342fe01c9b7090aa2e0fdd6ced4106243e00f0c2f5c1833cb1537f388dec70f` | its meta |
| `overture/places.geojsonl` | 9,535,428 | `01ad4e6a806e5c1e1b0e44d09e7288d14b35bac0502c36cb31e213bf0130e71b` | Overture Maps places |
| `overture/places.geojsonl.state` | not present in this worktree | `3cb5b2f42b243877c6d70611e6bbf331ef9b354f6d7217ec59431e0637e741f1` | fetch state |

- **Which checkout holds what.** This worktree has `osm/kuching.json`, `kuching.meta.json`, `pois.json`, `pois.meta.json` (all four verified here with `sha256sum`), the 24 `osm/parts/` files and, **only here**, the restriction extract and its meta. It has no `dem/` and no `overture/`. The original checkout `C:\New Project Kuching` holds the DEM and Overture caches and not the extract. The DEM and Overture rows come from the orchestrator's `source-caches.txt` (read 2026-11-19); the developer could not re-hash the original checkout (outside the allowed directories), so those values are as reported.
- **Full regeneration.** With all of the above present, an orchestrator scratch run of the full `data:build` reproduced every generated file byte for byte except the `generatedAt` fields of `manifest.json`, `streetscape-report.json` and `places/index.json`. **Without DEM and Overture it silently produces a different world** (in this worktree a plain `data:build` rewrote chunks, places, the manifest and both graphs), which is why the generation scripts are refused.
- A clean checkout, or one without these caches, **fails the preflight** for `data:graph` and refuses `data:build`, `data:all`, `data:fetch`, `data:streetscape`, `data:places` and `data:restrictions:fetch` outright.
- While frozen, a road-cache refresh also fails closed (the road cache hash and the restriction key's arcs are frozen together).

### Clean-checkout limitations

- `npm run build` and `npm run typecheck` work from the committed assets.
- `npm test` has two pre-G1 failures in `landmarks.test.ts` (lines 157, 158 and 286) because they read the ignored `data-src/osm/kuching.json` and `pois.json`; the guard tests that read `data-src/` skip cleanly when it is absent.
- All `data:*` generation scripts refuse or fail the preflight (above).
- **Any future legitimate regeneration** goes only through the separately approved refresh-hardening workflow ([`G1_REFRESH_HARDENING.md`](G1_REFRESH_HARDENING.md)): unlocking the refused scripts and changing the frozen hashes are explicit steps of that milestone.

## Source and how to refresh it

Restriction relations are **not** part of the road cache (`data-src/osm/kuching.json` was fetched without a restriction selector). G1 adds a separate, reproducible extract:

| File | Purpose |
|---|---|
| `data-src/osm/kuching-restrictions.json` | `{datePin, elements}`: 367 relations, then member ways (nodes + tags), then nodes; sorted by type then id; editor names, uids, changesets and Overpass headers removed |
| `data-src/osm/kuching-restrictions.meta.json` | source, endpoint used, exact query, date pin, returned `osm_base`, `fetchedAt`, counts, sha256 of the data file, licence (ODbL) |

Both are gitignored (`data-src/`). The query uses `DATA_BBOX` and the endpoint list of `fetch-osm.ts`, pinned to the road cache moment with `[date:"<osmBaseTimestamp of kuching.meta.json>"]`:

```
[out:json][timeout:180][date:"2026-11-14T16:38:21Z"];
(
  relation["type"="restriction"](1.535,110.315,1.58,110.38);
  relation["type"~"^restriction:"](1.535,110.315,1.58,110.38);
)->.r;
.r out meta;
way(r.r)->.w;
.w out body;
(node(w.w); node(r.r););
out skel;
```

Note: with `[date:]`, Overpass still reports the *database* time as `osm_base` (here `2026-11-19T03:22:45Z`); the data itself is the 2026-11-14T16:38:21Z state. Both values are stored (`osmBase`, `datePin`).

Refresh (the only network use; Overpass endpoints only), then rebuild the graph. **Frozen: not to be run until the hardening milestone is complete** (see the top of this file):

```
node tools/extract-map-data/fetch-restrictions.ts --force      # npm run data:restrictions:fetch
node tools/generate-world/build-graph.ts --drive --restrictions # npm run data:restrictions:graph
node tools/validate-geography/validate-restrictions.ts          # read-only check, exit 1 on errors
```

**Missing source file:** if `--restrictions` is given but the data file (or its meta) is absent, the build now **throws "nothing written"** (it no longer writes the plain V8.6 graph). `fetch-restrictions.ts` itself is unchanged: running it **overwrites the frozen extract**, and every build afterwards fails closed (the extract no longer matches the frozen sha256) until the exact frozen file is restored.

**Date consistency (D3):** before compiling, the extract's `datePin`, the restriction meta `datePin` and `data-src/osm/kuching.meta.json` `osmBaseTimestamp` must be equal (`checkDatePins`); otherwise the build stops with a message and writes nothing. The validator checks the same invariant (plus the graph's `provenance.datePin`) when those files exist.

`build-graph.ts --drive` without `--restrictions` now exits non-zero before any work and writes nothing (it used to write the plain V8.6 graph, sha256 `be39a732…`). `npm run data:graph` = preflight, then the walking graph (`--decks`), then `--drive --restrictions`. If the data file does not match its meta hash the build stops.
To compare an extract with another one (relation/way/node ids added, removed, changed): `node tools/validate-geography/validate-restrictions.ts --compare-ref <other-extract.json>`.

## Schema (`drive-graph.json`, one optional top-level key, serialised last; graph `v` stays 1)

```
restrictions: {
  v: 1,
  provenance: { source, sha256 /*of kuching-restrictions.json*/, osmBase, datePin, query, compiler: "g1.1" },
  values: ["no_left_turn", ...],                     // restriction values, indexed by rules[i][1]
  rules: [[relationId, valueIndex, viaKind, fromWay, toWay, via, arcs], ...],
  excluded: [[relationId, relationType, value, reasonCode], ...],
  counts: { relations, supported, excluded, malformed, unmapped, byReason: {code: n} }
}
```

- `viaKind` 0 = via node (`via` is the OSM node id), 1 = via way(s) (`via` is the ordered array of OSM way ids). `fromWay`/`toWay` are OSM way ids.
- **Directed arc**, from the existing edge arrays: edge `e` is `edges[6e..6e+5] = [a, b, type, flags, name, shapeCount]`.
  `arc = 2e` travels a → b (stored geometry order); `arc = 2e+1` travels b → a (illegal on `EDGE_ONEWAY` = flag 4). `tail(arc) = arc even ? a : b`, `head(arc) = arc even ? b : a`.
- `arcs` is the continuous directed-arc sequence (`head(arcs[i]) == tail(arcs[i+1])`, graph node indices): `arcs[0]` the approach (from), the last the departure (to), in between every edge of the via ways in travel order. A same-way U-turn at a dead end is `[2e, 2e+1]`. Contracted edges that merge several OSM ways are handled at segment level; a turn that lies inside one contracted edge, or whose arc change is not at an arc end, is excluded (`interior_to_edge`).
- Reason codes → status: `malformed`: `malformed_missing_member`, `malformed_via`, `disconnected`, `needs_member_split`, `ambiguous_chain`; `excluded`: `oneway_contradiction`, `unsupported_tag` (non-`restriction` type, `no_entry`/`no_exit`/unknown value, `except`, conditional tags), `interior_to_edge`; `unmapped`: `outside_graph`, `way_absent_from_cache`, `way_changed_in_cache`, `ambiguous_mapping`.
- Also `malformed_unknown_role` (status malformed): any member role other than from/to/via. A way member absent from the extract is `malformed_missing_member`.
- Deduplicated way aliases (two ways over one node pair) resolve only on the exact directed occurrence that was merged; the reverse is added only for a two-way attribute.
- **only_* semantics (validator, every decision point):** an only_* rule `[O0..Ok]` obliges a vehicle that has just travelled `O0` to take `O1`, then `O2` ... `Ok` (for a via-way only_*: from the from-way the only route is via -> to). It triggers wherever a path travels `O0`, at ANY position of any path, including a repeat of `O0` inside `O` itself.

  **Algorithm (R3, one reachability walk).** Walk every rule's own path `P` step by step. At step `i` (taking `P[i]`), `P` is *blocked* if (1) a no_* rule's full sequence ends at `P[i]` (any offset), or (2) an obligation triggered earlier in `P` (by any only_*, including `P` itself re-triggered) requires a different arc at this step. Only the FIRST block of each path is graded; later decisions on that path are unreachable and are not graded (no cascading errors). Each contradiction is reported once per pair.

  | First block on path P | P is only_* | P is no_* |
  |---|---|---|
  | a no_* sequence ends at this step (prefix, middle or suffix) | ERROR (every step of an only_* path is mandatory, so a ban on it is a contradiction; this includes a no_* that is a proper prefix) | WARNING "can never apply" (redundant) |
  | an earlier obligation requires another arc (including self re-trigger, e.g. only `[0,2,0,4]`) | ERROR | WARNING "can never apply" (already forced elsewhere) |
  | discontinuity, wrong direction, via-node rule without exactly 2 arcs, member ids contradicting a bridge edge's single OSM way (`graph.ways`) | ERROR (incorrectly compiled) | ERROR |

  At the first blocked step of a path EVERY blocker is collected (all bans ending there, all obligations requiring another arc); the walk of that path then stops. A contradiction is reported once per UNORDERED pair, in canonical form (smallest step, then lowest requiring relation id), and errors and warnings are sorted, so the output never depends on the order of the rules.

  **Identical arc sequences (R4-M4):** both no_* (any label) or both only_* (any label) = redundant, one WARNING on each higher-id relation ("duplicate of relation <lowest id>"); one only_* and one no_* on the same arcs = ERROR (the ban forbids what the obligation requires). The same relation id twice in a key stays an ERROR.

  The shipped key gives 0 errors and 29 warnings (28 "contains the full no_* sequence of ..." and 16170490, which diverges from only_straight_on 16858558); it has no identical-arc groups. Round 2 graded a no_* prefix of an only_* as a warning; that was inconsistent and is now an error.
- **Build-time source check (R4-M2):** `verifyMembers` looks every rule up by relation id in the SOURCE data and errors when the id is missing or repeated, or when the compiled value, via kind, from/to way or via node/ways (in member order) differ from the relation's members; the expected segment path is derived from the source members. Coverage: every relation that survives ingestion appears exactly once across `rules` + `excluded`, and nothing else does. Records dropped during ingestion (non-array `elements`, null or id-less entries, repeated ids) are not covered; see known issue R6-1. The check does not re-derive applicability tags or exclusion reasons (R6-2).
- **Via way ending inside a contracted edge (R4-M1, correct as is):** with ways 10=[0,1], 20=[1,2,3,4,5], 30=[5,6] and edges 0>1>2, 2>3>4, 4>5>6 carrying [10,20], [20,20], [20,30], the rule from 10 via 20 to 30 compiles to `[0,2,4]`. Nodes 1 and 5 lie INSIDE contracted edges; a contracted interior node has no other drive edge, so no decision is possible there, and travelling arcs 0,2,4 is exactly: from-way 10, all of via-way 20, then to-way 30. The gate accepts it (the expected segment path sits contiguously from the first arc to the last); a via way that does not cover those nodes in order is rejected.
- **Validator diagnostics (R4-m):** all surviving date pins are compared even when graph provenance or its `datePin` is missing (the missing field is reported as well); each diagnostic is printed once; `--compare-ref` uses the compiler's member-shape predicate (`isMemberShape`).
- **One strict member parser (R5).** "What is a well-formed restriction relation" is implemented once: `parseRestrictionMembers(rel, data?)` (pure; no throw on the tested inputs, but see known issue R6-3). Order and codes: (1) `rel` is an object with an array of well-shaped members -> `malformed_member_shape`; (2) roles are from/via/to only -> `malformed_unknown_role`; (3) with data, every way member is in the extract and every node member is in the extract's nodes -> `malformed_missing_member`; (4) exactly one from, one to, at least one via -> `malformed_missing_member`; (5) from and to are ways -> `malformed_via`; (6) via is exactly ONE node or ONE OR MORE ways in member order (no mix, no two nodes, no relation) -> `malformed_via`; (7) `tags.restriction` is a string -> `unsupported_tag`. No new reason code was needed. The compiler's resolver, the build gate (`verifyMembers`, on the SOURCE relation: a source the parser rejects must not appear in `rules`; the tuple is then compared with the parser's output, and the segment path derived from the way node lists is still matched independently against the lineage arcs) and the comparator (`malformedRelationIds`, `compareExtracts`) all call it. `compareExtracts` validates the `elements` list first and reports null / non-object / typeless / id-less entries by index. The report holds every error; display limits live only in the printers ("... and N more errors (total T)"), and only/only conflict pairs name the lower relation id first (ban-versus-only headings do not yet; known issue R6-4).
- **Member mapping is enforced at build time, not by the validator.** `build-graph.ts --restrictions` runs `checkRestrictions` on the would-be graph and `verifyMembers` before writing. `verifyMembers` is segment-exact: each arc is expanded to its directed OSM segments (forward arc 2e: `ways[i], nodes[i]>nodes[i+1]` ascending; reverse arc 2e+1: descending and reversed), the expected path (from-way arriving segment, via ways end to end in member order, to-way leaving segment) is derived independently from the extract's way node lists, and it must sit contiguously in the arcs' segments (starting inside the first arc, ending inside the last). A dedup alias counts only on its exact node pair (a>b only when one-way); any error aborts with nothing written. The standalone validator has no OSM lineage and so cannot re-check this on ordinary edges (it checks topology, continuity, bridge-edge ways, obligations, counts, provenance and date pins). No lineage sidecar is stored.
- **Date pins (validator):** every available pin (extract, restriction meta, road cache meta, graph provenance) is compared pairwise; an absent file only drops its own pin, a present file with a missing / non-timestamp field is an error.
- **Member shape:** a relation member that is not an object with string type/role and integer ref is `malformed_member_shape`; node members must exist in the extract's node elements (else `malformed_missing_member`).
- Compile: `tools/generate-world/compile-restrictions.ts`. `build-graph.ts` only records OSM lineage as a side channel while contracting (way id of each source segment per edge, and dropped duplicate ways); graph arrays, node and edge numbering are unchanged.

## Counts (extract pinned 2026-11-14T16:38:21Z; graph from the same road cache)

- 367 relations (all `type=restriction`): **338 supported**, 1 excluded, 13 malformed, 15 unmapped.
- supported by via kind: 248 node, 55 one way, 35 two ways. By value (supported): no_u_turn 121, no_right_turn 118, no_left_turn 80, only_straight_on 13, only_left_turn 6.
- excluded: 19749012 (`oneway_contradiction`).
- malformed: `malformed_missing_member` 15542391, 16202194, 17027364, 17698428, 17698432, 17698435, 17698436, 17773124, 17773125, 18121144; `disconnected` 16213546, 16786151; `needs_member_split` 17039684.
- unmapped: `way_absent_from_cache` 16016793, 16188907, 18186239, 18252985, 19021054; `outside_graph` 16173851, 16316763, 16316764, 16316765, 16999348, 17100738, 17139586, 17420258, 17420259, 20744903.
- Size: key 23,573 B raw / 7,653 B gzip-9; graph 473,730 → 497,319 B raw, 162,992 → 171,058 B gzip-9.

## Compatibility

- `Router.ts` (`RouteGraph` constructor) reads only named `GraphFile` fields and the `v` check; an extra key is ignored. Files without `restrictions` load and route as before. Proven by `tests/unit/restrictions.test.ts` (source check, junk value, identical routes for the 5 GPS destinations with and without the key).
- Stripping `restrictions` and re-serialising gives the V8.6 hash `be39a7329951c99e8768b4c856c2e9d9503f8f18cb773e5df49970e4ff04a398` (unit test).
- Unknown `restrictions.v`: the validator reports an error and does not read further; it never throws.
- Validator: `node tools/validate-geography/validate-restrictions.ts` (schema, arc ranges, continuity, one-way legality, duplicates, conflicting only_*, counts by status with ids, provenance hash). It is not registered in `validate.ts` (that script rewrites `docs/validation-report.json`).

## G2 (parked): restriction-aware routing

Preserved from the phase-2 audit (GPS_FINDINGS_P2.md sections 5 and 8). Not implemented.

### Routing design (section 5)

Use directed incoming arcs plus restriction progress. Store a sparse prefix automaton keyed by arc, with fallback to matching suffixes to handle overlapping rules. For `no_*`, reject a completed sequence. For `only_*`, reject each exit that fails to extend an active obligation, including an early exit from a via way. Alternatives within one relation can share a prefix. Independent obligations must all hold. A same-way `no_u_turn` bans the reverse arc, while a multi-way U-turn matches its explicit sequence.

```text
seed snapped start directions with partial cost, heading penalty and known history
pop (node, incomingArc, progress) by g + straightLineToGoal
for each legal directed exit:
    next = advance(progress, incomingArc, exit)
    if next is forbidden: continue
    offer partial goal on exit and relax full exit using next
reconstruct directed arcs and exact start/end slices
```

A positive-length start slice can supply the incoming arc. At an exact node use observed inbound history when available and never fabricate a traversal from a zero-length slice. A stop at the node requires no exit. Check every positive-length goal slice and honor one-way and `endEdge` filters. Check same-edge travel against direction and any known pending obligation. Preserve the 40/120 m parked/moving heading penalties as costs. Store explicit direction for reconstruction, including self-loops.

`Minimap.planDrive`, `previewDrive` and `updateDriveNav` should share this search. Feed map-matched travel into reroutes so a restart inside a via chain retains progress. For ambiguous history, use a continuation legal for all plausible states or return unavailable. Keep water checks and `trimEndConnector`. If restrictions exhaust reachable snap candidates, retry eligible alternatives without snapping across a junction to bypass a ban.

Prototype cost (audit): 20,013 legal directed arcs, 48,041 base transitions, 121 additional prefix states; dense search arrays about 342 kB vs 167 kB today; warm Node medians 1.499–7.213 ms baseline vs 1.650–15.261 ms restricted with identical polylines; budget roughly 8–36 ms against the documented browser 7–16 ms until browser measurements exist.

Compatibility for G2: unknown restriction schema versions warn once and fall back to the original search; skip malformed or unsupported individual rules with a summarized warning. A node-only implementation would have to report the 90 supported via-way rules as omitted.

### Regression test plan (section 8)

Deterministic `node --test` fixtures with forced start/goal snaps and explicit positive costs. Listed detours are longer than the unrestricted routes.

| Fixture | Expected route |
|---|---|
| `S→J→L`, `J→B→L`, ban `S–J–L` | `S–J–B–L` |
| `S→J→T`, `J→X`, `T→X`, only `S–J–T` | To X via `S–J–T–X` |
| `A↔J`, `J→B→A`, arriving `A→J` | Ban reversal, reach A via `J–B–A` |
| `S→U→V→T`, `V→B→T`, ban `S–U–V–T` | `S–U–V–B–T`; starting at U permits `U–V–T` |
| One-way `S→J→T`, `J→B→T`, ban `S–J–T` | `S–J–B–T`; reverse query unreachable |
| Absent rules and unknown rule | Exact original route; unknown rule emits one warning |
| Real graph, absent rules | Identical points, edges and stops for all five destinations |

Keep all eight drive-router tests (road classes, pedestrian exclusion, bridge/lane avoidance, one-ways, synthetic disconnection, real components, all five stops, heading). Keep e2e GPS choose/follow/missed-turn reroute/cancel/arrival/rejection/mode changes and touch GPS.

Audit result on the five GPS routes from `CAR_START`: zero violations (Waterfront 1 trigger, Main Bazaar 1, Lau Ya Keng 0, Fort Margherita 12, DUN 12), e.g. relation 18087744 (`no_left_turn` at node 1386151302) avoided via arc 2350 after 2346 instead of 2342.
