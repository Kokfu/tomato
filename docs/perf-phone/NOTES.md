# Phone speed: back to the 33 ms budget on the Huawei STK-L22

Branch `claude/phone-speed-eb34fb`, cut from `night/city-realism-2` @ `881a412`. Phone: Huawei STK-L22 (Mali-G51,
Chrome 158) over adb, Low preset, 360×700 CSS px, 450×875 buffer at full Low resolution. Measured 2026-12-03/04.

## Method

- Production builds of every commit (`npx vite build` in a detached worktree), outside the repo in
  `C:/Kuching3D-night-builds/ps-<commit>`.
- `tools/dev/phone-ab.sh` (new): balanced series, one cold page per run, the order of the builds reversed every other
  round (the phone warms over a series), `time=day&rain=off` pinned, battery gate 36 °C, big-core gate 42 °C (45 °C for
  the bisect). Drive bench scenarios A (standing in Jalan China), C (old-town block loop), E (central loop), F (trunk
  road). `tools/dev/phone-ab-summary.mjs` prints p95, mean frame, median, render JS, calls, triangles, scale.
- Small changes are judged on the **mean frame time** (p95 moves in vsync steps of 16.7 ms on this phone).

## Result

The budget is met on the phone with adaptation on: p95 A 27.4, C 23.1, E 21.7, F 20.7 ms (head: 35.1, 34.3, 30.1,
29.5). One change needs the owner's OK: on Low the five round HUD buttons lose their backdrop blur (2d, screenshots
in `hud-blur-before-after.jpg`). It is most of the gain: without it (`?blur=1`) the old town stays over budget even at
the 0.75 floor (A ~35 ms p95, measured with 2a + 2b at 0.75 in the scale series). Everything else keeps the picture.
**Owner decision (2026-12-04): keep it** — no HUD blur on Low; the adaptive floor stays at 0.75. (The declined
alternative was a 0.65 floor, which met the budget in A and C before 2d: 32.9 / 32.0.)

## Step 1: baseline at `881a412` against P3 (`8a5f18a`), adaptation ON (`--adapt --settle=60`), 3 rounds

| p95 ms (runs) | A | C | E | F |
|---|---|---|---|---|
| P3 `8a5f18a` today | 34.2 (34.2 34.0 34.4) | 32.6 (32.6 32.6 33.0) | 29.9 (29.7 29.9 30.4) | 29.3 (29.2 29.3 29.3) |
| head `881a412` | **35.4** (35.4 35.1 35.4) | **34.1** (34.1 34.1 34.6) | 30.2 (29.9 30.2 30.6) | 29.2 (30.3 29.1 29.2) |
| mean frame ms, P3 → head | 23.74 → 25.00 | 22.21 → 23.46 | 19.69 → 20.01 | 19.68 → 19.98 |
| scale settled | 0.75 both | 0.75 both | 0.75–0.95 | 0.8–1 |

- E and F are within budget on both builds. The old town (A, C) is over on head by 2.4 and 1.1 ms, and sits at the
  scale floor (0.75) in both builds, so adaptation has nothing left to give there.
- P3 itself measures 34.2 ms in A today (33.3 on 2026-11-28): the same build, about one more percent of frames past
  33 ms. Today's phone (charging, 29–36 °C shell) is a little slower than the P3 night's.

### What p95 means here

At the floor, frames are one vsync (16.7 ms) or two (33.3 ms ± a few ms of jitter); three or more are under 1.5 %.
p95 is decided by how many frames take two vsyncs:

| A at the floor | 1 vsync | 2 vsyncs | 3+ | frames > 33.0 ms |
|---|---|---|---|---|
| P3 | 61–63 % | 37–39 % | 0–0.2 % | 8.6–8.8 % |
| head | 50–54 % | 46–50 % | 0.3–0.8 % | 13.8–16.2 % |

About a quarter of the two-vsync frames measure over 33.0 ms. For p95 ≤ 33.0 in A, two-vsync frames have to fall
under about 22 %: roughly 3 ms of mean frame below P3 today.

## Step 1b: where the time was added (adaptation off, full Low resolution, A and C, 2 balanced rounds)

| Build | A mean ms | C mean ms | A p95 | C p95 | change of A mean |
|---|---|---|---|---|---|
| P3 `8a5f18a` | 28.99 | 26.15 | 39.5 | 37.8 | |
| night-3 merge `7a984af` | 28.74 | 25.71 | 39.9 | 37.4 | −0.25 |
| merge-all `55f8e57` (S2, S3, roundabouts) | 28.86 | 25.71 | 39.6 | 37.7 | +0.1 |
| haze fix 3 `0e807e6` (R1 heights, R2 canopy, R3, haze) | **30.49** | **26.99** | 43.5 | 39.3 | **+1.6** |
| realmap `08c2d79` | 30.49 | 26.99 | 43.2 | 39.6 | 0 |
| head `881a412` (Gameplay 02–04) | 30.35 | 26.95 | 44.0 | 39.1 | −0.1 |
| head `?skyhaze=off` | 29.37 | 26.53 | 40.0 | 38.8 | −1.0 |

