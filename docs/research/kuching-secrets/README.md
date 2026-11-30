# Kuching Secrets: research package

Research, verification and planning for a "Kuching Secrets — Only Locals Know" layer of discoverable local landmarks,
viral moments, lost places, folklore and food in Kuching 3D. **Nothing here is implemented.** It waits for the owner's
approval (08 §5).

| File | What it holds | Read it when |
|---|---|---|
| [00_EXECUTIVE_SUMMARY.md](00_EXECUTIVE_SUMMARY.md) | Findings, readiness, blockers, scores, rankings, the decision table, answers to the brief's questions | First |
| [01_DISCOVERY_CATALOG.md](01_DISCOVERY_CATALOG.md) | All 79 candidates (KS-01 to KS-35 from the brief, KS-36 to KS-79 additional), with sources and status | Looking up one item |
| [02_SOURCE_REGISTRY.md](02_SOURCE_REGISTRY.md) | Method, access levels, platform limits, every cited URL with date and access | Checking evidence |
| [03_GEOGRAPHIC_MAPPING.md](03_GEOGRAPHIC_MAPPING.md) | Map extent on both lines, coverage, clusters, expansion needs, coordinate uncertainties | Planning where |
| [04_TECHNICAL_FEASIBILITY.md](04_TECHNICAL_FEASIBILITY.md) | System inventory with file references, constraints, the 20 questions per candidate | Planning how |
| [05_ASSET_AND_LICENSE_REGISTRY.md](05_ASSET_AND_LICENSE_REGISTRY.md) | Library licences, candidate assets per need, costume and copyright rules, licensed photos, missing permissions | Before any asset work |
| [06_SYSTEM_ARCHITECTURE_PROPOSAL.md](06_SYSTEM_ARCHITECTURE_PROPOSAL.md) | The `src/secrets/` design, integration points, alternatives, the brief's components judged | Before KS1 |
| [07_PERFORMANCE_ASSESSMENT.md](07_PERFORMANCE_ASSESSMENT.md) | Measured phone numbers, cost per discovery kind, budgets, risks, benchmark protocol | Before each milestone |
| [08_IMPLEMENTATION_ROADMAP.md](08_IMPLEMENTATION_ROADMAP.md) | KS0-KS7 phases, fit with PLAN_SOUTH and PLAN_ECONOMY, gates, effort, owner decisions | Deciding order |
| [09_VISUAL_REFERENCE_INDEX.md](09_VISUAL_REFERENCE_INDEX.md) | Reference links per candidate, animation behaviour, modelling briefs for the top 10 | Modelling |
| [10_TOP_10_IMPLEMENTATION_CANDIDATES.md](10_TOP_10_IMPLEMENTATION_CANDIDATES.md) | Evidence, gameplay, reuse, files, risk, legal notes and acceptance tests for the ten best | Writing a milestone brief |
| [11_DISCOVERY_REGISTRY.json](11_DISCOVERY_REGISTRY.json) | Machine-readable registry of every candidate (null = unknown) | Tools and tests |
| [12_RESEARCH_GAPS.md](12_RESEARCH_GAPS.md) | Unverified stories, missing photos, coordinates, permissions, resident and site-visit needs | Planning a site visit |

**Conventions**
- Ids are `KS-nn`.
- Phases are `KS0`-`KS7`. They are not called E0-E7, because `PLAN_ECONOMY.md` already uses those names.
- Map coverage refers to `night/city-realism-2` (1.535-1.580 N) and to the unmerged *perf-south* S2 map (1.476-1.584
  N).
- Sources carry an access level: `read`, `snippet`, `prior` or `checked` (02 §2).
- Positions come from OpenStreetMap (ODbL, © OpenStreetMap contributors) wherever an OSM object exists. Otherwise
  the source is named (for example Wikipedia for the Satok bridge, or a blog for KS-47). Never from Google.

**Builds on** `reports/Kuching history and local icons.md`, `reports/Kuching viral sights and river life.md` and
`research_notes/` (commit `8958026`). Those earlier reports led to the shipped `icons` feature: the bronze
crocodiles, the fritter cart and the Great Cat's outfits.

**Regenerating.** 01, the tables in 00, 02, 03, 04 and the JSON were generated from a single candidate table by a
script kept outside the repo. Edit the JSON (the record of truth) and the markdown together, or ask for the generator
to be added under `tools/`.
