# 10 · Top 10 implementation candidates

**How the ten were chosen.**
- Start from the weighted ranking (01, "Scores" in 00).
- Merge entries about the same object: KS-08 and KS-36 (the Great Cat); KS-67 and KS-68 (the voice pack).
- Drop anything with an unresolved map, permission or evidence blocker.
- Keep at least two items that create an *emotional* connection, not just cheap ones: KS-29 (Janet), KS-30 (Bourdain's
  laksa).

**Near misses:** KS-71 red lanterns (88, seasonal), KS-70 kek lapis (88), KS-48 Brooke Memorial (84), KS-59 All Joy
shutter (82), KS-10 climbing cat (78, but 2026 existence unconfirmed).

| # | Candidate | Score | Phase | Complexity | Mobile risk |
|---|---|---|---|---|---|
| 1 | KS-07 Real crocodiles at the Waterfront (cordon now, swimmer later) | 88 | KS1 + KS2 | S + M | Low |
| 2 | KS-08 + KS-36 The Great Cat's angry eyes and wardrobe rows | 95 / 87 | KS1 | S | Low |
| 3 | KS-34 Penambang: the river crossing, now electric | 90 | KS1 (card, LED) | S | Low |
| 4 | KS-17 Satok Suspension Bridge, 1926-2004-2021 | 91 | KS1 (card), KS6 (original) | S | Low |
| 5 | KS-45 The Cat Family fountain | 82 | KS1 | M | Low |
| 6 | KS-30 Choon Hui: Bourdain's "Yessssssss" laksa | 86 | KS3 | S | Medium |
| 7 | KS-32 Ice kantong at Wayang Street | 81 | KS3 | S | Medium |
| 8 | KS-55 The forgotten railway | 80 | KS1 | S | Low |
| 9 | KS-29 The red umbrella near Satok | 81 | KS2 | S | Low |
| 10 | KS-67 + KS-68 The Kuching voice pack | 91 / 95 | KS1 | S | Low |

All ten depend on the **KS1 core** (06 §3), which must exist first. The core touches `src/flags.ts`,
`src/world/landmarks/index.ts`, `src/world/CollisionWorld.ts`, `src/world/VegetationBuilder.ts`, `src/ui/Phone.ts` and
`src/main.ts`, and adds `src/secrets/*`.

---

## 1. KS-07 Real crocodiles at the Waterfront

- **Evidence.** VERIFIED:
  - Borneo Post, 26 Nov 2026 (fetched directly): an 8-10 ft crocodile near the English Tea House, and the river stairs
    near "the iconic crocodile sculpture" taped off.
  - DayakDaily, 19 Jun 2026: the pigeon video; crocodiles had earlier been caught under the floating mosque.
  - FMT, 29 Aug 2016: the report implies the Waterfront is one of the Crocodile Removal Zones.
  - The Borneo Post article gives two dates for the sighting ("on Nov 23" in the lede, "last night" in the body).
- **Location.** The existing crocodile terrace (`TERRACE`, `CROC_KEY` chunk `0_-1` in `src/world/icons/places.ts`)
  and the floating mosque (way 568501301).
- **Gameplay.**
  - *KS1:* an "AWAS / DANGER" sign and tape on the terrace flight nearest the crocodiles, from 26 Nov 2026 (the end
    date is unknown, so the owner chooses it), plus a card telling both stories: the bronze crocodiles that spout, and
    the real one.
  - *KS2:* on dry or lightly rainy nights, a rare crocodile surfaces near the floating mosque or the terrace, drifts,
    and sinks if the player comes within about 8 m of the edge.
- **Reuse.** The terrace builder and `crocObstacles`; `CLOCK` and rain; `collision.inWater`; the `Model` kit; the
  lamp-glow material for the eye glint.
