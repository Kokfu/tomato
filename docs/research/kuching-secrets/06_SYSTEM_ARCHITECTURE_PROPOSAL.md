# 06 · System architecture proposal: a small "Kuching Secrets" layer

**Status: proposal only. Nothing here is implemented.** Code references are to `night/city-realism-2` at `2037aba`
unless marked *perf-south*, the unmerged line at `claude/perf-south-merge2-3c1148` (`b3edccc`) that adds chunk
workers and the S2 map.

## 1. The recommendation in one paragraph

Add a small module, `src/secrets/`, built on the pattern the game already uses for the bronze crocodiles and the fritter
cart:

- a pure placement table;
- a chunk-keyed builder registered with `LandmarkManager`;
- collision and vegetation keep-out hooks;
- a `clockListeners` entry for hours and rain;
- one feature flag.

Three new pieces sit on top of that pattern: a **4 Hz proximity check**, a **journal saved under its own key**, and a
**"Secrets" screen on the in-game phone**. Encounters (KS2) and stalls (KS3) are added later as two narrow extensions,
not as a framework. Of the nine components named in the brief, three are needed now, two later, and four not at all
(§6).

## 2. What already exists and is reused

| Need | Existing code | Notes |
|---|---|---|
| Lat/lon to world | `geoToWorld(lat, lon)` and `worldToGeo` in `src/world/GeoProjection.ts:93,99` (origin 1.5585 N, 110.3445 E; x = east, z = −north) | Also exposed as `window.__k3d` (`main.ts:896`). Store every secret as lat/lon. |
| Chunk-keyed geometry | `LandmarkManager.register({ buildingIds: [], chunks: [key], build })` (`src/world/LandmarkManager.ts:24,45`); `*buildForChunk` (:63) | The crocodiles use exactly this (`src/world/landmarks/index.ts:42`). The geometry is chunk-local and disposed with the chunk. |
| Procedural models | `Model` kit (`src/world/landmarks/kit.ts:178`); `.mesh(ctx, name)` makes one draw call on the shared `ctx.mats.landmark` (:389) | No GLB download. All statues in the catalogue can be built this way. |
| glTF models with LOD | `LANDMARK_REGISTRY` + `LandmarkModels` (`registry.ts:122`, `LandmarkModels.ts:51,83`), lod0 at 130–150 m, lod1 at 900 m; canvas `PlaqueSpec` plaques (`modelMaterials.ts:6,52`) | Use only when a model is too detailed for the kit. |
| Hours, rain, date | `CLOCK` + `clockListeners` (`src/world/env.ts:31,33`); `pageCalendar()`, `activeEvents(ymd, hour)` and `EVENTS` (36 entries) in `src/world/icons/calendar.ts:229,245,163`; `FIXED_DATE = '2026-11-28'` in an automated browser | `activeEvents` and `pageEvents` have **no runtime caller yet**. The secrets layer would be the first. |
| Night look | `ENV` uniforms `uNight`/`uWet` (`env.ts:6`); the lamp-glow material reused by the crocodile icons | Emissive details (Eco Mao, LED boat trim) need no new light. |
| Standing people | `Life.fritterQueue()` (`src/life/Life.ts:286`): `Walker` objects with `stand: true`, drawn by the walker `InstancedMesh` | No extra draw call. Limited to **4 spare walker slots** (`LifeRender.ts:417`), which the fritter queue already uses on Low. |
| Collision | `CollisionWorld.addChunk` gathers pure obstacle functions (`crocObstacles(key)` at `CollisionWorld.ts:161`); `setDynamicWall` / `setExtraWalls` (:101, :106) | Add one `secretObstacles(key)` beside `crocObstacles`. |
| Trees off statues | `statueKeepOut` / `crocKeepOut` in `VegetationBuilder.ts:15` | Add the secrets' footprints. |
| "Something is near" prompt | `PlacePanel` "Inspect Shop" within 7 m via `places.near()` (`PlaceIndex.ts:117`, `main.ts:604`) | The model for a "Discover" prompt. |
| Notifications | `GameMenu.toast(text, s)` (`GameMenu.ts:232`), passed around as `host.toast` | One shared toast element. |
| Phone screens | `Phone` with `Screen = 'home' \| JobKind \| 'garage'` (`src/ui/Phone.ts:46`); `row()` (:121), `show()` (:131); home rows at :149–160 | Add `'secrets'`. |
| Save pattern | `save.ts`: `SAVE_KEY 'k3d.save'`, `SAVE_VERSION 1`, never throws; `parseSave` rejects any other version (:33) | The economy plan's E0 moves to `k3d.save2` (done on `night/economy-1`, `82bc3cc`, not merged). |
| Flags | `src/flags.ts` (`Flags` :14, `LAB_FLAGS` :30, `parseFlags` :33), module wrapper like `iconsFlag.ts` | Every flag defaults to on in a browser. A default-off flag needs a per-flag default (a three-line change). |
| Credits | `src/ui/Credits.ts` (N2-M0a) lists every third-party asset from `docs/ASSETS.md` | `docs/ASSETS.md` still says the page is "not built yet" (lines 88, 117). That text is stale. |
| Tests | `tests/unit/icons.test.ts` (pure tables, dates, positions); `tests/e2e/icons.spec.ts` (finds meshes by name, `setTime(14)`, rain) | Copy the same structure. |

