# S3b quality critique: Saradise

Rubric: `kuching-city-tour` (1–5 realism per view, a Kuching resident's eye, three worst problems as concrete fixes).
Method as S3a: one build (the S3b code; desktop on the dev server at Medium 1366×768, the phone on the final production
build `s3b-r3` at Low, full resolution `?adapt=0`), dry day 09:40, date 2026-11-28. Each new view was put beside a
comparable view of the old city from the same build, the sides shuffled (`Math.random`, keys in
`raw/critique-key-*.json`), the HUD blacked out (`tools/dev/blind-pair.ts`; `--portrait` on the phone), and scored once
by a fresh reviewer subagent that was not told which side is new or where either is. **Scored once; not re-rolled.**
**The bar (S3b brief): 4 or more per new view; 3–3.5 is PARTIAL if the phone budget holds and the view is within 0.5 of
its comparable; below 3 stops the milestone.**

Comparable views: for **17 Saradise D1 / plaza** (a commercial street of shop-office rows with parked cars, looking down
the road) tour view **07 Padungan** (the old city's commercial street, looking down the road); for **18 Saradise A2
front** (a shop row with its parked cars) tour view **05 Jalan Gambier** (a shophouse row with parked cars).

## Desktop (`critique/desktop-pair*.jpg`, `raw/critique-desktop.json`)

| Pair | Left / right as scored | Unblinded |
|---|---|---|
| 1 | A 2 / B 2.5 | **17 Saradise 2**, 07 Padungan 2.5 |
| 2 | A 2.5 / B 2 | 05 Jalan Gambier 2.5, **18 Saradise 2** |

## Phone, portrait (`critique/phone-pair*.jpg`, `raw/critique-phone.json`)

| Pair | Left / right as scored | Unblinded |
|---|---|---|
| 1 | A 2.5 / B 2.5 | **17 Saradise 2.5**, 07 Padungan 2.5 |
| 2 | A 2.5 / B 2.5 | 05 Jalan Gambier 2.5, **18 Saradise 2.5** |

All four pairs were judged the same city and the same visual style (`sameStyle` true).

## Result

| View | Desktop | Phone | Comparable (desktop / phone) | Bar |
|---|---|---|---|---|
| 17 Saradise D1 / plaza (new) | **2** | **2.5** | 07 Padungan 2.5 / 2.5 | **below 3: stops the milestone** |
| 18 Saradise A2 front (new) | **2** | **2.5** | 05 Jalan Gambier 2.5 / 2.5 | **below 3: stops the milestone** |

Both new views are within 0.5 of their comparables (equal on the phone, 0.5 under on desktop). The old-city comparables
scored 2.5 here too, lower than S3a's comparables scored (Plaza Merdeka and Satok 2.5–3).

## What the reviewer named (worst first)
1. **The parked cars** (both views, desktop and phone, named first every time): "bare boxes … no wheels, glass, lights",
   "they dominate the frame". They are the city's generic parked car (`IndiaStreetMesh.car`, Jalan Gambier's), the same
   mesh the reviewer also faulted in 05 Jalan Gambier. Saradise puts 350 of them in rows along the camera's road, so the
   car is the largest thing in both frames. **The single biggest lever: a better shared parked-car mesh** (wheels, glass,
   a cabin with a slope), which would lift the old city's Jalan Gambier, Jalan China and The Spring's car parks too, or
   frames with fewer cars near the camera.
2. **The shop-office facade reads as one repeated module** with a dark ground floor and small signs. The boards are the
   mapped shops' names at the old city's board size (0.62 m high); at 30–100 m they are small. Larger boards (Saradise's
   real boards are probably full-lot fascia panels), varied paint lot by lot, and deeper shade in the five-foot way would
   help. No photograph exists to say what they look like.
3. **Ground and street furniture**: flat clean tarmac, the covered-drain strip reads as a pale band with dark squares, a
   flat grass verge; no road markings, people or kapcai in frame. Common to the old-city views as well.

## Phone versus desktop
The portrait frames, chosen for the phone first, held the row of shops down the frame as intended; the phone scores
(2.5, equal to the comparables) are half a point above the desktop's. On desktop the wider frame shows more of the car
rows close up.

## Round 2: after the parked-car rebuild (owner: "Improve parked car")

The shared parked car was rebuilt (NOTES.md, "The parked-car round"). New shots of the same four views from the final
code (desktop on the dev server at Medium; phone on `s3b-r4` at Low, `?adapt=0`), sides reshuffled, a fresh reviewer for
each platform with the same prompt and no hint of what changed. Scored once.

| Pair | Platform | Left / right as scored | Unblinded |
|---|---|---|---|
| 1 | desktop (`critique/car-desktop-pair1.jpg`) | A 2.5 / B 3 | 07 Padungan 2.5, **17 Saradise 3** |
| 2 | desktop (`critique/car-desktop-pair2.jpg`) | A 2.5 / B 3 | 05 Jalan Gambier 2.5, **18 Saradise 3** |
| 1 | phone (`critique/car-phone-pair1.jpg`) | A 2.5 / B 2.5 | 07 Padungan 2.5, **17 Saradise 2.5** |
| 2 | phone (`critique/car-phone-pair2.jpg`) | A 2 / B 2.5 | 05 Jalan Gambier 2, **18 Saradise 2.5** |

| View | Desktop | Phone | Comparable (desktop / phone) | Bar |
|---|---|---|---|---|
| 17 Saradise D1 / plaza | **3** | **2.5** | 07 Padungan 2.5 / 2.5 | phone below 3: still stops |
| 18 Saradise A2 front | **3** | **2.5** | 05 Jalan Gambier 2.5 / 2 | phone below 3: still stops |

What the reviewers named now:
- Desktop: the cars are better but "octagonal wheels" and "every car the same shape"; the four-storey facade "repeats one
  module" with dark glass and few ground-floor signs; clean road and bays, no wear, no haze.
- Phone: the long uniform facade with no signboards first (view 17), the regular row of blocky cars (view 18), the
  plain road, the flat lawn and lollipop trees on the right (view 18).
- Jalan Gambier, which has the same car, now loses most for it on the phone ("octagonal low-poly wheels … at the
  camera", 2).
