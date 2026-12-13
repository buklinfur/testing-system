#!/usr/bin/env python3
"""Icons of Solvr: the favicon and the icons for «add to home screen», written to frontend/public/.

    python3 frontend/scripts/make-icons.py                       # the temporary mark: a glossy bubble with an S
    python3 frontend/scripts/make-icons.py --from IMAGE           # from the owner's drawing (square, >= 512 px)

Needs only the system python3 with Pillow (python3-pil); the letter is drawn with PT Sans Bold from
node_modules/@fontsource/pt-sans (run `npm ci` first). The outputs are fixed names that index.html and
manifest.webmanifest point to, so replacing the icon is one run of this script (docs/FRONTEND.md, D-111).
"""

import argparse
import pathlib
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
FONT = ROOT / "node_modules/@fontsource/pt-sans/files/pt-sans-latin-700-normal.woff2"
SKY = (191, 230, 255, 255)  # --page-bg: under the icon where a platform does not allow transparency


def lerp(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def vertical(size, stops):
    """A vertical gradient through (offset, rgba) stops."""
    column = Image.new("RGBA", (1, size))
    for y in range(size):
        t = y / (size - 1)
        for (o1, c1), (o2, c2) in zip(stops, stops[1:]):
            if o1 <= t <= o2:
                column.putpixel((0, y), lerp(c1, c2, (t - o1) / (o2 - o1 or 1)))
                break
    return column.resize((size, size))


def bubble_mark(size=1024):
    """The temporary mark: a blue gel bubble, a white highlight, a white S with a soft shadow."""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    pad = size // 16
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).ellipse((pad, pad, size - pad, size - pad), fill=255)
    body = vertical(size, [(0, (109, 187, 255, 255)), (0.55, (22, 102, 197, 255)), (1, (11, 74, 154, 255))])
    img.paste(body, (0, 0), mask)
    rim = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(rim).ellipse((pad, pad, size - pad, size - pad), outline=(10, 63, 134, 255), width=size // 64)
    img.alpha_composite(rim)
    # the highlight: a white ellipse in the upper half, fading downwards
    hl_mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(hl_mask).ellipse((size * 0.2, size * 0.1, size * 0.8, size * 0.5), fill=255)
    fade = vertical(size, [(0, (255, 255, 255, 235)), (0.5, (255, 255, 255, 30)), (1, (255, 255, 255, 0))])
    highlight = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    highlight.paste(fade, (0, 0), hl_mask)
    img.alpha_composite(highlight)
    # the letter
    font = ImageFont.truetype(str(FONT), int(size * 0.62))
    letter = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(letter)
    box = d.textbbox((0, 0), "S", font=font)
    x = (size - (box[2] - box[0])) / 2 - box[0]
    y = (size - (box[3] - box[1])) / 2 - box[1] + size * 0.02
    shadow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).text((x, y + size * 0.015), "S", font=font, fill=(0, 30, 80, 150))
    img.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(size / 120)))
    d.text((x, y), "S", font=font, fill=(255, 255, 255, 255))
    img.alpha_composite(letter)
    return img


def from_drawing(path):
    src = Image.open(path).convert("RGBA")
    side = max(src.size)
    square = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    square.paste(src, ((side - src.width) // 2, (side - src.height) // 2))
    return square.resize((1024, 1024), Image.LANCZOS)


def on_sky(img):
    """Opaque: iOS paints a transparent icon black."""
    out = Image.new("RGBA", img.size, SKY)
    out.alpha_composite(img)
    return out


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--from", dest="source", type=pathlib.Path, help="the owner's drawing (PNG/WebP, square)")
    args = parser.parse_args(argv)
    if args.source is None and not FONT.exists():
        sys.exit(f"no {FONT}: run `npm ci` in frontend/ first")
    master = bubble_mark() if args.source is None else from_drawing(args.source)
    PUBLIC.mkdir(exist_ok=True)
    out = {
        "icon-512.png": master.resize((512, 512), Image.LANCZOS),
        "icon-192.png": master.resize((192, 192), Image.LANCZOS),
        "apple-touch-icon.png": on_sky(master).resize((180, 180), Image.LANCZOS),
    }
    for name, image in out.items():
        image.save(PUBLIC / name, optimize=True)
    master.save(PUBLIC / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    for name in [*out, "favicon.ico"]:
        print(f"{name}: {(PUBLIC / name).stat().st_size} bytes")


if __name__ == "__main__":
    main()
