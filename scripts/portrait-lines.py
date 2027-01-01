#!/usr/bin/env python3
"""Engraves a portrait of the museum's volumes: parallel lines that bend over the face and thicken where the photograph is dark.

The drawing is ours; what it is traced from is a picture of the collection with its source and its licence (src/lib/museum/volumes.ts).
Each line is one closed shape, so the file is small, is sharp at any size and takes the colour of the page (it is used as a mask).

Run by hand when a portrait is added: pip install numpy pillow && python3 scripts/portrait-lines.py
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parent.parent


# The outline of the person in santos-dumont.webp, by hand, in fractions of the picture: what is outside is the wall of the studio.
SANTOS = [(.435, .046), (.56, .044), (.60, .12), (.625, .145), (.72, .165), (.785, .225), (.775, .236), (.72, .262), (.675, .272), (.668, .30), (.64, .315), (.60, .345), (.598, .385),
          (.625, .41), (.74, .46), (.83, .52), (.865, .70), (.89, 1), (.05, 1), (.07, .70), (.09, .53), (.20, .47), (.33, .42), (.39, .36), (.385, .31), (.35, .30), (.33, .262), (.27, .25), (.22, .225), (.222, .19), (.30, .165), (.37, .15), (.40, .11)]


def engrave(source, outline, out, box, size, place, lines, bend, thin, thick, gamma=1.0, wall=0.3, feather=0.16):
    """box: what is cut from the picture (fractions). size: the drawing. place: where the cut goes in it (x, y, width). wall: how dark what is behind the person stays.
    The lines go on, flat and thin, to both edges."""
    photo = Image.open(ROOT / source).convert('L')
    w, h = photo.size
    person = Image.new('L', (w * 4, h * 4), 0)
    ImageDraw.Draw(person).polygon([(x * w * 4, y * h * 4) for x, y in outline], fill=255)
    person = person.resize((w, h), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.2))
    photo = ImageOps.autocontrast(photo, cutoff=1)
    behind = photo.filter(ImageFilter.GaussianBlur(6)).point(lambda t: round(255 - (255 - t) * wall))
    photo = Image.composite(photo, behind, person)
    photo = photo.crop((int(box[0] * w), int(box[1] * h), int(box[2] * w), int(box[3] * h)))
    x0, y0, width = place
    height = width * photo.height / photo.width
    tone = np.asarray(photo.resize((400, int(400 * photo.height / photo.width)), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.3)), float) / 255
    relief = np.asarray(Image.fromarray((tone * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(20)), float) / 255
    # What is as light as the wall does not bend.
    flat = float(np.median(relief[:, :12]))
    W, H = size
    pitch = H / lines
    xs = np.linspace(0, W, int(W / 4.2) + 1)
    paths = []
    for i in range(lines):
        y = (i + 0.5) * pitch
        u, v = (xs - x0) / width, (y - y0) / height
        inside = (u >= 0) & (u <= 1) & (0 <= v <= 1)
        # Towards its edges the picture fades into the lines around it.
        fade = np.clip(np.minimum(u, 1 - u) / feather, 0, 1) * np.clip(v / 0.06, 0, 1)
        fade = np.where(inside, fade * fade * (3 - 2 * fade), 0)
        col = np.clip(u * (tone.shape[1] - 1), 0, tone.shape[1] - 1)
        row = int(np.clip(v * (tone.shape[0] - 1), 0, tone.shape[0] - 1))
        dark = (1 - np.interp(col, np.arange(tone.shape[1]), tone[row])) ** gamma
        lift = np.interp(col, np.arange(tone.shape[1]), relief[row])
        middle = y - bend * pitch * fade * (lift - flat)
        half = pitch / 2 * (thin + fade * (dark * (thick - thin) - thin * 0.55 * (1 - dark)))
        top, bottom = middle - half, middle + half
        paths.append('M' + simple(xs, top) + 'L' + simple(xs[::-1], bottom[::-1]) + 'z')
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}"><path d="{"".join(paths)}"/></svg>\n'
    path = ROOT / out
    path.write_text(svg)
    print(out, len(svg), 'bytes')


def simple(xs, ys, slack=0.16):
    """Ramer, Douglas and Peucker: only the points the eye would miss."""
    keep = np.zeros(len(xs), bool)
    keep[[0, -1]] = True
    stack = [(0, len(xs) - 1)]
    while stack:
        a, b = stack.pop()
        if b - a < 2:
            continue
        line = ys[a] + (ys[b] - ys[a]) * (xs[a + 1:b] - xs[a]) / (xs[b] - xs[a])
        gap = np.abs(ys[a + 1:b] - line)
        k = int(gap.argmax())
        if gap[k] > slack:
            keep[a + 1 + k] = True
            stack += [(a, a + 1 + k), (a + 1 + k, b)]
    return ' '.join(f'{x:.0f} {y:.1f}'.replace('.0', '') for x, y in zip(xs[keep], ys[keep]))


if __name__ == '__main__':
    santos = 'public/museum/santos-dumont.webp'
    # The cover: lines cross the whole page, and a person is made of them.
    engrave(santos, SANTOS, 'public/museum/volume-1-capa.svg', (0.08, 0.0, 0.92, 0.565), (1600, 1000), (600, 0, 1038), 104, 2.2, 0.14, 1.0, 1.15, 0.42)
    # The profile: the whole portrait.
    engrave(santos, SANTOS, 'public/museum/volume-1-santos-dumont.svg', (0.0, 0.0, 1.0, 0.86), (900, 1109), (0, 0, 900), 128, 2.0, 0.1, 1.0, 1.15, 0.36, 0.1)
