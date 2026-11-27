# N3-M2 critique: the weakest places

All shots come from the production build `C:/Kuching3D-night-builds/n3-m2`, served locally on a frozen dry day at 09:40:
- `desktop/*.jpg`: the 14-view tour on the default preset at `1366x768` (`desktop.txt`, `desktop/fps.json`: median 60 fps on all
  14 views, lowest minimum 59.6 on view 08).
- `phone/*.jpg`: the same tour on Low at `390x844` (`phone.txt`).
- **Before:** `docs/night2/m3/desktop/` and `docs/night2/m3/phone/`, the same frozen cameras on `n2-m3-final`, which is the
  baseline build of this milestone (identical to `eb521e8`).
- `places/after/*.jpg`: close views of the three places (`tools/dev/n3-m2-views.json`).
- Contact sheets: `sheet-desktop.jpg`, `sheet-phone.jpg`, `sheet-places-after.jpg`.
- A `?places=0` before set was shot too, but `tools/dev/shots.ts` cut `--url=...?places=0` to `?places`, so the flag stayed on and
  those frames were "after" frames. They were deleted; the tool is fixed. The bench lock was busy again, so they were not retaken.

## Day tour scores (1 = toy, 5 = reads as Kuching)
Only views 08, 09 and 10 change; the others keep N2-M3's scores (their frames are the same apart from walkers and traffic).

| # | View | M0 | N2-M3 | N3-M2 | What changed; the worst remaining problems |
|---|---|---|---|---|---|
| 01 | Waterfront | 2 | 4 | 4 | unchanged |
| 02 | Main Bazaar | 3 | 4 | 4 | unchanged |
| 03 | Carpenter Street | 3 | 4 | 4 | unchanged (the threshold walls are invisible) |
| 04 | India Street | 2 | 4 | 4 | unchanged |
| 05 | Jalan Gambier | 3 | 4 | 4 | unchanged |
| 06 | Plaza Merdeka | 2 | 4 | 4 | unchanged |
| 07 | Padungan + cat statue | 3 | 4.5 | 4.5 | unchanged |
| 08 | Kuching Mosque | 1 | 4 | **4.5** | The two Overture "houses" in front of the entrance are gone: the lawn and graves run up to the pink entrance canopy. Still: (1) the canopy has a black panel under it that reads as a hole; (2) no glass annex or fence; (3) the forecourt is lawn, with no paved approach. |
| 09 | Satok | 1 | 4 | **4.5** | The eight-storey glass block on the right (block E, a food court) is now a low white market hall with orange piers and pointed shell roofs, grey and red as in the photograph; rows of white and blue canopy stalls fill the car park on the left. Still: (1) goods are flat coloured boxes and the table skirts are plain slabs; (2) seen from the side the shells read as tall pitched roofs, not open sails; (3) the near half of the frame is empty grey car park. |
| 10 | The Spring | 1 | 3 | **4** | A real frontage: glazed ground floor under a deep white canopy, the name "THE Spring" on the canopy fascia, a Toys"R"Us board, white-silver panels with dark ribbon windows, planters and a paved forecourt to the road. Still: (1) a generic roadside tree stands in the forecourt in front of the doors; (2) the glazing is one flat dark tone, with no shop interiors; (3) the door panel is a plain slab. |
| 11 | Residential (Overture) | 2 | 4 | 4 | unchanged (no border flip in frame, before or after) |
| 12 | Trunk road (Openg) | 2 | 4.5 | 4.5 | unchanged |
| 13 | River to DUN | 3 | 4.5 | 4.5 | unchanged |
| 14 | Jalan China (control) | 4 | 4 | 4 | unchanged |
| | **Mean** | **2.3** | **4.0** | **4.2** | 4.18 unrounded (4.04 at N2-M3) |

**Phone (Low):** 08 shows the mosque's south-west corner and entrance canopy with nothing in front; 09 shows the stall rows on the
left and the hall with its orange pier; 10 is close to the canopy, so the name on the fascia fills the top of the frame.

## Chunk-border flips
`tools/dev/type-flips.ts --tour=tools/dev/city-tour.json` counts, for each frozen tour camera, the pairs of near-identical untagged
footprints (≤ 25 m apart, areas within 1.6x) that straddle a chunk border, lie within 250 m in a 70° cone ahead, and differ in
type: **0 in every view, before and after**. So the tour never showed a flip; the fix shows city-wide instead (`type-flips.json`):
- across a border, a pair differed in **24.1 %** of 1,372 pairs with night 2's rules, against **14.7 %** inside a chunk;
- with the context: **15.5 %** across a border, **15.8 %** inside. The border no longer adds flips.

A close before/after pair at a fixed border (Kampung houses at x ≈ -1260, z = -1280) was tried, but the frame missed the changed
houses (and, as above, its "before" was not really `?places=0`), so it was dropped rather than shown as evidence.

## The places, close up (`places/`)
- **Satok overview:** four halls with shells, a round plaza block with a conical roof, 88 stalls on two car parks.
- **Satok bridge:** lattice towers on white bases instead of white sticks.
- **The Spring oblique and from the road:** the panel box, the canopy band, the name high at the north end, the entrance portal.
- **Mosque from above:** the cleared forecourt; graves keep off the cleared ground.
