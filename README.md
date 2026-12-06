# Lantern Line — Phase 2

## How to run and playtest

You need a web browser and Windows PowerShell. Node.js includes everything else. No other programs are required.

### 1. One-time setup

Use Node.js 22 or newer. Node.js 18 and Node.js 20 also work. This project was checked with Node.js 24.11.1.

Download the Windows installer from [https://nodejs.org/](https://nodejs.org/). Choose the LTS button if you are not sure which one. The installer includes npm. Keep the default options, including the one that adds Node.js to your PATH.

Close any PowerShell window that was already open, open a new one, and check the install.

This prints the Node.js version. A good result looks like `v24.11.1`, or any version starting with `v18.`, `v20.`, `v22.`, or higher.

```
node -v
```

### 2. Which terminal, and how to open the folder

Press the Windows key, type `PowerShell`, and press Enter.

This moves the terminal into the game folder. The commands below expect to be run from here.

```
cd C:\Users\ryand\projects\games\lantern-line
```

### 3. Install

This downloads the libraries the game needs. The first run usually finishes in under a minute. A slow connection can take a few minutes.

```
npm install
```

Success is the command finishing, your prompt coming back, and a line such as `added 173 packages`. A `node_modules` folder is now in the project. A line that says `npm warn` can be ignored. A problem is a line that contains `error` or `ERR!`.

### 4. Start the game

This starts a local server. Leave this window open while you play.

```
npm run dev
```

When it works, the terminal prints a line like `Local:   http://localhost:5173/`.

Open this address in Chrome, Edge, or Firefox:

```
http://localhost:5173/
```

You should see a dark isometric map, the Stake, and six Riggers beside it, with Sinter seams to the east and a few Sedge thickets nearby. The top bar shows the clock, Wave 1, Sinter 200, Sedge 60, Naphtha 600, and Supply 6/12. A small minimap sits at the bottom left. If the terminal prints a different port, open the address it printed.

### 5. Stop the server

Click the PowerShell window where the server is running and press Ctrl+C. It has stopped when your typing prompt comes back. Closing that window stops it too.

### 6. Run the tests

Use a second PowerShell window in the same folder, or stop the server first with Ctrl+C. The tests do not open a browser.

This runs the automated game checks. They usually finish in a few seconds.

```
npm run test
```

Passing looks like `Test Files  9 passed (9)` and `Tests  35 passed (35)`, then your prompt comes back. Failing looks like red `FAIL` lines, an "expected" versus "received" difference, and a line such as `Tests  1 failed`.

This checks the code for style problems. Passing means the command ends with no red text and your prompt comes back.

```
npm run lint
```

This checks the keyboard table. Passing prints `Key bindings OK (81 commands).`

```
npm run lint:keys
```

This runs the code check, the keyboard check, and the tests. Passing ends with the tests green.

```
npm run check
```

This plays a short match with no window and prints one result line. Passing looks like `seed 1  tick 300  sinter 250  burrs 0  hash 4f623f6d`. The hash can differ. The line itself is the success.

```
npm run headless
```

### 7. Other apps

None. Chrome, Edge, or Firefox, plus PowerShell, is the whole setup. Notepad is enough for the one keyboard step in the checklist below.

### 8. Where errors show up

Install, start, and test problems print in the PowerShell window. Look for red text and the words `error` or `ERR!`.

Page problems show in the browser. Press F12 and open the Console tab. Red lines are problems. Yellow warnings can be ignored.

The success state is: `npm run dev` is still running, the browser shows the Stake with six Riggers and the Sinter field, and the F12 console has no red lines.

### 9. If something breaks

**npm is not recognized.** Node.js is missing, or this window was opened before the install finished. Close PowerShell, open a new one, and run the version check again.

This prints the Node.js version.

```
node -v
```

If that is also not recognized, install Node.js from [https://nodejs.org/](https://nodejs.org/) and open a new PowerShell window.

**Port already in use.** The terminal says port 5173 is already in use. Another window is already running the game. Click that window, press Ctrl+C, then start the server again.

This starts the server.

```
npm run dev
```

**Dependency errors.** From the lantern-line folder, delete the downloaded libraries and install them again.

This deletes the downloaded libraries.

```
Remove-Item -Recurse -Force node_modules
```

This installs them again.

```
npm install
```

**Blank page.** Press F12 and read the red lines on the Console tab. Then press Ctrl+F5 to reload a fresh copy of the page. If it is still blank, copy those red lines.

**Wrong Node version.** `node -v` shows a version outside the list in section 1. Install Node.js 22 or newer from [https://nodejs.org/](https://nodejs.org/). Version 24.11.1 is known to work. Open a new PowerShell window and run the version check again.

This prints the Node.js version.

```
node -v
```

**What to copy if you need help.** Copy all of this:

- The command you typed.
- Everything the terminal printed after it.
- The output of `node -v` and `npm -v`.
- Any red lines from the browser console (F12, Console tab).

### 10. Playtest checklist

Start the server, open [http://localhost:5173/](http://localhost:5173/), and click the page once so sound can start.

**Phase 2 — you should be able to:**

- Phase 1 still feels the same. The camera and movement are unchanged. A group Move or Patrol arrives in a loose clump (centers about 1.2 times the two units' widths apart). Clicking empty ground clears the selection. Esc never does. F2 selects every Gaff, Carbine, Mortar, and Sighter. Riggers stay out. The rally line and flag show while that building is selected, and the Stake's flag pulses for 1 second (two beats) when you set it.
- Kite Burrs with Carbines in open ground by alternating right-click (move) and A (attack). Stepping back between shots should feel better than attack-move: the Carbines take less damage.
- The match starts at 6/12 supply. Train until you hit the cap, build a Billet, and watch supply go to 20.
- Build a Yard, then train Gaffs. Build a Range, then train Carbines. The Stake no longer trains Carbines. Select a Gaff and press B to Brace.
- Gather Sedge (the green thickets). Drag a Wattle line. Turn a straight piece into a Gate, walk units through it, then press G to Lock it and see it block. A corner or a T-junction refuses a Gate.
- Build a Sconce and upgrade it to Hail, Lens, or Pitch. Naphtha starts at 600 and does not grow. Pitch goes silent when Naphtha hits 0.
- Wave 1 arrives from the announced edge after the 180 second calm. Press F4 twice to call a wave early and see the Sinter bonus.
- Wave 5 has Hardened Scutes that look different. Wave 10's pack is announced 12 seconds before the clump appears.
- A Sconce on the high ground shoots down. Units on low ground cannot shoot a Quill on the high ground until they can see it (walk up the ramp, or use the Stake's Flare).
- Tell a Rigger to repair a damaged Wattle or Sconce. There are no Naphtha vents on the map.
- The new pictures are in use. The 11 sound effects play on their actions. Actions with no recording stay silent.

The checks below are the original camera, mining, and combat steps. They should still behave as before.

1. **Picture.** You see the Stake, 6 Riggers, and the Sinter field, with hard edges rather than a blur. Roll the mouse wheel to zoom. Press Home to return to the normal zoom. On a large monitor, this address shows a fixed 1080p frame:

```
http://localhost:5173/?match1080=1
```

2. **Camera.** Rest the pointer on a screen edge and the view slides that way. The arrow keys do the same. Hold the middle mouse button and drag to pan. The wheel zooms. Backspace jumps back to the Stake. Move the view, hold Alt, and press F5 to save it. Move away, then press F5 to return. F6, F7, and F8 are three more saved views. Ctrl+F5 also saves, but some browsers reload the page on that chord; use Alt+F5 if that happens.

3. **Selection.** Click one Rigger. A ring appears, and the command card shows at the bottom right. Drag a box around several Riggers. Shift-click adds one. Ctrl-click adds or removes one. Double-click a Rigger to select every Rigger on screen. With them selected, press Ctrl+1. Click the Stake, then press 1 to get the Riggers back, and press 1 once more quickly to center the camera. Alt+1 stores a group the same way. Use Alt if the browser steals Ctrl plus a number. A plain click on empty ground clears the selection. An empty drag box clears it too. Esc does not. F2 selects every Gaff, Carbine, Mortar, and Sighter on the map. Riggers stay out. Click a portrait in the selection panel to keep only that unit. Ctrl-click a portrait to keep that type. Shift-click a portrait to drop that unit.

4. **Mining.** Double-click a Rigger so all six are selected. Right-click a gray Sinter seam. They walk over, mine, and carry Sinter back to the Stake on their own. The Sinter number on the top bar keeps climbing, on the order of 355 per minute. Right-click a Sedge thicket the same way. That banks Sedge. The pointer changes to a grab hand over either node while Riggers are selected.

5. **Training and rally.** Click the Stake. Press R. Sinter drops by 50 and an R appears in the queue. Press Escape. The Sinter comes back. Press R again to add another. The queue holds 5. Each press adds one unit to the selected building with the shortest queue. Shift adds five, one at a time, using that same rule. Gaffs and Carbines are not trained at the Stake. Select a Rigger and press B (Build). Place a Billet (100 Sinter, adds supply), a Yard (150), then a Range (150). The Range button says Requires Yard until the Yard is finished, and a bar over the building shows the wait. You start with 200 Sinter, so mine more before the Yard and the Range will both fit. Select the finished Yard and press G for a Gaff. Select the finished Range and press C for a Carbine. Each costs 50 Sinter. With a production building selected, right-click the ground or a seam to set its rally. New units walk there. A seam makes new Riggers start mining. Delete on one of your buildings (not the Stake) asks you to press again. Under construction that button says Cancel and refunds the whole cost. A finished Wattle, Gate, or Ashlar refunds half of its Sedge or Hardpan. A finished Sinter building refunds nothing. Press F10 and use UI size if the buttons feel small. It starts at 100%. Fullscreen is in that menu and on the top bar. Esc still leaves fullscreen.

6. **Movement.** Select Carbines or Riggers. Right-click open ground and they walk there, routing around rocks. Hold Shift and right-click several spots. Those points stay marked while Shift is held, and the units visit them in order. Press S to stop. Press H to hold position.

7. **Fighting.** Select Carbines, press A, then left-click the ground near a Burr pack. They walk in and shoot on their own. Right-click one Burr to focus that one. A selected Carbine shows a dashed range ring.

8. **Burr packs.** The top bar counts down to the next pack. The first pack is about 2 minutes in. After that, a new pack arrives every 40 seconds, and each pack is a little bigger. You get a "Burr pack spotted" banner and a ping on the minimap. Press Space to jump the camera to it.

9. **Defeat.** Leave the Stake undefended. When its green bar reaches zero, the screen says "Stake lost" and shows how long you lasted and how many Burrs you killed. Choose Restart. You are back at the opening, with the same setup.

10. **Hotkeys.** Every command-card button shows its key in the corner. To change one key, open `src/data/commands.json` in Notepad. Find `"id": "move"`. Under `"mnemonic"`, change `"key": "m"` to `"key": "n"`. Save the file and reload the page. Select a Rigger: the Move button shows N, and N followed by a left-click orders a move. Change `"n"` back to `"m"`, save, and reload when you are done. B is the Build button, so do not use B for this try.

11. **Automated checks.** In a second PowerShell window in this folder, run the test, lint, key-lint, and headless commands from section 6. Passing is a quiet lint, the line `Key bindings OK (81 commands).`, and one headless result line.

12. **Sound.** Click the page once. Giving an order plays a short tick. Press Shift+F9. The corner overlay lists the latest sound names. Press F12, open Console, and set the filter to Verbose to see lines starting with `[sound]`. The project contains no real audio files.

13. **Speed.** Open the address below and press Shift+F9. The fps number on the overlay should stay at 60 or higher while the extra Carbines wander.

```
http://localhost:5173/?dummies=200
```

## How to update the playtest link

The public playtest is [https://rapidxiv.github.io/lantern-line/](https://rapidxiv.github.io/lantern-line/). Run these only while Grok Build is idle, from this folder. The link updates 1–2 minutes after publishing.

This switches to the frozen playtest branch.

```
git switch playtest
```

This copies the latest work from main onto that branch.

```
git merge main
```

This sends the playtest branch to GitHub.

```
git push
```

This builds the game and publishes that build to the playtest link.

```
npm run publish-playtest
```

This returns you to the working branch.

```
git switch main
```

A small, playable web RTS slice. You hold a Stake, six Riggers, and a Sinter field. Riggers build a Yard for Gaffs and a Range for Carbines. Burrs walk in from the map edge on a timer. There is no gas, no research, and no real art or audio yet — placeholders stand in for both.

## Setup

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173). The page is static: `npm run build` writes `dist/`, and `npm run preview` serves that build.

Useful query flags:

- `?seed=7` — world seed (default 1).
- `?dummies=200` — extra wandering Carbines, for the frame-rate check.
- `?match1080=1` — letterboxed 1920×1080 world pane, for the pixel-scale check.
- `?map=3a` — the older proving-ground map. Leave it off to play Six Spokes.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Typecheck, then production build |
| `npm run preview` | Serve `dist/` |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test` | Vitest, headless, no browser |
| `npm run lint` | ESLint, including the ban on hard-coded key names |
| `npm run lint:keys` | Command-table checks (duplicates, grid slots, reserved chords) |
| `npm run headless` | Run the sim in Node and print a state hash. Args: `seed` `ticks` |
| `npm run check` | typecheck + lint + key lint + tests |
| `npm run selfplay` | Optional. Headless matches for every bot. Writes a summary under `selfplay-results/` |
| `npm run selfplay:fast` | Optional. The short self-play: a few seeds, seam income, and the wave books |
| `npm run publish-playtest` | Build, then publish `dist/` to the playtest link |

`npm run headless -- 1 300` runs seed 1 for 300 ticks.

## How it is put together

The simulation does not know about the DOM or Pixi. `src/sim/world.ts` advances one tick at a time. A tick is 1/22.4 seconds. The browser loop in `src/render/app.ts` accumulates real time, runs as many ticks as it owes, and draws an interpolated frame between the last two. The same `World` runs under Vitest and under `scripts/headless.ts`.

Randomness is a seeded mulberry32 (`src/sim/rng.ts`). Two runs with the same seed and the same orders produce the same hash.

Gameplay numbers live in `src/data/*.json`: costs, build times, hit points, damage, ranges, speeds, radii, the Burr spawner, the map, and the view. Code reads those files; it does not hard-code the numbers.

Orders are queued by input and applied at the start of the next tick. Path searches run in `src/worker/pathWorker.ts` (A* plus line-of-sight smoothing). Until a path comes back, a unit steers in a straight line. Tests and the headless runner call `settlePaths` after each tick instead of using a worker.

Key bindings are data too. `src/data/commands.json` lists every command, its grid slot, and the default chord for the mnemonic and grid schemes. The only file allowed to mention key names such as `Escape` or `ArrowUp` is `src/input/normalize.ts`. Gameplay and UI code see a normalized key and match it against the table. Overrides are stored in `localStorage` under `lantern-line-keys` and re-checked with the same linter on load. A bad override is ignored.

Sound is a hook, not a soundtrack. `src/audio/audio.ts` logs `[sound] <id>` and plays a short oscillator blip. Dropping a real file into an event later does not require a new call site. There are no audio files in this repo.

## Adding a unit

1. Add an object to `src/data/units.json` (id, mark, cost, time, supply, HP, armor, speed, radius, sight, weapon).
2. Add a matching entry to `src/data/sprites.json` (cell size, pivot, facings, animations).
3. If the Stake should build it, add a train entry on the Stake in `src/data/buildings.json` and a `train-<id>` command (next section).
4. Optionally drop a sheet at `public/assets/units/<id>/<id>_<anim>.png`. Rows are facings `s, se, e, ne, n`. Columns are frames. West-side facings are mirrored. Nearest-neighbor filtering is already on. If the file is missing, a colored placeholder is drawn from the manifest.

The simulation only knows the ids it was written for (`rigger`, `carbine`, `burr`). A brand-new combatant still needs a branch in `src/sim/world.ts`. Stats for the existing three do not.

## Adding a command

1. Add an entry to `src/data/commands.json`: `id`, `label`, `description`, `slot` (1–15, grid commands only), and `defaults` for both `mnemonic` and `grid`.
2. Put that id on a card in the `cards` object (`rigger`, `carbine`, or `stake`). Global commands set `"global": true` and omit `slot`.
3. Run `npm run lint:keys`. It rejects duplicate chords on a card, a slot used twice, a grid key that does not match `gridSlots`, Shift on a card command, Escape on anything but cancel, and chords reserved by the browser.
4. Bindings update on reload with no code change. A new *behavior* still needs a handler: `dispatchCommand` in `src/render/app.ts` for UI commands, and an order type in `src/sim/world.ts` for unit orders.

To rebind without editing JSON, put this in `localStorage` key `lantern-line-keys` and reload:

```json
{ "scheme": "mnemonic", "overrides": { "move": { "mnemonic": [{ "key": "KeyB" }] } } }
```

`key` is an `event.code` or, for letters, the character the scheme already uses. Invalid overrides are dropped and the defaults stay.

## Adding a sprite

The manifest in `src/data/sprites.json` is the contract. A sheet is optional.

- Buildings and the seam: `public/assets/buildings/<id>/<id>_<anim>.png`
- Units: `public/assets/units/<id>/<id>_<anim>.png`

Use the cell size, pivot, facing order, and frame counts from the manifest. The loader swaps the placeholder for the sheet when the file exists. No code change.

## Adding a sound event

1. Add an id under `events` in `src/data/sounds.json` with `file` (empty for now), `volume`, `channel` (`master`, `music`, `sfx`, or `voice`), `cooldown`, `maxVoices`, and a `blip` (`freq`, `dur`, `wave`).
2. Play it from the client with `audio.play(id)`, or push `{ kind: 'sound', id }` from the simulation. The client drains `world.events` each frame.
3. Leave `file` empty. The bus logs the id and plays the blip. Point `file` at a clip later if you add one; do not commit audio binaries for this slice.

Volume sliders persist in `localStorage` under `lantern-line-volumes`. The audio context starts on the first click.
