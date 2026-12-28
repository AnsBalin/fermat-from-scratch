// Registry of interactive widgets that node bodies can mount with <Interactive name="..." />.
//
// Before building one, read docs/style-guide.md §7: a static <Diagram> is the default, and an
// interactive must answer a question and show a reason. Build on the kit in ./kit (useHandle for
// drag and keyboard, Tex and Readout for typeset maths, useWidth for sizing).
//
// To add a widget:
//   1. write a React component in this folder (default export, props are optional),
//   2. add an entry below: a lazy loader plus a title and a one-line hint.
// Widgets are code-split: a page only downloads the widgets it uses.
//
// Responsive, touch-friendly widgets:
//   - The widget is mounted full-width inside InteractiveHost: about 340px wide on a phone and
//     about 680px on a desktop. Do not hard-code a width. Use the useWidth() hook from
//     ./useWidth to measure the space you have (it uses a ResizeObserver):
//         import { useWidth } from './useWidth';
//         const [ref, width] = useWidth<HTMLDivElement>(640);   // 640 = width before mount
//         return <div ref={ref}><svg width={width} height={0.6 * width} viewBox=...>...</svg></div>;
//     or give an SVG a viewBox with width="100%" and let it scale.
//   - Use pointer events (onPointerDown/Move/Up), not mouse events, so touch works. Set
//     `touch-action: none` only on the element being dragged, so the page still scrolls.
//   - Tap targets at least about 40px; native <input type="range"> is fine.
//   - Colours from the CSS variables (var(--ink), var(--accent), ...) so dark mode works.
import type { ComponentType } from 'react';

export interface WidgetMeta {
  title: string;
  hint?: string;
  load: () => Promise<{ default: ComponentType<any> }>;
}

export const widgetMeta: Record<string, WidgetMeta> = {
  'residue-spiral': {
    title: 'The integers wound into a spiral, $n$ to a turn',
    hint: 'drag $a$ along the spiral; arrow keys step by 1, up and down by a whole turn',
    load: () => import('./ResidueSpiral'),
  },
  'rational-circle': {
    title: 'Rational points on the circle',
    hint: 'drag $P$ round the circle, or use the arrow keys',
    load: () => import('./RationalCircle'),
  },
  'polygon-orbit': {
    title: 'Orbits and stabilisers in a regular polygon',
    hint: 'drag $x$, or tap a numbered place to see which symmetries send $x$ there',
    load: () => import('./PolygonOrbit'),
  },
  'lattice-division': {
    title: 'Division with remainder in $\\mathbb{Z}[i]$ and $\\mathbb{Z}[\\omega]$',
    hint: 'drag $a$ or $b$, or Tab to one and use the arrow keys',
    load: () => import('./LatticeDivision'),
  },
};
