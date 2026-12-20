"""Copy Stellarium's western constellation art into the app as white outlines.

usage: .venv/bin/python -I scripts/vendor-art.py SKYCULTURES_CHECKOUT

SKYCULTURES_CHECKOUT is a checkout of https://github.com/Stellarium/stellarium-skycultures
(see content/art/SOURCE.md for the commit). Needs src/data/generated/sky.json (`npm run data`).

Writes public/art/<name>.webp for each pool constellation with art, and content/art/anchors.json:
{ "<id>": { "file": "<name>.webp", "size": [w, h], "anchors": [[hip, x, y], x3] } }, pixel
positions of three stars in the image. Puppis and Vela use the Argo Navis image anchored on Carina.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

root = Path(__file__).resolve().parent.parent
western = Path(sys.argv[1]) / "western"
out_img = root / "public" / "art"
out_json = root / "content" / "art" / "anchors.json"
SHARED = {"Pup": "Car", "Vel": "Car"}


def outlines(src: Path) -> Image.Image:
    """The ink lines inside and around a grey-on-black drawing, as white on transparent."""
    lum = np.asarray(Image.open(src).convert("L"), float)
    body = Image.fromarray(((lum > 55) * 255).astype(np.uint8))
    near = np.asarray(body.filter(ImageFilter.MaxFilter(9))) > 0
    alpha = (np.clip((50 - lum) / 25, 0, 1) * near * 255).astype(np.uint8)
    white = np.full(alpha.shape, 255, np.uint8)
    return Image.fromarray(np.dstack([white, white, white, alpha]), "RGBA")


culture = json.loads((western / "index.json").read_text())
images = {c["id"].split()[-1]: c["image"] for c in culture["constellations"] if c.get("image")}
pool = [c["id"] for c in json.loads((root / "src" / "data" / "generated" / "sky.json").read_text())["pool"]]

out_img.mkdir(parents=True, exist_ok=True)
out_json.parent.mkdir(parents=True, exist_ok=True)
anchors, missing = {}, []
for cid in pool:
    img = images.get(SHARED.get(cid, cid))
    if not img:
        missing.append(cid)
        continue
    name = Path(img["file"]).stem + ".webp"
    outlines(western / img["file"]).save(out_img / name, "WEBP", lossless=True)
    anchors[cid] = {"file": name, "size": img["size"], "anchors": [[a["hip"], *a["pos"]] for a in img["anchors"]]}

out_json.write_text("{\n" + ",\n".join(f" {json.dumps(k)}: {json.dumps(v)}" for k, v in anchors.items()) + "\n}\n")
print(f"{len(anchors)} constellations with art; none for {', '.join(missing)}")
