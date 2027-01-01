<div align="center">

# Shotmesh

**Cinematic product videos of your plugin interface, made in the browser.**

[Open Shotmesh](https://bharatpsingh.github.io/shotmesh/) &nbsp;|&nbsp; [Report a bug](https://github.com/bharatpsingh/shotmesh/issues) &nbsp;|&nbsp; [Security](SECURITY.md) &nbsp;|&nbsp; [License](LICENSE)

![The Shotmesh welcome screen](docs/screenshots/welcome-2560.jpg)

</div>

Shotmesh turns a flat screenshot or screen recording of a plugin into a tilted, close-up product shot with real
lens blur and light. Add titles, shapes and music, animate everything on a timeline, and render a finished video
for YouTube, Instagram or Reels. It runs entirely in your browser. Nothing is installed and your files are never uploaded.

Shotmesh is built on [Fake Shots](https://github.com/andremichelle/fake-shots) by André Michelle, whose WebGL lens
renderer is the heart of the app. Shotmesh adds the animation, text, audio and video tools around it.

## Contents

- [Who it is for](#who-it-is-for)
- [Features](#features)
- [Screenshots](#screenshots)
- [Getting started](#getting-started)
- [User guide](#user-guide)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Development](#development)
- [Contributors](#contributors)
- [License](#license)

## Who it is for

| | |
|---|---|
| **Plugin developers** | Launch trailers, feature clips and social posts for a new release, without a motion designer |
| **GUI designers** | Portfolio pieces and client pitches that show an interface the way it deserves to be seen |
| **Audio marketing teams** | Promo videos in minutes, in every social format at once |
| **Anyone with a software UI** | Shotmesh works with any interface, not only audio plugins |

## Features

**Ready-made workflows.** Pick what you are making, such as a launch trailer, feature spotlight, preset tour or sale.
Add your screenshot, a song and a few lines of text, and Shotmesh builds the whole video on the beat of the music.

**A real camera.** Turn, tilt, roll, zoom and pan, with 24 to 135 mm lens presets and an optional handheld shake.

**Lens and light.** Depth of field with a movable focus point, oval (anamorphic) and polygon (bladed) bokeh,
colour fringing, a key light, a rim light and a gloss highlight that sweeps across the screen.

**Text and shapes.** Titles with gradients, outlines, glow and shadow that type on, step through lines or blur in.
Rings, boxes, underlines and arrows that draw themselves on to point at a control.

**Layers.** Up to five images, videos, text or shape layers, placed on the tilted surface or flat on screen,
with blend modes (Screen, Add, Multiply, Overlay).

**Colour and effects.** Contrast, colour and tone, plus halation, lens distortion, sharpening, streak flare,
glitch, bloom, vignette, grain, flashes, fades and letterbox bars.

**Keyframe animation.** Every setting can be animated on its own, with a dope sheet, a graph editor,
fourteen easing curves, one-click camera moves and transitions.

**Music.** A waveform lane with trimming and fades, beat detection with snapping, and settings that pulse with the music.

**Export.** MP4, MOV, WebM, GIF or a PNG sequence. Render 16:9, 1:1 and 9:16 in one go, with music at −14 LUFS for social media.

**Private by design.** Pictures, videos, music and projects stay in your browser and are still there after a reload.

## Screenshots

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/grit-2560.jpg" alt="Launch trailer for Grit Factory">
      <p align="center"><sub><a href="https://punchaudioplugins.com/">Grit Factory</a> by Punch Audio Plugins<br>Launch trailer, over an Ableton Live session</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/flint-2560.jpg" alt="Cinematic reveal for Flint">
      <p align="center"><sub><a href="https://www.canvasaudio.net/plugins/flint">Flint Limiting Amplifier</a> by Canvas Audio<br>Cinematic reveal, over a Pro Tools session</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/monarch-2560.jpg" alt="Three features video for Monarch">
      <p align="center"><sub><a href="https://www.canvasaudio.net/plugins/monarch-tape-machine">Monarch Tape Machine</a> by Canvas Audio<br>Three features, over a Logic Pro session</sub></p>
    </td>
    <td width="50%" valign="middle">
      <p align="center"><sub>All three plugin interfaces were designed by <a href="https://www.guimesh.com">GUIMESH</a>.<br><br>Plugin names and interfaces belong to their manufacturers. The DAW screens in the backgrounds belong to Ableton, Avid and Apple. All are shown as examples only.</sub></p>
    </td>
  </tr>
</table>

## Getting started

1. Open **[bharatpsingh.github.io/shotmesh](https://bharatpsingh.github.io/shotmesh/)** in Chrome or Edge.
2. On the welcome screen, choose a workflow, or **Blank shot** to start from scratch.
3. Add a screenshot or recording of your plugin and, if you like, a song.
4. Click **Build video**, adjust anything you want, then click **Render**.

A short tour points out the main parts of the studio the first time you open it.

## User guide

<details>
<summary><b>Workflows</b></summary>

- There are 25 workflows in five groups: Launch, Features, Presets and sound, Promos and Social.
- Give a workflow your screenshot, a song and a few lines (name, tagline, features, preset names, price, store link),
  then choose the frame. **Build video** creates the project.
- Camera cuts land on the bars of the song (or a 120 bpm grid if there is no song), with flashes on downbeats,
  animated text and an end card with your brand kit.
- The result is ordinary keys and layers, so you can change anything afterwards.
- **Preset tour** crossfades your preset screenshots while the preset names appear one at a time.
- The **×** on a workflow hides it from the welcome screen. **Show hidden** brings it back.
- The **Brand** panel stores your logo, company name, store link, font and colours in this browser.

</details>

<details>
<summary><b>The studio</b></summary>

- The **panel rail** switches the inspector between Picture, Background, Layers, Camera, Lens, Light, Color,
  Effects, Finish, Motion, Audio, Brand and Resources. A dot marks a panel with animated settings.
- **Reset** next to a panel's name returns its settings to neutral. Keys stay, and Ctrl + Z undoes it.
- The **viewport bar** sets the frame (16:9, 16:10, 4:5, 9:16, 1:1 or a custom size), the scale
  (1× is Full HD, 2× is 4K, 4× is 8K) and the guides (thirds and safe areas).
- **Device** in the Picture panel shows your picture inside an unbranded monitor or laptop.
- Click the picture to set the focus. Drag to move, Shift + drag to tilt, scroll to zoom.
- Click a slider's number to type a value. Double-click a slider to reset it.
- The lock next to a setting protects it from **Reset** and **Randomise**.
- **Capture** takes a screenshot of any app window. **Record** records your screen while you use the plugin.
  Tick **Share system audio** to record your DAW's sound as the music. **Crop to the plugin** lets you cut out
  just the plugin window.
- A video with sound uses its sound as the music if no music is loaded yet.
- The **Resources** panel links free music, sound effects, fonts, backgrounds, stock video and icons.
- Double-click anything on the timeline and its settings open in the inspector.
- **New** starts a new project. **Clear all** also deletes the files stored in this browser.

</details>

<details>
<summary><b>Layers, text and shapes</b></summary>

- **Add image or video**, **Add text** and **Add shape** add up to five layers.
- **On picture** places a layer on the tilted surface, where it moves with the camera and picks up blur and light.
  **On screen** keeps it flat, for titles, logos and watermarks.
- Each layer has position, size, rotation, opacity, reveal and blur, all of which can be animated.
- **Reveal** wipes a layer in from any side. Text can also type on by words or letters, appear one line at a time,
  or blur in word by word. Shapes draw themselves on.
- **Animate** adds a ready-made move at the playhead, such as fade, slide, pop, spin or wipe.
- **Blend** sets how a layer mixes with the picture: Normal, Screen, Add, Multiply or Overlay.
- Alt + drag on the picture moves the selected layer. Alt + scroll resizes it.

</details>

<details>
<summary><b>Animation</b></summary>

- Click the **◆** next to any setting to add a key at the playhead. Click it again to remove the key.
  Green means animated, yellow means keyed on this frame, orange means changed but not keyed.
- **Auto-key** keys every change automatically. **Key all** (I) keys every setting at once.
- **Moves** adds a complete camera move at the playhead: push in, pull out, orbit, dolly zoom, rack focus,
  parallax slide, light sweep, tilt reveal, and the transitions flash cut, dip to black and whip pan.
- In the **dope sheet**, drag keys to move them. G grabs, S scales, Ctrl + C and Ctrl + V copy and paste,
  M adds a marker, and [ and ] set the play range.
- In the **graph editor**, drag keys and curve handles. Alt breaks the handles.
- Fourteen easing curves are available, from linear and ease in/out to back, elastic, bounce and spring (T).
- Each layer shows as a clip on the timeline. Drag a clip to move it, or its edges to change its fades.

</details>

<details>
<summary><b>Motion and music</b></summary>

- **Speed ramp** slows the camera below 1 and speeds it up above 1. Videos and music keep their own speed.
- **Automatic movement** makes up to four settings move on their own, either as a gentle **Wiggle**
  or as a **Music pulse** that follows the loudness of your song.
- **Handheld shake** is in the Camera panel.
- **Open audio** loads MP3, WAV, M4A, AAC, OGG or FLAC, and shows the tempo.
- The music has its own timeline lane. Drag it to move it, drag its edges to trim it,
  and drag the squares on top to set the fades.
- Beat and bar lines run across the timeline. **Snap to beats** makes keys land on them.

</details>

<details>
<summary><b>Rendering</b></summary>

- Click **Render** on the picture, or press Ctrl/⌘ + E.
- Choose a destination (Reels, Instagram, YouTube and more) or a custom size, then the format, quality,
  motion blur, frame rate and file name.
- **MP4** and **MOV** use H.264 with AAC audio. **WebM** uses VP9 with Opus. Everything is encoded in your browser.
- **GIF** has no sound and is limited to 960 pixels, which suits Discord and forums.
- **PNG zip** contains numbered frames plus the music as a WAV file, for video editors.
- **Save still PNG** renders a single frame at full quality.
- **All three frames** renders 9:16, 1:1 and 16:9 versions one after another.
- **Music at −14 LUFS** sets your song to the loudness used by Instagram, YouTube and TikTok.

</details>

<details>
<summary><b>Projects and looks</b></summary>

- **Save** and **Open** store your keys, look, layers, text and timing in a `.json` file.
  Pictures, videos and music are not included.
- **Save current look**, at the bottom of the Finish panel, keeps a look with a thumbnail. Looks can be exported and imported.
- Fonts you load for text layers are saved inside the project file.

</details>

## Keyboard shortcuts

| Action | Shortcut |
|---|---|
| Command palette | Ctrl/⌘ + K |
| Render | Ctrl/⌘ + E |
| Play or pause | Space |
| Shuttle | J, K, L |
| Step one frame | ← → |
| Previous or next key | ↑ ↓ |
| Key all settings | I |
| Switch dope sheet and graph | D |
| Hide the interface | F |
| Jump to a panel | Alt + 1 to 9 |
| Interface size | Ctrl + Alt + = and − |
| Undo and redo | Ctrl/⌘ + Z, Ctrl/⌘ + Shift + Z |
| All shortcuts | ? |

## Development

```sh
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | Starts the development server |
| `npm run build` | Type-checks and writes the production build to `dist` |
| `npm test` | Runs the logic tests for keys, easings, modulators, project values and text |

Every push to `main` runs the tests and deploys to GitHub Pages. During development, a
[DialKit](https://github.com/joshpuckett/dialkit) panel lets you tune the layout live. It is not part of the production build.

Built with [Vite](https://vite.dev), TypeScript and [@opendaw/lib-jsx](https://www.npmjs.com/package/@opendaw/lib-jsx).

## Contributors

| | |
|---|---|
| **Bharat Singh** ([GUIMESH](https://www.guimesh.com), [@bharatpsingh](https://github.com/bharatpsingh)) | Product, design and testing |
| **Claude** ([Anthropic](https://www.anthropic.com)) | Development |
| **André Michelle** ([@andremichelle](https://github.com/andremichelle)) | Original Fake Shots renderer |

## License

Fake Shots is © André Michelle. Shotmesh, its additions and its name are © Bharat Singh (GUIMESH).
Shotmesh is not made or endorsed by André Michelle.

Both are free software under the [GNU Affero General Public License v3.0 or later](LICENSE). You may use, study,
change and share it. Anything built on it, including a version run as a website, must stay under the same license
with its source code available. See [NOTICE](NOTICE) for what changed and when.

### Third-party software

| Project | Used for | License |
|---|---|---|
| [Geist and Geist Mono](https://github.com/vercel/geist-font) | Fonts | SIL Open Font License 1.1 |
| [Lucide](https://lucide.dev) | Icons | ISC (see `LICENSE-lucide.txt`) |
| [Mediabunny](https://mediabunny.dev) | Video files | MPL-2.0 |
| [gifenc](https://github.com/mattdesl/gifenc) | GIF export | MIT |
| [fflate](https://github.com/101arrowz/fflate) | Zip files | MIT |

## Built on Fake Shots

<div align="center">

![An openDAW timeline rendered in perspective with shallow depth of field by Fake Shots](docs/screenshots/fake-shots-original.jpg)

<sub>A shot made with the original <a href="https://andremichelle.github.io/fake-shots/">Fake Shots</a> by <a href="https://github.com/andremichelle">André Michelle</a>, showing the openDAW timeline.</sub>

</div>

Shotmesh exists because of André Michelle's idea: shoot a flat interface like a real product, with a tilted camera,
real lens blur and light. His renderer powers every shot in Shotmesh.
Try the original at [andremichelle.github.io/fake-shots](https://andremichelle.github.io/fake-shots/)
and see the source at [github.com/andremichelle/fake-shots](https://github.com/andremichelle/fake-shots).
