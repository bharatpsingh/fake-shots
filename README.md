# Fake Shots

A WebGL studio for tilted macro shots of user interfaces, with real lens blur, a focus point and a light.
Built with [Vite](https://vite.dev) and [@opendaw/lib-jsx](https://www.npmjs.com/package/@opendaw/lib-jsx).

This is a modified version of [Fake Shots by André Michelle](https://github.com/andremichelle/fake-shots),
extended by Bharat Singh ([GUIMESH](https://www.guimesh.com)) with layers, keyframe animation and video export.

![openDAW timeline in perspective with shallow depth of field](docs/example.jpg)

## Use

- Click the image to set the focus
- Drag to move, shift + drag to tilt, scroll to zoom
- Double-click a slider to reset it
- Drop an image or video on the page, or choose **Open image or video**, to use your own
- Choose **Capture app window** to take a screenshot of any open app, screen or tab and use it right away
  (desktop browsers only, macOS asks once to allow screen recording for the browser)
- **Save PNG** exports up to 3840 px on the long side

### Layers

- The tilted picture can be a still (PNG, JPG, WebP), an animated GIF or WebP, or a video (MP4, WebM)
- **Open background** puts any of these behind it, shift + drop does the same
- The background shows around the picture when **Always fill the frame** is off, with its own blur,
  brightness, zoom and parallax, plus rounded corners and a soft shadow for the picture
- Animated pictures and videos loop on the timeline

### Animation

- Move the playhead, set the look, press **Set key** (or K). Do that at different times and the look moves between them
- Every slider, the position and the focus point animate, zoom moves evenly in log space
- Select a keyframe to choose how the move to the next one runs: smooth, linear, ease in, ease out or hold
- Drag keyframes along the track. Space plays, the arrow keys step one frame (shift: one second)
- **Set key** lights up when the look differs from the keyframes at the playhead, a move of the playhead discards that change
- **Save project** and **Open project** keep keyframes and look in a file, pictures and videos are not part of it

### Looks

- **Save look** under My looks keeps the current look in the browser, **Export** and **Import** share them as a file

### Video export

- **Export video** renders the timeline frame by frame at the chosen size and aspect ratio
- **MP4 video** is H.264, encoded in the browser, nothing is uploaded (Chrome or Edge recommended)
- **PNG sequence** writes numbered PNG files into a folder you choose (Chrome or Edge on a desktop)
- **Draft**, **Good** and **Best** set the lens samples per frame, Best is the same quality as Save PNG
- There is no audio, add music in your video editor

## Develop

```sh
npm install
npm run dev
```

`npm run build` type-checks and writes the production build to `dist`.

Every push to `main` deploys to GitHub Pages (`.github/workflows/pages.yml`). This needs **Settings > Pages > Source** set
to **GitHub Actions** once.

## License

[AGPL-3.0-or-later](LICENSE)
