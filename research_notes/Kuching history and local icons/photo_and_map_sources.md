# Photo, map and 3D reference sources for central Kuching, and what each licence allows

Scope: reference sources for an original, procedurally modelled central Kuching (Main Bazaar, Carpenter Street, India Street, Padungan, the Waterfront, both river banks). Project rule: models are original procedural geometry; photos are reference; anything committed to the repo must be licensed for it. No images were downloaded while researching this. Research date: 2026-11-28. None of this is legal advice.

Quick classification used below:
- **EYES-ONLY**: look in a browser while modelling. Do not download, trace, store, or ship.
- **REPO-OK with attribution**: may be downloaded, kept in the repo (e.g. `docs/refs/`) and redistributed, if the attribution (and, for SA licences, share-alike) rules are met.
- **CHECK PER ITEM**: licence varies per file; record each file's licence when you keep it.

## Google Maps, Street View, Google Earth and Google user photos: what is allowed

### Takeaway
Google content is EYES-ONLY for this project. Google's own guidelines ban tracing or digitising Street View, ban downloading Street View for offline use, ban reconstructing 3D models from Google Earth output, and the Maps terms ban mass download, copying and using Maps to build any other mapping dataset. Looking at it in a browser to understand a place is not addressed as forbidden, but nothing from Google should be saved, traced, or committed.

