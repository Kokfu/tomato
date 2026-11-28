# N3-M3 notes: night and rain done properly

Built by Claude Opus 5.5 on `night/n3-m3-night-rain` (from night 2's end, `1ce6b8e`), in parallel with the economy (E0) and N3-M2,
before N3-M0 to N3-M2 exist. Base: `C:/Kuching3D-night-builds/n2-m3-final` (the code and data of `eb521e8`; only the build
stamp differs). Candidate: `C:/Kuching3D-night-builds/n3-m3`. Flag `nightlight` (`?nightlight=0` = night 2).

**What a player sees**
- **Light falls on things at night:** walls, shopfronts, pillars, trees, vehicles, walkers and the player are lit by the nearest
  lamps, lit shops and festoon strings and by headlights (the player's car first). Shops light their five-foot way and the kerb.
  Main Bazaar's lane is no longer black; India Street's paving is lit by its shops.
- **Rain stops under roofs:** no streaks and dry ground under arcades, five-foot ways, awnings, the India Street canopy, bridges.
- **Wet ground:** one wet look for the Jalan China section and the city (the hard diagonal seam is gone); hard terrain such as
  Satok's forecourt shines wet too; at night a warm tint from lit signs, and on Medium/High a streak under each near light. The
  phone (Low) gets the tint only: no streaks, no rings, no reflection of any kind.
- **Fixed:** the river black on High (the water had no normals for the ambient-occlusion pass; any weather, rain only got it
  noticed); beige lamp pools and a glowing headlight block in daytime rain (their light now follows the darkness of the hour,
  not rain's "lamps on"); Openg's beige wash at night (pools dimmer, sodium-orange, fading into the haze); soft headlight patch.

**How (all behind `nightlight`)**
- `src/world/nightRain.ts` (new): flag, light uniforms and their Lambert term (`litAtNight`), roof-mask sampling (`nrCover`, 4
  texels blended), shared wet-ground GLSL, `fadeInHaze`. `src/world/NightLights.ts` (new): fixed lights gathered twice a second
  from chunk meshes (`userData.lights`); the best 6 (Low 3) by distance from a point 10 m ahead, plus 2 headlight slots (Low 1);
  a light fades to 0 before it loses its slot, so nothing pops (unit-tested).
- `src/world/RoofMask.ts` (new): a 256 px / 96 m (Low 128 px / 72 m) depth pass from above with ground, trees, wires, lamps,
  traffic, people and sky left out; drawn only while wet, after a fifth of its width of camera movement or every 4 s; its 3
  programs are compiled behind the loading screen.
- Sources: lamps where their pool is built (`StreetFurniture`, `Dressing`), one light per shop unit of every shophouse-row
  frontage (`BuildingBuilder`, one in four closed). Lit materials: city and section materials, traffic and walkers, the
  player's car and character. Also `Rain.ts`, `WaterBuilder.ts`, `WorldManager.ts`, `main.ts`.
- Tools: `shots.ts` `car` views, `load-probe.ts --port`, `playwright.config.ts` reads `PUBLIC_PORT`, `n3-night-rain-views.json`
  (28 frozen views). Tests: `n3-m3-nightlight.test.ts` (7), `n3-night-rain.spec.ts` (2), `m6-daynight.spec.ts`, `flags.test.ts`.

**Checks** (this folder: `bench-*.txt`, compact `perf.json`, `bench-summary.md`; raw bench JSON in `C:/Kuching3D-night-builds/n3-m3-bench`)
- Unit 339/339. e2e on the final code 10/10 (n3-night-rain, m6-daynight, shader-prep, m6-life; the first two 8/8 repeated);
  before the review fixes driving, m6-life, gameplay, landmarks, district, signals, m7-play 36/36, phone touch-lowprep and
  m7-play-touch 2/2. A subagent review found no compile or cache-key fault; fixed from it: a camera over 60 m up dried the whole
  mask, traffic headlights and fast-approached lamps could pop, the mask's exclusion set leaked, the light choice lagged a frame.

| Budget (vs base) | Base | N3-M3 | Delta / limit |
|---|---|---|---|
| Phone cold p95 A / C / E, day, median of 3 alternating pairs | 44.3 / 40.6 / 30.1 ms | 33.6 / 30.8 / 30.5 ms | -24 / -24 / +1 % / +15 % |
| Same build `?nightlight=0` vs on, 21:00 in rain, 3 pairs | 18.9 / 18.4 / 17.9 ms | 17.7 / 18.7 / 18.1 ms | -6 / +2 / +1 %; render +0.5 ms a frame |
| Phone cold p95 at 21:00 in rain vs base, 2 pairs (noisy) | 25.0 / 35.5 / 32.7 ms | 18.6 / 27.0 / 25.9 ms | -25 / -24 / -21 % |
| Late compiles; frames over 200 ms | 3 per set (Main Bazaar, pre-existing); in both | the same compile; in both | no new stall |
| Start-up to ready, median of 3 alternating | 4786 ms | 4812 ms | +0.5 % / +20 % |
| Desktop fps, Medium, the 28 night/rain views | median 60, lowest minimum 59.1 | median 60, lowest minimum 56.2 | >= 50 |
| Draw calls (bench max), chunk triangles, downloads, data | 177 | 176; nothing added to chunk meshes; 0; unchanged | |

- **Noise:** other sessions benched (one on a real phone) and ran e2e throughout; the same build ranged 17.9-52.3 ms p95. In the
  slow on/off pair every bucket (physics, camera, minimap, render) doubled together, so the on/off medians are the cleaner
  measure. By day the new code is idle (empty light slots, mask off).
- The day pairs, the first night pair and load-probe ran on the build before two late changes (a Low-preset mask resize fix and
  wet terrain); the on/off pairs and the second night pair had the resize fix; the N3-M3 shots are of the final build.

**Known issues**
- **Done when: half met.** Night set 4.0 (base 3.5), rain set **3.9** (base 3.3): Satok's empty forecourt (N3-M2's place) and
  view 13, whose camera sees trees rather than the river, stay at 3.5. Phone budget held. Status PARTIAL.
- Only the nearest 6 lights (Low 3) light walls; far lamps keep only their pool. No shadows; shop light passes through the
  arcade ceiling; a lamp beside a facade can leave a bright patch high on it (view 05).
- The mask reaches 48 m (Low 36 m): a five-foot way farther away looks wet. Each redraw is a depth pass of the near scene.
- Phone, night, rain: Openg's pools still stand out on the darkened wet road. The job beacon (`src/play`, not this lane) is not
  left out of the mask: a small dry disc under it in rain.
- Looking round at India Street's north end compiles one shadow depth program late, in night 2 too: a start-up warm-up gap.
- Vite's watcher ignores `**/.claude/**`: a worktree there serves stale modules until Vite restarts.

**Cut:** lamp shadows, wet walls, splashes, lightning, light from far lamps on walls, arcade occlusion of shop light.
