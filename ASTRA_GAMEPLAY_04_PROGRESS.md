# ASTRA Gameplay 04 · 3 December 2026
## Baseline
Branch night/city-realism-2 carries uncommitted Gameplay 02/03. Previous checkpoint records 21 browser passes and a Huawei route. Physical p95 was 44.2/44.1 ms against 33 ms. No separate acceptance report found in reports or project root. No matching assignment automation found.
Play.ts orchestrates missions.ts road-checked offers, adventure.ts journal, encounters.ts local requests, daily.ts check-ins, ledger.ts wallet and save2.ts persistence. Phone.ts hosts Nearby, profile, ownership and finishes. Reuse these entry points and existing minimap routes.
Fresh baseline production build and 17 economy/encounter/living-city tests passed. Next: profile and career opportunities.

**1 · Profile.** profile.ts derives reputation, completed activities and the next taxi opportunity from existing receipts. Phone.ts and Play.ts expose these alongside records and paint. Legacy saves retain credit. Next: taxi offers.

**2 · Taxi.** missions.ts and Play.ts add quiet rides, close kerbside stops and a private collector commission after two fares. Passenger tips and ratings respond to collisions. Reverse-speed arrivals now use speed magnitude. Next: two-order delivery.

**3 · Delivery.** Two customers share one pickup. The offer lists both stops in chosen order and road length. The hot lunch rewards a punctual clean trip and jars reward careful handling. Only the final handoff pays. Files: missions.ts, Play.ts. Next: persistent commissions and guide career.

