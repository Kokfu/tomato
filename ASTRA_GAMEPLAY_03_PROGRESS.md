# ASTRA-GAMEPLAY-03 · Living Kuching

Completed 3 December 2026. All ten gameplay milestones are implemented locally. The final combined browser suite passed all 21 cases in 6.8 minutes (11 desktop and 10 touch-emulated). The separate Huawei playthrough passed. The 33 ms mobile rendering target remains open. No schedule was activated.

## Play and acceptance

| Milestone | Entry point and implementation | Verified |
|---|---|---|
| 0 · Existing game | Which Cat?, challenge links, Passport, cat notes, verse, laksa, taxi and food delivery, Wallet, V1/V2 saves. | Initial 46 targeted unit tests, six desktop cases and one mobile-touch case passed. |
| 1 · Discovery | Tap the phone → Nearby activities. The closest uncollected stamp, range, reward, active adventure and jobs link directly to their existing screens. Changed Phone.ts and Play.ts. | Fresh Waterfront stamp and return to Nearby passed at 360 and 390 CSS px. |
| 2 · Encounters | Waterfront visitor, rain-only sketchbook request, Main Bazaar fritter vendor with one- and two-stop choices. encounters.ts owns transitions; save2.ts preserves active requests, completions and cooldowns. | Retry, cancel, weather, combined order and stale reward actions covered in unit tests. Desktop walked Waterfront–Bazaar–Waterfront, collected RM 12 and reloaded. |
| 3 · Driving | Nearby → Jalan China precision stop. Park on the lane, start, drive to the marker and hold still for one second. Score covers distance, alignment, speed and contact. A retry targets the other section. precisionStop.ts and Save2.trials. | Emulated touch car entry, normal driving, score and record after reload. Unit checks cover scoring components. |
| 4 · Daily | Join Daily Kuching walk. Visit two central anchors in either order. Check in directly or stamp, fold a verse or complete a field note there. RM 4 per Malaysia date. daily.ts and Save2.daily. Only the version and date enter the share code. | Malaysia midnight, reload and clock rollback coverage. Desktop walked to the second stop and triggered the payout through Passport. |
| 5 · Progression | Player profile derives three achievements from stamps, paid jobs/requests and precision scores. Each unlocks paint applicable to an owned vehicle. profile.ts uses existing saves. | Earned River teal on the two-stamp route, applied it, reloaded and verified the applied finish. |
| 6 · Garage | Vehicles lists owned vehicles and routes the walker to them. Buy a stopped hired kapcai, pickup or taxi at the existing economy prices. The same vehicle stays in the world, its meter ends and purchase spending enters the wallet. | Six garage and hire browser cases. Positioned purchase fixture verified RM 180 spent once, retained hatch and restored ownership. |
| 7 · Observation | Nearby → Two views of Kuching pairs actual game lighting/weather with a chosen street verse at two distinct landmarks. Save2.photos stores validated observation IDs. RM 5 per new place. | Desktop visited Waterfront and Main Bazaar, reloaded and copied the two captions. Repeated capture paid once. Clipboard contained the places and captions only. |
| 8 · Original prototype | Five-foot-way echoes has original four-tap calls at the Waterfront, Main Bazaar and Carpenter Street. Listen or watch, tap back and score at least 75/100 to earn RM 3 once per place. streetEcho.ts, Sfx.ts and Phone.ts. | Both emulated touch widths collected and replayed the Waterfront echo. Timing unit test passed. |
| 9 · Expansion | A familiar face at dusk opens at the Waterfront from 17:00 to 23:00 game time after helping the visitor. Accept, choose a Main Bazaar observation and meet there for RM 7. Reuses the local encounter transition interface. | Desktop ordinary route passed. On the Huawei, Android touch events and the virtual joystick completed the walk and handoff in 24.17 s. The wallet held RM 15 in total. |

Prototype alternatives were Shutter exchange, matching fictional colour orders across streets, and Riverbank negatives, identifying a viewpoint by its missing foreground. Five-foot-way echoes added a timing skill to revisits. The focused research question was whether one touch control could carry a rhythm challenge. [Rhythm Doctor developer overview](https://rhythmdr.com/)

## Evidence and performance

Physical Huawei STK-L22, Android Chrome, Low, 360 × 700 CSS px, 450 × 875 drawing buffer, Jalan China scenario B with Fort Margherita driving GPS. Per-build p95 in milliseconds: baseline 44.2, Nearby 44.9, encounters 43.4, precision 42.0, daily 41.3, profile 41.5, garage 42.7, observations 41.1, echoes 42.4, final 44.1. Baseline/final worst frames were 87.9/82.2 ms. Every sample exceeds the 33 ms target. One run per build cannot establish a performance change. Prior browser-emulation measurements are a separate series.

Raw handset samples, the touch route receipt and screenshot are in reports/gameplay-03/. Production build, typecheck, 72 targeted unit tests and scoped whitespace check passed. Browser tests are under tests/e2e; final combined run uses test-results/astra03-final-check with K3D_DATA pointing at the checkout's public/data/kuching directory.
