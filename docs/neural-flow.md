# Neural Flow

The last picture of the Home, over its closing sentence. An artistic and mathematical drawing of a network through which the six areas pass; it does not show the inside of any real model. The name is internal and is not on the page.

| File | What it is |
|---|---|
| `src/lib/home/neural.ts` | The network in numbers: columns, heights, lines, signals, the five moments, and the still. The same every time. |
| `src/components/home/NeuralFlow.astro` | Its place, with the still in SVG. |
| `src/scripts/home/neural.ts` | The shaders (GLSL ES 3.00), the device (`Net`) and when it plays (`start`). |
| `src/scripts/home/page.ts` | Asks for that file when its place is one window away. |
| `src/styles/home.css` (`.neural-flow`) | Its size and the colours, which the canvas reads from the page. |

## How it is drawn

- Columns of neurons, open and closed by turns (7 on a phone, 9 on a tablet, 11 on a computer). Each neuron is linked to the whole next column: 30 % of the lines stay in their area, the others go to any. A line goes from the colour of one end to that of the other.
- The lines are added up once in a 16-bit float texture, a part at each frame for as long as the device does it in time. After that a frame is the texture, the signals and the neurons: it costs the same with 3 000 lines or with 60 000.
- The curves never turn back, so the lines are shown growing by uncovering the texture.
- The dark theme adds light to the page; the light theme takes it away, as ink does, and holds the crossings to a grey.

## When it plays

Forms (0 s), wakes (0.85), comes together (1.75), works (2.5), settles (3.7), is still (4.9). Once, and under five seconds, so it needs no button (WCAG 2.2.2). Out of sight or in a hidden tab it waits. At the end the texture is released and no more frames are asked for.

With `prefers-reduced-motion` it is whole at once. Without script, without WebGL 2 or a float target, when the file does not come, or when the device drops the context, the still has its place. If the context comes back, so does the canvas, already at rest. A new theme or width draws it again, at rest if it had begun (theme) or from where it was (width).

## How much is drawn

| Width | Cores | Lines at most | Signals |
|---|---|---|---|
| < 600 | < 6 | 3 000 | 150 |
| < 600 | ≥ 6 | 7 000 | 150 |
| < 1100 | | 16 000 | 320 |
| ≥ 1100 | | 36 000 | 620 |
| ≥ 1800 | ≥ 8 | 60 000 | 620 |

What is reached is what the device adds up in 0.9 s (0.35 s for who goes straight there). When half the frames take more than 24 ms there are fewer signals. The canvas has at most 2 pixels for each CSS pixel, and 5 million in all.

## Known

- The canvas must not be asked for with `alpha: false`: Chromium then leaves part of it empty while its top is under the fixed header. There is a test.
- At rest it is drawn in two frames, one after the other: WebKit goes on showing the previous picture when one frame alone comes after a pause. There is a test.
- Firefox could only be tested without WebGL (the machine of the tests gives it none): there the still was proven, not the animation.
- No physical phone or tablet was used. The frame rates measured are of drawing by software.
