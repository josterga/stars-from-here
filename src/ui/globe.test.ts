import { describe, expect, it } from "vitest";
import { meridianRx, overheadStars } from "./globe";

describe("globe", () => {
  it("turns each meridian from full width to edge-on and back", () => {
    expect(meridianRx(0, 0)).toBeCloseTo(0);
    expect(meridianRx(3, 0)).toBeCloseTo(80);
    expect(meridianRx(0, Math.PI / 2)).toBeCloseTo(80);
    for (let t = 0; t < 7; t += 0.37) for (let i = 0; i < 6; i++) {
      expect(meridianRx(i, t)).toBeGreaterThanOrEqual(0);
      expect(meridianRx(i, t)).toBeLessThanOrEqual(80);
    }
  });

  it("draws the stars above the horizon tonight, inside the view", () => {
    const la = overheadStars(34.05, -118.24, "2026-12-30");
    expect(la.length).toBeGreaterThan(100);
    for (const [x, y, mag] of la) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(360);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(230);
      expect(mag).toBeLessThanOrEqual(4.5);
    }
  });

  it("shows a different sky from the other hemisphere", () => {
    const key = (stars: [number, number, number][]) => new Set(stars.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`));
    const north = key(overheadStars(34.05, -118.24, "2026-12-30"));
    const south = key(overheadStars(-33.87, 151.21, "2026-12-30"));
    const shared = [...south].filter((k) => north.has(k)).length;
    expect(shared / south.size).toBeLessThan(0.2);
  });
});
