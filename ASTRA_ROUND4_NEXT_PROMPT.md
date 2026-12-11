# Astra, round 4 continued: catch up with the main line, then a second airport pass

Paste this into Astra (Codex) in the same worktree as before
(`C:\Users\kokfu\.codex\worktrees\improve-4\Kuching3D`, branch `claude/improve-4`, head `056f8e16`).
Work alone; the owner is not watching. Commit locally. **Do not merge into `night/city-realism-2`, do not push.**
Your allowance is tight: do steps 1-3, write the report, and stop.

## While you work, a Claude session is judging your round 4 sheets

It reads its own copy of `docs/realism/improve-4/blind/` and decodes with `keys/`. **Do not change, move, re-shoot or
delete anything in `docs/realism/improve-4/blind/`, `keys/`, `baseline/`, `BASELINE.md` or `airport/`.** Put every new
file of this pass under `docs/realism/improve-4/airport-2/` (and `blind-2/`, `keys-2/` for its sheets). The tour's new
priority order will be added to `PROGRESS.md` by the owner afterwards.

**The verdict on your first pass is in:** the blind reviewer preferred it on all four sheets (4 : 0). Scores, new
against accepted: desktop High 3 / 3, desktop Low 3 / 2.5, phone High 3 / 3, phone Low 3 / 3. It won on the waiting
cars, the arrivals sign and the glazing. What still broke realism, in the reviewer's words: **faceted, spiky low-poly
shrubs, a blocky dark hedge, flat concrete, and no people, luggage or trolleys at the kerb.** That is this pass.

## 1. Catch up with the main line

`night/city-realism-2` moved on after you branched: it is at `918ae702` (E4a kapcai express merged: `src/play/`,
`src/ui/`, economy tests, the `express` flag). Merge it into `claude/improve-4`
(`git merge night/city-realism-2`). A test merge shows no conflicts. If `src/flags.ts` or `tests/unit/flags.test.ts`
do conflict, keep both sides' flags. Then typecheck and the unit tests (the count rises above 767 with E4a's tests;
U1.4 is a known flake under load, rerun it alone). Commit the merge.

## 2. A second airport pass: the phone foreground (still under `airportfix`, still opt-in)

Your first pass fixed the roof underside, braces and glazing. In the scored phone frame of view 19 the lower half is
still what reads first, and it is still the weakest part. Compare `airport/phone-low.jpg` with Medelam's photo:

- **The ground at the bottom of the frame** is beige paving with a blurred green smear (the terrain shows through).
  The photo shows a mown **grass verge** to a crisp edge, a grey **paver footpath** with a kerb, and **kerbed shrub
  beds** (rounded shrubs over strap-leaf plants, red-brown mulch), with a few small trees. Make the near verge read
  like that: grass with a clean edge against the paving, beds with a raised kerb, mulch colour under the plants.
- **The plants and hedge**: the low-poly plant cut by the left edge of the frame reads as a glitch, the shrubs read
  faceted and spiky, and the hedge reads as a dark block. Use rounded, softer shrub crowns (more segments or the
  `leaves` alpha-card approach from `src/v5/pipeline.ts`, with its alpha-tested normal material for GTAO), a lighter
  clipped hedge with some variation along its top, and no single large spiky card at the frame edge.
- **Flat concrete**: give the paving joints, kerb shading and a little colour variation so it is not one flat slab.
- **The kerb is still empty in the phone frame.** One car is not enough: the photo shows a line of cars waiting by
  the columns. Add waiting cars, a few people with luggage and a luggage trolley or two **inside the first 40 m of the camera** (in frame on the
  phone), keeping the lanes, the 0.86 m kerb and drain strip (`airportNoKerb`) and the viaduct piers (every 28 m,
  about ±1 m off the centre line) clear. Reuse the shared parked car and the S3c travellers; no new material.
- **The grey band above the glazing** reads flat. The photo has a silver railing and a jointed metal fascia with
  shadow under it: give it joints and a darker shadow line, not more geometry than needed.

Rules: do **not** move the tour camera; shared kit and atlases only; draw calls flat; triangles in chunk `-2_30` within
about +12 % of the flag-off count (first pass is +5.65 %); every mesh needs a `normal` attribute (else black at High);
keep each file's line endings; label what is Verified, Verified form or Approximate in `airport-2/NOTES.md`.

## 3. Prove it

- Shoot view 19 from a frozen `vite build` on `vite preview`, `life=0&adapt=0`, warm-up view first, desktop 1024 x 768
  and phone portrait 390 x 844, High and Low; three arms: `airportfix=0` (accepted), first pass (your `056f8e16`
  build), second pass. Before | first | second | photo sheets in `airport-2/`.
- Blind sheets in `blind-2/` (second pass against `airportfix=0`, and second pass against first pass), sides shuffled,
  keys in `keys-2/`, the same README rubric. Do not judge them yourself; leave them for a Claude session.
- Verify: typecheck, unit, targeted e2e in Edge (`district`, `landmarks`, `m5-padungan`, `m5-waterfront`,
  `shader-prep`, `touch-lowprep`, `gps`, and `s3c-airport` if it exists as e2e), production build. Restore
  `docs/screenshots/gps/*.png` and delete `reports/which-cat/*.png` before committing.
- Budget: triangles and draw calls for chunk `-2_30` and view 19 on Low, flag off / first / second, in
  `airport-2/budget.json`.
- Phone A/B: skip it; write "phone A/B owed (routes A, C, E, F, G, K)".

## Report

Add a section "Airport, second pass" to `docs/realism/improve-4/PROGRESS.md` (below your own text; do not touch the
baseline table): what changed, the sheets, the budget table, verification, the commits, and what still reads wrong.
Keep `airportfix` opt-in. Commit locally and stop.
