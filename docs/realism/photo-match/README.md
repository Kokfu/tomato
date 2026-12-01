# Photo-match: real street photos beside the game

`tools/dev/photo-match.mts` takes street photos from [Mapillary](https://www.mapillary.com), renders the game from the
same position and heading, and writes side-by-side pairs and a contact sheet, so that streets can be compared with
reality in batches. Google Street View and Google 3D Tiles are not used (docs/MAP_SOURCES.md).

## Token (once)

1. Sign in at <https://www.mapillary.com/dashboard/developers> (free).
2. "Register application" (any name; read access is enough) and copy its **Client Token** (starts with `MLY|`).
3. Add it to `.env.local` in the project folder (gitignored; a worktree also reads the main checkout's file):

       MAPILLARY_TOKEN=MLY|...

   (A line holding only the token also works.)

## Run

    node tools/dev/photo-match.mts --street="Main Bazaar" --street="Jalan Padungan" --max=10

One of:

| input | meaning |
|---|---|
| `--street="Name"` (repeatable) | a road of `public/data/kuching` ("Main Bazaar" finds "Jalan Main Bazaar") |
| `--bbox=south,west,north,east` | every photo in the box |
| `--points=file.json` | `[{ "lat", "lon", "name"?, "radius"? (30 m), "heading"? (±45°) }]`: the best photo at each point |

| option | default | meaning |
|---|---|---|
| `--spacing` | 50 | at least this many metres between chosen photos |
| `--max` | 12 | photos per street (or per box), spread along it |
| `--near` | 20 | how far from the street's centre line a photo may be, metres |
| `--eye` | 2 | camera height above the ground, metres (a car-mounted camera is assumed) |
| `--pitch` | the photo's | camera pitch, degrees up, for every view |
| `--time` | 10 | game clock, hour; rain is off |
| `--quality` | high | game graphics preset |
| `--run` | date, time and street | name of the output folder |
| `--any-time` | | do not rank daylight photos (07:00-18:15 local) first |
| `--no-life-wait` | | do not wait for traffic to leave the camera |
| `--url` | | use a running app instead of starting a server |
| `--dry-run` | | no token, no photos: renders camera positions along the street (to try the game side) |

Photos are ranked daylight first, then looking along the street (within 30°), then Mapillary's corrected ("computed")
position and heading, then the most recent. Side views and crossing streets appear only where nothing else is near.
Panoramas are skipped.

## Output

    <run>/pairs/NN-<street>-<image id>.jpg   photo (left) and game (right), with attribution
    <run>/sheet.jpg                          contact sheet of the pairs
    <run>/manifest.json                      position, heading, camera, creator, date, licence, file paths
    _cache/                                  downloaded photos and bare renders (gitignored)

In the manifest, `street_fit.headingOffAxis` is the angle between a photo's heading and the street: near 0° the camera
looks along the street; near 90° it looks at one side (a real side-facing camera, or a bad compass).

## Reading the pairs

- Position and heading are Mapillary's and differ in quality between contributors. On Main Bazaar and Jalan Padungan
  (December 2026), the two main contributors' photos driving along a road sat a median 0-1.3 m beside the game's road
  line and within about 3° of its direction. No constant offset was found. Two other contributors sat 3-9 m off, and
  single photos can be 5 m to one side. That hardly shows in a view along the street, but it can put the camera of a
  side view against, or inside, a shopfront: do not judge a side view whose game panel is much closer than the photo.
- The field of view comes from the photo's camera model (focal length; lens distortion is not reproduced, so wide
  fisheye pictures bend where the game does not). Without one, 70° across the longer side (`fovSource: "default"`).
- The game camera takes the photo's pitch from Mapillary's camera rotation (level if there is none: `pitchSource` in
  the manifest). Roll (a few degrees) and the real camera height are not reproduced (`--eye`).
- The game's traffic, people and weather are its own.

## Licence

The photos are © their Mapillary creators, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Each pair
carries the image id, creator and date; `manifest.json` links every image. The pairs and sheets (resized photo set
beside a game render) are shared under the same licence. Commit only attributed pairs, and only small sample runs; add
each committed run to `docs/ASSETS.md`. Never commit `_cache/`.

Committed sample: [`r3-sample/sheet.jpg`](r3-sample/sheet.jpg) (Main Bazaar and Jalan Padungan, 18 pairs).
