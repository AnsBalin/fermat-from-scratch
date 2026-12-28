// Rational points on the unit circle (rational-circle figure). Exact integer arithmetic for the
// triples; floating point only for positions.

export interface Frac { p: number; q: number; value: number; angle: number }

export const gcd = (a: number, b: number): number => {
  a = Math.abs(a); b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
};

/** Slopes p/q in lowest terms with 1 <= q <= D and |p/q| <= tMax, sorted by value. */
export function slopes(D: number, tMax = 5): Frac[] {
  const out: Frac[] = [];
  for (let q = 1; q <= D; q++)
    for (let p = -tMax * q; p <= tMax * q; p++)
      if (gcd(p, q) === 1) out.push({ p, q, value: p / q, angle: 2 * Math.atan(p / q) });
  return out.sort((x, y) => x.value - y.value);
}

/** The second intersection P(t) = ((1 - t^2)/(1 + t^2), 2t/(1 + t^2)) for t = p/q. */
export const point = (p: number, q: number): [number, number] => [(q * q - p * p) / (q * q + p * p), (2 * p * q) / (q * q + p * p)];

/** Raw triple (q^2 - p^2, 2pq, q^2 + p^2) and the primitive one (absolute values, lowest terms). */
export function triple(p: number, q: number) {
  const raw = [q * q - p * p, 2 * p * q, q * q + p * p] as const;
  const g = gcd(gcd(raw[0], raw[1]), raw[2]);
  return { raw, prim: [Math.abs(raw[0]) / g, Math.abs(raw[1]) / g, raw[2] / g] as const };
}

/** a/b in lowest terms as TeX. */
export function fracTex(a: number, b: number): string {
  if (a === 0) return '0';
  const g = gcd(a, b);
  let n = a / g, d = b / g;
  if (d < 0) { n = -n; d = -d; }
  const s = n < 0 ? '-' : '';
  return d === 1 ? `${s}${Math.abs(n)}` : `${s}\\tfrac{${Math.abs(n)}}{${d}}`;
}
