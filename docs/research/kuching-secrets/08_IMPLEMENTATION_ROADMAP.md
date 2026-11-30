# 08 · Implementation roadmap

**Proposal for the owner's approval. It does not replace `PLAN.md`, `PLAN_SOUTH.md` or `PLAN_ECONOMY.md`.**

## 1. Naming: phases are KS0-KS7, not E0-E7

The brief's provisional phases were called E0-E7. `PLAN_ECONOMY.md` already uses E0-E10, and its E0 is committed on
`night/economy-1` (`82bc3cc`). This package therefore calls the phases **KS0-KS7** ("Kuching Secrets"). The content
of each phase follows the brief, adjusted by the findings below.

## 2. Where KS fits among the existing plans

| Existing work (2026-11-29) | Effect on Kuching Secrets |
|---|---|
| **PLAN_SOUTH** on *perf-south*: P0-P3 and S2 done; the overnight chain S3a → S3b → S3c → S4 is authorised to run; no merge into `night/city-realism-2` without the owner | KS1 should be built on the **merged** line. The worker chunk builds (P1, `adopt()`) change how a chunk builder must be written, and S2 brings 3rd Mile, Kenyalang and ECO Mall into the map. Do not start KS1 on `night/city-realism-2` alone. |
| PLAN_SOUTH S0/S1 roundabouts: deferred, owner checks them later | The KS5 roundabout challenge (KS-04, KS-01's junction) waits for S1, which may regenerate islands. KS-42's monument sits on a roundabout island too. |
| **PLAN_ECONOMY** E0 done on `night/economy-1`; E1-E10 TODO | E0 edits `flags.ts`, `Phone.ts` and the save; KS1 edits `flags.ts` and `Phone.ts`. Land E0 first, or keep KS1's edits to the 4-6 lines listed in 06 §4. Economy E6 (photo hunt) and E7 (time trials) consume secrets; E9 (tambang) owns boat rides. |
| Icons (crocodiles, fritter cart, Great Cat outfits) shipped under `icons` | KS1 generalises that pattern. It does **not** rewrite the shipped icons: their cards reference the existing models. |
| Night 3 / N3-M3 night light accepted at 36/35 ms in the old town | KS night features gate on night runs (07 §3). |

**Order:**

1. The owner merges *perf-south* (with S3/S4 when done) into the main line.
2. Economy E0 lands.
3. **KS1** starts on that tip in its own worktree.
4. KS2 and KS3 can then run beside economy E1-E5, as long as they don't touch the same files.
5. KS4 follows each map growth.
6. KS5 runs with economy E6/E7.
7. KS6 waits for licensed historical photos.
8. KS7 stays research only.

## 3. Phases

Effort is relative: **S** ≈ one focused session, **M** ≈ 2-3 sessions, **L** ≈ a night milestone, **XL** ≈ several.

### KS0 · Research and evidence (this package): DONE pending the owner's review
- 79 candidates (the 35 in the brief plus 44 more) with sources, OSM positions, coverage, scores and blockers.
- **Still open before KS1:** the owner's decisions in §5, the cultural review of the Gawai outfit (KS-36), and the
  site or resident checks for the KS1 items marked "check" (`12_RESEARCH_GAPS.md`).

### KS1 · Static discoveries and the journal (M core + S per item)
**Scope:** the `src/secrets/` core (06 §3: table, manager, journal, phone screen, flag) and about ten secrets, all
inside today's map and all without a permission blocker:

| # | Secret | Form |
|---|---|---|
| 1 | KS-08 + KS-36 Great Cat | Card on the existing model ("angry eyes" repaint; the wardrobe rows) |
| 2 | KS-07 (part 1) | "AWAS / DANGER" sign and taped-off stair flight on the existing crocodile terrace, dated to the 26 Nov 2026 cordon, plus a card |
| 3 | KS-17 Satok bridge | Card on the existing rebuilt bridge (1926-2004-2021 story, public-domain CO 1069 photo) |
| 4 | KS-34 Penambang | Card on the moored boats + LED trim at night (emissive, no light) |
| 5 | KS-45 Cat Family fountain | New kit model with a static basin and floodlight glow |
| 6 | KS-48 Brooke Memorial (KM0) | New kit model by the Old Courthouse |
| 7 | KS-55 Ghost rails | Rail strips and a card near Brooke Dockyard / Jalan Market (PD + CC BY-SA photos) |
| 8 | KS-46 Robo-Cats, KS-47 Kucing Kucing | Small kit models; KS-47 after a position check |
| 9 | KS-59 All Joy shutter | Closed-shop texture and a card (if the unit is still closed) |
| 10 | KS-67 + KS-68 voice pack | Teh C peng and Sarawak Malay lines on cards and toasts, checked by a native speaker |
| 11 | KS-71 Red lanterns | Wire the existing `red-lanterns` event to the V5 lanterns (no core needed; seasonal) |

**Acceptance gates:**
- Unit tests: table, conditions and journal pass in node. Every entry has a source. Every placed entry has a lat/lon
  inside `DATA_BBOX`, measured on site or taken from an OSM anchor. Text-only entries (KS-67/68) have no position.
- e2e: teleport next to each secret, then see the toast and the phone entry, and the found state survives a reload.
- With `?secrets=0` nothing changes: same draw calls, same chunk triangles, same picture.
- Phone gates in `07 §3` pass by day and at night.
- Credits list any CC BY-SA photo shown on a card.

### KS2 · Animated encounters (L)
**Scope:** the one-actor encounter director (06 §3.3), then:
- **KS-07 swimming crocodile:** rare, night, dry or light rain, near the floating mosque and terrace.
- **KS-29 red-umbrella glimpse** near Satok on rainy nights.
- **KS-02 Waterfront costumed photo performer:** an original costume on an adult or mascot, evenings, Fri-Sun.
- **KS-60 boy deity** at the Wayang Street fountain, only after Hong San Si is modelled.

**Gates:** at most one actor; deterministic under `FIXED_DATE` (an e2e forces the encounter with
`?encounter=<id>`); no new frame over 100 ms on first appearance; the phone gates in 07.

### KS3 · Culture and atmosphere (L)
**Scope:**
- Generalise the fritter cart into a stall table: KS-30 Choon Hui morning queue, KS-32 ice kantong, KS-69 gula
  apong ice cream, KS-70 kek lapis window.
- A stall kit for the weekly KS-64 Satok market and the seasonal KS-66 Ramadan bazaar.
- Seasonal dressing driven by the existing `EVENTS` table: KS-65 ghost-month offerings (reviewed).
- KS-20 Lorong Cathay vendors, KS-22 the Tower Market hose tower, KS-24 the closed Saujana terminal.
- KS-35 the musical fountain, once show times are known, with a Low-preset fallback.
- KS-63 putu mayang kapcai and KS-38 Christmas-light car as ambient traffic.

**Gates:** the walker-slot rule (nearest stall only); stall-site budget (07 §3); fountain night gate.
**Coordinate** food items with economy E3/E6 delivery text and boats with E9.

### KS4 · Wider geography (follows the map plans; XL in total, mostly not KS work)
| Area | Items | Depends on |
|---|---|---|
| S2 south (already built on *perf-south*) | KS-09 kangaroo, KS-01 3rd Mile hero (with KS2), KS-43 Kenyalang hornbill, KS-14 Lucky cats at Hui Sing / MBKS | Merge of *perf-south* |
| S3b Saradise | KS-14 Lucky cats at Saradise | S3b |
| North edge to about 1.584 N (S2) | KS-11 Eco Mao (with permission) | S2 merge; artist |
| Small growth not in any plan: east to about 110.39 E, west to about 110.30 E, north to about 1.59 N | KS-13 Bintawa kotak boat; KS-04 Matang roundabout; KS-79 Cat Museum | **Owner decision**: add to the map plan or not |
| Far outside (not recommended now) | KS-05 Samarahan expressway, KS-15/KS-50 Serian, KS-26/27/61 Santubong | A regional map; a horizon silhouette of Santubong is the only cheap option (KS-26), if the sightline is real |

### KS5 · Interactive gameplay (M, mostly inside economy E6/E7)
- Journal sets as trails: "Cat City" (KS-08, 10, 14, 45, 46, 47, 79), "River" (KS-07, 34, 35, 49), "Lost Kuching"
  (KS-17, 18, 19, 22, 24, 25, 54, 55, 59) and "Makan" (KS-30, 31, 32, 33, 67, 69, 70).
- Photo hunt: secrets with `photo: true` join economy E6's list.
- Driving challenge: a roundabout course as an economy E7 course (after S1 and the owner names the roundabout).
- KS-40 rival delivery rider messages in the economy's delivery screens.

### KS6 · Historical Kuching, "Then & Now" (L per overlay)
- An era switch with a permanent "Historical view" label (06 §3.3).
- Pilot overlays, chosen by evidence and photo licence:
  1. **KS-17 the 1926 Satok bridge** (public-domain CO 1069 photo).
  2. **KS-22 the 1922 power station chimneys and 1965 Electra House** (CO 1069-type photos; confirm licences).
  3. **KS-25 the Gambier Street market** (ask SHS for the 2008 measured drawings).
- Later: KS-54 Aurora Hotel, KS-16 Satok Sunday market, KS-18/19 the cinemas, KS-12 the orangutan murals (artist's
  permission), KS-58 bus liveries.

### KS7 · Multiplayer (research only)
- No infrastructure. Two things in KS1-KS2 keep it possible later: stable secret ids, and **daily-seeded** encounters,
  which mean two players on the same date see the same crocodile on the same night without a server.
- Treasure hunts and photo contests would build on the journal sets.

## 4. Effort summary

| Phase | Effort | Can run in its own worktree? | Blocked by |
|---|---|---|---|
| KS1 | M core + about 10 × S | Yes (new files + 4-6 hook lines) | Merge of *perf-south*; economy E0 (soft); owner decisions |
| KS2 | L | Yes, after KS1 | KS1 |
| KS3 | L | Partly (stalls touch `Life.ts` and `places.ts`) | KS1; coordination with economy E3/E6/E9 |
| KS4 | XL (map work owned by PLAN_SOUTH or later plans) | No (follows map plans) | Map growth |
| KS5 | M | No (inside economy E6/E7) | Economy E6/E7; PLAN_SOUTH S1 |
| KS6 | L per overlay | Yes | Photo licences |
| KS7 | - | - | - |

## 5. Decisions for the owner before KS1

1. Approve the phase names (KS) and the order in §2: KS1 after the *perf-south* merge.
2. Should `secrets` start default-off (`?secrets=1` to try it) and switch on like the other flags once accepted?
3. Keep the journal as its own save key `k3d.secrets`, or fold it into economy save v2?
4. Which roundabout is "the infamous Matang roundabout"? (No evidence found; KS-04 stays parked until named.)
5. Should the map grow slightly east (Bintawa), west (Matang) or north (Cat Museum)? Or stay as planned?
6. May a Dayak reviewer check the shipped Gawai outfit's feathered headband (KS-36)? May a Sarawak Malay speaker check
   the voice lines (KS-68)?
7. Costumed performers: approve the original "Kuching hero" direction (05 §4) and that no child performer is depicted.

## 6. Decision log

- **2026-11-29: the owner approved the KS1 plan** ("Approve KS1 plan"). This settles decision 1: the KS phase names,
  and the order in §2, in which KS1 starts on the merged *perf-south* tip in its own worktree.
  - **Gate not yet met.** On 2026-11-29 *perf-south* was **not** merged into `night/city-realism-2`. S3a was done and
    S3b running on that line, so KS1 has not started.
  - Decisions 2 and 3 take this package's recommendation unless the owner says otherwise: the `secrets` flag starts
    default-off, and the journal uses its own key `k3d.secrets`.
  - Decisions 4-7 stay open. None of them blocks the KS1 core.
  - Until a reviewer is found (decision 6), the KS-36 card text and the KS-68 voice lines ship only as drafts, behind
    the default-off flag.
