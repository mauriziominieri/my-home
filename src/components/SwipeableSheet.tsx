import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { triggerHaptic } from '../utils/haptics';

export type SwipeMobileBreakpoint = 'sm' | 'md' | 'always';

export interface AttachSwipeDownOptions {
  onDismiss: () => void;
  mobileBreakpoint?: SwipeMobileBreakpoint;
  isDisabled?: () => boolean;
}

/**
 * Attaches native iOS-style swipe-down-to-dismiss touch physics (120fps direct transform,
 * velocity flick, backdrop fade, and haptic detent) to an arbitrary bottom-sheet DOM node
 * while preserving natural vertical scrolling inside any nested scrollable containers.
 */
export function attachSwipeDownDismiss(
  sheetEl: HTMLElement,
  backdropEl: HTMLElement | null,
  options: AttachSwipeDownOptions
): () => void {
  const { mobileBreakpoint = 'always', isDisabled } = options;

  let gestureAllowed = false;
  let dragLocked = false;
  let isClosing = false;
  let startY = 0;
  let startX = 0;
  let startTime = 0;
  let lastOffset = 0;
  let snapResetTimer: number | null = null;
  let closeTimer: number | null = null;

  const isMobileBottomSheet = () => {
    if (mobileBreakpoint === 'sm') return window.innerWidth < 640;
    if (mobileBreakpoint === 'md') return window.innerWidth < 768;
    return true;
  };

  const hasScrolledAncestor = (target: EventTarget | null): boolean => {
    let el = target as HTMLElement | null;
    while (el && el !== sheetEl) {
      if (
        el.tagName === 'SELECT' ||
        (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'range') ||
        el.dataset.noSheetSwipe === 'true'
      ) {
        return true;
      }
      if (el.tagName === 'TEXTAREA') {
        if (el.scrollHeight > el.clientHeight + 2 && el.scrollTop > 2) {
          return true;
        }
      }
      const style = window.getComputedStyle(el);
      const overflowY = style.overflowY;
      const isScrollable =
        (overflowY === 'auto' || overflowY === 'scroll') &&
        el.scrollHeight > el.clientHeight + 2;
      if (isScrollable && el.scrollTop > 2) {
        return true;
      }
      el = el.parentElement;
    }
    return false;
  };

  const clearInlineTransforms = () => {
    sheetEl.style.transition = '';
    sheetEl.style.transform = '';
    sheetEl.style.willChange = '';
    if (backdropEl) {
      backdropEl.style.transition = '';
      backdropEl.style.opacity = '';
    }
  };

  const onTouchStart = (e: TouchEvent) => {
    if (
      e.touches.length !== 1 ||
      isDisabled?.() ||
      isClosing ||
      !isMobileBottomSheet()
    ) {
      gestureAllowed = false;
      dragLocked = false;
      return;
    }

    if (hasScrolledAncestor(e.target)) {
      gestureAllowed = false;
      dragLocked = false;
      return;
    }

    if (snapResetTimer !== null) {
      window.clearTimeout(snapResetTimer);
      snapResetTimer = null;
    }

    gestureAllowed = true;
    dragLocked = false;
    startY = e.touches[0].clientY;
    startX = e.touches[0].clientX;
    startTime = Date.now();
    lastOffset = 0;
  };

  const onTouchMove = (e: TouchEvent) => {
    if (
      !gestureAllowed ||
      isDisabled?.() ||
      isClosing ||
      e.touches.length !== 1
    ) {
      return;
    }

    const dx = e.touches[0].clientX - startX;
    const dy = e.touches[0].clientY - startY;

    if (!dragLocked) {
      if (Math.abs(dy) < 7 && Math.abs(dx) < 7) {
        return;
      }
      if (Math.abs(dx) > Math.abs(dy) || dy <= 0 || hasScrolledAncestor(e.target)) {
        gestureAllowed = false;
        dragLocked = false;
        return;
      }
      // Also check if sheetEl itself is scrollable and scrolled down
      const sheetStyle = window.getComputedStyle(sheetEl);
      if (
        (sheetStyle.overflowY === 'auto' || sheetStyle.overflowY === 'scroll') &&
        sheetEl.scrollHeight > sheetEl.clientHeight + 2 &&
        sheetEl.scrollTop > 2
      ) {
        gestureAllowed = false;
        dragLocked = false;
        return;
      }
      dragLocked = true;
      sheetEl.style.animation = 'none';
      sheetEl.style.willChange = 'transform';
    }

    if (e.cancelable) {
      e.preventDefault();
    }

    const offset = Math.max(0, dy);
    lastOffset = offset;
    sheetEl.style.transition = 'none';
    sheetEl.style.transform = `translate3d(0, ${offset}px, 0)`;

    if (backdropEl) {
      const sheetHeight = Math.max(220, sheetEl.offsetHeight * 0.65);
      const ratio = Math.min(1, offset / sheetHeight);
      backdropEl.style.transition = 'none';
      backdropEl.style.opacity = String(Math.max(0.15, 1 - ratio * 0.78));
    }
  };

  const finishTouch = () => {
    if (!gestureAllowed) return;
    gestureAllowed = false;

    if (!dragLocked) {
      lastOffset = 0;
      return;
    }
    dragLocked = false;

    const elapsed = Math.max(1, Date.now() - startTime);
    const velocity = lastOffset / elapsed;
    const dismissThreshold = Math.min(
      110,
      Math.max(56, sheetEl.offsetHeight * 0.24)
    );
    const shouldClose =
      !isDisabled?.() &&
      (lastOffset > dismissThreshold || (lastOffset > 22 && velocity > 0.35));

    if (shouldClose) {
      isClosing = true;
      triggerHaptic('selection');
      const active = document.activeElement as HTMLElement | null;
      if (active && typeof active.blur === 'function') {
        active.blur();
      }
      sheetEl.style.transition = 'transform 185ms cubic-bezier(0.32, 0.72, 0, 1)';
      sheetEl.style.transform = 'translate3d(0, 100%, 0)';
      if (backdropEl) {
        backdropEl.style.transition = 'opacity 185ms ease-out';
        backdropEl.style.opacity = '0';
      }
      closeTimer = window.setTimeout(() => {
        options.onDismiss();
      }, 175);
    } else {
      sheetEl.style.transition = 'transform 225ms cubic-bezier(0.22, 1, 0.36, 1)';
      sheetEl.style.transform = 'translate3d(0, 0, 0)';
      if (backdropEl) {
        backdropEl.style.transition = 'opacity 200ms ease-out';
        backdropEl.style.opacity = '';
      }
      snapResetTimer = window.setTimeout(() => {
        clearInlineTransforms();
        snapResetTimer = null;
      }, 235);
    }

    lastOffset = 0;
  };

  sheetEl.addEventListener('touchstart', onTouchStart, { passive: true });
  sheetEl.addEventListener('touchmove', onTouchMove, { passive: false });
  sheetEl.addEventListener('touchend', finishTouch, { passive: true });
  sheetEl.addEventListener('touchcancel', finishTouch, { passive: true });

  return () => {
    sheetEl.removeEventListener('touchstart', onTouchStart);
    sheetEl.removeEventListener('touchmove', onTouchMove);
    sheetEl.removeEventListener('touchend', finishTouch);
    sheetEl.removeEventListener('touchcancel', finishTouch);
    if (snapResetTimer !== null) {
      window.clearTimeout(snapResetTimer);
    }
    if (closeTimer !== null) {
      window.clearTimeout(closeTimer);
    }
    clearInlineTransforms();
  };
}

