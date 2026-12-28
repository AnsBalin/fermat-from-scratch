import { useRef, useState } from 'react';
import { Readout, Tex, useHandle } from './kit';
import { divide, mod, spiralPoint } from './math/residue';

/**
 * The integers wound into a spiral with n of them to each turn, so that every residue class modulo n
 * lies on one spoke. The reader drags a along the spiral (or steps it with the arrow keys; up and
 * down move a whole turn) and picks b; the figure marks a, b and a + b. Moving a by a whole turn
 * moves a + b by a whole turn too, so a + b stays on its spoke: only remainders matter for sums.
 */
interface Props {
  modulus?: number;
  a?: number;
  b?: number;
}

const R0 = 0.32;
const TURN = 0.21;
const TURNS = 5; // integers -n .. 4n - 1

export default function ResidueSpiral({ modulus = 12, a: a0 = 15, b: b0 = 8 }: Props) {
  const [n, setN] = useState(Math.max(2, Math.min(12, modulus)));
  const lo = -n, aHi = 3 * n - 1;
  const [a, setA] = useState(Math.max(-n, Math.min(3 * n - 1, a0)));
  const [b, setB] = useState(mod(b0, n));
  const svgRef = useRef<SVGSVGElement>(null);
  const pt = (k: number) => spiralPoint(k, n, R0, TURN);

  const handle = useHandle(svgRef, {
    onMove: ([x, y]) => {
      let best = a, bd = Infinity;
      for (let k = lo; k <= aHi; k++) {
        const [px, py] = pt(k);
        const d = (px - x) ** 2 + (py - y) ** 2;
        if (d < bd) { bd = d; best = k; }
      }
      if (best !== a) setA(best);
    },
    onKey: (key) => {
      const st = ({ ArrowRight: 1, ArrowLeft: -1, ArrowUp: n, ArrowDown: -n } as Record<string, number>)[key];
      if (!st) return false;
      setA((v) => (v + st >= lo && v + st <= aHi ? v + st : v));
      return true;
    },
  });

  const changeN = (v: number) => {
    const nn = Math.max(2, Math.min(12, v));
    setN(nn);
    setA((x) => Math.max(-nn, Math.min(3 * nn - 1, x)));
    setB((x) => Math.min(x, nn - 1));
  };

  const s = a + b;
  const da = divide(a, n), ds = divide(s, n);
  const hi = TURNS * n - n - 1;
  const curve: string[] = [];
  for (let k = lo * 8; k <= hi * 8; k++) {
    const [x, y] = pt(k / 8);
    curve.push(`${k === lo * 8 ? 'M' : 'L'}${x.toFixed(4)},${y.toFixed(4)}`);
  }
  const rMax = R0 + TURN * TURNS + 0.12;
  const spoke = (r: number, colour: string, w: number) => {
    const t = -Math.PI / 2 + (2 * Math.PI * r) / n;
    return <line x1={0.12 * Math.cos(t)} y1={0.12 * Math.sin(t)} x2={rMax * Math.cos(t)} y2={rMax * Math.sin(t)} stroke={colour} strokeWidth={w} />;
  };
  const ints: number[] = [];
  for (let k = lo; k <= hi; k++) ints.push(k);
  const fs = 0.1;
  const label = (k: number, colour: string, bold = false, off = 0.1) => {
    const [x, y] = pt(k);
    const t = -Math.PI / 2 + (2 * Math.PI * mod(k, n)) / n;
    return (
      <text key={`l${k}`} x={x + off * Math.cos(t + Math.PI / 2)} y={y + off * Math.sin(t + Math.PI / 2) + fs / 3} textAnchor="middle" fontSize={fs} fill={colour} fontWeight={bold ? 700 : 400}>
        {k < 0 ? `−${-k}` : k}
      </text>
    );
  };
  const sameA = ints.filter((k) => mod(k - a, n) === 0);
  const sameS = ints.filter((k) => mod(k - s, n) === 0 && mod(k - a, n) !== 0);

  return (
    <div className="spiral-fig">
      <svg ref={svgRef} viewBox={`${-rMax - 0.2} ${-rMax - 0.2} ${2 * rMax + 0.4} ${2 * rMax + 0.4}`} role="group" aria-label={`The integers from ${lo} to ${hi} on a spiral, ${n} to a turn`} {...handle.stageProps}>
        {Array.from({ length: n }, (_, r) => <g key={`s${r}`}>{spoke(r, 'var(--rule)', 0.006)}</g>)}
        {spoke(ds.r, 'var(--theorem)', 0.014)}
        {spoke(da.r, 'var(--accent)', 0.014)}
        <path d={curve.join(' ')} fill="none" stroke="var(--ink-3)" strokeWidth={0.007} />
        {Array.from({ length: n }, (_, r) => {
          const t = -Math.PI / 2 + (2 * Math.PI * r) / n;
          const on = r === da.r ? 'var(--accent)' : r === ds.r ? 'var(--theorem)' : 'var(--ink-3)';
          return (
            <text key={`r${r}`} x={(rMax + 0.1) * Math.cos(t)} y={(rMax + 0.1) * Math.sin(t) + 0.04} textAnchor="middle" fontSize={0.11} fill={on} fontStyle="italic">
              {`${r}`}
            </text>
          );
        })}
        {ints.map((k) => {
          const [x, y] = pt(k);
          const inA = mod(k - a, n) === 0, inS = mod(k - s, n) === 0;
          return <circle key={k} cx={x} cy={y} r={inA || inS ? 0.026 : 0.017} fill={inA ? 'var(--accent)' : inS ? 'var(--theorem)' : 'var(--ink-3)'} opacity={inA || inS ? 0.75 : 1} />;
        })}
        {sameS.map((k) => label(k, 'var(--theorem)', k === s))}
        {sameA.filter((k) => k !== a).map((k) => label(k, 'var(--accent)'))}
        {label(0, 'var(--ink-2)')}
        {(() => {
          const [x, y] = pt(s);
          return <circle cx={x} cy={y} r={0.055} fill="none" stroke="var(--theorem)" strokeWidth={0.014} />;
        })()}
        <g {...handle.props(`a = ${a}; arrow keys move by 1, up and down by a whole turn of ${n}`)}>
          {(() => {
            const [x, y] = pt(a);
            return (
              <>
                <circle cx={x} cy={y} r={0.09} fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth={0.008} />
                <circle cx={x} cy={y} r={0.035} fill="var(--accent)" />
              </>
            );
          })()}
          {label(a, 'var(--accent)', true, 0.16)}
        </g>
      </svg>
      <div className="spiral-fig__side">
        <Readout tex={`a = ${a} = ${da.q < 0 ? `(${da.q})` : da.q} \\cdot ${n} + ${da.r}`} />
        <div className="widget-readout">
          <Tex>{`a + b = ${a} + ${b} = ${s} = ${ds.q < 0 ? `(${ds.q})` : ds.q} \\cdot ${n} + ${ds.r}`}</Tex>
        </div>
        <div className="widget-readout">
          <Tex>{`\\bar{${da.r}} + \\bar{${b}} = \\bar{${ds.r}}`}</Tex>
        </div>
        <div className="widget-controls widget-controls--tight" role="group" aria-label="Modulus">
          <span><Tex>{'n'}</Tex></span>
          <button type="button" aria-label="smaller modulus" disabled={n <= 2} onClick={() => changeN(n - 1)}>−</button>
          <b aria-live="polite">{n}</b>
          <button type="button" aria-label="larger modulus" disabled={n >= 12} onClick={() => changeN(n + 1)}>+</button>
        </div>
        <div className="widget-controls widget-controls--tight" role="group" aria-label="The number b">
          <span><Tex>{'b'}</Tex></span>
          <button type="button" aria-label="smaller b" disabled={b <= 0} onClick={() => setB(b - 1)}>−</button>
          <b aria-live="polite">{b}</b>
          <button type="button" aria-label="larger b" disabled={b >= n - 1} onClick={() => setB(b + 1)}>+</button>
        </div>
      </div>
    </div>
  );
}
