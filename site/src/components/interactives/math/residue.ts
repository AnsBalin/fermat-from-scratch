// Integers wound into a spiral, one turn every n steps (residue-spiral figure).

export const mod = (a: number, n: number) => ((a % n) + n) % n;

/** a = q·n + r with 0 <= r < n. */
export const divide = (a: number, n: number) => ({ q: Math.floor(a / n), r: mod(a, n) });

/** Position of integer k (real k allowed, for drawing the curve): 0 at the top, clockwise. */
export function spiralPoint(k: number, n: number, r0: number, perTurn: number, inset = 0): [number, number] {
  const r = r0 + (perTurn * (k + n)) / n - inset;
  const t = -Math.PI / 2 + (2 * Math.PI * k) / n;
  return [r * Math.cos(t), r * Math.sin(t)];
}

/** The members of the class of a that lie in [lo, hi]. */
export const classMembers = (a: number, n: number, lo: number, hi: number) => {
  const out: number[] = [];
  for (let k = lo; k <= hi; k++) if (mod(k - a, n) === 0) out.push(k);
  return out;
};
