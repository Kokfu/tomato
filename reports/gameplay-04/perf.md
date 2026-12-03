# Gameplay 02–04 performance A/B (Claude, 3 December 2026)

**Question:** does the uncommitted Gameplay 02–04 work change frame time?
**Builds:** two production bundles, built from the same `node_modules` into scratch folders:
- **HEAD** `08c2d79`, a clean `git worktree` with no Gameplay 02–04 (`index-DWqRu9gk.js`).
- **WT**, the current working tree with Gameplay 02–04 and the review fixes (`index-Ul7yqm7k.js`).

Runs were interleaved. No game, renderer or tool source was changed.

## Verdict
**No measurable change.**
- **Desktop:** HEAD and WT are identical on every metric, within run-to-run spread.
- **Phone:** the mean frame time is the same (+0.04 ms, 95% CI −0.08 to +0.15).
  - The phone p95 point estimate is +1.1 ms (median of pair differences +1.45). Its 95% CI is −0.3 to +2.5 ms, and the pair differences ran from −2.5 to +3.9 ms.
  - So the data neither shows a regression nor rules out a p95 cost of up to about 2.5 ms.
  - The gameplay code's own per-frame time (`play`) is 0.13 → 0.14 ms on the phone, 0.01 ms on desktop.
- Both builds remain far over the 33 ms phone target (p95 ≈ 45 ms). Gameplay 04 neither causes nor fixes that.

## Desktop: scenario B, Low, 1920 × 1080, Edge (ANGLE D3D11, Intel UHD)
This is Astra's baseline setup, `tools/dev/drive-bench.ts --scenarios=B --quality=low --runs=3`. Each invocation is one page: a cold run then 2 warm runs. The order was HEAD, WT, HEAD, WT, HEAD, WT, with 9 runs per build.

| Build | p95 ms (9 runs) | mean ms | p99 ms median | `play` ms/frame | render ms/frame median | other attributed JS ms/frame median |
|---|---|---|---|---|---|---|
| HEAD | 16.9 (all 9) | 16.67–16.69 | 17.0 | 0.01–0.02 | 2.64 (2.39–2.96) | 0.51 (0.44–0.70) |
| WT | 16.9 (all 9) | 16.67–16.69 | 17.0 | 0.01–0.02 | 2.64 (2.41–3.11) | 0.47 (0.44–0.68) |

The desktop is vsync-locked at 60 Hz, so p95 cannot move unless a frame misses vsync; no frame did, on either build. Astra's pre-Gameplay-04 baseline (17.0 / 16.9 / 18.3) agrees. Shader programs: 72 / 72 on both builds; no compiles after ready.

### Gameplay probe (phone open, job active): desktop, Low, 1920 × 1080
This scenario is not covered by scenario B. The probe script is `probe-g.mts.txt`. Each run opens a fresh page, then sits in the parked car at the start through four 20 s phases. Main-thread time is per frame, from CDP `Performance.getMetrics`. Runs were interleaved HEAD/WT ×3. Values are the median [range].

| Phase | HEAD frame p95 | WT frame p95 | HEAD main-thread ms/frame | WT main-thread ms/frame |
|---|---|---|---|---|
| car (phone closed; control) | 16.8 | 16.8 | 3.41 [2.90–3.54] | 3.55 [3.55–3.78] |
| phone open on home | 16.8 | 16.8 | 3.56 [3.53–4.17] | 3.72 [3.60–3.87] |
| delivery job + phone home | 16.8 | 16.8 | 3.73 [3.55–3.89] | 3.76 [3.68–4.02] |
| job, phone closed | 16.8 | 16.8 | 2.69 [2.65–3.01] | 2.86 [2.74–3.06] |

- **Phone DOM:** WT's home has 47 nodes (57 with a job) against 28 (38) on HEAD. Layout and style time is ≤ 0.02 ms per frame on both builds.
- **Difference:** WT's main-thread time is 0.02–0.16 ms higher in every phase. That includes the phone-closed control, where Gameplay 04 draws nothing, and the gap stays inside the ranges.
- **Phone-open increment over the control:** +0.15 ms on HEAD, +0.17 ms on WT.