- **New assets.** Sign and tape (KS1); a low-poly crocodile of ≤ 1,200 triangles (KS2).
- **Likely files.** `src/secrets/table.ts`, `src/secrets/build.ts` (sign); `src/secrets/encounters.ts` (swimmer);
  tests.
- **Complexity / performance.** S + M; low risk if it is the only actor and stays outside the `0_-1` chunk build.
- **Legal.** None.
- **Prerequisites.** KS1 core; KS2 director.
- **Acceptance tests.**
  - With `?date=2026-11-27`, the sign mesh exists in chunk `0_-1` and the card is in the table.
  - With `?date=2026-11-01`, there is no sign.
  - `?encounter=KS-07&time=22` shows the swimmer within 60 m of the floating mosque, and it is never outside
    `inWater`.
  - It never appears under automation without the parameter.
  - Phone night gate (07 §3).

## 2. KS-08 + KS-36 The Great Cat's angry eyes and wardrobe rows

- **Evidence.** VERIFIED:
  - The Rakyat Post, 8 Jan 2025: an artist, unasked, repainted the "garang" eyes blue and drew a smile.
  - DayakDaily, 31 May 2024: the Iban attire row.
  - World of Buzz / Malay Mail, 29 Dec 2024: CNY clothes right after Christmas.
- **Location.** Node 4332185093, already modelled (`src/world/landmarks/padungan.ts`).
- **Gameplay.** A card: "Why does the cat look friendlier now?", plus the festival-row story. In the journal set
  "Cat City".
- **Reuse.** The existing model, `EYE` / `EYE_BLUE`, `OUTFIT_WINDOWS`.
- **New assets.** None.
- **Likely files.** `src/secrets/table.ts`.
- **Complexity / risk.** S / none.
- **Legal / cultural.** Name the volunteer artist only by role. **Have a Dayak reviewer look at the shipped Gawai
  outfit** (a beaded headband with hornbill feathers, `padungan.ts:255-260`), given the 2024 statement that Iban
  ceremonial headgear on the cat is taboo.
- **Acceptance tests.**
  - Walking within 15 m of the cat raises one toast and one journal entry, and a reload keeps it.
  - `?secrets=0` shows no toast.

## 3. KS-34 Penambang, now electric

- **Evidence.** VERIFIED: Borneo Post, 19 Aug 2025, and DayakDaily, 18 Aug 2025 (nine boats, 3 kW / 3 kWh, a solar
  pontoon). The RM1 fare is COMMUNITY REPORTED.
- **Location.** The moored boats in the district chunks (`boat()` in `src/world/district/Dressing.ts:168`); the
  jetties, for example Pangkalan Sapi node 8374126473.
- **Gameplay.** A card ("the RM1 crossing, now partly electric"); LED trim on the boats at night. Rides come later,
  with economy E9.
- **Reuse.** The boat props, night uniforms, the lamp-glow material.
- **New assets.** An emissive strip.
- **Likely files.** `src/world/district/Dressing.ts` (trim, behind the flag), `src/secrets/table.ts`.
- **Complexity / risk.** S / low (0 draw calls if merged into the furniture mesh).
- **Legal.** None.
- **Prerequisites.** KS1 core. E9 for rides.
- **Acceptance tests.**
  - At `?time=21` the trim's material is emissive; at `?time=12` it is off.
  - The chunk triangles rise by fewer than 200.

## 4. KS-17 Satok Suspension Bridge

- **Evidence.** VERIFIED: DayakDaily, 31 Aug 2023; Wikipedia. The original bridge's photo is public domain (CO 1069).
- **Location.** The rebuilt bridge is in game (the `roads` cables), about 1.5553 N, 110.3239 E.
- **Gameplay.** A card on the bridge: the pipes, Vespa rides, the 2004 storm, the 2021 reopening, and the 1926 photo.
  KS6 later shows the original span.
