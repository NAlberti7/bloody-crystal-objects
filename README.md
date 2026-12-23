# bloody-crystal-objects

A collection of playable objects by [nays](https://x.com/nays1_).

The first object is a glass organ suspended underwater. Its seventeen keys drift with the current. Touch a key, slide across the glass, or hold a chord and listen to the echoes fade into the water.

![The glass organ floating underwater](public/media/social.jpg)

The second object is a computer with a curved CRT, a glass case and an amber light behind the ribbon cable. Type on its miniature keyboard and watch the letters follow the moving screen.

![The glass computer floating underwater](public/media/terminal.webp)

Watch the six-second films with sound in your browser. The [organ performance](https://bloody-crystal-objects.vercel.app/press/bloody-crystal-objects.mp4) plays the score, and the [computer film](https://bloody-crystal-objects.vercel.app/press/computer.mp4) carries the sound of the water.

## Play

Use the arrow in the lower left to switch objects. Open `/#computer` to start on the computer. Tap the screen to bring up the phone keyboard. Press Enter for a new line, Backspace to delete a character and Escape to clear the display. Typed text stays in memory until you clear it or switch objects.

Use a mouse, touch, or a computer keyboard. If your browser blocks sound on load, tap anywhere once to start the water.

| Organ | Control |
| --- | --- |
| White keys | A S D F G H J K L ; |
| Black keys | W E R Y U O P |
| Sustain | Hold Space |
| Octave down or up | Z or X |

## How it works

[Blood](https://blood-lang.org/) builds the case, keys, circuitry and bubbles from geometry, then ray traces them on the CPU. The browser loops a six-second film and uses projected key positions from the same camera to track each key. The computer has 63 switches. The projected corners of its screen keep the live text aligned with the glass as the camera moves.

The fish swims around each object on a separate six-second path. Blood builds its face, scales and fins from geometry and procedural materials. A wave travels down the spine while the head turns towards the camera.

The sound is live. The organ from Pianato was ported to Blood and compiled to WebAssembly. Six drawbar harmonics share a vibrato, then pass through a low-pass filter and four echo paths. Filtered noise and short resonances create the current and bubbles. The computer sends its switch clicks through the same reverb. An AudioWorklet streams the stereo output.

## Run locally

The rendered films, key maps and compiled audio module are included. With Node.js 24 and npm, run

```sh
npm ci
npm run dev
```

Run `npm run build` to produce a static site in `dist/`. Serve that folder over HTTPS or localhost. Run `npm test` after building to check audio, key tracking and navigation in Chrome.

## Rebuild the artwork

The optional build uses Blood 0.0.19, Make, FFmpeg with libx264, cwebp and wasm-ld. Run `npm run art` for both viewport sizes, key geometry and the audio module. Run `make -C blood test` for the scene tests. The organ renderer caches completed frames. The computer uses one large frame for both crops and streams the frames to FFmpeg to limit disk use. Run `make -C blood terminal computer-photo` to rebuild its films and still.

Run `make -C blood movie` to render the square organ performance to `blood/renders/Pelagic-Pez.mp4`. The keys follow the score and FFmpeg copies the original stereo track from [the organ film](press/bloody-crystal-objects.mp4).

- [blood/art](blood/art) contains the two objects, the swimmer, their motion and the key projections.
- [blood/render](blood/render) handles optics, underwater lighting and film response.
- [sound/organ.blood](sound/organ.blood) synthesizes the organ, the computer switches and the water.
- [src/collection.js](src/collection.js) lists the objects and handles navigation.
- [references](references) holds the original images for visual comparison. The renderer and website work independently of them.

Inspired by [The Last Elevator](https://github.com/Adolanium/the-last-elevator).

<details>
<summary>Third-party notices</summary>

Inter Tight is bundled under the [SIL Open Font License](public/fonts/fontsource-variable-inter-tight-5.3.1.txt).

The following notice applies to the rendering code adapted from The Last Elevator.

~~~text
MIT License

Copyright (c) 2026 Adolanium

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~

</details>
