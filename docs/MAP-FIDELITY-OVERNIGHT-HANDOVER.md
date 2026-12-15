# Waterfront to airport: overnight handover

The changes live in the isolated fix/map-fidelity-night-20261216 branch. The main worktree, live website and normal save origin are not modified by these patches. Launch an isolated preview from this checkout: npm.cmd run preview -- --host 127.0.0.1 --port 41744 --strictPort. Open http://127.0.0.1:41744/ on Windows. Do not bind it to the LAN. This is a running game, not a new public link or a real-world navigation app.

## Review route

| What to try | What the evidence actually covers |
|---|---|
| Waterfront, turn toward DUN | Updated opening guidance and trees. The supported walking destination is the dry north bridge landing, not the Assembly interior. Tested the final 83 m in Edge. |
| Gambier to India Street | Select India Street on the full map. The GPS path through Lorong Sempit is about 97 m from the Gambier approach, down from about 502 m; the entire passage was walked in-game. Vehicle routing through the lane remains blocked. |
| Chinatown gate, Jalan Padungan | Two repaired one-way graph links. Both directions were driven through the correct arch in controlled Edge tests; no target-to-target full-city trip or complete legal-turn survey. |
| The Spring | Full map > The Spring > Walk to footpath. The outdoor mapped approach replaces the blocked centroid connector. Final 35 m walked in-game; no claim of an indoor entrance or accessible walking route. |
| Vivacity | The authored mall frontage retains the drop-off roof; three palms clipping it are gone. Four paired Low/Medium static Edge comparisons. No new map destination or verified last-hop route; the raw centre pin still must not be routed to. |
| Farley Mall 6th Mile, AEON Kuching Central, Sheraton | Exact sites exist; bespoke exteriors and safe routable arrival points are not delivered. Public reference shortlist and asset notes in [corridor follow-up](MAP-FIDELITY-CORRIDOR-FOLLOWUP.md). |

Separate [checkpoint 01](MAP-FIDELITY-NIGHT.md), [checkpoint 02](MAP-FIDELITY-CORRIDOR-FOLLOWUP.md) and [checkpoint 04](MAP-FIDELITY-GATE-AND-VIVA.md) detail source provenance and measurements. Where tests start near the venue they prove the tested segment only, not a continuous drive from the Waterfront. Avoid copying proprietary photographs, map assets, or logos into the game. Physical phone, measured frame rate, and a continuous Waterfront-to-airport playthrough remain open.

## Airport and Wisma Elica

- Airport: on foot, open M > Landmarks > Kuching Airport · Arrivals > Walk to Arrivals. This is the same ground-level kerb used by Phone > Jobs > More work > Airport. The 9.61 km route is a graph result. Only a dry position within 3 m on the Arrivals level counts for either walking entry point; the upper Departures deck is not arrival. The new map shortcut is walking-only and clears on boarding. It does not create an airport activity, a new driving route or a doorway. [Government terminal levels](https://premierdept.sarawak.gov.my/web/subpage/news_view/22720/UKAS), [OSM Arrivals road](https://www.openstreetmap.org/way/233113972), [OSM Departures deck](https://www.openstreetmap.org/way/842851036).
- Wisma Elica / voco Kuching: approach from Lorong Lapangan Terbang 1 opposite RH Plaza. The exact north face of building 234063601 now has five grouped crests of pale fins, a glazed upper front and a shaded stone podium. Other faces, footprint, roof, terrain and collision are unchanged. Source geometry adds 364 near triangles at Medium / 136 at Low, no added mesh batches or distant geometry. This is an architectural interpretation, not a surveyed reproduction, lobby or branded sign. [Architect's dated facade reference](https://www.cosentino.com/en-my/blog/a-facade-built-to-last-the-making-of-voco-kuching-by-ihg/) and [IHG opening](https://www.ihgplc.com/en/news-and-media/news-releases/2026/selamat-datang-from-kuching-ihg-debuts-voco-hotels-in-malaysia).

## Next prioritized work

1. Add a sourced Vivacity entrance-side navigation target. The new visual clearance does not fix its centroid-wall route.
2. Match Farley's 6th Mile corner and AEON Central's west frontage with original roadside exterior geometry. Use developer viewpoints for comparison, not public navigation stops. Do not turn procedural floor counts into claims about real retail storeys.
3. Improve Sheraton's recognizable curved tower and canopy; then test end-to-end driving and physical phone performance across this route, including parking and separate walking approaches.

## Verification, 16 Dec MYT

Runtime checkpoint 4678eccb, production bundle index-CKVKqhzM.js. TypeScript, 978 unit checks and both production Edge tests passed. First visit: 109 paths, about 2.70 MB app plus 1.15 MB map data in gzip estimates. These figures are transfer measurements, not GPU performance.

Independent Edge: Airport M shortcut and Phone flow produce the same 9,613.492 m route with zero endpoint offset. Both completed the final ~143 m with actual character input, no water or model collision, and arrived only on the ground level. The original Phone path incorrectly said Arrived from the upper deck; both now show the ground-level cue there. The shortcut's 390 px emulated-touch layout, real car boarding/exit, eight request-cancellation cases, and geometry opt-out passed. No real handset test.

Independent same-angle dry daylight Wisma Elica comparison: four viewpoints each at Low and Medium, baseline and candidate camera poses matched, no browser errors or major clipping in those views. Game before/after and QA logs are retained in test-results/wisma-night06. These art shots do not certify signage, physical door access, landscaping, or performance through the entire corridor.
