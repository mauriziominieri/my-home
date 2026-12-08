import React, { lazy, Suspense, useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { Panda3DViewerProps } from './Panda3DViewer';

function createRetryingPanda3DLazy() {
  return lazy(async () => {
    const maxAttempts = 3;
    let lastErr: unknown;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      try {
        const mod = await import('./Panda3DViewer');
        return { default: mod.Panda3DViewer };
      } catch (err) {
        lastErr = err;
        if (attempt < maxAttempts - 1) {
          await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
        }
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error('Impossibile caricare il modello 3D.');
  });
}

const InitialPanda3DViewerLazy = createRetryingPanda3DLazy();

interface BoundaryState {
  hasError: boolean;
}

class Panda3DLocalBoundary extends React.Component<
  {
    children: React.ReactNode;
    fallbackHeightClass: string;
    onRetry: () => void;
  },
  BoundaryState
> {
  constructor(props: {
    children: React.ReactNode;
    fallbackHeightClass: string;
    onRetry: () => void;
  }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className={`${this.props.fallbackHeightClass} rounded-xl border border-slate-700/80 bg-slate-900 px-4 flex flex-col items-center justify-center gap-3 text-center`}
        >
          <p className="text-xs font-medium text-slate-300 max-w-xs">
            Il modello 3D non è al momento disponibile. Riprova a caricarlo.
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false });
              this.props.onRetry();
            }}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 active:scale-95 transition-all"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Riprova</span>
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function Panda3DViewerSafe({
  fallbackClassName = 'h-[340px] rounded-xl bg-slate-900 flex items-center justify-center text-xs text-slate-300',
  fallbackHeightClass = 'h-[340px]',
  ...viewerProps
}: Panda3DViewerProps & {
  fallbackClassName?: string;
  fallbackHeightClass?: string;
}) {
  const [retryCount, setRetryCount] = useState(0);

  const LazyViewer = useMemo(
    () => (retryCount === 0 ? InitialPanda3DViewerLazy : createRetryingPanda3DLazy()),
    [retryCount]
  );

  return (
    <Panda3DLocalBoundary
      fallbackHeightClass={fallbackHeightClass}
      onRetry={() => setRetryCount((n) => n + 1)}
    >
      <Suspense
        fallback={
          <div className={fallbackClassName}>
            Caricamento modello 3D Fiat Panda...
          </div>
        }
      >
        <LazyViewer {...viewerProps} />
      </Suspense>
    </Panda3DLocalBoundary>
  );
}
