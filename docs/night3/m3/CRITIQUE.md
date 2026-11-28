# N3-M3 critique: night and rain

Shots: production builds served locally on port 5177, the same cameras for both, captured with `tools/dev/shots.ts`.
- **Base** (`base-desktop/`, `base-phone/`): night 2's end, `C:/Kuching3D-night-builds/n2-m3-final`.
- **N3-M3** (`cand-desktop/`, `cand-phone/`): this commit's build, `C:/Kuching3D-night-builds/n3-m3`.
- Views: `tools/dev/n3-night-rain-views.json`, frozen from here on. The tour cameras of `city-tour.json` at 21:00 dry (`night-*`),
  13:00 in full rain (`rain-*`) and 21:00 in rain (`nightrain-*`), plus four new fixed cameras (`x-*`): the Jalan China /
  Carpenter Street seam in rain, the driven car in daytime rain, the driven car at night in Padungan, the river on High in rain.
- Desktop 1366x768 Medium (`x-river-rain-high`: High); phone 390x844 @2x Low, 12 of the views.
- Sheets: `sheet-base-desktop.jpg`, `sheet-cand-desktop.jpg`, `sheet-base-phone.jpg`, `sheet-cand-phone.jpg`.
- The day tour (14 views, desktop and phone) was captured for both builds as well: identical except for where the walkers
  happen to be (`sheet-base-day*.jpg`, `sheet-cand-day*.jpg`; per-view shots not committed).

Scores: 1 = toy, 5 = reads as Kuching, scored harshly as in `docs/night/m6a/CRITIQUE.md` (whose night and rain sets were 3.5).

## Night (21:00)

| View | Base | N3-M3 | What changed / what still hurts |
|---|---|---|---|
| 01 Waterfront | 3.5 | 4 | The row's five-foot way and pillars are lit by their shops; the kerb and the parked car too. Still: the promenade side is dark |
| 02 Main Bazaar | 3 | 4 | The lane was black: now the shops light the arcade floors, the pillars, the awnings and the lane itself. Still no lamp in the lane |
| 03 Carpenter Street | 3.5 | 4 | Arcade floors and pillars lit, a warm street; the near corner wall is lit but no longer flat cream. No shadows |
| 04 India Street | 3.5 | 4.5 | The diamond paving and the shopfronts take the shops' light; the street reads as a lit pedestrian mall |
| 05 Jalan Gambier | 3 | 4 | The arcade and the parked cars are lit; one lamp throws a bright patch high on a facade |
| 07 Padungan | 3.5 | 4 | Shopfront pillars and a walker lit by the shops; the junction in front is still dark |
| 08 Kuching Mosque | 4 | 4 | Unchanged: floodlit mosque; the little houses are lit a little more by the lamps |
| 09 Satok | 3.5 | 3.5 | Unchanged: the forecourt is a dark lake (no lamps mapped there); the glass block is still a wall of bright panels |
| 11 Residential | 3.5 | 4 | The walker, a shed and the verge are lit by the street lamps; houses carry lit windows |
| 12 Trunk road (Openg) | 3 | 4 | Night 2's beige wash is gone: sodium-orange pools that fade into the haze; tree trunks and crowns lit from below |
| 13 River to DUN | 4 | 4 | Unchanged in effect; trees lit a little near the lamps |
| 14 Jalan China | 4 | 4 | Unchanged look (the section's own warm wash); parked cars near lamps pick up a little light |
| **Mean** | **3.5** | **4.0** | |

## Rain

| View | Base | N3-M3 | What changed / what still hurts |
|---|---|---|---|
| rain 02 Main Bazaar | 3.5 | 4 | Dry under the awnings and arcades, rings and sky sheen in the open lane |
| rain 04 India Street | 3.5 | 4 | Five-foot ways dry, the open street wet with rings, streaks stop at the roofs |
| rain 05 Jalan Gambier | 3.5 | 4 | Wet carriageway with rings in front of dry five-foot ways |
| rain 09 Satok | 3 | 3.5 | The forecourt now shines wet with puddles (terrain); still a vast empty grey square |
| rain 12 Openg | 3 | 4 | Night 2 drew beige lamp pools on the road in daylight; now a plain wet road shining toward the horizon |
| rain 13 River to DUN | 3.5 | 3.5 | The promenade is wet; the river itself is hidden by the trees from this camera |
| rain 14 Jalan China | 3.5 | 4 | The section's road has the city's wet look; no seam |
| night rain 02 Main Bazaar | 3 | 4 | A lit wet lane with warm streaks under the shops, dry arcades |
| night rain 04 India Street | 3 | 4 | Lit paving, dry five-foot ways |
| night rain 07 Padungan | 3.5 | 4 | Wet junction with warm streaks; the island is dark |
| night rain 12 Openg | 3 | 4 | Lamp streaks on a dark wet road instead of a white wash; trunks lit |
| night rain 14 Jalan China | 4 | 4 | Warm wet street, lanterns; unchanged in effect |
| **Mean** | **3.3** | **3.9** | 3.92 unrounded; M6a's own rain subset (8 views): 3.94 |

## The four N3-M3 cameras

| View | Base | N3-M3 | Note |
|---|---|---|---|
| x-seam-rain | 2.5 | 4 | Night 2: a hard light/dark diagonal where the section's glossy road meets the city road; now one surface |
| x-car-rain-day | 2 | 4 | Night 2: a glowing white block (the headlight patch) in front of the car and beige pools in daylight rain; gone |
| x-car-night | 3.5 | 4.5 | The car body and the shopfronts are lit by the shops and the headlights |
| x-river-rain-high | 1.5 | 4 | Night 2: the river black on High (any weather); now silver-grey water in rain |

## Phone (Low)

The same changes show at Low: India Street's floor and Padungan's shopfronts lit at night, Openg's trees lit and no beige pools
in daytime rain, no glow block on the driven car, no seam. On the wet road at night the phone has the warm tint only (no light
streaks, no rings); Openg's pools still read bright on the darkened wet road there.

## Three worst problems now

1. **Places with no light source stay dark**: Satok's forecourt, the junction at Padungan, the promenade side of the waterfront.
   Only mapped or generated lamps and shop rows give light; nothing lights an empty square.
2. **No shadows in lamp light**, and shop light passes through its own arcade ceiling to the street.
3. **Only the nearest few lights light walls** (6 on Medium, 3 on Low); farther lamps show only their pool on the ground, so a
   long street's far end is flatter than its near end.
