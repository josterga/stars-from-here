export type Matrix = [a: number, b: number, c: number, d: number, e: number, f: number];

/**
 * The affine map taking three source points onto three destination points, as an SVG
 * `matrix(a b c d e f)`: x' = a·x + c·y + e, y' = b·x + d·y + f.
 */
export function affine3(src: readonly (readonly [number, number])[], dst: readonly (readonly [number, number])[]): Matrix {
  const [[x1, y1], [x2, y2], [x3, y3]] = src as [[number, number], [number, number], [number, number]];
  const det = x1 * (y2 - y3) + x2 * (y3 - y1) + x3 * (y1 - y2);
  if (Math.abs(det) < 1e-9) throw new Error("affine3: source points are collinear");
  const solve = (k: 0 | 1): [number, number, number] => {
    const [p1, p2, p3] = dst.map((p) => p[k]) as [number, number, number];
    return [
      (p1 * (y2 - y3) + p2 * (y3 - y1) + p3 * (y1 - y2)) / det,
      (p1 * (x3 - x2) + p2 * (x1 - x3) + p3 * (x2 - x1)) / det,
      (p1 * (x2 * y3 - x3 * y2) + p2 * (x3 * y1 - x1 * y3) + p3 * (x1 * y2 - x2 * y1)) / det,
    ];
  };
  const [a, c, e] = solve(0);
  const [b, d, f] = solve(1);
  return [a, b, c, d, e, f];
}

/** Apply an affine matrix to a point. */
export function applyAffine([a, b, c, d, e, f]: Matrix, [x, y]: readonly [number, number]): [number, number] {
  return [a * x + c * y + e, b * x + d * y + f];
}
