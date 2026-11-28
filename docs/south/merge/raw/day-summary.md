| Build | Scene | Runs | Median ms | p95 ms (each run) | Worst ms (each run) | >100 ms (each run) | Frames over 100 ms by cause |
|---|---|---|---|---|---|---|---|
| p3 | A | 3 | 22 | **32.6** (33.1, 32.6, 32.3) | 36.5 (37.1, 36.5, 36.2) | 0, 0, 0 | – |
| p3 | C | 3 | 19.8 | **31.6** (31.5, 31.7, 31.6) | 101.9 (92.9, 101.9, 104.6) | 0, 1, 1 | unknown 2 |
| p3 | E | 3 | 17.8 | **29.9** (28.8, 30.1, 29.9) | 85.7 (85.7, 85.2, 101.1) | 0, 0, 1 | unknown 1 |
| p3 | F | 3 | 17.8 | **30.3** (30.3, 30.3, 30.1) | 65.9 (69, 65.9, 56.7) | 0, 0, 0 | – |
| merge | A | 3 | 22.7 | **33** (33, 32.8, 34.1) | 38.2 (44.2, 35.9, 38.2) | 0, 0, 0 | – |
| merge | C | 3 | 20.1 | **32.4** (32, 32.4, 32.5) | 98.3 (98.3, 159.3, 74.9) | 0, 2, 0 | unknown 2 |
| merge | E | 3 | 18 | **30** (30.6, 30, 29.9) | 99.3 (107.8, 86.7, 99.3) | 1, 0, 0 | unknown 1 |
| merge | F | 3 | 17.9 | **30.2** (30.1, 30.3, 30.2) | 59.2 (68.4, 56.4, 59.2) | 0, 0, 0 | – |

Slow frames (> 100 ms):
  p3 C phone-base-res1-2.json: 101.9 ms unknown (no --gl-calls)
  p3 C phone-base-res1-3.json: 104.6 ms unknown (no --gl-calls)
  p3 E phone-base-res1-3.json: 101.1 ms unknown (no --gl-calls)
  merge C phone-res1-2.json: 159.3 ms unknown (no --gl-calls)
  merge C phone-res1-2.json: 106.8 ms unknown (no --gl-calls)
  merge E phone-res1-1.json: 107.8 ms unknown (no --gl-calls)
