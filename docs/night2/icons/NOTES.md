# Icons Q1-Q3: bronze crocodiles, the real fritter cart, the Great Cat's eyes and outfits

> **Superseded for Q1 (round 3):** the crocodiles below were in the wrong place and the wrong form. They now lie on the
> riverside steps by the Darul Hana Bridge and the jets are gone: see `docs/night2/crocs/NOTES.md`.

Quick wins Q1-Q3 of `reports/Kuching history and local icons.md`. Flag `icons` (on by default; `?icons=0` is the N2-M4
rendering and the "before" of every shot here). `?date=YYYY-MM-DD` sets the game's date, `?catOutfit=` forces an outfit.

## What a player sees
- **Q1** Two bronze crocodiles on low granite plinths on the promenade behind the railing, jaws raised, facing the river
  and the State Assembly. During the Darul Hana fountain show (20:30, 21:30, and 22:30 on Fri-Sat, 15 min each, from the
  OSM opening hours of node 6874457285) each spouts a lit jet over the railing into the river. The game has no fountain
  show yet, so the jets are simple glowing arcs that appear only in those windows (night only by construction).
- **Q2** The banana fritter cart stands at the mapped corner of the temple forecourt, with no umbrella and no sign.
  13:00-15:00 and not in heavy rain (rain >= 0.5): wok on a gas burner, a steel tray of fritters in rows, chopsticks,
  tongs, greaseproof paper, an anonymous vendor and a queue of three (standing walkers; only with `life`). Otherwise the
  cart stands covered with a cloth.
- **Q3** The Great Cat's eyes are electric blue. It wears the outfit of the date: red robe and lanterns (CNY), green
  baju with a gold-banded sampin and a songkok (Hari Raya), black top with beadwork bands, beaded headband and hornbill
  feathers (Gawai), Santa suit and hat with warm lights (Christmas), coloured lights on the frame (Deepavali; round 2
  added the sari and moved two windows, see `docs/night2/icons2/NOTES.md`). Its LEFT
  forepaw was already raised (checked against the gate photograph; unchanged). The Cat Column's top was checked against
  its photograph: a blue crenellated block over red hibiscus, **no rafflesia**, so it was not changed.

## Files
`src/world/icons/` (`iconsFlag.ts`, `calendar.ts`, `places.ts`), `src/world/landmarks/crocodiles.ts`,
`src/world/landmarks/padungan.ts` (eyes, outfits), `src/v5/street.ts` + `src/v5/V5Scene.ts` (cart),
`src/life/Life.ts` (queue), `src/world/env.ts` + `WorldManager.ts` (`CLOCK`, `clockListeners`), `CollisionWorld.ts`
(plinths), `VegetationBuilder.ts` (no tree on the crocodiles), `src/flags.ts`, `docs/FLAGS.md`, `docs/LANDMARKS.md`,
`tools/dev/street-shots.ts` (`time`/`rain` per view, `--life`), `tools/dev/icons-views.json`,
`tests/unit/icons.test.ts`, `tests/e2e/icons.spec.ts`.

## Sources and labels
| Item | Label | Basis |
|---|---|---|
| Crocodile position | **Approximate** | OSM node 12778741083 (unnamed metal sculpture, the only candidate); directly across the river from the fountain node and the State Assembly, as described (Sticky Mango Rice 2023; Borneo Post 26 Nov 2026). It is 270 m east of the bridge's south landing, not beside it. Commons fountain photos (Cerevisae 2019, CC BY-SA 4.0) were taken from this bank; no licensed photo of the crocodiles found (Commons none; Mapillary 2024 images along the railing here do not show them). Looked at, not traced or stored. |
| Crocodile form | Verified form (text only) / Approximate | Two, bronze, stylised, ornate, propped on two legs, heads raised, jaws open, cannon-like bodies, water jets in the show (Sticky Mango Rice 2023). Size, rings, scutes, plinths, jets: invented. |
| Show times | Verified | OSM node 6874457285 opening_hours; 8:30 / 9:30 pm (Malaysia Traveller). |
| Cart position | Verified (corner) / Approximate (spot) | OSM node 6169950885, 1 m from where it is drawn; the old cart stood at the other corner (13 m away). |
| Cart kit, hours, rain | Verified | DayakDaily 2024 (1-3 pm, closes in heavy rain, no name); The Food Pornographer 2011 (wok, chopsticks, tongs, tray in rows, paper). No umbrella or sign in either source. Gas bottle, burner, cloth cover, queue size: Approximate. Whether it still trades in late 2026: unconfirmed. |
| Great Cat left paw | Verified, unchanged | 360tour; `public/reference/padungan-gate-great-cat.jpg` (Krasowski, CC BY 2.0). |
| Blue eyes | Verified | Borneo Post 4 Apr 2025; SAYS. Shade of blue: Approximate. |
| Outfit kinds | Verified | The Star 18 Mar 2026 (green songket), DayakDaily (Orang Ulu, Gawai 2025; CNY 2026 dressed 5 Feb), Amusing Planet (red CNY, Santa), DayakDaily (Deepavali lights), Malay Mail 29 Dec 2024. |
| Outfit shapes, window ends, 2025/2027 dates, Deepavali 2026 (about 8 Nov) | Approximate | Not sourced day by day; see `src/world/icons/calendar.ts`. |
| Cat Column rafflesia | Not confirmed | FMT/AAA say so; the column photograph (Medelam, CC BY-SA 4.0) shows no rafflesia. Unchanged. |

No photograph was downloaded into the repo. No Google imagery was used. The operator of the cart is not named anywhere.

## Numbers (dev build, desktop, `?icons=0` vs default, same session)
| Where | Triangles | Draw calls |
|---|---|---|
| Chunk `1_-1` (crocodiles) | 31,973 -> 33,333 (+4.3 %; 980 model + 380 jets) | +1 by day, +2 during a show |
| Chunk `6_2` (Great Cat) | 31,985 -> same with no outfit; Raya +524, Christmas +1,806 (+5.6 %, incl. 1,080 bulbs) | +1 only with lights (Deepavali, Christmas) |
| Street section (cart) | 314,962 -> 316,438 (+0.5 %, open state; the umbrella is gone) | +2 open, +1 shut |
| Queue | 4 standing walkers in the existing instanced walker mesh | 0 |
All within the per-place budget (+12 % in a chunk, no draw-call explosion). No new material or shader program: the
models use the shared landmark, lamp-glow and V5 materials. Production build OK. Phone drive-bench and load-probe were
not run (props of this size; say so if a budget check on the phone is wanted).

## Checks
`npm run typecheck`; `npm test` 339/339 (new `tests/unit/icons.test.ts`, 7); e2e in Edge: `icons.spec.ts` 3/3, and
landmarks, m5-padungan, m5-waterfront, m5-carpenter, m6-daynight, m6-life, shader-prep 18/18.
Shots: `before/` (`?icons=0`) and `after/` from `tools/dev/icons-views.json`
(`node tools/dev/street-shots.ts <dir> --url=... --views=tools/dev/icons-views.json --jpeg --life`), `after/outfits/`
with `?catOutfit=`, sheets `before-after.jpg` and `outfits.jpg`.

## Known issues / not verified
- The crocodiles' exact spot, size and look: no licensed photograph found. If the owner has one (or sees them on
  Street View), move `CROC_BACK` / `CROC_HALF_GAP` / the node in `places.ts`.
- The river renders black in these captures before and after the change (dev server, this machine): pre-existing.
- The queue's walkers can be walked through by other walkers; they block traffic like walkers do, not the player.
- Outfits change only at load (the date does not change during a session).
