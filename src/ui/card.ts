import type { CardGeometry } from "../engine/geometry";
import type { TonightCard } from "../game/tonight";
import { h, points, s } from "./dom";
import { drawStar, starR } from "./stars";

/** Art behind the figure on the card back for constellations without outline art. */
const EMOJI: Record<string, string> = { TrA: "🔺" };

/** Credit for the outline art, shown on every card back that draws it. */
const ART_CREDIT = "Art: Johan Meuris, Free Art License";

export interface FigureOptions {
  line: string;
  width: number;
  /** Draw the constellation's art behind the figure. */
  art?: boolean;
  ownOnly?: boolean;
  noGlow?: boolean;
  cls?: string;
}

/** A constellation's stick figure and stars, as on its card. */
export function figureSvg(parent: Element, geo: CardGeometry, o: FigureOptions): SVGSVGElement {
  const [x0, y0, w] = geo.box;
  const unit = w / 100;
  const svg = s("svg", { class: o.cls ?? "card", viewBox: `${x0} ${y0} ${w} ${w}`, role: "img" }, parent);
  if (o.art && geo.art) {
    const [w0, h0] = geo.art.size;
    s("image", { href: `${import.meta.env.BASE_URL}art/${geo.art.file}`, width: w0, height: h0, transform: `matrix(${geo.art.matrix.join(" ")})`, opacity: 0.32 }, svg);
  } else if (o.art && EMOJI[geo.id]) {
    s("text", { x: x0 + w / 2, y: y0 + w * 0.62, "font-size": w * 0.55, "text-anchor": "middle", opacity: 0.14, text: EMOJI[geo.id] }, svg);
  }
  const lines = s("g", { stroke: o.line, "stroke-width": unit * o.width, fill: "none", opacity: 0.9, "stroke-linecap": "round" }, svg);
  for (const seg of geo.lines) s("polyline", { points: points(seg) }, lines);
  for (const [x, y, mag, own] of geo.stars) {
    if (!own && o.ownOnly) continue;
    drawStar(svg, x, y, starR(mag, unit), mag, own ? 1 : 0.55, !o.noGlow);
  }
  return svg;
}

export interface Card {
  el: HTMLElement;
  /** Turn the card to its facts; `instant` skips the animation. */
  flip(instant?: boolean): void;
}

/** Front: the puzzle. Back: the named constellation with its figure and facts. */
export function drawCard(parent: Element, c: TonightCard): Card {
  const flip = h("div", { class: "flip" }, parent);
  const inner = h("div", { class: "inner" }, flip);
  const front = h("div", { class: "face front" }, inner);
  figureSvg(front, c.geo, { line: "var(--line)", width: 0.45 });
  s("title", { text: "A constellation to identify" }, front.querySelector("svg")!);

  const back = h("div", { class: "face back", "aria-hidden": "true" }, inner);
  // Art on the left, the name and star count beside it, the story and how to spot it underneath.
  figureSvg(back, c.geo, { line: "var(--accent)", width: 0.6, art: true, ownOnly: true });
  const head = h("div", { class: "head" }, back);
  h("h3", { text: c.name, class: c.name.length > 10 ? "long" : null }, head);
  h("div", { class: "figure", text: `The ${c.figure.toLowerCase()}` }, head);
  h("div", { class: "kind", text: c.type }, head);
  const count = h("div", { class: "count", "aria-label": c.facts.stars }, head);
  h("b", { text: String(c.facts.starCount) }, count);
  h("span", { text: "stars in its figure" }, count);
  const ul = h("ul", {}, back);
  for (const [k, v] of [["Story", c.facts.story], ["Spot it", c.facts.spot]] as const) {
    const li = h("li", {}, ul);
    h("b", { text: k }, li);
    li.append(` ${v}`);
  }
  const credit = c.geo.art
    ? h("a", { class: "credit", href: `${import.meta.env.BASE_URL}art/LICENSE.txt`, target: "_blank", rel: "noopener", tabindex: "-1", text: ART_CREDIT }, back)
    : null;
  return {
    el: flip,
    flip(instant = false) {
      back.removeAttribute("aria-hidden");
      front.setAttribute("aria-hidden", "true");
      credit?.removeAttribute("tabindex");
      if (instant) flip.classList.add("instant");
      inner.style.height = `${inner.offsetHeight}px`;
      flip.classList.add("flipped");
      void inner.offsetHeight; // commit the starting height so the change below animates
      inner.style.height = `${back.offsetHeight}px`;
    },
  };
}
