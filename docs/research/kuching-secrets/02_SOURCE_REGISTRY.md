# 02 · Source registry

## 1. Method

- **Searches.** Five research passes on 2026-11-29: viral, sculptures, history, folklore / food, and assets. They
  searched in English, Bahasa Malaysia (for example "tular", "patung", "arca", "bulatan", "Kuching lama"), and Chinese
  (古晋 + 爆红 / 雕像 / 旧街). Chinese searches returned little that was new.
- **Earlier research.** The two reports in `reports/` and their notes in `research_notes/` (commit `8958026`, 28 Nov
  2026) were read first and not redone. Their citations appear here with access `prior`.
- **Positions.** From the project's own OSM snapshot (`data-src/osm/kuching.json` and `pois.json`, fetched
  2026-11-14 / 15) and one Overpass query on 2026-11-29 (`overpass-api.de`, data timestamp 2026-11-28T18:50Z). ODbL,
  "© OpenStreetMap contributors".
- **Conflicts.** The coordinating session fetched sources directly where agents disagreed with the earlier reports
  (access `checked`).

## 2. Access levels and what they mean for confidence

| Access | Meaning | Can it carry VERIFIED? |
|---|---|---|
| `checked` | Fetched by the coordinating session to settle a conflict | Yes |
| `read` | Page opened and read by a research agent in this pass | Yes |
| `prior` | Cited by the 28 Nov 2026 reports and not re-opened today | Yes, if the earlier report read it; noted per entry |
| `snippet` | Only a search-engine summary was seen | No on its own: LIKELY at best |

**Correction made in this pass.** The viral-moments agent could not find the 26 Nov 2026 crocodile cordon and marked
it UNVERIFIED. The coordinating session fetched
<https://www.theborneopost.com/2026/11/26/crocodile-sighting-in-sarawak-river-prompts-safety-cordon-at-kuching-waterfront/>
and confirmed the title and the lines about the sculpture and the English Tea House. KS-07 is VERIFIED.

## 3. Confidence of the candidates

| Confidence | Count | Candidates |
|---|---|---|
| VERIFIED | 46 | KS-02, KS-05, KS-06, KS-07, KS-08, KS-10, KS-11, KS-12, KS-13, KS-14, KS-15, KS-16, KS-17, KS-18, KS-19, KS-20, KS-22, KS-23, KS-24, KS-25, KS-28, KS-30, KS-32, KS-33, KS-34, KS-35, KS-36, KS-37, KS-38, KS-41, KS-43, KS-44, KS-45, KS-46, KS-48, KS-50, KS-51, KS-54, KS-55, KS-59, KS-61, KS-64, KS-68, KS-69, KS-76, KS-77 |
| LIKELY | 19 | KS-01, KS-09, KS-31, KS-40, KS-42, KS-47, KS-49, KS-52, KS-56, KS-57, KS-65, KS-66, KS-67, KS-70, KS-71, KS-72, KS-74, KS-75, KS-79 |
| COMMUNITY REPORTED | 6 | KS-21, KS-39, KS-58, KS-62, KS-63, KS-73 |
| FOLKLORE | 4 | KS-26, KS-27, KS-29, KS-60 |
| UNVERIFIED | 4 | KS-03, KS-04, KS-53, KS-78 |

## 4. Platform and access limitations

| Platform | Status | Effect |
|---|---|---|
| Facebook (groups and pages, including Sarawak Roads Update and old-Kuching groups), TikTok, Instagram, Threads | Login-walled; **not accessed, not bypassed** | Memes, roadside clips, the Lucky cats' locations and TAKUT's status are unchecked |
| Google Maps / Street View / Earth | Eyes-only by project rule; not used for any fact or position | |
| Mapillary | Not reachable through the research tools | Use it in a later pass for positions (CC BY-SA 4.0) |
| Sarawak Tribune | Fetches often timed out; some date banners show crawl dates | Those entries are `snippet` with "date unreliable" |
| Malay Mail, TVS, Atlas Obscura, Mixamo help | 403 on some fetches | |
| Smithsonian 3D | 500 | |
| Wikimedia Commons API | 429 part-way through | Some licences not retrieved (05 §6) |
| UMS e-prints (Batu Buaya PDF) | Did not decode | |
| Pustaka Negeri Sarawak, Sarawak Museum photo catalogues | Not reachable | KS6 photo licences are open |

## 5. Every source cited by a candidate

Sorted by publisher, then date. "Used by" gives the candidate and the role (primary, secondary, media). The
`research_notes/` files hold further background sources that no candidate in this package depends on.

