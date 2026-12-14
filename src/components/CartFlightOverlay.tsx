import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Plus, RotateCcw, ShoppingBasket, ShoppingCart, Trash2 } from 'lucide-react';
import { GroceryProductArt } from './GroceryProductArt';

export type CartFlightMode = 'add' | 'remove' | 'return' | 'toList' | 'toCatalog';

export interface CartFlightSourceRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface CartFlightLaunchParams {
  mode?: CartFlightMode;
  name: string;
  category: string;
  notes?: string;
  photoDataUrl?: string;
  tempDashed?: boolean;
  sourceRect: CartFlightSourceRect;
  getDestRect?: () => DOMRect | null;
  onLand?: () => void;
  delayMs?: number;
}

interface ActiveCartFlight {
  id: number;
  mode: CartFlightMode;
  name: string;
  category: string;
  notes?: string;
  photoDataUrl?: string;
  tempDashed?: boolean;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  ctrlX: number;
  ctrlY: number;
  onLand?: () => void;
}

function buildQuadraticBezierKeyframes(
  mode: CartFlightMode,
  startX: number,
  startY: number,
  ctrlX: number,
  ctrlY: number,
  endX: number,
  endY: number
): Keyframe[] {
  const steps = 10;
  const keyframes: Keyframe[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    const x = inv * inv * startX + 2 * inv * t * ctrlX + t * t * endX - startX;
    const y = inv * inv * startY + 2 * inv * t * ctrlY + t * t * endY - startY;

    let scale = 1;
    let rotate = 0;
    let opacity = 1;
    const isDownwardFlow = mode === 'return' || mode === 'remove' || mode === 'toCatalog';

    if (t < 0.16) {
      const p = t / 0.16;
      scale = 0.94 + p * 0.14;
      rotate = isDownwardFlow ? 4 * p : -4 * p;
    } else if (t < 0.78) {
      const p = (t - 0.16) / 0.62;
      scale = 1.08 - p * 0.34;
      rotate = isDownwardFlow ? 4 - p * 8 : -4 + p * 8;
    } else {
      const p = (t - 0.78) / 0.22;
      scale = 0.74 - p * 0.44;
      rotate = isDownwardFlow ? -4 - p * 4 : 4 + p * 4;
      opacity = 1 - p * 0.88;
    }

    keyframes.push({
      transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(
        3
      )}) rotate(${rotate.toFixed(1)}deg)`,
      opacity,
      offset: t,
    });
  }
  return keyframes;
}

function CartFlightParticle({
  flight,
  onComplete,
}: {
  flight: ActiveCartFlight;
  onComplete: (id: number) => void;
}) {
  const elRef = useRef<HTMLDivElement | null>(null);
  const completedRef = useRef(false);

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;

    const finish = () => {
      if (completedRef.current) return;
      completedRef.current = true;
      onComplete(flight.id);
    };

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const landTimer = window.setTimeout(
      () => {
        flight.onLand?.();
      },
      reducedMotion ? 110 : 375
    );

    const safetyTimer = window.setTimeout(finish, reducedMotion ? 260 : 620);

    let anim: Animation | null = null;
    if (typeof el.animate === 'function') {
      if (reducedMotion) {
        const dx = flight.endX - flight.startX;
        const dy = flight.endY - flight.startY;
        anim = el.animate(
          [
            { transform: 'translate3d(0, 0, 0) scale(0.98)', opacity: 1 },
            {
              transform: `translate3d(${(dx * 0.45).toFixed(1)}px, ${(dy * 0.45).toFixed(
                1
              )}px, 0) scale(0.84)`,
              opacity: 0,
            },
          ],
          { duration: 190, easing: 'ease-out', fill: 'forwards' }
        );
      } else {
        const frames = buildQuadraticBezierKeyframes(
          flight.mode,
          flight.startX,
          flight.startY,
          flight.ctrlX,
          flight.ctrlY,
          flight.endX,
          flight.endY
        );
        anim = el.animate(frames, {
          duration: 465,
          easing: 'cubic-bezier(0.22, 0.72, 0.22, 1)',
          fill: 'forwards',
        });
      }
      anim.onfinish = finish;
      anim.oncancel = finish;
    } else {
      window.setTimeout(finish, 380);
    }

    return () => {
      window.clearTimeout(landTimer);
      window.clearTimeout(safetyTimer);
      anim?.cancel();
    };
  }, [flight, onComplete]);

  const cardThemeClass =
    flight.mode === 'remove'
      ? 'shadow-[0_14px_32px_-6px_rgba(244,63,94,0.42),0_4px_12px_rgba(15,23,42,0.18)] border-rose-400/90 dark:border-rose-400/75 bg-white/95 dark:bg-stone-900/95'
      : flight.mode === 'return' || flight.mode === 'toCatalog'
        ? 'shadow-[0_14px_32px_-6px_rgba(14,165,233,0.42),0_4px_12px_rgba(15,23,42,0.18)] border-sky-400/90 dark:border-sky-400/75 bg-white/95 dark:bg-stone-900/95'
        : flight.tempDashed
          ? 'shadow-[0_14px_32px_-6px_rgba(16,185,129,0.42),0_4px_12px_rgba(15,23,42,0.18)] border-dashed border-emerald-500 dark:border-emerald-400 bg-emerald-50/95 dark:bg-emerald-950/95'
          : 'shadow-[0_14px_32px_-6px_rgba(16,185,129,0.42),0_4px_12px_rgba(15,23,42,0.18)] border-emerald-400/90 dark:border-emerald-400/75 bg-white/95 dark:bg-stone-900/95';

  const photoRingClass =
    flight.mode === 'remove'
      ? 'border-rose-200 dark:border-rose-500/40'
      : flight.mode === 'return' || flight.mode === 'toCatalog'
        ? 'border-sky-200 dark:border-sky-500/40'
        : 'border-emerald-200 dark:border-emerald-500/40';

  const badgeBgClass =
    flight.mode === 'remove'
      ? 'bg-rose-600 dark:bg-rose-500'
      : flight.mode === 'return' || flight.mode === 'toCatalog'
        ? 'bg-sky-600 dark:bg-sky-500'
        : 'bg-emerald-600 dark:bg-emerald-500';

  const statusTextClass =
    flight.mode === 'remove'
      ? 'text-rose-700 dark:text-rose-300'
      : flight.mode === 'return' || flight.mode === 'toCatalog'
        ? 'text-sky-700 dark:text-sky-300'
        : 'text-emerald-700 dark:text-emerald-300';

  return (
    <div
      ref={elRef}
      aria-hidden="true"
      style={{
        left: `${flight.startX}px`,
        top: `${flight.startY}px`,
        marginLeft: '-84px',
        marginTop: '-26px',
      }}
      className={`fixed pointer-events-none w-[168px] rounded-2xl px-2.5 py-2 flex items-center gap-2 backdrop-blur-md border ${cardThemeClass} will-change-transform`}
    >
      <div className="relative shrink-0">
        {flight.photoDataUrl ? (
          <span
            className={`block w-9 h-9 rounded-xl overflow-hidden border ${photoRingClass} bg-white dark:bg-stone-950`}
          >
            <img
              src={flight.photoDataUrl}
              alt=""
              draggable={false}
              className="w-full h-full object-cover"
            />
          </span>
        ) : (
          <GroceryProductArt
            name={flight.name}
            category={flight.category}
            notes={flight.notes}
            tempDashed={flight.tempDashed}
            className="w-9 h-9 shrink-0"
          />
        )}
        <span
          className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full ${badgeBgClass} text-white flex items-center justify-center shadow-xs`}
        >
          {flight.mode === 'remove' ? (
            <Trash2 className="w-2.5 h-2.5" strokeWidth={2.75} />
          ) : flight.mode === 'return' ? (
            <RotateCcw className="w-2.5 h-2.5" strokeWidth={2.75} />
          ) : flight.mode === 'toList' ? (
            <Plus className="w-2.5 h-2.5" strokeWidth={3} />
          ) : (
            <Check className="w-2.5 h-2.5" strokeWidth={3} />
          )}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[12px] font-bold leading-tight text-slate-900 dark:text-stone-100 truncate">
          {flight.name}
        </div>
        <div
          className={`mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide ${statusTextClass}`}
        >
          {flight.mode === 'remove' ? (
            <>
              <Trash2 className="w-2.5 h-2.5 shrink-0" />
              <span>Tolto</span>
            </>
          ) : flight.mode === 'return' ? (
            <>
              <RotateCcw className="w-2.5 h-2.5 shrink-0" />
              <span>In lista</span>
            </>
          ) : flight.mode === 'toList' ? (
            <>
              <ShoppingBasket className="w-2.5 h-2.5 shrink-0" />
              <span>In lista</span>
            </>
          ) : flight.mode === 'toCatalog' ? (
            <>
              <Check className="w-2.5 h-2.5 shrink-0" />
              <span>Preso</span>
            </>
          ) : (
            <>
              <ShoppingCart className="w-2.5 h-2.5 shrink-0" />
              <span>Nel carrello</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function getElementRectSnapshot(el: Element | null | undefined): CartFlightSourceRect | null {
  if (!el || typeof el.getBoundingClientRect !== 'function') return null;
  const r = el.getBoundingClientRect();
  if (r.width <= 0 && r.height <= 0) return null;
  return {
    left: r.left,
    top: r.top,
    width: r.width,
    height: r.height,
  };
}

export function useCartFlight() {
  const [flights, setFlights] = useState<ActiveCartFlight[]>([]);
  const nextIdRef = useRef(1);
  const rafIdsRef = useRef<Set<number>>(new Set());
  const timeoutIdsRef = useRef<Set<number>>(new Set());

  const handleComplete = useCallback((id: number) => {
    setFlights((prev) => prev.filter((f) => f.id !== id));
  }, []);

  useEffect(() => {
    const rafSet = rafIdsRef.current;
    const timerSet = timeoutIdsRef.current;
    return () => {
      rafSet.forEach((rafId) => window.cancelAnimationFrame(rafId));
      rafSet.clear();
      timerSet.forEach((tid) => window.clearTimeout(tid));
      timerSet.clear();
    };
  }, []);

  const launchCartFlight = useCallback((params: CartFlightLaunchParams) => {
    if (typeof window === 'undefined') return;
    const {
      mode = 'add',
      sourceRect,
      getDestRect,
      name,
      category,
      notes,
      photoDataUrl,
      tempDashed,
      onLand,
      delayMs = 0,
    } = params;
    const startX = sourceRect.left + sourceRect.width / 2;
    const startY = sourceRect.top + sourceRect.height / 2;
    const flightId = nextIdRef.current++;

    const scheduleFrame = () => {
      const rafId = window.requestAnimationFrame(() => {
        rafIdsRef.current.delete(rafId);
        const vw = window.innerWidth || 390;
        const vh = window.innerHeight || 844;

        const isDownwardFlow = mode === 'return' || mode === 'remove' || mode === 'toCatalog';
        const rawDest = getDestRect ? getDestRect() : null;
        const rawEndX = rawDest
          ? rawDest.left + Math.min(84, rawDest.width * 0.5)
          : isDownwardFlow
            ? vw * 0.5
            : mode === 'toList'
              ? vw * 0.45
              : Math.min(vw * 0.25, 110);
        const rawEndY = rawDest
          ? rawDest.top + Math.min(42, rawDest.height * 0.42)
          : isDownwardFlow
            ? Math.min(vh - 96, startY + 140)
            : mode === 'toList'
              ? Math.max(84, startY - 160)
              : 120;

        const endX = Math.max(44, Math.min(vw - 44, rawEndX));
        const endY = Math.max(48, Math.min(vh - 36, rawEndY));

        const horizontalBias = endX >= startX ? 28 : -28;
        const arcLift = Math.max(54, Math.min(130, Math.abs(startY - endY) * 0.34 + 42));
        const ctrlX = (startX + endX) / 2 + horizontalBias;
        const ctrlY = Math.min(startY, endY) - arcLift;

        setFlights((prev) => [
          ...prev.slice(-6),
          {
            id: flightId,
            mode,
            name,
            category,
            notes,
            photoDataUrl,
            tempDashed,
            startX,
            startY,
            endX,
            endY,
            ctrlX,
            ctrlY,
            onLand,
          },
        ]);
      });
      rafIdsRef.current.add(rafId);
    };

    if (delayMs > 0) {
      const tid = window.setTimeout(() => {
        timeoutIdsRef.current.delete(tid);
        scheduleFrame();
      }, delayMs);
      timeoutIdsRef.current.add(tid);
    } else {
      scheduleFrame();
    }
  }, []);

  const flightPortal =
    flights.length > 0 && typeof document !== 'undefined'
      ? createPortal(
          <div
            aria-hidden="true"
            className="fixed inset-0 pointer-events-none z-[130] overflow-hidden"
          >
            {flights.map((flight) => (
              <CartFlightParticle
                key={flight.id}
                flight={flight}
                onComplete={handleComplete}
              />
            ))}
          </div>,
          document.body
        )
      : null;

  return { launchCartFlight, flightPortal };
}
