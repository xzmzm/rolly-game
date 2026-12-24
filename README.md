# Rolly

[Play Rolly online](https://rolly-astra.mirthilo.com/). Choose **Free ride** for Lantern Hall, **Courses** for six time trials, or **Garage** to choose a ride.

Claude Opus 5.6 created [a second version of Rolly](https://rolly-opus.mirthilo.com/) with **The cellar** and **Rude Awakening**. Its source is on the [`claude-v2`](https://github.com/xzmzm/rolly-game/tree/claude-v2) branch.

To play offline, open [Rolly.html](Rolly.html) on GitHub, choose **Download raw file**, then open the saved file in a WebGL 2 browser.

Rolly follows your browser’s language preferences and supports English, 简体中文 and 繁體中文. Use the globe on the title or pause screen to save a choice or return to **System**. The loading screen shows four steps and offers **Try again** if a download fails or takes unusually long.

On desktop, move the mouse to look around as soon as you start playing. **Left-click the scene** or press **Esc** to show the cursor while the game keeps running. Click the scene again to resume mouse look. Press **P** to pause directly. Tuning, stations and menus release the cursor so you can use their controls.

Tap the **fullscreen** icon in the upper right of the title screen, beside Pause during play, or in the pause menu. Tap it again to exit. On a keyboard, **F** toggles fullscreen. If your iPhone browser can't hide its bars, use [Safari’s Add to Home Screen](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios) and launch Rolly from the new icon.

## Controller

Move the highlight with the **D-pad** or **left stick**. Hold a direction to repeat. Press **A** to choose and **B** to go back. Left and right adjust sliders. On the globe, press **A** to cycle languages. Menu and riding tips switch to the controls you use.

The prompts use standard gamepad labels. **A**, **B**, **X** and **Y** are the bottom, right, left and top face buttons. Press **X** for the next ride in Free ride and on timed courses. It also works on the title screen, in Garage and while paused.

## Free ride

Explore the vaulted hall and ring 12 brass bells. Open the station picker to jump to an obstacle without losing the bells already collected. The floor plan on larger screens shows your position and heading in blue. Select a numbered marker or a name to start there.

| Action | Keyboard and mouse | Gamepad | Touch |
| --- | --- | --- | --- |
| Run in a direction relative to the camera | WASD or arrows | Left stick or D-pad | Drag on the left |
| Push with one foot or run straight with both | Q and E | LB and RB | Use directional steering |
| Charge a jump, then release to launch | Space | A | Hold and release the lower right |
| Look around | Move the mouse | Right stick | Drag in the upper right |
| Recenter the camera | C | | |
| Zoom | Scroll over the scene | | Use the Camera settings |
| Choose a ride | 1–5 | X for the next ride | Ride icons in tuning or Garage |
| Open or close live tuning | Tab | Select | Tune |
| Pick a station | M or the bell counter | Pause menu | Map or the bell counter |
| Hide or show the HUD | H | | |
| Pause | P or Esc with the cursor visible | Start | Pause |
| Restart the hall and clear all bells | R | Y | Pause → Restart hall |

Tap one foot for a small correction. Hold it to bank onto the rim, lift the other paw and pivot. The cap and lid turn more tightly than the donut, tin and cheese. Aim back along the path to brake, step around on top of the same wheel and reverse direction.

A quick tap clears about 20 cm. Hold for 0.64 seconds to reach the default 102 cm jump on level ground. Hard turns at speed can tip a ride over. Once the wheel lands flat, tap any movement control or jump to get upright sooner. The ride will recover by itself if you wait. Under low cards the mouse ducks automatically, without charging a jump.

| Key | Ride | Handling in the hall |
| --- | --- | --- |
| 1 | Bottle cap | Fast start and sharp turns, with the lowest tipping threshold |
| 2 | Peanut butter lid | Narrow tread and quick steering |
| 3 | Sprinkle donut | Grippy tread with extra squash on impact |
| 4 | Butter cookie tin | Higher cruising speed and a broad turn |
| 5 | Big cheese wheel | The widest and most stable ride, with the highest top speed |

Try the **Piano run** for a rising scale, the **Ribbon spiral** for continuous steering, and the **Macaron steps** for jump timing. Drive into **Domino row** to start a chain reaction and ride over the fallen tiles. The **Emerald arches** are passable both underneath and over the top. Choosing **Marble break** or **Domino row** again sets up the props for another attempt.

## Live tuning

Press **Tab** or the controller’s **Select** button in the hall, or choose **Ride tuning** from the title screen. The game keeps running. While the panel is open the controller navigates settings. Press **A** on a group to jump to its first setting. Press **B** to close the panel. You can still drive with the keyboard while adjusting settings.

- Drag sliders, hold Shift while dragging for finer control, or click a number and type. Enter accepts a typed value. Esc cancels the edit.
- **All** means a shared setting. Click it to adjust just the current ride. Click the ride name on that row to apply its value to the shared setting. A per-ride value takes priority over a shared one.
- **Mouse → Slow stride** sets Lively motion, 0.635× body motion and 0.482× step speed. All three remain editable.
- **Feet → Edge pivot** controls the extra bank and spin from a sustained one-foot push. **Turning → Turn on the spot** enables the reversing step.
- **Camera → Camera inertia** sets how far the camera trails changes in speed. **Aim height** adjusts the framing independently of the height of the camera. The chase camera anticipates pillars and drops down for low ceilings.
- **Light** controls exposure, lamps, reflected scenery, bloom and motion blur. Reducing Wet stone to zero skips the mirror pass. The optional landing ring is under **Jump**.
- **Changed** lists adjustments. The reset arrow clears a single value. Resetting a local value restores the shared setting. **Reset all** restores the original profiles.
- **Save** keeps the current tuning in this browser. Save again after a reset to keep that reset. Changing rides is remembered separately. Course records, unlocked cheese skins and ghosts have their own storage.

## Sound

Play starts the audio. Use **Pause → Music** for the score and **Sounds** for effects. The standalone HTML includes all recordings. The web version downloads each recording when its volume is above zero in Lantern Hall.

On iPad and iPhone, Rolly requests media playback when you tap Play. Pausing, muting both sliders or switching away releases the audio session. After an interruption, the game tries to resume when you return and again on your next tap.

- Lantern Hall plays an instrumental loop from *Lights Below the Pantry*, created with Suno. The 32-bar edit in `assets/audio/lantern.mp3` loops from 0.50 to 90.11 seconds, with padding on both sides.
- `assets/audio/mouse.wav` holds five short, pitch-shifted Fish Audio reactions for jumps, balancing, tipping and getting back up. They use a generated voice with no reference recording.
- `assets/audio/tread.mp3` holds a rolling wheel, a paw tap and a tile seam click, edited from a Sound-generated skate wheel recording. The roll follows the ride’s speed and fades out when it leaves the floor.
- Web Audio adds a scrape during skids and generates the bells, piano, impacts and room reflections. If a recording cannot be decoded, the hall uses synthesized fallback sounds. The timed courses keep their own scores and rolling sounds.

## Timed courses

The six courses keep the same rolling dimensions and handling across all five ride designs so times and best-run ghosts remain comparable. The free-ride tuning panel applies only in Lantern Hall. Golden wedges unlock cheese finishes in **Garage → Cheese locker**.

| Action | Keyboard and mouse | Gamepad | Touch |
| --- | --- | --- | --- |
| Run, turn around or brake | W / S or arrows | Stick or triggers | Left thumb, pull down to brake |
| Steer | A / D | Stick | Left thumb |
| Look around | Move the mouse | Right stick | |
| Choose a ride | 1–5 | X for the next ride | |
| Jump, hold for more height | Space | A | Tap or hold lower right |
| Flip in the air | Space again | A again | Tap again |
| Drift, release to boost | Shift | B or RB | Hold upper right |
| Pause or restart | P / R | Start / Y | Pause menu |

## Development

```sh
npm install
npm run dev           # http://localhost:5188, rebuild on each page load
npm run build         # writes Rolly.html and dist/index.html
npm test              # simulation, camera, tuning and language tests in Node
npm run test:browser  # builds and exercises the standalone file in installed Chrome
npm run assets        # regenerate the sculpted mouse, cheese, cat and paw
```

The compact fonts in `assets/fonts/` are checked in. After adding new characters to the game, run `uv run tools/fonts.py` to regenerate them from Bowlby One and Rubik. The script keeps the original glyph outlines, layout features, weight variations and license terms. Chinese text uses system fonts.

The simulation runs at 120 Hz. `src/sim/practice.js` defines free-ride control, `hall.js` defines the layout, `marbles.js` handles ball collisions and `tuning.js` defines the rides and settings. `src/sim/levels.js` contains the courses. Both modes use the contact solver in `sim.js`. The renderer and collision solver share the banked wheel geometry in `src/sim/tread.js`. Artwork and animation are in `src/render`. Audio mixing and playback live in `src/audio.js`.

| Launch query | Effect |
| --- | --- |
| `?hall` | Start free ride immediately |
| `?tune&ride=3` | Start with the panel open and the donut equipped |
| `?level=3` | Put the fourth course on the title screen |
| `?debug` | Expose the browser test API as `window.__r` |

Use `node tools/hall.mjs dist/hall 0:1,2:3:-1.1,11:5 1280x720` to capture free-ride screenshots. Arguments are the output prefix, comma-separated station and ride pairs with optional yaw and pitch in radians, and the viewport size. Set `HUD=1` to show the controls.

### Cloudflare Pages

Install the project dependencies and FFmpeg with `libmp3lame`. The browser checks use Chrome. For publishing, install Wrangler, sign in and set `CLOUDFLARE_PAGES_PROJECT` to the name of your own Direct Upload project. The deploy script targets its `main` branch.

```sh
npm run build:pages    # print the isolated release path and file sizes
npm run test:pages     # test the optimized build on a temporary loopback port
wrangler whoami
CLOUDFLARE_PAGES_PROJECT=your-project npm run deploy:pages
npm run test:pages -- https://your-project.pages.dev/
```

Only the generated `dist/pages/<release-id>/` directory is published. Keep the parent `dist` directory private. It may contain local comparisons. HTML revalidates on each visit and requests no proxy transformations. Content-hashed assets are cacheable for a year. The game and Three.js have separate module URLs so gameplay changes can reuse the cached renderer.

The default title screen loads the mouse and scarf, game and renderer scripts, styles and fonts. The cheese wheel downloads when selected, when restoring that ride or when loading a course with a saved record. The course picker uses a small catalog generated from the six tracks. Starting a race downloads the track code and collectible wedges. Cat Nap also downloads its cat and paw.

The mesh files store baked vertex attributes and runs of inside and outside grid points. The browser uses those grid crossings to rebuild the original triangle indices once per model. The mesh tests check the decoded attributes and triangle order against the previous release. The Pages build also uses compact MP3s with gapless timing. The original recordings stay in `assets/audio/` for rebuilding and offline use.

### Compare free ride with a local video

Run `npm run compare -- "/path/to/reference.mp4"` with Chrome and FFmpeg installed. Optionally pass an older standalone HTML build with the free-ride debug API as the second argument. A fresh folder under `dist` holds the MP4s and `Rolly-review.html`. Keep those files together. Select an action, switch builds or use the frame buttons to inspect the motion.

In `tools/comparison/shots.mjs`, adjust the seven `ref` start times in seconds to match the actions in your video. Both builds receive the same controls. The donut and lid runs use **Slow stride**. Camera distance varies from 144 to 160 cm. Only game sound plays, with a 10 dB boost for the recordings. The reference stays outside the game.

### Other tools

`tools/play.mjs` drives a timed course using keyboard input. `tools/shot.mjs` and `tools/ui.mjs` capture screenshots, and `tools/perf.mjs` measures rendering time. `tools/run.mjs`, `tools/clumsy.mjs` and `tools/wedges.mjs` exercise course routes without a browser.

## License

Rolly is available under the [MIT License](LICENSE). See [third-party notices](THIRD_PARTY_NOTICES.txt) for Three.js, fflate, Bowlby One and Rubik.
