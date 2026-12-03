# Flag this spot

Mark many places that look wrong (a building that does not match the real one, a road, trees, the ground) while
playing on a desktop, then send them all to the project at once.

## Flag

- **F** while walking, driving or flying (P is OP fly mode), or **Flag spot** in the fly panel.
- The game stops and a note box opens with the picture just taken. Type what is wrong, pick a category
  (Building / Road / Tree & ground / Landmark / Other), **Enter** saves, **Esc** cancels.
- Flags are kept in this browser (IndexedDB) until you delete them. They belong to the address you play on:
  flags made on `localhost:3000` are not visible on another host or port.

Each flag holds the note, category, exact camera (position, yaw, pitch, FOV), view link, latitude / longitude,
compass heading, game time and rain, graphics preset, date and a 480 px picture.

## List

**L**, or **Flags** in the fly panel (the number is how many are not yet sent). Edit a note or category, **Go there**
(moves the fly camera to the flag), delete, **Clear all**.

## Send

- **Send to project** (only with `npm run dev`, opened as `http://localhost:…` on the same computer) writes
  `docs/flags/<date-time>/` into the checkout that server runs from:
  `flags.json`, `01.jpg`…, `README.md` (the list with pictures) and `points.json`.
  Then **Clear sent** removes them from the list. A dev server that was already running before this tool was added
  has to be restarted once.
- Without the dev server: **Download all** saves one HTML file with the pictures inside (the data is also in its
  `<script id="spot-flags">` block), and **Copy all as text** puts notes, coordinates and view links on the clipboard.

The dev server accepts flags only from this computer; requests from the LAN or the public host name are refused.
There are no flag controls on the phone.

![The flag list](list-panel.png)

## Using a batch (building-fix session)

1. Read `docs/flags/<run>/README.md` and look at the pictures. The note says what is wrong; the picture and view
   link say where.
2. Large clean renders of every flagged view (no HUD, the flag's hour and rain, High quality):

       node tools/dev/flags-shots.ts docs/flags/<run>

   They go to `<run>/full/NN.jpg` (not committed). `--quality=flag` uses the preset each flag was made with.
3. Real photographs of the same places, from Mapillary (needs the token, see
   [photo-match](../realism/photo-match/README.md)):

       node tools/dev/photo-match.mts --points=docs/flags/<run>/points.json --run=flags-<run>

   A point is the flag's camera, or for a high camera the ground it looks at; only photos within 40 m that look
   within 45° of the flag's heading are taken. Places without a photo are listed: use Wikimedia Commons or other
   licensed photographs there, never Street View or Google imagery.
4. Fix the places to the standard of the `kuching-district` skill (`.claude/skills/kuching-district/SKILL.md`):
   licensed references recorded, honest Verified / Approximate labels, the shared kit, budgets, before / after shots
   from the flagged views (run step 2 again after the change and compare).
5. Note in the batch's `README.md` which numbers were fixed, which could not be (no reference) and why.
