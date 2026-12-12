import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { triggerHaptic } from '../utils/haptics';
import {
  acquireOverlayScrollLock,
  attachOverlayTouchScrollContainment,
  attachOverlayVisualViewportSync,
  scheduleResetLockedMobileViewportScroll,
} from '../utils/mobileKeyboardScroll';

export type SwipeMobileBreakpoint = 'sm' | 'md' | 'always';

export interface AttachSwipeDownOptions {
  onDismiss: () => void;
  mobileBreakpoint?: SwipeMobileBreakpoint;
  isDisabled?: () => boolean;
  /** Maximum distance from top edge of sheet (px) where swipe-down can start (default 76px). */
  topZonePx?: number;
  /** Optional distance from bottom edge of sheet (px) where swipe-down can also start (default 0px). */
  bottomZonePx?: number;
}

/**
 * Attaches native iOS-style swipe-down-to-dismiss touch physics (120fps direct transform,
 * velocity flick, backdrop fade, and haptic detent) ONLY when the gesture starts from the
 * top handle/header zone (or optional bottom/explicit handle zone) of the sheet, preserving
 * natural scrolling in the sheet body.
 */
export function attachSwipeDownDismiss(
  sheetEl: HTMLElement,
  backdropEl: HTMLElement | null,
  options: AttachSwipeDownOptions
): () => void {
  const {
    mobileBreakpoint = 'always',
    isDisabled,
    topZonePx = 76,
    bottomZonePx = 0,
  } = options;

  let gestureAllowed = false;
  let dragLocked = false;
  let isClosing = false;
  let startY = 0;
  let startX = 0;
  let startTime = 0;
  let lastOffset = 0;
  let snapResetTimer: number | null = null;
  let closeTimer: number | null = null;
  let startInputEl: HTMLInputElement | null = null;
  let wasStartInputFocused = false;

  const isMobileBottomSheet = () => {
    if (mobileBreakpoint === 'sm') return window.innerWidth < 640;
    if (mobileBreakpoint === 'md') return window.innerWidth < 768;
    return true;
  };

  const hasAllowSwipeOverride = (target: EventTarget | null): boolean => {
    let el = target as HTMLElement | null;
    while (el && el !== sheetEl) {
      if (el.dataset.allowSheetSwipe === 'true') return true;
      if (el.dataset.noSheetSwipe === 'true') return false;
      el = el.parentElement;
    }
    return false;
  };

  const isStartedInTopZone = (target: EventTarget | null, clientY: number): boolean => {
    const allowSwipe = hasAllowSwipeOverride(target);
    let el = target as HTMLElement | null;
    let explicitHandle = false;
    while (el && el !== sheetEl) {
      if (
        el.tagName === 'TEXTAREA' ||
        el.tagName === 'SELECT' ||
        el.tagName === 'OPTION' ||
        (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'range')
      ) {
        return false;
      }
      if (el.tagName === 'INPUT' && !allowSwipe) {
        return false;
      }
      if (el.dataset.noSheetSwipe === 'true' && !allowSwipe) {
        return false;
      }
      if (el.dataset.sheetDragHandle === 'true') {
        explicitHandle = true;
      }
      el = el.parentElement;
    }
    if (explicitHandle) return true;
    const sheetRect = sheetEl.getBoundingClientRect();
    const inTopZone = clientY - sheetRect.top <= topZonePx;
    const inBottomZone =
      bottomZonePx > 0 && sheetRect.bottom - clientY <= bottomZonePx;
    return inTopZone || inBottomZone;
  };

  const hasScrolledAncestor = (target: EventTarget | null): boolean => {
    const allowSwipe = hasAllowSwipeOverride(target);
    let el = target as HTMLElement | null;
    while (el && el !== sheetEl) {
      if (
        el.tagName === 'SELECT' ||
        (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'range') ||
        (el.dataset.noSheetSwipe === 'true' && !allowSwipe)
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

    const touchY = e.touches[0].clientY;
    if (!isStartedInTopZone(e.target, touchY) || hasScrolledAncestor(e.target)) {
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
    startY = touchY;
    startX = e.touches[0].clientX;
    startTime = Date.now();
    lastOffset = 0;
    const targetEl = e.target as HTMLElement | null;
    startInputEl = targetEl ? (targetEl.closest('input') as HTMLInputElement | null) : null;
    wasStartInputFocused = Boolean(startInputEl && document.activeElement === startInputEl);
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
      if (!wasStartInputFocused && startInputEl && document.activeElement === startInputEl) {
        startInputEl.blur();
      }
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
      startInputEl = null;
      wasStartInputFocused = false;
      return;
    }
    dragLocked = false;

    const elapsed = Math.max(1, Date.now() - startTime);
    const velocity = lastOffset / elapsed;
    const dismissThreshold = Math.max(
      145,
      Math.min(220, Math.round(sheetEl.offsetHeight * 0.32))
    );
    const shouldClose =
      !isDisabled?.() &&
      (lastOffset > dismissThreshold || (lastOffset > 96 && velocity > 0.58));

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
      if (!wasStartInputFocused && startInputEl && document.activeElement === startInputEl) {
        startInputEl.blur();
      }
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
    startInputEl = null;
    wasStartInputFocused = false;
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
  /** Optional custom top swipe-down zone height (px, default 76px). */
  topZonePx?: number;
  /** Optional bottom swipe-down zone height (px, default 0px). */
  bottomZonePx?: number;
  /** Whether to resize/offset the sheet when a soft keyboard is open (disable for non-input picker sheets). */
  trackKeyboardViewport?: boolean;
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
  topZonePx = 76,
  bottomZonePx = 0,
  trackKeyboardViewport = true,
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

  useEffect(() => {
    const sheetEl = sheetRef.current;
    const backdropEl = backdropRef.current;
    if (!sheetEl) return;

    return attachSwipeDownDismiss(sheetEl, backdropEl, {
      mobileBreakpoint,
      topZonePx,
      bottomZonePx,
      isDisabled: () => disabledRef.current,
      onDismiss: () => onDismissRef.current(),
    });
  }, [mobileBreakpoint, topZonePx, bottomZonePx]);

  // Keep bottom sheets cleanly above virtual/soft keyboards on mobile browsers (iOS Safari / Android Chrome)
  useEffect(() => {
    const backdropEl = backdropRef.current;
    const sheetEl = sheetRef.current;
    if (!backdropEl || !sheetEl || typeof window === 'undefined') return;
    if (!trackKeyboardViewport) {
      backdropEl.style.top = '';
      backdropEl.style.height = '';
      backdropEl.style.bottom = '';
      sheetEl.style.maxHeight = '';
      sheetEl.style.paddingBottom = '';
      scheduleResetLockedMobileViewportScroll();
      return;
    }

    return attachOverlayVisualViewportSync(backdropEl, sheetEl, {
      mobileBreakpoint,
      expandWhenKeyboardOpen: true,
    });
  }, [mobileBreakpoint, trackKeyboardViewport]);

  useEffect(() => {
    const backdropEl = backdropRef.current;
    const releaseLock = acquireOverlayScrollLock();
    const detachTouch = backdropEl
      ? attachOverlayTouchScrollContainment(backdropEl)
      : undefined;
    return () => {
      detachTouch?.();
      releaseLock();
    };
  }, []);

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
