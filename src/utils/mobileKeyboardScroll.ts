export interface OverlayVisualViewportOptions {
  mobileBreakpoint?: 'sm' | 'md' | 'always';
  /** Apply when virtual keyboard shrinks visualViewport even above breakpoint (e.g. phone landscape). */
  expandWhenKeyboardOpen?: boolean;
  /** Optional callback triggered when the virtual keyboard state toggles while overlay is active. */
  onKeyboardStateChange?: (kbOpen: boolean) => void;
}

const NON_KEYBOARD_INPUT_TYPES = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'hidden',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
]);

let activeRafId: number | null = null;
let currentTargetEl: HTMLElement | null = null;
let lastObservedKbHeight = 0;
let resetScrollTimers: number[] = [];

function clearScheduledScrolls(): void {
  if (activeRafId !== null && typeof window !== 'undefined') {
    window.cancelAnimationFrame(activeRafId);
    activeRafId = null;
  }
}

function clearResetScrollTimers(): void {
  if (resetScrollTimers.length > 0 && typeof window !== 'undefined') {
    for (const id of resetScrollTimers) {
      window.clearTimeout(id);
    }
    resetScrollTimers = [];
  }
}

let overlayScrollLockCount = 0;
let savedLockedMainEl: HTMLElement | null = null;
let savedLockedMainScrollTop = 0;

/**
 * Ref-counted background scroll lock while a modal / bottom sheet is open so iOS Safari
 * cannot scroll `<main>` or `document` underneath when swiping on the sheet.
 */
export function acquireOverlayScrollLock(): () => void {
  if (typeof document === 'undefined') return () => {};
  if (overlayScrollLockCount === 0) {
    const lockedMain = document.querySelector<HTMLElement>('[data-mobile-locked-shell="true"] main');
    savedLockedMainEl = lockedMain;
    savedLockedMainScrollTop = lockedMain ? lockedMain.scrollTop : 0;
    document.documentElement.dataset.overlayScrollLock = 'true';
  }
  overlayScrollLockCount += 1;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    overlayScrollLockCount = Math.max(0, overlayScrollLockCount - 1);
    if (overlayScrollLockCount === 0) {
      delete document.documentElement.dataset.overlayScrollLock;
      if (savedLockedMainEl && savedLockedMainEl.isConnected) {
        if (Math.abs(savedLockedMainEl.scrollTop - savedLockedMainScrollTop) > 1) {
          savedLockedMainEl.scrollTop = savedLockedMainScrollTop;
        }
      }
      savedLockedMainEl = null;
    }
  };
}

/**
 * Prevents iOS Safari touch-scroll chaining from fixed sheets/modals onto the background page
 * when touching non-scrollable areas or hitting the top/bottom scroll boundary inside the sheet.
 */