- **Reuse.** The existing bridge.
- **New assets.** None now.
- **Likely files.** `src/secrets/table.ts`.
- **Complexity / risk.** S / none.
- **Legal.** Credit "The National Archives (UK), CO 1069" on the card.
- **Acceptance tests.**
  - Crossing the bridge on foot or by kapcai discovers it.
  - The card shows the credit line.

## 5. KS-45 The Cat Family fountain

- **Evidence.** VERIFIED: OSM node 3592612107 at 1.55774, 110.35263. FMT 2019 calls it the most iconic of the cat
  statues. 16 Commons files. The FMT and 360tour sources are `prior` (read by the earlier report), not re-opened in
  this pass: re-check them before modelling.
- **Location.** The Jalan Tunku Abdul Rahman / Padungan / Abell triangle, between the Waterfront and the Padungan hero
  places.
- **Gameplay.** A static landmark in the "Cat City" set, floodlit at night.
- **Reuse.** `Model` kit, the water material, lamp glow, `LandmarkManager` chunk trigger, a collision footprint and
  tree keep-out.
- **New assets.** The cat family and basin (09 brief), ≤ 5,000 triangles.
- **Likely files.** `src/secrets/build.ts` (or `src/world/landmarks/catFamily.ts` registered via secrets),
  `CollisionWorld.ts` hook, `VegetationBuilder.ts` keep-out.
- **Complexity / risk.** M / low.
- **Legal.** A public sculpture: model it from observation (05 §5).
- **Prerequisites.** KS1 core; kitten count and poses from the Commons files.
- **Acceptance tests.**
  - The mesh `secrets-<key>` exists in the node's chunk; `insideBuilding` is true on the basin edge.
  - No trees within 4 m.
  - The chunk's triangle delta is ≤ 5,000.
  - The shader-prep e2e passes.

## 6. KS-30 Choon Hui: Bourdain's laksa

- **Evidence.** VERIFIED: The Star, 31 May 2015, the "Yessssssss" post. Hours are COMMUNITY REPORTED: sold out by
  about 10:30-11:00, closed Mondays in most sources.
- **Location.** OSM node 4455858989 at 1.55300, 110.35453 ("choon hui"); the street address 34 Jalan Ban Hock comes
  from listings (snippet).
