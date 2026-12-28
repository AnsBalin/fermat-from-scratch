// Orbits of a point under the 2n symmetries of a regular n-gon (polygon-orbit figure).
// Points are [x, y] in the plane, the polygon has circumradius 1 and centre 0. Odd polygons point
// up; even ones sit on an edge, so the square looks like a square.

export type Pt = [number, number];

export const phi0 = (n: number) => Math.PI / 2 + (n % 2 ? 0 : Math.PI / n); // angle of vertex 0
export const rot = ([a, b]: Pt, t: number): Pt => [a * Math.cos(t) - b * Math.sin(t), a * Math.sin(t) + b * Math.cos(t)];
/** Reflection in the line through 0 at angle t. */
export const refl = ([a, b]: Pt, t: number): Pt => [a * Math.cos(2 * t) + b * Math.sin(2 * t), a * Math.sin(2 * t) - b * Math.cos(2 * t)];

export interface Sym {
  kind: 'rotation' | 'reflection';
  /** rotation: k with angle 2πk/n; reflection: j with mirror angle phi0 + πj/n */
  k: number;
  apply: (p: Pt) => Pt;
}

/** The 2n symmetries: rotations by 2πk/n (k = 0..n-1), then reflections in the n mirror lines. */
export function symmetries(n: number): Sym[] {
  const out: Sym[] = [];
  for (let k = 0; k < n; k++) out.push({ kind: 'rotation', k, apply: (p) => rot(p, (2 * Math.PI * k) / n) });
  for (let j = 0; j < n; j++) out.push({ kind: 'reflection', k: j, apply: (p) => refl(p, phi0(n) + (Math.PI * j) / n) });
  return out;
}

export const vertices = (n: number): Pt[] => Array.from({ length: n }, (_, k) => [Math.cos(phi0(n) + (2 * Math.PI * k) / n), Math.sin(phi0(n) + (2 * Math.PI * k) / n)]);
export const mirrorAngle = (n: number, j: number) => phi0(n) + (Math.PI * j) / n;

const key = ([a, b]: Pt) => `${Math.round(a * 1e6)}:${Math.round(b * 1e6)}`;

/**
 * Where each symmetry sends x. `places` lists the distinct images, x itself first, in order of
 * first appearance; `img[i]` is the index in `places` of the image under symmetry i.
 */
export function orbit(n: number, x: Pt) {
  const places: Pt[] = [];
  const idx = new Map<string, number>();
  const img = symmetries(n).map((g) => {
    const p = g.apply(x);
    const k = key(p);
    if (!idx.has(k)) {
      idx.set(k, places.length);
      places.push(p);
    }
    return idx.get(k)!;
  });
  const counts = places.map((_, i) => img.filter((v) => v === i).length);
  return { places, img, counts };
}

function inside(n: number, p: Pt) {
  const V = vertices(n);
  for (let i = 0; i < n; i++) {
    const [a, b] = V[i], [c, d] = V[(i + 1) % n];
    if ((c - a) * (p[1] - b) - (d - b) * (p[0] - a) < -1e-9) return false;
  }
  return true;
}

/** Keep p in the polygon, and snap it to the centre or to a mirror line when it is close. */
export function snap(n: number, p: Pt, tol = 0.05): Pt {
  if (!inside(n, p)) {
    const V = vertices(n);
    let best = p, bd = Infinity;
    for (let i = 0; i < n; i++) {
      const [a, b] = V[i], [c, d] = V[(i + 1) % n], ux = c - a, uy = d - b;
      const t = Math.max(0, Math.min(1, ((p[0] - a) * ux + (p[1] - b) * uy) / (ux * ux + uy * uy)));
      const q: Pt = [a + t * ux, b + t * uy];
      const dd = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2;
      if (dd < bd) { bd = dd; best = q; }
    }
    p = best;
  }
  if (Math.hypot(p[0], p[1]) < 1.4 * tol) return [0, 0];
  for (let j = 0; j < n; j++) {
    const t = mirrorAngle(n, j), u: Pt = [Math.cos(t), Math.sin(t)], s = p[0] * u[0] + p[1] * u[1];
    const q: Pt = [s * u[0], s * u[1]];
    if (Math.hypot(p[0] - q[0], p[1] - q[1]) < tol) return q;
  }
  return p;
}

export const presets = (n: number): { label: string; at: Pt }[] => {
  const v = vertices(n)[0], t = phi0(n) + Math.PI / n, c = Math.cos(Math.PI / n);
  return [
    { label: 'centre', at: [0, 0] },
    { label: 'a vertex', at: v },
    { label: 'an edge midpoint', at: [Math.cos(t) * c, Math.sin(t) * c] },
    { label: 'a general point', at: [0.22, 0.41] },
  ];
};