## 3. Components

```
src/secrets/
  secretsFlag.ts      flag wrapper (?secrets=0|1), like iconsFlag.ts
  table.ts            PURE data: SecretDef[] (lat/lon, kind, conditions, card text, sources, era, photo)
  conditions.ts       PURE: isVisible(def, ymd, hour, rain) built on calendar.ts EventWhen + hours + rain
  index.ts            chunk bucketing (Map<chunkKey, SecretDef[]>), registerSecrets(manager) for LandmarkManager
  build.ts            ONE builder per chunk: merges every static secret of that chunk into ONE Model mesh
  SecretsManager.ts   4 Hz tick: nearest secrets in the 3x3 chunks around the player, discover radius,
                      optional line-of-sight (collision.rayWalls), fires toast + journal
  journal.ts          localStorage 'k3d.secrets' {v:1, found:{id: isoDate}}, never throws (save.ts pattern)
  ui/SecretsScreen.ts phone screen: found / not found (silhouette + hint), card, sources, credits
```

### 3.1 The data model (KS1 fields only)

```ts
interface SecretDef {
  id: string;                       // 'KS-45' (matches 11_DISCOVERY_REGISTRY.json)
  kind: 'object' | 'card';          // object: has geometry; card: story attached to something that already exists
  at: { lat: number; lon: number }; // never world metres in data
  build?: string;                   // builder id in build.ts; omitted for cards on existing models
  radius: number;                   // discover distance, m (default 12; 25 for big landmarks)
  needsSight?: boolean;             // line-of-sight test through collision.rayWalls
  when?: EventWhen; hours?: [number, number]; dryOnly?: boolean;  // reuse calendar.ts types
  era: 'now' | 'then';              // 'then' only renders in the KS6 historical mode
  card: { title: string; body: string; sources: { label: string; url: string; date?: string }[]; credit?: string };
  set?: string;                     // journal set: 'cats', 'river', 'lost-kuching', 'food'
  photo?: boolean;                  // offered to the economy plan's E6 photo hunt
}
```