export interface SwipeableSheetProps {
  onDismiss: () => void;
  disabled?: boolean;
  /** Viewport threshold where sheet behaves as a bottom sheet ('sm' <640px, 'md' <768px, 'always' all sizes). */
  mobileBreakpoint?: SwipeMobileBreakpoint;
  /** Render into document.body using createPortal. */
  portal?: boolean;
  backdropClassName: string;
  sheetClassName: string;
  asForm?: boolean;
  onSubmit?: React.FormEventHandler<HTMLFormElement>;
  role?: string;
  ariaModal?: boolean;
  ariaLabel?: string;
  children: React.ReactNode;
}

/**
 * Wraps any bottom sheet modal/picker with native iOS-style swipe-down-to-dismiss
 * physics while preserving inner scroll containers.
 */
export const SwipeableSheet: React.FC<SwipeableSheetProps> = ({
  onDismiss,
  disabled = false,
  mobileBreakpoint = 'always',
  portal = false,
  backdropClassName,
  sheetClassName,
  asForm = false,
  onSubmit,
  role = 'dialog',
  ariaModal = true,
  ariaLabel,
  children,
}) => {
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement & HTMLFormElement>(null);
  const onDismissRef = useRef(onDismiss);
  const disabledRef = useRef(disabled);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    disabledRef.current = disabled;
  }, [disabled]);

  const isMobileSheetWidth = () => {
    if (typeof window === 'undefined') return false;
    if (mobileBreakpoint === 'sm') return window.innerWidth < 640;
    if (mobileBreakpoint === 'md') return window.innerWidth < 768;
    return true;
  };

  useEffect(() => {
    const sheetEl = sheetRef.current;
    const backdropEl = backdropRef.current;
    if (!sheetEl) return;

    return attachSwipeDownDismiss(sheetEl, backdropEl, {
      mobileBreakpoint,
      isDisabled: () => disabledRef.current,
      onDismiss: () => onDismissRef.current(),
    });
  }, [mobileBreakpoint]);

  // Keep bottom sheets cleanly above virtual/soft keyboards on mobile browsers (iOS Safari / Android Chrome)
  useEffect(() => {
    const backdropEl = backdropRef.current;
    const sheetEl = sheetRef.current;
    if (!backdropEl || !sheetEl || typeof window === 'undefined') return;

    let rafId: number | null = null;
    const syncVisualViewport = () => {
      rafId = null;
      const vv = window.visualViewport;
      if (!isMobileSheetWidth()) {
        backdropEl.style.top = '';
        backdropEl.style.height = '';
        backdropEl.style.bottom = '';
        sheetEl.style.maxHeight = '';
        return;
      }

      if (vv) {
        const vvTop = Math.max(0, Math.round(vv.offsetTop));
        const vvHeight = Math.max(240, Math.round(vv.height));
        backdropEl.style.top = `${vvTop}px`;
        backdropEl.style.height = `${vvHeight}px`;
        backdropEl.style.bottom = 'auto';
        sheetEl.style.maxHeight = `${Math.max(220, Math.round(vvHeight * 0.94))}px`;
      } else {
        backdropEl.style.top = '';
        backdropEl.style.height = '';
        backdropEl.style.bottom = '';
        sheetEl.style.maxHeight = '';
      }
    };

    const scheduleSync = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(syncVisualViewport);
    };

    syncVisualViewport();
    const vv = window.visualViewport;
    vv?.addEventListener('resize', scheduleSync);
    vv?.addEventListener('scroll', scheduleSync);
    window.addEventListener('resize', scheduleSync);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      vv?.removeEventListener('resize', scheduleSync);
      vv?.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('resize', scheduleSync);
      backdropEl.style.top = '';
      backdropEl.style.height = '';
      backdropEl.style.bottom = '';
      sheetEl.style.maxHeight = '';
    };
  }, [mobileBreakpoint]);

  const handleBackdropClick = () => {
    if (disabled) return;
    onDismiss();
  };

  const node = (
    <div
      ref={backdropRef}
      className={`${backdropClassName} safe-sheet-backdrop`}
      onClick={handleBackdropClick}
      role={role}
      aria-modal={ariaModal}
      aria-label={ariaLabel}
    >
      {asForm ? (
        <form
          ref={sheetRef as React.RefObject<HTMLFormElement>}
          onSubmit={onSubmit}
          onClick={(e) => e.stopPropagation()}
          className={sheetClassName}
        >
          {children}
        </form>
      ) : (
        <div
          ref={sheetRef as React.RefObject<HTMLDivElement>}
          onClick={(e) => e.stopPropagation()}
          className={sheetClassName}
        >
          {children}
        </div>
      )}
    </div>
  );

  if (portal && typeof document !== 'undefined') {
    return createPortal(node, document.body);
  }
  return node;
};
