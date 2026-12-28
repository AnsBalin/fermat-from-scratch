import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Readout, Tex, useWidth } from './kit';

// Division with remainder in Z[i] or Z[ω], drawn in the plane.
//
// Elements are pairs (m, n) meaning m + n·i or m + n·ω (ω = e^{2πi/3}). Coordinates stay small
// (the view is about 17 units wide), so plain Number arithmetic on them is exact. Floating point
// is used only to place things on screen and to pick the nearest lattice point.

type Ring = 'gauss' | 'eisen';
type El = [number, number];

const SQ3 = Math.sqrt(3);
const VIEW = { x0: -2, x1: 14, y0: -2.5, y1: 8.5 }; // complex-plane window
const DEFAULTS: Record<Ring, { a: El; b: El }> = {
  gauss: { a: [11, 7], b: [3, 4] },
  eisen: { a: [10, 3], b: [3, -1] },
};

const toC = (ring: Ring, [m, n]: El): [number, number] => (ring === 'gauss' ? [m, n] : [m - n / 2, (n * SQ3) / 2]);
const fromC = (ring: Ring, x: number, y: number): [number, number] => {
  if (ring === 'gauss') return [x, y];
  const n = (2 * y) / SQ3;
  return [x + n / 2, n];
};
const mul = (ring: Ring, [a, b]: El, [c, d]: El): El =>
  ring === 'gauss' ? [a * c - b * d, a * d + b * c] : [a * c - b * d, a * d + b * c - b * d];
const sub = ([a, b]: El, [c, d]: El): El => [a - c, b - d];
const norm = (ring: Ring, [m, n]: El) => (ring === 'gauss' ? m * m + n * n : m * m - m * n + n * n);

/** The lattice point nearest to the complex number (x, y): search around the rounded coordinates. */
function nearest(ring: Ring, x: number, y: number): El {
  const [u, v] = fromC(ring, x, y);
  let best: El = [Math.round(u), Math.round(v)];
  let bestD = Infinity;
  for (let dm = -1; dm <= 1; dm++)
    for (let dn = -1; dn <= 1; dn++) {
      const c: El = [Math.round(u) + dm, Math.round(v) + dn];
      const [cx, cy] = toC(ring, c);
      const d = (cx - x) ** 2 + (cy - y) ** 2;
      if (d < bestD - 1e-12) {
        bestD = d;
        best = c;
      }
    }
  return best;
}

const unit = (ring: Ring) => (ring === 'gauss' ? 'i' : 'ω');
function fmt(ring: Ring, [m, n]: El): string {
  const u = unit(ring);
  if (n === 0) return `${m}`.replace('-', '−');
  const nPart = (k: number) => (Math.abs(k) === 1 ? u : `${Math.abs(k)}${u}`);
  if (m === 0) return (n < 0 ? '−' : '') + nPart(n);
  return `${m}`.replace('-', '−') + (n < 0 ? ' − ' : ' + ') + nPart(n);
}

/** m + n·i (or ω) as TeX; with paren, bracketed when it has two terms or a leading minus. */
function tex(ring: Ring, [m, n]: El, paren = false): string {
  const u = ring === 'gauss' ? 'i' : '\\omega';
  const nPart = (k: number) => (Math.abs(k) === 1 ? u : `${Math.abs(k)}${u}`);
  const s = n === 0 ? `${m}` : m === 0 ? (n < 0 ? '-' : '') + nPart(n) : `${m} ${n < 0 ? '-' : '+'} ${nPart(n)}`;
  return paren && (s.startsWith('-') || (m !== 0 && n !== 0)) ? `(${s})` : s;
}

const inView = (ring: Ring, e: El) => {
  const [x, y] = toC(ring, e);
  return x >= VIEW.x0 + 0.5 && x <= VIEW.x1 - 0.5 && y >= VIEW.y0 + 0.5 && y <= VIEW.y1 - 0.5;
};

