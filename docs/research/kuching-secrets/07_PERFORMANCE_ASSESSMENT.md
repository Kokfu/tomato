# 07 · Performance assessment

**Bottom line: the old town has no headroom on the owner's phone, so KS1 must be close to free there.** On the Low
preset, by day, scene A runs at 33.0 ms p95 against a 33 ms budget. At night, scenes A and C run at about 36 and 35 ms,
which the owner accepted on 2026-11-29. Static discoveries built the way this package proposes cost about one draw
call per affected chunk, a few thousand triangles and no new shader program. That is small enough to sit inside the
measurement noise if the gates below hold. Animated encounters, stall crowds and the musical fountain are where the
real risk lies, and each needs its own gate.

## 1. What the project has measured (not assumed)

| Measure | Value | Source |
|---|---|---|
| Phone | Huawei Y9 Prime 2019 (Mali-G51), Chrome, over adb | PLAN_SOUTH.md; memory of P0 |
| Phone p95 by day, Low, after S2 (scenes A / C / E / F / G) | **33.0 / 32.0 / 29.9 / 30.1 / 30.1 ms** (budget 33) | `docs/south/s2/NOTES.md` on *perf-south* |
| Phone p95 at night (E / F / G) | 30.9 / 31.5 / 31.3 ms; render scale at its 0.75 floor in every night run | same |
| Phone p95 at night, old town (A / C) | about **36 / 35 ms**, accepted by the owner 2026-11-29 | `PLAN_SOUTH.md` decision log; merge notes |
| Where phone time goes | Pixel-bound (fill and shading); the V5 PBR materials are costly | P0 notes (`e0afc30`) |
| Frames over 100 ms | 0-2 per run; traced to GPU-process stalls, not chunk builds, since P1 | S2 notes |
| Worst chunk, triangles | 106,524 (`1_0`) after S2; median about 21k | S2 notes |
| Waterfront chunk `0_-1` (crocodiles) | about 97k triangles; the worst decor build (150 ms) and a 482 ms / 19-frame build in scene E before P1 | `docs/night2/crocs5/NOTES.md` |
| Proposed phone budgets (owner to confirm) | p95 ≤ 33 ms; no frame over 100 ms while driving; ≤ 250k triangles and ≤ 120 draw calls in view on Low | `PLAN_SOUTH.md` P0 |
| Older emulated-phone bench (night 2, before P2) | A: 123 calls / 446k triangles; C: up to 161 / 485k; E: up to 176 / 575k | `docs/night2/m3/bench-m3-1.txt` |
| Project-wide rules | Phone p95 ≤ baseline + 15 %; 0 compile stalls over 200 ms; start-up ≤ +20 %; new downloads ≤ 8 MB | `PLAN.md:38-46` |
| | Triangles per chunk ≤ +15 %; a place over +12 % gets LOD first | `PLAN_N2.md:19-20` |
| Life budget, Low | 8 vehicles, 9 walkers, 6 parked; **4 spare walker slots** (`maxWalkers = walkers + 4`), already used by the fritter queue | `src/life/Life.ts:38`, `LifeRender.ts:417` |
| Rain | One draw call, 1,500 streaks (500 on Low) | `src/world/Rain.ts:40` |

The emulated-phone numbers predate P1 and P2 (workers, LOD, Lambert twins, adaptive scale). Compare each new
candidate against the real phone on the *perf-south* line, not against the old bench.

## 2. Cost model of each kind of discovery

| Kind | Examples | Draw calls | Triangles | CPU per frame | GPU (phone) | Download | Verdict |
|---|---|---|---|---|---|---|---|
| Card on an existing model | KS-08, KS-17, KS-36, KS-23 | 0 | 0 | ≈0 (4 Hz tick) | 0 | text only | Free |
| Static procedural prop, merged per chunk | KS-45, KS-48, KS-46, KS-47, KS-42, KS-55 | +1 per chunk that has secrets (0 if merged into an existing landmark mesh) | 300-5,000 at full detail, ≤ 25 % of that at low detail | 0 (`matrixAutoUpdate = false`) | Opaque Lambert, small screen area | 0 (code) | Safe |
| Facade decal / mural | KS-11, KS-44, KS-49, KS-59 | +1 (new texture) or 0 (atlas slot) | 2-20 | 0 | Texture sampling only | ≤ 2 × 512² textures (≈ 100-250 KB PNG) | Safe; prefer atlas slots |
| Emissive night detail | Eco Mao glow, LED boat trim (KS-34) | 0-1 | small | 0 | Existing lamp-glow material, no new light | 0 | Safe; never add a dynamic light |
| Standing queue | KS-30, KS-32, KS-69 | 0 (walker instances) | walker instances | `Life.sync` | small | 0 | Bounded by the 4 spare slots: one stall at a time |
| Moving rigid actor | Crocodile (KS-07) | +1 while visible | ≤ 1,200 | Path step + yaw (< 0.05 ms) | Opaque, mostly underwater | 0 (procedural) | Safe if one actor at a time |
| Skinned actor | Costumed performer (KS-01/02) | +1 (+1 shadow on Medium/High) | ≤ 3,000 | `AnimationMixer` update (≈ 0.1-0.3 ms on the phone, to measure) | Skinning in the vertex shader | 0 if a shipped GLB is reused; a new Rocketbox clip ≈ 30-60 KB | **Watch**: one actor, update only within 60 m and on screen |
| Stall crowd kit | KS-64, KS-66 | +2-4 (canopies, tables, goods) | 5-20k | Crowd sync | Moderate | Small | **Watch**: only in their own chunk, only on their days |
| Transparent water jets | Musical fountain (KS-35) | +2-3 | small | particle update | **High overdraw** on a pixel-bound phone, at night, in the old-town scenes | Audio ≈ 200-500 KB | **Risk**: Low gets a reduced, opaque version or none |
| Historical overlay | KS-16, KS-25, KS-54 | Replaces modern geometry in a mode | Up to a chunk's worth | Rebuild on switch | Same as a chunk | Possibly photos | Separate mode; never both eras at once |

