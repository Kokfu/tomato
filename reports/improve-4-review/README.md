# Round 4 blind review (2026-12-10)

Judged by three Sonnet reviewers who saw only the shuffled sheets in `claude/improve-4`'s
`docs/realism/improve-4/blind/` (copied away from `keys/`), then decoded with the keys. Baseline pairs are High
against Low of the same camera on `bc75fbd7`. Raw scores: `scores-desktop.json`, `scores-phone.json`,
`scores-airport.json`; decoder `decode.py`.

## Airport first pass (`airportfix`, Astra `47fb8ea2`)

Preferred **4 : 0** (desktop High, desktop Low, phone High, phone Low). New / accepted: 3 / 3, 3 / 2.5, 3 / 3, 3 / 3.
It won on the waiting cars, the arrivals sign and the glazing. Still wrong: faceted spiky shrubs, a blocky dark hedge,
flat concrete, no people, luggage or trolleys. Second pass briefed in `ASTRA_ROUND4_NEXT_PROMPT.md`.

## Tour, ranked by phone Low

| Rank | View | Phone Low | Phone High | Desktop Low | Desktop High | Weakest (phone reviewer) |
|---|---|---:|---:|---:|---:|---|
| 1 | 10-the-spring | 2 | 2 | 2.5 | 2 | Flat untextured planes and plain tile floor, no detail |
| 2 | 08-kuching-mosque | 2 | 2.5 | 2.5 | 3 | Flat untextured pink walls and faceted domes with black blank windows |
| 3 | 09-satok | 2.5 | 2.5 | 2.5 | 2.5 | Huge empty flat paving with no people, clutter or wear |
| 4 | 13-river-to-dun | 2.5 | 2.5 | 3 | 3 | Flat plain salmon-pink pavement and big faceted canopy slabs |
| 5 | 06-plaza-merdeka | 2.5 | 3 | 2.5 | 2.5 | Flat colour facade with featureless dark glass and empty ground |
| 6 | 01-waterfront | 2.5 | 3 | 2.5 | 3 | Giant empty asphalt foreground and faceted low-poly foreground palm |
| 7 | 16-the-spring-west | 3 | 3 | 2.5 | 3 | Blurry yellow-green ground smears and flat featureless wall |
| 8 | 05-jalan-gambier | 3 | 3 | 2.5 | 3 | Octagonal black wheels and boxy cars |
| 9 | 15-vivacity | 3 | 3 | 2.5 | 3 | Flat saturated green grass verge and cartoon cube cladding |
| 10 | 17-saradise-d1-plaza | 3 | 3 | 3 | 3 | Boxy low-poly cars and repeated flat facade |
| 11 | 18-saradise-a2-front | 3 | 3 | 3 | 3 | Boxy low-poly cars and empty wide road |
| 12 | 19-airport-kerb | 3 | 3 | 3 | 3 | Flat dark glass facade and smeared yellow-green grass blend |
| 13 | 11-residential-overture | 3 | 3 | 3 | 3 | Empty sterile road and distant houses with no life |
| 14 | 02-main-bazaar | 3 | 3 | 3.5 | 2.5 | Empty featureless asphalt filling the lower half and slab-like black shutters |
| 15 | 07-padungan-cat-statue | 3 | 3 | 3.5 | 3 | Empty road with blocky planter hedges and hard magenta flat facades |
| 16 | 04-india-street | 3 | 3 | 3.5 | 3.5 | Hexagon shade canopy with stick struts and empty tiled floor |
| 17 | 03-carpenter-street | 3 | 3.5 | 3 | 3.5 | Chunky slab-like window bars and flat grey wall in extreme close-up |
| 18 | 12-trunk-road-openg | 3.5 | 3.5 | 2.5 | 3 | Painterly blobby foliage and empty wide road |
| 19 | 14-jalan-china-control | 3.5 | 3.5 | 3 | 3.5 | Blocky low-poly parked cars in the foreground |

## Reading it

- This reviewer scores higher than the S3 reviewers did (the accepted airport kerb got 3, S3 gave it 2.5 twice).
  Compare views inside this table, not with older rounds.
- The shots were taken with `life=0`, so "empty road, no people" is partly the capture, not the game.
- Repeating city-wide faults: the shared parked car (boxy, octagonal wheels: views 05, 10, 14, 16-19), flat dark
  glazing (06, 10, 19), the smeared grass-to-paving blend (11, 16, 19), faceted low-poly trees and palms (01, 11-13).
- 05, 06, 07 no longer need their own work except 06 (2.5): Plaza Merdeka's glazing.

## Airport second pass (Astra `b2f3b387`, sheets `blind-2/`, a fresh Sonnet reviewer)

Preferred on **all 8 sheets**: 4 / 4 against the accepted kerb, 4 / 4 against the first pass.

| Sheet | Second | Against |
|---|---|---|
| desktop High | 3 | first 2.5; accepted 2.5 |
| desktop Low | 3 | first 2.5; accepted 2 |
| phone High | 3 | first 2.5; accepted 2.5 |
| phone Low | 2.5 / 3 | accepted 2; first 2.5 |

Won on the planter and paved path, the queue of cars, the people, the dark soffit. What still caps it at about 3
(the reviewer, on every sheet): **boxy toy-like cars**, glossy blob shrubs, flat clean unweathered concrete and glass,
the muddy yellow-green ground smear. The cars are the shared `car()` in `src/world/district/IndiaStreetMesh.ts`
(about 100 triangles, octagon tyres), used at Gambier, India Street, the mall car parks, Saradise and the airport.
Raw: `scores-airport-2.json`, decoder `decode-airport-2.py` (keys in the branch's `keys-2/`).

## Parked car (`carfix`, Astra `95dc7a3b`..`b2382a09`, sheets `blind-3/`, two fresh Sonnet reviewers)

**Not preferred: 7 new : 8 old : 13 tie** over 28 sheets (views 05, 10, 16, 17, 18, 19 and a Gambier close camera,
desktop and phone, High and Low). Scores equal on 26 sheets; Saradise D1 on the phone 2.5 new against 3 old.
- At tour distances the new shape barely shows; what the reviewers saw was the **colour mix**. The new palette
  (mostly white, silver, grey, as the prompt asked) made rows read as cloned white toys; they preferred the old
  variety (red, green, blue). Close up (Gambier) the wheels sit in arches now, but the nose is a sharp wedge and the
  glass a pale cyan.
- View 10 (The Spring) showed no difference at all on Low.
- What caps realism, both reviewers: faceted toy cars, and flat clean surfaces with no wear, clutter or people.
By the round's rule `carfix` is not done: off by default. Commits saved in the main repo as `claude/improve-4-cars`
(Astra worked in a separate clone at `.round4-cars/`, now in `.git/info/exclude`).
