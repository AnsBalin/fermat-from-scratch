import { Component, lazy, Suspense, useMemo, type ReactNode } from 'react';
import { widgetMeta } from './registry';

interface Props {
  name: string;
  props?: Record<string, unknown>;
}

/** Keeps a widget that throws from taking the rest of the page with it. */
class WidgetBoundary extends Component<{ name: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.error(`Interactive "${this.props.name}" failed`, err);
  }
  render() {
    return this.state.failed ? <p className="interactive__fallback">This figure could not load.</p> : this.props.children;
  }
}

/**
 * Client island that lazily loads the registered widget called `name`.
 * The wrapper is full-width and touch-friendly: widgets size themselves to it (see useWidth.ts),
 * taps are not delayed, and vertical page scrolling still works over the widget. A widget that
 * needs to capture drags (e.g. moving a point) should set `touch-action: none` on its own
 * draggable element only.
 */
export default function InteractiveHost({ name, props = {} }: Props) {
  const Widget = useMemo(() => {
    const meta = widgetMeta[name];
    return meta ? lazy(meta.load) : null;
  }, [name]);

  if (!Widget) {
    return <p className="interactive__fallback">Interactive “{name}” is not registered.</p>;
  }
  return (
    <div className="interactive__host" style={{ width: '100%', minWidth: 0, touchAction: 'manipulation' }}>
      <WidgetBoundary name={name}>
        <Suspense fallback={<p className="interactive__fallback">Loading…</p>}>
          <Widget {...props} />
        </Suspense>
      </WidgetBoundary>
    </div>
  );
}
