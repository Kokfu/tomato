# DUN and Darul Hana Bridge: reference photographs (MAP-REALISM-03 phase 3)

These photos were viewed on Wikimedia Commons in the browser. Nothing was downloaded or copied into the game; they are reference only. Esri imagery and the three Esri-traced roof plans were not used.

| Ref | File | Author, date | Licence | What it shows |
|---|---|---|---|---|
| L1 | [Fort Margerita & Sarawak Parlament.jpg](https://commons.wikimedia.org/wiki/File:Fort_Margerita_%26_Sarawak_Parlament.jpg) | HannoSEA, 2009 | CC BY-SA 4.0 | Elevated view from the south bank. The DUN's roof is a pale champagne gold rising out of a dense dark-green tree mass; Fort Margherita is white. |
| L2 | [Darul Hana Bridge, Kuching, Sarawak.jpg](https://commons.wikimedia.org/wiki/File:Darul_Hana_Bridge,_Kuching,_Sarawak.jpg) | Fabio Achilli, 2018-08-12 | CC BY 2.0 | From the promenade: a low, gently arched deck with white tubular railings and two white inclined masts on round piers beside the deck, each with a fan of stays. |
| L3 | [New Sarawak State Legislative Assembly Building from Darul Hana Bridge (44099618292).jpg](https://commons.wikimedia.org/wiki/File:New_Sarawak_State_Legislative_Assembly_Building_from_Darul_Hana_Bridge,_Kuching,_Sarawak_(44099618292).jpg) | Fabio Achilli, 2018-08-12 | CC BY 2.0 | From the deck: the mast splits into two legs at its foot (a narrow V just above the deck) and rises as one white tapering shaft to a slim point with a small downward hook. The DUN roof is khaki/champagne and matt. |
| L4 | [Sarawak state assembly building and Darul Hana bridge.jpg](https://commons.wikimedia.org/wiki/File:Sarawak_state_assembly_building_and_Darul_Hana_bridge.jpg) | Commons user (own work) | CC BY-SA 4.0 | At night, close to a mast: the split foot on its round pedestal, the single shaft and the hooked tip. The lighting is purple; there is no coloured head. |

## Model before, against the photos

**Darul Hana Bridge** (`src/world/landmarks/darulHanaBridge.ts`).
- The mast base, lean (48°, published), length (64 m, published), stay fans and deck all follow the mapped ways and are kept as they are.
- Wrong:
  - each mast was one fat tube (radius up to 1.15 m) instead of the split-foot form;
  - each mast was topped by a **yellow and orange "hornbill" beak and casque**, which the code itself marks as "stylised". No photo shows any coloured head.

**DUN** (`src/world/landmarks/dun.ts`).
- The silhouette is already a photo-based V2 reconstruction: nine-pointed plan, tiers, pleated concave roof, 114 m to the mast tip. It matches L1 and L3 closely at Waterfront distances.
- Wrong: the roof metal was a saturated orange gold (`0xdcae3e`, metalness 0.82), against the photos' pale champagne/khaki.

## Corrections (`?realmap`)

**Bridge:**
- two legs from the pier, 1.7 m either side, meeting at 20 % of the mast length, with a tie;
- then one white shaft tapering from 0.95 m to 0.3 m;
- a 2.6 m slim hook at the tip, all white;
- nothing coloured.

The pier, anchor, lean, length, stays and deck are unchanged. The bridge model has no colliders, and the walkable deck comes from the road data, so traversable surfaces are untouched.

**DUN:**
- roof colour `0xd4bd86`, metalness 0.55, roughness 0.5;
- shadowed ribs `0x8c7a52`;
- the same material and program as before, so no new shader compile.

## Not done

- **Fort Margherita and Astana:** not evaluated in this pass, for lack of time; next in line.
- **Distance rendering of the DUN:** it uses the existing LOD, and was looked at in the aerial pairs only.
