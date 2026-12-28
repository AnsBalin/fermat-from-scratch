import katex from 'katex';
import { useMemo } from 'react';

/**
 * Typeset maths inside a figure, so readouts and labels match the text around them.
 *   <Tex>{`3^2 + 4^2 = 5^2`}</Tex>          inline
 *   <Tex display>{`\\#(G \\cdot x) = 4`}</Tex>
 * In an SVG, put it in a <foreignObject> or position an HTML overlay over the stage.
 */
export function Tex({ children, display = false }: { children: string; display?: boolean }) {
  const html = useMemo(() => katex.renderToString(children, { displayMode: display, throwOnError: false }), [children, display]);
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}

/** A readout that screen readers announce when it changes: the figure's result, typeset. */
export function Readout({ tex, children }: { tex?: string; children?: React.ReactNode }) {
  return (
    <div className="widget-readout" aria-live="polite">
      {tex !== undefined ? <Tex>{tex}</Tex> : children}
    </div>
  );
}

export default Tex;
