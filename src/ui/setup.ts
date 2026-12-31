import { placesData } from "../data";
import { nearestPlace, placeForZone } from "../game/places";
import type { SavedLocation } from "../game/store";
import { h } from "./dom";
import { makeGlobe } from "./globe";
import { bandText } from "./menu";

const MINI_GLOBE = `<svg class="mini-globe" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/>` +
  `<ellipse cx="12" cy="12" rx="4" ry="9" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3.5 9h17M3.5 15h17" stroke="currentColor" stroke-width="1.5"/></svg>`;

/**
 * First launch and changing location. The browser's location or a picked city lights the player's
 * latitude on the globe; Start then saves it and opens tonight's sky.
 */
export function renderSetup(
  root: HTMLElement,
  current: SavedLocation | null,
  done: (loc: SavedLocation) => void,
  header: (parent: HTMLElement) => void,
): void {
  root.innerHTML = "";
  const main = h("main", { class: "setup" }, root);
  header(main);
  h("p", { class: "kicker", text: "A daily puzzle game that answers one question:" }, main);
  h("p", { class: "lede quote", text: "“What stars can I see from here?”" }, main);
  h("p", { class: "intro", text: "Each night, three constellations near a bright star or planet. Name each one, then find it in the sky." }, main);

  const globeBox = h("div", { class: "globe-box" }, main);
  const globe = makeGlobe(globeBox);
  const caption = h("p", { class: "globe-cap", role: "status", text: "Set your location to get tonight's puzzle." }, globeBox);

  let picked: SavedLocation | null = null;
  const start = h("button", { class: "primary wide", text: "Play tonight's puzzle", hidden: "", onclick: () => { if (picked) done(picked); } }, main);
  const gps = h("button", { class: "primary wide loc", html: `${MINI_GLOBE}<span>Use my location</span>` }, main);
  const gpsText = gps.querySelector("span")!;
  const pickBtn = h("button", { class: "wide ghost", text: "Pick a city" }, main);
  const pick = h("div", { class: "pick", hidden: "" }, main);
  const select = h("select", { "aria-label": "Nearest city" }, pick);
  h("p", { class: "fine", text: "Your location stays on this device." }, main);

  const found = (loc: SavedLocation) => {
    picked = loc;
    globe.set("found", loc.lat);
    globe.sky(loc.lat, loc.lon);
    caption.innerHTML = "<b></b>, <span></span><br>";
    caption.querySelector("b")!.textContent = loc.place;
    caption.querySelector("span")!.textContent = bandText(loc.lat);
    caption.append(`Everyone near ${bandText(loc.lat)} gets the same puzzle.`);
    start.hidden = false;
    gps.classList.remove("primary");
    gps.classList.toggle("found", loc.source === "gps");
    gpsText.textContent = loc.source === "gps" ? "Using your location" : "Use my location";
  };

  gps.addEventListener("click", () => {
    if (!navigator.geolocation || !isSecureContext) {
      caption.textContent = "Location isn't available on this page. Pick a city instead.";
      return;
    }
    gps.disabled = true;
    gpsText.textContent = "Locating…";
    caption.textContent = "Getting your location…";
    globe.set("finding");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        gps.disabled = false;
        const { latitude: lat, longitude: lon } = p.coords;
        found({ lat, lon, source: "gps", place: nearestPlace(lat, lon).name });
        start.focus();
      },
      (err) => {
        gps.disabled = false;
        gpsText.textContent = "Use my location";
        if (picked) globe.set("found", picked.lat);
        else globe.set("idle");
        caption.textContent = err.code === err.PERMISSION_DENIED
          ? "Location access is blocked. Pick a city, or allow location in your browser settings."
          : "Couldn't get your location. Pick a city instead.";
      },
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 3_600_000 },
    );
  });

  const zone = placeForZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  const preset = current?.source === "zone" ? placesData.find((p) => p.name === current.place) : zone;
  // Tonight's stars behind the globe, for the saved place or the browser's time-zone city until a place is set.
  const first = current ?? zone;
  if (first) globe.sky(first.lat, first.lon);
  for (const p of placesData) h("option", { value: p.tz, text: `${p.name} (${p.country})` }, select);
  if (preset) select.value = preset.tz;
  const useCity = () => {
    const p = placesData.find((x) => x.tz === select.value);
    if (p) found({ lat: p.lat, lon: p.lon, source: "zone", place: p.name });
  };
  pickBtn.addEventListener("click", () => {
    pick.hidden = false;
    pickBtn.hidden = true;
    useCity();
    select.focus();
  });
  select.addEventListener("change", useCity);
  gps.focus();
}
