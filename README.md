# SOFAZ Yeni İl Gecəsi 2027

The party site for the SOFAZ New Year evening: a Christmas village homepage and the game
**"Kimdir bu aristokrat?"** (guess the colleague from a portrait and their favourite phrase).

- **Live site:** https://mustafa-ahmadov.github.io/
- **On this computer:** http://localhost:8000 (after `./start.sh`)

Built on Google's open-source Santa Tracker (Apache 2.0, see `LICENSE`).

---

## Publishing changes to the live site

1. Make your change (for example edit `people.json` or add a photo, see below).
2. Check it on this computer: `./start.sh`, then open http://localhost:8000.
3. Publish it:

   ```sh
   ./publish.sh "what you changed"
   ```

GitHub builds the site and puts it live in about **2–3 minutes**. Browsers may keep the old copy for up to 10 more minutes; refresh with **Cmd + Shift + R**.
Watch the progress under **Actions**: https://github.com/mustafa-ahmadov/mustafa-ahmadov.github.io/actions
(green tick = live; a red cross = something failed, and the old site stays up unchanged).

> The repository is **public**: anyone can see the code, photos and phrases on GitHub.

## Everyday commands

Run these inside this folder:

| Do this | Command |
|---|---|
| **Start on this computer** | `./start.sh` (shares on the Wi-Fi too and prints that link); `./start.sh --local` = this computer only |
| **Stop** | `./stop.sh` |
| **Restart** | `./stop.sh && ./start.sh` |
| **Publish to the live site** | `./publish.sh "what you changed"` |

The local app keeps running in the background after you close the terminal. Its log is in `server.log`.
Changes to `people.json`, photos and game files show up after a page refresh; changes to the
title texts in `_messages/` need a restart.

## The game: "Kimdir bu aristokrat?"

On the homepage, press **Play** (or **type `game`**) to show the three game cards.
There are three versions of the same game. They all use the people, photos and song in
`static/scenes/aristocrat/`, so edit only that folder.

| Card | How the portrait is hidden |
|---|---|
| **(piksel)** | big pixel squares → head outline + forearms → one eye → both eyes → eyes down to the nose → whole portrait. **No phrase on screen**: the presenter reads it from the printed list |
| **(bulanıq)** | blur → phrase → sharp mouth → sharp eyes → whole portrait |
| **(tədricən)** | blur only, a little lighter at every press → whole portrait |

Every version ends with the name (chime + confetti).

- **People:** `static/scenes/aristocrat/people.json`. **Photos:** `static/scenes/aristocrat/photos/`.
  - Each person has `"name"`, `"photo"` (exact file name) and `"phrase"`.
  - `.jpg`, `.jpeg`, `.png` and `.webp` all work. A tall portrait (3:4) looks best.
  - A phrase can be a list that builds up one click at a time, e.g. `["True…", "True… True", "True… True… Amma"]`.
- **Made for a presentation clicker:**
  - **PageDown / →** goes forward, **PageUp / ←** goes back.
  - **Hold the back button for 7 seconds** (a ring counts down) or press **R twice** to restart from the first person.
- **Button texts** (Azerbaijani, mostly icons) are in `"labels"` in the same file.
- **Steps per version** are set in each version's `index.html` (`start({reveal: [...], phrase: false})`).
- **Where the revealed areas are** (fractions of the photo: 0–1 across, 0–1 down; measured with the Mac's face/body detection):
  - (piksel) uses `"reveal"`:
    - `"head"` = the outline ellipse `[x, y, width/2, height/2]`;
    - `"face"` = the part inside it that stays hidden;
    - `"eyes"` = `[[x, y, width], [x, y, width]]`, the first is the eye shown alone;
    - `"nose"` = `[x, top, bottom, width]` (eyebrows to nose tip);
    - `"arms"` = forearms as `[x1, y1, x2, y2, thickness]`.
  - (bulanıq) uses `"mouth": [x, y, width]` and `"eyes"`.
  - Nudge a number if a cut-out is off on a new photo.
- **Optional settings at the top of `people.json`:**
  - `"pixels"`: squares across the hidden portrait in (piksel) (default 14; more = easier);
  - `"blur"`: blur strength in (bulanıq) (default 42);
  - `"blurSteps"`: blur at each press in (tədricən) (default `[24, 16, 10, 6, 3, 0]`: start, from the phrase on, then one value per press);
  - `"faceZoom"`: how close the view goes on the face (default 2.4).
- **Song:** `static/scenes/aristocrat/music.mp3`. `"musicStart"` sets the start second.

---

## How it works

- **On this computer**, one small Node server (`serve.js`) runs the site. Port **8000** serves the pages and port **8080** the files they load.
- **The live site** is plain files on GitHub Pages. On every push to `main`, the GitHub workflow (`.github/workflows/deploy.yml`) runs `tools/export.js`, which:
  - starts that same server;
  - plays every game through in a headless browser;
  - saves exactly what the browser received into `dist/`.

  If anything goes wrong (a missing file, an error on a page), the export stops and nothing is published.
- To test the export on this computer:

  ```sh
  node tools/export.js --site http://localhost:9000/
  cd dist && python3 -m http.server 9000
  ```

  Then open http://localhost:9000.
- No analytics and no service worker: the site contacts only Google Fonts.

## Folder contents

| Path | What it is |
|---|---|
| `start.sh`, `stop.sh`, `publish.sh` | the commands above |
| `static/scenes/aristocrat/` | the game: people, photos, song, look (`theme.css`) |
| `static/scenes/aristoblur/`, `static/scenes/aristofade/` | the other two versions (they reuse `aristocrat/`) |
| `static/scenes/_party/mystery.js` | the game logic shared by all versions |
| `static/scenes/modvil/` | homepage (village, title, Play button, game cards) |
| `tools/export.js`, `.github/workflows/deploy.yml` | building and publishing the live site |
| `static/`, `prod/`, `build/`, `serve.js` | website shell and local server |

## Troubleshooting

- **Other devices can't open the local link:**
  - make sure they are on the same network;
  - make sure ports 8000 and 8080 are open in the firewall.
- **"Already running":** run `./stop.sh`, then `./start.sh`.
- **No sound:** tap **Turn on sound** on the page; on iPhone, also check the volume.
- **The live site didn't change:** check the Actions link above. If the run is red, open it to see which step failed.
- **Something else locally:** look at the last lines of `server.log`.

## Credits

Music: "Danse Macabre" (Camille Saint-Saëns), performed by Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 License (http://creativecommons.org/licenses/by/4.0/).
