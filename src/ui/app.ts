import { marksText, nightLabel } from "../game/score";
import { nightDate } from "../engine/night";
import { Clock, formatTime } from "../game/clock";
import { canChangeLocation, Store, type SavedLocation } from "../game/store";
import { loadTonight, type Tonight, type TonightCard } from "../game/tonight";
import { brandRow } from "./brand";
import { figureSvg } from "./card";
import { h } from "./dom";
import { openHelp, openMenu, type MenuContext } from "./menu";
import { playCard, showStep, unfill } from "./play";
import { ProgressRow } from "./progress";
import { scoreCard } from "./scorecard";
import { renderSetup } from "./setup";
import { ensureGlow } from "./stars";

const PIN = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22c-3-5-7-8-7-13a7 7 0 1 1 14 0c0 5-4 8-7 13z" fill="currentColor"/><circle cx="12" cy="9" r="2.6" fill="var(--bg)"/></svg>`;

/** The running night's clock ticker and background listener, replaced when the night is drawn again. */
let tick: number | undefined;
let onVisibility: (() => void) | undefined;

/** The menu's settings for a screen; `canChange` and `onClock` differ between setup and the night. */
function menuFor(store: Store, root: HTMLElement, loc: SavedLocation | null, changeLocation: () => void,
  canChange: () => boolean, onClock?: (show: boolean) => void): MenuContext {
  return {
    loc,
    canChange,
    changeLocation,
    settings: () => store.settings(),
    setSettings: (v) => { store.setSettings(v); onClock?.(v.showClock); },
    clearData: () => {
      clearInterval(tick);
      store.clear();
      mountApp(root, store);
    },
  };
}

export function mountApp(root: HTMLElement, store = new Store()): void {
  ensureGlow();
  const setup = (current: SavedLocation | null) =>
    renderSetup(root, current, start, (parent) => {
      brandRow(parent, { onHelp: openHelp, onMenu: () => openMenu(menuFor(store, root, null, () => {}, () => false)) });
    });
  const start = (picked: SavedLocation) => {
    const loc = { ...picked, setFor: nightDate(new Date(), picked.lat, picked.lon) };
    store.setLocation(loc);
    void showNight(root, store, loc, () => setup(loc));
  };
  const loc = store.location();
  if (loc) void showNight(root, store, loc, () => setup(loc));
  else setup(null);
}

function message(root: HTMLElement, store: Store, text: string, changeLocation?: () => void): void {
  root.innerHTML = "";
  const main = h("main", { class: "setup" }, root);
  const loc = store.location();
  brandRow(main, { onHelp: openHelp, onMenu: () => openMenu(menuFor(store, root, loc, changeLocation ?? (() => {}), () => !!changeLocation)) });
  h("p", { role: "status", text }, main);
  if (changeLocation) h("button", { text: "Change location", onclick: changeLocation }, main);
}

async function showNight(root: HTMLElement, store: Store, loc: SavedLocation, changeLocation: () => void): Promise<void> {
  message(root, store, "Loading tonight's sky…");
  let t: Tonight | null;
  try {
    t = await loadTonight(loc.lat, loc.lon);
  } catch {
    return message(root, store, "Tonight's puzzle couldn't be loaded. Check your connection and reload.", changeLocation);
  }
  if (!t) return message(root, store, "There's no puzzle for this place tonight.", changeLocation);
  renderNight(root, store, loc, t, changeLocation);
}

