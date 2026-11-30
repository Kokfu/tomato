# 05 · Asset and licence registry

Research only. **Nothing was downloaded.** The assets agent read the licence pages on 2026-11-29. Trust the licence
shown on the day of download, and record it in `docs/ASSETS.md` in the existing table format (asset, author, source,
file, bytes, SHA-256, licence, date, attribution, modifications, triangles). This is not legal advice.

## 1. The project's existing rules (unchanged by this package)

- Every shipped third-party binary is recorded in `docs/ASSETS.md`.
- CC0 assets get a courtesy credit. The Microsoft Rocketbox (MIT) notice ships as
  `public/models/characters/LICENSE-rocketbox.txt` and in the in-game **Credits** modal (`src/ui/Credits.ts`, N2-M0a).
  `docs/ASSETS.md` lines 88 and 117 still say the credits page is "not built yet". That text is stale; correct it on
  the next asset change.
- **Mixamo-derived files are rejected**: redistributing the raw files in a public web build is not clearly
  permitted. This package keeps that decision.
- Materials are replaced by Lambert at run time, and models go through glTF-Transform (resample, prune, dedup,
  quantise). No Draco, meshopt or KTX2 decoder ships.
- Photos: **Google Maps, Street View and Earth are eyes-only.** No tracing, saving, or copying positions. OSM
  (ODbL), Wikimedia Commons (per-file licence) and Mapillary (CC BY-SA 4.0) may be kept with attribution.
  News, blog and social-media photos are eyes-only.

## 2. Library licences (as read on 2026-11-29)

| Source | Licence | Watch out for |
|---|---|---|
| Quaternius | Older packs and Poly Pizza items dated 2021-2023 are labelled **CC0** | A new **Quaternius Asset License (QAL) v1.0** dated 2026-08-28 covers later releases: no standalone redistribution of the assets. The version in force on the day of download governs. Record it. |
| Poly Pizza | A label per model: CC0 or CC BY 3.0 ("Poly by Google" models need the credit "Poly by Google") | |
| Kenney | CC0 (Mini Characters, Food, Furniture, Watercraft, Car, Holiday, City kits read) | Chibi style clashes with the stylised-real look |
| Poly Haven | CC0 for everything | Models are 1-27k triangles with PBR textures; decimate and bake |
| Sketchfab | Per model: CC BY 4.0, CC0 1.0, NC/ND/SA, "Standard", "Editorial". Use only CC0 / CC BY | Download needs an account. Watch for ripped game assets carrying a CC label |
| Microsoft Rocketbox | MIT, already in the pipeline at pinned commit `0943055` | Ship the notice (already done) |
| BlenderKit | "Royalty Free" or CC0 | Royalty Free forbids redistributing the model itself: a public GLB is a risk. Backup only |
| Mixamo | Royalty-free inside a product; no redistribution of raw files (help page 403; FAQ via snippet) | Rejected, as before |
| OpenGameArt | Per asset | Nothing recommended |
| Wikimedia Commons 3D, Smithsonian 3D | No Kuching 3D files; Smithsonian unreachable (500) | |
| Tooling | glTF-Transform MIT; meshoptimizer / gltfpack MIT; Draco Apache-2.0; basis_universal Apache-2.0 | |

## 3. Candidate assets per need (none are shipped yet)

