# G1 refresh hardening: mandatory work before any restriction-data refresh

Status: **required, not started, not yet approved.** Owner decision, 2026-11-19.

G1 shipped a frozen, independently verified snapshot of the OSM turn-restriction metadata in `public/data/kuching/drive-graph.json` (sha256 `a36afbe023bd8539…`, 338 supported rules, 29 documented warnings). The pipeline that produces it did **not** pass independent QA: the final review (review 6) confirmed two Major and two Minor defects (see `G1_TURN_RESTRICTIONS.md`, "Known issues").

## Approval gate

Until this milestone has been **approved by the owner as its own milestone, implemented, independently reviewed and accepted**, nobody (human or agent) may:

- refresh the restriction extract (`fetch-restrictions.ts`, `npm run data:restrictions:fetch`);
- recompile restrictions from changed OSM source data (`build-graph.ts --drive --restrictions`, `npm run data:restrictions:graph`);
- replace the `restrictions` key in `drive-graph.json`. `npm run data:graph` runs a read-only freeze preflight and writes only the exact frozen bytes; `data:build`, `data:all`, `data:fetch`, `data:streetscape`, `data:places` and `data:restrictions:fetch` are refused outright (see "Freeze guard" below);
- publish or deploy newly generated restriction data.

Nothing in the repository refreshes the data automatically (checked 2026-11-19):

- `npm run build` runs Vite only; `vite.config.ts` runs `git` for build info and nothing else.
- `npm test` runs `tests/unit/*.test.ts`, which only read files.
- `package.json` has no `preinstall`, `install`, `postinstall` or `prepare` hook.
- The repository has no CI workflow and no active Git hooks; `wrangler.jsonc` only serves `dist/`.
- Even if a build ran the tools, `data-src/` (the road cache and the restriction extract) is gitignored, so a build from the repository has nothing to compile from.
- The fetcher exits without network use when an extract exists, unless `--force` is given.

The build command configured in the Cloudflare dashboard is outside the repository and must be checked there. It should remain `npm run build` or the equivalent.

A refresh happens only when someone runs the commands above by hand on a machine that has `data-src/`.

The current pre-write checker **cannot independently prove every compiler decision** and must not be described as if it could.

## Freeze guard (in place before the commit; fail closed, no override)

`tools/generate-world/restrictions-freeze.ts` freezes (as full 64-hex hashes in code) the complete shipped drive and walking graphs, the key hash, the 338 rules, compiler `g1.1`, the extract and road-cache hashes, both meta-file hashes and the date pin. Every graph write goes through `guardedGraphWrite` and must be byte for byte the frozen graph; the read-only `restrictions-preflight.ts` is the first command of `data:graph`; `data:build`, `data:all`, `data:fetch`, `data:streetscape`, `data:places` and `data:restrictions:fetch` start with `restrictions-preflight.ts --refuse <name>` and fail immediately; `build-graph.ts --drive` needs `--restrictions`, checks the four source caches, and throws "nothing written" on any difference. There is **no override** (no flag, no environment variable). **Part of this milestone: when a refresh is approved, unlock the refused scripts (delete the one refusal command in each) and change the frozen constants in `restrictions-freeze.ts` (and the guard tests) deliberately, in code, reviewed with the diff report below.** See `G1_TURN_RESTRICTIONS.md` for the checks, the source-cache table (not in Git) and the clean-checkout limitations.

## Required scope

1. **Strict input reader.** Reject, do not skip, a malformed extract:
   - a missing or non-array `elements`;
   - `null`, non-object, typeless or id-less entries;
   - repeated relation ids, whether the copies are identical or conflicting;
   - repeated way or node ids with conflicting content.

   Coverage is checked against the raw records before any filtering. This closes R6-1.
2. **Deterministic restriction diff.** Each refresh produces a stable, sorted report against the currently shipped key:
   - rules added, removed or changed (value, via kind, members, arcs);
   - exclusions added or removed, or with a changed reason;
   - count changes by status and reason.
