# Shotmesh by GUIMESH

Turn any plugin UI into a cinematic product shot: real lens blur, light and camera moves on your interface,
animated to music and rendered to video, all in the browser.

Shotmesh is developed by Bharat Singh ([GUIMESH](https://www.guimesh.com)) on top of
[Fake Shots](https://github.com/andremichelle/fake-shots), the WebGL lens renderer created by André Michelle.
His renderer is the heart of it; Shotmesh adds the studio around it: a pro workspace, animation, audio,
layers and a render pipeline. Built with [Vite](https://vite.dev) and
[@opendaw/lib-jsx](https://www.npmjs.com/package/@opendaw/lib-jsx).

**Try it:** [bharatpsingh.github.io/fake-shots](https://bharatpsingh.github.io/fake-shots/)

## What the GUIMESH build adds

The original makes still shots. This build turns them into finished, animated clips:

- **A real workspace** – app bar, tool rail and one inspector panel at a time, a viewport with frame presets,
  thirds and safe-area guides and a live render HUD, and a start sheet for the first visit
- **Command palette** – Ctrl/⌘ + K finds every command, panel and camera move
- **Render dialog** – presets for Reels, Instagram, YouTube 4K, product pages and banners, with a live progress bar
- **Timeline** – SMPTE timecode, markers (M), in and out points ([ and ]) and a music level meter

- **Layers** – the tilted picture and a new background can each be an image, an animated GIF or WebP, or a video,
  with offset, speed, trim and loop for anything that moves
- **Layers on top** – up to five images or videos over the picture, on the tilted surface (with its blur and light)
  or flat on screen, each with position, size, rotation and opacity as animated channels
- **Color and effects** – contrast, saturation, vibrance, hue, temperature, tint, shadows, highlights and fade,
  plus screen pixels, halation, lens distortion and sharpen, all animatable
- **Background** – its own blur, brightness, zoom and parallax, plus rounded corners and a soft shadow for the picture
- **Animation** – every slider, the position and the focus point animate as separate channels, keyed from a ◆ next to
  each control, with auto-key and one-click motion presets
- **Dope sheet and graph editor** – move, scale, copy and paste keys, shape bezier curves and handles,
  twelve interpolation presets from linear to elastic and bounce
- **Timeline** – play range, loop, J/K/L shuttle, frames or timecode, undo and redo
- **Audio** – a music clip you slide and trim in the dope sheet, tempo and beat detection with snapping,
  volume as a keyframed channel, fades, loop, fit to music and round to bars, and scrubbing you can hear
- **Record app window** – record your plugin while you use it, the recording becomes the moving picture
- **Your files stay** – pictures, videos and music come back after a reload
- **Video export** – H.264 MP4 with AAC audio, WebM, or PNG sequence with a WAV, encoded in the browser, with motion blur
- **Looks and projects** – save looks of your own and share them as files, save and open whole projects

![openDAW timeline in perspective with shallow depth of field](docs/example.jpg)

## Use

- The **panel rail** beside the inspector switches it, grouped the way a shot is made: Media (Picture, Background,
  Layers), Shot (Camera, Lens, Light), Grade (Color, Effects, Finish) and Sound (Audio), Alt + 1 … 9. A dot marks a panel with animated settings,
  the bottom button expands the rail with labels
- **Ctrl/⌘ + K** opens the command palette, **Ctrl/⌘ + E** the render dialog, **F** hides the interface
- The viewport bar sets the frame (Fit, 16:9, 16:10, 4:5, 9:16, 1:1) and cycles guides: thirds, then safe areas
- Click the image to set the focus
- Drag to move, shift + drag to tilt, scroll to zoom
- Double-click a slider to reset it
- Drop an image or video on the page, or choose **Open image or video**, to use your own.
  Dropping music loads it as the audio, dropping a saved `.json` project opens it
- If the graphics card resets (a driver update, too many 4K videos), the page reloads by itself
  and brings back the look, the keys and the files
- Very long, large GIFs and animated WebPs keep as many frames as fit in about 1.5 GB of memory
- Choose **Capture** to take a screenshot of any open app, screen or tab and use it right away
  (desktop browsers only, macOS asks once to allow screen recording for the browser)
- **Render** (top right) picks the destination, format, quality and motion blur; **Save still PNG** sits beside it

### Layers

- The tilted picture can be a still (PNG, JPG, WebP), an animated GIF or WebP, or a video (MP4, WebM)
- **Open background** puts any of these behind it, shift + drop does the same
- The background shows around the picture when **Always fill the frame** is off, with its own blur,
  brightness, zoom and parallax, plus rounded corners and a soft shadow for the picture
- Animated pictures and videos loop on the timeline

### Layers on top

- **+ Add image or video on top** adds up to five layers (PNG with transparency, JPG, WebP, GIF, MP4, WebM)
- **On picture** puts a layer on the tilted surface, where it moves with the camera and gets the lens blur and light,
  **On screen** keeps it flat and sharp, for titles, logos and watermarks
- Click a layer to edit it: left / right, up / down, size, rotation and opacity each have a ◆ and animate like any slider,
  **Alt + drag** on the picture moves the selected layer, **Alt + scroll** sizes it
- **Hide**, **Replace** and **×** per layer, moving layers have offset, speed, trim and loop

### Color and effects

- **Color** grades the finished picture: contrast, saturation, vibrance, hue, temperature, tint, shadows, highlights, fade
- **Effects**: **Screen pixels** draws the RGB stripes of a real display, visible in close-ups only,
  **Halation** adds the warm glow of film around bright parts, **Lens distortion** bends the frame, **Sharpen** crisps edges

### The panel

- Sections fold away by their heading and remember it, the heading counts its animated numbers
- Click any slider's number to type an exact value

### Animation

Every number of the look is its own channel, like in Blender: animate as many as you like, each on its own timing.

- Click the ◆ next to a slider to key it at the playhead, click again to remove that key.
  Green means animated, yellow keyed on this frame, orange changed but not keyed yet
- **Position** and **Focus point** have their own ◆, change them by dragging and clicking the picture
- **● Auto-key** keys every change you make at the playhead, **Key all** (I) keys every number
- **Motion preset** keys a ready move from the playhead to the end of the range: push in, pull out, orbit,
  rack focus, parallax slide, light sweep, tilt reveal
- **Dope sheet**: channels grouped by Camera, Lens, Light, Background and Finish. Click or box-select keys
  (shift adds), drag them, G grabs, S scales around the playhead, Ctrl+C / Ctrl+V copy and paste at the playhead,
  Delete or X removes, Ctrl+A selects all, × next to a channel removes its animation
- **Graph**: the curves of the selected channels (all when none is selected), drag keys and bezier handles,
  Alt breaks the handles, N switches between normalized and real values
- **Interpolation** (T) shapes the move after each selected key: auto, linear, constant, ease in & out, ease in,
  ease out, sine, cubic, expo, back, elastic, bounce
- Drag the triangles on the ruler to set the play range, double-click the ruler to reset it.
  Playback loops inside it and the export renders it
- Space plays, J K L shuttle (press again for faster), arrows step a frame, shift + arrows jump to the range ends,
  up and down jump between keys, Tab switches the editor, Home frames everything, wheel zooms, shift + wheel pans
- Ctrl+Z undoes, Ctrl+Shift+Z redoes
- Animated pictures and videos have **offset**, **speed**, **trim** and **loop** under their file name
- **Save project** and **Open project** keep keys, look and layer timing in a file, pictures and videos are not part of it

### Audio

- **Open audio** loads MP3, WAV, M4A, AAC, OGG or FLAC, the tempo shows next to its name
- The music is a clip in the dope sheet: drag it to slide it, drag its edges to trim the start and end of the song.
  **Song start**, **Song end** and **Song at** set the same numbers exactly, **Loop** repeats the trimmed part
- Beat and bar lines run across the timeline, **♪ Snap to beats** makes keys and the playhead land on them
- **Volume** has a ◆ like every slider, so it animates in the dope sheet and the graph, **Fade in** and **Fade out**
  run from the start and to the end of the play range
- **Fit length to music** sets the length to the trimmed music, **Round to bars** makes the range whole bars
- Dragging the playhead plays short bites of the music, normal playback plays it in sync, shuttling is silent
- **Mute** silences it in the preview and leaves it out of the export

### Recording and files

- **Record app window** records any window while you use your plugin, **Stop recording** turns it into the moving picture
- Pictures, videos and music are kept in the browser and come back after a reload, **Project → New project** starts over
- **?** shows all shortcuts, selecting one key shows its exact time and value to type

### Looks

- **Save current look**, at the bottom of the Finish panel, keeps the current look in the browser, **Export** and **Import** share them as a file

### Video export

- **Export video** renders the timeline frame by frame at the chosen size and aspect ratio
- **MP4 video** is H.264 with AAC audio, encoded in the browser, nothing is uploaded (Chrome or Edge recommended).
  Where a browser cannot encode H.264, like Brave, the export becomes a WebM video and says so
- **WebM video** is VP9 with Opus audio, every Chromium browser can make it, Premiere and Final Cut cannot open it
- **PNG sequence** writes numbered PNG files into a folder you choose, plus the music as a WAV (Chrome or Edge on a desktop)
- **Draft**, **Good** and **Best** set the lens samples per frame, Best is the same quality as Save PNG
- **Motion blur** spreads those samples over the shutter time of each frame, 180° looks like film.
  Use Good or Best with it, Draft shows separate copies on fast moves
- **Always fill the frame** keeps every edge of the picture out of view and zooms in at most 6× for it.
  For big camera moves turn it off and put a background behind the picture instead

## Develop

```sh
npm install
npm run dev
```

`npm run build` type-checks and writes the production build to `dist`.

Every push to `main` deploys to GitHub Pages (`.github/workflows/pages.yml`). This needs **Settings > Pages > Source** set
to **GitHub Actions** once.

## License and credits

Fake Shots is © André Michelle. Shotmesh, the additions and the name, are © Bharat Singh (GUIMESH). Shotmesh is not made or endorsed by André Michelle.
Both are free software under the [GNU Affero General Public License v3.0 or later](LICENSE):
you may use, study, change and share it, and anything built on it, including a version run as a website,
must stay under the same license with its source available. See [NOTICE](NOTICE) for what changed and when.
The interface uses [Geist and Geist Mono](https://github.com/vercel/geist-font), under the SIL Open Font License 1.1, and icons from [Lucide](https://lucide.dev), under the ISC License (see LICENSE-lucide.txt).
