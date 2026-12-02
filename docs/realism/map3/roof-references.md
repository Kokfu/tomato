# Roof materials of Kuching by district: reference evidence (MAP-REALISM-03)

Collected 2026-12-02 by a research agent. It looked at the photos in a browser and downloaded nothing. Allowed sources only: no Google Maps, Street View, Google Earth or Esri imagery. The photos are reference only: none of them is copied into the game.

The shares are estimates read off photographs, rounded to 5-10 %. No written survey of roof materials by district was found. **[O]** = seen in a cited photo, **[A]** = inferred. The colours are as roofs look from above or at an angle in daylight. They seed `src/world/arch/roofPalette.ts`.

| District | Evidence | Shares used (pitched homes) | Typical colours |
|---|---|---|---|
| Old town (Main Bazaar, Carpenter St, India St, Jalan China) | S1 [O]: ribbed metal over the old pitched roofs. Red, mustard/olive, pale blue and weathered grey, with some old clay tile | red metal 25, weathered 20, grey metal 15, mustard metal 15, blue metal 10, clay tile 10, slab 5 | #B8544A #A89A5C #6E6A66 #8EA7C4 #6B4A3E |
| Padungan | No elevated photo; S9 is street level and hides the roofs. Post-war blocks are flat slab with tanks [A]; pre-war rows are probably like the old town [A] | grey metal 30, red metal 20, weathered 15, clay tile 15, blue metal 10, concrete tile 10; flat: slab 70 | #9A9892 #B05A4C #7A7874 |
| North-bank kampungs (Boyan, Gersik, Sourabaya, Panglima Seman) | S2 [O]: grey and darkened zinc, sky-blue and royal-blue, red/orange metal, a few white. S3 [O]: rust-streaked zinc. No tile on houses | grey metal 28, blue metal 25, weathered 18, red metal 15, white metal 9, concrete tile 5 | #8A8C8E #5E5650 #5F93CC #B5483E #D8D8D4 |
| Taman estates (south) | S4 [O]: long terrace rows with uniform hipped brown-red roofs, most likely concrete tile, and a few grey rows. S10 (vendor, context only) | concrete tile 55, grey/charcoal tile 20, clay 5, grey metal 10, white 5, blue 5 | #9A5A4A #A0503F #6F6E6C #4A4E58 |
| Commercial shop-offices | S5, S6 [O]: flat stained slabs with tanks and plant; some pale green or grey metal hips | slab 65, white metal 15, grey metal 10, blue 5, tile 5 | #9A9892 #B7B5AE #A8B8A8 |
| Institutional | S7 [O]: gold DUN roof. S12 [O]: dark turret roofs on Fort Margherita. S8 [O]: charcoal hipped tile and blue blocks | schools: blue metal, tile, charcoal tile, green metal | #4A4D52 #4F7FB8 #9A5A4A |
| Factories | S4b, S11 [O]: mostly blue metal deck, then light grey/white | blue 45, white 35, grey 10, red-brown 5, rust 5 | #4A7FBF #C4C8CC #DCDEDF |

The palette uses toned-down versions of these blues and reds (for example #6A8DB0, #A85048). Rendered at full strength, they read as toy colours in the game's midday light.

## Sources

- **S1** Avi Alpert, "The Rooftops of Kuching", CC BY-SA 2.0. https://www.flickr.com/photos/avi_alpert/16537703848/
- **S2** thienzieyung, "View From 16th Floor, Majestic Riverside Kuching" (2008), CC BY 2.0. https://www.flickr.com/photos/thienzieyung/3009320389/
- **S3** Igor Mróz, "Kampung Boyan Malay Village 05" (2014), CC BY-NC 2.0. Used as reference only; the licence is non-commercial. https://www.flickr.com/photos/igormroz/15870954576/
- **S4** Marufish, "Birdseye view of Kuching (17591674390)" (2015), CC BY-SA 2.0. https://commons.wikimedia.org/wiki/File:Birdseye_view_of_Kuching_(17591674390).jpg
- **S4b** Marufish, "Birdseye view of Kuching City (17776537912)", CC BY-SA 2.0. https://commons.wikimedia.org/wiki/File:Birdseye_view_of_Kuching_City_(17776537912).jpg
- **S5** thienzieyung, "Looking Down From 18th Floor, Riverside Majestic Hotel", CC BY 2.0. https://www.flickr.com/photos/thienzieyung/3013948397/
- **S6** thienzieyung, "View Of Kuching From 18th Floor, Riverside Majestic Hotel", CC BY 2.0. https://commons.wikimedia.org/wiki/File:View_Of_Kuching_From_18th_Floor,_Riverside_Majestic_Hotel.jpg
- **S7** HannoSEA, "Fort Margerita & Sarawak Parlament" (2009), CC BY-SA 4.0. https://commons.wikimedia.org/wiki/File:Fort_Margerita_%26_Sarawak_Parlament.jpg
- **S8** chipmunk_1, "Panorama of Kuching" (2012), CC BY-SA 2.0. https://commons.wikimedia.org/wiki/File:Panorama_of_Kuching.jpg
- **S9** chipmunk_1, "Padungan shophouses" (2012), Flickr. **Licence not recorded; check it before any reuse.** https://www.flickr.com/photos/42919152@N04/8282059475/
- **S10** BMI Malaysia blog on concrete roof tiles. A vendor page, used as context only. https://www.bmigroup.com/my/blog/concrete-roof-tiles/
- **S11** Cerevisae, "Demak Laut Industrial Zone, Senari Port, and Mouth of Sarawak River" (2023), CC BY-SA 4.0. https://commons.wikimedia.org/wiki/File:Demak_Laut_Industrial_Zone,_Senari_Port,_and_Mouth_of_Sarawak_River.jpg
- **S12** Cerevisae, "View of Kuching waterfront from Fort Margherita" (2022), CC BY-SA 4.0. https://commons.wikimedia.org/wiki/File:View_of_Kuching_waterfront_from_Fort_Margherita.jpg

## Caveats

- Most photos are from 2008-2015, so roofs repainted since then are not reflected.
- The Sarawak heritage design guideline (DCS 01, 2022, a PDF on pamsc.org.my) was too large to fetch, so its roof-material rules are still unread.

## Aggregate check against Sentinel-2

`tools/dev/map3-compare.mts` reports the roof colour families over all footprint pixels in the pilot. Even at its best, 10 m imagery blurs every roof with its surroundings, so the check gives a direction, never a target. It is never used per roof.