export function attachOverlayTouchScrollContainment(overlayEl: HTMLElement): () => void {
  if (typeof window === 'undefined') return () => {};

  let startX = 0;
  let startY = 0;

  const findScrollableInOverlay = (
    target: EventTarget | null,
    isHorizontalIntent: boolean
  ): { el: HTMLElement | null; allowDirectNative: boolean } => {
    let cur = target as HTMLElement | null;
    while (cur && cur !== overlayEl) {
      if (
        (cur.tagName === 'INPUT' && (cur as HTMLInputElement).type === 'range') ||
        cur.tagName === 'SELECT'
      ) {
        return { el: null, allowDirectNative: true };
      }
      const style = window.getComputedStyle(cur);
      if (isHorizontalIntent) {
        const ox = style.overflowX;
        if ((ox === 'auto' || ox === 'scroll') && cur.scrollWidth > cur.clientWidth + 1) {
          return { el: cur, allowDirectNative: true };
        }
      }
      const oy = style.overflowY;
      const canScrollY =
        (oy === 'auto' || oy === 'scroll' || oy === 'overlay' || cur.tagName === 'TEXTAREA') &&
        cur.scrollHeight > cur.clientHeight + 1;
      if (canScrollY) {
        return { el: cur, allowDirectNative: false };
      }
      cur = cur.parentElement;
    }
    return { el: null, allowDirectNative: false };
  };

  const onTouchStart = (e: TouchEvent) => {
    if (e.touches.length !== 1) return;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
  };

  const onTouchMove = (e: TouchEvent) => {
    if (e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - startX;
    const dy = e.touches[0].clientY - startY;
    if (Math.abs(dx) < 4 && Math.abs(dy) < 4) return;

    const isHorizontalIntent = Math.abs(dx) > Math.abs(dy);
    const { el, allowDirectNative } = findScrollableInOverlay(e.target, isHorizontalIntent);
    if (allowDirectNative) return;

    if (!el) {
      if (e.cancelable) {
        e.preventDefault();
      }
      return;
    }

    if (isHorizontalIntent) return;

    const atTop = el.scrollTop <= 0;
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
    if ((dy > 0 && atTop) || (dy < 0 && atBottom)) {
      if (e.cancelable) {
        e.preventDefault();
      }
    }
  };

  overlayEl.addEventListener('touchstart', onTouchStart, { passive: true });
  overlayEl.addEventListener('touchmove', onTouchMove, { passive: false });
  return () => {
    overlayEl.removeEventListener('touchstart', onTouchStart);
    overlayEl.removeEventListener('touchmove', onTouchMove);
  };
}

export function isLockedMobileShellActive(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (window.innerWidth >= 768) return false;
  return Boolean(document.querySelector('[data-mobile-locked-shell="true"]'));
}

export function resetLockedMobileViewportScroll(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (!isLockedMobileShellActive()) return;
  const vvOffsetTop = window.visualViewport ? window.visualViewport.offsetTop : 0;
  if (window.scrollY !== 0 || window.scrollX !== 0 || vvOffsetTop !== 0) {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }
  if (document.documentElement.scrollTop !== 0) {
    document.documentElement.scrollTop = 0;
  }
  if (document.body && document.body.scrollTop !== 0) {
    document.body.scrollTop = 0;
  }
}

export function scheduleResetLockedMobileViewportScroll(): void {
  if (typeof window === 'undefined') return;
  clearResetScrollTimers();
  resetLockedMobileViewportScroll();
  if (!isLockedMobileShellActive()) return;
  // iOS Safari completes soft-keyboard dismissal animation ~250-320ms after blur/unmount
  resetScrollTimers = [40, 140, 280, 420].map((ms) =>
    window.setTimeout(() => {
      resetLockedMobileViewportScroll();
    }, ms)
  );
}

function getPredictedKeyboardHeight(): number {
  if (typeof window === 'undefined') return 300;
  if (lastObservedKbHeight > 120 && lastObservedKbHeight < window.innerHeight * 0.72) {
    return lastObservedKbHeight;
  }
  return Math.min(360, Math.max(265, Math.round(window.innerHeight * 0.43)));
}

export function isEditableKeyboardControl(
  node: EventTarget | Element | null
): node is HTMLElement {
  if (!node || typeof HTMLElement === 'undefined') return false;
  if (!(node instanceof HTMLElement)) return false;
  if (node.closest('[data-no-kb-scroll="true"]')) return false;

  if (node.tagName === 'TEXTAREA') {
    const ta = node as HTMLTextAreaElement;
    return !ta.disabled && !ta.readOnly;
  }
  if (node.tagName === 'INPUT') {
    const inp = node as HTMLInputElement;
    if (inp.disabled || inp.readOnly) return false;
    const type = (inp.type || 'text').toLowerCase();
    return !NON_KEYBOARD_INPUT_TYPES.has(type);
  }
  if (node.isContentEditable) {
    return true;
  }
  return false;
}

export function isMobileKeyboardEnvironment(): boolean {
  if (typeof window === 'undefined') return false;
  const vv = window.visualViewport;
  const keyboardVisiblyOpen = Boolean(vv && vv.height < window.innerHeight - 90);
  const narrowViewport = window.innerWidth < 1024;
  const coarsePointer = Boolean(
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
  );
  return keyboardVisiblyOpen || narrowViewport || coarsePointer;
}

function getStickyHeaderObstructionBottom(vvTop: number, vvHeight: number): number {
  if (typeof document === 'undefined') return 0;
  const headers = document.querySelectorAll<HTMLElement>('header.sticky, header[data-sticky-header="true"]');
  let maxBottom = 0;
  const cap = vvTop + vvHeight * 0.32;
  for (const h of headers) {
    const rect = h.getBoundingClientRect();
    if (rect.height <= 0 || rect.width <= 0) continue;
    if (rect.top <= vvTop + 12 && rect.bottom > vvTop && rect.bottom <= cap) {
      if (rect.bottom > maxBottom) {
        maxBottom = rect.bottom;
      }
    }
  }
  return maxBottom;
}

function isElementInsideFixedOverlay(el: HTMLElement): boolean {
  let cur: HTMLElement | null = el;
  while (cur && cur !== document.documentElement) {
    if (window.getComputedStyle(cur).position === 'fixed') {
      return true;
    }
    cur = cur.parentElement;
  }
  return false;
}

function findScrollableAncestors(el: HTMLElement): HTMLElement[] {
  const result: HTMLElement[] = [];
  let hitFixedBoundary = false;
  let cur: HTMLElement | null = el.parentElement;

  while (cur && cur !== document.documentElement) {
    const style = window.getComputedStyle(cur);
    const overflowY = style.overflowY;
    const isScrollableY =
      (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') &&
      cur.scrollHeight > cur.clientHeight + 2;

    if (isScrollableY) {
      result.push(cur);
    }

    if (style.position === 'fixed') {
      hitFixedBoundary = true;
      break;
    }

    cur = cur.parentElement;
  }

  if (!hitFixedBoundary) {
    const rootScroller =
      (document.scrollingElement as HTMLElement | null) || document.documentElement;
    if (rootScroller && rootScroller.scrollHeight > rootScroller.clientHeight + 2) {
      if (!result.includes(rootScroller)) {
        result.push(rootScroller);
      }
    }
  }

  return result;
}

function computeKeyboardScrollDelta(
  el: HTMLElement,
  container: HTMLElement,
  rootScroller: HTMLElement,
  params: {
    vvTop: number;
    vvBottom: number;
    kbActuallyOpen: boolean;
    shouldPredictKb: boolean;
    insideFixedOverlay: boolean;
    bottomAccessoryGuard: number;
  }
): number {
  const {
    vvTop,
    vvBottom,
    kbActuallyOpen,
    insideFixedOverlay,
    bottomAccessoryGuard,
  } = params;

  const elRect = el.getBoundingClientRect();
  if (elRect.width === 0 && elRect.height === 0) return 0;

  const isRoot =
    container === rootScroller ||
    container === document.documentElement ||
    container === document.body;

  let bandTop: number;
  let bandBottom: number;

  if (isRoot) {
    const stickyTop = getStickyHeaderObstructionBottom(vvTop, vvBottom - vvTop);
    bandTop = Math.max(vvTop + 10, stickyTop > 0 ? stickyTop + 8 : vvTop + 10);
    const guardedBottom = vvBottom - bottomAccessoryGuard;
    bandBottom = guardedBottom - bandTop >= 44 ? guardedBottom : vvBottom - 16;
  } else {
    const cRect = container.getBoundingClientRect();
    const stickyTop =
      container.tagName === 'MAIN'
        ? getStickyHeaderObstructionBottom(vvTop, vvBottom - vvTop)
        : 0;
    const topPad = kbActuallyOpen ? 0 : 6;
    const bottomPad = kbActuallyOpen ? (insideFixedOverlay ? 0 : 2) : 8;
    bandTop = Math.max(
      cRect.top + topPad,
      vvTop + (insideFixedOverlay ? 0 : 4),
      stickyTop > 0 ? stickyTop + 6 : cRect.top + topPad
    );
    const guardedBottom = Math.min(
      cRect.bottom - bottomPad,
      vvBottom - bottomAccessoryGuard
    );
    bandBottom =
      guardedBottom - bandTop >= 44
        ? guardedBottom
        : Math.min(cRect.bottom, vvBottom);
  }

  const bandHeight = bandBottom - bandTop;
  if (bandHeight < 36) return 0;

  // When keyboard is already open (e.g. tapping another textfield in the same visible section),
  // use strict container visibility with small tolerance so already-visible inputs never move the sheet.
  const comfortTop = kbActuallyOpen ? bandTop - 2 : bandTop + 6;
  const comfortBottom = kbActuallyOpen ? bandBottom + 2 : bandBottom - 10;

  if (elRect.top >= comfortTop && elRect.bottom <= comfortBottom) {
    return 0;
  }

  let delta = 0;
  if (kbActuallyOpen || elRect.height > bandHeight * 0.65) {
    const padTop = kbActuallyOpen ? (insideFixedOverlay ? 2 : 4) : 0;
    const padBottom = kbActuallyOpen ? (insideFixedOverlay ? 2 : 6) : 0;
    if (elRect.top < comfortTop) {
      delta = elRect.top - (bandTop + padTop);
    } else if (elRect.bottom > comfortBottom) {
      delta = Math.min(
        elRect.top - (bandTop + padTop),
        elRect.bottom - (bandBottom - padBottom)
      );
    }
  } else {
    // First focus before keyboard opens: place comfortably in upper-middle clear of keyboard & iOS bar
    const targetCenter = bandTop + bandHeight * 0.36;
    const elCenter = elRect.top + elRect.height / 2;
    delta = elCenter - targetCenter;
    if (elRect.top - delta < comfortTop) {
      delta = elRect.top - comfortTop;
    }
    if (elRect.bottom - delta > comfortBottom) {
      delta = elRect.bottom - comfortBottom;
    }
  }

  const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
  const targetScrollTop = Math.max(0, Math.min(maxScroll, container.scrollTop + delta));
  const appliedDelta = targetScrollTop - container.scrollTop;
  return Math.abs(appliedDelta) >= 2 ? appliedDelta : 0;
}

function getEffectiveViewportBoundsForElement(
  el: HTMLElement,
  predictKeyboard: boolean
): {
  vvTop: number;
  vvBottom: number;
  kbActuallyOpen: boolean;
  shouldPredictKb: boolean;
  insideFixedOverlay: boolean;
  bottomAccessoryGuard: number;
} {
  const vv = window.visualViewport;
  const rawVvTop = vv ? vv.offsetTop : 0;
  const vvHeight = vv ? vv.height : window.innerHeight;
  const kbInset = Math.max(0, window.innerHeight - vvHeight);
  if (kbInset > 90) {
    lastObservedKbHeight = Math.round(kbInset);
  }
  const kbActuallyOpen = kbInset > 90;
  const insideFixedOverlay = isElementInsideFixedOverlay(el);
  // Fixed overlays inside the locked mobile shell are pinned at layout top=0px; ignore transient
  // WebKit focus-pan vv.offsetTop so top controls aren't misdetected as clipped.
  const vvTop =
    insideFixedOverlay && isLockedMobileShellActive() && (vv?.scale ?? 1) <= 1.02
      ? 0
      : rawVvTop;
  const effectiveKbHeight = kbActuallyOpen
    ? kbInset
    : predictKeyboard
      ? getPredictedKeyboardHeight()
      : 0;
  const predictedBottom =
    predictKeyboard && !kbActuallyOpen
      ? window.innerHeight - effectiveKbHeight
      : Number.POSITIVE_INFINITY;
  const vvBottom = Math.min(vvTop + vvHeight, predictedBottom);
  const bottomAccessoryGuard = kbActuallyOpen
    ? insideFixedOverlay
      ? 0
      : 18
    : predictKeyboard
      ? 68
      : 16;

  return {
    vvTop,
    vvBottom,
    kbActuallyOpen,
    shouldPredictKb: predictKeyboard,
    insideFixedOverlay,
    bottomAccessoryGuard,
  };
}

export function scrollElementIntoVisualViewport(
  el: HTMLElement,
  options?: { behavior?: ScrollBehavior; predictKeyboard?: boolean }
): void {
  if (typeof window === 'undefined' || !el.isConnected) return;
  if (!isMobileKeyboardEnvironment()) return;
  if (el.closest('[data-no-kb-scroll="true"]')) return;

  const shouldPredictKb = options?.predictKeyboard ?? true;
  const params = getEffectiveViewportBoundsForElement(el, shouldPredictKb);
  const behavior: ScrollBehavior = options?.behavior ?? 'auto';

  const ancestors = findScrollableAncestors(el);
  if (ancestors.length === 0) return;

  const rootScroller =
    (document.scrollingElement as HTMLElement | null) || document.documentElement;

  for (const container of ancestors) {
    const appliedDelta = computeKeyboardScrollDelta(el, container, rootScroller, params);
    if (appliedDelta !== 0) {
      const targetScrollTop = container.scrollTop + appliedDelta;
      updateFocusScrollGuardTarget?.(container, targetScrollTop);
      if (behavior === 'auto') {
        container.scrollTop = targetScrollTop;
      } else if (typeof container.scrollTo === 'function') {
        container.scrollTo({
          top: targetScrollTop,
          behavior,
        });
      } else {
        container.scrollTop = targetScrollTop;
      }
    }
  }
}

let settleScrollTimers: number[] = [];
let cleanupFocusScrollGuard: (() => void) | null = null;
let updateFocusScrollGuardTarget: ((container: HTMLElement, nextTop: number) => void) | null = null;
let focusScrollGuardTargetEl: HTMLElement | null = null;
let lockedNoRepositionTargetEl: HTMLElement | null = null;
let preTouchScrollSnapshot: {
  target: HTMLElement;
  capturedAt: number;
  entries: Array<{ container: HTMLElement; top: number }>;
} | null = null;

function clearSettleScrollTimers(): void {
  if (settleScrollTimers.length > 0 && typeof window !== 'undefined') {
    for (const id of settleScrollTimers) {
      window.clearTimeout(id);
    }
    settleScrollTimers = [];
  }
}

function clearFocusScrollGuard(): void {
  if (cleanupFocusScrollGuard) {
    cleanupFocusScrollGuard();
    cleanupFocusScrollGuard = null;
  }
  updateFocusScrollGuardTarget = null;
  focusScrollGuardTargetEl = null;
}

/**
 * While the soft keyboard is already open and an input inside an overflow container
 * is focused, iOS Safari often fires a delayed native scrollRectToVisible that shifts
 * the sheet even when the tapped input was already cleanly visible. Hold the desired
 * container scrollTop briefly (~450ms) unless the user starts dragging/scrolling manually.
 */
function installContainerFocusScrollGuard(
  el: HTMLElement,
  initialEntries?: Array<{ container: HTMLElement; top: number }>
): void {
  if (typeof window === 'undefined' || !el.isConnected) return;
  clearFocusScrollGuard();

  const containers = findScrollableAncestors(el).filter((c) => {
    const rootScroller =
      (document.scrollingElement as HTMLElement | null) || document.documentElement;
    return c !== rootScroller && c !== document.documentElement && c !== document.body;
  });
  if (containers.length === 0) return;

  const locked = containers.map((c) => {
    const snap = initialEntries?.find((item) => item.container === c);
    return {
      container: c,
      top: snap ? snap.top : c.scrollTop,
    };
  });

  let active = true;
  let enforcing = false;
  let guardRafId: number | null = null;
  const startedAt = performance.now();
  focusScrollGuardTargetEl = el;

  const stop = () => {
    if (!active) return;
    active = false;
    updateFocusScrollGuardTarget = null;
    if (focusScrollGuardTargetEl === el) {
      focusScrollGuardTargetEl = null;
    }
    if (guardRafId !== null) {
      window.cancelAnimationFrame(guardRafId);
      guardRafId = null;
    }
    window.clearTimeout(expireTimer);
    for (const { container } of locked) {
      container.removeEventListener('scroll', onScroll);
      container.removeEventListener('touchstart', stop);
      container.removeEventListener('wheel', stop);
    }
  };

  const enforce = () => {
    if (!active || enforcing) return;
    enforcing = true;
    for (const item of locked) {
      if (item.container.isConnected && Math.abs(item.container.scrollTop - item.top) > 1) {
        item.container.scrollTop = item.top;
      }
    }
    if (
      isLockedMobileShellActive() &&
      (window.scrollY !== 0 || (window.visualViewport?.offsetTop ?? 0) !== 0)
    ) {
      resetLockedMobileViewportScroll();
    }
    enforcing = false;
  };

  const tickGuardRaf = () => {
    guardRafId = null;
    if (!active) return;
    enforce();
    if (performance.now() - startedAt < 340) {
      guardRafId = window.requestAnimationFrame(tickGuardRaf);
    }
  };

  const onScroll = () => {
    enforce();
  };

  for (const { container } of locked) {
    container.addEventListener('scroll', onScroll, { passive: true });
    container.addEventListener('touchstart', stop, { passive: true });
    container.addEventListener('wheel', stop, { passive: true });
  }

  updateFocusScrollGuardTarget = (targetContainer, nextTop) => {
    const entry = locked.find((item) => item.container === targetContainer);
    if (entry) {
      entry.top = nextTop;
    }
  };

  enforce();
  guardRafId = window.requestAnimationFrame(tickGuardRaf);
  const expireTimer = window.setTimeout(stop, 650);
  cleanupFocusScrollGuard = stop;
}

export function scheduleKeyboardScrollIntoView(el: HTMLElement | null | undefined): void {
  if (!el || typeof window === 'undefined') return;
  if (!isMobileKeyboardEnvironment()) return;

  clearResetScrollTimers();
  clearScheduledScrolls();
  clearSettleScrollTimers();
  clearFocusScrollGuard();
  currentTargetEl = el;

  const vvInitial = window.visualViewport;
  const kbAlreadyOpenAtFocus = Boolean(vvInitial && window.innerHeight - vvInitial.height > 90);

  let matchedSnapshotEntries: Array<{ container: HTMLElement; top: number }> | undefined;
  if (
    kbAlreadyOpenAtFocus &&
    preTouchScrollSnapshot &&
    preTouchScrollSnapshot.target === el &&
    performance.now() - preTouchScrollSnapshot.capturedAt < 750
  ) {
    matchedSnapshotEntries = preTouchScrollSnapshot.entries;
    // Restore any native scroll WebKit already applied between touchend and focusin
    for (const entry of matchedSnapshotEntries) {
      if (entry.container.isConnected && Math.abs(entry.container.scrollTop - entry.top) > 1) {
        entry.container.scrollTop = entry.top;
      }
    }
  }
  preTouchScrollSnapshot = null;

  if (kbAlreadyOpenAtFocus) {
    // Keyboard is already open from the first field tap: lock scroll position and
    // never perform any further positioning calculations or scrolling for subsequent fields.
    lockedNoRepositionTargetEl = el;
    installContainerFocusScrollGuard(el, matchedSnapshotEntries);
    return;
  }

  lockedNoRepositionTargetEl = null;

  const attempt = () => {
    const target = currentTargetEl;
    if (!target || !target.isConnected) return;
    if (document.activeElement !== target) return;
    if (lockedNoRepositionTargetEl === target) return;
    const vv = window.visualViewport;
    const kbOpen = Boolean(vv && window.innerHeight - vv.height > 90);
    scrollElementIntoVisualViewport(target, { behavior: 'auto', predictKeyboard: !kbOpen });
  };

  attempt();
  activeRafId = window.requestAnimationFrame(() => {
    activeRafId = null;
    attempt();
  });
  settleScrollTimers = [140, 320, 480].map((ms) =>
    window.setTimeout(() => {
      attempt();
    }, ms)
  );
}

function updateKeyboardClearanceVar(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const vv = window.visualViewport;
  const active = document.activeElement as HTMLElement | null;
  if (!vv || !isMobileKeyboardEnvironment()) {
    document.documentElement.style.setProperty('--mobile-kb-clearance', '0px');
    return;
  }

  const kbInset = Math.round(window.innerHeight - vv.height);
  if (kbInset > 90) {
    lastObservedKbHeight = kbInset;
  }
  if (kbInset <= 90) {
    document.documentElement.style.setProperty('--mobile-kb-clearance', '0px');
    return;
  }

  // Only add bottom clearance to <main> when typing on a non-fixed page element
  let insideFixed = false;
  let cur: HTMLElement | null = active;
  while (cur && cur !== document.documentElement) {
    if (window.getComputedStyle(cur).position === 'fixed') {
      insideFixed = true;
      break;
    }
    cur = cur.parentElement;
  }

  if (insideFixed || !isEditableKeyboardControl(active)) {
    document.documentElement.style.setProperty('--mobile-kb-clearance', '0px');
    return;
  }

  const clamped = Math.min(520, Math.max(0, kbInset + 16));
  document.documentElement.style.setProperty('--mobile-kb-clearance', `${clamped}px`);
}

export function installGlobalMobileKeyboardScroll(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  let vvRafId: number | null = null;
  let prevKbOpen = false;
  let touchStartPoint: { x: number; y: number } | null = null;
  let touchTapCandidate: HTMLElement | null = null;
  let touchTapMoved = false;

  const clearTouchTapState = () => {
    touchStartPoint = null;
    touchTapCandidate = null;
    touchTapMoved = false;
  };

  const onTouchStartCapture = (e: TouchEvent) => {
    if (e.touches.length !== 1 || !isMobileKeyboardEnvironment()) {
      preTouchScrollSnapshot = null;
      clearTouchTapState();
      return;
    }
    const rawTarget = e.target;
    const labelEl = rawTarget instanceof Element ? rawTarget.closest('label') : null;
    const labelControl = labelEl ? labelEl.control : null;
    const target = isEditableKeyboardControl(rawTarget)
      ? rawTarget
      : isEditableKeyboardControl(labelControl)
        ? labelControl
        : null;
    if (!target) {
      preTouchScrollSnapshot = null;
      clearTouchTapState();
      return;
    }
    const vv = window.visualViewport;
    const kbOpen = Boolean(vv && window.innerHeight - vv.height > 90);
    if (!kbOpen) {
      preTouchScrollSnapshot = null;
      clearTouchTapState();
      return;
    }
    touchStartPoint = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    touchTapCandidate = target;
    touchTapMoved = false;
    const rootScroller =
      (document.scrollingElement as HTMLElement | null) || document.documentElement;
    const containers = findScrollableAncestors(target).filter(
      (c) => c !== rootScroller && c !== document.documentElement && c !== document.body
    );
    preTouchScrollSnapshot = {
      target,
      capturedAt: performance.now(),
      entries: containers.map((c) => ({ container: c, top: c.scrollTop })),
    };
  };

  const onTouchMoveCapture = (e: TouchEvent) => {
    if (!touchStartPoint || e.touches.length !== 1) return;
    const dx = Math.abs(e.touches[0].clientX - touchStartPoint.x);
    const dy = Math.abs(e.touches[0].clientY - touchStartPoint.y);
    const containerScrolled = Boolean(
      preTouchScrollSnapshot?.entries.some(
        (entry) => entry.container.isConnected && Math.abs(entry.container.scrollTop - entry.top) > 2
      )
    );
    if (dx > 14 || dy > 14 || containerScrolled) {
      touchTapMoved = true;
      touchTapCandidate = null;
      preTouchScrollSnapshot = null;
      touchStartPoint = null;
    }
  };

  const onTouchEndCapture = (e: TouchEvent) => {
    const candidate = touchTapCandidate;
    const wasMoved = touchTapMoved;
    touchTapCandidate = null;
    touchTapMoved = false;
    touchStartPoint = null;

    if (
      !candidate ||
      wasMoved ||
      e.changedTouches.length !== 1 ||
      !isMobileKeyboardEnvironment() ||
      !candidate.isConnected ||
      !isEditableKeyboardControl(candidate)
    ) {
      return;
    }

    const vv = window.visualViewport;
    const kbOpen = Boolean(vv && window.innerHeight - vv.height > 90);
    if (!kbOpen || document.activeElement === candidate) {
      return;
    }

    // Switch focus immediately inside touchend with preventScroll: true so WebKit
    // does not fire its native animated ScrollRectToVisible / visualViewport.offsetTop pan.
    try {
      candidate.focus({ preventScroll: true });
    } catch {
      // ignore
    }
  };

  const onTouchCancelCapture = () => {
    preTouchScrollSnapshot = null;
    clearTouchTapState();
  };

  const onFocusIn = (e: FocusEvent) => {
    const target = e.target;
    if (!isEditableKeyboardControl(target)) {
      updateKeyboardClearanceVar();
      return;
    }
    clearResetScrollTimers();
    if (isLockedMobileShellActive()) {
      resetLockedMobileViewportScroll();
    }
    updateKeyboardClearanceVar();
    scheduleKeyboardScrollIntoView(target);
  };

  const onFocusOut = () => {
    window.setTimeout(() => {
      if (!isEditableKeyboardControl(document.activeElement)) {
        clearScheduledScrolls();
        clearSettleScrollTimers();
        clearFocusScrollGuard();
        preTouchScrollSnapshot = null;
        lockedNoRepositionTargetEl = null;
        currentTargetEl = null;
        resetLockedMobileViewportScroll();
      }
      updateKeyboardClearanceVar();
    }, 120);
  };

  const handleViewportChange = () => {
    vvRafId = null;
    updateKeyboardClearanceVar();
    const vv = window.visualViewport;
    const kbInset = vv ? Math.round(window.innerHeight - vv.height) : 0;
    const kbOpen = kbInset > 90;
    if (kbOpen) {
      lastObservedKbHeight = Math.max(lastObservedKbHeight, kbInset);
    } else {
      lockedNoRepositionTargetEl = null;
      if (prevKbOpen) {
        scheduleResetLockedMobileViewportScroll();
      } else if (isLockedMobileShellActive() && window.scrollY !== 0) {
        resetLockedMobileViewportScroll();
      }
    }
    prevKbOpen = kbOpen;

    const active = document.activeElement;
    if (
      isEditableKeyboardControl(active) &&
      !(kbOpen && (focusScrollGuardTargetEl === active || lockedNoRepositionTargetEl === active))
    ) {
      scrollElementIntoVisualViewport(active, {
        behavior: 'auto',
        predictKeyboard: !kbOpen,
      });
    }
  };

  const scheduleViewportChange = () => {
    if (isLockedMobileShellActive()) {
      const vvCur = window.visualViewport;
      if (window.scrollY !== 0 || (vvCur && vvCur.offsetTop !== 0)) {
        resetLockedMobileViewportScroll();
      }
    }
    if (vvRafId !== null) return;
    vvRafId = window.requestAnimationFrame(handleViewportChange);
  };

  document.addEventListener('touchstart', onTouchStartCapture, { capture: true, passive: true });
  document.addEventListener('touchmove', onTouchMoveCapture, { capture: true, passive: true });
  document.addEventListener('touchend', onTouchEndCapture, { capture: true, passive: true });
  document.addEventListener('touchcancel', onTouchCancelCapture, { capture: true, passive: true });
  document.addEventListener('focusin', onFocusIn, true);
  document.addEventListener('focusout', onFocusOut, true);
  const vv = window.visualViewport;
  vv?.addEventListener('resize', scheduleViewportChange);
  vv?.addEventListener('scroll', scheduleViewportChange);
  window.addEventListener('resize', scheduleViewportChange);

  return () => {
    clearScheduledScrolls();
    clearSettleScrollTimers();
    clearFocusScrollGuard();
    clearResetScrollTimers();
    preTouchScrollSnapshot = null;
    lockedNoRepositionTargetEl = null;
    currentTargetEl = null;
    clearTouchTapState();
    if (vvRafId !== null) {
      window.cancelAnimationFrame(vvRafId);
    }
    document.removeEventListener('touchstart', onTouchStartCapture, true);
    document.removeEventListener('touchmove', onTouchMoveCapture, true);
    document.removeEventListener('touchend', onTouchEndCapture, true);
    document.removeEventListener('touchcancel', onTouchCancelCapture, true);
    document.removeEventListener('focusin', onFocusIn, true);
    document.removeEventListener('focusout', onFocusOut, true);
    vv?.removeEventListener('resize', scheduleViewportChange);
    vv?.removeEventListener('scroll', scheduleViewportChange);
    window.removeEventListener('resize', scheduleViewportChange);
    document.documentElement.style.setProperty('--mobile-kb-clearance', '0px');
  };
}

/**
 * Syncs a fixed bottom-sheet / modal backdrop and sheet panel to window.visualViewport
 * so soft keyboards on iOS/Android shrink the sheet cleanly instead of covering inputs,
 * and keeps the focused input cleanly aligned without staggered jumps.
 */
export function attachOverlayVisualViewportSync(
  backdropEl: HTMLElement,
  sheetEl: HTMLElement,
  options: OverlayVisualViewportOptions = {}
): () => void {
  if (typeof window === 'undefined') return () => {};

  const {
    mobileBreakpoint = 'always',
    expandWhenKeyboardOpen = true,
    onKeyboardStateChange,
  } = options;

  let rafId: number | null = null;
  let kbFalseTimerId: number | null = null;
  let kbCollapseLayoutTimerId: number | null = null;
  let wasKbOpen = false;
  let reportedKbOpen: boolean | null = null;
  let lastKbVvHeight = 0;

  const clearKbFalseTimer = () => {
    if (kbFalseTimerId !== null) {
      window.clearTimeout(kbFalseTimerId);
      kbFalseTimerId = null;
    }
  };

  const clearKbCollapseLayoutTimer = () => {
    if (kbCollapseLayoutTimerId !== null) {
      window.clearTimeout(kbCollapseLayoutTimerId);
      kbCollapseLayoutTimerId = null;
    }
  };

  const notifyKbState = (kbOpen: boolean, immediate = false) => {
    if (kbOpen) {
      clearKbFalseTimer();
      if (reportedKbOpen !== true) {
        reportedKbOpen = true;
        onKeyboardStateChange?.(true);
      }
      return;
    }
    if (immediate) {
      clearKbFalseTimer();
      if (reportedKbOpen !== false) {
        reportedKbOpen = false;
        onKeyboardStateChange?.(false);
      }
      return;
    }
    if (reportedKbOpen === false || kbFalseTimerId !== null) return;
    if (reportedKbOpen === null) {
      reportedKbOpen = false;
      onKeyboardStateChange?.(false);
      return;
    }
    // Debounce true -> false briefly so swapping between inputs never flickers the sheet header
    kbFalseTimerId = window.setTimeout(() => {
      kbFalseTimerId = null;
      if (reportedKbOpen !== false) {
        reportedKbOpen = false;
        onKeyboardStateChange?.(false);
      }
    }, 140);
  };

  const shouldApplyMobileLayout = () => {
    const vv = window.visualViewport;
    const kbOpen = expandWhenKeyboardOpen && Boolean(vv && vv.height < window.innerHeight - 90);
    if (kbOpen) return true;
    if (mobileBreakpoint === 'sm') return window.innerWidth < 640;
    if (mobileBreakpoint === 'md') return window.innerWidth < 768;
    return true;
  };

  const syncNow = (forceCollapseLayout = false) => {
    rafId = null;
    const vv = window.visualViewport;
    const activeInSheet =
      isEditableKeyboardControl(document.activeElement) &&
      sheetEl.contains(document.activeElement);

    if (!shouldApplyMobileLayout() || !vv) {
      if (wasKbOpen && (activeInSheet || !forceCollapseLayout)) {
        // Hold current sheet height briefly so input-to-input focus transfers never drop & raise the sheet
        if (!activeInSheet && kbCollapseLayoutTimerId === null) {
          kbCollapseLayoutTimerId = window.setTimeout(() => {
            kbCollapseLayoutTimerId = null;
            syncNow(true);
          }, 260);
        }
        return;
      }
      clearKbCollapseLayoutTimer();
      backdropEl.style.top = '';
      backdropEl.style.height = '';
      backdropEl.style.bottom = '';
      sheetEl.style.maxHeight = '';
      lastKbVvHeight = 0;
      notifyKbState(false);
      if (wasKbOpen) {
        wasKbOpen = false;
        scheduleResetLockedMobileViewportScroll();
      }
      return;
    }

    const kbOpen = window.innerHeight - vv.height > 90;
    if (kbOpen) {
      clearKbCollapseLayoutTimer();
      lastObservedKbHeight = Math.round(window.innerHeight - vv.height);
    } else if (wasKbOpen && (activeInSheet || !forceCollapseLayout)) {
      // Wait before expanding back to full screen so swapping inputs on iOS/Android never bounces the sheet
      notifyKbState(false);
      if (!activeInSheet && kbCollapseLayoutTimerId === null) {
        kbCollapseLayoutTimerId = window.setTimeout(() => {
          kbCollapseLayoutTimerId = null;
          syncNow(true);
        }, 260);
      }
      return;
    }

    clearKbCollapseLayoutTimer();
    notifyKbState(kbOpen);

    // Keep underlying locked mobile page anchored so iOS Safari cannot shift #root upward
    const lockedMobile = isLockedMobileShellActive();
    if (lockedMobile && (window.scrollY !== 0 || vv.offsetTop !== 0)) {
      resetLockedMobileViewportScroll();
    }

    // On a scroll-locked mobile shell at 1x zoom, vv.offsetTop > 0 is a transient focus pan
    // being reset by window.scrollTo(0, 0); pinning top=0px prevents downward/upward bounce.
    const vvScale = vv.scale ?? 1;
    const vvTop =
      lockedMobile && vvScale <= 1.02 ? 0 : Math.max(0, Math.round(vv.offsetTop));
    const rawVvHeight = Math.max(220, Math.round(vv.height));
    // While keyboard stays open, keep the tighter height when switching between e.g. text and decimal pads
    // so minor keyboard-bar height differences never bounce the sheet up and down between inputs.
    const vvHeight =
      kbOpen &&
      wasKbOpen &&
      lastKbVvHeight > 0 &&
      (Math.abs(rawVvHeight - lastKbVvHeight) <= 8 ||
        (rawVvHeight > lastKbVvHeight && rawVvHeight - lastKbVvHeight <= 96))
        ? lastKbVvHeight
        : rawVvHeight;
    if (kbOpen) {
      lastKbVvHeight = vvHeight;
    } else {
      lastKbVvHeight = 0;
    }

    const nextTop = `${vvTop}px`;
    const nextHeight = `${vvHeight}px`;
    if (backdropEl.style.top !== nextTop) {
      backdropEl.style.top = nextTop;
    }
    if (backdropEl.style.height !== nextHeight) {
      backdropEl.style.height = nextHeight;
    }
    if (backdropEl.style.bottom !== 'auto') {
      backdropEl.style.bottom = 'auto';
    }

    // Subtract backdrop safe-area padding so the sheet never overflows upward into the iPhone Notch / Dynamic Island
    const cs = window.getComputedStyle(backdropEl);
    const padTop = Number.parseFloat(cs.paddingTop) || 0;
    const padBottom = Number.parseFloat(cs.paddingBottom) || 0;
    const availableInnerHeight = Math.max(180, vvHeight - padTop - padBottom);
    const targetMaxHeight = kbOpen
      ? Math.floor(availableInnerHeight - 4)
      : Math.floor(availableInnerHeight * 0.96);
    const nextMaxHeight = `${Math.max(180, targetMaxHeight)}px`;
    if (sheetEl.style.maxHeight !== nextMaxHeight) {
      sheetEl.style.maxHeight = nextMaxHeight;
    }

    if (wasKbOpen && !kbOpen) {
      scheduleResetLockedMobileViewportScroll();
    }
    wasKbOpen = kbOpen;

    const active = document.activeElement;
    if (
      isEditableKeyboardControl(active) &&
      sheetEl.contains(active) &&
      !(kbOpen && (focusScrollGuardTargetEl === active || lockedNoRepositionTargetEl === active))
    ) {
      scrollElementIntoVisualViewport(active, {
        behavior: 'auto',
        predictKeyboard: !kbOpen,
      });
    }
  };

  const scheduleSync = () => {
    if (isLockedMobileShellActive()) {
      const vvCur = window.visualViewport;
      if (window.scrollY !== 0 || (vvCur && vvCur.offsetTop !== 0)) {
        resetLockedMobileViewportScroll();
      }
    }
    if (rafId !== null) return;
    rafId = window.requestAnimationFrame(() => syncNow(false));
  };

  const onSheetFocusIn = () => {
    clearKbCollapseLayoutTimer();
    scheduleSync();
  };

  syncNow(true);
  const vv = window.visualViewport;
  vv?.addEventListener('resize', scheduleSync);
  vv?.addEventListener('scroll', scheduleSync);
  window.addEventListener('resize', scheduleSync);
  sheetEl.addEventListener('focusin', onSheetFocusIn);

  return () => {
    clearKbFalseTimer();
    clearKbCollapseLayoutTimer();
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
    }
    vv?.removeEventListener('resize', scheduleSync);
    vv?.removeEventListener('scroll', scheduleSync);
    window.removeEventListener('resize', scheduleSync);
    sheetEl.removeEventListener('focusin', onSheetFocusIn);
    backdropEl.style.top = '';
    backdropEl.style.height = '';
    backdropEl.style.bottom = '';
    sheetEl.style.maxHeight = '';
    notifyKbState(false, true);
    const active = document.activeElement as HTMLElement | null;
    if (active && sheetEl.contains(active) && typeof active.blur === 'function') {
      active.blur();
    }
    scheduleResetLockedMobileViewportScroll();
  };
}
