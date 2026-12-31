import { h } from "./dom";

export interface Sheet {
  /** The sheet's content area. */
  body: HTMLElement;
  close: () => void;
}

/**
 * A sheet rising from the bottom over the page, closed by its × button, a tap on the backdrop, or Escape.
 * Focus moves into the sheet and returns to whatever had it when the sheet closes.
 */
export function openSheet(title: string, opts: { closeButton?: boolean } = {}): Sheet {
  const back = document.activeElement as HTMLElement | null;
  const bg = h("div", { class: "modal-bg", onclick: (e) => { if (e.target === bg) close(); } }, document.body);
  const m = h("div", { class: "modal", role: "dialog", "aria-modal": "true", "aria-label": title, tabindex: "-1" }, bg);
  const head = h("div", { class: "sheet-head" }, m);
  h("h2", { text: title }, head);
  if (opts.closeButton !== false) h("button", { class: "x", text: "×", "aria-label": "Close", onclick: () => close() }, head);
  const body = h("div", { class: "sheet-body" }, m);
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  function close() {
    bg.remove();
    document.removeEventListener("keydown", onKey);
    back?.focus?.();
  }
  m.focus();
  return { body, close };
}
