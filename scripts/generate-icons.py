#!/usr/bin/env python3
"""Generate Halqoh's app icons, favicons and iOS launch screens.

Draws the Halqoh emblem (gold and teal crescents around a dark lens, the
same mark as images/halqoh-social.png) on the app's ink background.
Needs Pillow and NumPy:  python3 scripts/generate-icons.py
Writes into public/ (icons/, splash/, favicon.ico, favicon-32.png).
"""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"

INK = (0x07, 0x10, 0x1C)
INK_1 = (0x0C, 0x18, 0x27)
GOLD = (0xC8, 0x92, 0x2A)
TEAL = (0x4B, 0xBF, 0xAD)

# Emblem geometry, in units where the coloured disc is 420 wide.
RX, RY = 210.0, 199.0          # coloured ellipse
RING = (0.0, 3.0, 216.0)        # dark ring behind it (cx, cy, r)
LENS = (178.85, 15.5, 279.3)    # outer lens arcs (|cx|, cy, r)
CORE = (141.6, 20.5, 201.6)     # inner lens arcs
EMBLEM_R = 216.0                # radius of the whole mark
SS = 4                          # supersampling factor


def _lens(x, y, spec):
    cx, cy, r = spec
    inside = r * r - (y - cy) ** 2
    w = -cx + np.sqrt(np.clip(inside, 0, None))
    return (inside > 0) & (np.abs(x) <= w)


def render(width, height, diameter, background=INK, corner=0.0, ring_bg=None):
    """Return an RGBA image with the emblem centred.

    diameter: emblem diameter in pixels. background: RGB or None for
    transparent. corner: corner radius as a fraction of the shorter side.
    ring_bg: draw a filled disc of this colour behind the emblem.
    """
    W, H = width * SS, height * SS
    scale = (diameter * SS) / (2 * EMBLEM_R)
    ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
    x = (xs + 0.5 - W / 2) / scale
    y = (ys + 0.5 - H / 2) / scale

    rgba = np.zeros((H, W, 4), dtype=np.float32)
    if background is not None:
        rgba[..., :3] = background
        rgba[..., 3] = 255
        if corner:
            rad = corner * min(W, H)
            dx = np.maximum(np.maximum(rad - xs - 0.5, xs + 0.5 - (W - rad)), 0)
            dy = np.maximum(np.maximum(rad - ys - 0.5, ys + 0.5 - (H - rad)), 0)
            rgba[..., 3] = np.where(dx * dx + dy * dy > rad * rad, 0, 255)

    def paint(mask, colour):
        rgba[mask, :3] = colour
        rgba[mask, 3] = 255

    rcx, rcy, rr = RING
    ring = (x - rcx) ** 2 + (y - rcy) ** 2 <= rr * rr
    if ring_bg is not None:
        paint((x ** 2 + (y - rcy) ** 2) <= (rr + 4) ** 2, ring_bg)
    paint(ring, INK_1)
    ell = (x / RX) ** 2 + (y / RY) ** 2 <= 1
    paint(ell & (x < 0), GOLD)
    paint(ell & (x >= 0), TEAL)
    paint(ring & _lens(x, y, LENS), INK_1)
    paint(_lens(x, y, CORE), INK)

    img = Image.fromarray(rgba.clip(0, 255).astype(np.uint8), "RGBA")
    return img.resize((width, height), Image.LANCZOS)


def save(img, rel, opaque=False):
    path = PUBLIC / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    if opaque:
        img = img.convert("RGB")
    img.save(path, optimize=True)
    print(f"wrote {rel} ({path.stat().st_size // 1024} KB)")


def main():
    # Install icons ("any"): rounded tile, for desktop and the install sheet.
    for size in (192, 512):
        save(render(size, size, size * 0.72, corner=0.225), f"icons/icon-{size}.png")
    # Maskable: full bleed, mark inside the 80% safe zone.
    for size in (192, 512):
        save(render(size, size, size * 0.58), f"icons/maskable-{size}.png", opaque=True)
    # Apple touch icon: full bleed, iOS rounds the corners itself.
    save(render(180, 180, 180 * 0.68), "icons/apple-touch-icon.png", opaque=True)
    # Shortcut icon size used by Android launchers.
    save(render(96, 96, 96 * 0.72, corner=0.225), "icons/icon-96.png")

    # Favicons: the mark on a dark disc, transparent around it.
    fav = render(256, 256, 256 * 0.98, background=None, ring_bg=INK)
    save(fav.resize((32, 32), Image.LANCZOS), "favicon-32.png")
    fav.save(PUBLIC / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    print("wrote favicon.ico")

    # iOS launch screens (portrait), so the app opens on ink, not white.
    for w, h in SPLASH_SIZES:
        save(render(w, h, w * 0.34), f"splash/launch-{w}x{h}.png", opaque=True)


# Portrait pixel sizes of current iPhones; index.html maps each to its device.
SPLASH_SIZES = [
    (1320, 2868), (1206, 2622), (1290, 2796), (1179, 2556), (1284, 2778),
    (1170, 2532), (1125, 2436), (1242, 2688), (828, 1792), (1242, 2208),
    (750, 1334), (640, 1136),
]

if __name__ == "__main__":
    main()
