# Kuching gameplay checkpoint · 3 December 2026

Branch `night/city-realism-2`, HEAD `0e807e61ab0daa9e9d020834d8e097f2178094c3`. The incoming working tree already contained all Which Cat? code, tests and reports listed in ASTRA_PROGRESS.md. Keep those edits together. Local implementation only.

## Baseline

Play.ts connects Phone.ts, the existing walking and driving GPS, slow-arrival triggers, vehicle hire/repair, wallet and two-stage jobs in missions.ts. Offers already vary by approach, road distance and pay. Taxi requires a taxi and the first hire costs virtual RM. Save2 migrates V1, restores wallet, vehicles, walker and adventure journal. Ordinary jobs end when reloading. Which Cat? persists choices, receipts, cancellation and completion and validates shared direction IDs. Existing regression suites cover all of these. Previous scenario B mobile-emulated p95 was 47.1 ms with Which Cat? active in the build. Target 33 ms.

## Research and decisions

A Short Hike gives players a visible destination and lets them wander into smaller discoveries along the way. Here, the opening promenade provides a stamp within the first minute. Players choose whether to continue on foot or follow a clue to Padungan. [Developer overview](https://ashorthike.com/)

Euro Truck Simulator 2 tracks first trips and gives players a choice of work. Here, an order with a different tipping rule can change how someone drives the same street. The income already has a use in hire and repairs. [SCS Software](https://eurotrucksimulator2.com/about.php)

Scores are design judgments from 1 to 5. Higher is better except cost, where 1 is cheapest. Priority reflects dependencies and how soon the player can enjoy a complete activity.

|Priority and concept|Fun|Kuching|Replay|Cost|Reuse|Mobile|Share|Expansion|
|---|---:|---:|---:|---:|---:|---:|---:|---:|
|1 Waterfront to Padungan passport|4|5|3|1|5|5|3|5|
|2 Spill-free soup orders|4|4|5|1|5|5|2|4|
|3 Cat detail field notes|4|5|3|2|5|5|4|4|
|4 Folded street verse|4|5|4|2|5|5|5|4|
|5 Lost visitor at the cat column|4|5|3|2|5|5|3|4|
|6 Landmark pairs of the day|3|4|4|2|5|5|4|4|
|7 Passport postcard|3|5|3|2|4|5|5|4|
|8 Main Bazaar parcel relay|4|4|4|3|4|5|3|4|
|9 Landmark-only taxi directions|4|5|4|3|4|5|3|4|
|10 Sunset river lookout|3|5|3|2|4|5|4|3|
|11 Walk both ends of Carpenter Street|3|4|2|1|5|5|2|4|
|12 Rain-shelter errand|4|4|3|3|4|5|2|4|
|13 Night market shopping list|4|5|4|3|4|4|3|4|
|14 Jalan China parallel parking|4|4|4|3|4|4|4|4|
|15 Player-authored sightseeing loops|4|5|5|4|3|4|5|5|

Selected the first four. An activities directory adds a tap to the existing adventure and jobs. Keep their home shortcuts, add a distance-aware passport and explain vehicle costs in context. Derived collection milestones can use saved stamps directly.

## Creative mechanic

Folded street verse gives a familiar route a different ending on replay. Each of the five stamp pages offers two fictional lines. The order of travel and the player's choices determine the final poem. The game stores only validated place and line IDs and lets players copy the finished text. Short circuits can stay downtown. Including a Padungan cat makes a longer outing.

## Implementation log

The first iteration used the existing phone, Save2 and job lifecycle. Screenshots and raw performance samples are in reports/gameplay-02/.

Implemented five stamp pages, two on-site observation questions, derived Explorer and City of Cats titles, walking directions to the current vehicle, and opt-in spill-free laksa orders. Source changes are in src/play/{passport,streetVerse,save2,Play,missions}.ts, src/ui/Phone.ts and src/styles/main.css. The runtime checks stamps only on phone actions. Stamp receipt, tour ledger entry and balance share one Save2 write. Baseline rerun on the local pre-edit production build measured 58.4 ms p95, 34.8 fps (one cold run).

48 targeted unit and route tests passed, including V1 compatibility, pre-passport V2 saves, repeat stamps after reload, field-note retries, off-site and moving claims, existing missions, adventure receipts and challenge links. Typecheck and the production build passed. After-build cold sample was 33.8 ms p95 and 48.7 fps. Both samples used scenario B, Fort Margherita GPS, Edge 390 × 844 touch emulation, Low and CPU ×4. Each exceeds 33 ms. The pair has substantial variability. Raw samples are reports/gameplay-02/perf-{before,after}.json. No physical-device run.

### Play

- Open the phone with T or the phone icon. Kuching Passport lists the stops nearest first. Select the Waterfront and stamp it at spawn, then choose Directions on another page. At the landmark, stop within 25 m (32 m on Main Bazaar) and open the same page. Each stamp pays 2 virtual RM. The river stamp is on the promenade. Drivers can park on Main Bazaar and walk the last stretch.
- At the Cat Column and Great Cat, stamp the page and answer its observation question while nearby. A wrong guess allows another look. Both observations earn the City of Cats title. All five stamps earn Kuching Explorer.
- Vehicles → Walk to my vehicle sets a walking route to the current vehicle. Jobs → Food delivery → Carry a bowl of laksa applies to the offer you select next. The full normal tip depends on keeping the bowl intact after pickup. A collision that counts against the job spills it. Finish for the base fare or give up from the phone. Ordinary delivery and taxi still use their usual rules.
- From any passport page open **Folded street verse**. At a stamped location choose a line. Visit two other stamped locations and choose again to unfold the postcard. Copy the text or begin another draft. Discarding a draft keeps the last completed postcard.

### Integration milestones

- The real-controls Main Bazaar walk first stopped on the named street at 28 m, outside its original 25 m reach. Tuned just that page to 32 m and repeated the walk successfully. The same pass checked a wrong field-note answer, a retry and a saved reward after reload.
- A driver accepted a laksa order and drove both GPS legs from Jalan China, then reloaded with exactly one payment. Independent 360 px and 390 px emulated touch runs stamped the Waterfront, selected laksa and cancelled the job. Existing Which Cat? desktop and touch screenshots were redirected into this assignment's evidence directory.
- A targeted driving setup timed out while moving the walker to a distant stop with the car still at Carpenter Street. Changed the test to move the car first and wait for the destination chunk. The actual GPS route to the Cat Column was active at the time of the setup failure.
- Connected the verse prototype to Passport, Phone, and the existing save write. The 74 targeted unit tests and typecheck pass. Files added for validation include tests/unit/{passport,street-verse}.test.ts and tests/e2e/{laksa,passport,passport-touch}.spec.ts. Browser acceptance and final performance recheck follow below.
- Final desktop acceptance walked from the Waterfront to Main Bazaar using WASD, folded lines at both stops, reloaded, and finished at a positioned Cat Column stop. The clipboard contained the three lines. Starting and discarding another draft kept the postcard. A separate test routed to the current vehicle and validated the driving approaches using positioned arrivals. All five stamps, both cat notes and exactly RM 10 persisted. The two desktop and two emulated-touch passport cases passed. TypeScript, production build and whitespace checks passed.

Evidence includes bazaar-stamp.png, postcard.png, phone-360.png, phone-390.png and which-cat/ under reports/gameplay-02/. Test outputs under test-results/ are disposable. The legacy on-foot and driving GPS, wallet, V1 migration, econ=0 and Which Cat? challenge/replay regressions were exercised across the acceptance runs.

### Final performance and next task

The last two touch runs also exercised folding a line and discarding the draft at both 360 and 390 CSS pixels, followed by selecting and cancelling a laksa order. Both passed. Local production comparison builds remain under test-results/astra02-before and test-results/astra02-after.

On 3 December the final production build measured **67.7 ms p95, 26.0 fps**, against **72.4 ms p95, 20.1 fps** for the pre-assignment build tested immediately afterwards. Final p99 was 220.1 ms against 105.5 ms before, and the longest final frame was 2.31 s. The earlier pair and these cold runs vary substantially. The gameplay systems perform their discovery and verse work on phone interaction. The measurements do not establish a frame-time improvement or meet the 33 ms target. See perf-final.json and perf-baseline-repeat.json.

Next task: play the full Waterfront → Main Bazaar → Carpenter Street postcard route and the longer Padungan route on the reference Huawei. Time the visits, check tap comfort and profile the long frames with identical visual settings. No physical handset result or measured five-to-fifteen-minute creative session is available yet. Dynamic encounters and deterministic daily challenges remain backlog items. The first encounter pair to test is a visitor looking for the Cat Column and a Main Bazaar parcel request.