`6852418` (the realism merge before the haze fixes) was not re-run: it is the known +37 % build that `0e807e6` fixed.
The regression in the old town arrives in one step, the realism line (`0e807e6`: R1 heights, R2 canopy, R3 and the
haze). `?skyhaze=off` gives back 1.0 of its 1.6 ms in A and the haze fix below 1.15, so most of it is the haze's
per-vertex sky colour; the rest of that step is too small to split at this noise level. Realmap, Gameplay 02–04 and
the map growth cost nothing measurable.

## Step 2: what was changed, and what each change measured

### 2a. Haze: tone-mapped once a frame on the CPU, one packed varying (`atmosphere.ts`) — picture unchanged

The realism haze (R1) computed its sky colour per vertex and then ran the whole tone mapper (AgX with the project's
punch, 3×3 matrices, sigmoid polynomial) per vertex as well, and passed three varyings. Now the six haze parts are
tone-mapped and sRGB-encoded in JavaScript once a frame (`updateFogOutputs`, exact ports of three.js's AgX / Neutral and
the `kPunch` patch); the vertex shader only mixes the mapped parts, and one `mediump vec4` varying carries colour and
depth. Which form a program needs (canvas path with tone mapping, or a render target) is tracked per render
(`trackFogPath`). Unit test pins the JS tone mapping to the GPU's bytes (±1/255); river view max difference 3/255, the
rest identical at Low, Medium and High. `?fogcpu=0` / `?fogpack=0` restore the old shader (bench A/B).

| adaptation off, full resolution | A mean ms | C mean ms |
|---|---|---|
| head `881a412` | 30.35 | 26.95 |
| + haze parts mapped on the CPU (`fog`) | 29.54 | 26.67 |
| + one packed varying (`pack`) | 29.20 | 26.46 |

### 2b. Packed vertex formats (`Materials.ts` GeoBuf, `V5Scene.ts`) — picture unchanged

Building and V5 meshes keep normals as signed bytes and colours as 16-bit fractions (normalised attributes; 44 → 29
bytes a vertex in the V5 section). Normals move by < 0.5°, colours by < 1/65535 (unit tests); 98 % of pixels identical,
the rest ≤ 1 LSB. `?v5pack=0`, `?geopack=0` restore floats.

| adaptation off, full res, 3 balanced rounds | A mean ms | C mean ms |
|---|---|---|
| neither | 29.24 | 26.39 |
| V5 only | 28.87 | 26.20 |
| V5 + buildings | 28.87 | 26.09 |

With 2a and 2b the old town is back at P3's speed (A 28.9 vs 29.0) — but P3 itself is over budget at the scale floor.

### 2c. Tried and left off: cutting the V5 section into 60 m cells (`?v5tile=60`)

On the phone at the floor ~19 of A's 25 ms did not scale with pixels (render scale series below), so frustum culling of
the old town by ground cells was tried: 216k → 156k triangles drawn in Jalan China, picture identical, +21 draw calls.
Frame time unchanged (A 24.21 vs 24.24 ms at 0.75; 40 m cells slower). Kept as an opt-in flag, off by default.

### 2d. The real limit: Chrome's GPU process, and the frosted HUD buttons (`GraphicsSettings.ts applyHudBlur`)

A Chrome trace of A on the phone (`drive-bench --trace`, scale 0.75): the GPU process's main thread is busy 93 % of
the time (renderer main thread 70 %). Of that, 43 % is `SkiaOutputSurfaceImplOnGpu::FinishPaintRenderPass` — the
compositor drawing the page, about 10 ms a frame — and about a third is decoding the WebGL frame's commands. The compositor's
work comes from `backdrop-filter: blur(8px)` on the five round HUD buttons (`.icon-btn`): every frame, each one
blurs the moving 3D view under it in its own render pass.

(The other HUD panels — location, minimap, money, minimap zoom buttons — already draw without blur in the production
build: the CSS minifier keeps only the `-webkit-backdrop-filter` line where a rule has both forms, and Chrome ignores
it. So they never paid this cost, and the buttons without blur now match them.)

| scale 0.75, adaptation off, 2 balanced rounds | A p95 | A mean | C p95 | C mean |
|---|---|---|---|---|
| with the blur | 35.0 | 24.24 | 33.4 | 22.83 |
| `?blur=0` | **21.9** | **16.87** | **22.1** | **16.97** |

On the Low preset the HUD now has no backdrop blur (`html.noblur`, set by `applyHudBlur` at start and on preset change;
`?blur=1` keeps the blur on Low, `?blur=0` removes it on every preset). Medium and High are unchanged.
**Visible change, accepted by the owner 2026-12-04:** the five buttons lose their frosting; their fill goes from 72 % to 86 % opaque on
Low so that what shows through stays about as quiet (a plain blend, no extra cost) —
`docs/perf-phone/hud-blur-before-after.jpg` (with blur, without; then the button column at full phone resolution, with, without).

