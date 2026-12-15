# Padungan gate and Vivacity canopy

This checkpoint follows [Corridor follow-up](MAP-FIDELITY-CORRIDOR-FOLLOWUP.md). The existing OSM-based frontage and roads are kept. No map imagery or logos have been copied.

## Padungan Chinatown gate

Open the two missing directed edges beneath the modeled portals, not the median. The offline generator treated ceremonial gate 1388131128 as a solid polygon. The active M5 geometry instead leaves the vehicle openings clear. The route loader adds only the verified eastbound and westbound joins, with the current drive snapshot, one-way stubs and existing service exit validated before either is added. It fails closed if the geometry feature is disabled or the expected graph no longer matches. Shipped graph JSON, road surfaces, collision boxes, ready-made buildings and walking links are unchanged.

[2009 opposite-facing image](https://commons.wikimedia.org/wiki/File:Chinatown_welcome_gate_at_Jalan_Padungan,_Kuching,_Sarawak,_Malaysia.jpg), [2018 street-level image](https://www.mapillary.com/app/?pKey=219120790041296), [2019 Sarawak Tribune profile](https://www.sarawaktribune.com/padungan-a-street-frozen-in-time/), OSM ways [69063574](https://www.openstreetmap.org/way/69063574) and [68023796](https://www.openstreetmap.org/way/68023796). The images corroborate the portal separation, not all current traffic regulations. The map snapshot does not encode turn-restriction relations.

## Vivacity Megamall main drop-off

Unlike the geometry-accurate podium footprint, frontage palms are authored decorative scatter. The previous ground clearance rule did not know about the modeled canopy overhead. In the custom Vivacity chunk 10_13, two palm stems cut through its roof. Keep the palm envelope clear of the entrance canopy on the atrium edge only. All other edges retain their original scatter rules. No relocated door, access lane, collision change, or new business branding.

This is an art fix, not a GPS arrival fix. The site's raw point remains inside the mall and is not a selectable full-map destination. For physical frontage context see [Vivacity's site publication](https://vivacity.com.my/wp-content/uploads/2018/04/Vivarious-8-Web-s.pdf#page=5); the in-game canopy remains an approximation.

## Matched engineering checks

- Gate: drive graph 25,390 to 25,392 directed edge records. The gap routes measure 13.483 m east and 28.685 m west for car/kapcai; reverse routing retains the previous detours. The existing service exit links east in 34.906 m without adding ambient service traffic. Cached load, Ewe Hai composition, M5 opt-out, dynamic closure, ambiguous and drifting inputs are covered.
- Mall: 39 to 36 frontage palms with only the three canopy-envelope conflicts removed; 15,527 to 15,371 near triangles. The lower-detail mesh is byte-identical at 919 triangles, and the collision signature is identical. The drop-off roof and all other geometry remain in place. Unit evidence: tests/unit/vivacity-porte.test.ts.