3. **Explicit applicability reporting.** The diff lists, for every relation, its vehicle applicability (`type=restriction` vs `restriction:<vehicle>`), `except` tags, conditional or time tags, and any change in them. Any rule in `rules` whose source carries such a tag is an error. This closes the applicability half of R6-2.
4. **Human review and approval** of that diff before the regenerated graph is accepted, committed or published. An unexplained added, removed or reclassified rule blocks the refresh. This is the control for the exclusion half of R6-2, which the automatic checker cannot prove without becoming a second compiler.
5. **Validation against the original OSM relations and the actual road topology.** Keep the existing independent checks:
   - source-relation identity per relation id;
   - the segment-exact lineage path;
   - complete, deterministic conflict detection;
   - date pins and the sha256 provenance.

   Do not replace them with a comparison of the compiler's output against itself.
6. **Regression tests for the confirmed review-6 defects.** Each test must fail on the G1 snapshot code (`compile-restrictions.ts` sha256 `82261b7c…`) and pass afterwards:
   - `elements = {}`, a `null` relation entry and a repeated relation id with a different value are each rejected with nothing written (R6-1);
   - a source with `except=motorcar`, `type=restriction:bicycle` or `restriction:conditional` is rejected when a compiled tuple exists for it, and a valid rule moved to `excluded` is flagged in the diff (R6-2);
   - a sparse member array, a malformed way `nodes`, `arcs: null`, `members: null`, a numeric `restriction` and a tag value with a broken `toString` in `--compare-ref` all give a diagnostic, never a throw, with consistent codes (R6-3);
   - ban-versus-only headings name the lower relation id first, independent of input order (R6-4).

## Backlog from Codex review 8 (open; none of these is resolved by G1)

- **Major 2: pre-existing V8.6 write paths outside the guard.** `npm run build -- --outDir public/data/kuching --emptyOutDir` makes vite delete the graphs, and `perf:traverse --out=<graph>` rewrites any JSON path it is given. Both need explicit hostile arguments. Decide whether to constrain them (reject output paths under `public/data`, refuse `--emptyOutDir` on it) or keep relying on `npm test` and git detection. Staging-file hijacking (review-8 Major 1) is fixed by the exclusive staging file; this one is not.
- **Minor 3: input hash coverage.** The manifest and chunk files are not input-hashed by the guard, and the OSM files are re-read after they were hashed (a check-then-use gap). Hash the bytes that are actually parsed, and include manifest/chunk inputs in the frozen set.
- **Minor 4: helper totality.** The check helpers are not total for a Proxy-wrapped `Uint8Array` (the `instanceof` check can be fooled or throw), and a `toJSON` method on the restriction key can make the serialised key pass the hash while the object differs (key false-pass). Validate real typed arrays and own data properties, and hash a canonical serialisation.
- **Minor 5: behavioural ordering/refusal tests.** The ordering and refusal tests inspect source text and `package.json` strings. Replace them with behavioural tests that run the builders and refused scripts against a scratch copy and assert refusal and "nothing written".

## Backlog from Codex review 9 (open; accepted as residual risk, not fixed)

- **Major (accepted residual risk): staging descriptor after a failed close.** If `close()` of the staging descriptor throws, `atomicGraphWrite` does not close it again, so the descriptor can stay open until the process exits; the existing close-failure test leaks it without asserting on it. Reproduced by Atlas: the live graphs stayed unchanged and the staging file was removed. Accepted by the owner for the short-lived CLI workflow. Do a proper error-path resource-handling review of `atomicGraphWrite` (descriptor ownership on every failure path, whether a retry of a failed close is safe on each platform, and a test that asserts no descriptor is leaked).

## Acceptance for the hardening milestone

- Every item above is implemented, with the tests in item 6 shown failing on the snapshot code.
- Re-running the hardened pipeline on the **unchanged** frozen extract reproduces `drive-graph.json` byte for byte (`a36afbe0…`) with an empty diff. Stripping the key still gives V8.6 `be39a7329951c99e…`.
- An independent review of the reader, the diff report, the approval step and the gate finds no confirmed Major or Blocker.
- No change to gameplay, routing (G2 stays separate), road topology, chunks, landmarks or the walking graph.
