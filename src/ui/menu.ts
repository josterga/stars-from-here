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
    <p>Every night brings a new sky. Start from tonight's <b class="gold">guide</b>, a planet or bright star you can really see, and find the three constellations around it.</p>
    <h3>Each card, three steps</h3>
    <ol>
      <li><b>Type:</b> what the figure is a picture of.</li>
      <li><b>Name:</b> which constellation it is. The card flips to its story.</li>
      <li><b>Place:</b> tap the sky where it sits from the guide, then lock it in.</li>
    </ol>
    <h3>Your score</h3>
    <p>⭐ for each right step, ▫️ for a miss: 9 is a perfect night. The clock runs only while a question is open.</p>
    <h3>Same sky, same puzzle</h3>
    <p>Everyone at your latitude plays the same puzzle, set for 9pm where you are. A new one comes every evening.</p>
    <p class="fine">Then go outside and look up.</p>`;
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
  ["Stories", "checked against Ian Ridpath's Star Tales", "http://www.ianridpath.com/startales/contents.html"],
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
    h("small", { text: `${loc.place} · ${bandText(loc.lat)}${may ? "" : " · can change tomorrow"}` }, label);
    if (may) h("button", { class: "link", text: "Change", onclick: () => { close(); ctx.changeLocation(); } }, row);
  }

  const clock = h("label", { class: "item" }, body);
  const clockLabel = h("div", { text: "Show the clock" }, clock);
  h("small", { text: "It still counts for the score and the share text" }, clockLabel);
  const sw = h("input", { type: "checkbox", class: "switch", role: "switch" }, clock);
  sw.checked = ctx.settings().showClock;
  sw.addEventListener("change", () => ctx.setSettings({ ...ctx.settings(), showClock: sw.checked }));

  const clear = h("button", { class: "item danger" }, body);
  const clearLabel = h("div", { text: "Clear data on this device" }, clear);
  const clearNote = h("small", { text: "Location, tonight's answers, and settings" }, clearLabel);
  let armed = false;
  clear.addEventListener("click", () => {
    if (!armed) {
      armed = true;
      clearNote.textContent = "Tap again to clear everything";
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
  h("p", { class: "fine", text: "Everything stays on this device: no accounts, no cookies." }, body);
}