### Render scale floor (for the record; not needed now)

Before 2d, A only reached the budget at a render scale of 0.65 (adaptation off, 2 balanced rounds, fix = 2a + 2b):

| A / C | scale 0.75 | 0.7 | 0.65 | head at 0.75 |
|---|---|---|---|---|
| p95 ms | 35.5 / 33.5 | 34.2 / 32.7 | 32.9 / 32.0 | 35.3 / 34.8 |
| mean ms | 24.39 / 22.78 | 23.70 / 22.30 | 23.04 / 21.83 | 25.16 / 23.50 |

The floor stays at 0.75.

### 2e. Adaptive quality counts two-vsync frames (`AdaptiveQuality.ts`)

With 2d, adaptation (unchanged P3 controller) took every scenario back to full resolution — and A came out at p95
36.6 ms with a mean of only 21.1 ms: 28 % of its frames took two vsyncs, but the controller only looks at the window
mean (over budget above 22.5 ms, P3's calibration for compositor-bound frames).

| adaptation on, 2 balanced rounds (p95 / mean ms, scale) | A | C | E | F |
|---|---|---|---|---|
| head `881a412` | 35.2 / 25.06, 0.75 | 34.4 / 23.42, 0.75 | 30.0 / 19.76, 0.9 | 29.5 / 19.85, 0.85–0.95 |
| 2a–2d, P3 controller | 36.6 / 21.05, 1 | **32.9** / 18.74, 1 | **21.8** / 16.89, 1 | **20.6** / 16.74, 1 |

So a window now also counts as over budget when more than 10 % of its frames are longer than 25 ms (two vsyncs or
more), and has headroom only when under 5 % are (and the mean is under 18.5 ms, as before). About a third of
two-vsync frames measure over 33 ms, so p95 ≤ 33 needs fewer than ~15 % of them. Floor (0.75), steps and the crowd
step are unchanged. Unit test: the phone's A pattern (28 % two-vsync frames at full resolution, none at 0.75) settles
at 0.8 with no oscillation over 10 minutes.

## Final before/after on the phone

### Adaptation off, full Low resolution (2 balanced rounds; p95 ms, mean ms in brackets)

| | A | C | E | F |
|---|---|---|---|---|
| head `881a412` | 43.8 (30.53) | 39.1 (27.03) | 32.4 (21.88) | 30.1 (20.56) |
| final, blur kept (`?blur=1`) | 39.6 (28.78) | 38.2 (26.21) | 32.1 (21.60) | 29.9 (20.33) |
| **final** | **36.1** (21.03) | **33.0** (18.74) | **21.8** (16.89) | **20.7** (16.75) |

Render JS on the phone, head → final: A 9.65 → 7.89, C 8.33 → 7.25 ms. Draw calls and triangles unchanged.

### Adaptation on (`--adapt --settle=60`)

2 balanced rounds, final = everything above (build of `196ee3c`); p95 ms, mean ms in brackets, settled render scale:

| | A | C | E | F |
|---|---|---|---|---|
| P3 `8a5f18a` (Step 1, 3 rounds) | 34.2 (23.74), 0.75 | 32.6 (22.21), 0.75 | 29.9 (19.69), 0.75–0.95 | 29.3 (19.68), 0.8–1 |
| head `881a412` | 35.1 (25.09), 0.75 | 34.3 (23.36), 0.75 | 30.1 (19.71), 0.85–0.95 | 29.5 (19.82), 0.95 |
| **final** | **27.4** (17.48), 0.8 | **23.1** (17.21), 0.9–0.95 | **21.7** (16.88), 1 | **20.7** (16.75), 1 |

Frames at two vsyncs in A: head 47–48 %, final 5–6 % (over 33.0 ms: 15 % → 2–3 %). E and F now run at full resolution
the whole way; A settles at 0.8 (was at the 0.75 floor with the crowd step taken). Adaptation changes per scenario:
A 4 (the descent), C 5–6 (one step up undone, then backed off), E 3–6 (short dips while chunks stream), F 0.

(The adaptation-off "final" build above is `a8e3ca8` without the 86 % button fill and the controller change; neither
matters with adaptation off.)

## Desktop and High: no regression

Desktop (this PC: Edge, Intel UHD integrated GPU, 1920×1080), head vs final, order head / final / final / head, A and C cold + warm:

| | mean frame ms (8 values each) | draw calls | triangles |
|---|---|---|---|
| High, head | 55.7 | 774–964 | 2.40–2.90 M |
| High, final | 56.3 (noise ±6) | same | same |
| Low, head | 16.9 (vsync) | 147–193 | 0.56–0.61 M |
| Low, final | 16.75 (vsync) | same | same |

Render JS reads +0.6 ms on desktop Low in the final build; on the phone it is 0.6 ms *lower* (8.0 vs 8.6 ms in A), so
this is the desktop GPU's back-pressure showing in the timing, not more work. Pictures at Low, Medium and High: see 2a,
2b (identical within 3/255; High differs only by its AO noise, as between two runs of the same build).
