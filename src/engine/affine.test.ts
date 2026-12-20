import { describe, expect, it } from "vitest";
import { affine3, applyAffine, type Matrix } from "./affine";

describe("affine3", () => {
  const src: [number, number][] = [[10, 20], [400, 60], [150, 480]];

  it("recovers a known rotation, scale, shear, and shift", () => {
    const m: Matrix = [0.3, -0.7, 0.5, 0.2, -12, 40];
    const got = affine3(src, src.map((p) => applyAffine(m, p)));
    got.forEach((v, i) => expect(v).toBeCloseTo(m[i]!, 12));
  });

  it("maps each source point onto its destination", () => {
    const dst: [number, number][] = [[-3, 1.5], [7.25, -2], [0, 9]];
    const m = affine3(src, dst);
    src.forEach((p, i) => {
      const [x, y] = applyAffine(m, p);
      expect(x).toBeCloseTo(dst[i]![0], 12);
      expect(y).toBeCloseTo(dst[i]![1], 12);
    });
  });

  it("rejects collinear source points", () => {
    expect(() => affine3([[0, 0], [1, 1], [2, 2]], [[0, 0], [1, 0], [0, 1]])).toThrow(/collinear/);
  });
});