function renderNight(root: HTMLElement, store: Store, loc: SavedLocation, t: Tonight, changeLocation: () => void): void {
  root.innerHTML = "";
  const header = h("header", {}, root);
  const saved = store.progress(t.date, t.band);
  // Location is set once per puzzle day: it can change only on a later night, before that night's puzzle starts.
  const showClock = (show: boolean) => { timeEl.hidden = !show; };
  const menu = menuFor(store, root, loc, changeLocation, () => canChangeLocation(loc, saved, t.date), showClock);
  const timeEl = brandRow(header, { timer: true, onHelp: openHelp, onMenu: () => openMenu(menu) }).timer!;
  showClock(store.settings().showClock);
  const meta = h("div", { class: "meta" }, header);
  h("span", { class: "place", html: PIN, title: `Tonight's sky from ${loc.place}` }, meta).append(loc.place);
  h("span", { class: "when", text: `${nightLabel(t.date)} · ${t.time}` }, meta);

  const main = h("main", { id: "night" }, root);
  const progress = new ProgressRow(header, t.cards.length, main);
  h("div", { class: "guide", html: `Tonight's constellations are near the ${t.guide.kind === "body" ? "planet" : "star"} <b></b>, ${t.guide.where} at ${t.time}.` }, main)
    .querySelector("b")!.textContent = t.guide.name;

  const marks: boolean[][] = [];
  // Answering time: runs while a question is open, paused while reading and in the background.
  const clock = new Clock(saved.ms ?? 0);
  const saveTime = () => { saved.ms = Math.round(clock.elapsed()); store.setProgress(saved); };
  const timer = { run: () => clock.run(), pause: () => { clock.pause(); saveTime(); } };
  const showTime = () => { timeEl.textContent = `⏱ ${formatTime(clock.elapsed())}`; };
  showTime();
  clearInterval(tick);
  tick = window.setInterval(showTime, 250);
  if (onVisibility) document.removeEventListener("visibilitychange", onVisibility);
  let wasRunning = false;
  onVisibility = () => {
    if (document.hidden) { wasRunning = clock.running; timer.pause(); }
    else if (wasRunning) clock.run();
  };
  document.addEventListener("visibilitychange", onVisibility);
  const placed: TonightCard[] = [];
  const resuming = saved.cards.length > 0;
  let i = 0;

  const next = () => {
    unfill(main);
    if (i >= t.cards.length) return finish();
    const k = i++;
    const c = t.cards[k]!;
    marks[k] = [];
    if (k > 0) h("hr", { class: "divider" }, main);
    const part = h("section", { class: "part", "aria-label": `Card ${k + 1}` }, main);
    progress.sections[k] = part;
    progress.set(k, "current", `<span class="big">✦</span>${k + 1}`);
    const live = !saved.cards[k]?.type;
    const wasDone = !!saved.cards[k]?.drop;
    if (k > 0 && live) showStep(main, part);
    const tick = (m: boolean[]) => {
      marks[k] = m;
      const named = m.length >= 2;
      progress.set(k, m.length === 3 ? "done" : "current", named ? `<span class="nm">${c.name}</span>${marksText(m)}` : `<span class="big">✦</span>${k + 1}<br>${marksText(m)}`);
      if (named) progress.slot(k).prepend(figureSvg(progress.slot(k), c.geo, { line: "var(--accent)", width: 1.6, ownOnly: true, noGlow: true, cls: "mini-fig" }));
    };
    playCard(part, c, {
      scroller: main,
      tonight: t,
      placed: placed.slice(),
      saved: saved.cards[k] ?? {},
      onAnswer: (m, answers) => {
        tick(m);
        saved.cards[k] = answers;
        saved.ms = Math.round(clock.elapsed());
        store.setProgress(saved);
      },
      clock: timer,
      onDone: (box) => {
        placed.push(c);
        // Replaying a card finished earlier: carry straight on to the next one if it was started too, or to the score.
        if (wasDone && (saved.cards[k + 1]?.type || k + 1 === t.cards.length)) return next();
        const b = h("button", { class: "primary", text: k + 1 < t.cards.length ? "Next constellation" : "See your score", style: "margin-top:8px", onclick: () => { b.remove(); next(); } }, box);
        setTimeout(() => b.scrollIntoView({ behavior: "smooth", block: "nearest" }), 60);
      },
    });
  };

  // A night already finished on this device reopens on its score card.
  const finishedBefore = saved.cards.length === t.cards.length && saved.cards.every((a) => a.drop);

  function finish() {
    timer.pause();
    showTime();
    h("hr", { class: "divider" }, main);
    const sc = scoreCard(main, {
      tonight: t,
      marks,
      place: loc.place,
      drops: t.cards.map((_, k) => saved.cards[k]?.drop),
      ms: clock.elapsed(),
      goTo: (k) => progress.sections[k]?.scrollIntoView({ behavior: "smooth", block: "start" }),
    });
    progress.sections[t.cards.length] = sc;
    const right = marks.flat().filter(Boolean).length;
    progress.set(t.cards.length, "done", `<span class="big">🏁</span>${right}/${marks.flat().length}`);
    showStep(main, sc, null, finishedBefore);
  }

  next();
  // Resuming mid-night: open on the card in play.
  const last = progress.sections.at(-1);
  if (resuming && !finishedBefore && last) showStep(main, last, null, true);
}