**4 · Tours.** River Thread Walks offers two destination recommendations and on-location sketch questions for fictional visitor Mira. Encounters persist route/step; jobs also now persist in Save2 and resume directions. Main Bazaar faces the river and Carpenter Street has rows of shophouses. [Sarawak Tourism Board](https://www.sarawaktourism.com/web/stories/story-view/explore-kuching-heritage-in-2-hours). Next: garage.

**5 · Garage.** Added explicit price confirmation, keep-hiring option and finish selection in Vehicles. Ownership, physical selection, duplicate guard and precision paint use existing code. Extended garage-purchase.spec.ts. Next: business directory and affordable souvenirs.

**6 · Businesses.** Two fictional desks in the phone directory use existing reachable Passport anchors and walking directions. River Thread Walks handles visitor tours; Second Impression Studio hosts the print counter and follow-up story. Files: Phone.ts, encounters.ts. Next: studio stock.

**7 · Economy.** Two stamps cover permanent RM 4 River ink for observation postcards. Stored under a validated photo ID; repeated presses do not charge. Wallet has a Studio prints row. Returning players retain existing vehicles and paints. Files: ledger.ts, Play.ts, Phone.ts, main.css. Next: missing print adventure.

**8 · The missing half.** After guiding Mira, meet Inez at Main Bazaar. Follow shutter marks or ripples in either order, solve both local clues and reunite the two sides of the print. Persistent character history and commission receipt appear in Profile. Files: encounters.ts, profile.ts, Phone.ts. Next: transportation experiment.

**9 · Transport.** VehiclePhysics rejects water outside decks. A sampan needs separate water movement, boarding points, collision and a boat mesh. A full bus needs a new body, turning clearance and verified stopping space. Existing DriveKind supports four rendered, tuned road vehicles. Implemented a small shared-taxi shuttle as the road-stop experiment: board two passengers, stop twice, collect one fare. Uses road-tested offers, taxi checks and existing GPS. No graph or coordinates changed. Next: studio game.

**10 · Mirror press.** Considered matching customers to street sounds, mapping a shared taxi from passenger clues, and reversing local landmark seals to typeset souvenir proofs. Selected the press: existing stamps become printing blocks, 2–20 ordered combinations, visible signed proofs and river-ink customization. Based on the general mechanic of solving requests through observation, [TOEM publisher overview](https://www.playstation.com/en-us/games/toem/). No assets or puzzle text reused. Files: studio.ts, Phone.ts, Play.ts. Next: verification.

## Acceptance in progress
The TASK copy matches the attachment byte for byte (SHA-256 18815ffa155dce25b54c892a4cee7d207ef52780a2e3730c630bff9b305b6899). Typecheck and production build passed. The garage browser test confirmed cancellation, one RM 180 purchase, retained hatch and ownership after reload. The new Jalan China short rounds use the existing lane and vehicle handling. Additional design reference: proofreading an order against physical evidence, as in [Papers, Please](https://papersplea.se/).
Desktop baseline scenario B, Low, 1920 × 1080: p95 17.0, 16.9, 18.3 ms. USB device enumeration succeeded. Automatic approval review rejected forwarding desktop port 9222 to the handset Chrome debugging socket because it grants access to other browser tabs. Temporary USB reverse mapping removed. Physical Gameplay 04 performance remains unmeasured.

## Acceptance (Claude) · 3 December 2026
Playwright, Edge with GPU, this checkout's own Vite server. All listed specs pass after one test-only fix.

| Spec | Projects | Result |
|---|---|---|
| career-desk | desktop-1920 | pass |
| career-profile-touch | mobile-390, mobile-360 | pass |
| career-lane (taxi, delivery) | desktop-1920 | failed, pass after fix |
| garage-purchase, laksa, passport (2), which-cat, encounters, daily, light-study, evening-visitor | desktop-1920 | pass |
| passport-touch, which-cat-touch, precision-touch, street-echo-touch, nearby-touch | mobile-390, mobile-360 | pass |

`npx tsc --noEmit` clean; `npm test` 519/519.

**Fix (test harness only), `tests/e2e/career-lane.spec.ts`:** the first drive target was s=75, between two offset parked rows (parked on one side to about s=76, on the other from about s=75). The blind driver's side-step steered the taxi into a parked car at s≈77, about 3 m short, with 3 recoveries, so `reached` was false. The target is now s=80 (inside the 14 m arrival reach). Pickup, via stop, drop-off, single payment and reload then pass for both kinds. No game code changed.

**Note for the owner, not a failure:** the lane round's pickup marker (`laneStop(75, …)`, `src/play/Play.ts:896`) sits in that squeeze. The 14 m reach means a player need not drive onto it. Manual feel there was not checked.

The passport and which-cat screenshots these specs rewrite under `reports/` were restored to their previous copies. No performance runs. Nothing committed.

## Review fixes (Claude) · 3 December 2026
1. **Jalan China short round** is once per Malaysia day for each kind. The day number is kept in `trials['lane:delivery'|'lane:taxi']`, claimed when paid, so a round given up can be retaken. Offers carry `starter` (kept through reload) and read "Once a day". `missions.ts:55-66,218`, `Play.ts:896-900,922,1012`. The three stops snap 33 m apart (reach 14 m), now pinned by a unit test; no distance rule added.
2. **Mira tour and Inez mystery** are one-time stories (owner's decision), using the existing `encounters.done` record; no new save field. A run already in progress still finishes and pays once, including a repeat accepted before this change. Desks and Profile show completion. `encounters.ts:6,13,23,89`, `profile.ts:19-20`, `Phone.ts:637-640`.
3. **River ink** selectors now outrank `.adv-letter`; dark lettering on the light print. `main.css:505-507`.
4. **Hire meter** no longer redraws the phone: only money, the hire card and the home "On hire" line change. The open Wallet table updates on its next redraw. `Phone.ts:206`, `Play.ts:662`.
5. **Quiz order** varies by request, stop and step. `encounters.ts:56`, `Play.ts:1135`.
6. **Taxi offer taken on foot** shows "Get back into the taxi to take this fare." `Play.ts:919`.
7. **Mystery reward** is entered under "Stories & commissions"; older receipts keep their lines. `ledger.ts:5,12`, `Play.ts:362`. The second-look commission is still "Courier rounds".

Checks: `npx tsc --noEmit` clean, `npm test` 529/529 (new `tests/unit/review-fixes.test.ts`; one old repeat-payment assertion in `careers.test.ts` updated), `npm run build` equivalent passed. Browser: career-desk, career-lane (2), career-profile-touch, garage-purchase, street-echo-touch, laksa, encounters, econ-e1b (desktop and its `?econ=0` touch case) pass. career-lane, career-desk and garage-purchase gained assertions for these fixes. Touch specs ran on mobile-390 only.

**Open, not fixed:** `econ-e1b-touch` (hire by taps) fails on mobile-390: the phone home scrolls sideways. Gameplay-04's activity row (`Phone.ts` `ph-btns ph-activities`) puts six buttons in one non-wrapping row (483 px in 306 px at the probed size; 0 without the row).

Line endings now match `HEAD` (LF, except CRLF `main.css`; new `src/` and `tests/` files LF). `git diff --stat` and `--ignore-cr-at-eol` both give 1104 insertions, 30 deletions. No performance runs. Nothing committed.

### Follow-up (owner: "fix both")
- **Phone home:** the activity buttons are a grid (end of `main.css`), three across under "Nearby activities". On short landscape screens the phone widens and they stand beside the apps. With a job in hand "Nearby activities" shares the first row. Buttons are at least 44 px high upright, 38 px in landscape. The other five buttons no longer show their subtitles on home; the "Nearby activities" distance now uses the button's text colour (it was unreadable).
- **Second-look commission** is entered under "Stories & commissions"; older receipts keep their lines. `evening-visitor.spec.ts` checks it.
- **Measured** at 390x844, 844x390, 375x812, 360x800, 800x360: no horizontal overflow. No vertical scroll upright or in landscape with no card or the hire card, or upright with the job card.
- **Still scrolls vertically:** job card in landscape (2 px at 844x390, 32 px at 800x360, same on `HEAD`); job plus hire cards in landscape (87 / 117 px, `HEAD` 102 / 132); job plus hire cards upright (86 px; `HEAD` fitted, six added buttons do not fit under both cards).
- **Checks:** all `*touch*` specs (mobile-390 and 360), layout (all sizes), econ-e0, econ-e1b: 43/43. Before the job-card rule, a wider run of 57 also passed career-desk, daily, evening-visitor, garage-purchase, m7-play, passport, which-cat and ui; its only 2 failures were `econ-e0-touch` with a job in hand, fixed by that rule. No remaining failures. `tsc` clean, 529/529, build passed. Screenshots the specs rewrote were restored.
- This replaces the "Open, not fixed" note above. Diff stat is now 1124 insertions, 30 deletions, the same with `--ignore-cr-at-eol`.

## Performance (Claude) · 3 December 2026
Matched A/B between two production builds: **HEAD** `08c2d79` (clean worktree, no Gameplay 02–04) and the **working tree** (Gameplay 02–04 with the review fixes). Runs were interleaved. Full tables and method are in `reports/gameplay-04/perf.md`; raw data is in `desktop-ab.json`, `desktop-gameplay-ab.json` and `phone-ab.json`.

| Where | Runs | HEAD | Working tree | Difference |
|---|---|---|---|---|
| Desktop, scenario B, Low, 1920 × 1080 | 9 + 9 (3 pages each, alternating) | p95 16.9 in all 9 runs, mean 16.67 ms | p95 16.9 in all 9 runs, mean 16.67 ms | none (vsync-locked; `play` 0.01 ms/frame on both) |
| Desktop, phone open on home / delivery job active | 3 + 3, alternating, 4 phases of 20 s | p95 16.8; main thread 3.41–3.73 ms/frame | p95 16.8; main thread 3.55–3.76 ms/frame | ≤ 0.16 ms/frame, the same in the phone-closed control; inside run spread |
| Physical Huawei STK-L22, scenario B, Low, Fort Margherita GPS | 10 pairs, order balanced (5 each way) | p95 median 44.7 (42.0–46.4), mean 29.91 ms | p95 median 46.15 (42.3–47.1), mean 29.98 ms | p95 +1.1 ms (95% CI −0.3 to +2.5), mean +0.04 ms (CI −0.08 to +0.15); `play` 0.13 → 0.14 ms/frame |

**Verdict: no measurable change.** The desktop is identical. On the phone the mean frame time is unchanged and the gameplay code's own per-frame time is 0.01 ms. The p95 leans +1.1 ms against the working tree, in 6 of 10 pairs, but the interval includes zero and the pair differences ran from −2.5 to +3.9 ms. A small p95 cost of up to ~2.5 ms is therefore not ruled out. Both builds stay far above the 33 ms target (p95 ≈ 45 ms); that gap predates Gameplay 04.

The phone was measured over adb/CDP with the existing `phone-bench.sh`; the Chrome debugging forward was already in place and was not refused. Measurement only: no game, renderer or tool source changed. Nothing committed.

## Phone home with job and hire cards (Claude) · 3 December 2026
Closes the upright-phone gap in the follow-up above. With both a job and a hire card, an upright home hides the activity grid and shows one **Activities** button beside Save and Pause; it opens the same six buttons on their own screen. The job-card and foot buttons are 44 px high in that state. Landscape is unchanged (87 / 117 px of scroll at 844x390 / 800x360, as on `b320e90`). `Phone.ts` `appsHome` / `activities()`, end of `main.css`, new test in `econ-e1b-touch.spec.ts`.

Measured: no vertical or horizontal overflow at 360x800, 390x844 and 375x812. `tsc` clean, `npm test` 529/529, build passed, all `*touch*` specs, layout, econ-e0 and econ-e1b: 45/45. Screenshot: `reports/gameplay-04/home-job-hire-360.png`. Emulated phone only; no performance run (no per-frame code). Not committed.
