import { useCallback, useEffect, useRef } from 'react';
import type { KeyboardEvent, PointerEvent, RefObject } from 'react';

/**
 * A draggable, keyboard-movable point in an SVG figure: the one interaction most figures need.
 *
 *   const svgRef = useRef<SVGSVGElement>(null);
 *   const handle = useHandle(svgRef, {
 *     onMove: ([x, y]) => setP(snap([x, y])),             // pointer position in the SVG's user units
 *     onKey: (key, shift) => key === 'ArrowUp' ? (setK(k + n), true) : false,
 *   });
 *   return <svg ref={svgRef} viewBox=... {...handle.stageProps}>
 *     <g {...handle.props('point P, slope 1/2')}> <circle .../> </g>
 *   </svg>;
 *
 * - The drag is captured by the <svg>, which survives redraws, so re-rendering the handle on every
 *   move never drops the drag. Tapping empty stage also moves the point there.
 * - The handle is focusable (role="slider"); arrow keys go to onKey, which returns true if it used
 *   the key. Prefer meaningful steps (the next fraction, a whole turn) to tiny nudges.
 * - Only the handle blocks page scrolling (touch-action: none); the rest of the stage scrolls.
 * - Elements with data-tap="1" inside the stage keep their own clicks and do not move the point.
 */
export function useHandle(
  svgRef: RefObject<SVGSVGElement | null>,
  { onMove, onKey }: { onMove: (p: [number, number]) => void; onKey?: (key: string, shift: boolean) => boolean },
) {
  const dragging = useRef(false);
  const move = useRef(onMove);
  useEffect(() => {
    move.current = onMove;
  }, [onMove]);

  const toSvg = (e: PointerEvent<SVGSVGElement>): [number, number] | null => {
    const ctm = svgRef.current?.getScreenCTM();
    if (!ctm) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    return [p.x, p.y];
  };

  const stageProps = {
    onPointerDown: (e: PointerEvent<SVGSVGElement>) => {
      if ((e.target as Element).closest('[data-tap]')) return;
      dragging.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      const p = toSvg(e);
      if (p) move.current(p);
      if ((e.target as Element).closest('[data-handle]')) e.preventDefault();
    },
    onPointerMove: (e: PointerEvent<SVGSVGElement>) => {
      if (!dragging.current) return;
      const p = toSvg(e);
      if (p) move.current(p);
    },
    onPointerUp: () => (dragging.current = false),
    onPointerCancel: () => (dragging.current = false),
  };

  const props = useCallback(
    (label: string) => ({
      'data-handle': '1',
      tabIndex: 0,
      role: 'slider',
      'aria-label': label,
      style: { cursor: 'grab', touchAction: 'none' as const },
      onKeyDown: (e: KeyboardEvent<SVGGElement>) => {
        if (onKey?.(e.key, e.shiftKey)) e.preventDefault();
      },
    }),
    [onKey],
  );

  return { stageProps, props };
}

export default useHandle;
