# Route E phone A/B, compact tree meshes (dist-compact)

Device K7ENW19708002130 (Mali-G51, Low, pixelRatio 1.25), time=day, rain=off, SCEN=E RES=1 COOL=36. Order: on-1, off-1, off-2, on-2, on-3, off-3. "on" = leaves default, "off" = leaves=0.

| arm | median ms | p95 ms | frames > 50 ms | avg fps |
|---|---|---|---|---|
| on-1 | 16.7 | 22.0 | 18 | 58.7 |
| off-1 | 16.7 | 21.8 | 17 | 59.1 |
| off-2 | 16.7 | 21.5 | 11 | 59.0 |
| on-2 | 16.7 | 22.0 | 20 | 58.6 |
| on-3 | 16.7 | 22.1 | 18 | 58.6 |
| off-3 | 16.7 | 21.3 | 17 | 59.1 |

- Mean p95: on 22.03, off 21.53, on minus off +0.50 ms.
- Max of off arms 21.8; all 3 on arms exceed it (22.0, 22.0, 22.1). Lowest on (22.0) is above highest off (21.8): the arms do not overlap, but the gap is 0.2 to 0.8 ms.
- Frames over 50 ms: on 18/20/18 (mean 18.7), off 17/11/17 (mean 15).
- Decor build "upload" ms (only the worst-6 `build` lines kept in each .txt, so 3-5 decor lines per arm): median on 2.6 ms (arms 3.1, 2.1, 2.5), off 2.6 ms (arms 2.0, 2.6, 3.3). No difference.
- Thermal: thermalStatus 0 before and after every arm; GPU temp about 46-51 C at start, 59-61 C at end; battery 100 % level, no throttling noted. Order was on/off/off/on/on/off so drift is balanced.
- Errors/retries: none; all six arms rc=0 on the first run. Screen stayed on (awake at start, stayon usb set). One collision "recovery" in on-1 and off-3 only (not a cause of difference).

## Reading
The cards still cost a small amount on E, about 0.5 ms p95 (22.0 vs 21.5), consistently in all three pairs and with non-overlapping ranges, but smaller than the earlier 1-2 ms suggestion. Medians are identical (16.7 ms), frames over 50 ms are slightly higher on average (about 19 vs 15), and the decor upload times show no difference, so the remaining cost is in rendering, not chunk upload. Three arms per side is a small sample; treat it as a real but sub-millisecond cost.
