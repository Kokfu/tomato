# Street fix round 4: `railings` on two town streets: ON by default (2026-12-24)

Flag `railings`; `?railings=0` turns it off. Code: `src/world/StreetEdges.ts` (`railing`), `src/world/roadside.ts` (`railedStreet`).

**The gap:** photographs of Jalan Song Thian Cheok (east-song-thian-cheok-01, -06) and Jalan Ban Hock (east-ban-hock-04) show a
grey slatted railing along the footpath. The game had none.

**What it draws:** a 1.1 m steel railing behind the kerb on those two streets only, in 24 m lengths with 2 m gaps, a stouter post every 2.4 m.
Visual only, no collision. Which stretches really have it is **approximate**: it is drawn wherever those streets have a paved footpath.

**Blind verdict: on 6, off 1, same 3** (10 sheets, High, views drawn by a seeded lot along the two streets, `round4/`). Five of the
six were low confidence and one was high. It was first judged as part of `verges` (3 : 0), then split off and judged again on these fresh
views, so that the split would not rest on three picked sheets.

**Still weak (the judge's words):** some short stubs with no purpose; it runs past a cafe front with no way in; it crowds tree trunks
on the narrow footpath; its colour swings from silver to near black with the sun.
