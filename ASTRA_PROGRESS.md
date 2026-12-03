# Which Cat? — gameplay checkpoint

Work is uncommitted in the user-assigned checkout, branch `night/city-realism-2`, baseline `0e807e61ab0daa9e9d020834d8e097f2178094c3`. The gameplay brief was available at C:/Kuching3D-Astra/gameplay/BRIEF.md. ASTRA_START.md was unavailable.

## Milestones

- **A.** Added a versioned adventure journal to Save2. The existing wallet and courier ledger receive RM 4, 10 and 8. Each progress transition, receipt and payment is serialized together. Receipts survive restarting, cancellation and replay. The latest completion is retained. The existing delivery and taxi state machines still handle those jobs.
- **B.** Added the envelope pickup, two verified Padungan cat candidates, three optional clues, a forgiving observation question, two return directions and a completion journal. The garage pickup uses the hatchback’s usual parking spot, including in saves where its owner moved it. The gate question works with both landmark detail levels. Adventures require the standard economy and M5 landmarks.
- **C.** Invitations appear after controls become usable. The phone holds the journal and optional GPS. The existing wallet HUD shows the objective. Walking and driving use the existing slow-arrival check. No new world objects or rendering passes. Tests exercised desktop and a 375 × 812 touch viewport.
- **D.** The completion card can copy a challenge. The versioned fragment contains only the mission ID, version and two allowlisted direction IDs. Opening a link requires local acceptance. There is no seed or daily service.
- **E.** A two-objective landmark discovery test definition demonstrates a second mission using the same execution code.

## Files and extension points

- `src/play/adventure.ts` owns transitions, receipts, completion and validation. For another mission, define an `Adventure` with a stable ID, version and ordered objective IDs. Use `place` for arrivals, `replies` for choices, `retry` for incorrect replies, `select` for distinct clues and `reward` for one-time credits. See `tests/unit/adventure.test.ts` for the small discovery mission.
- `src/play/whichCat.ts`, `whichCatStops.ts` and `challenge.ts` supply content, walking and driving destinations, and link parsing. Connect another mission’s definition and named stops to `Play.ts`, its journal to `save2.ts`, and its presentation to the phone. This slice registers one player-facing adventure.
- `src/ui/AdventureView.ts`, `src/ui/Phone.ts` and `src/styles/main.css` render the invitation, choices, directions and completion.
- Added unit tests `adventure`, `adventure-challenge`, `which-cat`, `which-cat-routes`, and Playwright specs `which-cat` and `which-cat-touch`. Six screenshots and raw benchmark JSON files are in `reports/which-cat/`.

## Verification and route tuning

Typecheck and production build passed. All 40 targeted unit tests passed. The existing browser regressions passed for food delivery, the old save format, taxi fares, GPS, the wallet and the legacy economy toggle. Browser adventure tests position the player or vehicle at stops with test helpers. The food delivery test drives its route through the normal inputs.

The walking graph gives about 4.2 km via the envelope, Great Cat and Waterfront. A leisurely walk exceeds ten minutes. The invitation suggests driving the long legs. The drive meeting stop (1593.94, 548.70) and Jalan Main Bazaar return stop (152.42, -123.97) connect in the directed road graph. The gate and column are mapped in `src/world/district/padungan.ts`.

The paired production benchmark exercised cold Jalan China scenario B, Edge mobile emulation at 390 × 844, Low, CPU ×4, Fort Margherita GPS. Baseline p95 47.0 ms, average 37.1 fps. Core adventure p95 47.1 ms, average 37.7 fps. One run per build measures a sample, not statistical equivalence. Neither hit the physical-phone target of p95 ≤ 33 ms in emulation.

Final browser acceptance passed. A fresh desktop player selected a character, received the invitation, finished with RM 22, copied a challenge to a fresh profile with RM 0, replayed and cancelled. A 375 × 812 touch driver started with RM 12.40 and finished with RM 34.40. Recommended next playtest: drive the entire route on the reference phone, time the clues and stops, and profile the phone’s frame pacing.
