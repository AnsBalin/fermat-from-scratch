import { useMemo, useRef, useState } from 'react';
import { Readout, Tex, useHandle } from './kit';
import { fracTex, point, slopes, triple } from './math/circle';

/**
 * Rational points on the unit circle. A line through (-1, 0) with rational slope t = p/q meets
 * X^2 + Y^2 = 1 again at P(t); clearing denominators gives a Pythagorean triple. The reader drags
 * P (the slope snaps to fractions with denominator at most D), with two named triples to find and
 * a list of the ones found so far. Dot size shrinks with the denominator, so the density of
 * rational points is visible before it is stated.
 */
interface Props {
  maxDenominator?: number;
  slope?: [number, number];
  goals?: [number, number, number][];
}

const key = (a: number, b: number, c: number) => [Math.min(a, b), Math.max(a, b), c].join(',');

export default function RationalCircle({ maxDenominator = 5, slope = [1, 2], goals = [[5, 12, 13], [8, 15, 17]] }: Props) {
  const [D, setD] = useState(Math.max(1, Math.min(12, maxDenominator)));
  const list = useMemo(() => slopes(D), [D]);
  const [cur, setCur] = useState({ p: slope[0], q: slope[1] });
  const [found, setFound] = useState<string[]>(() => {
    const t = triple(slope[0], slope[1]).prim;
    return t[0] && t[1] ? [key(...t)] : [];
  });
  const svgRef = useRef<SVGSVGElement>(null);

  const idx = Math.max(0, list.findIndex((f) => f.p === cur.p && f.q === cur.q));
  const pick = (i: number) => {
    const f = list[Math.max(0, Math.min(list.length - 1, i))];
    setCur({ p: f.p, q: f.q });
    const t = triple(f.p, f.q).prim;
    if (t[0] && t[1]) setFound((old) => (old.includes(key(...t)) ? old : [...old, key(...t)]));
  };
  const handle = useHandle(svgRef, {
    onMove: ([x, y]) => {
      const th = Math.atan2(-y, x);
      let bi = 0, bd = Infinity;
      list.forEach((f, i) => {
        let d = Math.abs(f.angle - th);
        d = Math.min(d, 2 * Math.PI - d);
        if (d < bd) { bd = d; bi = i; }
      });
      if (list[bi].p !== cur.p || list[bi].q !== cur.q) pick(bi);
    },
    onKey: (k) => {
      const st = ({ ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 } as Record<string, number>)[k];
      if (!st) return false;
      pick(idx + st);
      return true;
    },
  });

  const changeD = (v: number) => {
    const nd = Math.max(1, Math.min(12, v));
    setD(nd);
    if (cur.q > nd) {
      const t = cur.p / cur.q;
      const L = slopes(nd);
      const b = L.reduce((best, f) => (Math.abs(f.value - t) < Math.abs(best.value - t) ? f : best), L[0]);
      setCur({ p: b.p, q: b.q });
    }
  };

  const { p, q } = cur;
  const [px, py] = point(p, q);
  const { raw, prim } = triple(p, q);
  const trivial = prim[0] === 0 || prim[1] === 0;
  const dx = px + 1, dy = py, len = Math.hypot(dx, dy) || 1;
  const all = [...new Set([...goals.map((g) => key(...g)), ...found])].sort((a, b) => +a.split(',')[2] - +b.split(',')[2]);
  const rawTex = raw[2] !== prim[2] ? `\\quad(\\text{from } (${raw.join(', ')}))` : '';

  return (
    <div className="circle-fig">
      <svg ref={svgRef} viewBox="-1.32 -1.25 2.64 2.5" role="group" aria-label="The unit circle with a line through (-1, 0)" {...handle.stageProps}>
        <line x1={-1.3} y1={0} x2={1.3} y2={0} stroke="var(--rule)" strokeWidth={0.006} />
        <line x1={0} y1={-1.22} x2={0} y2={1.22} stroke="var(--rule)" strokeWidth={0.006} />
        <circle cx={0} cy={0} r={1} fill="none" stroke="var(--ink)" strokeWidth={0.008} />
        {list.map((f) => {
          const [x, y] = point(f.p, f.q);
          return <circle key={`${f.p}/${f.q}`} cx={x} cy={-y} r={Math.max(0.009, 0.03 / Math.sqrt(f.q))} fill="var(--ink-3)" />;
        })}
        <line x1={-1 - (dx / len) * 0.25} y1={(dy / len) * 0.25} x2={-1 + (dx / len) * 2.5} y2={(-dy / len) * 2.5} stroke="var(--theorem)" strokeWidth={0.01} strokeDasharray="0.04 0.025" />
        <rect x={-1.035} y={-0.035} width={0.07} height={0.07} fill="var(--paper)" stroke="var(--theorem)" strokeWidth={0.012} />
        <g {...handle.props(`point P; slope ${p} over ${q}; arrow keys step through the fractions`)}>
          <circle cx={px} cy={-py} r={0.085} fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth={0.008} />
          <circle cx={px} cy={-py} r={0.04} fill="var(--accent)" />
          <text x={px * 1.17} y={-py * 1.17 + 0.045} textAnchor="middle" fontSize={0.14} fontStyle="italic" fill="var(--accent)">P</text>
        </g>
      </svg>
      <div className="circle-fig__side">
        <Readout tex={`t = ${fracTex(p, q)}, \\quad P = \\left(${fracTex(q * q - p * p, q * q + p * p)},\\ ${fracTex(2 * p * q, q * q + p * p)}\\right)`} />
        <div className="widget-readout widget-readout--accent">
          {trivial ? <span>no triangle: one side would be zero</span> : <Tex>{`${prim[0]}^2 + ${prim[1]}^2 = ${prim[2]}^2 ${rawTex}`}</Tex>}
        </div>
        <p className="widget-label">Triples found so far</p>
        <div className="circle-fig__chips">
          {all.map((k) => (
            <span key={k} className={`circle-fig__chip${found.includes(k) ? ' is-found' : ''}`}>
              ({k.replace(/,/g, ', ')}){found.includes(k) ? '' : ' ?'}
            </span>
          ))}
        </div>
        <div className="widget-controls widget-controls--tight" role="group" aria-label="Largest denominator">
          <span>denominators up to</span>
          <button type="button" aria-label="smaller denominators" disabled={D <= 1} onClick={() => changeD(D - 1)}>−</button>
          <b aria-live="polite">{D}</b>
          <button type="button" aria-label="larger denominators" disabled={D >= 12} onClick={() => changeD(D + 1)}>+</button>
        </div>
      </div>
    </div>
  );
}
