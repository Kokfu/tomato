# S2 quality critique: does the new south belong to the city?

Rubric: `kuching-city-tour` (1–5 realism per view, a Kuching resident's eye, three worst problems as concrete fixes).
Method: one build (`s2a`, `8d6bd4d`), six eye-level views of the new south and six comparable views of the old map, placed
by one rule (`tools/dev/s2-views.mts`: first person on a named road, 1.2 m in from its left edge, looking along it or at
the junction), shot on desktop Medium (1366×768, `desktop-try/`) and on the owner's phone (Low, full resolution
`?adapt=0`, `phone/`), dry day 09:40. Each pair was put side by side with the sides shuffled and the HUD (street name,
coordinates) blacked out on both, and scored by a fresh reviewer subagent that was not told which side is new
(`critique/`, key `raw/critique-key.json`, result `raw/critique.json`). The rule: **a new view must score within 0.5 of its
comparable view.**

## Round 1: six pairs × desktop and phone

| Pair (south ↔ comparable) | Desktop south / existing | Phone south / existing |
|---|---|---|
| 1 trunk: Jalan Tun Jugah ↔ tour view 12 (Jalan Tun Abang Haji Openg) | **2.5** / 2 | **2** / 2 |
| 2 residential: Lorong Lapangan Terbang 5H ↔ tour view 11 | **2** / 2.5 (−0.5) | **1.5 / 2.5 (−1.0): fails** |
| 3 shop-house row: Jalan Stampin ↔ Jalan Sungai Maong Tengah | **2.5** / 2.5 | **2.5** / 2.5 |
| 4 roundabout: Bulatan Taman Hui Sing ↔ the trunk roundabout on Jalan Demak | **2** / 1.5 | **2** / 1.5 |
| 5 signals: Jalan Song × Jalan Urat Mata ↔ Jalan Simpang Tiga × Jalan Tabuan | **3** / 2.5 | **2.5** / 2.5 |
| 6 airport road: Jalan Masuk ke Lapangan Terbang ↔ Jalan Tun Ahmad Zaidi Adruce (F's road) | **2.5** / 2.5 | **2.5** / 2.5 |

The reviewer found **every pair the same city and the same visual style** (`sameStyle` true in all 12): the same buildings,
kerbs, medians, trees, terrain and light. 11 of 12 south views score within 0.5 (5 of them higher than their comparable).

**The failure (phone residential) was the view, not the city.** The reviewer wrote that the minimap showed terrace rows
but the frame an empty field. Checked against the data and a top-down shot (`residential-top.jpg`): the camera stood
at the eastern edge of a taman, the houses (33 within 200 m) all to its west behind a corner shop, and the land to its
east has no building in OSM or Overture. The minimap is north-up and the houses were ahead-left. Tour view 11 stands
inside a housing area, so the pair was not like for like. **The view was re-placed inside the estate**
(Lorong Lapangan Terbang 5L, houses on both sides) and re-shot; the original pair stays in `critique/` and in this table.

## Round 2: the re-placed residential view, and the tour views that changed (`raw/critique-key-2.json`, `raw/critique-2.json`)

| Pair | Left / right as scored | Unblinded |
|---|---|---|
| desktop residential: Lorong Lapangan Terbang 5L ↔ tour view 11 | 2 / 2.5 | **south 2.5**, existing 2 |
| phone residential: the same | 2 / 2 | **south 2**, existing 2 |
| tour 10 The Spring, desktop: S2 ↔ merge | 2 / 2.5 | **S2 2.5**, merge 2 |
| tour 10 The Spring, phone: S2 ↔ merge | 1.5 / 1 | **S2 1.5**, merge 1 |
| tour 08 Kuching Mosque, desktop: S2 ↔ merge | 2.5 / 2.5 | the same (walkers) |
| tour 09 Satok, phone: S2 ↔ merge | 2 / 2 | the same (walkers) |

So with the residential view inside the estate, **every new view scores within 0.5 of its comparable** (the failed first
placement is recorded above). Note the reviewer's variance: tour view 11 scored 2.5 in round 1 and 2 in round 2.

## The 14 frozen tour views

Shot on desktop Medium (`tour-desktop/`) and the phone (`tour-phone/`) the same way as the merge's (`docs/south/merge/
desktop-day`, `phone-day`). Pixels differing by more than 40 levels: desktop ≤ 2.5 % and phone ≤ 1.2 % in every view
except **09** (phone 3.1 %, walkers) and **10 The Spring** (desktop 21.6 %, phone 13.3 %). View 10 changed because newer
OSM data maps the mall's plot as `landuse=retail` (way 1583533018, mapped after 2026-11-14): the forecourt's ground is now
commercial paving instead of a grass verge, and the verge tree that the rule planted there (its crown clipped the
canopy and hid a sign) is gone; the minimap's lower half, outside the old map, is no longer dark. Blind: **10 scored
higher than the merge on both devices**, 08 and 09 the same. **No tour view drops.**

## What the reviewer says is still weak (both sides alike; not S2's job)
- Too much flat mown lawn (empty lots, plain green medians); the phone's road is one flat grey plane.
- Shop-house rows without five-foot ways, set behind lawns; identical terracotta-roof house boxes without gates,
  porches or fences; no kampung houses, overhead wires or kapcai in the residential views.
- Roundabout islands overgrown with palms, with no centrepiece, chevrons or painted kerbs; small signal heads, no mast
  arms on the four-lane junction, no Malaysian direction signs, nothing that says "airport" on the airport road.
