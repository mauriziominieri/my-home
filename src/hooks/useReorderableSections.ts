import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getAppSettings,
  subscribeAppSettings,
  updateAppSettings,
} from '../utils/appSettings';
import { triggerHaptic } from '../utils/haptics';

export interface ReorderableDragState<T extends string> {
  sectionId: T;
  startY: number;
  currentY: number;
}

export function normalizeSectionOrder<T extends string>(
  raw: unknown,
  defaultOrder: readonly T[]
): T[] {
  const validSet = new Set<string>(defaultOrder);
  const out: T[] = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && validSet.has(item) && !out.includes(item as T)) {
        out.push(item as T);
      }
    }
  }
  for (const id of defaultOrder) {
    if (!out.includes(id)) {
      out.push(id);
    }
  }
  return out;
}

export function swapVisibleSectionsInOrder<T extends string>(
  currentOrder: readonly T[],
  visibleIds: readonly T[],
  fromVisIdx: number,
  toVisIdx: number
): { nextOrder: T[]; nextVisible: T[] } {
  const fromId = visibleIds[fromVisIdx];
  const toId = visibleIds[toVisIdx];
  if (!fromId || !toId || fromId === toId) {
    return {
      nextOrder: [...currentOrder],
      nextVisible: [...visibleIds],
    };
  }
  const nextOrder = [...currentOrder];
  const aIdx = nextOrder.indexOf(fromId);
  const bIdx = nextOrder.indexOf(toId);
  if (aIdx === -1 || bIdx === -1) {
    return {
      nextOrder: [...currentOrder],
      nextVisible: [...visibleIds],
    };
  }
  nextOrder[aIdx] = toId;
  nextOrder[bIdx] = fromId;
  const nextVisible = [...visibleIds];
  nextVisible[fromVisIdx] = toId;
  nextVisible[toVisIdx] = fromId;
  return { nextOrder, nextVisible };
}

