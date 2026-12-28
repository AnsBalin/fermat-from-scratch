import { useMemo, useRef, useState } from 'react';
import { useHandle, Readout } from './kit';
import { mirrorAngle, orbit, presets, snap, symmetries, vertices, type Pt } from './math/orbit';

/**
 * Orbits and stabilisers in a regular polygon, drawn so that the reason for
 * #orbit x #stabiliser = 2n is visible: every symmetry is drawn with the image of x, and a row of
 * bars counts how many symmetries send x to each place. The bars always have equal height (the
 * symmetries reaching one place form a coset of the stabiliser).
 */
interface Props {
  sides?: number;
}

const poly = (n: number) => vertices(n).map(([a, b]) => `${a.toFixed(4)},${(-b).toFixed(4)}`).join(' ');
const deg = (k: number, n: number) => Math.round((360 * k) / n);

export default function PolygonOrbit({ sides = 4 }: Props) {
  const [n, setN] = useState(Math.min(6, Math.max(3, sides)));
  const [x, setX] = useState<Pt>([0.22, 0.41]);
  const [sel, setSel] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const G = useMemo(() => symmetries(n), [n]);
  const { places, img, counts } = useMemo(() => orbit(n, x), [n, x]);
  const m = places.length;
  const s = counts[0];
  const chosen = sel !== null && sel < m ? sel : null;

  const moveTo = (p: Pt) => {
    setX(snap(n, p));
    setSel(null);
  };
  const handle = useHandle(svgRef, {
    onMove: ([a, b]) => moveTo([a, -b]),
    onKey: (key, shift) => {
      const st = shift ? 0.12 : 0.04;
      const d = ({ ArrowRight: [st, 0], ArrowLeft: [-st, 0], ArrowUp: [0, st], ArrowDown: [0, -st] } as Record<string, Pt>)[key];
      if (!d) return false;
      moveTo([x[0] + d[0], x[1] + d[1]]);
      return true;
    },
  });
  const choose = (i: number) => setSel(i === 0 || chosen === i ? null : i);

  return (
    <div className="orbit-fig">
      <div className="orbit-fig__main">
        <svg ref={svgRef} viewBox="-1.25 -1.25 2.5 2.5" role="group" aria-label={`Regular polygon with ${n} sides and a movable point x`} {...handle.stageProps} style={{ maxWidth: 320, margin: '0 auto', display: 'block', width: '100%' }}>
          <polygon points={poly(n)} fill="var(--paper-2)" stroke="var(--ink)" strokeWidth={0.014} strokeLinejoin="round" />
          {Array.from({ length: n }, (_, j) => {
            const t = mirrorAngle(n, j), R = 1.15;
            return <line key={j} x1={-R * Math.cos(t)} y1={R * Math.sin(t)} x2={R * Math.cos(t)} y2={-R * Math.sin(t)} stroke="var(--ink-3)" strokeWidth={0.006} strokeDasharray="0.035 0.03" />;
          })}
          {places.map((p, i) =>
            i === 0 ? null : (
              <g key={i} data-tap="1" tabIndex={0} role="button" aria-pressed={chosen === i} aria-label={`place ${i + 1}`} style={{ cursor: 'pointer' }}
                onClick={() => choose(i)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(i); } }}>
                <circle cx={p[0]} cy={-p[1]} r={0.075} fill={chosen === i ? 'var(--theorem)' : 'var(--paper)'} stroke="var(--theorem)" strokeWidth={0.016} />
                <text x={p[0]} y={-p[1]} textAnchor="middle" dominantBaseline="central" fontSize={0.085} fontWeight={600} fill={chosen === i ? 'var(--paper)' : 'var(--theorem)'}>{i + 1}</text>
              </g>
            ),
          )}
          <g {...handle.props(`point x; arrow keys move it`)}>
            <circle cx={x[0]} cy={-x[1]} r={0.11} fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth={0.01} />
            <circle cx={x[0]} cy={-x[1]} r={0.05} fill="var(--accent)" />
            <text x={x[0] + 0.1} y={-x[1] - 0.1} fontSize={0.14} fontStyle="italic" fill="var(--accent)">x</text>
          </g>
        </svg>
        <div className="widget-controls widget-controls--tight">
          <span className="widget-controls__group" role="group" aria-label="Number of sides">
            {[3, 4, 5, 6].map((k) => (
              <button key={k} type="button" aria-pressed={n === k} onClick={() => { setN(k); setX((p) => snap(k, p)); setSel(null); }}>
                {k} sides
              </button>
            ))}
          </span>
        </div>
        <div className="widget-controls widget-controls--tight">
          {presets(n).map((p) => (
            <button key={p.label} type="button" onClick={() => { setX(p.at); setSel(null); }}>{p.label}</button>
          ))}
        </div>
      </div>
      <div className="orbit-fig__side">
        <p className="widget-label">The {2 * n} symmetries, and where each sends x</p>
        <div className="orbit-fig__syms" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
          {G.map((g, i) => {
            const p = g.apply(x);
            const fix = img[i] === 0;
            const hi = chosen !== null && img[i] === chosen;
            const name = g.kind === 'rotation' ? (g.k === 0 ? 'identity' : `rotate ${deg(g.k, n)}°`) : 'flip';
            return (
              <div key={i} className={`orbit-fig__sym${fix ? ' is-fixed' : hi ? ' is-chosen' : ''}`} title={`${name}: sends x to place ${img[i] + 1}`}>
                <svg viewBox="-1.3 -1.3 2.6 2.6" aria-hidden="true">
                  <polygon points={poly(n)} fill="none" stroke="var(--ink-3)" strokeWidth={0.06} />
                  {g.kind === 'reflection' && (() => {
                    const t = mirrorAngle(n, g.k);
                    return <line x1={-1.2 * Math.cos(t)} y1={1.2 * Math.sin(t)} x2={1.2 * Math.cos(t)} y2={-1.2 * Math.sin(t)} stroke="var(--ink-2)" strokeWidth={0.07} strokeDasharray="0.14 0.1" />;
                  })()}
                  <circle cx={p[0]} cy={-p[1]} r={0.22} fill={fix ? 'var(--accent)' : 'var(--paper)'} stroke={fix ? 'var(--accent)' : 'var(--theorem)'} strokeWidth={0.08} />
                </svg>
                <span className="orbit-fig__name">{g.kind === 'rotation' ? (g.k === 0 ? 'id' : `${deg(g.k, n)}°`) : 'flip'}</span>
                <span className="orbit-fig__to">→ {img[i] + 1}</span>
              </div>
            );
          })}
        </div>
        <p className="widget-label">Number of symmetries sending x to each place</p>
        <div className="orbit-fig__tally">
          {counts.map((c, i) => (
            <button key={i} type="button" className={`orbit-fig__bar${chosen === i ? ' is-chosen' : ''}`} aria-label={`place ${i + 1}: reached by ${c} symmetries`} onClick={() => choose(i)}>
              <b>{i + 1}</b>
              {Array.from({ length: c }, (_, j) => <i key={j} className={i === 0 ? 'is-x' : undefined} />)}
            </button>
          ))}
        </div>
        <Readout tex={`${m} \\text{ place${m === 1 ? '' : 's'}} \\times ${s} \\text{ symmetr${s === 1 ? 'y' : 'ies'} fixing } x = ${2 * n}`} />
      </div>
    </div>
  );
}
