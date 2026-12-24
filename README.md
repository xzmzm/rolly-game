# Rolly

A mouse, a cheese wheel, and a long way down.

[Play the Claude Opus 5.6 version](https://rolly-opus.mirthilo.com/) to explore **The cellar** or wake the cat in **Rude Awakening**.

For **Lantern Hall**, [play the Astra version](https://rolly-astra.mirthilo.com/) or [go back to the `main` branch](https://github.com/xzmzm/rolly-game/tree/main) to browse its source.

To play offline, open [Rolly.html](Rolly.html) on GitHub, choose **Download raw file**, then open the saved file in a WebGL 2 browser.

| | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Run / turn around and brake | W / S or arrows | stick, triggers | left thumb (pull down to brake) |
| Steer | A / D | stick | left thumb |
| Jump, hold for higher | Space | A | tap right side |
| Flip in the air | Space again | A again | tap again |
| Drift, release to boost | Shift | B, X or RB | hold upper right |
| Look around | click, then move the mouse; click again to get the cursor back | right stick | |
| Menus | arrow keys, Enter, Esc | D-pad or left stick, A to select, B to go back | tap |
| Pause / restart | Esc / R | Start / Y | |
| Full screen, everywhere in the game | F, or the button at the bottom left | | the same button |

Land a flip for a speed boost; land too early and you flop. Golden wedges unlock new wheels. Your best run on each course comes back as a ghost.

## The cellar

A free-riding playground with no clock: **The cellar** on the title screen. A lamplit vault full of lost things to climb, roll over and ride through, and five things to ride them on: a bottle cap, a peanut butter lid, a donut, a butter cookie tin and a big cheese wheel.

| | |
|---|---|
| Run where the camera looks | W A S D |
| Look around / zoom | click, then move the mouse / mouse wheel |
| Left foot, right foot; both together run | Q, E; Y, B on a controller |
| Jump: hold to charge, let go | Space |
| Change what you ride | 1 to 5; LB, X on a controller |
| Debug menu | Tab |
| Back to the tunnel / pause | R / Esc; press the right stick / Start |

Turn too hard at speed and the wheel throws itself into the bend and falls flat: run with W, then switch straight to A or D. The bottle cap goes first, the big cheese wheel hardly ever. Steering diagonally, or tapping, keeps it up.

Hold Space and the mouse drops down, grips the wheel and strains redder and redder; let go and it leaps. The longer you hold, the higher it goes.

The debug menu puts every number of the ride on a slider while the game keeps running. Hold Shift for fine steps, click a number to type it, hold the right mouse button to look around while it is open. With a controller, View opens it, the D-pad picks and moves the sliders (hold RB for fine steps), A presses, B closes, and the left stick keeps riding. Some values belong to one vehicle only, others to all of them; **Changed** lists what differs from the defaults, and **Save** keeps it for next time.

## Rude Awakening

A whole house, one sleeping cat, and 26 ways to ruin its day: **Rude Awakening** on the title screen or under Courses. You start right in front of Marmalade's bed, so roll up and jump on that belly, then roll for your life through the living room, kitchen and hall and lead the cat into everything that snaps, slips, drops or barks. Eight different pranks open the way home for bronze, fourteen are silver, twenty are gold. Pranks in quick succession multiply.

| | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Run where the camera looks | W A S D | stick | left thumb |
| Jump: hold to charge, let go. Hammer it when caught | Space | A | tap right side |
| Grab something, throw it | E | Y | Grab |
| Blow a raspberry | Q | B | Razz |
| Look behind you | Shift | RB | hold upper right |
| Prank notebook | Tab | View | |
| Change what you ride: smaller, bigger | 1 to 5 | LB, X | |
| Back to the start / pause | R / Esc | press the right stick / Start | |

Nearly everything moves. Dominoes start a machine, the vacuum carries riders, the floor piano knows a tune, the bell wakes a very large dog. The note under the score suggests something close by; the rear-view mirror shows how close the cat is. Six golden wedges sit in places that take some thinking.

## Languages

English and Simplified Chinese (简体中文). The game follows the system language; a button on the title screen switches, and the choice is remembered until you switch back.

## Working on it

    npm install
    npm run dev      # http://localhost:5188, rebuilds on every load
    npm run build    # writes Rolly.html
    npm test         # plays every course, rides the cellar and pulls every prank, checks the translation, without a browser
    npm run deploy   # builds the web version and publishes it, see below
    npm run assets   # re-sculpts the mouse, wheel, cat and paw

- `src/sim` is the game itself: fixed 120 Hz steps, no graphics, runs in Node. Courses are in `levels.js`.
- `src/render` draws it. `src/audio.js` synthesises every sound.
- The cellar has its own set of files: `sim/tuning.js` (vehicles and every tunable number), `sim/ride.js` (riding), `sim/hall.js` (the vault and its props), `render/hallview.js`, `render/lamplight.js` and `render/cellar*.js` (looks), `debug.js` (the menu), and `cellar.js`, which ties them together.
- Rude Awakening is built on the cellar's riding. `sim/house.js` lays out the rooms, `sim/toys.js` moves loose things, `sim/gags.js` holds the gadgets, `sim/cat.js` is the cat's mind and `sim/romp.js` the rules and pranks. `render/houseview.js`, `homethings.js`, `catrig.js`, `homelight.js` and `homeprints.js` draw it; `house.js` ties them together.
- `tools/run.mjs` is a steady bot, `tools/clumsy.mjs` a sloppy one that shows where people will fall, `tools/wedges.mjs` proves golden wedges can be reached.
- `tools/play.mjs` plays the real build through the keyboard; `tools/shot.mjs` and `tools/ui.mjs` take screenshots; `tools/perf.mjs` times frames. `tools/cellar.mjs` and `tools/house.mjs` photograph the cellar and the house.
- `src/loading.js` is the loading screen. The house and the cellar are built in steps (`*build()`), so its bar shows real progress. `src/full.js` is the fullscreen button.
- `src/lang.js` picks the language and `src/zh.js` holds the Chinese, keyed by the English text. Wrap new text in `tr('...')`; `npm test` names anything that has no translation yet.
- Add `?debug` to the address for `window.__r`, `?level=3` to put a course on the Play button (0 is the first), `?cellar` or `?house` to start there, `?lang=zh` or `?lang=en` to force a language.

## The web version

The web build uses a small HTML page and content hashes in the names of scripts, models and fonts. Browsers and the CDN can cache these files for a year and recheck the page on each visit. Three.js has its own file that stays the same when only the game changes. The first visit is about 670 KB. The house, cellar and cat models load on demand.

    npm run build:web    # writes dist/web and lists what each file weighs; add -- --serve to try it on port 5189
    npm run check:web    # plays it in Chrome; add an address to check a site that is already online

To publish static assets with Cloudflare, sign in with Wrangler and set `CLOUDFLARE_WORKER_NAME` to your own Worker name. Configure any custom domain in `wrangler.jsonc`.

    CLOUDFLARE_WORKER_NAME=your-worker npm run deploy

The check also poses as an iPad: sound has to start with the tap itself, survive an interruption, and play in Silent Mode (`media` in `src/audio.js`). Only a real iPad can prove the last one.

It also plays the part of other graphics cards. Some produce pixels that are not a number, and one of those is enough for mirrors, blur and bloom to turn the whole picture black and white, so every lit surface drops them (`sane` in `src/render/core.js`). And a slow card makes the game lower its resolution, which must not show an empty frame.

Pushing to Git does not publish. Which model travels in which pack is set by `PACKS` in `tools/web.mjs`; the build stops if a model is missing or does not survive packing.

## License

Rolly is available under the [MIT License](LICENSE). See [third-party notices](THIRD_PARTY_NOTICES.txt) for Three.js, fflate, Bowlby One and Rubik.
