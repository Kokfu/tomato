| Build | Scene | Runs | Median ms | p95 ms (each run) | Worst ms (each run) | >100 ms (each run) | Frames over 100 ms by cause |
|---|---|---|---|---|---|---|---|
| off | A | 1 | 22.4 | **32.7** (32.7) | 37.7 (37.7) | 0 | – |
| off | C | 1 | 20.6 | **32.1** (32.1) | 111.1 (111.1) | 1 | unknown 1 |
| off | E | 1 | 18.6 | **30.9** (30.9) | 107.8 (107.8) | 1 | unknown 1 |
| off | F | 1 | 18.5 | **30.6** (30.6) | 66 (66) | 0 | – |
| on | A | 1 | 27.5 | **36.8** (36.8) | 47 (47) | 0 | – |
| on | C | 1 | 25.1 | **35.8** (35.8) | 77.8 (77.8) | 0 | – |
| on | E | 1 | 20.8 | **33.2** (33.2) | 105.8 (105.8) | 1 | unknown 1 |
| on | F | 1 | 21.5 | **33** (33) | 67.6 (67.6) | 0 | – |

Slow frames (> 100 ms):
  off C phone-base-res1-1.json: 111.1 ms unknown (no --gl-calls)
  off E phone-base-res1-1.json: 107.8 ms unknown (no --gl-calls)
  on E phone-res1-1.json: 105.8 ms unknown (no --gl-calls)
