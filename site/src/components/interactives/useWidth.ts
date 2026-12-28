import { useEffect, useRef, useState, type RefObject } from 'react';

/**
 * Track the rendered width of an element with a ResizeObserver, so a widget can size its SVG or
 * canvas to the column (about 340px on a phone, about 680px on a desktop).
 *
 *   const [ref, width] = useWidth<HTMLDivElement>(640);
 *   return <div ref={ref}><svg width={width} height={width * 0.6} ... /></div>;
 *
 * `initial` is used for the first render (and during server rendering); the real width follows
 * after mount and on every resize or rotation. Widths are whole CSS pixels.
 */
export function useWidth<T extends HTMLElement = HTMLDivElement>(initial = 640): [RefObject<T | null>, number] {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(initial);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = (w: number) => setWidth((old) => (Math.round(w) === old ? old : Math.round(w)));
    measure(el.getBoundingClientRect().width);
    if (typeof ResizeObserver === 'undefined') {
      const onResize = () => measure(el.getBoundingClientRect().width);
      window.addEventListener('resize', onResize);
      return () => window.removeEventListener('resize', onResize);
    }
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) measure(e.contentRect.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return [ref, width];
}

export default useWidth;