export default function LatticeDivision() {
  const ids = useId();
  const [wrapRef, width] = useWidth<HTMLDivElement>(640);
  const [ring, setRing] = useState<Ring>('gauss');
  const [a, setA] = useState<El>(DEFAULTS.gauss.a);
  const [b, setB] = useState<El>(DEFAULTS.gauss.b);
  const dragging = useRef<'a' | 'b' | null>(null);
  const [focused, setFocused] = useState<'a' | 'b' | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const W = Math.max(260, width);
  const scale = W / (VIEW.x1 - VIEW.x0);
  const H = scale * (VIEW.y1 - VIEW.y0);
  const px = (x: number, y: number): [number, number] => [(x - VIEW.x0) * scale, (VIEW.y1 - y) * scale];

  // Quotient: nearest lattice point to a/b, computed in the complex plane.
  const [ax, ay] = toC(ring, a);
  const [bx, by] = toC(ring, b);
  const bb = bx * bx + by * by;
  const zx = (ax * bx + ay * by) / bb;
  const zy = (ay * bx - ax * by) / bb;
  const q = nearest(ring, zx, zy);
  const qb = mul(ring, q, b);
  const r = sub(a, qb);
  const Nb = norm(ring, b);
  const Nr = norm(ring, r);

  // Cell of the lattice b·R around 0: b times the Voronoi cell of R.
  const baseCell: [number, number][] =
    ring === 'gauss'
      ? [[0.5, 0.5], [-0.5, 0.5], [-0.5, -0.5], [0.5, -0.5]]
      : Array.from({ length: 6 }, (_, k) => {
          const t = Math.PI / 6 + (k * Math.PI) / 3;
          return [Math.cos(t) / SQ3, Math.sin(t) / SQ3] as [number, number];
        });
  const cell = baseCell.map(([u, v]) => [u * bx - v * by, u * by + v * bx] as [number, number]);
  const cellPath = (cx: number, cy: number) =>
    cell.map(([u, v], i) => {
      const [X, Y] = px(cx + u, cy + v);
      return `${i ? 'L' : 'M'}${X.toFixed(1)},${Y.toFixed(1)}`;
    }).join(' ') + ' Z';

  // Lattice points and multiples of b in (a margin around) the view.
  const dots: El[] = [];
  const multiples: El[] = [];
  const R = 40;
  const bAbs = Math.sqrt(bb);
  for (let m = -R; m <= R; m++)
    for (let n = -R; n <= R; n++) {
      const [x, y] = toC(ring, [m, n]);
      if (x >= VIEW.x0 && x <= VIEW.x1 && y >= VIEW.y0 && y <= VIEW.y1) dots.push([m, n]);
      const mb = mul(ring, [m, n], b);
      const [mx, my] = toC(ring, mb);
      if (mx >= VIEW.x0 - bAbs && mx <= VIEW.x1 + bAbs && my >= VIEW.y0 - bAbs && my <= VIEW.y1 + bAbs) multiples.push(mb);
    }

  const switchRing = (nr: Ring) => {
    setRing(nr);
    setA(DEFAULTS[nr].a);
    setB(DEFAULTS[nr].b);
  };
  const place = (which: 'a' | 'b', e: El) => {
    if (!inView(ring, e)) return;
    if (which === 'b' && e[0] === 0 && e[1] === 0) return; // b must be nonzero
    (which === 'a' ? setA : setB)(e);
  };

  const pointerTo = (ev: PointerEvent) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    const X = ((ev.clientX - rect.left) / rect.width) * W;
    const Y = ((ev.clientY - rect.top) / rect.height) * H;
    return nearest(ring, X / scale + VIEW.x0, VIEW.y1 - Y / scale);
  };
  const onDown = (which: 'a' | 'b') => (ev: PointerEvent) => {
    dragging.current = which;
    (ev.currentTarget as Element).setPointerCapture?.(ev.pointerId);
    ev.preventDefault();
  };
  const onMove = (ev: PointerEvent) => {
    if (!dragging.current) return;
    const e = pointerTo(ev);
    if (e) place(dragging.current, e);
  };
  const onUp = () => {
    dragging.current = null;
  };
  const onKey = (which: 'a' | 'b') => (ev: KeyboardEvent) => {
    const cur = which === 'a' ? a : b;
    const moves: Record<string, El> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    const d = moves[ev.key];
    if (!d) return;
    ev.preventDefault();
    place(which, [cur[0] + d[0], cur[1] + d[1]]);
  };

  const [Ax, Ay] = px(ax, ay);
  const [Bx, By] = px(bx, by);
  const [qx, qy] = toC(ring, qb);
  const [Qx, Qy] = px(qx, qy);
  const [Ox, Oy] = px(0, 0);
  // Put the "qb" label on the far side of qb from a, so it never sits on the arrow or on a.
  const rLen = Math.hypot(Ax - Qx, Ay - Qy);
  const [QLx, QLy] = rLen > 1e-6 ? [Qx - ((Ax - Qx) / rLen) * 16, Qy - ((Ay - Qy) / rLen) * 16] : [Qx + 14, Qy + 16];
  const dotR = Math.max(1.4, scale * 0.07);
  const handleR = Math.max(9, scale * 0.38);
  const u = unit(ring);
  const summary = `a = ${fmt(ring, a)}, b = ${fmt(ring, b)}. Quotient q = ${fmt(ring, q)}, remainder r = ${fmt(ring, r)}. N(r) = ${Nr}, N(b) = ${Nb}.`;

  return (
    <div className="lattice-fig">
      <div className="widget-controls widget-controls--tight" role="group" aria-label="Choose the ring">
        <button type="button" aria-pressed={ring === 'gauss'} onClick={() => switchRing('gauss')}>
          Gaussian <Tex>{'\\mathbb{Z}[i]'}</Tex>
        </button>
        <button type="button" aria-pressed={ring === 'eisen'} onClick={() => switchRing('eisen')}>
          Eisenstein <Tex>{'\\mathbb{Z}[\\omega]'}</Tex>
        </button>
      </div>
      <div ref={wrapRef}>
        <svg
          ref={svgRef}
          width={W}
          height={H}
          viewBox={`0 0 ${W} ${H}`}
          style={{ display: 'block', maxWidth: '100%', height: 'auto', background: 'var(--paper)' }}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          aria-hidden="false"
          role="img"
          aria-label={`Lattice of ${ring === 'gauss' ? 'Gaussian' : 'Eisenstein'} integers. ${summary}`}
        >
          {multiples.map((m, i) => {
            const [x, y] = toC(ring, m);
            const here = m[0] === qb[0] && m[1] === qb[1];
            return (
              <path
                key={`c${i}`}
                d={cellPath(x, y)}
                fill={here ? 'var(--accent-soft)' : 'none'}
                stroke={here ? 'var(--accent)' : 'var(--rule)'}
                strokeWidth={here ? 2 : 1}
              />
            );
          })}
          {dots.map((d, i) => {
            const [x, y] = toC(ring, d);
            const [X, Y] = px(x, y);
            return <circle key={`d${i}`} cx={X} cy={Y} r={dotR} fill="var(--ink-3)" />;
          })}
          {multiples.map((m, i) => {
            const [x, y] = toC(ring, m);
            const [X, Y] = px(x, y);
            return <circle key={`m${i}`} cx={X} cy={Y} r={dotR * 2.6} fill="none" stroke="var(--theorem)" strokeWidth={1.5} />;
          })}
          {/* origin */}
          <text x={Ox - 6} y={Oy + 16} fontSize={13} fill="var(--ink-2)" textAnchor="end">0</text>
          {/* remainder arrow from qb to a */}
          <defs>
            <marker id={`${ids}-arr`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill="var(--accent)" />
            </marker>
          </defs>
          {(r[0] !== 0 || r[1] !== 0) && (
            <line x1={Qx} y1={Qy} x2={Ax} y2={Ay} stroke="var(--accent)" strokeWidth={2.5} markerEnd={`url(#${ids}-arr)`} />
          )}
          <line x1={Ox} y1={Oy} x2={Bx} y2={By} stroke="var(--theorem)" strokeWidth={1.5} strokeDasharray="5 4" />
          <text x={QLx} y={QLy} fontSize={13} fill="var(--accent)" textAnchor="middle" dominantBaseline="middle" fontStyle="italic">qb</text>
          {focused && (
            <circle
              cx={focused === 'a' ? Ax : Bx}
              cy={focused === 'a' ? Ay : By}
              r={handleR + 3}
              fill="none"
              stroke="var(--focus)"
              strokeWidth={2.5}
              strokeDasharray="4 3"
            />
          )}
          {/* handle b: a square */}
          <g
            tabIndex={0}
            role="button"
            aria-label={`Divisor b = ${fmt(ring, b)}. Arrow keys move it: left and right change the integer part, up and down the ${u} part.`}
            onPointerDown={onDown('b')}
            onKeyDown={onKey('b')}
            onFocus={() => setFocused('b')}
            onBlur={() => setFocused(null)}
            style={{ cursor: 'grab', touchAction: 'none', outline: 'none' }}
          >
            <rect x={Bx - handleR} y={By - handleR} width={2 * handleR} height={2 * handleR} fill="transparent" />
            <rect x={Bx - 6} y={By - 6} width={12} height={12} fill="var(--theorem)" />
            <text x={Bx + 10} y={By - 8} fontSize={14} fontStyle="italic" fill="var(--theorem)">b</text>
          </g>
          {/* handle a: a disc */}
          <g
            tabIndex={0}
            role="button"
            aria-label={`Dividend a = ${fmt(ring, a)}. Arrow keys move it: left and right change the integer part, up and down the ${u} part.`}
            onPointerDown={onDown('a')}
            onKeyDown={onKey('a')}
            onFocus={() => setFocused('a')}
            onBlur={() => setFocused(null)}
            style={{ cursor: 'grab', touchAction: 'none', outline: 'none' }}
          >
            <circle cx={Ax} cy={Ay} r={handleR} fill="transparent" />
            <circle cx={Ax} cy={Ay} r={7} fill="var(--accent)" />
            <text x={Ax + 10} y={Ay - 8} fontSize={14} fontStyle="italic" fill="var(--accent)">a</text>
          </g>
        </svg>
      </div>
      <Readout tex={`${tex(ring, a)} = ${tex(ring, q, true)} \\cdot ${tex(ring, b, true)} + ${tex(ring, r, true)}`} />
      <div className="widget-readout">
        <Tex>{`N(r) = ${Nr}, \\quad N(b) = ${Nb}, \\quad \\frac{N(r)}{N(b)} = \\frac{${Nr}}{${Nb}} \\le ${ring === 'gauss' ? '\\tfrac12' : '\\tfrac13'}`}</Tex>
      </div>
    </div>
  );
}