| Need | Best candidate | Creator | Licence | Triangles / faces | Rig / anim | Format | Conversion | Suitability |
|---|---|---|---|---|---|---|---|---|
| Swimming crocodile | **Procedural** (`Model` kit body + code undulation) | project | own | ≤ 1,200 | code | n/a | none | Best fit: the body is mostly underwater |
| | [Crocodile](https://sketchfab.com/3d-models/crocodile-172fe452ff70488191ba92779e5f4c31) | planeta-elefante | CC BY 4.0 | 4,940 | rigged, 4 clips (names unread) | GLB | decimate, Lambert | Fallback; credit `"Crocodile" by planeta-elefante, CC BY 4.0` |
| | [Crocodile](https://poly.pizza/m/2an6E2WjW3z) | Poly by Google | CC BY 3.0 | about 536 | static | GLB | none | Cheapest fallback |
| | ~~HSW Saltwater Crocodile~~ | hsejira | CC BY 4.0 label | 1,508 | - | - | - | **Rejected**: tags suggest it is ripped from a commercial game |
| Water buffalo statue (KS-15) | [Bull](https://poly.pizza/m/a8PIIYwF7r) | Quaternius | CC0 (dated 2021-09-07) | about 2.1k | animated | GLB | re-sculpt the horns | Serian is out of scope anyway |
| Kangaroo statue (KS-09) | [Kangaroo and joey](https://sketchfab.com/3d-models/kangaroo-and-joey-b68e9f655c3646a7819bc31a5a8e94d4) | alban | CC BY 4.0 | 378 | static | GLB | bronze material | Base only; the real pose is unknown, so own model preferred |
| | [Kangaroo](https://poly.pizza/m/7BiPR-oOGgX) | Poly by Google | CC BY 3.0 | about 760 | static | GLB | | |
| Hornbill (KS-43) | [Rhinoceros hornbill](https://sketchfab.com/3d-models/rhinoceros-hornbill-935d000754a74fd38796d7628696f943) | giunjay | CC BY 4.0 | 3,610 | 1 clip | GLB | decimate | The Kenyalang statue is stylised metal: own model preferred |
| Cats, live (future) | [Cat](https://poly.pizza/m/qKICY6xla2) | Quaternius | CC0 (2023-11-15) | about 2.4k | animated | GLB | recolour tabby | For a "Cat City" ambient cat (not in KS1) |
| Cat statues | **Own** `Model` kit | project | own | 300-900 | - | - | - | The Great Cat and Cat Column are already own models |
| | [Concrete Cat Statue](https://polyhaven.com/a/concrete_cat_statue) | Riley Queen | CC0 | 11,950 | - | glTF | decimate to about 1.5k | Generic, not a Kuching cat |
| Boats | **Own**: the existing `boat()` (`Dressing.ts:168`) | project | own | small | - | - | - | Penambang and kotak boat (KS-13) |
| | [Boat](https://poly.pizza/m/5UEl54KsuC) | Quaternius | CC0 | about 224 | - | GLB | | Dinghy base |
| | [PENDAYUNG SAMPAN K](https://sketchfab.com/3d-models/pendayung-sampan-k-53ff7212388a47a4b80cbf37f323eb22) | eeelabvisual | CC BY 4.0 | 2,496 | - | GLB | check shape | Regional name; unseen |
| Stalls and carts | **Own**: the fritter cart in the V5 kit | project | own | - | - | - | - | Ice kantong, gula apong |
| | [Cart](https://poly.pizza/m/l7bDe7ak6j), [Market Stand](https://poly.pizza/m/DGIM5HGISb) | Quaternius | CC0 | 1.5-2.7k | - | GLB | recolour | Market kit base |
| Kopitiam furniture | [Plastic Monobloc Chair 01](https://polyhaven.com/a/plastic_monobloc_chair_01) | Poly Haven | CC0 | 3,356 | - | glTF | decimate to about 600; bake red / blue | The iconic chair |
| | [Stool](https://poly.pizza/m/TvaOenUAni), [Table Round Small](https://poly.pizza/m/oEArSZykyi) | Quaternius | CC0 | 452 / 744 | - | GLB | | |
| Lanterns | **Own** (a stretched sphere with ribs, instanced) | project | own | about 60 | - | - | - | V5 already has lanterns |
| | [Old Chinese Lantern](https://sketchfab.com/3d-models/old-chinese-lantern-lowpoly-for-free-download-73b1e60901e6494fb0cb39affca6f850) | Scritta | CC BY 4.0 | 976 | - | GLB | | Fallback |
| Ketupat (Raya) | [Ketupat](https://sketchfab.com/3d-models/ketupat-4b5d89a4ff6b4c9cad44fb529bba8f52) | Mokokow | CC BY 4.0 | 584 | - | GLB | | Or own woven rhombohedron |
| Gawai decorations | none found | | | | | | | Own work; needs a Dayak reviewer |
| Generic hatchback / lowered car | **Own** `src/v5/vehicles.ts` and the traffic car kinds | project | own | - | - | - | lower the ride height | No Perodua marks |
| | [Car Hatchback](https://poly.pizza/m/BG0KAhmGDt) | Kay Lousberg | CC0 | about 1.2k | - | GLB | | Fallback |
| Wave, dance, cheer, take-picture, umbrella, sit clips | **Microsoft Rocketbox** `m_wave_01/02`, `m_dancing_cool/silly/neutral`, `m_cheer_*`, `m_take_picture`, `m_umbrella_idle_01/02`, `m_sit_table_idle_*` (158 male clips listed; female `f_*` unlisted) | Microsoft | MIT | - | clips | FBX → retarget | the existing pipeline (`char-p2a`) | Best: no new licence |
| | Quaternius Universal Animation Library 1 / 2 | Quaternius | CC0 per page (check QAL date) | - | clips | GLB | retarget | UAL1 `Jump_Loop` is already used |
| Audio (fountain music, bell, gongs) | none researched in depth | | CC0 only | | | | | Commission or CC0 |

## 4. Costumed performers: staying clear of franchise characters

- Copyright protects a character's specific expression, not the idea of a masked, caped hero. Trademarks protect
  names and logos.
- **What becomes infringing** is the *combination* of recognisable elements: a red-and-blue suit with a black web
  pattern and white eye lenses (Spider-Man); a bat-eared cowl with a bat emblem (Batman); an "S" shield; a
  franchise name in text.
- Malaysia's Copyright Act 1987 s.13(1) covers "derivative form". The parody exception (s.13(2)(b)) was not
  verified for games. Do not rely on it.

**Rules for the game:**
- No emblem, no web, bat or spider motif, no franchise colour-blocking, no franchise name.
- The press calls the 3rd Mile man "Spidey". The game's text never does.

**Original "Kuching hero" directions** (from the assets research; own designs):

| Hero | Look | Caution |
|---|---|---|
| **Enggang Man** | A hornbill-casque helmet and feather cape | Avoid Iban ceremonial headgear (the 2024 sirat / ketapu row, KS-36) |
| **Kucing Cape** | A cat-eared cap, short scarf and cardboard cape | Comic and harmless |
| **Lantern Warrior** | A glowing paper-lantern chest piece and a sun hat | |
| Hero in "Sarawak colours" | | **Avoid the state flag itself**: emblem rules were not checked |

Never a child performer (KS-02's source names a minor). Never a real performer's likeness.

## 5. Public sculptures, murals and buildings

- **Copyright Act 1987 s.13(2)(d)** (read on Wikisource): the copyright owner cannot control "the reproduction
  and distribution of copies of any artistic work permanently situated in a place where it can be viewed by the
  public". Commons marks Malaysian freedom of panorama as OK.
- **Unsettled:** whether a stylised 3D game model is a "copy" or a "derivative form" (s.13(1)). No case law was
  found.
- **Practical rule:** model public sculptures and buildings from your own observation, identifiable but not exact.
  Never copy another person's photo as a texture, or another person's 3D scan (for example the db4 / JFN Sketchfab
  scans of Kuching places: reference only).
- **Murals by living artists** (KS-11 Eco Mao, KS-12 the Zacharevic orangutans, KS-44 "I Love Kuching", KS-52 Dock
  Lane) are paintings on walls. Whether s.13(2)(d) covers reproducing them in a game is less certain. KS-12 is no
  longer "permanently situated", because it was painted over. **Ask the artist** before reproducing any of them.
- **Sponsored or private works** (KS-10 climbing cat, KS-14 Lucky Kuching cats, KS-09 the hotel's kangaroo) are
  probably covered as public-view sculpture. Asking is courteous and cheap.

## 6. Reference photographs that are licensed for reuse (found so far)

| Subject | File | Licence | Use |
|---|---|---|---|
| Original Satok bridge (KS-17) | [CO 1069-549-01](https://commons.wikimedia.org/wiki/File:CO_1069-549-01_(7937480842).jpg) | UK National Archives CO 1069, "No restrictions" | Card photo; KS6 model reference |
| Rebuilt Satok bridge | [Satok Suspension Bridge.jpg](https://commons.wikimedia.org/wiki/File:Satok_Suspension_Bridge.jpg), [Satok Bridge.jpg](https://commons.wikimedia.org/wiki/File:Satok_Bridge.jpg) | CC BY-SA 4.0 | Reference |
| Electra House today (KS-22) | [Electra House, Kuching….jpg](https://commons.wikimedia.org/wiki/File:Electra_House,_Kuching,_Sarawak,_Malaysia.jpg) | CC BY 4.0 | Reference |
| 1922 power station (KS-22) | "Kuching Electrical Power Station 1922.jpg" and two siblings | **Not retrieved** (Commons API 429); probably CO 1069 | Check first |
| Railway locomotive Bulan (KS-55) | [The Sarawak Government Railway locomotive named Bulan.jpg](https://commons.wikimedia.org/wiki/File:The_Sarawak_Government_Railway_locomotive_named_Bulan.jpg) | Public domain | Card photo |
| Remnant rails (KS-55) | [Kuching - Remnant railway line near Brooke Dockyard (Nov. 2023).jpg](https://commons.wikimedia.org/wiki/File:Kuching_-_Remnant_railway_line_near_Brooke_Dockyard_(Nov._2023).jpg) | CC BY-SA 4.0 | Position and look |
| Cat statues (KS-08, KS-45) | Commons categories [Padungan Roundabout](https://commons.wikimedia.org/wiki/Category:Cat_statues,_Padungan_Roundabout) (6), [Jalan Tunku Abdul Rahman](https://commons.wikimedia.org/wiki/Category:Cat_statues,_Jalan_Tunku_Abdul_Rahman) (16) | per file | Check each file |
| Hong San Si (KS-60) | [Commons category](https://commons.wikimedia.org/wiki/Category:Hong_San_Si_Temple,_Kuching) (33) | per file | Check each file |
| River taxis (KS-34) | [Commons category](https://commons.wikimedia.org/wiki/Category:River_taxis_in_Kuching) (13) | per file | Check each file |

## 7. Missing assets and permissions (what blocks what)

| Missing | Blocks | How to resolve |
|---|---|---|
| Any photo of the kangaroo, climbing cat, Bintawa boat, Lucky cats, Kucing Kucing, relief wall, Robo-Cats 2026 | KS-09, 10, 13, 14, 47, 49, 46 | A site visit with own photos, or Mapillary (CC BY-SA) |
| Artist permission | KS-11, 12, 44, 52 | Write to the artists (names are in the sources) |
| Sponsor or brand consent | KS-14 (trail name), KS-28 (TAKUT brand) | Ask the organisers, or leave the names out |
| Cultural review | KS-36 (Gawai outfit), KS-65 (Hungry Ghost), KS-60 (deity), KS-26 (legend), KS-68 (language) | A Dayak reviewer, a temple-community member, a Sarawak Malay speaker |
| Licensed historical photos | KS-16, 18, 19, 25, 54, 58 | Pustaka Negeri Sarawak, Sarawak Museum, SHS, UK National Archives |
| Original or royalty-free music | KS-35 fountain | Commission or CC0 |
