# S3c quality critique: Kuching International Airport

Rubric: `kuching-city-tour` (1–5 realism per view, a Kuching resident's eye, three worst problems as concrete fixes).
Method as S3a/S3b: one build of the S3c code (desktop on the dev server at Medium 1366×768; the phone on the production
build `s3c-r3` at Low, full resolution `?adapt=0`, `date=2026-11-28`), dry day 09:40. The desktop shots were taken
before the G-hitch fix, which changes nothing drawn (the bays are identical). The new view was put beside a
comparable view of the old city from the same build, the sides shuffled (`Math.random`, keys in
`raw/critique-key-*.json`), the HUD blacked out (`tools/dev/blind-pair.ts`; `--portrait` on the phone), and scored once
by a fresh reviewer subagent that was not told which side is new or where either is. **Scored once; not re-rolled; the
camera was not moved after the score.** **The bar (S3c brief): 4 or more per new view; 3–3.5 is PARTIAL if the phone
budget holds and the view is within 0.5 of its comparable; below 3 stops the milestone.**

Comparable view: for **19 Airport kerb** (a big modern public building's front with its forecourt and approach road, seen
from the pavement) tour view **06 Plaza Merdeka** (the old city's big modern building, the mall, with its forecourt and
road).

## Desktop (`critique/desktop-pair1.jpg`, `raw/critique-desktop.json`)

| Pair | Left / right as scored | Unblinded |
|---|---|---|
| 1 | A 2.5 / B 2.5 | 06 Plaza Merdeka 2.5, **19 Airport kerb 2.5** |

Judged the same city and the same visual style (`sameStyle` true): "the same clean, low-texture, evenly sunlit
flat-shaded look, with the same car models and sparse pedestrians".

What the reviewer named for 19 (worst first):
1. **The terminal and its leaf roofs:** "a plain grey box with a flat blue glass strip", the brown fins "flat,
   single-colour slabs with no structure, ribs or underside lighting, like cardboard cut-outs". Asked for a batten
   underside with visible ribs and struts, rooftop plant, the name lettering readable, facade mullions and reflections.
2. **The verge:** flat bright grass with "low-poly red, yellow and green blob shrubs scattered like candy". Asked for
   clipped hedge rows or kerbed planter beds (bougainvillea, ixora), palms, a darker textured grass.
3. **The approach road:** empty grey with one dashed edge line; no drop-off markings, zebras, bollards, taxi bays,
   travellers with luggage or queued cars; a flat sky.

For 06 Plaza Merdeka the same reviewer named the flat untextured forecourt, the mall tower as one repeated tile, and dark
shopfronts with few people.

## Phone, portrait (`critique/phone-pair1.jpg`, `raw/critique-phone.json`)
Shot on the real phone (Low, `?adapt=0`, build `s3c-r3`, the final code; `tour-phone/`).

| Pair | Left / right as scored | Unblinded |
|---|---|---|
| 1 | A 2.5 / B 2.5 | 06 Plaza Merdeka 2.5, **19 Airport kerb 2.5** |

Judged the same city and the same style (`sameStyle` true): "the same flat-shaded, low-texture look with dark,
featureless glazing and empty grey foreground roads".

What the reviewer named for 19 (worst first):
1. **The leaf roofs' undersides:** "flat, uniform dark-brown slabs with only a few streak lines". Asked for a timber or
   metal soffit pattern, shading where they meet the columns, and a lighter underside.
2. **The glazing:** "an unbroken flat navy-black band with grey box pillars and no mullions, doors, signage or
   reflections". The mullions are drawn at full detail, but at this distance on the phone they do not read.
3. **The ground and the kerb:** a blurry grey road, a dashed kerb and a low-resolution grass strip. No taxis, cars,
   buses or people with luggage at the kerb.

## Result

| View | Desktop | Phone | Comparable 06 Plaza Merdeka (desktop / phone) | Bar |
|---|---|---|---|---|
| 19 Airport kerb (new) | **2.5** | **2.5** | 2.5 / 2.5 | **below 3: stops the milestone** |

- The new view equals its comparable on both platforms; both reviewers judged it the same style.
- Both reviewers named the same three things:
  1. the leaf roofs read as flat brown cardboard (no soffit structure);
  2. the terminal's glazing is a dark band with no visible mullions, doors or reflections;
  3. the kerb is empty: no drop-off markings, waiting cars, taxis or travellers.
- The desktop reviewer also named the "candy" shrubs. The phone frame cuts them off.
- The old-city comparable is faulted for the same kinds of things (dark entrances, a flat repeated facade, empty
  roads): the city's shared look.