| # | Publisher | Source | Published | Access | Used by | Notes |
|---|---|---|---|---|---|---|
| 1 | 360tour.asia | <https://360tour.asia/the-cat-family-iconic-cat-monument-of-kuching-city/> | null | prior | KS-45 (primary) |  |
| 2 | 360tour.asia | <https://360tour.asia/scrap-metal-cat-sculpture-at-kuching-esplanade-in-jalan-gambir-kuching/> | null | prior | KS-46 (primary) |  |
| 3 | 360tour.asia | <https://360tour.asia/kucing-kucing-the-nine-bronze-cat-sculpture-of-kuching-waterfront/> | null | prior | KS-47 (primary) |  |
| 4 | 360tour.asia | <https://360tour.asia/the-mouse-deer-and-the-crocodile-wall-sculpture-at-kuching-waterfront/> | null | prior | KS-49 (primary) |  |
| 5 | atlasobscura.com | <https://www.atlasobscura.com/articles/kuching-cat-museum> | null | snippet | KS-79 (primary) | 403 on fetch |
| 6 | bernama.com | <https://www.bernama.com/en/news.php?id=2105066> | null | snippet | KS-63 (secondary) |  |
| 7 | borneohistory.net | <https://borneohistory.net/rail-roads-coal-and-infrastructure-in-kuching/> | null | prior | KS-55 (secondary) |  |
| 8 | ceravasarawak.com | <https://ceravasarawak.com/electra-house-on-this-spot-once-stood/> | 2019-07-01 | read | KS-22 (primary) |  |
| 9 | cinematreasures.org | <https://cinematreasures.org/theaters/48383> | null | read | KS-19 (primary) |  |
| 10 | commons.wikimedia.org | <https://commons.wikimedia.org/wiki/File:The_Sarawak_Government_Railway_locomotive_named_Bulan.jpg> | 1915-1931 | read | KS-55 (media) | Public domain |
| 11 | commons.wikimedia.org | <https://commons.wikimedia.org/wiki/File:Satok_Bridge.jpg> | 2023-08-13 | read | KS-17 (media) | CC BY-SA 4.0 (modern) |
| 12 | commons.wikimedia.org | <https://commons.wikimedia.org/wiki/File:Kuching_-_Remnant_railway_line_near_Brooke_Dockyard_(Nov._2023).jpg> | 2023-11-02 | read | KS-55 (media) | CC BY-SA 4.0 |
| 13 | commons.wikimedia.org | <https://commons.wikimedia.org/wiki/File:Satok_Suspension_Bridge.jpg> | 2024-07-26 | read | KS-17 (media) | CC BY-SA 4.0 (modern) |
| 14 | commons.wikimedia.org | <https://commons.wikimedia.org/wiki/File:Electra_House,_Kuching,_Sarawak,_Malaysia.jpg> | 2026-05-09 | read | KS-22 (media) | CC BY 4.0 (modern) |
| 15 | commons.wikimedia.org | <https://commons.wikimedia.org/wiki/File:CO_1069-549-01_(7937480842).jpg> | null | read | KS-17 (media) | UK National Archives CO 1069, "No restrictions" per Commons metadata: the original bridge |
| 16 | commons.wikimedia.org | <https://commons.wikimedia.org/wiki/File:Kuching_Electrical_Power_Station_1922.jpg> | null | snippet | KS-22 (media) | Licence not retrieved (Commons API 429); probably CO 1069, confirm |
| 17 | commons.wikimedia.org | <https://commons.wikimedia.org/wiki/Category:River_taxis_in_Kuching> | null | prior | KS-34 (media) | 13 files; check each licence |
| 18 | commons.wikimedia.org | <https://commons.wikimedia.org/wiki/Category:Cat_statues,_Jalan_Tunku_Abdul_Rahman> | null | prior | KS-45 (media) | 16 files; check each licence |
| 19 | commons.wikimedia.org | <https://commons.wikimedia.org/wiki/Category:Hong_San_Si_Temple,_Kuching> | null | prior | KS-60 (media) | 33 files |
| 20 | dayakdaily.com | <https://dayakdaily.com/miniature-spiderman-charms-the-crowd-at-kuching-waterfront> | 2018-11-18 | read | KS-01 (secondary), KS-02 (primary) | Mentions other costumed performers at the Waterfront |
| 21 | dayakdaily.com | <https://dayakdaily.com/mile-15-kuching-serian-road-roundabout-hazardous-to-traffic-jkr-told> | 2019-01-16 | read | KS-41 (primary) |  |
| 22 | dayakdaily.com | <https://dayakdaily.com/giant-black-and-white-cat-kuchings-new-insta-star> | 2019-09-07 | read | KS-10 (primary) |  |
| 23 | dayakdaily.com | <https://dayakdaily.com/https-dayakdaily-com-free-green-public-transport-for-sarawakians> | 2020-03-09 | read | KS-58 (primary) | Advertorial |
| 24 | dayakdaily.com | <https://dayakdaily.com/spot-the-cat-glowing-in-the-dark-at-petra-jaya> | 2021-01-25 | read | KS-11 (primary) |  |
| 25 | dayakdaily.com | <https://dayakdaily.com/where-are-the-baby-orang-utans> | 2022-07-01 | read | KS-12 (primary) |  |
| 26 | dayakdaily.com | <https://dayakdaily.com/gula-apong-ice-cream-that-makes-you-go-belum-try-belum-tau-sekali-try-hari-hari-mau> | 2022-07-02 | read | KS-69 (primary) |  |
| 27 | dayakdaily.com | <https://dayakdaily.com/mbks-takes-ownership-of-kenyalang-interchange-hornbill-statue-lights-up-officially-tonight> | 2022-07-20 | prior | KS-43 (primary) |  |
| 28 | dayakdaily.com | <https://dayakdaily.com/darul-hana-musical-fountain-to-take-short-break-july-28-31-for-lighting-system-upgrade> | 2023 | snippet | KS-35 (secondary) |  |
| 29 | dayakdaily.com | <https://dayakdaily.com/jkr-to-inform-public-of-temporary-measures-to-ease-kuching-samarahan-expressway-jams-this-week> | 2023-01-05 | read | KS-05 (primary) | Nickname and cause |
| 30 | dayakdaily.com | <https://dayakdaily.com/4m-tall-durian-sculpture-at-serian-durian-piazza-ripens-after-3-years> | 2023-01-15 | read | KS-50 (primary) |  |
| 31 | dayakdaily.com | <https://dayakdaily.com/the-story-behind-serian-towns-water-buffalo-statue-with-unique-facial-expression> | 2023-03-05 | read | KS-15 (primary) |  |
| 32 | dayakdaily.com | <https://dayakdaily.com/lorong-cathay-is-part-of-us-says-third-generation-vendor-at-kuchings-nostalgic-hot-spot> | 2023-08-12 | read | KS-20 (primary) |  |
| 33 | dayakdaily.com | <https://dayakdaily.com/the-remarkable-history-and-heartfelt-memories-of-kuchings-beloved-satok-suspension-bridge> | 2023-08-31 | read | KS-17 (primary) |  |
| 34 | dayakdaily.com | <https://dayakdaily.com/third-generation-vendor-keeps-legacy-of-ah-yong-abc-and-ice-kantong-alive-at-wayang-street> | 2023-12-03 | read | KS-32 (primary) |  |
| 35 | dayakdaily.com | <https://dayakdaily.com/century-old-watchtower-in-kuchings-open-air-market-seeks-revitalization-as-tourism-gem> | 2024-03-15 | read | KS-22 (primary) |  |
| 36 | dayakdaily.com | <https://dayakdaily.com/kuchings-urban-legends-ghostly-apparitions-paying-with-leaves> | 2024-05 | prior | KS-29 (primary) | Cited by the earlier report for the red umbrella and the Satok - Kudei road; not re-opened |
| 37 | dayakdaily.com | <https://dayakdaily.com/mbks-mayor-addresses-kuching-white-cat-statue-outfit-no-intention-to-disrespect-iban-heritage> | 2024-05-31 | read | KS-36 (primary) |  |
| 38 | dayakdaily.com | <https://dayakdaily.com/from-stall-to-beloved-institution-the-story-of-kuchings-beloved-old-rex-cucur-udang> | 2024-10-03 | read | KS-33 (primary) |  |
| 39 | dayakdaily.com | <https://dayakdaily.com/a-touch-of-gold-for-the-serian-durian-statue-and-a-chinese-hat-for-the-dumbfounded-buffalo> | 2025-03-05 | read | KS-15 (secondary), KS-50 (primary) |  |
| 40 | dayakdaily.com | <https://dayakdaily.com/all-joy-bakery-to-bid-farewell-after-april-30-as-kuchingnites-flock-for-one-last-taste-of-nostalgia> | 2025-04 | prior | KS-59 (primary) |  |
| 41 | dayakdaily.com | <https://dayakdaily.com/nine-river-taxis-in-kuching-go-electric-powered-by-swaks-first-floating-solar-charging-station> | 2025-08-18 | read | KS-34 (primary) |  |
| 42 | dayakdaily.com | <https://dayakdaily.com/lucky-kuching-cat-statues-to-grace-city-streets-form-vibrant-photo-worthy-trail/> | 2025-11-11 | read | KS-14 (primary) |  |
| 43 | dayakdaily.com | <https://dayakdaily.com/spotted-the-lucky-cats-new-statues-pop-up-around-kuching-through-csr-initiative/> | 2026-01-11 | read | KS-14 (primary) |  |
| 44 | dayakdaily.com | <https://dayakdaily.com/bintawa-roundabout-transformed-into-heritage-landmark-with-kotak-boat-tribute/> | 2026-04-30 | read | KS-13 (primary) |  |
| 45 | dayakdaily.com | <https://dayakdaily.com/kids-could-end-up-being-eaten-minister-urges-action-after-viral-video-shows-crocodile-hunting-pigeon-at-kuching-waterfront/> | 2026-06-19 | read | KS-07 (primary) |  |
| 46 | dayakdaily.com | <https://dayakdaily.com/pbk-proposes-contraflow-lane-to-ease-kuching-samarahan-expressway-traffic-jam> | null | snippet | KS-05 (secondary) |  |
| 47 | dayakdaily.com | <https://dayakdaily.com/mbks-to-revive-wwii-clock-tower-build-heritage-war-trail-to-keep-history-alive> | null | prior | KS-51 (primary) |  |
| 48 | dayakdaily.com | <https://dayakdaily.com/hungry-ghost-festival-the-dos-and-donts> | null | snippet | KS-65 (secondary) |  |
| 49 | dayakdaily.com | <https://dayakdaily.com/swiftlet-farming-in-towns-a-no-no-says-deputy-minister> | null | snippet | KS-72 (secondary) |  |
| 50 | dbku.sarawak.gov.my | <https://dbku.sarawak.gov.my/page-0-424-408-tid.html> | null | read | KS-64 (primary) |  |
| 51 | elephant-krill-94x3.squarespace.com | <https://elephant-krill-94x3.squarespace.com/kenyalang-park-collective-memories/history-of-kenyalang-park> | null | read | KS-21 (primary) | Borneo Architecture Journal on a Squarespace preview host; find its canonical domain before citing it publicly |
| 52 | en.syok.my | <https://en.syok.my/News/kuching-authorities-maui-wowie-trend-rm1500-fine> | null | snippet | KS-75 (secondary) |  |
| 53 | en.wikipedia.org | <https://en.wikipedia.org/wiki/Satok_Suspension_Bridge> | null | read | KS-17 (primary) |  |
| 54 | en.wikipedia.org | <https://en.wikipedia.org/wiki/Mount_Santubong> | null | read | KS-26 (primary), KS-27 (primary) |  |
| 55 | en.wikipedia.org | <https://en.wikipedia.org/wiki/Brooke_Memorial> | null | prior | KS-48 (primary) |  |
| 56 | en.wikipedia.org | <https://en.wikipedia.org/wiki/Sarawak_Railway_Line> | null | prior | KS-55 (primary) |  |
| 57 | en.wikipedia.org | <https://en.wikipedia.org/wiki/Hong_San_Si_Temple> | null | prior | KS-60 (primary) |  |
| 58 | en.wikipedia.org | <https://en.wikipedia.org/wiki/Sarawak_Malay> | null | read | KS-68 (primary) |  |
| 59 | en.wikipedia.org | <https://en.wikipedia.org/wiki/Kuching_Cat_Museum> | null | snippet | KS-79 (secondary) |  |
| 60 | eprints.ums.edu.my | <https://eprints.ums.edu.my/id/eprint/31245/1/Tapak%20Batu%20Buaya%2C%20Santubong%20dari%20sudut%20Arkeologi.pdf> | 2017 | snippet | KS-27 (secondary) | PDF would not decode |
| 61 | etawau.com | <https://www.etawau.com/Geography/Sarawak/01_Kuching/District_Kuching/Kuching/PlacesToGo/HistoricalHeritage/VanishingKuching.htm> | null | read | KS-19 (secondary), KS-25 (primary) | 1952 night photo, copyright eTawau (eyes-only) |
| 62 | freemalaysiatoday.com | <https://www.freemalaysiatoday.com/category/nation/2016/08/29/swat-on-standby-to-trap-three-crocs-at-kuching-waterfront> | 2016-08-29 | read | KS-07 (primary) |  |
| 63 | freemalaysiatoday.com | <https://www.freemalaysiatoday.com/category/leisure/2018/10/14/kek-lapis-saluting-its-sweet-heritage/> | 2018-10-14 | snippet | KS-70 (primary) |  |
| 64 | freemalaysiatoday.com | <https://www.freemalaysiatoday.com/category/leisure/2019/07/14/travelling-to-kuching-catch-the-7-kitschy-cat-statues-there> | 2019-07-14 | prior | KS-10 (secondary), KS-45 (primary) |  |
| 65 | freemalaysiatoday.com | <https://www.freemalaysiatoday.com/category/2020/01/21/mount-santubong-legendary-mountain-of-a-princess> | 2020-01-21 | snippet | KS-26 (secondary) |  |
| 66 | happycow.net | <https://www.happycow.net/reviews/ceylonese-restaurant-sdn-bhd-kuching-351475> | null | snippet | KS-31 (secondary) |  |
| 67 | hype.my | <https://hype.my/video-toyota-vios-with-christmas-led-lights-spotted-spreading-festive-joy-in-sarawak> | 2024-12-05 | read | KS-38 (primary) |  |
| 68 | johorkaki.blogspot.com | <https://johorkaki.blogspot.com/2025/03/cendol-ah-yong-abc-at-hong-san-si.html> | 2025-03-25 | read | KS-32 (secondary) |  |
| 69 | kajomag.com | <https://kajomag.com/sarawakian-ghost-stories-probably-never-heard/> | 2025-03-18 | read | KS-29 (primary), KS-78 (primary) | 1960s setting, heads for the pillars, nurse buried in red, hitching rides; not the umbrella or the route |
| 70 | kajomag.com | <https://kajomag.com/your-complete-guide-to-sarawak-teh-c-peng-special/> | null | snippet | KS-67 (secondary) |  |
| 71 | kuchingborneo.info | <https://kuchingborneo.info/satok-weekend-market-kuching> | 2018-02-20 | read | KS-64 (primary) |  |
| 72 | kuchingborneo.info | <https://kuchingborneo.info/?p=12452> | null | prior | KS-71 (primary) | Thousands of red lanterns before CNY on Carpenter Street (earlier report) |
| 73 | lalamove.com | <https://www.lalamove.com/en-my/blog/sarawak-phrases-you-can-use-in-daily-life> | null | prior | KS-68 (secondary) |  |
| 74 | lonelyplanet.com | <https://www.lonelyplanet.com/points-of-interest/darul-hana-musical-fountain/1630977> | null | prior | KS-35 (secondary) |  |
| 75 | malaymail.com | <https://malaymail.com/news/life/2024/08/19/hundreds-grapple-with-ghosts-at-kuchings-shang-ti-temple/147469> | 2024-08-19 | snippet | KS-65 (primary) |  |
| 76 | malaymail.com | <https://www.malaymail.com/news/malaysia/2024/12/29/kuching-south-mayor-explains-quick-change-festive-makeover-of-citys-iconic-white-cat-statue/161473> | 2024-12-29 | read | KS-36 (secondary) |  |
| 77 | malaymail.com | <https://www.malaymail.com/news/life/2025/04/29/final-taste-of-nostalgia-as-kuchings-beloved-all-joy-bakery-closes-after-43-years/174947> | 2025-04-29 | prior | KS-59 (primary) |  |
| 78 | malaymail.com | <https://www.malaymail.com/news/malaysia/2025/08/31/kuchings-iconic-river-boat-goes-green-with-electric-powered-penambang-fleet-under-smart-city-plan/189520> | 2025-08-31 | snippet | KS-34 (secondary) |  |
| 79 | malaymail.com | <https://www.malaymail.com/news/life/2026/03/12/sarawaks-traditional-layer-cake-gets-luxe-makeover-with-rm1800-kek-lapis-sultan/212420> | 2026-03-12 | snippet | KS-70 (secondary) |  |
| 80 | malaymail.com | <https://www.malaymail.com/news/malaysia/2026/06/19/as-pigeon-munching-croc-settles-near-kuching-floating-mosque-sarawak-minister-urges-forestry-agency-to-act/224420> | 2026-06-19 | snippet | KS-07 (secondary) |  |
| 81 | malaysia-traveller.com | <https://www.malaysia-traveller.com/MBKS-Pictorial-Gallery.html> | null | snippet | KS-56 (secondary) |  |
| 82 | malaysia-traveller.com | <https://www.malaysia-traveller.com/Santubong-Archaeological-Park.html> | null | read | KS-61 (secondary) |  |
| 83 | mothership.sg | <https://mothership.sg/2020/08/nasi-lemak-kuching-dog/> | 2020-08 | snippet | KS-39 (primary) |  |
| 84 | mothership.sg | <https://mothership.sg/2023/03/buffalo-statue-sarawak-expression> | 2023-03-07 | read | KS-15 (secondary) |  |
| 85 | museum.sarawak.gov.my | <https://museum.sarawak.gov.my/web/subpage/webpage_view/786> | null | read | KS-61 (primary) |  |
| 86 | newsarawaktribune.com.my | <https://newsarawaktribune.com.my/?p=303791> | null | snippet | KS-66 (secondary) |  |
| 87 | newsarawaktribune.com.my | <https://www.newsarawaktribune.com.my/?p=102169> | null | snippet | KS-72 (primary) |  |
| 88 | nst.com.my | <https://nst.com.my/news/nation/2021/07/709029/spider-man-turns-iron-man-complete-his-covid-19-vaccination-kuchings-kozi> | 2021-07 | snippet | KS-03 (secondary) |  |
| 89 | penang-traveltips.com | <https://penang-traveltips.com/malaysia/sarawak/kuching/satok-sunday-market.htm> | null | snippet | KS-16 (secondary) | Photo dated 3 Oct 2004; copyright the author (eyes-only) |
| 90 | penang-traveltips.com | <https://penang-traveltips.com/malaysia/sarawak/kuching/old-fire-brigade-station-lookout-tower.htm> | null | read | KS-22 (secondary) |  |
| 91 | pressreader.com | <https://www.pressreader.com/malaysia/the-borneo-post/20181227/281870119555518> | 2018-12-27 | snippet | KS-63 (primary) |  |
| 92 | sarawak.gov.my | <https://sarawak.gov.my/ebook/Sarawak_Tourism/Visitor_Guide/files/basic-html/page53.html> | 2014 | read | KS-18 (secondary) |  |
| 93 | sarawak.gov.my | <https://www.sarawak.gov.my/web/home/news_view/119/2349> | null | snippet | KS-04 (primary) |  |
| 94 | sarawakheritagesociety.com | <https://sarawakheritagesociety.com/a-link-to-a-post-by-a-heritage-concerned-sarawakian/> | 2014-12-14 | read | KS-25 (primary) |  |
| 95 | sarawaktourism.com | <https://sarawaktourism.com/blog/sarawaks-famous-3-layer-tea-for-iftar> | null | snippet | KS-67 (primary) |  |
| 96 | sarawaktribune.com | <https://sarawaktribune.com/?p=393337> | null | snippet | KS-01 (primary), KS-02 (secondary) | Fetch timed out 3 times; publication date not shown |
| 97 | sarawaktribune.com | <https://www.sarawaktribune.com/?p=46495> | null | snippet | KS-23 (secondary) |  |
| 98 | sarawaktribune.com | <https://www.sarawaktribune.com/?p=222687> | null | snippet | KS-28 (secondary) |  |
| 99 | sarawaktribune.com | <https://www.sarawaktribune.com/?p=148912> | null | snippet | KS-31 (primary) | Page date unreliable |
| 100 | sarawaktribune.com | <https://sarawaktribune.com/?p=421248> | null | prior | KS-54 (primary) |  |
| 101 | sarawaktribune.com | <https://www.sarawaktribune.com/?p=146780> | null | snippet | KS-69 (secondary) |  |
| 102 | says.com | <https://says.com/my/seismik/video-kereta-lowered-sangat-cara-lelaki-ini-lepasi-bonggol-undang-tawa-ramai> | 2022-04-15 | read | KS-06 (secondary) | Not a Kuching item: do not conflate |
| 103 | says.com | <https://says.com/my/fun/serian-buffalo-statue-viral> | 2023-03-06 | read | KS-15 (primary) |  |
| 104 | says.com | <https://says.com/my/lifestyle/kolo-mee-vendor-says-business-improved-going-viral-kuching> | 2025-04 | snippet | KS-74 (primary) |  |
| 105 | says.com | <https://says.com/my/berita/dbku-kutuk-individu-panjat-papan-tanda-tiang-lampu-demi-trend-tiktok-di-kuching> | 2025-11 | snippet | KS-75 (primary) |  |
| 106 | scmp.com | <https://www.scmp.com/lifestyle/food-drink/article/3099753/why-sarawak-laksa-foodies-perfect-dish-and-one-place-where> | 2020 | snippet | KS-30 (secondary) |  |
| 107 | seasia.co | <https://seasia.co/2026/10/28/inside-kuching-the-city-of-cats-in-malaysian-borneo> | 2026-10-28 | snippet | KS-53 (primary) |  |
| 108 | serian.sarawak.gov.my | <https://serian.sarawak.gov.my/web/subpage/news_view/1037> | 2025-06 | read | KS-50 (secondary) | Tarat roundabout durian crash |
| 109 | streetartcities.com | <https://streetartcities.com/cities/kuching/markers/fd7061b8-63c4-4984-80f6-2fa569afa3db> | null | read | KS-44 (secondary) |  |
| 110 | theborneopost.com | <https://www.theborneopost.com/2009/12/27/torn-down-and-up-in-flames/> | 2009-12-27 | snippet | KS-25 (secondary) |  |
| 111 | theborneopost.com | <https://www.theborneopost.com/2010/01/23/traders-bemoan-poor-business-at-new-site/> | 2010-01-23 | snippet | KS-25 (secondary) |  |
| 112 | theborneopost.com | <https://www.theborneopost.com/2012/07/22/spotlight-on-sarawaks-silver-screen-player/4/> | 2012-07-22 | read | KS-18 (secondary) |  |
| 113 | theborneopost.com | <https://www.theborneopost.com/2013/01/13/kotaks-sailing-into-sunset/> | 2013-01-13 | snippet | KS-13 (secondary) |  |
| 114 | theborneopost.com | <https://www.theborneopost.com/2014/04/29/zacharevic-moves-on-to-five-more-masterpieces-on-kuching-walls/> | 2014-04-29 | read | KS-12 (primary) |  |
| 115 | theborneopost.com | <https://www.theborneopost.com/2016/04/01/star-cineplex-closing-on-april-30/> | 2016-04-01 | read | KS-18 (primary) |  |
| 116 | theborneopost.com | <https://www.theborneopost.com/2016/04/01/grab-a-piece-of-star-cineplex-kuching/> | 2016-04-01 | read | KS-18 (primary) |  |
| 117 | theborneopost.com | <https://www.theborneopost.com/?p=633092> | 2016-12-08 | read | KS-27 (primary) |  |
| 118 | theborneopost.com | <https://www.theborneopost.com/2018/11/17/unearthed-railway-track-proof-trains-once-ran-here/> | 2018-11-17 | prior | KS-55 (primary) |  |
| 119 | theborneopost.com | <https://www.theborneopost.com/2019/06/29/saying-farewell-to-kuchings-iconic-ting-ting-supermarket/> | 2019-06-29 | snippet | KS-57 (primary) |  |
| 120 | theborneopost.com | <https://www.theborneopost.com/2019/09/05/small-roundabouts-in-batu-kawah-new-township-confusing/> | 2019-09-05 | snippet | KS-04 (secondary) |  |
| 121 | theborneopost.com | <https://www.theborneopost.com/2019/10/26/only-8-15pm-show-time-for-darul-hana-musical-fountain-until-nov-3/> | 2019-10-26 | snippet | KS-35 (primary) |  |
| 122 | theborneopost.com | <https://www.theborneopost.com/2021/03/26/dbku-to-allow-only-three-ramadan-bazaars/> | 2021-03-26 | snippet | KS-66 (primary) |  |
| 123 | theborneopost.com | <https://www.theborneopost.com/2022/06/29/sarawakian-grab-rider-goes-viral-with-gibberish-tiktok-videos-confuses-users-with-his-language-video/> | 2022-06-29 | snippet | KS-40 (primary) |  |
| 124 | theborneopost.com | <https://www.theborneopost.com/2022/07/06/mayor-wee-upset-over-orangutan-mural-being-painted-over/> | 2022-07-06 | snippet | KS-12 (secondary) |  |
| 125 | theborneopost.com | <https://www.theborneopost.com/2022/07/09/vandalism-and-a-communal-pride-for-public-property/> | 2022-07-09 | read | KS-12 (secondary) |  |
| 126 | theborneopost.com | <https://www.theborneopost.com/2022/07/17/netizens-go-ape-over-couple-eating-giant-banana-at-kuching-waterfront/?amp> | 2022-07-17 | read | KS-77 (primary) |  |
| 127 | theborneopost.com | <https://www.theborneopost.com/2024/05/09/kuching-km-zero-new-monument-unveiled-to-be-located-near-darul-hana-bridge/> | 2024-05-09 | prior | KS-48 (secondary) |  |
| 128 | theborneopost.com | <https://www.theborneopost.com/?p=1192502> | 2024-06-15 | read | KS-62 (primary) |  |
| 129 | theborneopost.com | <https://www.theborneopost.com/2025/05/18/why-taxis-fare-better-in-some-other-countries/> | 2025-05-18 | snippet | KS-73 (primary) |  |
| 130 | theborneopost.com | <https://www.theborneopost.com/2025/07/05/down-empty-corridors-kuchings-abandoned-malls/> | 2025-07-05 | read | KS-22 (primary), KS-23 (primary), KS-54 (primary) |  |
| 131 | theborneopost.com | <https://www.theborneopost.com/?p=1273001> | 2025-08-19 | read | KS-34 (primary) |  |
| 132 | theborneopost.com | <https://www.theborneopost.com/2026/02/04/tradition-meets-pop-culture-in-kuchings-chinese-new-year-decorations/> | 2026-02-04 | read | KS-71 (secondary) | Names Kenyalang Market and CityOne decorations, not the old town |
| 133 | theborneopost.com | <https://www.theborneopost.com/2026/03/24/new-road-proposed-to-ease-tupong-traffic-congestion/> | 2026-03-24 | snippet | KS-04 (primary) |  |
| 134 | theborneopost.com | <https://www.theborneopost.com/2026/04/05/abdul-karim-dock-lane-mural-boosts-kuchings-identity-and-tourism-appeal/> | 2026-04-05 | snippet | KS-52 (primary) |  |
| 135 | theborneopost.com | <https://www.theborneopost.com/2026/04/11/an-enduring-love-for-kuching-kolo-mee/> | 2026-04-11 | snippet | KS-67 (secondary) |  |
| 136 | theborneopost.com | <https://www.theborneopost.com/?p=1318595> | 2026-04-30 | read | KS-13 (primary) |  |
| 137 | theborneopost.com | <https://www.theborneopost.com/2026/11/26/crocodile-sighting-in-sarawak-river-prompts-safety-cordon-at-kuching-waterfront/> | 2026-11-26 | checked | KS-07 (primary) | Title and the "near the iconic crocodile sculpture" and English Tea House lines confirmed by direct fetch (the research agent had marked it unverified); the lede says Nov 23, the body "last night" |
| 138 | therakyatpost.com | <https://www.therakyatpost.com/trpbm/viral/2025/01/08/artis-tempatan-touch-up-semula-muka-patung-kucing-di-sarawak-gara-gara-mata-terlalu-garang/> | 2025-01-08 | read | KS-08 (primary) |  |
| 139 | therakyatpost.com | <https://www.therakyatpost.com/news/malaysia/2025/04/02/watch-uncle-eating-grass-at-kuching-traffic-light-a-story-that-broke-hearts/> | 2025-04-02 | read | KS-76 (primary) |  |
| 140 | thesmartlocal.com | <https://thesmartlocal.com/malaysia/dog-queues-nasi-lemak/> | null | snippet | KS-39 (secondary) |  |
| 141 | thestar.com.my | <https://www.thestar.com.my/news/community/2007/02/05/new-look-for-buses> | 2007-02-05 | read | KS-58 (primary) |  |
| 142 | thestar.com.my | <https://www.thestar.com.my/news/community/2012/12/09/market-consigned-to-history> | 2012-12-09 | read | KS-16 (primary) |  |
| 143 | thestar.com.my | <https://www.thestar.com.my/news/community/2013/01/02/history-ends-on-gloomy-day> | 2013-01-02 | read | KS-16 (primary) |  |
| 144 | thestar.com.my | <https://www.thestar.com.my/news/community/2013/09/14/city-unveils-iconic-landmark-to-commemorate-swaks-golden-jubilee> | 2013-09-14 | read | KS-42 (primary) |  |
| 145 | thestar.com.my | <https://www.thestar.com.my/news/nation/2015/05/31/yesssssss-to-swak-laksa-anthony-bourdain-spreads-his-love-for-dish-via-social-media> | 2015-05-31 | read | KS-30 (primary) |  |
| 146 | thestar.com.my | <https://www.thestar.com.my/metro/metro-news/2018/10/16/new-attraction-in-kuching-set-to-boost-tourism/> | 2018-10-16 | snippet | KS-35 (primary) |  |
| 147 | thestar.com.my | <https://www.thestar.com.my/news/nation/2021/05/21/kuching-finally-gets-cat-on-a-wall> | 2021-05-21 | read | KS-44 (primary) |  |
| 148 | thestar.com.my | <https://www.thestar.com.my/news/nation/2021/06/25/pictures-of-spider-man-getting-vaccinated-in-kuching-being-circulated-on-social-media> | 2021-06-25 | snippet | KS-03 (primary) |  |
| 149 | thestar.com.my | <https://www.thestar.com.my/news/nation/2021/07/16/i-love-you-3000-iron-man-appears-at-kuching-ppv-to-spread-cheer---and-get-his-vaccine-shot> | 2021-07-16 | snippet | KS-03 (primary) |  |
| 150 | thestar.com.my | <https://www.thestar.com.my/news/nation/2022/07/18/roundabouts-to-traffic-lights-along-kuching-samarahan-route-to-be-done-in-15-months-time> | 2022-07-18 | snippet | KS-05 (secondary) |  |
| 151 | thestar.com.my | <https://www.thestar.com.my/news/nation/2025/01/08/heritage-town-aglow-in-cny-lanterns> | 2025-01-08 | snippet | KS-71 (primary) | Heritage-town lanterns; location from the snippet |
| 152 | thestar.com.my | <https://www.thestar.com.my/aseanplus/aseanplus-news/2026/09/22/sarawaks-famous-puteri-santubong-legend-reimagined-for-a-new-generation-at-istana-budaya-this-december> | 2026-09-22 | snippet | KS-26 (secondary) |  |
| 153 | thevibes.com | <https://www.thevibes.com/index.php/articles/news/103680/super-low-bezza-gets-stuck-on-speed-bump-at-entrance-to-bank-car-park> | 2024-10-10 | read | KS-06 (primary) |  |
| 154 | thevibes.com | <https://www.thevibes.com/index.php/articles/lifestyles/125165/furry-officer-laid-to-rest-as-kuching-traffic-police-mourn-beloved-stray-cat-video> | 2026-07-18 | read | KS-37 (primary) |  |
| 155 | ukas.sarawak.gov.my | <https://ukas.sarawak.gov.my/web/subpage/news_view/32090> | null | snippet | KS-14 (secondary) |  |
| 156 | utusan.com.my | <https://www.utusan.com.my/?p=10658> | null | snippet | KS-29 (secondary) | Film adaptation |
| 157 | utusansarawak.com.my | <https://utusansarawak.com.my/?p=21300> | 2021-02-09 | read | KS-11 (primary) |  |
| 158 | utusansarawak.com.my | <https://utusansarawak.com.my/?p=72309> | 2025-01-21 | read | KS-09 (primary) |  |
| 159 | utusansarawak.com.my | <https://utusansarawak.com.my/a-decorative-kangaroo-currently-sick-undergoing-treatment-at-the-hospital/> | 2025-01-21 | read | KS-09 (secondary) |  |
| 160 | utusansarawak.com.my | <https://utusansarawak.com.my/kangaroo-come-home> | 2025-01-22 | read | KS-09 (primary) | Reinstallation; the Mile 3, 11 pm and broken-leg details are on the 21 Jan pages |
| 161 | utusansarawak.com.my | <https://utusansarawak.com.my/visit-to-open-air-market-highlights-public-transport-progress-and-challenges/> | 2025-07-23 | read | KS-24 (primary) |  |
| 162 | utusansarawak.com.my | <https://utusansarawak.com.my/?p=112117> | null | snippet | KS-24 (secondary) |  |
| 163 | utusansarawak.com.my | <https://utusansarawak.com.my/?p=51115> | null | snippet | KS-56 (primary) |  |
| 164 | vulcanpost.com | <https://vulcanpost.com/817643/takut-haunted-house-entertainment-kuching-sarawak> | 2023-02-21 | read | KS-28 (primary) |  |
| 165 | wanderlog.com | <https://wanderlog.com/place/details/1280243> | null | snippet | KS-33 (secondary) |  |
| 166 | worldofbuzz.com | <https://worldofbuzz.com/iconic-cat-statue-in-kuching-faces-controversy-after-early-cny-makeover-so-soon-after-christmas> | 2024-12-29 | read | KS-08 (secondary), KS-36 (primary) |  |
