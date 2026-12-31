import { describe, expect, it } from "vitest";
import { canChangeLocation, Store } from "./store";

class MemoryStorage implements Storage {
  private m = new Map<string, string>();
  get length() { return this.m.size; }
  clear() { this.m.clear(); }
  getItem(k: string) { return this.m.get(k) ?? null; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  removeItem(k: string) { this.m.delete(k); }
  setItem(k: string, v: string) { this.m.set(k, v); }
}

describe("store", () => {
  it("saves location and progress, keeping progress to its night and band", () => {
    const s = new Store(new MemoryStorage());
    expect(s.location()).toBeNull();
    s.setLocation({ lat: 36.75, lon: -119.77, source: "gps", place: "Los Angeles" });
    expect(s.location()?.place).toBe("Los Angeles");
    s.setProgress({ date: "2026-12-14", band: "35N", cards: [{ type: "Animal", name: "Taurus" }] });
    expect(s.progress("2026-12-14", "35N").cards).toHaveLength(1);
    expect(s.progress("2026-12-15", "35N").cards).toEqual([]);
    expect(s.progress("2026-12-14", "40N").cards).toEqual([]);
  });

  it("ignores unreadable saved values", () => {
    const m = new MemoryStorage();
    m.setItem("starsfromhere.location", "{not json");
    expect(new Store(m).location()).toBeNull();
  });

  it("keeps settings, defaulting the clock to shown", () => {
    const m = new MemoryStorage();
    const s = new Store(m);
    expect(s.settings()).toEqual({ showClock: true });
    s.setSettings({ showClock: false });
    expect(new Store(m).settings()).toEqual({ showClock: false });
    m.setItem("starsfromhere.settings", "{not json");
    expect(s.settings()).toEqual({ showClock: true });
  });

  it("clears only its own keys", () => {
    const m = new MemoryStorage();
    const s = new Store(m);
    s.setLocation({ lat: 34, lon: -118, source: "zone", place: "Los Angeles" });
    s.setProgress({ date: "2026-12-14", band: "35N", cards: [] });
    s.setSettings({ showClock: false });
    m.setItem("other.app", "keep");
    s.clear();
    expect(m.length).toBe(1);
    expect(m.getItem("other.app")).toBe("keep");
  });
});

describe("changing location", () => {
  const loc = { lat: 36.75, lon: -119.77, source: "gps" as const, place: "Los Angeles", setFor: "2026-12-14" };
  const none = (date: string) => ({ date, band: "35N", cards: [] });
  it("waits for the next puzzle day after setting it", () => {
    expect(canChangeLocation(loc, none("2026-12-14"), "2026-12-14")).toBe(false);
    expect(canChangeLocation(loc, none("2026-12-15"), "2026-12-15")).toBe(true);
  });
  it("is locked once tonight's puzzle is started", () => {
    expect(canChangeLocation(loc, { date: "2026-12-15", band: "35N", cards: [{ type: "Animal" }] }, "2026-12-15")).toBe(false);
  });
});
