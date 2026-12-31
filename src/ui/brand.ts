import { h } from "./dom";

const GOLD = "#ffd479";
const LINE = "#5b8cff";
const STAR = "#e8ecf4";

/** The three small figures around the guide in the app icon, in a 100 × 100 box. */
const FIGURES = [
  [[38, 16], [50, 22], [62, 15], [58, 28]],
  [[16, 58], [26, 66], [20, 78], [32, 82]],
  [[70, 58], [82, 54], [86, 68], [76, 76]],
] as const;

const sparkle = (x: number, y: number, r: number): string =>
  `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" fill="${GOLD}"/>`;

/** The app icon: the gold guide with three small constellations, each with one brighter star (docs/app-icon.md). */
export function appIconSvg(): string {
  const figs = FIGURES.map((f) =>
    `<polyline points="${f.map((p) => p.join(",")).join(" ")}" fill="none" stroke="${LINE}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    f.map(([x, y], k) => `<circle cx="${x}" cy="${y}" r="${k === 1 ? 4.2 : 2.8}" fill="${STAR}"/>`).join(""),
  ).join("");
  return `<svg class="app-icon" viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="app-icon-bg" cx="35%" cy="25%" r="85%">` +
    `<stop offset="0" stop-color="#1a2440"/><stop offset="1" stop-color="#05070f"/></radialGradient></defs>` +
    `<rect width="100" height="100" fill="url(#app-icon-bg)"/>${figs}${sparkle(50, 52, 15)}</svg>`;
}

export interface BrandRow {
  row: HTMLElement;
  /** Where the answering time goes, when the row has one. */
  timer?: HTMLElement;
}

/** The top row on every screen: icon and name, the answering time while playing, then How to play and Menu. */
export function brandRow(parent: HTMLElement, opts: { timer?: boolean; onHelp: () => void; onMenu: () => void }): BrandRow {
  const row = h("div", { class: "top" }, parent);
  h("h1", { class: "brand", html: `${appIconSvg()}<span>Stars from Here</span>` }, row);
  const timer = opts.timer ? h("span", { class: "timer", "aria-label": "Answering time" }, row) : undefined;
  h("button", { class: "icon-btn", text: "?", "aria-label": "How to play", onclick: opts.onHelp }, row);
  h("button", { class: "icon-btn", html: "&#9776;", "aria-label": "Menu", onclick: opts.onMenu }, row);
  return { row, timer };
}