## 3. Proposed budgets for the secrets layer

All numbers are measured on the real phone on Low, by day and at night, against the same build with `?secrets=0`:

| Gate | KS1 (static) | KS2 (encounters) | KS3 (stalls, fountain) |
|---|---|---|---|
| p95 frame time, scenes A, C, E (+ F, G when touched) | ≤ +0.5 ms | ≤ +0.5 ms | ≤ +0.5 ms; the fountain gets a separate night gate |
| Draw calls in view | ≤ +1 in A and C | ≤ +2 while an actor is on screen | ≤ +4 at a stall site |
| Triangles per chunk | ≤ +3,000 full / +800 low detail; never above the `PLAN_N2` +15 % rule | actor ≤ 3,000 | ≤ +20,000 at a stall site |
| New shader programs | **0** (shared landmark / lamp-glow / walker materials) | 0 for the crocodile; at most 1 for the skinned costume, pre-warmed via `prepareDraw.ts` / `whenCompiled` | ≤ 1, pre-warmed |
| Chunk build time (`0_-1` and any secret chunk) | ≤ +5 ms, no new frame over 100 ms | none (actors live outside chunk builds) | ≤ +10 ms |
| JS + data download | ≤ 50 KB | ≤ 120 KB including clips | ≤ 600 KB including audio |
| Manager tick | ≤ 0.1 ms at 4 Hz, no allocation per tick | director ≤ 0.2 ms | |
| Memory | textures ≤ 2 MB GPU total | one mixer | |

## 4. Techniques the brief asked about, judged against this codebase

| Technique | Use it? | Why |
|---|---|---|
| Lazy-loaded GLB | Only for KS2 performers (reuse a shipped character GLB first) | Everything else is procedural (`Model` kit) and costs no download |
| Mesh instancing | Yes for repeats (Kucing Kucing cats, Lucky cats, lanterns, offerings) | One `InstancedMesh` per repeated prop per chunk |
| Shared materials | Mandatory | Use `ctx.mats.landmark`, the lamp-glow material and the walker material. A new material means a new program and a compile stall |
| Texture atlases | Yes for murals and shopfronts | `src/world/arch/HeritageAtlas.ts` and the V9 shopfront atlas already exist |
| LOD | Kit `lowDetail` rings at the chunk level; no separate LOD files | `buildCrocodiles` already builds fewer rings at low detail |
| Distance-based animation | Yes | Mixer and swim update only within 60-80 m and only when on screen |
| Frustum culling | Default three.js; keep bounding spheres tight | Merged per-chunk meshes are culled per chunk |
| Spatial activation | Chunk keys | Secrets outside the 3×3 ring cost nothing; no global list is walked per frame |
| KTX2 compression | Not for KS1-KS3 | It would ship the Basis transcoder WASM for a few small textures. Revisit if photo-real facades come (DEVELOPMENT_ROADMAP.md) |
| Mesh compression (Draco / meshopt) | Not needed | Procedural geometry; the shipped GLBs already use `KHR_mesh_quantization` |
| Asset caching | Use the browser cache and `?v=` data hash as the project does | |
| Device quality | Low hides stall props beyond 40 m and swaps fountain jets for a static lit basin | `QUALITY` presets in `GraphicsSettings.ts:19-23`; `AdaptiveResolution` (:47) |

## 5. Risks, highest first

1. **Old-town night budget.** A and C are already over 33 ms at night (accepted). Anything with transparency or
   extra fragment work at night in the old town, such as fountain jets, glowing murals or lantern strings, adds to a
   number the owner has already stretched once. Keep it to opaque, shared materials, and gate on the night runs.
2. **Waterfront chunk `0_-1`.** It is the heaviest chunk build. Secrets there (KS-47, KS-49, KS-69, the crocodile
   cordon) should add their geometry to the existing crocodile mesh, or ride a separate mesh built after the chunk.
3. **Walker slots on Low.** Queues for several stalls would push ambient walkers out (`sync` stops at `maxWalkers`).
   Give the spare slots to the nearest open stall only.
4. **New shader programs.** A skinned costume or emissive variant must be pre-compiled, or the phone stalls for over
   200 ms on first sight (the shader-prep e2e catches this).
5. **Encounter frequency.** A random actor that appears too often turns into constant cost. One actor at a time,
   daily seeded, at most a few times per in-game night.
6. **Garbage collection.** The tick must reuse arrays. Card text is created when the card opens, not per frame.

## 6. Benchmark protocol (for every KS milestone)

1. **Builds.** Production build of the candidate and the same build with `?secrets=0`, alternated (the `kuching-verify`
   method). Three runs each.
2. **Phone.** On the real phone, use the *perf-south* phone bench with `--query=time=day&rain=off` and again with the
   night hour, scenes A, C, E, plus F and G when touched. Check that the screen is awake and close stale tabs first
   (memory: phone-bench pitfalls).
3. **Desktop.** `tools/dev/drive-bench.ts --mobile --quality=low --cpu=4` for the same scenes, plus
   `tools/dev/chunk-tris.mts` for the chunks that hold secrets.
4. **A/B probe.** A `secrets-probe` in the style of `life-probe.ts --ab` reports the tick cost and the actor cost
   in one page.
5. **Shader prep.** The shader-prep e2e passes with no new program compiled after `ready`.
6. **Report.** Table p95, p99, frames over 100 ms, draw calls and triangles in view, and the chunk build ms for `0_-1`,
   in the milestone NOTES.md.