## Phone: physical Huawei STK-L22 (Mali-G51, Android Chrome)
- **Setup:** `tools/dev/phone-bench.sh` over adb/CDP, Astra's Gameplay 03 setup. Scenario B, cold page per run, Low, 360 × 700 CSS px, 450 × 875 buffer, Fort Margherita GPS, `time=day&rain=off`, adaptation off.
- **Cool-down gate:** before each page, battery ≤ 36 °C and big-core CPU ≤ 42 °C.
- **Pairs:** 10. In pairs 1–3 and 7–8 HEAD ran first; in pairs 4–6 and 9–10 WT ran first. This balances the order effect: the shell temperature crept from 29 to 36 °C over the series.

| Pair | Order | HEAD p95 | WT p95 | HEAD mean | WT mean | HEAD % frames > 40 ms | WT % frames > 40 ms |
|---|---|---|---|---|---|---|---|
| 1 | H→W | 45.3 | 46.2 | 29.93 | 30.08 | 8.2 | 9.2 |
| 2 | H→W | 44.1 | 46.3 | 29.78 | 29.95 | 8.4 | 9.3 |
| 3 | H→W | 45.2 | 44.5 | 29.81 | 29.88 | 8.1 | 8.1 |
| 4 | W→H | 43.1 | 47.0 | 29.90 | 30.15 | 7.5 | 10.5 |
| 5 | W→H | 46.4 | 46.3 | 30.18 | 30.02 | 8.6 | 10.0 |
| 6 | W→H | 43.6 | 46.1 | 29.79 | 29.92 | 7.9 | 8.7 |
| 7 | H→W | 44.6 | 44.4 | 30.00 | 30.00 | 9.2 | 8.8 |
| 8 | H→W | 44.8 | 42.3 | 30.01 | 29.71 | 8.5 | 7.2 |
| 9 | W→H | 45.1 | 47.1 | 30.05 | 30.10 | 8.2 | 9.5 |
| 10 | W→H | 42.0 | 45.0 | 29.79 | 29.79 | 7.2 | 9.0 |
| **Median** | | **44.70** | **46.15** | **29.91** | **29.98** | **8.2** | **9.1** |

**Paired differences, WT − HEAD (mean, 95% CI t-interval, n = 10):**

| Metric | Mean difference | 95% CI | WT higher in |
|---|---|---|---|
| p95 | +1.10 ms | −0.31 to +2.51 | 6 of 10 pairs |
| Mean frame time | +0.04 ms | −0.08 to +0.15 | 6 of 10 |
| Frames > 40 ms | +0.85 percentage points | −0.01 to +1.71 | 7 of 10 |

**Other metrics:**
- p99 median: 57.9 HEAD, 56.6 WT.
- Render submission: 8.97 / 8.96 ms per frame.
- `play`: 0.13 / 0.14 ms per frame.

**Reading this:**
- This phone presents frames at vsync steps (16.7 / 33.3 / 50 ms), and the median frame is 30 ms on both builds. p95 ≈ 45 ms is therefore a measure of how often a frame takes the 50 ms step, and it swings a few ms from run to run.
- The direction leans slightly against WT. However, the interval includes zero, the mean frame time is unchanged, and the measured per-frame gameplay JS is 0.01 ms. This is not an established regression.
- Resolving a ~1 ms p95 question on this phone would need more pairs, or the layer probe's per-frame mean.

## Files
- `desktop-ab.json`: 18 drive-bench results with per-frame intervals.
- `desktop-gameplay-ab.json`: the probe phases.
- `phone-ab.json`: 20 phone runs with per-frame intervals, thermals and device metadata.
- `probe-g.mts.txt`: the gameplay probe script.
- `desktop-before.json`: Astra's earlier baseline, unchanged.
