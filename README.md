# Shotmesh by GUIMESH

![The Shotmesh welcome screen with workflow categories](docs/screenshots/welcome-2560.jpg)
<sub>The welcome screen. Pick a workflow, add your screenshot and music, and Shotmesh builds the video.</sub>

Turn any plugin UI into a cinematic product shot: real lens blur, light and camera moves on your interface,
text and layers on top, animated to music and rendered to video, all in the browser.

Shotmesh is developed by Bharat Singh ([GUIMESH](https://www.guimesh.com)) on top of
[Fake Shots](https://github.com/andremichelle/fake-shots), the WebGL lens renderer created by André Michelle.
His renderer is the heart of it; Shotmesh adds the studio around it. Built with [Vite](https://vite.dev) and
[@opendaw/lib-jsx](https://www.npmjs.com/package/@opendaw/lib-jsx).

**Try it:** [bharatpsingh.github.io/shotmesh](https://bharatpsingh.github.io/shotmesh/)

## Screenshots

![Shotmesh with a Launch trailer for Grit Factory](docs/screenshots/grit-2560.jpg)
<sub>[Grit Factory](https://punchaudioplugins.com/) by Punch Audio Plugins, over an Ableton Live session. GUI design: GUIMESH.</sub>

![Shotmesh with a Cinematic reveal for Flint](docs/screenshots/flint-2560.jpg)
<sub>[Flint Limiting Amplifier](https://www.canvasaudio.net/plugins/flint) by [Canvas Audio](https://www.canvasaudio.net/plugins), over a Pro Tools session. GUI design: GUIMESH.</sub>

![Shotmesh with Three features for Monarch](docs/screenshots/monarch-2560.jpg)
<sub>Monarch Tape Machine by [Canvas Audio](https://www.canvasaudio.net/plugins), over a Logic Pro session. GUI design: GUIMESH.</sub>

Plugin names and interfaces belong to their manufacturers. The DAW screens in the backgrounds belong to
Ableton, Avid and Apple. All are shown as examples only.

## Who it is for

- **Plugin developers and audio companies** who need launch videos, feature clips and social posts for a new release
- **Plugin GUI designers** who want to show their work as cinematic shots in a portfolio or a client pitch
- **Marketing and content people** at audio brands who need promo videos quickly, without a motion designer or 3D software
- Anyone who wants a polished product video of a software interface, not only audio plugins

## What you can do with it

- Turn a flat screenshot or screen recording into a tilted, close-up product shot with real lens blur and light
- Build a complete launch trailer, feature spotlight, preset tour or sale video in a few clicks from a ready-made workflow
- Cut the video to the beat of your music, with titles, feature names and an end card with your logo
- Fine-tune every shot yourself with keyframes, like in a video editor
- Render MP4, MOV, WebM, GIF or PNG frames, in 16:9, 1:1 and 9:16 at once, ready for YouTube, Instagram and Reels
- Do all of this in the browser. Nothing is installed and your files are never uploaded.

## What Shotmesh adds

The original Fake Shots makes still shots. Shotmesh turns them into finished, animated videos:

- **Workspace:** a top bar, a panel rail with one inspector, a viewport bar with frames and guides,
  a live render bar on the picture, a welcome screen and a command palette (Ctrl/⌘ + K)
- **Picture and layers:** the tilted picture and the background can each be an image, an animated GIF or WebP,
  or a video. Up to five layers go on top: images, videos, text or shapes, on the tilted surface or flat on screen.
- **Text:** font, weight, alignment, italic, a solid colour or a two-colour gradient, shadow, glow and outline,
  or outline only. Text can type on by words or letters, step through lines, or blur in word by word.
- **Shapes:** a ring, box, underline, arrow or dot to point at a control. It draws itself on like a pen.
- **Camera:** turn, tilt, roll, zoom, perspective with 24 to 135 mm lens buttons, pan in both directions and a handheld shake
- **Lens and light:** focus point, blur, oval (anamorphic) and polygon (bladed) bokeh, colour fringing,
  a key light with its own colour, a rim light and a gloss highlight that sweeps across the screen
- **Grade:** colour correction and effects (screen pixels, halation, lens distortion, sharpening, streak flare, glitch),
  plus exposure, bloom, vignette, grain, flash to white, dip to black and letterbox bars
- **Animation:** every setting can be keyframed, with a dope sheet, a graph editor, fourteen easing curves,
  one-click camera moves, layer animations and transitions
- **Motion:** a speed ramp for slow motion, and settings that move on their own, either as a smooth wiggle or with the music
- **Audio:** a music clip you can slide and trim, beat detection with snapping, volume keys, fades and a level meter
- **Render:** MP4 or MOV (H.264 with AAC), WebM, animated GIF, or a PNG sequence with the music in one zip.
  Presets for Reels, Instagram, YouTube and more, or any custom size, frame rate and quality.
- **Workflows:** the welcome screen asks what you are making, such as a launch trailer, a beat-cut teaser,
  a feature spotlight, a preset tour, a sale or an out-now card. A few answers build the whole video on the beat of your song.
- **Brand kit:** your logo, colours, font and store link, saved once and used on every end card
- **Delivery:** all three formats (9:16, 1:1 and 16:9) in one render, and music set to −14 LUFS for social media
- **Your files stay:** pictures, videos, music and settings are still there after a reload

## Use

### Workflows

- 25 workflows in five categories (Launch, Features, Presets and sound, Promos, Social), each a dropdown on the welcome.
  The × on a workflow hides it from the welcome, "Show hidden" brings them back
- The welcome shows **What are you making?** Pick a workflow, give it your screenshot, a song and a few lines
  (name, tagline, features, preset names, price, store link) and choose the frame. **Build video** makes the project:
  camera cuts on the bars of the song (a 120 bpm grid without one), a flash on downbeats, text that fades and types on,
  and an end card with your brand kit. It is all ordinary keys and layers, change anything afterwards
- **Preset tour** crossfades your preset screenshots on the device while one text layer steps through the names
  (the **One line at a time** reveal, also in the Layers panel)
- **Blank shot**, opening a picture, recording a window and saved projects are still on the welcome;
  **New video from a workflow…** in the command palette brings it back
- The **Brand** panel keeps your logo, company, store link, font and colours in this browser

### Studio

- The first time the studio opens, a five-step tour points out the picture, the panels, the frame bar, the timeline
  and Render. Skip or Esc closes it, the arrow keys step through it, "Show the tour" in the command palette plays it again

- The **panel rail** beside the inspector switches it, grouped the way a shot is made:
  Media (Picture, Background, Layers), Shot (Camera, Lens, Light), Grade (Color, Effects, Finish), Motion and Sound (Audio).
  Alt + 1 … 9 jumps to a panel, a dot marks one with animated settings, the bottom button shows the labels
- **Reset** next to a panel's name sets its settings back to neutral; keys stay and Ctrl + Z undoes it
- **New** starts over, **Clear** also deletes the files this browser kept (brand kit, saved looks and fonts stay)
- **− 100% +** in the top bar sizes the whole interface (Ctrl + Alt + = and −, Ctrl + Alt + 0 resets)
- **Ctrl/⌘ + K** opens the command palette, **Ctrl/⌘ + E** the render dialog, **F** hides the interface,
  **?** lists every shortcut
- The **viewport bar** sets the frame (Fit, 16:9, 16:10, 4:5, 9:16, 1:1 or **Custom** with any width and height),
  the scale (**1×** is Full HD on the short side, **2×** 4K, **4×** 8K; a custom size is its own 1×)
  and cycles the guides: thirds, then safe areas. The Render bar on the picture shows the size you will get
- **Device** in the Picture panel shows your picture as the screen of an unbranded display or laptop
- Every setting of a panel is in view, the ones that shape a shot first
- **Position** and **Focus point** are pads: drag the dot, Shift locks an axis, double-click resets
- The lock next to a setting keeps it out of **Reset** and **Randomise** (the shuffle button beside Reset)
- Drop an image or video on the page, or choose **Open image or video**. Dropping music loads it as the audio,
  dropping a saved `.json` project opens it
- A new picture starts as a straight front shot, exactly as it is, with nothing applied
- Click the picture to set the focus. Drag to move, Shift + drag to tilt, scroll to zoom
- Click a slider's number to type a value, double-click the slider to reset it,
  arrow keys step it 1 % (Shift 10 %, Alt 0.1 %)
- **Capture** takes a screenshot of any open app, screen or tab; **Record** records while you use your plugin
  and the recording becomes the moving picture, its length the timeline's length
- A DAW opens plugins in windows of their own: **Record** starts on the whole screen, tick **Share system audio**
  and the DAW's sound becomes the music track. **Crop to the plugin** opens after every capture and recording
  (and in the Picture panel): drag a box around the plugin window
- A video or recording shows as a clip on the timeline, under Summary. A video with sound brings its sound along as the
  music when there is none yet; "Use the video's sound as the music" in the Picture panel swaps it in later
- The **Resources** panel links free music, sound effects, fonts, backgrounds, stock video and icons, each with its licence note
- The music has its own lane with its waveform: drag it to slide, its edges to trim, the squares on top to set the fades
- Double-click anything in the timeline (a key, a channel, a layer clip, the music) and its settings open in the inspector,
  the setting flashing once so you find it
- Every layer and text layer has a row of clips, one bar for each stretch it is visible, with its length.
  Drag a bar to move it, its edges to trim its fade in or out; the keys move with it, so the dope sheet stays exact

### Layers and text

- **+ Add image or video**, **+ Add text** and **+ Add shape** add up to five layers
- **Blend** mixes a layer with what is under it: Normal, Screen, Add (glow), Multiply or Overlay
- **On picture** puts a layer on the tilted surface, where it moves with the camera and gets the lens blur and light;
  **On screen** keeps it flat, for titles, logos and watermarks
- Every layer has left / right, up / down, size, rotation, opacity, **Reveal** and **Blur**, each keyable
- **Reveal** wipes a layer in from the left, right, top or bottom; text can also type on by words or by letters,
  or blur in word by word; a shape draws itself on
- **Animate…** keys a ready move from the playhead: fade in, slide up or down, slide in from either side, pop,
  spin in, wipe in, fade out, wipe out
- The list shows the front layer first; the arrows on a layer move it in front of or behind the next one, with its keys and timing
- Alt + drag on the picture moves the selected layer, Alt + scroll sizes it

### Animation

Every number is its own channel, like in Blender: animate as many as you like, each on its own timing.

- Click the ◆ next to a setting to key it at the playhead, click again to remove that key.
  Green means animated, yellow keyed on this frame, orange changed but not keyed yet
- The timeline bar has Auto-key (every change keys itself), Key all (I) and **Moves**:
  push in, pull out, orbit, orbit around focus, dolly zoom, rack focus, parallax slide, light sweep, rim light sweep,
  tilt reveal, and the transitions flash cut, dip to black and whip pan at the playhead
- **Dope sheet**: click or box-select keys, drag them, G grabs, S scales around the playhead,
  Ctrl + C / Ctrl + V copy and paste, Delete removes, M adds a marker, [ and ] set the play range
- **Graph**: drag keys and bezier handles, Alt breaks the handles, N switches normalized and real values
- **Interpolation** (T): auto, linear, constant, ease in & out, ease in, ease out, sine, cubic, expo, back,
  elastic, bounce, spring, soft spring
- The wheel zooms time, Shift + wheel pans, Alt + wheel (or over the channel names) scrolls the rows
- Drag the top edge of the timeline to size it, the tab on that edge (or a double-click) minimises it
- Space plays, J K L shuttle, arrows step a frame, up and down jump between keys, D switches the editor (Tab moves on to the next control)

### Motion

- **Speed ramp** below 1 slows the camera into a detail, keyed back to 1 it speeds up again;
  videos and music keep their own speed
- Up to four settings can move by themselves: **Wiggle** drifts one smoothly (a flickering light, a breathing zoom),
  **Music** pulses it with the loudness of the track, so it hits on the beat
- **Handheld shake** sits in the Camera panel

### Audio

- **Open audio** loads MP3, WAV, M4A, AAC, OGG or FLAC; the tempo shows next to its name
- The music is a clip in the dope sheet: drag it to slide it, drag its edges to trim it
- Beat and bar lines run across the timeline, Snap to beats makes keys land on them
- Volume is keyable, with fades, loop, Fit to music and Round to bars

### Render

- **Render** on the picture, or Ctrl/⌘ + E, opens the render dialog
- It opens on **As set on the page**, the frame and scale from the viewport bar; or pick a destination or **Custom size**, a format, the quality (samples), motion blur (shutter angle),
  the frame rate, the bitrate and the file name
- **MP4** and **MOV** are H.264 with AAC audio, **WebM** is VP9 with Opus, all encoded in the browser, nothing is uploaded
  (Chrome or Edge recommended). Where a browser cannot encode H.264 the export becomes WebM and says so
- **GIF** plays inline on Discord, forums and KVR; it has no sound and stops at 960 px
- **PNG zip** holds numbered frames and the music as a WAV, for editors
- **Save still PNG** renders one frame at full quality
- **All three frames** renders 1080 × 1920, 1080 × 1080 and 1920 × 1080 one after another, named -9x16, -1x1 and -16x9.
  Flat layers keep their size against the short side and stay inside the safe area
- **Music at −14 LUFS** measures the song (ITU-R BS.1770, gated) and sets it to the loudness Instagram,
  YouTube and TikTok play at, with peaks kept under −1 dB

### Projects and looks

- **Save** and **Open** in the top bar keep the keys, the look, layers, text and timing in a `.json` file;
  pictures, videos and music are not part of it
- **Save current look**, at the bottom of the Finish panel, keeps a look with a small picture of it; Export and Import share them
- Your own fonts used by text layers travel inside the project file, and text layers are drawn again when it opens

## Develop

```sh
npm install
npm run dev
```

`npm run build` type-checks and writes the production build to `dist`. `npm test` runs the logic tests
(keys and easings, modulators, project values, text), and every push runs them before deploying.

While `npm run dev` runs, a [DialKit](https://github.com/joshpuckett/dialkit) panel tunes the layout live;
**Save** in it writes the values to `src/dev/tuning.ts`. It never ships in the production build.

Every push to `main` deploys to GitHub Pages (`.github/workflows/pages.yml`).

## Contributors

- **Bharat Singh** ([GUIMESH](https://guimesh.com), [@bharatpsingh](https://github.com/bharatpsingh)): Product, design and testing
- **Claude** ([Anthropic](https://www.anthropic.com)): Development
- **André Michelle** ([@andremichelle](https://github.com/andremichelle)): Original Fake Shots renderer

## License and credits

Fake Shots is © André Michelle. Shotmesh, the additions and the name, are © Bharat Singh (GUIMESH).
Shotmesh is not made or endorsed by André Michelle.
Both are free software under the [GNU Affero General Public License v3.0 or later](LICENSE):
you may use, study, change and share it, and anything built on it, including a version run as a website,
must stay under the same license with its source available. See [NOTICE](NOTICE) for what changed and when.

Shotmesh uses [Geist and Geist Mono](https://github.com/vercel/geist-font) (SIL Open Font License 1.1),
icons from [Lucide](https://lucide.dev) (ISC License, see LICENSE-lucide.txt),
[Mediabunny](https://mediabunny.dev) (MPL-2.0) for video files, [gifenc](https://github.com/mattdesl/gifenc) (MIT)
for GIFs and [fflate](https://github.com/101arrowz/fflate) (MIT) for zips.