export function useReorderableSections<T extends string>(
  storageKey: string,
  defaultOrder: readonly T[],
  longPressMs = 340
) {
  const defaultOrderKey = defaultOrder.join('|');

  const [sectionOrder, setSectionOrder] = useState<T[]>(() => {
    const cloudOrder = getAppSettings().sectionOrders?.[storageKey];
    if (Array.isArray(cloudOrder) && cloudOrder.length > 0) {
      return normalizeSectionOrder(cloudOrder, defaultOrder);
    }
    if (typeof window === 'undefined') return [...defaultOrder];
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        return normalizeSectionOrder(JSON.parse(saved), defaultOrder);
      }
    } catch {
      // ignore storage errors
    }
    return [...defaultOrder];
  });

  // Sync newly added default sections cleanly if defaultOrder grows dynamically (e.g. rooms)
  useEffect(() => {
    setSectionOrder((prev) => {
      const normalized = normalizeSectionOrder(prev, defaultOrder);
      if (
        normalized.length === prev.length &&
        normalized.every((v, idx) => v === prev[idx])
      ) {
        return prev;
      }
      return normalized;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultOrderKey]);

  const sectionOrderRef = useRef<T[]>(sectionOrder);
  sectionOrderRef.current = sectionOrder;

  // Live sync whenever account cloud settings change sectionOrders
  useEffect(() => {
    return subscribeAppSettings((nextSettings) => {
      const cloudOrder = nextSettings.sectionOrders?.[storageKey];
      if (!Array.isArray(cloudOrder) || cloudOrder.length === 0) return;
      const normalized = normalizeSectionOrder(cloudOrder, defaultOrder);
      const current = sectionOrderRef.current;
      if (
        normalized.length === current.length &&
        normalized.every((v, idx) => v === current[idx])
      ) {
        return;
      }
      sectionOrderRef.current = normalized;
      setSectionOrder(normalized);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(normalized));
      } catch {
        // ignore storage errors
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey, defaultOrderKey]);

  const visibleIdsRef = useRef<T[]>([...sectionOrder]);
  const sectionRefs = useRef<Partial<Record<T, HTMLElement | null>>>({});
  const dragSlotRefs = useRef<Partial<Record<T, HTMLDivElement | null>>>({});
  const dragInitialIndexRef = useRef<number>(0);
  const dragSlotPitchRef = useRef<number>(72);
  const suppressClickRef = useRef(false);

  const pressTimerRef = useRef<number | null>(null);
  const pressStartRef = useRef<{
    sectionId: T;
    startX: number;
    startY: number;
  } | null>(null);

  const [dragState, setDragState] = useState<ReorderableDragState<T> | null>(null);

  const persistOrder = useCallback(
    (next: T[]) => {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      const existingOrders = getAppSettings().sectionOrders || {};
      const prevForKey = existingOrders[storageKey];
      const sameAsCloud =
        Array.isArray(prevForKey) &&
        prevForKey.length === next.length &&
        prevForKey.every((v, idx) => v === next[idx]);
      if (!sameAsCloud) {
        updateAppSettings({
          sectionOrders: {
            ...existingOrders,
            [storageKey]: [...next],
          },
        });
      }
    },
    [storageKey]
  );

  const clearPendingHold = useCallback(() => {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
    pressStartRef.current = null;
  }, []);

  const activateDragForSection = useCallback(
    (sectionId: T, clientY: number, visibleIds?: readonly T[]) => {
      const visNow = visibleIds ? [...visibleIds] : visibleIdsRef.current;
      if (visNow.length < 2) return;
      const startIdx = visNow.indexOf(sectionId);
      if (startIdx === -1) return;
      visibleIdsRef.current = visNow;
      dragInitialIndexRef.current = startIdx;
      dragSlotPitchRef.current = 72;
      suppressClickRef.current = true;
      setDragState({
        sectionId,
        startY: clientY,
        currentY: clientY,
      });
      triggerHaptic('longPress');
    },
    []
  );

  useEffect(() => {
    const cancelHoldIfMoved = (clientX: number, clientY: number) => {
      const p = pressStartRef.current;
      if (!p) return;
      if (Math.hypot(clientX - p.startX, clientY - p.startY) > 10) {
        clearPendingHold();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      cancelHoldIfMoved(e.clientX, e.clientY);
    };
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) cancelHoldIfMoved(t.clientX, t.clientY);
    };
    const onEnd = () => {
      clearPendingHold();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('pointerup', onEnd, { passive: true });
    window.addEventListener('pointercancel', onEnd, { passive: true });
    window.addEventListener('touchend', onEnd, { passive: true });
    window.addEventListener('touchcancel', onEnd, { passive: true });

    return () => {
      clearPendingHold();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onEnd);
    };
  }, [clearPendingHold]);

  useEffect(() => {
    const activeDragId = dragState?.sectionId;
    if (!activeDragId) return;

    const vis = visibleIdsRef.current;
    if (vis.length >= 2) {
      const firstEl = dragSlotRefs.current[vis[0]];
      const lastEl = dragSlotRefs.current[vis[vis.length - 1]];
      if (firstEl && lastEl) {
        const firstRect = firstEl.getBoundingClientRect();
        const lastRect = lastEl.getBoundingClientRect();
        const measuredPitch =
          (lastRect.top + lastRect.height / 2 - (firstRect.top + firstRect.height / 2)) /
          (vis.length - 1);
        if (Number.isFinite(measuredPitch) && measuredPitch > 40) {
          dragSlotPitchRef.current = measuredPitch;
        }
      }
    }

    const startY = dragState.startY;

    const handleMoveY = (clientY: number) => {
      setDragState((prev) => (prev ? { ...prev, currentY: clientY } : null));
      const pitch = dragSlotPitchRef.current || 72;

      for (let step = 0; step < 3; step++) {
        const visNow = visibleIdsRef.current;
        const curIdx = visNow.indexOf(activeDragId);
        if (curIdx === -1) break;
        const offset = clientY - startY - (curIdx - dragInitialIndexRef.current) * pitch;

        if (offset < -pitch * 0.56 && curIdx > 0) {
          const { nextOrder, nextVisible } = swapVisibleSectionsInOrder(
            sectionOrderRef.current,
            visNow,
            curIdx,
            curIdx - 1
          );
          sectionOrderRef.current = nextOrder;
          visibleIdsRef.current = nextVisible;
          setSectionOrder(nextOrder);
          persistOrder(nextOrder);
          triggerHaptic('selection');
        } else if (offset > pitch * 0.56 && curIdx < visNow.length - 1) {
          const { nextOrder, nextVisible } = swapVisibleSectionsInOrder(
            sectionOrderRef.current,
            visNow,
            curIdx,
            curIdx + 1
          );
          sectionOrderRef.current = nextOrder;
          visibleIdsRef.current = nextVisible;
          setSectionOrder(nextOrder);
          persistOrder(nextOrder);
          triggerHaptic('selection');
        } else {
          break;
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      handleMoveY(e.clientY);
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
      const t = e.touches[0];
      if (t) handleMoveY(t.clientY);
    };

    const finishDrag = () => {
      persistOrder(sectionOrderRef.current);
      setDragState(null);
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 150);
      window.requestAnimationFrame(() => {
        const target = sectionRefs.current[activeDragId];
        if (!target) return;
        const rect = target.getBoundingClientRect();
        if (rect.top < 56 || rect.top > window.innerHeight - 80) {
          target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    window.addEventListener('touchend', finishDrag);
    window.addEventListener('touchcancel', finishDrag);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
      window.removeEventListener('touchend', finishDrag);
      window.removeEventListener('touchcancel', finishDrag);
    };
  }, [dragState?.sectionId, dragState?.startY, persistOrder]);

  const setVisibleIds = useCallback((ids: readonly T[]) => {
    visibleIdsRef.current = [...ids];
  }, []);

  const getSectionRef = useCallback((id: T) => {
    return (el: HTMLElement | null) => {
      sectionRefs.current[id] = el;
    };
  }, []);

  const getDragSlotRef = useCallback((id: T) => {
    return (el: HTMLDivElement | null) => {
      dragSlotRefs.current[id] = el;
    };
  }, []);

  const isInteractiveChild = (target: EventTarget | null): boolean => {
    const el = target as HTMLElement | null;
    if (!el) return false;
    return Boolean(
      el.closest(
        'button, a, input, select, textarea, label, [role="button"], [role="switch"], [data-no-section-drag="true"]'
      )
    );
  };

  /**
   * Attach to a section header bar for 340ms long-press drag reorder (on both mouse & touch).
   * Interactive buttons/inputs inside the header are ignored unless marked with data-section-grip="true".
   */
  const getHeaderHoldProps = useCallback(
    (sectionId: T, visibleIds?: readonly T[]) => ({
      onPointerDown: (e: React.PointerEvent) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const target = e.target as HTMLElement | null;
        const isExplicitGrip = Boolean(target?.closest('[data-section-grip="true"]'));
        if (!isExplicitGrip && isInteractiveChild(target)) return;

        const visNow = visibleIds ? [...visibleIds] : visibleIdsRef.current;
        if (visNow.length < 2) return;

        // If user grabs the dedicated grip icon, start immediately with zero delay
        if (isExplicitGrip) {
          e.preventDefault();
          activateDragForSection(sectionId, e.clientY, visNow);
          return;
        }

        clearPendingHold();
        const startX = e.clientX;
        const startY = e.clientY;
        pressStartRef.current = { sectionId, startX, startY };
        pressTimerRef.current = window.setTimeout(() => {
          pressTimerRef.current = null;
          pressStartRef.current = null;
          activateDragForSection(sectionId, startY, visNow);
        }, longPressMs);
      },
      onClickCapture: (e: React.MouseEvent) => {
        if (suppressClickRef.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
      onContextMenu: (e: React.MouseEvent) => {
        if (dragState || pressStartRef.current) {
          e.preventDefault();
        }
      },
    }),
    [activateDragForSection, clearPendingHold, dragState, longPressMs]
  );

  const resetOrder = useCallback(() => {
    const fresh = [...defaultOrder];
    sectionOrderRef.current = fresh;
    setSectionOrder(fresh);
    persistOrder(fresh);
  }, [defaultOrder, persistOrder]);

  const moveSection = useCallback(
    (sectionId: T, delta: -1 | 1, visibleIds?: readonly T[]) => {
      const vis = visibleIds ? [...visibleIds] : visibleIdsRef.current;
      const curIdx = vis.indexOf(sectionId);
      if (curIdx === -1) return;
      const targetIdx = curIdx + delta;
      if (targetIdx < 0 || targetIdx >= vis.length) return;
      const { nextOrder, nextVisible } = swapVisibleSectionsInOrder(
        sectionOrderRef.current,
        vis,
        curIdx,
        targetIdx
      );
      sectionOrderRef.current = nextOrder;
      visibleIdsRef.current = nextVisible;
      setSectionOrder(nextOrder);
      persistOrder(nextOrder);
      triggerHaptic('selection');
    },
    [persistOrder]
  );

  const slotPitch = useMemo(() => dragSlotPitchRef.current || 72, [dragState?.sectionId]);

  return {
    sectionOrder,
    dragState,
    dragInitialIndexRef,
    dragSlotPitch: slotPitch,
    setVisibleIds,
    getSectionRef,
    getDragSlotRef,
    getHeaderHoldProps,
    activateDragForSection,
    resetOrder,
    moveSection,
    suppressClickRef,
  };
}
