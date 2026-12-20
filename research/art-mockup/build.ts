/**
 * Card-back art comparison: the same card at a northern and a southern place, with each art
 * source fitted to the card by three anchor stars (an affine map from image pixels to card units).
 *
 * usage: node research/art-mockup/build.ts ART_DIR OUT_HTML
 * ART_DIR holds the PNGs from prep.py.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "vite";

const [artDir, outHtml] = process.argv.slice(2) as [string, string];

const vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
const geo = await vite.ssrLoadModule("/src/engine/geometry.ts");
const data = await vite.ssrLoadModule("/src/data/index.ts");
await vite.close();

type Anchors = [hip: number, u: number, v: number][];
interface Art { label: string; file: string; size: [number, number]; anchors: Anchors; note: string; tint?: "gold"; opacity?: number }
interface Subject { id: string; date: string; emoji: string; arts: Art[] }

/** Stellarium western sky culture anchors, from western/index.json. */
const stel = (name: string, anchors: Anchors): Art[] =>
  process.env.TINTS
    ? [
        { label: "White outlines", file: `${name}-lines.png`, size: [512, 512], anchors, note: "32% opacity" },
        { label: "Gold outlines", file: `${name}-lines.png`, size: [512, 512], anchors, note: "32% opacity", tint: "gold" },
        { label: "Gold outlines, fainter", file: `${name}-lines.png`, size: [512, 512], anchors, note: "20% opacity", tint: "gold", opacity: 0.2 },
      ]
    : [
        { label: "Stellarium, outlines", file: `${name}-lines.png`, size: [512, 512], anchors, note: "Meuris art, ink lines only" },
        { label: "Stellarium, shaded", file: `${name}-soft.png`, size: [512, 512], anchors, note: "Meuris art as drawn" },
      ];

const subjects: Subject[] = [
  {
    id: "Ori", date: "2027-01-15", emoji: "🏹",
    arts: [
      ...stel("orion", [[27913, 59, 11], [27366, 329, 477], [22449, 421, 91]]),
      ...(process.env.TINTS ? [] : [{ label: "Bode 1801, raw plate", file: "orion-bode.png", size: [451, 546], anchors: [[27989, 150, 260], [25336, 242, 277], [24436, 277, 462]], note: "Commons crop, hand-registered" } as Art]),
    ],
  },
  { id: "Sco", date: "2027-07-01", emoji: "🦂", arts: stel("scorpius", [[78820, 447, 29], [85927, 62, 365], [82729, 217, 462]]) },
  { id: "Cyg", date: "2027-09-01", emoji: "🦢", arts: stel("cygnus", [[107310, 7, 382], [94779, 474, 46], [95947, 467, 453]]) },
];

const places = [
  { name: "London", lat: 51.51, lon: -0.13 },
  { name: "Sydney", lat: -33.87, lon: 151.21 },
];

/** Solve x = a·u + c·v + e, y = b·u + d·v + f through three point pairs. */
function affine(src: [number, number][], dst: [number, number][]): number[] {
  const [[u1, v1], [u2, v2], [u3, v3]] = src;
  const det = u1 * (v2 - v3) - v1 * (u2 - u3) + (u2 * v3 - u3 * v2);
  const solve = (k: 0 | 1) => {
    const [p1, p2, p3] = dst.map((d) => d[k]) as [number, number, number];
    return [
      (p1 * (v2 - v3) - v1 * (p2 - p3) + (p2 * v3 - p3 * v2)) / det,
      (u1 * (p2 - p3) - p1 * (u2 - u3) + (u2 * p3 - u3 * p2)) / det,
      (u1 * (v2 * p3 - v3 * p2) - v1 * (u2 * p3 - u3 * p2) + p1 * (u2 * v3 - u3 * v2)) / det,
    ];
  };
  const [a, c, e] = solve(0);
  const [b, d, f] = solve(1);
  return [a, b, c, d, e, f];
}

const png = (file: string) => `data:image/png;base64,${readFileSync(`${artDir}/${file}`).toString("base64")}`;
const pts = (seg: number[][]) => seg.map((p) => p.join(",")).join(" ");
const starR = (mag: number, unit: number) => Math.max(unit * 0.22, unit * 0.3 * Math.pow(Math.max(5.6 - mag, 0.3), 1.25));

