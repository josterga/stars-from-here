"""Turn source art into card overlays: white strokes on transparent, for the dark card back.

usage: prep.py OUT_DIR STELLARIUM_ILLUSTRATIONS_DIR BODE_DIR

Stellarium (grey drawing on black): `<name>-soft.png` keeps the shading as alpha;
`<name>-lines.png` keeps only the ink lines inside and around the figure.
Bode (black ink on paper): `<name>-bode.png` keeps the ink, inverted to white.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

out, stel, bode = (Path(a) for a in sys.argv[1:4])
out.mkdir(parents=True, exist_ok=True)


def white(alpha: np.ndarray) -> Image.Image:
    a = np.clip(alpha, 0, 1)
    rgba = np.dstack([np.full(a.shape, 255, np.uint8)] * 3 + [(a * 255).astype(np.uint8)])
    return Image.fromarray(rgba, "RGBA")


for name in ("orion", "scorpius", "cygnus"):
    g = Image.open(stel / f"{name}.webp").convert("L")
    L = np.asarray(g, float)
    white(L / 160).save(out / f"{name}-soft.png")
    body = Image.fromarray(((L > 55) * 255).astype(np.uint8))
    near = np.asarray(body.filter(ImageFilter.MaxFilter(9))) > 0
    ink = np.clip((50 - L) / 25, 0, 1)
    white(ink * near).save(out / f"{name}-lines.png")

for name in ("orion", "sco"):
    p = bode / f"{name}.jpg"
    L = np.asarray(Image.open(p).convert("L"), float)
    white((200 - L) / 130).save(out / f"{name}-bode.png")
