import { skyData } from "../data";
import { proj, SKY_MAX_MAG, SkyAt } from "../engine/geometry";
import { nightDate } from "../engine/night";
import { s } from "./dom";
import { drawStar, starR } from "./stars";

const GOLD = "#ffd479";
const LINE = "#5b8cff";
/** The view: the night sky across the setup column, the globe in the middle. */
const W = 360;
const H = 230;
const CX = W / 2;
const CY = H / 2;
const R = 80;
const MERIDIANS = 6;
/** Turning rates, radians of phase per second; one meridian goes full → edge-on → full in π. */
const SPEED = { idle: Math.PI / 14, finding: Math.PI / 2.2, found: Math.PI / 40, still: Math.PI / 28 } as const;
/** Stereographic distance of the horizon from the zenith in `proj` units, and the scale that puts it at the view's corners. */
const HORIZON = 2 * (180 / Math.PI);
const SKY_SCALE = Math.hypot(CX, CY) / HORIZON;

export type GlobeState = "idle" | "finding" | "found";

export interface Globe {
  svg: SVGSVGElement;
  /** Idle turns slowly, finding turns fast, found lights the latitude's ring and drops a pin on it. */
  set(state: GlobeState, lat?: number): void;
  /** The stars overhead tonight at a place, behind the globe; a new place fades in over the old. */
  sky(lat: number, lon: number): void;
}

const reducedMotion = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;
const rad = (d: number): number => (d * Math.PI) / 180;

/** Half-width of meridian `i` (of six, 30° apart) when the globe has turned by `theta` radians. */
export function meridianRx(i: number, theta: number): number {
  return R * Math.abs(Math.sin(rad(i * 30) + theta));
}

/**
 * The stars above the horizon at a place at 9pm local solar time on `date` (the puzzle's sky),
 * looking straight up with south at the bottom, as [x, y, magnitude] in the globe's view.
 */
export function overheadStars(lat: number, lon: number, date: string, maxMag = SKY_MAX_MAG): [x: number, y: number, mag: number][] {
  const at = new SkyAt(lat, lon, date);
  const out: [number, number, number][] = [];
  for (const [, ra, dec, mag] of skyData.stars) {
    if (mag > maxMag) continue;
    const [alt, az] = at.altaz(ra, dec);
    if (alt <= 0) continue;
    const [px, py] = proj(alt, az, 90, 180);
    const x = CX + px * SKY_SCALE;
    const y = CY + py * SKY_SCALE;
    if (x >= 0 && x <= W && y >= 0 && y <= H) out.push([x, y, mag]);
  }
  return out;
}

/**
 * An orthographic globe over the night sky: parallels every 30° and meridians that turn, driven by
 * one animation frame loop; on "found", the player's latitude as a gold ring (far half dim, near half
 * bright) with a pin on its near side.
 */
export function makeGlobe(parent: Element): Globe {
  const svg = s("svg", { class: "globe", viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true" }, parent);
  svg.innerHTML = `<defs><radialGradient id="globe-fill" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#1c2a4f"/>` +
    `<stop offset="1" stop-color="#060a16"/></radialGradient><clipPath id="globe-clip"><circle cx="${CX}" cy="${CY}" r="${R}"/></clipPath></defs>`;
  const skyLayer = s("g", {}, svg);
  s("circle", { cx: CX, cy: CY, r: R + 10, fill: LINE, "fill-opacity": 0.05 }, svg);
  s("circle", { cx: CX, cy: CY, r: R, fill: "url(#globe-fill)", stroke: "#2a3558", "stroke-width": 1.4 }, svg);
  const inside = s("g", { "clip-path": "url(#globe-clip)" }, svg);
  const meridians = Array.from({ length: MERIDIANS }, () =>
    s("ellipse", { cx: CX, cy: CY, rx: R, ry: R, fill: "none", stroke: LINE, "stroke-opacity": 0.35, "stroke-width": 1 }, inside));
  const ring = (l: number) => ({ y: CY - R * Math.sin(rad(l)), rx: R * Math.cos(rad(l)) });
  for (const l of [-60, -30, 0, 30, 60]) {
    const { y, rx } = ring(l);
    s("ellipse", { cx: CX, cy: y, rx, ry: rx * 0.16, fill: "none", stroke: LINE, "stroke-opacity": 0.3, "stroke-width": 1 }, inside);
  }
  const band = s("g", {}, inside);
  const pin = s("g", {}, svg);

  // Turning: the phase advances at a rate that eases toward the state's speed.
  let state: GlobeState = "idle";
  let theta = 0;
  let speed: number = reducedMotion() ? SPEED.still : SPEED.idle;
  let last = performance.now();
  const target = () => (reducedMotion() ? SPEED.still : SPEED[state]);
  const draw = () => meridians.forEach((m, i) => m.setAttribute("rx", meridianRx(i, theta).toFixed(2)));
  const frame = (now: number) => {
    if (!svg.isConnected) return; // the screen moved on
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    speed += (target() - speed) * Math.min(1, dt * 3);
    theta = (theta + speed * dt) % (2 * Math.PI);
    draw();
    requestAnimationFrame(frame);
  };
  draw();
  requestAnimationFrame((now) => { last = now; requestAnimationFrame(frame); });

  function set(next: GlobeState, lat = 0): void {
    state = next;
    band.innerHTML = "";
    pin.innerHTML = "";
    svg.classList.remove("found");
    if (next !== "found") return;
    const { y, rx } = ring(lat);
    const ry = rx * 0.16;
    const arc = (sweep: number, op: number, w: number) =>
      `<path d="M${CX - rx} ${y}A${rx} ${ry} 0 0 ${sweep} ${CX + rx} ${y}" fill="none" stroke="${GOLD}" stroke-opacity="${op}" stroke-width="${w}"/>`;
    band.innerHTML = arc(1, 0.3, 2) + arc(0, 0.95, 3);
    const py = y + ry;
    pin.innerHTML = `<circle class="globe-pulse" cx="${CX}" cy="${py}" r="6" fill="none" stroke="${GOLD}" stroke-width="1.6"/>` +
      `<g class="globe-pin"><path d="M${CX} ${py}c-3 -6 -8 -9 -8 -15a8 8 0 1 1 16 0c0 6 -5 9 -8 15z" fill="${GOLD}"/>` +
      `<circle cx="${CX}" cy="${py - 15}" r="3" fill="#1a1405"/></g>`;
    requestAnimationFrame(() => svg.classList.add("found"));
  }

  function sky(lat: number, lon: number): void {
    const layer = s("g", { class: "globe-sky" }, skyLayer);
    for (const [x, y, mag] of overheadStars(lat, lon, nightDate(new Date(), lat, lon))) drawStar(layer, x, y, starR(mag, 1.6), mag, 0.85);
    // Cross-fade: the new field comes in over the old, which then leaves.
    const old = [...skyLayer.children].filter((g) => g !== layer);
    requestAnimationFrame(() => layer.classList.add("shown"));
    old.forEach((g) => { g.classList.remove("shown"); setTimeout(() => g.remove(), 700); });
  }

  return { svg, set, sky };
}