- **Gameplay.** A morning queue from 07:00 to 10:30 and nothing on Mondays; a card ("A one-word review that made a
  city proud"). A laksa delivery order later (economy).
- **Reuse.** The fritter-queue pattern (`Life.fritterQueue`, `fritterPeople`), `CLOCK`, the shop sign from `Labels`.
- **New assets.** Small frontage dressing.
- **Likely files.** `src/secrets/stalls.ts` (the generalised stall table), `src/life/Life.ts` (`stallQueues`),
  `src/world/icons/places.ts` (moving the fritter cart onto the table).
- **Complexity / risk.** S, but a refactor of the fritter cart. Medium mobile risk because of walker slots.
- **Legal.** A public business; a fact about a public figure.
- **Prerequisites.** KS3 stall generalisation; the nearest-stall slot rule; confirm the 2026 hours.
- **Acceptance tests.**
  - `__k3d.setTime(8)` near the cafe gives `life.queue.length === 4`.
  - `setTime(12)` gives 0.
  - With a Monday `?date`, the queue is 0.
  - Near the fritter cart at 14:00 the cart still has its queue (no regression in `icons.spec.ts`).

## 7. KS-32 Ice kantong at Wayang Street

- **Evidence.** VERIFIED: DayakDaily, 3 Dec 2023, and a blog of 25 Mar 2025. Open about 11:30-17:30, closed Tuesday.
- **Location.** The pavement by the Wayang Street opera stage, opposite Hong San Si (anchor way 269780570). The exact
  spot needs a site check.
- **Gameplay.** A cart with a short queue in the afternoon; covered in heavy rain; a card ("5 sen once, RM3 now").
- **Reuse.** The fritter-cart model and behaviour.
- **New assets.** Ice block, plane, syrup bottles (09 brief).
- **Likely files.** As for #6.
- **Complexity / risk.** S / medium (walker slots).
- **Legal.** A public business; the owner is not named.
- **Prerequisites.** KS3 stalls.
- **Acceptance tests.**
  - The open state at 14:00 on a Wednesday, shut on a Tuesday, shut with `setRain('on', 1)`.
  - The fritter cart is unaffected.

## 8. KS-55 The forgotten railway

- **Evidence.** VERIFIED. The text sources are `prior` (read by the earlier report); the Commons photos were read in
  this pass:
  - Wikipedia: the line opened 1915/16, carried passengers to 1931, closed 1947, rails scrapped 1959.
  - Borneo Post, 17 Nov 2018: rails dug up under Jalan Market.
  - Commons, Nov 2023: remnant track near Brooke Dockyard (CC BY-SA 4.0).
- **Location.** Near Brooke Dockyard (way 1295417435). The exact remnant position comes from the 2023 photo.
- **Gameplay.** A rail stub at the verge; a card with the public-domain locomotive *Bulan*; the "Lost Kuching" set.
- **Reuse.** `Model` kit; road decal.
- **New assets.** Two rail strips, ≤ 150 triangles.
- **Likely files.** `src/secrets/table.ts`, `build.ts`.
- **Complexity / risk.** S / none.
- **Legal.** Attribution for the CC BY-SA 4.0 photo on the card and in Credits.
- **Prerequisites.** Locate the remnant.
- **Acceptance tests.**
  - The mesh exists in the chunk; discovery works.
  - The Credits modal lists the photo.

## 9. KS-29 The red umbrella near Satok

- **Evidence.** FOLKLORE:
  - Kajomag, 18 Mar 2025: the 1960s setting, nurse buried in red, hitching rides.
  - The red umbrella and the Satok - Kudei road rest on the DayakDaily May 2024 piece cited by the earlier report, and
    on search snippets.
  - A 2021 film adaptation.
  - No real crime is documented.
- **Location.** Roads by the Satok bridge, toward Kampung Kudei (in the map).
- **Gameplay.** On rainy nights, rarely, a figure in red with a red umbrella stands at the far end of a street. It is
  gone when the player comes within 25 m. A card: "Locals tell of Janet…", with the legend framed as a legend, no gore.
- **Reuse.** Walker shading, `Rain`, `CLOCK`; the KS2 director's `glimpse` kind.
- **New assets.** An umbrella mesh and a red tint.
- **Likely files.** `src/secrets/encounters.ts`, `table.ts`.
- **Complexity / risk.** S on top of KS2 / low.
- **Legal / cultural.** Never imply a real victim. No jump scare. Not shown to the player as fact.
- **Prerequisites.** KS2 director.
- **Acceptance tests.**
  - `?encounter=KS-29&time=23&rain=on` shows the figure.
  - With `rain=off` there is none.
  - It disappears when approached.
  - The probability is seeded by date (two loads on the same `?date` behave the same).

## 10. KS-67 + KS-68 The Kuching voice pack

- **Evidence.**
  - VERIFIED: Wikipedia, Sarawak Malay (kamek, kitak, sik, sikda, kenak, nya).
  - LIKELY: Sarawak Tourism / Kajomag (teh C peng special, 7th Mile origin).
  - The earlier report's phrase list (Lalamove).
- **Location.** None: cards, toasts, phone.
- **Gameplay.** Every secret's toast and card can carry one short local line. The phone uses them for job messages
  once the economy screens agree.
- **Reuse.** `GameMenu.toast`, the phone.
- **New assets.** Text.
- **Likely files.** `src/secrets/lines.ts`.
- **Complexity / risk.** S / none.
- **Legal / cultural.** No caricature or mock accent. **A Sarawak Malay speaker checks every line.**
- **Acceptance tests.**
  - The unit test checks that every line has a reviewer tick and a source id.
  - No line longer than 80 characters.