function card(g: any, place: (typeof places)[number], date: string, art?: Art, emoji?: string): string {
  const [x0, y0, w] = g.box;
  const unit = w / 100;
  let under = "";
  if (emoji) under = `<text x="${x0 + w / 2}" y="${y0 + w * 0.62}" font-size="${w * 0.55}" text-anchor="middle" opacity="0.14">${emoji}</text>`;
  if (art) {
    const sky = new geo.SkyAt(place.lat, place.lon, date);
    const dst = art.anchors.map(([hip]) => {
      const s = data.star(hip);
      if (!s) throw new Error(`No star HIP ${hip}`);
      return geo.proj(...sky.altaz(s[1], s[2]), g.alt, g.az);
    });
    const m = affine(art.anchors.map(([, u, v]) => [u, v]), dst);
    under = `<image href="${png(art.file)}" width="${art.size[0]}" height="${art.size[1]}" transform="matrix(${m.join(" ")})" opacity="${art.opacity ?? 0.32}"${art.tint ? ' filter="url(#gold)"' : ""}/>`;
  }
  const lines = g.lines.map((seg: number[][]) => `<polyline points="${pts(seg)}"/>`).join("");
  const stars = g.stars
    .filter((s: number[]) => s[3])
    .map(([x, y, mag]: number[]) => `<circle cx="${x}" cy="${y}" r="${starR(mag, unit)}" fill="#fff"/>`)
    .join("");
  return `<svg viewBox="${x0} ${y0} ${w} ${w}">${under}<g stroke="var(--accent)" stroke-width="${unit * 0.6}" fill="none" opacity="0.9" stroke-linecap="round">${lines}</g>${stars}</svg>`;
}

let body = "";
for (const sub of subjects) {
  const name = data.constellation(sub.id).name;
  body += `<h2>${name}</h2>`;
  const cols = [{ label: "Emoji (today)", note: "", art: undefined as Art | undefined, emoji: sub.emoji }, ...sub.arts.map((a) => ({ label: a.label, note: a.note, art: a, emoji: undefined }))];
  body += `<div class="grid" style="grid-template-columns: 90px repeat(${cols.length}, 1fr)"><div></div>`;
  for (const c of cols) body += `<div class="head">${c.label}<small>${c.note}</small></div>`;
  for (const place of places) {
    const night = geo.nightGeometry(place.lat, place.lon, sub.date, "HIP 32349", [sub.id]);
    const g = night.cards[0];
    body += `<div class="place">${place.name}<small>${sub.date}, 9pm<br>${g.where}</small></div>`;
    for (const c of cols) body += `<div class="cell">${card(g, place, sub.date, c.art, c.emoji)}</div>`;
  }
  body += `</div>`;
}

writeFileSync(
  outHtml,
  `<!doctype html><meta charset="utf-8"><title>Card-back art comparison</title>
<style>
:root { color-scheme: dark; --accent: #ffd479; }
body { background: #05070f; color: #e8ecf4; font: 15px/1.4 system-ui, sans-serif; margin: 24px; }
h1 { font-size: 20px; } h2 { font-size: 17px; color: var(--accent); margin: 28px 0 8px; }
.grid { display: grid; gap: 10px; align-items: center; max-width: 1200px; }
.head, .place { font-size: 13px; } small { display: block; color: #7f88a0; font-size: 11px; }
.cell svg { width: 100%; aspect-ratio: 1; display: block; background: #0d1322; border: 1px solid #1d263d; border-radius: 12px; overflow: hidden; }
p { color: #7f88a0; max-width: 900px; }
</style>
<h1>Card-back art comparison</h1>
<p>Each card is the app's card projection (zenith up, centred on the figure) at 9pm local solar time. Art is placed by an affine fit through three anchor stars, at 32% opacity behind the gold stick figure. Stellarium art: Johan Meuris, Free Art License; anchors from Stellarium's western sky culture (CC BY-SA). Bode: Uranographia (1801), public domain, Wikimedia Commons crop.</p>
<svg width="0" height="0" style="position:absolute"><filter id="gold" color-interpolation-filters="sRGB"><feColorMatrix values="1 0 0 0 0 0 0.831 0 0 0 0 0 0.475 0 0 0 0 0 1 0"/></filter></svg>
${body}`,
);
console.log(outHtml);
