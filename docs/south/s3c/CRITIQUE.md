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

## Fix round (owner: "Fix, then S4"): fresh blind review of view 19

After the fix round (NOTES.md, "Fix round") view 19 was shot again on the final code. The desktop shots came from the dev server at Medium, 1366×768. The phone shots came from the real phone on build `s3c-r5` at Low, `?adapt=0`. 06 Plaza Merdeka was shot again from the same build.

The method was the same as above:
- the sides were shuffled with `Math.random` (keys in `raw/critique2-key-*.json`);
- the HUD was blacked out (`--portrait` on the phone);
- each pair went to a fresh reviewer subagent, with the same neutral rubric and no hint of what changed or which side is new;
- each was scored once, with no re-rolling.

**The camera of view 19 was not moved.** Two shooting notes:
- Each shot run started with one warm-up view of the same place. In this round the player's figure appeared in a run's first frame: the harness's first-person switch lost a race with the character model loading. The warm-up keeps both frames first-person, as in the first review.
- One desktop frame was shot again before scoring, because a "Loading area…" toast was on screen while worker-compare ran alongside.

| Pair | Left / right as scored | Unblinded |
|---|---|---|
| Desktop (`critique/desktop-pair2.jpg`, `raw/critique2-desktop.json`) | A 2.5 / B 2.5 | **19 Airport kerb 2.5**, 06 Plaza Merdeka 2.5 |
| Phone (`critique/phone-pair2.jpg`, `raw/critique2-phone.json`) | A 2 / B 2.5 | 06 Plaza Merdeka 2, **19 Airport kerb 2.5** |

Both reviewers judged the two views the same city in the same style (`sameStyle` true). The phone reviewer added that 19 "has more structure and life" than 06.

What the reviewers named for 19 this time (worst first):
- **Desktop:**
  1. the hall's blank grey west end wall (right 65–100 %), which this round did not touch;
  2. the hedge and beds read as "hard-edged green slabs on flat untextured lawn";
  3. the drop-off road "almost empty (one car, one motorbike, no people), with no lane markings, zebra crossings, taxis or kerbside bollards".
  - The lay-by, its cars, the bollards, the zebras and the travellers are 40–150 m down the kerb from this camera. At 1366 px they did not register as kerb life.
- **Phone:**
  1. the soffit "a flat orange-brown slab with scribbled grey arcs" (the cross beams read as scribbles), with "floating mushroom-like columns";
  2. the road and kerb paint flat and aliased, with a toy-like car (one of the ambient traffic) "floating" with no contact shadow (Low draws no shadows);
  3. the glazing "a uniform repeating grid of dark teal panes" with no reflections or doors, and the people tiny.

### Result of the fix round

| View | Desktop | Phone | Comparable 06 Plaza Merdeka (desktop / phone) | Bar |
|---|---|---|---|---|
| 19 Airport kerb (after the fix round) | **2.5** | **2.5** | 2.5 / 2 | **below 3: stopped again** |
| 19 Airport kerb (first review) | 2.5 | 2.5 | 2.5 / 2.5 | |

- On the phone, 19 now scores half a point above its comparable.
- On both platforms it stays below the floor of 3.
- The fixes are visible up close (`raw/` and NOTES.md), but from the tour camera at the hall's west end:
  - the kerb's new life is small and far away;
  - the frame's biggest surfaces are the blank end wall, the road and the verge, as before.
