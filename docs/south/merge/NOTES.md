# Merge: night 3 and the icons into perf-south (before S2)

The owner, 2026-11-28: **"Merge first, then S2."** Branch `claude/perf-south-merge-01ff4c`, from `438f99e` (P0–P3, the
owner's acceptance of A at 33.3 ms, the e2e fix). Three real merge commits, in this order:

| Merge commit | Branch merged | What it brings |
|---|---|---|
| `139fb72` | `night/city-realism-2` = `43128c0` | Icons Q1–Q3: bronze crocodiles, the banana fritter cart, the Great Cat's eyes and outfits (`?icons=0`) |
| `f5224d6` | `night/n3-m2-weak-places` = `f11f151` | N3-M2: Satok's halls and market, The Spring's frontage, the mosque forecourt, no type flips at chunk borders (`?places=0`); every chunk file carries `ctx` |
| `103d603` | `night/n3-m3-night-rain` = `f6df8a7` | N3-M3: lamp, shop and headlight light on walls and people, rain stopping under roofs, one wet look (`?nightlight=0`) |

## Conflicts and how they were resolved

**1. Icons (`139fb72`).** One conflict: `docs/FLAGS.md` (P2/P3's flag rows and the `icons` row, both kept). Checked: the
crocodiles and the cat's outfit use `ctx.mats` only, so they build in the chunk worker; the icons calendar reads
`location.search` and `navigator.webdriver`, which P1's `workerEnv.ts` already sets in the worker (same date on both threads).

**2. N3-M2 (`f5224d6`).** Seven conflicts:
- `src/world/ChunkManager.ts` (CRLF kept): kept P1's `patchChunkData(c.data)` in `fetchChunk`; **N3-M2's `patchPlacesData`
  moved into `patchChunkData` in `src/world/worker/chunkData.ts`** (after `patchHeroData`), so the worker and the main thread
  drop the same forecourt footprints. N3-M2's two imports in `ChunkManager.ts` dropped.
- `src/flags.ts`, `tests/unit/flags.test.ts`: `icons` and `places` both kept.
- `src/world/CollisionWorld.ts`: the crocodile plinths and the Satok stalls both added to the obstacle list.
- `src/world/landmarks/index.ts`: crocodiles, Satok market and The Spring all registered. Satok and The Spring use the shared
  landmark material (`kit.ts` `Model`), so no `MODULE_MATERIALS` entry was needed.
- `playwright.config.ts`: kept the e2e fix's per-checkout port and fresh server (N3-M2's `PUBLIC_PORT` line dropped; the
  config sets `PUBLIC_PORT` for the server itself).
- `tools/dev/shots.ts`: the same `--url` fix on both sides; N3-M2's comment kept.
- `node tools/generate-world/build-context.ts` re-run after the merge: idempotent, no chunk file changed (hash `b439ee3b76`).

**3. N3-M3 (`103d603`).** Six conflicts, plus two fixes where P2/P3 meet N3-M3:
- `src/main.ts` (CRLF kept): P3's `lowCar.update(...)` first, then N3-M3's roof-mask update (the merged Low car hangs under
  `driving.mount`, which the roof mask leaves out); `adaptive` and `roofMask` both in `__k3d`. P2's `lighterFrames` and P3's
  other hunks merged without conflict.
- `src/flags.ts`, `tests/unit/flags.test.ts`, `docs/FLAGS.md`: `icons`, `places`, `nightlight` all kept.
- `PLAN_N3.md`: N3-M2's DONE row and N3-M3's PARTIAL row both kept (with their commits); both decision logs kept.
- `playwright.config.ts`: the e2e fix's version kept again.
- **Fix, `src/vehicle/lowCar.ts`:** N3-M3 makes `CarModel`'s four materials `litAtNight`, but P3's Low car draws the merged car
  with its own Lambert material, so on Low the player's car went unlit by lamps and shops. Its material is now
  `litAtNight(m, 'low-car-nl')` (a no-op with `?nightlight=0` and in node tests). Headlights are unaffected either way:
  N3-M3 takes them from the car's position (`main.ts`), and the beam patch is a separate mesh that P3 does not merge.
- **Fix, `src/v5/lowTier.ts`:** N3-M3 leaves the V5 asphalt, paving, stone, foliage, glow and wire materials out of the roof
  mask (`markNoRoof`), by material. On Low, P2 swaps those for Lambert twins, which were not in the set, so trees, lanterns
  and wires in the V5 section would have kept the ground dry beneath them. A twin of a `noRoof` material is now `noRoof` too.
- **Checked, no change:** N3-M3's new terms in `src/v5/materials.ts` (`wetGround`, `injectNightLight`) use `kAlb`, `p`, `n`,
  `diffuseColor`, `material.diffuseColor`, `geometryPosition` and the ENV/NL/ROOF uniforms; all exist in a Lambert shader, and
  the twins run the original `onBeforeCompile`, so they compile unchanged (the pre-existing `kRough = roughness` line is
  already rewritten by `twin()`). The program keys gain `-n3`, so twins get `…-n3-lam`.
- **Checked, no change:** `LifeRender.ts` merged cleanly. P2's per-instance culling decides only which traffic and walkers are
  drawn; N3-M3's headlight lights come from `life.traffic.vehicles` (the simulation) in `main.ts`, so a culled car still lights
  the wall in view. The 26 m night margin covers the beam patches (17 m long); the light on people is per pixel of what is drawn.
- **Checked, no change:** the worker carries N3-M3's light sources. `userData.lights` (number arrays) on the lamp-pool meshes and
  the bare `shop-lights` Object3D survive `serialize.ts` (`cleanData` keeps plain data; bare Object3Ds are a node type), and
  `NightLights` reads the chunk groups' direct children, which the worker path keeps.

**4. Found by e2e after the merge (`b250c61`).** `icons.spec.ts` Q1 failed: the crocodiles' water jets never came on during
the fountain show. `crocodiles.ts` collects its jet meshes in a module-level `Set` when it builds them, and a clock listener
switches them; since P1 the chunk worker builds the landmark models, so the set filled in the worker and the main thread's
stayed empty. Fix: `src/world/worker/adopt.ts` (new): a builder tags such an object (`adopt(o, 'croc-jets')`, which sets
`userData.k3dAdopt`), and `deserializeObjects` hands each tagged object it rebuilds to the adopter registered under that
name on the main thread. Unit test `tests/unit/merge-adopt.test.ts`. No other builder keeps build-time state like this:
`clockListeners` / `envListeners` are used only by `crocodiles.ts`, `dun.ts` (its gold material, P1's `dun-gold`) and
`V5Scene.ts` (main thread).

## Checks

- **Typecheck** clean. **Unit tests** 384/384 (`npm test`; 359 at P3, +23 from the night-3 branches, +2 new).
- **e2e, full suite on a fresh server** (the e2e fix's per-checkout port 5563, `reuseExistingServer: false`), merge commit
  `103d603`, 41 min: **168 passed, 2 failed, 8 did not run** (`raw/e2e-full.txt`).
  - `icons.spec.ts` Q1: a real merge fault (above), fixed in `b250c61`.
  - `character-p5.spec.ts` E1.1 (worst frame ≤ 50 ms over 12 character swaps; it got 300 ms): a frame-time test, run while
    the phone bench was serving from this laptop. Its 8 serial siblings did not run after it.
  - Re-run on `b250c61` (`raw/e2e-rerun.txt`): `icons.spec.ts` 3/3 and `character-p5.spec.ts` 9/9 (E1.1 included). So all
    178 tests pass on the final code; 168 of them were not re-run after `b250c61`, which changes only the crocodiles' jets.
  - The layout specs' rewritten `docs/screenshots/*.png` were restored.
- **`node tools/dev/worker-compare.ts --dist=…/merge2 --quality=low`** (`raw/compare-low.*`): 82 chunks, **58 identical, 22
  differ only in the sign texture's `flipY`, 2 (`-1_0`, `2_-2`) in roads and kerbs at a chunk border** (the known neighbour
  race; P1 and P2 saw 2–4). **No "could not build" warning.** The visited places include the mosque chunks that N3-M2's
  forecourt patch changes (`-2_-1`, `-2_0`): identical apart from `flipY`.
- **`tools/dev/merge-probe.mts`** (new): the build at 21:00 on Low with `?worker=0` and with the worker, at Satok, The Spring,
  the waterfront crocodiles, India Street and Main Bazaar (`raw/merge-probe-low.json`): **the same numbers on both paths** in
  every place: fixed lights held by the loaded chunks (lamps 216–269, shops 0–441, festoons 0–45), lights gathered (12–188),
  lit slots by kind (Low: 3), the Satok market (2 models), The Spring (1), the crocodiles and their jets (1 each), and no
  worker warning. (A first attempt measured an old build: port 4199 was held by a leftover preview server, see pitfalls.)
- **Desktop (Medium, 1366×768, `merge2`):** the 14-view day tour (`desktop-day/`) and N3-M3's 28 night and rain views
  (`desktop-nightrain/`), compared side by side with N3-M2's tour (`docs/night3/m2/desktop`) and N3-M3's candidate shots
  (`docs/night3/m3/cand-desktop`). **Each night-3 improvement still shows:** the City Mosque's cleared forecourt (08), Satok's
  halls, stalls and lattice pylons (09), The Spring's canopy, fascia and portal (10); lamp and shop light on walls and
  five-foot ways (night 02, 04, 14), dry floors under the India Street arcades and Jalan China's five-foot ways in rain
  (rain 04, 14), the soft headlight patch and the lit car (x-car-night). Differences are traffic and walkers, and view 12's
  distant buildings (N3-M2's border-type change, expected).
- **Low, `?lowmat=0&lowcar=0` against the default, at night and in rain** (`low-lowmat-0/`, `low-lowmat-default/`, six views):
  the Lambert twins show N3-M3's wet road, puddles, warm tint, lamp light on the facades and the dry five-foot ways as the
  PBR materials do. The one visible difference is flatter, darker parked-car paint on the twins: P2's known half-vector
  issue (`lowTier.ts` `kL - kVv`, see P3's notes), not from the merge.
