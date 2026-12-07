# Street fix round 3: `bwkerb` on the Low preset

No new flag: `bwkerb` (street fix 5) now reaches the Low preset too, and `?bwkerb=0` still gives the plain kerb on
every preset. Code: `src/world/StreetEdges.ts` (`paintLow`, `blocksOn`).

## The gap

Street fix 5 painted the kerbs of trunk, primary and secondary roads white with black blocks, but not on Low, which
is the phone's preset: on the phone every main road kept a plain grey kerb, and the medians a plain grey top. The
photographs of Jalan Satok (west-satok-east-01), Penrissen, Rock Road, Song Thian Cheok and Tabuan show the painted
kerb on nearly every main road and median.

## What was built

- On Low, with `bwkerb` on, the kerbs that Medium and High paint are painted the same way: the kerb stone of trunk,
  primary and secondary roads, plain medians and the kerb of the planted medians (`medians`).
- The black blocks (1.2 m every 2.4 m, 4 triangles each: top and the face toward the carriageway) are drawn in near
  chunks (`detail === 'high'`) only; far chunks on Low get the white kerb alone, which costs nothing (vertex colour).
- Medium and High are unchanged (they draw the blocks in every chunk, as before). The verge and paver layouts of the
  hand-built places stay plain on Low, as before.

## Proof

- Sheets: `pairs-low/` (before | after | photo, the 18 generator cameras of `tools/dev/street-fix/gen-views.json`,
  Low, `life=0`, frozen build on `vite preview`).
- **Blind verdict** (Sonnet judge, sides shuffled with seed 731, key in `blind-key.json`, verdict in
  `verdict-blind.md`): **13 new : 0 old : 5 same**. The five "same" are views without a main road's kerb in frame
  (the two kampung lanes, Stutong, the Petra Jaya approach, one Penrissen view). The judge: the painted side is always
  closer to the photographs; still wrong: the kerbs read as thin slivers next to the photographs' chunky painted kerb
  blocks.
- Scores (mine, Low): the main-road views go from 3 to 3.5 (the kerb line now reads as in the photographs); nothing
  else in the views changes.

## Cost (desktop Low, the 18 views, triangles drawn; draw calls unchanged on every view)

| View | off | on | change |
|---|---|---|---|
| satok-east-02 | 117,589 | 122,381 | +4.1 % |
| p5-satok-w01 | 164,989 | 172,117 | +4.3 % |
| p5-satok-e01 | 179,164 | 187,344 | +4.6 % |
| p5-haji-taha-03 | 216,013 | 224,393 | +3.9 % |
| p5-penrissen-01 | 92,691 | 96,011 | +3.6 % |
| penrissen-04 | 163,519 | 168,087 | +2.8 % |
| rock-02 | 91,202 | 93,538 | +2.6 % |
| rock-05 | 163,653 | 169,245 | +3.4 % |
| stutong-01 | 148,439 | 150,211 | +1.2 % |
| p5-zaidi-01 | 101,401 | 103,913 | +2.5 % |
| song-thian-cheok-01 | 101,172 | 106,516 | +5.3 % |
| song-thian-cheok-06 | 227,494 | 235,982 | +3.7 % |
| ban-hock-04 | 134,521 | 138,065 | +2.6 % |
| tabuan-02 | 138,897 | 141,153 | +1.6 % |
| p5-kampung-01, kampung-lorong-merdeka-05 | | | 0 |
| p5-petra-02 | 149,918 | 152,250 | +1.6 % |
| jalan-petra-jaya-approach-01 | 314,200 | 319,488 | +1.7 % |

A first version drew the blocks in far chunks too: the drawn triangles were within 60 of these (the far chunks show
few kerbs), so the near-only rule saves mostly geometry memory and build time, not drawing.

Chunk 0_0 at Low and detail high (the pin of `tests/unit/c1-flag.test.ts`): +1,476 triangles.

## Phone

`?bwkerb=0` against the default (`../perf-phone-17/`, Low, full resolution): **no measurable change**. p95 mean of routes A, C, E, F 29.0 ms on against 28.7 off; A +0.7 ms (inside the spread of two runs), C, E, F within 0.4 ms; median 17.0 in both. Most triangles on route F 173 thousand on, 165 off. Table in PROGRESS.md "Round 3".

## Left

- The kerb is still a thin sliver; the photographs' kerbs are taller, chunkier blocks (a judge's note on both presets).
- Tertiary roads keep the plain kerb on every preset (unchanged rule).
