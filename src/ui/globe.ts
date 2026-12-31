import { s } from "./dom";

const GOLD = "#ffd479";
const LINE = "#5b8cff";
const R = 80;
const C = 100;

export type GlobeState = "idle" | "finding" | "found";

export interface Globe {
  svg: SVGSVGElement;
  /** Idle turns slowly, finding turns fast, found lights the latitude's ring and drops a pin on it. */
  set(state: GlobeState, lat?: number): void;
}

const reducedMotion = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;
const rad = (d: number): number => (d * Math.PI) / 180;

/**
 * An orthographic globe: parallels every 30°, meridians that turn, and on "found" the player's latitude
 * as a gold ring (far half dim behind the globe, near half bright) with a pin on its near side.
 */
export function makeGlobe(parent: Element): Globe {
  const svg = s("svg", { class: "globe", viewBox: "0 0 200 200", "aria-hidden": "true" }, parent);

  function draw(state: GlobeState, lat: number): void {
    const still = reducedMotion();
    const dur = state === "finding" ? 2.2 : state === "found" ? 40 : 14;
    const meridians = Array.from({ length: 6 }, (_, i) =>
      `<ellipse cx="${C}" cy="${C}" rx="${R}" ry="${R}" fill="none" stroke="${LINE}" stroke-opacity=".35" stroke-width="1">` +
      (still ? "" : `<animate attributeName="rx" values="${R};0;${R}" dur="${dur}s" begin="-${(dur * i) / 6}s" repeatCount="indefinite"/>`) +
      `</ellipse>`,
    ).join("");
    const ring = (l: number) => ({ y: C - R * Math.sin(rad(l)), rx: R * Math.cos(rad(l)) });
    const parallels = [-60, -30, 0, 30, 60].map((l) => {
      const { y, rx } = ring(l);
      return `<ellipse cx="${C}" cy="${y}" rx="${rx}" ry="${rx * 0.16}" fill="none" stroke="${LINE}" stroke-opacity=".3" stroke-width="1"/>`;
    }).join("");

    let band = "";
    let pin = "";
    if (state === "found") {
      const { y, rx } = ring(lat);
      const ry = rx * 0.16;
      const arc = (sweep: number, op: number, w: number) =>
        `<path d="M${C - rx} ${y}A${rx} ${ry} 0 0 ${sweep} ${C + rx} ${y}" fill="none" stroke="${GOLD}" stroke-opacity="${op}" stroke-width="${w}"/>`;
      band = arc(1, 0.3, 2) + arc(0, 0.95, 3);
      const px = C;
      const py = y + ry;
      pin = `<circle class="globe-pulse" cx="${px}" cy="${py}" r="6" fill="none" stroke="${GOLD}" stroke-width="1.6"/>` +
        `<g class="globe-pin"><path d="M${px} ${py}c-3 -6 -8 -9 -8 -15a8 8 0 1 1 16 0c0 6 -5 9 -8 15z" fill="${GOLD}"/>` +
        `<circle cx="${px}" cy="${py - 15}" r="3" fill="#1a1405"/></g>`;
    }

    svg.innerHTML = `<defs><radialGradient id="globe-fill" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#1c2a4f"/>` +
      `<stop offset="1" stop-color="#060a16"/></radialGradient><clipPath id="globe-clip"><circle cx="${C}" cy="${C}" r="${R}"/></clipPath></defs>` +
      `<circle cx="${C}" cy="${C}" r="${R + 10}" fill="${LINE}" fill-opacity=".05"/>` +
      `<circle cx="${C}" cy="${C}" r="${R}" fill="url(#globe-fill)" stroke="#2a3558" stroke-width="1.4"/>` +
      `<g clip-path="url(#globe-clip)">${meridians}${parallels}${band}</g>${pin}`;
    svg.classList.toggle("found", false);
    if (state === "found") requestAnimationFrame(() => svg.classList.add("found"));
  }

  draw("idle", 0);
  return { svg, set: (state, lat = 0) => draw(state, lat) };
}
