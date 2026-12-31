import { bandFor } from "../engine/band";
import type { SavedLocation, Settings } from "../game/store";
import { h } from "./dom";
import { openSheet } from "./sheet";

/** A band as shown to players: 35°N, 0°, 30°S. */
export function bandText(lat: number): string {
  const b = bandFor(lat);
  return b === 0 ? "0°" : `${Math.abs(b)}°${b < 0 ? "S" : "N"}`;
}

/** How to play: the guide, each card's three steps, the score, and the shared puzzle. */
export function openHelp(): void {
  const { body } = openSheet("How to play");
  body.innerHTML = `
    <p>Each night there are three constellations to find, all near one bright star or planet, the <b class="gold">guide</b>.</p>
    <h3>Each constellation</h3>
    <ol>
      <li>Pick what it shows: an animal, a person, a creature, or an object.</li>
      <li>Pick its name.</li>
      <li>Tap where it is in the sky, then tap Lock in.</li>
    </ol>
    <h3>Scoring</h3>
    <p>⭐ for a right answer, ▫️ for a wrong one. Nine is a perfect score. The timer only runs while a question is open.</p>
    <h3>The daily puzzle</h3>
    <p>Everyone at your latitude gets the same puzzle, based on the sky at 9pm local time. A new one starts each evening.</p>`;
}

export interface MenuContext {
  /** The saved location, or null before one is set. */
  loc: SavedLocation | null;
  /** Whether the location may change now (once per puzzle day, before the night's puzzle starts). */
  canChange: () => boolean;
  changeLocation: () => void;
  settings: () => Settings;
  setSettings: (s: Settings) => void;
  clearData: () => void;
}

const CREDITS: [string, string, string][] = [
  ["Stars and constellation lines", "d3-celestial by Olaf Frohn (BSD license)", "https://github.com/ofrohn/d3-celestial"],
  ["Star names", "IAU Catalog of Star Names (WGSN)", "https://exopla.net/star-names/modern-iau-star-names/"],
  ["Constellation art", "Johan Meuris for Stellarium (Free Art License)", `${import.meta.env.BASE_URL}art/LICENSE.txt`],
  ["Stories", "Ian Ridpath, Star Tales", "http://www.ianridpath.com/startales/contents.html"],
];

/** The menu: settings (location, the clock, clearing data) and about (how to play, credits). */
export function openMenu(ctx: MenuContext): void {
  const { body, close } = openSheet("Menu");
  h("h3", { text: "Settings" }, body);

  if (ctx.loc) {
    const loc = ctx.loc;
    const row = h("div", { class: "item" }, body);
    const label = h("div", { text: "Location" }, row);
    const may = ctx.canChange();
    h("small", { text: `${loc.place} · ${bandText(loc.lat)}${may ? "" : " · can be changed tomorrow"}` }, label);
    if (may) h("button", { class: "link", text: "Change", onclick: () => { close(); ctx.changeLocation(); } }, row);
  }

  const clock = h("label", { class: "item" }, body);
  const clockLabel = h("div", { text: "Show timer" }, clock);
  h("small", { text: "Your time is still recorded" }, clockLabel);
  const sw = h("input", { type: "checkbox", class: "switch", role: "switch" }, clock);
  sw.checked = ctx.settings().showClock;
  sw.addEventListener("change", () => ctx.setSettings({ ...ctx.settings(), showClock: sw.checked }));

  const clear = h("button", { class: "item danger" }, body);
  const clearLabel = h("div", { text: "Clear data" }, clear);
  const clearNote = h("small", { text: "Removes your location, progress, and settings" }, clearLabel);
  let armed = false;
  clear.addEventListener("click", () => {
    if (!armed) {
      armed = true;
      clearNote.textContent = "Tap again to confirm";
      return;
    }
    close();
    ctx.clearData();
  });

  h("h3", { text: "About" }, body);
  h("button", { class: "item", html: "<div>How to play</div><span class=\"chev\">›</span>", onclick: () => { close(); openHelp(); } }, body);
  const credits = h("details", { class: "item credits" }, body);
  h("summary", { html: "<div>Credits</div><span class=\"chev\">›</span>" }, credits);
  const list = h("ul", {}, credits);
  for (const [what, who, href] of CREDITS) {
    const li = h("li", {}, list);
    h("b", { text: `${what}: ` }, li);
    h("a", { href, target: "_blank", rel: "noopener", text: who }, li);
  }
  h("p", { class: "fine", text: "No accounts or cookies. Your data stays on this device." }, body);
}