Fields the brief lists that are **deliberately not in KS1**: spawn and despawn radius (chunk streaming already does
this), level of detail (the kit's `lowDetail` path does it per chunk), encounter probability and animation (KS2),
seasonal conditions beyond `EventWhen` (`calendar.ts` already covers yearly, weekday, nth-weekday and date ranges),
and multiplayer ids (KS7).

### 3.2 Discovery flow

1. Chunk `cx,cz` builds, and `build.ts` merges its static secrets into one mesh named `secrets-<key>`. A chunk without
   secrets costs nothing.
2. `SecretsManager.tick()` runs 4 times a second, the same rate as `Play.stepJob` (`Play.ts:514`). It reads the player
   or vehicle position and scans the secrets in the 3×3 chunk keys around it (fewer than 20 entries). Within `radius`,
   and in sight if `needsSight`, the secret is marked found.
3. On first discovery a toast appears: "Kuching Secret found: the Cat Family". The journal writes once, and the phone's
   Secrets screen shows the card with its sources.
4. If a secret has `when` or `hours` (for example a stall or the crocodile cordon), one `clockListeners` entry toggles
   its `visible` part. Parts that toggle must use `adopt()` on *perf-south*
   (`src/world/worker/adopt.ts`), because chunk builders run in a worker there.

### 3.3 Extensions, added only when their phase starts

| Extension | Phase | Design | Why not a framework |
|---|---|---|---|
| **Encounter director** | KS2 | At most **one** live actor in the world. Candidates are filtered by chunk ring and conditions. A daily seed `hash(ymd, id)` decides whether an encounter happens, so tests stay deterministic under `FIXED_DATE`. Actor kinds: `swimmer` (the crocodile: a rigid kit mesh moved along a path inside `collision.inWater`, at y = `WATER_LEVEL`, with a sine yaw, dive and surface), `performer` (one extra `GlbCharacter` reusing a shipped character GLB, an original costume texture and a Rocketbox wave or dance clip), `glimpse` (the red umbrella: a walker-like figure at the edge of view that is removed when the player is within 25 m). The mixer runs only within 60 m and when on screen. | One actor slot bounds the cost on the phone. Three hard-coded kinds are simpler than a behaviour system. |
| **Stall behaviour** | KS3 | Generalise `FRITTER_OPEN` / `fritterOpen` / `fritterPeople` (`src/world/icons/places.ts:134-156`) into a `StallDef` table: anchor, hours, closed days, rain shut, queue size. `Life.fritterQueue` becomes `stallQueues()`. The 4 spare walker slots go to the **nearest** open stall only. | Keeps the Low preset's walker budget. Only one stall is ever within the 55 m walker ring at a time in the old town. |
| **Era switch** | KS6 | `?era=then` (or a pause-menu toggle) renders only `era: 'then'` secrets and hides named modern objects listed per overlay. The UI always shows "Historical view (about 1960s): not today's Kuching". | Demolished buildings never appear in the modern map, as the brief requires. |

## 4. Integration points (the only existing files KS1 would touch)

| File | Change | Risk |
|---|---|---|
| `src/flags.ts`, `docs/FLAGS.md`, `tests/unit/flags.test.ts` | Add `secrets` (default off until the owner accepts) | Economy E0 also adds flags: merge conflict risk, but small |
| `src/world/landmarks/index.ts` | One `registerSecrets(manager)` call behind `secretsEnabled()` | None |
| `src/world/CollisionWorld.ts:161` | `secretObstacles(key)` beside `crocObstacles` | None |
| `src/world/VegetationBuilder.ts:15` | Keep-out footprints | None |
| `src/ui/Phone.ts:46,149-160` | `'secrets'` screen and a home row | **Economy plan edits `Phone.ts` (wallet, garage, jobs)** |
| `src/main.ts` | Construct `SecretsManager`, give it the player, collision, toast and phone | Small |

Everything else is new files. On *perf-south*, `build.ts` runs inside the chunk worker and so must import only
worker-safe modules (no DOM).

- **Flags in the worker.** `src/world/worker/workerEnv.ts` passes the page's `location.search` to the worker through
  the worker's name, so `secretsEnabled()` reads the same value there.
- **Objects the main thread must toggle.** Tag them with `adopt(o, name)` and register an `adopter(name, …)` once per
  module (`src/world/worker/adopt.ts`).

## 5. Alternatives considered

| Option | For | Against | Verdict |
|---|---|---|---|
| **A. Keep hard-coding each icon in its district file** (the current `icons` approach) | Zero new structure | Data spread over `places.ts`, `padungan.ts`, `V5Scene.ts`, `CollisionWorld.ts`; no journal; every new item edits shared files | Fine for 3 items, not for 15–40 |
| **B. Pure TS table + chunk-keyed builder (recommended)** | Unit-testable in node like `calendar.ts`; no fetch; worker-safe; one place for sources | Data ships in the bundle (about 10 KB for 30 entries) | **Use for KS1–KS3** |
| C. JSON in `public/data/kuching/secrets.json`, fetched after `ready` | No bundle growth; editable without a build | Needs validation, a `?v=` hash and a loading state; overkill under ~100 entries | Revisit if the table passes 100 entries |
| D. Bake secrets into chunk data at `npm run data:build` (like N3-M2's chunk context data) | Cleanest for the worker path; zero runtime lookup | Couples the feature to world regeneration; every text fix means a data rebuild and re-pinned tests | Not now |
| E. A general ECS / quest engine | Flexible | Large, unrelated to the measured needs, risky on the phone | No |

## 6. The brief's components: needed now, later, or not at all

| Proposed component | Verdict | Instead |
|---|---|---|
| DiscoveryRegistry | **Now** (`table.ts`) | |
| DiscoveryManager | **Now** (`SecretsManager.ts`) | |
| ProximityTrigger | **Now**, inside the manager | Not a separate class |
| DiscoveryJournal | **Now** (`journal.ts` + phone screen) | |
| EncounterManager | **KS2** (one-actor director) | |
| AchievementManager | Not needed | Journal sets ("all cats"), and economy E6 pays for photos |
| SeasonalEventManager | Not needed | `calendar.ts` `EVENTS` / `activeEvents` already exist |
| GeographicSpawnSystem | Not needed | Chunk keys and chunk streaming |
| AssetStreaming integration | Not needed | `LandmarkModels` LOD loading already streams GLBs by distance |

## 7. How it meets the economy plan

- **Photo hunt (economy E6)** plans to photograph "the public landmarks, 16 named `tourism=artwork`, 6 viewpoints"
  (`PLAN_ECONOMY.md:107`). Secrets with `photo: true` should feed the same list, so there is one catalogue of
  photographable things, not two. E6 pays; the journal records.
- **Time trials (E7)** already plans closed courses with checkpoints. A Matang or 3rd Mile roundabout challenge (KS5)
  should be an E7 course, not a new system.
- **Tambang ferry (E9)** owns boat driving. Secrets only adds the LED trim and the card to the moored boats.
- **Save:** keep `k3d.secrets` separate. It holds no money, works with `?econ=0`, and is unaffected by the economy's
  save v1→v2 migration. If the owner later wants one save, fold it into `k3d.save2` as a `secrets` field.

## 8. Data rules carried over from the project

- Positions come from OSM (ODbL) or are measured in the game. **Never from Google Maps, Street View or Earth**,
  which are eyes-only (`research_notes/.../photo_and_map_sources.md`).
- Card text uses only facts with a source. Each card lists its sources, and folklore cards begin "Locals say…".
- Private individuals are never named. Businesses are named only as public facts. No real number plates, and no
  trademarks or franchise characters.
- A secret whose existence in 2026 is unconfirmed (for example the climbing cat, KS-10) stays out of the table until a
  site check confirms it.