### Cited Findings
- Street View: the guidelines prohibit "digitizing or tracing information from the imagery" and using apps to extract information from it; Street View images cannot be downloaded for offline use or stitched into larger images; Street View cannot be used in print at all — [Google Geo Guidelines](https://about.google/brand-resource-center/products-and-services/geo-guidelines/)
- Google Earth: output may not be used to "reconstruct 3D models or create similar content"; Earth content "may not be used for any commercial or promotional purposes"; Earth cannot be embedded online or in apps — [Google Geo Guidelines](https://about.google/brand-resource-center/products-and-services/geo-guidelines/)
- All permitted uses of Maps/Earth/Street View content must credit Google and data providers, and attribution must stay with the content — [Google Geo Guidelines](https://about.google/brand-resource-center/products-and-services/geo-guidelines/)
- Games are not addressed directly; the only mention points game makers to the separate paid "Google Maps Platform gaming services" — [Google Geo Guidelines](https://about.google/brand-resource-center/products-and-services/geo-guidelines/)
- Fair use: "Google can't tell you if your use of this content would be fair use" — seek own legal advice — [Google Geo Guidelines](https://about.google/brand-resource-center/products-and-services/geo-guidelines/)
- Google Maps Terms (last modified January 27, 2026), section 2: you may not "redistribute or sell any part of Google Maps or create a new product or service based on Google Maps", may not "copy the content", may not "mass download or create bulk feeds of the content", and may not "use Google Maps to create or augment any other mapping-related dataset" — [Google Maps/Google Earth Additional Terms of Service](https://www.google.com/help/terms_maps/)
- Street View for Sarawak and Sabah went live on 30 July 2015, with Google saying 80% of public roads in the two states were covered — [The Star, 2015-07-30](https://thestar.com.my/news/nation/2015/07/30/up-close-and-online-now-google-street-view-for-sarawak-and-sabah-goes-live); [The Star Metro, 2015-07-30](https://www.thestar.com.my/metro/community/2015/07/30/street-view-boost-google-says-maps-for-malaysia-complete-with-80-of-public-roads-documented)
- A low-reliability blog (apparently mirroring Wikipedia) claims Kuching was re-covered with Gen 3 cameras in 2019 and that Gen 4 cars later went to Sarawak; UNCONFIRMED — [blog search result](https://muziyemi.blogspot.com/p/news-google-and-apple-are-back-on.html)
- Google user-contributed photos on Maps listings are third-party copyright works; nothing in the Maps terms grants reuse (they fall under the general "copy the content" ban) — [Google Maps Terms](https://www.google.com/help/terms_maps/)

### Suggested Google Maps search strings (for eyes-only viewing; not verified one by one against Google, no scraping was done)
Positions in brackets are from OpenStreetMap (see the OSM section) so the developer can confirm Google shows the same spot.
- "Great Cat of Kuching" (Padungan roundabout end of Jalan Padungan; OSM node at 1.55352, 110.35869)
- "Cat Statue Kuching" / "Kuching Cat Statue Jalan Tunku Abdul Rahman" (cat family near the Hilton/Riverside; OSM nodes 1.55630, 110.35442 and 1.55774, 110.35263)
- "Lau Ya Keng Food Court" (Carpenter Street, opposite Lau Ya Keng temple)
- "Carpenter Street Kuching", "Main Bazaar Kuching", "India Street Kuching", "Jalan Padungan Kuching", "China Street Kuching", "Ewe Hai Street Kuching", "Jalan Wayang Kuching"
- "Masjid India Kuching" (Indian Mosque, inside the India Street block)
- "Tua Pek Kong Temple Kuching", "Hong San Si Temple Kuching"
- "Kuching Waterfront", "Darul Hana Bridge", "Square Tower Kuching", "Old Courthouse Kuching", "Round Tower Kuching", "Charles Brooke Memorial", "Sarawak Steamship Building", "Chinese History Museum Kuching", "Kuching General Post Office"
- North bank: "Fort Margherita", "The Astana Kuching", "Dewan Undangan Negeri Sarawak" (State Legislative Assembly), "Kampung Boyan", "Kampung Gersik", "Kampung Sinar Budi Baru", "Pangkalan Sapi" / "Pangkalan Batu" (river ferry jetties) — kampung and jetty spellings are from general knowledge; confirm on the map
- "Padang Merdeka Kuching", "Heroes Monument Kuching", "Open Air Market Kuching", "Kuching Old Mosque" / "Masjid Bandaraya Kuching"

### Inferences
- Street View panoramas almost certainly exist for the main town streets (Main Bazaar, Jalan Tunku Abdul Rahman, Jalan Padungan, Carpenter Street, India Street) given 80% road coverage since 2015, but the narrow pedestrianised India Street and the north-bank kampung lanes may only have user-uploaded "photo sphere" panoramas, not car coverage. Check the date stamp in the Street View viewer.
- For this project: open Google Maps / Street View / Earth 3D in a browser beside the editor and model by eye from memory of what was seen. Do not take screenshots into the repo, do not overlay or trace imagery, do not copy positions out of Google into data files (positions should come from OSM).

### Gaps
- No primary source confirmed per-street Street View capture dates for Main Bazaar, Carpenter Street, India Street, Padungan, the Waterfront or the kampungs; the developer must read the date in the viewer.
- Whether Google Earth has photorealistic 3D mesh coverage of Kuching was not confirmed.

## Mapillary: coverage of central Kuching, licence and how to browse

### Takeaway
Mapillary images are CC BY-SA 4.0, so they are REPO-OK only with attribution and share-alike (anything derived from a kept image, such as a crop, must also be CC BY-SA 4.0). For an original-geometry project the safest use is eyes-only browsing, keeping only a few attributed images if needed. Coverage of Kuching could not be measured without a logged-in viewer or API token.

### Cited Findings
- "The images on Mapillary can be used under Creative Commons Attribution-ShareAlike 4.0 International License (CC-BY-SA)"; the web app and apps themselves are proprietary — [OSM Wiki: Mapillary](https://wiki.openstreetmap.org/wiki/Mapillary)
- There is a "special permission to derive data from the photos for contributing to OpenStreetMap"; GPX tracks can be used without restriction — [OSM Wiki: Mapillary](https://wiki.openstreetmap.org/wiki/Mapillary)
- Mapillary was sold to Facebook in June 2020, now Meta Platforms — [OSM Wiki: Mapillary](https://wiki.openstreetmap.org/wiki/Mapillary)
- Licence changed from CC BY-NC to CC BY-SA on 29 April 2014 — [Mapillary blog, 2014-04-29](https://blog.mapillary.com/update/2014/04/29/mapillary-drops-nc.html)
- Minimum attribution suggested by Mapillary staff: state "CC BY SA 4.0" and credit the photographer's Mapillary username, optionally with date and link to the image — [Mapillary forum](https://forum.mapillary.com/t/licensing-issues-for-using-mapillary-images-on-wikimedia-commons/3821) (secondary; the official help article, help.mapillary.com/hc/en-us/articles/115001770409, returned HTTP 403 to the fetcher)
- Mapillary's help centre sample credit includes image title, image link, username, profile link and "licensed under CC-BY-SA" — [Mapillary Help: CC BY-SA license for open data](https://help.mapillary.com/hc/en-us/articles/115001770409-CC-BY-SA-license-for-open-data) (seen only as a search snippet; page blocked to automated fetch)
- Viewer URLs take `lat`, `lng` and `z` parameters, e.g. `https://www.mapillary.com/app/user/tometome?lat=37.770263&lng=140.47003900000004&z=17` — [OSM Wiki: Mapillary](https://wiki.openstreetmap.org/wiki/Mapillary)
- No Kuching-specific coverage figures were found in search — [search result summary; Mapillary home](https://www.mapillary.com/)

### Inferences
- Browse URL centred on central Kuching (same parameter pattern, without a user path): `https://www.mapillary.com/app/?lat=1.5585&lng=110.3480&z=16`. Turn on the coverage layer (green lines = sequences) and the date filter in the viewer to see which streets are covered and how recent.
- Suggested attribution string for a kept image: `Photo: <username> / Mapillary, <capture date>, https://www.mapillary.com/app/?pKey=<image id>, CC BY-SA 4.0`.
- The OSM-only derivation permission does not extend to games; only the CC BY-SA licence applies to this project.

### Gaps
- Which Kuching streets have sequences and their dates: not measured (the viewer is JavaScript-only and the Graph API needs an access token). Needs a manual check in the viewer.

## Wikimedia Commons: Kuching categories, sizes and licences

### Takeaway
Commons is the best REPO-OK photo source: every file carries a free licence (mostly CC BY-SA, CC BY, or public domain), but each file's licence and author must be recorded and credited. Central Kuching coverage is thin for the shophouse streets (3 files each for Main Bazaar and India Street) and better for landmarks (Old Court House 34, Tua Pek Kong 35, Hong San Si 33, Astana 33, Fort Margherita 31). Malaysia has freedom of panorama for buildings and public sculpture, so photos of the Cat statues and heritage buildings are generally hostable.

### Cited Findings
File and subcategory counts (direct files only, not files in subcategories), from the Commons API on 2026-11-28 — [Commons API categoryinfo query](https://commons.wikimedia.org/w/api.php?action=query&prop=categoryinfo&format=json&titles=Category:Kuching|Category:Kuching_Waterfront|Category:Main_Bazaar,_Kuching)

| Category (URL) | Files | Subcats |
|---|---|---|
| [Kuching](https://commons.wikimedia.org/wiki/Category:Kuching) | 308 | 32 |
| [Kuching Waterfront](https://commons.wikimedia.org/wiki/Category:Kuching_Waterfront) (subcats: Chinese History Museum, Darul Hana Bridge, Sarawak Steamship Company, Square Tower) | 49 | 4 |
| [Statues of cats in Kuching](https://commons.wikimedia.org/wiki/Category:Statues_of_cats_in_Kuching) | 0 | 3 |
| - [Cat statues, Jalan Tunku Abdul Rahman](https://commons.wikimedia.org/wiki/Category:Cat_statues,_Jalan_Tunku_Abdul_Rahman) | 16 | 0 |
| - [Cat statues, Padungan Roundabout](https://commons.wikimedia.org/wiki/Category:Cat_statues,_Padungan_Roundabout) (Great Cat) | 6 | 0 |
| - [Cat statues, Jalan Padungan](https://commons.wikimedia.org/wiki/Category:Cat_statues,_Jalan_Padungan) | 4 | 0 |
| [Streets in Kuching](https://commons.wikimedia.org/wiki/Category:Streets_in_Kuching) | 2 | 8 |
| - [Main Bazaar, Kuching](https://commons.wikimedia.org/wiki/Category:Main_Bazaar,_Kuching) | 3 | 0 |
| - [Carpenter Street, Kuching](https://commons.wikimedia.org/wiki/Category:Carpenter_Street,_Kuching) | 12 | 0 |
| - [India Street, Kuching](https://commons.wikimedia.org/wiki/Category:India_Street,_Kuching) | 3 | 0 |
| - [China Street, Kuching](https://commons.wikimedia.org/wiki/Category:China_Street,_Kuching) | 3 | 0 |
| - [Ewe Hai Street, Kuching](https://commons.wikimedia.org/wiki/Category:Ewe_Hai_Street,_Kuching) | 4 | 0 |
| - [Bishopsgate Street, Kuching](https://commons.wikimedia.org/wiki/Category:Bishopsgate_Street,_Kuching) | 3 | 0 |
| - [Jalan Padungan](https://commons.wikimedia.org/wiki/Category:Jalan_Padungan) | 4 | 2 |
| - [Jalan Wayang (Theatre Street)](https://commons.wikimedia.org/wiki/Category:Jalan_Wayang_(Theatre_Street)) | 2 | 0 |
| [Chinatown, Kuching](https://commons.wikimedia.org/wiki/Category:Chinatown,_Kuching) | 0 | 5 |
| [Fort Margherita](https://commons.wikimedia.org/wiki/Category:Fort_Margherita) | 31 | 0 |
| [The Astana, Sarawak](https://commons.wikimedia.org/wiki/Category:The_Astana,_Sarawak) | 33 | 0 |
| [Sarawak State Legislative Assembly](https://commons.wikimedia.org/wiki/Category:Sarawak_State_Legislative_Assembly) | 7 | 2 |
| [Darul Hana Bridge](https://commons.wikimedia.org/wiki/Category:Darul_Hana_Bridge) | 11 | 0 |
| [Tua Pek Kong Temple, Kuching](https://commons.wikimedia.org/wiki/Category:Tua_Pek_Kong_Temple,_Kuching) | 35 | 0 |
| [Hong San Si Temple, Kuching](https://commons.wikimedia.org/wiki/Category:Hong_San_Si_Temple,_Kuching) | 33 | 0 |
| [Square Tower, Kuching](https://commons.wikimedia.org/wiki/Category:Square_Tower,_Kuching) | 11 | 0 |
| [Round Tower, Kuching](https://commons.wikimedia.org/wiki/Category:Round_Tower,_Kuching) | 6 | 0 |
| [Old Court House, Kuching](https://commons.wikimedia.org/wiki/Category:Old_Court_House,_Kuching) | 34 | 0 |
| [Charles Brooke Memorial, Kuching](https://commons.wikimedia.org/wiki/Category:Charles_Brooke_Memorial,_Kuching) | 9 | 0 |
| [General Post Office, Kuching](https://commons.wikimedia.org/wiki/Category:General_Post_Office,_Kuching) | 18 | 0 |
| [Sarawak Steamship Company, Kuching](https://commons.wikimedia.org/wiki/Category:Sarawak_Steamship_Company,_Kuching) | 3 | 0 |
| [Indian Mosque, Kuching](https://commons.wikimedia.org/wiki/Category:Indian_Mosque,_Kuching) | 6 | 0 |
| [Kuching Cat Museum](https://commons.wikimedia.org/wiki/Category:Kuching_Cat_Museum) | 11 | 0 |
| [Sarawak State Museum](https://commons.wikimedia.org/wiki/Category:Sarawak_State_Museum) | 20 | 1 |
| [Heroes Monument, Kuching](https://commons.wikimedia.org/wiki/Category:Heroes_Monument,_Kuching) | 3 | 0 |
| [Kuching North City Hall](https://commons.wikimedia.org/wiki/Category:Kuching_North_City_Hall) | 8 | 2 |
| [Kuching Resident and District Office](https://commons.wikimedia.org/wiki/Category:Kuching_Resident_and_District_Office) | 2 | 0 |
| [Brooke Dockyard, Kuching](https://commons.wikimedia.org/wiki/Category:Brooke_Dockyard,_Kuching) | 6 | 0 |
| [River taxis in Kuching](https://commons.wikimedia.org/wiki/Category:River_taxis_in_Kuching) (sampan / tambang) | 13 | 0 |
| [Sarawak River](https://commons.wikimedia.org/wiki/Category:Sarawak_River) | 177 | 2 |
| [Aerial view of Kuching](https://commons.wikimedia.org/wiki/Category:Aerial_view_of_Kuching) | 15 | 0 |
| [Buildings in Kuching](https://commons.wikimedia.org/wiki/Category:Buildings_in_Kuching) | 25 | 34 |
| [Maps of Kuching](https://commons.wikimedia.org/wiki/Category:Maps_of_Kuching) | 7 | 0 |
| [Sculptures in Kuching](https://commons.wikimedia.org/wiki/Category:Sculptures_in_Kuching) | 2 | 1 |
| [Shops in Kuching](https://commons.wikimedia.org/wiki/Category:Shops_in_Kuching) | 2 | 0 |
| [History of Kuching](https://commons.wikimedia.org/wiki/Category:History_of_Kuching) | 0 | 1 |

- No category exists (on 2026-11-28) named "Padungan", "Kampung Boyan", "Lau Ya Keng", "Pangkalan Batu", "Kuching Mosque", "Old Kuching Mosque" or "Masjid Bandaraya Kuching"; use [Jalan Padungan](https://commons.wikimedia.org/wiki/Category:Jalan_Padungan) and full-text search instead — [Commons API categoryinfo query](https://commons.wikimedia.org/w/api.php?action=query&prop=categoryinfo&format=json&titles=Category:Padungan|Category:Kampung_Boyan|Category:Lau_Ya_Keng)
- A Commons category search for "Kuching" returns 360 category hits (including unrelated "Kuch" names), e.g. also "Kuching by year", "2015 in Kuching", "2025 in Kuching", "Bishop's House, Kuching", "Sikh Temple, Kuching", "Kuching Central Police Station" — [Commons API category search](https://commons.wikimedia.org/w/api.php?action=query&list=search&srsearch=Kuching&srnamespace=14&srlimit=200&format=json)
- Reusers must check each file's licence, credit the creator (the "author" field, not necessarily the uploader), link or copy the licence where required, and follow share-alike for derivatives; non-copyright limits (personality rights, trademarks) may also apply; attribution is recommended even for public-domain files — [Commons: Reusing content outside Wikimedia](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia)
- Malaysia freedom of panorama is "OK": Copyright Act s.13(2)(d) excludes "any artistic work permanently situated in a place where it can be viewed by the public", and artistic work includes sculpture and works of architecture — [Commons: Copyright rules by territory/Malaysia](https://commons.wikimedia.org/wiki/Commons:Copyright_rules_by_territory/Malaysia)
- Commons holds UK National Archives CO 1069 photos of Kuching, e.g. a Main Bazaar riverfront photo tagged "Part of CO 1069/549" and marked public domain as UK Government work — [Commons file: River embankment and Main Bazaar Kuching](https://wikipedia.com/wiki/File:River_embankment_and_Main_Bazaar_Kuching.jpg) (mirror URL from search; canonical is commons.wikimedia.org/wiki/File:River_embankment_and_Main_Bazaar_Kuching.jpg)

### Inferences
- Attribution string for a kept Commons file: `"<file title>" by <author>, <licence short name> (<licence URL>), via Wikimedia Commons, <file page URL>`. Store this next to the file (e.g. a `SOURCES.md` or sidecar `.txt`) when committing.
- CC BY-SA files kept in the repo stay CC BY-SA; procedural geometry modelled by eye from them is not a copy of the photo, but a texture made by cropping a CC BY-SA photo would be a derivative and must be CC BY-SA.
- Also browse the files in subcategories: Kuching (308 direct) plus 32 subcats gives several hundred unique files.

### Gaps
- Licence mix per category was not tallied (requires opening each file page); most Commons Kuching photos seen via Openverse are CC BY-SA 2.0–4.0.

## OpenStreetMap: what is mapped for central Kuching, how to query, ODbL attribution

### Takeaway
OSM is the right source for positions and names (REPO-OK under ODbL with "© OpenStreetMap contributors" credit; a derived database stays ODbL). Central Kuching has 29 artwork / historic / food-court objects in a 1.545–1.575 N, 110.33–110.37 E box, including all the Cat statues, the Great Cat, Square Tower, Round Tower, Brooke Memorial, Heroes' Monument, Fort Margherita, the Astana, and five food courts.

### Cited Findings
- Licence: "Open Data Commons Open Database License" (ODbL); you must "Provide credit to OpenStreetMap by displaying our attribution notice" and "Make clear that the data is available under the Open Database License"; "If you alter or build upon our data, you may distribute the result only under the same license"; for media without links include https://www.openstreetmap.org/copyright — [OSM Copyright and License](https://www.openstreetmap.org/copyright)
- Placement rules for credits (including non-map uses) are in the OSMF attribution guidelines — [OSMF Attribution Guidelines](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines)
- Live Overpass query on 2026-11-28 (bbox 1.545,110.33,1.575,110.37) returned 29 elements: 16 tourism=artwork, 3 historic=monument, 1 historic=memorial, 1 historic=ruins, 1 historic=building, 1 historic=castle, 1 museum/fort, 5 amenity=food_court — [Overpass API query](https://overpass-api.de/api/interpreter?data=[out:json][timeout:60];(nwr["tourism"="artwork"](1.545,110.33,1.575,110.37);nwr["historic"](1.545,110.33,1.575,110.37);nwr["amenity"="food_court"](1.545,110.33,1.575,110.37););out%20tags%20center;)
  - Great Cat of Kuching, node 4332185093, statue, 1.5535158, 110.3586904
  - Cat Statue nodes 2404396149 (1.5562960, 110.3544222), 3592612107 (1.5577429, 110.3526296), 4227733032 (1.5602301, 110.3425438); "Cat artwork" 4198286993 (1.5576969, 110.3469189)
  - Square Tower (historic=ruins) 2749216785 at 1.5602651, 110.3455639; Round Tower (way 269781844, historic=building) at 1.5587451, 110.3448527
  - Brooke Memorial (historic=memorial) 2415167359 at 1.5599728, 110.3451741; Heroes' Monument 2749205371 at 1.5533960, 110.3442707; "Band Stand Pavillion" 3608357127 at 1.5536759, 110.3430645
  - Fort Margherita relation 12489078 (museum + historic=fort, wikidata Q2007681) at 1.5604737, 110.3494876; Astana way 353344429 (historic=castle, Q4204300) at 1.5637683, 110.3460467
  - Murals: orang-utan murals 3670584385 / 3670584386 near 1.5597, 110.3426; "Mural Art – Trading of Local Products" 11752139828 at 1.5579911, 110.3469679; "carpenter street" artwork 6124670587 at 1.5582799, 110.3458962; house paintings (hornbill, baby orang-utan) near 1.5571–1.5577, 110.3478–110.3485
  - Food courts: Open Air Market Food Court 4971806383 (1.5595252, 110.3422634), Food Plaza 6461026291 (1.5586447, 110.3439730), D.J.H Food Court 2.0 11752115585 (Padungan side, 1.5545863, 110.3627560), two unnamed ways 423061264 / 423061265 near 1.560, 110.351–110.353 (north bank)
- No amenity=food_court named "Lau Ya Keng" was returned in the box, so it is either untagged, tagged differently (e.g. amenity=restaurant or with a different name), or missing — [Overpass API query (same)](https://overpass-api.de/api/interpreter?data=[out:json][timeout:60];(nwr["amenity"="food_court"](1.545,110.33,1.575,110.37););out%20tags%20center;)

### Overpass Turbo queries to paste at https://overpass-turbo.eu/ (bbox order is south,west,north,east)
```
[out:json][timeout:60];
// artworks and historic sites in central Kuching
(
  nwr["tourism"="artwork"](1.545,110.33,1.575,110.37);
  nwr["historic"](1.545,110.33,1.575,110.37);
);
out tags center;
```
```
[out:json][timeout:60];
// food courts, places of worship, named shops on the heritage streets
(
  nwr["amenity"~"food_court|place_of_worship|restaurant|cafe"](1.553,110.340,1.562,110.360);
  nwr["shop"]["name"](1.553,110.340,1.562,110.360);
);
out tags center;
```
```
[out:json][timeout:60];
// the named heritage streets as ways
way["highway"]["name"~"Main Bazaar|Carpenter|India|Padungan|China Street|Ewe Hai|Wayang|Tunku Abdul Rahman|Gambier"](1.545,110.33,1.575,110.37);
out geom;
```

### Inferences
- Suggested in-game credit: `Map data © OpenStreetMap contributors, available under the Open Database License (openstreetmap.org/copyright)`. A rendered game world is a "Produced Work" under ODbL (attribution needed, no share-alike on the art); any extracted dataset committed to the repo (e.g. a JSON of positions) is a derivative database and stays ODbL — this produced-work / derivative-database distinction is from the ODbL text, which the copyright page points to but does not spell out.

### Gaps
- Shop-name coverage on the heritage streets was not tallied (second query above is untested).

## Other sources: Sarawak Tourism, Flickr, Openverse, Sketchfab, old photos, aerial imagery

### Takeaway
Flickr CC and Openverse give a few hundred CC-licensed Kuching photos (mostly CC BY 2.0 / BY-SA 2.0; skip the NC/ND ones for anything kept). Sketchfab has a set of downloadable CC BY scans of exactly the project's hero places (Main Bazaar, India Street, Padungan shophouses, Old Courthouse, Square Tower, Cat monument) by one uploader; these are licensed for repo storage with credit, but under the project rule they are measurement and proportion references, not shipped meshes. The Sarawak Tourism photo library's licence text contradicts itself (CC0 vs "no commercial use"), so treat it as eyes-only. Brooke-era and colonial UK Government photos (CO 1069) are public domain and the safest historic sources.

### Cited Findings
**Sarawak Tourism Board photo library (photo.sarawaktourism.com)**
- The licence page says all photos are "licensed under the Creative Commons Zero (CC0) license" and "completely free to be used for any legal purpose", but also "Photos MUST NOT be used for commercial purpose", "The pictures Must be credited to the owner", and identifiable people may not be shown in a bad light without consent — [STB Photo License](https://photo.sarawaktourism.com/license.php)
- An STB announcement says the images can be "freely used with credit mention to Sarawak Tourism Board" by tourism partners, media, students and individuals, copyright remains with STB, and full HD downloads need registration — [STB e-newsletter](https://enewsletter.sarawaktourism.com/?p=22) (undated)

**Flickr Creative Commons**
- Flickr lists CC BY / BY-SA / BY-ND / BY-NC / BY-NC-SA / BY-NC-ND in versions 2.0 and 4.0, plus CC0 and the Public Domain Mark, browsable per licence at paths like `/creativecommons/by-2.0/`, `/creativecommons/cc0-1.0/`, `/creativecommons/pdm-1.0/` — [Flickr Creative Commons](https://www.flickr.com/creativecommons/)
- UK National Archives Sarawak photos are on Flickr Commons, tagged by piece reference, e.g. `tna:PieceReference=co1069p550` and `co1069p553` — [Flickr Commons tag CO 1069/550](https://commons.flickr.org/tags/tna:PieceReference=co1069p550/); [CO 1069/553](https://commons.flickr.org/tags/tna:PieceReference=co1069p553/)

**Openverse**
- Openverse API search "kuching" returns result_count 240 (12 pages of 20), mostly Flickr plus Wikimedia; page 1 licences: 12 CC BY, 4 CC BY-SA, 2 BY-NC-ND, 1 BY-NC, 1 BY-NC-SA — [Openverse API q=kuching](https://api.openverse.org/v1/images/?q=kuching&page_size=20)
- Adding `license_type=commercial,modification` drops NC and ND results; page 1 examples: "Kuching Waterfront" by Dustin Iskandar (CC BY 2.0, flickr.com/photos/63258847@N02/14539261873), "Kuching, Sarawak" and "Colour and Fun, Kuching, Sarawak" by Rod Waddington (CC BY-SA 2.0), "Kuching Mosque" by watchsmart (CC BY 2.0), "The Sarawak State Museum" by Shoestring (CC BY-SA 4.0, Commons) — [Openverse API commercial+modification](https://api.openverse.org/v1/images/?q=kuching&license_type=commercial,modification&page_size=20)

**Sketchfab (API search "kuching", 2026-11-28)** — [Sketchfab API search](https://api.sketchfab.com/v3/search?type=models&q=kuching&count=24)
- Uploader `db4` (display name "JFN"), all downloadable, licence label "CC Attribution", tagged #OSS: "Main Bazaar, Kuching, Sarawak" ([model](https://sketchfab.com/3d-models/none-2fd6c1720fee406299ceeee01c337a51)), "India Street, Kuching, Sarawak" ([model](https://sketchfab.com/3d-models/none-59a691ca7af3418e8def8819b0f54bde)), "Padungan Old Shophouses Kuching" ([model](https://sketchfab.com/3d-models/none-270ff673bf8349be8016b410cfa9ad15)), "Kuching Old Courthouse Complex" ([model](https://sketchfab.com/3d-models/none-28df26f63ed94c6f8dcaf4802cad78ef)), "Square Tower, Kuching" ([model](https://sketchfab.com/3d-models/none-4f67bc53476441bca0f7b7eb551e2ca0)), "KUCHING CITY CAT MONUMENT STATUE" ([model](https://sketchfab.com/3d-models/none-ec97c4ba91084c7291204ccd885c4a1d)), "Old Sarawak DUN, Kuching" ([model](https://sketchfab.com/3d-models/none-36e09677aa584c779ddad1bf07e705f9)), "DBKU (Kuching North City Hall) with Context" ([model](https://sketchfab.com/3d-models/none-9dc16f2dffa544d7aae7b8df10e9c2ba)), "Padang Merdeka" ([model](https://sketchfab.com/3d-models/none-c6bd943cb3684b2b94725da3cfdd80dd)), "Kuching Amphitheatre" ([model](https://sketchfab.com/3d-models/none-6b7669d9592e489bbf19b1b88e03a1f5)), "Hilton - Riverside, Kuching" ([model](https://sketchfab.com/3d-models/none-05e542566fc24224bf6dea7c9511ad27)), "Taman Budaya Area" ([model](https://sketchfab.com/3d-models/none-7f45347e531e4fee8e5b7cff6f194f02)), "Bintawa 'Kotak' Rivulet" ([model](https://sketchfab.com/3d-models/none-75c2218367e049f5b6572e94d3def211))
- Uploader `dpmedia`: "Masjid India Kuching" ([model](https://sketchfab.com/3d-models/none-0e1879fe73e34987939f6b7f3a7e83ce)), "Malaysia-China Friendship Park Gate" and "Dewan Bandaraya Kuching Utara" and "Wisma Salcra" are Standard licence, not downloadable (EYES-ONLY); "Batu Kawa Riverbank" is CC Attribution, downloadable ([model](https://sketchfab.com/3d-models/none-1155ed7d22384f4797e5c4a7506b1977))
- "Kuching International Airport" by `h0rnb1ll`: not downloadable, no licence listed (EYES-ONLY) — [Sketchfab API search](https://api.sketchfab.com/v3/search?type=models&q=kuching&count=24)

**Old photographs (Brooke era and Crown Colony)**
- The UK National Archives says there are no copyright restrictions on its images "either because they are Crown copyright and the copyright is waived, or the term of copyright has expired", though third-party rights such as privacy may apply — [TNA: Copyright and related rights](https://www.nationalarchives.gov.uk/terms-and-conditions/copyright/copyright-and-related-rights/) (as summarised by search; not fetched directly)
- TNA image library has Brooke-era Sarawak items in CO 1069/549, e.g. "Race day, Sarawak 1900s-1930s" (span 1900-1939) and "The private secretary's bedroom in the Astana, Kuching" — [TNA Images asset 43193](https://images.nationalarchives.gov.uk/asset/43193); [asset 14742](https://images.nationalarchives.gov.uk/asset/14742); CO 1069/550 includes a Kuching photo dated 1959 (Crown Colony, not Brooke era) — [search result summary / TNA catalogue](https://beta.nationalarchives.gov.uk/catalogue/id/C360735)
- TNA blog feature "Sarawak in pictures: a century of rule by the White Rajas" covers CO 1069 Sarawak files — [TNA Media](https://media.nationalarchives.gov.uk/index.php/sarawak-in-pictures-a-century-of-rule-by-the-white-rajas/) (HTTP 403 to fetcher; content not verified)
- Other holders: Bodleian (Anthony Brooke papers albums; digitisation/licensing not confirmed) — [Bodleian Archives](https://archives.bodleian.ox.ac.uk/repositories/2/archival_objects/733410); Wellcome Collection has Kuching items under the Public Domain Mark — [Wellcome item](https://wellcomecollection.org/works/w7ky3e8f/items); National Archives of Singapore has c.1960 Kuching photos, e.g. Secretariat Building — [NAS record](https://www.nas.gov.sg/archivesonline/photographs/record-details/b8ac14b9-1161-11e3-83d5-0050568939ad) (NAS reuse terms not checked)
- Malaysian term: photos are artistic works, life + 50 years for a known author; anonymous works 50 years from publication ("as of 2026, anonymous works published prior to 1 January 1976 are now in the public domain"); government works 50 years from publication; the 1969 Act gave photographs publication + 25 years and the 1987 Act did not revive expired copyrights — [Commons: Copyright rules by territory/Malaysia](https://commons.wikimedia.org/wiki/Commons:Copyright_rules_by_territory/Malaysia)
- UK pre-1 June 1957 photographs fall under transitional rules in CDPA 1988 Schedule 1; sources disagree on the exact calculation (50 years from creation vs other formulas) — [CDPA 1988 Sch.1 para 41](https://www.legislation.gov.uk/ukpga/1988/48/schedule/1/paragraph/41?view=plain); [TNA Copyright](https://www.nationalarchives.gov.uk/terms-and-conditions/copyright/)

**Sarawak Museum / Pustaka / state open data**
- Sarawak has a "Terms of Use Government Open Data 1.0" on data.sarawak.gov.my — [Sarawak Open Data Terms](https://data.sarawak.gov.my/home/article/view/20) (not fetched; whether it covers images is unknown)

**Aerial / satellite**
- OpenAerialMap: original copyright stays with the source, contributors grant OAM a CC BY 4.0 licence; attribution "© OIN contributors"; uploaders may add SA or NC conditions; HOT imagery from Maxar Open Data is CC BY-NC 4.0 — [OpenAerialMap Terms and License](https://openaerialmap.org/legal); [OSM Wiki: OpenAerialMap](https://wiki.openstreetmap.org/wiki/OpenAerialMap)

### Inferences
- Sarawak Tourism photos: because a game is a commercial product and the licence page says no commercial use, keep them EYES-ONLY unless STB confirms in writing.
- Sketchfab CC BY models: CC BY 4.0 (Sketchfab's "CC Attribution") lets you download, keep in the repo and redistribute with credit, e.g. `"Main Bazaar, Kuching, Sarawak #OSS" by JFN (db4) on Sketchfab, CC BY 4.0, <model URL>`. Under the project rule, use them to measure frontage widths, storey heights and roof shapes, not as shipped meshes. Malaysian freedom of panorama (s.13(2)(d)) suggests scans of public buildings and street sculpture do not infringe the buildings' copyright. Licence version and the meaning of "#OSS" were not confirmed on the model pages.
- Old photos: CO 1069 items on Flickr Commons / Commons are the safest REPO-OK historic images (PD UK Government); credit `The National Archives UK, CO 1069/<piece>`. For Malaysian-origin old photos (Sarawak Museum, newspapers), a known photographer means life + 50, so treat them as eyes-only unless their age clearly passes the term.
- OpenAerialMap: check each scene's licence; for Kuching, CC BY 4.0 scenes would be REPO-OK with "© OIN contributors"; Esri/Bing/Google satellite views are EYES-ONLY (no source here confirms otherwise).
- 360 panoramas: Mapillary 360 sequences (CC BY-SA) and Commons panoramas are the licensable options; Google Street View photo spheres and Kuula/Facebook 360s are eyes-only.

### Gaps
- Whether OpenAerialMap has any Kuching scenes was not checked.
- Sarawak Museum / Pustaka Negeri Sarawak image library reuse terms: no source found.
- Openverse's 240 result count may be a cap on anonymous API results rather than the true total (not confirmed).
- Exact CC version of the Sketchfab "CC Attribution" models and what "#OSS" means were not confirmed.
- Google Earth 3D coverage of Kuching was not confirmed.
