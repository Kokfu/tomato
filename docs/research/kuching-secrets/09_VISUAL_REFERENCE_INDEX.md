# 09 · Visual reference index and modelling briefs

**Links only. Nothing was downloaded.**
- Material marked *eyes-only* (news, blogs, social media, Google) may be looked at while modelling. It may not be
  saved in the repo or traced.
- Commons, Mapillary and public-domain archives may be kept with attribution (05 §6).
- No researcher in this pass viewed the photos themselves. Several appearance details therefore come from article text
  and are marked "from text".

## 1. Reference index by candidate

| ID | Subject | Front / main | Side / rear | Setting and scale | Day / night, then / now | Licence of what is linked |
|---|---|---|---|---|---|---|
| KS-07 | Crocodiles | No photo of the 2026 animal; DayakDaily 19 Jun 2026 video stills (eyes-only) | - | Existing in-game terrace and floating mosque | Night; only eyes and nostrils above water (general knowledge) | eyes-only |
| KS-08 / 36 | Great Cat | [Commons: Padungan Roundabout](https://commons.wikimedia.org/wiki/Category:Cat_statues,_Padungan_Roundabout) | same | Already modelled (`padungan.ts`) | Then: "garang" eyes (from text; the earlier report says red-rimmed); now: electric blue (Rakyat Post 8 Jan 2025, eyes-only); outfits by festival | per file / eyes-only |
| KS-10 | Climbing cat | DayakDaily 7 Sep 2019 (eyes-only) | - | About 3 m, on a street tree (from text) | 2019 only | eyes-only |
| KS-17 | Satok bridge | [CO 1069-549-01](https://commons.wikimedia.org/wiki/File:CO_1069-549-01_(7937480842).jpg) (then) | [Satok Suspension Bridge.jpg](https://commons.wikimedia.org/wiki/File:Satok_Suspension_Bridge.jpg) (now) | 1926: about 700 ft × 7 ft; 2021: 213 m × 3 m (from text) | Then / now pair; decorative lights since Jul 2023 | PD / CC BY-SA 4.0 |
| KS-22 | Electra House and tower | [Electra House (2026)](https://commons.wikimedia.org/wiki/File:Electra_House,_Kuching,_Sarawak,_Malaysia.jpg) | "Kuching Electrical Power Station 1922.jpg" (licence unchecked) | Twin 68-ft chimneys (from text); a hose tower inside the food centre roof | 1922 / 1965 / 1990s facade / now | CC BY 4.0 / check |
| KS-30 | Choon Hui | eyes-only listings | - | Corner kopitiam, 34 Jalan Ban Hock | Morning queue | eyes-only |
| KS-32 | Ice kantong | [DayakDaily 2023](https://dayakdaily.com/third-generation-vendor-keeps-legacy-of-ah-yong-abc-and-ice-kantong-alive-at-wayang-street), [blog 2025](https://johorkaki.blogspot.com/2025/03/cendol-ah-yong-abc-at-hong-san-si.html) | - | Pavement by the opera stage, opposite Hong San Si | Daytime only | eyes-only |
| KS-34 | Penambang | [Commons: River taxis in Kuching](https://commons.wikimedia.org/wiki/Category:River_taxis_in_Kuching) | same | Malay boats with zinc roofs, Iban and Orang Ulu boats with bamboo (earlier report, FMT 2019) | Night LED trim (DayakDaily Oct 2025, eyes-only) | per file |
| KS-35 | Musical fountain | eyes-only news | - | In the river by the bridge | Night only | eyes-only |
| KS-45 | Cat Family | [Commons: Jalan Tunku Abdul Rahman](https://commons.wikimedia.org/wiki/Category:Cat_statues,_Jalan_Tunku_Abdul_Rahman) (16) | same | Father, mother, about 7 kittens; floodlit basin | Night floodlights | per file |
| KS-46 | Robo-Cats | 360tour (eyes-only) | - | Five cats round a pedestal | Spotlit at night | eyes-only |
| KS-47 | Kucing Kucing | 360tour (eyes-only) | - | Nine life-size bronze cats in three groups | | eyes-only |
| KS-48 | Brooke Memorial | Commons (listed in the repo's PLACES.md, per the earlier report) | | About 24 ft granite obelisk, marble relief, four bronze panels | | per file |
| KS-55 | Ghost rails | [Remnant rails, Nov 2023](https://commons.wikimedia.org/wiki/File:Kuching_-_Remnant_railway_line_near_Brooke_Dockyard_(Nov._2023).jpg) | [Locomotive Bulan](https://commons.wikimedia.org/wiki/File:The_Sarawak_Government_Railway_locomotive_named_Bulan.jpg) | Rails a foot under Jalan Market (from text) | Then / now | CC BY-SA 4.0 / PD |
| KS-60 | Hong San Si fountain | [Commons: Hong San Si](https://commons.wikimedia.org/wiki/Category:Hong_San_Si_Temple,_Kuching) (33) | same | 2005 fountain and garden | Night | per file |
| KS-29 | Red umbrella | none needed | - | Any rainy road near Satok | Night, rain | own design |
| KS-01 / 02 | Costumed performers | none to copy | - | Kerb at a junction; Waterfront promenade | Evening | own design |

## 2. Animated characters: behaviour references

| Character | Costume | Gestures and clips | Idle | Walk | Interaction |
|---|---|---|---|---|---|
| Roadside hero (KS-01) | Original "Kuching hero" (05 §4) | Rocketbox `m_wave_01` toward passing cars; `m_cheer_*` when the player honks (the horn exists in m7) | `m_idle_look_around_*` | none (stays on the kerb) | Photo pose if the player stops nearby; never asks for money |
| Waterfront photo performer (KS-02) | Original mascot-style costume, adult | `m_dancing_silly` / `m_dancing_cool` to a small speaker; `m_take_picture` pose with the player | `m_idle_yawn_01` | short pacing loop | Photo for a coin (no child) |
| Crocodile (KS-07) | Saltwater crocodile, dark olive (general knowledge) | Procedural: slow S-curve swim, surface for 10-20 s, sink | Floating with eyes up | - | Disappears when the player is within about 8 m of the bank edge |
| Red umbrella (KS-29) | Red clothes, red umbrella | `m_umbrella_idle_*` | standing | none | Gone when the player is within 25 m or looks away |

## 3. Modelling briefs for the top-10 candidates

Each brief says what to build, from what references, to what budget. Sizes marked *estimate* must be checked on site
or against a photo with a person for scale.

**KS-07 · Crocodile cordon (KS1) and swimmer (KS2)**
- **Sign:** an "AWAS / DANGER" sign on a stand, about 0.6 × 0.9 m, on the top step of the terrace flight nearest the
  crocodiles; red-and-white barrier tape across that flight at about 1 m height, 4-6 segments.
- **Swimmer:** a low-poly saltwater crocodile about 2.5-3 m long (the 2026 sighting said 8-10 ft). Head, back ridge
  and tail; legs folded. Dark olive Lambert, an eye glint using the lamp-glow material.
- **Budget:** ≤ 1,200 triangles; one mesh; rides y = 0.02.

**KS-08 / KS-36 · Great Cat cards**
- No modelling; the cat is in game.
- Optional KS6 "then" eyes: the old `EYE` colour already exists (it is used with `?icons=0`).

**KS-17 · Satok bridge card**
- No modelling now.
- KS6: the 1926 span from CO 1069-549-01. Two towers, a deck about 7 ft wide, the suspension cables, the pipe under the
  deck. Reuse the rebuilt bridge's cable code.

**KS-34 · Penambang LED trim**
- An emissive strip along the existing boat's gunwale and roof edge, 2-3 colours, on only from 19:00 to 06:00.
- Shared lamp-glow material. No light.

**KS-30 · Choon Hui morning queue**
- No new model. Four standing walkers by the frontage from 07:00 to 10:30, none on Mondays.
- Optional: a stack of laksa bowls on a counter, about 50 triangles.

**KS-32 · Ice kantong cart**
- A pushcart about 1.6 × 0.7 m (*estimate*): an ice block on a wooden board, a hand plane, 3 syrup bottles (red, dark
  brown, gula apong), and a jar of sticks.
- Reuse the fritter-cart frame from the V5 kit. Open 11:30-17:30, closed Tuesday. ≤ 800 triangles.

**KS-45 · Cat Family fountain**
- Two adult cats sitting upright, about 1.5-2 m (*estimate*), and about seven kittens 0.4-0.6 m (*estimate*), each a
  different coat (white, ginger, black-and-white, tabby).
- A round or oval basin about 6-8 m across (*estimate*) with a still water plane, and 4 floodlight glow cards.
- Check the poses against the 16 Commons files.
- **Budget:** ≤ 5,000 triangles at full detail, ≤ 1,200 at low detail; one merged mesh.

**KS-55 · Ghost rails**
- Two parallel rail strips at metre gauge (*estimate*; check against the 2023 photo), 3-5 m long, half buried in a
  drain edge or verge near Brooke Dockyard.
- A small plaque post. ≤ 150 triangles.

**KS-29 · Red umbrella figure (KS2)**
- One walker-shaped figure, tinted red, with an umbrella mesh of about 40 triangles. Rainy nights only, within
  100-200 m of the Satok bridge approaches.
- No face detail, no gore, no sound sting.

**KS-67 / KS-68 · Kuching voice pack**
- Text only: 20-30 lines for cards, toasts and phone messages, checked by a Sarawak Malay speaker.
- Examples: *"Kamek mauk pesan mee kolok."* and *"Dah makan ka?"* come from the earlier report's sourced phrase list
  (Lalamove). *"Teh C peng special, kurang manis."* is this package's own wording of a typical order and needs the
  speaker's approval.
