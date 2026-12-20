# Card-back art

Decision record for the constellation art behind the stick figure on each card back. Date: 2026-12-20.

## What shipped

White outlines of Johan Meuris's Stellarium illustrations, at 32% opacity behind the gold stick figure, fitted to the card by three anchor stars per image. Launch 1 used a best-fit emoji per constellation, centred on the card and not aligned with the stars.

## The orientation problem

Cards use a zenith-up projection centred on the figure (`src/engine/geometry.ts`), so a constellation's angle on the card depends on the place and the night: Orion from Sydney is roughly upside down compared with London. Art has to be drawn in its own frame and mapped onto the card each time. Three stars with known pixel positions in the image fix an affine map (rotation, scale, shear, shift) onto their projected card positions. The stereographic projection is conformal, so the map lines the whole drawing up closely, not only at the anchors.

## Sources compared

| Source | License | Coverage | Fit | Look |
|---|---|---|---|---|
| Stellarium western sky culture, art by Johan Meuris | Illustrations: Free Art License. Text and data (including anchors): CC BY-SA. Stated in `western/description.md`; no version numbers given | 43 of 46 pool constellations; Argo Navis covers Carina, Puppis, Vela; nothing for Triangulum Australe | Three HIP anchors per image, ready to use | Grey shaded drawings on black, clean ink outlines |
| Bode, *Uranographia* (1801) | Public domain. SLUB Dresden and e-rara scans carry the Public Domain Mark; Science Museum scans are CC BY-NC-SA | All, on multi-figure plates | Anchors placed by hand | Engravings with grid, labels, neighbouring figures, and background stars; would need hand-tracing per figure |
| Hevelius, *Firmamentum Sobiescianum* (1690) | Public domain | All | By hand | Drawn as seen on a globe, mirrored against the sky |

The mockup (`research/art-mockup/`) put each source on real cards for London and Sydney: Orion, Scorpius, and Cygnus as emoji, Stellarium outlines, Stellarium shaded, and a hand-registered Bode Orion plate. Stellarium outlines read clearly at card size; the raw Bode plate was too busy.

## Choices

- **Outlines, not shading.** `scripts/vendor-art.py` keeps the ink lines inside and around the figure (dark pixels within a few pixels of the grey body) and drops the shading. The result is closer to line art and quieter behind the stick figure.
- **White, not gold.** A second mockup compared white at 32%, gold at 32%, and gold at 20%. Gold at 32% merged with the gold stick figure (Orion was hard to read); gold at 20% faded out on a phone-sized card.
- **Faint anchor stars kept.** 8 anchor stars are fainter than magnitude 5.0. The sky data keeps them so the fit works; cards still draw only stars to 5.0.
- **Credit on the card back.** The Free Art License asks for the author's name and the license wherever the work is shown, so each card back with art carries "Art: Johan Meuris, Free Art License", linked to `public/art/LICENSE.txt` (credit, originals, changes, and the license text).
- **Triangulum Australe** keeps its 🔺 emoji.
- **Committed images, not a build step.** The images are converted once with the research venv (Pillow) and committed, so `npm` builds need no image tooling.
