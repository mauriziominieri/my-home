export interface OverlayVisualViewportOptions {
  mobileBreakpoint?: 'sm' | 'md' | 'always';
  /** Apply when virtual keyboard shrinks visualViewport even above breakpoint (e.g. phone landscape). */
  expandWhenKeyboardOpen?: boolean;
  /** Optional callback triggered when the virtual keyboard state toggles while overlay is active. */
  onKeyboardStateChange?: (kbOpen: boolean) => void;
  /** Keep currently focused input/textarea open when tapping non-textfield areas inside the sheet. */
  keepKeyboardOnNonTextTap?: boolean;
  /** Extend bottom-sheet background continuously behind mobile soft keyboards instead of stopping above them. */
  extendSheetBehindKeyboard?: boolean;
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
let settleScrollTimers: number[] = [];
let lastObservedKbHeight = 0;
let resetScrollTimers: number[] = [];

interface OverlayFocusSession {
  sheetEl: HTMLElement;
  focusCount: number;
  firstFocusedEl: HTMLElement | null;
  firstFocusActive: boolean;
  forcedScrollActive: boolean;
}

const registeredOverlays: OverlayFocusSession[] = [];

const pageFocusSession: {
  focusCount: number;
  firstFocusedEl: HTMLElement | null;
  firstFocusActive: boolean;
  forcedScrollActive: boolean;
} = {
  focusCount: 0,
  firstFocusedEl: null,
  firstFocusActive: false,
  forcedScrollActive: false,
};

interface SavedScrollContainer {
  el: HTMLElement;
  top: number;
  left: number;
}

interface ScrollSnapshot {
  winX: number;
  winY: number;
  containers: SavedScrollContainer[];
}

let lastPreFocusSnapshot: {
  snapshot: ScrollSnapshot;
  at: number;
  target: HTMLElement;
} | null = null;

let activeFreezeGuardCleanup: (() => void) | null = null;

function clearScheduledScrolls(): void {
  if (activeRafId !== null && typeof window !== 'undefined') {
    window.cancelAnimationFrame(activeRafId);
    activeRafId = null;
  }
  if (settleScrollTimers.length > 0 && typeof window !== 'undefined') {
    for (const id of settleScrollTimers) {
      window.clearTimeout(id);
    }
    settleScrollTimers = [];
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

function findOverlaySessionForElement(el: EventTarget | Element | null): OverlayFocusSession | null {
  if (!el || !(el instanceof Node)) return null;
  // Walk top-most overlay first in case of nested sheets
  for (let i = registeredOverlays.length - 1; i >= 0; i--) {
    const entry = registeredOverlays[i];
    if (entry.sheetEl.isConnected && entry.sheetEl.contains(el)) {
      return entry;
    }
  }
  return null;
}

function getFocusSessionForElement(el: EventTarget | Element | null) {
  return findOverlaySessionForElement(el) ?? pageFocusSession;
}

function isFirstFocusScrollAllowed(el: Element | null): el is HTMLElement {
  if (!isEditableKeyboardControl(el)) return false;
  const session = getFocusSessionForElement(el);
  return (
    (session.focusCount === 1 || session.forcedScrollActive) &&
    session.firstFocusActive &&
    session.firstFocusedEl === el &&
    document.activeElement === el
  );
}

function resolveEditableKeyboardTarget(
  rawTarget: EventTarget | null,
  boundaryEl?: HTMLElement | null
): HTMLElement | null {
  if (!rawTarget || !(rawTarget instanceof Element)) return null;
  if (rawTarget.closest('[data-no-kb-scroll="true"]')) return null;

  let cur: Element | null = rawTarget;
  while (cur) {
    if (cur.tagName === 'SELECT' || cur.tagName === 'BUTTON' || cur.tagName === 'A') {
      return null;
    }
    if (isEditableKeyboardControl(cur)) {
      if (!boundaryEl || boundaryEl.contains(cur)) {
        return cur;
      }
      return null;
    }
    if (cur.tagName === 'LABEL') {
      const control = (cur as HTMLLabelElement).control;
      if (isEditableKeyboardControl(control) && (!boundaryEl || boundaryEl.contains(control))) {
        return control;
      }
      return null;
    }
    if (boundaryEl && cur === boundaryEl) break;
    cur = cur.parentElement;
  }
  return null;
}

function isKbBlurAllowedTarget(rawTarget: EventTarget | null, sheetEl: HTMLElement): boolean {
  if (!rawTarget || !(rawTarget instanceof Element)) return false;
  if (rawTarget.closest('[data-allow-kb-blur="true"]')) return true;
  const submitCtrl = rawTarget.closest('button[type="submit"], input[type="submit"]');
  if (submitCtrl && sheetEl.contains(submitCtrl)) return true;
  const nativePickerOrLink = rawTarget.closest('select, option, input[type="file"], a[href]');
  if (nativePickerOrLink && sheetEl.contains(nativePickerOrLink)) return true;
  const labelEl = rawTarget.closest('label');
  if (labelEl && sheetEl.contains(labelEl)) {
    const control = (labelEl as HTMLLabelElement).control;
    if (
      control instanceof HTMLSelectElement ||
      (control instanceof HTMLInputElement && control.type === 'file')
    ) {
      return true;
    }
  }
  return false;
}

function findClickableNonTextControl(
  rawTarget: EventTarget | null,
  sheetEl: HTMLElement
): HTMLElement | null {
  if (!rawTarget || !(rawTarget instanceof Element)) return null;
  const ctrl = rawTarget.closest('button, [role="button"], [role="switch"], [role="tab"]');
  if (!(ctrl instanceof HTMLElement) || !sheetEl.contains(ctrl)) return null;
  if (
    (ctrl as HTMLButtonElement).disabled ||
    ctrl.getAttribute('aria-disabled') === 'true'
  ) {
    return null;
  }
  return ctrl;
}

function findFallbackEditableInSheet(
  sheetEl: HTMLElement,
  excludeEl?: HTMLElement | null
): HTMLElement | null {
  const candidates = sheetEl.querySelectorAll<HTMLElement>('input, textarea, [contenteditable]');
  for (const el of candidates) {
    if (el === excludeEl) continue;
    if (!isEditableKeyboardControl(el)) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;
    return el;
  }
  return null;
}

function captureScrollSnapshot(sheetEl?: HTMLElement | null): ScrollSnapshot {
  const containers: SavedScrollContainer[] = [];
  const seen = new Set<HTMLElement>();

  const pushIfScrollable = (el: HTMLElement | null, checkStyle = true) => {
    if (!el || seen.has(el) || !el.isConnected) return;
    if (checkStyle) {
      const style = window.getComputedStyle(el);
      const oy = style.overflowY;
      const ox = style.overflowX;
      const hasOverflowContainerStyle =
        oy === 'auto' ||
        oy === 'scroll' ||
        oy === 'overlay' ||
        ox === 'auto' ||
        ox === 'scroll' ||
        el.tagName === 'TEXTAREA';
      if (!hasOverflowContainerStyle) return;
    } else if (el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1) {
      return;
    }
    seen.add(el);
    containers.push({ el, top: el.scrollTop, left: el.scrollLeft });
  };

  if (sheetEl && sheetEl.isConnected) {
    pushIfScrollable(sheetEl);
    const descendants = sheetEl.querySelectorAll<HTMLElement>('*');
    for (const child of descendants) {
      pushIfScrollable(child);
    }
  }

  const lockedMain = document.querySelector<HTMLElement>('[data-mobile-locked-shell="true"] main');
  pushIfScrollable(lockedMain, false);

  const rootScroller =
    (document.scrollingElement as HTMLElement | null) || document.documentElement;
  pushIfScrollable(rootScroller, false);
  pushIfScrollable(document.documentElement, false);
  if (document.body) {
    pushIfScrollable(document.body, false);
  }

  return {
    winX: typeof window !== 'undefined' ? window.scrollX : 0,
    winY: typeof window !== 'undefined' ? window.scrollY : 0,
    containers,
  };
}

function restoreScrollSnapshot(snapshot: ScrollSnapshot): void {
  for (const item of snapshot.containers) {
    if (!item.el.isConnected) continue;
    if (Math.abs(item.el.scrollTop - item.top) > 0.5) {
      item.el.scrollTop = item.top;
    }
    if (Math.abs(item.el.scrollLeft - item.left) > 0.5) {
      item.el.scrollLeft = item.left;
    }
  }

  if (typeof window !== 'undefined') {
    if (isLockedMobileShellActive()) {
      resetLockedMobileViewportScroll();
    } else {
      if (
        Math.abs(window.scrollX - snapshot.winX) > 0.5 ||
        Math.abs(window.scrollY - snapshot.winY) > 0.5
      ) {
        window.scrollTo({ left: snapshot.winX, top: snapshot.winY, behavior: 'auto' });
      }
    }
  }
}

function cancelScrollFreezeGuard(): void {
  if (activeFreezeGuardCleanup) {
    activeFreezeGuardCleanup();
    activeFreezeGuardCleanup = null;
  }
}

function armScrollFreezeGuard(snapshot: ScrollSnapshot, durationMs = 460): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  cancelScrollFreezeGuard();

  let active = true;
  let freezeRafId: number | null = null;
  let touchStartX = 0;
  let touchStartY = 0;
  let timers: number[] = [];

  const enforce = () => {
    if (!active) return;
    restoreScrollSnapshot(snapshot);
  };

  const onAnyProgrammaticScroll = () => {
    enforce();
  };

  const onUserTouchStart = (e: TouchEvent) => {
    if (e.touches.length === 1) {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }
  };

  const onUserTouchMove = (e: TouchEvent) => {
    if (e.touches.length !== 1) return;
    const dx = Math.abs(e.touches[0].clientX - touchStartX);
    const dy = Math.abs(e.touches[0].clientY - touchStartY);
    if (dx > 6 || dy > 6) {
      cancelScrollFreezeGuard();
    }
  };

  const onUserWheel = () => {
    cancelScrollFreezeGuard();
  };

  const cleanup = () => {
    if (!active) return;
    active = false;
    if (freezeRafId !== null) {
      window.cancelAnimationFrame(freezeRafId);
      freezeRafId = null;
    }
    for (const id of timers) {
      window.clearTimeout(id);
    }
    timers = [];
    document.removeEventListener('scroll', onAnyProgrammaticScroll, true);
    window.removeEventListener('scroll', onAnyProgrammaticScroll, true);
    window.visualViewport?.removeEventListener('scroll', onAnyProgrammaticScroll);
    window.visualViewport?.removeEventListener('resize', onAnyProgrammaticScroll);
    document.removeEventListener('touchstart', onUserTouchStart, true);
    document.removeEventListener('touchmove', onUserTouchMove, true);
    document.removeEventListener('wheel', onUserWheel, true);
    if (activeFreezeGuardCleanup === cleanup) {
      activeFreezeGuardCleanup = null;
    }
  };

  activeFreezeGuardCleanup = cleanup;

  document.addEventListener('scroll', onAnyProgrammaticScroll, true);
  window.addEventListener('scroll', onAnyProgrammaticScroll, true);
  window.visualViewport?.addEventListener('scroll', onAnyProgrammaticScroll);
  window.visualViewport?.addEventListener('resize', onAnyProgrammaticScroll);
  document.addEventListener('touchstart', onUserTouchStart, { capture: true, passive: true });
  document.addEventListener('touchmove', onUserTouchMove, { capture: true, passive: true });
  document.addEventListener('wheel', onUserWheel, { capture: true, passive: true });

  enforce();
  freezeRafId = window.requestAnimationFrame(() => {
    freezeRafId = null;
    enforce();
  });

  const checkpoints = [16, 48, 110, 200, 320, durationMs];
  timers = checkpoints.map((ms, idx) =>
    window.setTimeout(() => {
      enforce();
      if (idx === checkpoints.length - 1) {
        cleanup();
      }
    }, ms)
  );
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
  if (window.scrollY !== 0 || window.scrollX !== 0) {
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
  const headers = document.querySelectorAll<HTMLElement>(
    'header.sticky, header[data-sticky-header="true"]'
  );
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

interface ViewportVisibilityBand {
  bandTop: number;
  bandBottom: number;
  comfortTop: number;
  comfortBottom: number;
  elRect: DOMRect;
}

function getContainerVisibilityBand(
  el: HTMLElement,
  container: HTMLElement,
  options?: { predictKeyboard?: boolean }
): ViewportVisibilityBand | null {
  const elRect = el.getBoundingClientRect();
  if (elRect.width === 0 && elRect.height === 0) return null;

  const vv = window.visualViewport;
  const rawVvTop = vv ? vv.offsetTop : 0;
  const vvHeight = vv ? vv.height : window.innerHeight;
  const kbInset = Math.max(0, window.innerHeight - vvHeight);
  if (kbInset > 90) {
    lastObservedKbHeight = Math.round(kbInset);
  }
  const kbOpen = kbInset > 90;
  const insideFixedOverlay = isElementInsideFixedOverlay(el);
  const vvTop = Math.max(0, rawVvTop);
  const shouldPredictKb = options?.predictKeyboard ?? true;
  const effectiveKbHeight = kbOpen
    ? kbInset
    : shouldPredictKb
      ? getPredictedKeyboardHeight()
      : 0;
  const predictedBottom =
    shouldPredictKb && !kbOpen
      ? window.innerHeight - effectiveKbHeight
      : Number.POSITIVE_INFINITY;
  const vvBottom = Math.min(vvTop + vvHeight, predictedBottom);
  const bottomAccessoryGuard = kbOpen ? (insideFixedOverlay ? 14 : 18) : shouldPredictKb ? 68 : 16;

  const rootScroller =
    (document.scrollingElement as HTMLElement | null) || document.documentElement;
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
    bandTop = Math.max(
      cRect.top + 6,
      vvTop + (insideFixedOverlay ? 0 : 4),
      stickyTop > 0 ? stickyTop + 6 : cRect.top + 6
    );
    const guardedBottom = Math.min(cRect.bottom - 8, vvBottom - bottomAccessoryGuard);
    bandBottom =
      guardedBottom - bandTop >= 44 ? guardedBottom : Math.min(cRect.bottom, vvBottom);
  }

  const bandHeight = bandBottom - bandTop;
  if (bandHeight < 36) return null;

  return {
    bandTop,
    bandBottom,
    comfortTop: bandTop + 6,
    comfortBottom: bandBottom - 10,
    elRect,
  };
}

function isElementComfortablyVisibleInVisualViewport(
  el: HTMLElement,
  options?: { predictKeyboard?: boolean }
): boolean {
  if (typeof window === 'undefined' || !el.isConnected) return true;
  if (!isMobileKeyboardEnvironment()) return true;
  if (el.closest('[data-no-kb-scroll="true"]')) return true;

  const ancestors = findScrollableAncestors(el);
  if (ancestors.length === 0) return true;

  for (const container of ancestors) {
    const band = getContainerVisibilityBand(el, container, options);
    if (!band) continue;
    if (band.elRect.top < band.comfortTop || band.elRect.bottom > band.comfortBottom) {
      return false;
    }
  }
  return true;
}

export function scrollElementIntoVisualViewport(
  el: HTMLElement,
  options?: { behavior?: ScrollBehavior; predictKeyboard?: boolean }
): void {
  if (typeof window === 'undefined' || !el.isConnected) return;
  if (!isMobileKeyboardEnvironment()) return;
  if (el.closest('[data-no-kb-scroll="true"]')) return;

  const behavior: ScrollBehavior = options?.behavior ?? 'auto';
  const ancestors = findScrollableAncestors(el);
  if (ancestors.length === 0) return;

  for (const container of ancestors) {
    const band = getContainerVisibilityBand(el, container, options);
    if (!band) continue;

    const { bandTop, bandBottom, comfortTop, comfortBottom, elRect } = band;
    const bandHeight = bandBottom - bandTop;

    if (elRect.top >= comfortTop && elRect.bottom <= comfortBottom) {
      continue;
    }

    let delta = 0;
    if (elRect.height > bandHeight * 0.65) {
      if (elRect.top < comfortTop) {
        delta = elRect.top - comfortTop;
      } else if (elRect.bottom > comfortBottom) {
        delta = Math.min(elRect.top - comfortTop, elRect.bottom - comfortBottom);
      }
    } else {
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

    if (Math.abs(appliedDelta) >= 2) {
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

function runFirstFocusScroll(el: HTMLElement): void {
  clearScheduledScrolls();

  const attempt = (finalizeAfter: boolean) => {
    if (!el.isConnected) return;
    if (!isFirstFocusScrollAllowed(el)) return;
    const vv = window.visualViewport;
    const kbOpen = Boolean(vv && window.innerHeight - vv.height > 90);
    scrollElementIntoVisualViewport(el, { behavior: 'auto', predictKeyboard: !kbOpen });
    if (finalizeAfter) {
      const session = getFocusSessionForElement(el);
      if (session.firstFocusedEl === el) {
        session.firstFocusActive = false;
        session.forcedScrollActive = false;
      }
    }
  };

  attempt(false);
  activeRafId = window.requestAnimationFrame(() => {
    activeRafId = null;
    attempt(false);
  });
  settleScrollTimers = [80, 180, 320, 480].map((ms, idx, arr) =>
    window.setTimeout(() => {
      attempt(idx === arr.length - 1);
    }, ms)
  );
}

/**
 * Triggers focus scroll logic for the first focus in an open edit sheet/session,
 * or explicitly when `force: true` is passed (e.g. clicking "Aggiungi negozio" to reveal and focus an input).
 */
export function scheduleKeyboardScrollIntoView(
  el: HTMLElement | null | undefined,
  options?: { force?: boolean }
): void {
  if (!el || typeof window === 'undefined') return;
  if (!isMobileKeyboardEnvironment()) return;

  const session = getFocusSessionForElement(el);

  if (options?.force) {
    cancelScrollFreezeGuard();
    lastPreFocusSnapshot = null;
    session.focusCount = Math.max(1, session.focusCount);
    session.firstFocusedEl = el;
    session.firstFocusActive = true;
    session.forcedScrollActive = true;
    runFirstFocusScroll(el);
    return;
  }

  if (session.focusCount === 0) {
    session.focusCount = 1;
    session.firstFocusedEl = el;
    session.firstFocusActive = true;
    session.forcedScrollActive = false;
    runFirstFocusScroll(el);
    return;
  }

  // Allow initial duplicate setup frames (e.g. rAF/140ms) only while this exact first focus stays active
  if (
    (session.focusCount === 1 || session.forcedScrollActive) &&
    session.firstFocusActive &&
    session.firstFocusedEl === el
  ) {
    runFirstFocusScroll(el);
  }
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

  const capturePointerPreFocus = (e: Event) => {
    const editable = resolveEditableKeyboardTarget(e.target);
    if (!editable) return;
    const overlay = findOverlaySessionForElement(editable);
    const session = overlay ?? pageFocusSession;
    if (session.focusCount >= 1) {
      lastPreFocusSnapshot = {
        snapshot: captureScrollSnapshot(overlay?.sheetEl ?? null),
        at: performance.now(),
        target: editable,
      };
    }
  };

  const onFocusIn = (e: FocusEvent) => {
    const target = e.target;
    if (!isEditableKeyboardControl(target)) {
      updateKeyboardClearanceVar();
      return;
    }
    clearResetScrollTimers();
    if (isLockedMobileShellActive() && window.scrollY !== 0) {
      resetLockedMobileViewportScroll();
    }
    updateKeyboardClearanceVar();

    const overlay = findOverlaySessionForElement(target);
    const session = overlay ?? pageFocusSession;
    session.focusCount += 1;

    if (session.focusCount === 1) {
      cancelScrollFreezeGuard();
      session.firstFocusedEl = target;
      session.firstFocusActive = true;
      session.forcedScrollActive = false;
      if (isMobileKeyboardEnvironment()) {
        runFirstFocusScroll(target);
      }
    } else if (isMobileKeyboardEnvironment()) {
      const vvCur = window.visualViewport;
      const kbOpenNow = Boolean(vvCur && window.innerHeight - vvCur.height > 90);
      const needsScroll = !isElementComfortablyVisibleInVisualViewport(target, {
        predictKeyboard: !kbOpenNow,
      });
      if (needsScroll) {
        cancelScrollFreezeGuard();
        session.firstFocusedEl = target;
        session.firstFocusActive = true;
        session.forcedScrollActive = true;
        runFirstFocusScroll(target);
      } else {
        session.firstFocusActive = false;
        session.forcedScrollActive = false;
        clearScheduledScrolls();
        const recent =
          lastPreFocusSnapshot && performance.now() - lastPreFocusSnapshot.at < 700
            ? lastPreFocusSnapshot.snapshot
            : captureScrollSnapshot(overlay?.sheetEl ?? null);
        armScrollFreezeGuard(recent, 360);
      }
    } else {
      session.firstFocusActive = false;
      session.forcedScrollActive = false;
      clearScheduledScrolls();
    }
  };

  const onFocusOut = (e: FocusEvent) => {
    const target = e.target;
    if (target instanceof HTMLElement) {
      const session = getFocusSessionForElement(target);
      if (session.firstFocusedEl === target) {
        session.firstFocusActive = false;
        session.forcedScrollActive = false;
        clearScheduledScrolls();
      }
    }
    window.setTimeout(() => {
      if (!isEditableKeyboardControl(document.activeElement)) {
        resetLockedMobileViewportScroll();
      }
      updateKeyboardClearanceVar();
    }, 60);
  };

  const cancelFirstFocusOnUserScroll = (e: Event) => {
    const session = getFocusSessionForElement(e.target);
    if (session.firstFocusActive) {
      session.firstFocusActive = false;
      session.forcedScrollActive = false;
      clearScheduledScrolls();
    }
  };

  const handleViewportChange = () => {
    vvRafId = null;
    updateKeyboardClearanceVar();
    const vv = window.visualViewport;
    const kbInset = vv ? Math.round(window.innerHeight - vv.height) : 0;
    const kbOpen = kbInset > 90;
    if (kbOpen) {
      lastObservedKbHeight = Math.max(lastObservedKbHeight, kbInset);
    } else if (prevKbOpen) {
      scheduleResetLockedMobileViewportScroll();
      if (
        registeredOverlays.length === 0 &&
        !isEditableKeyboardControl(document.activeElement)
      ) {
        pageFocusSession.focusCount = 0;
        pageFocusSession.firstFocusedEl = null;
        pageFocusSession.firstFocusActive = false;
        pageFocusSession.forcedScrollActive = false;
      }
    } else if (isLockedMobileShellActive() && window.scrollY !== 0) {
      resetLockedMobileViewportScroll();
    }
    prevKbOpen = kbOpen;

    const active = document.activeElement;
    if (isFirstFocusScrollAllowed(active)) {
      scrollElementIntoVisualViewport(active, {
        behavior: 'auto',
        predictKeyboard: !kbOpen,
      });
    }
  };

  const scheduleViewportChange = () => {
    if (isLockedMobileShellActive() && window.scrollY !== 0) {
      resetLockedMobileViewportScroll();
    }
    if (vvRafId !== null) return;
    vvRafId = window.requestAnimationFrame(handleViewportChange);
  };

  document.addEventListener('pointerdown', capturePointerPreFocus, { capture: true, passive: true });
  document.addEventListener('touchstart', capturePointerPreFocus, { capture: true, passive: true });
  document.addEventListener('focusin', onFocusIn, true);
  document.addEventListener('focusout', onFocusOut, true);
  document.addEventListener('wheel', cancelFirstFocusOnUserScroll, { capture: true, passive: true });
  const vv = window.visualViewport;
  vv?.addEventListener('resize', scheduleViewportChange);
  vv?.addEventListener('scroll', scheduleViewportChange);
  window.addEventListener('resize', scheduleViewportChange);

  return () => {
    clearScheduledScrolls();
    clearResetScrollTimers();
    cancelScrollFreezeGuard();
    lastPreFocusSnapshot = null;
    pageFocusSession.focusCount = 0;
    pageFocusSession.firstFocusedEl = null;
    pageFocusSession.firstFocusActive = false;
    pageFocusSession.forcedScrollActive = false;
    if (vvRafId !== null) {
      window.cancelAnimationFrame(vvRafId);
    }
    document.removeEventListener('pointerdown', capturePointerPreFocus, true);
    document.removeEventListener('touchstart', capturePointerPreFocus, true);
    document.removeEventListener('focusin', onFocusIn, true);
    document.removeEventListener('focusout', onFocusOut, true);
    document.removeEventListener('wheel', cancelFirstFocusOnUserScroll, true);
    vv?.removeEventListener('resize', scheduleViewportChange);
    vv?.removeEventListener('scroll', scheduleViewportChange);
    window.removeEventListener('resize', scheduleViewportChange);
    document.documentElement.style.setProperty('--mobile-kb-clearance', '0px');
  };
}

/**
 * Syncs a fixed bottom-sheet / modal backdrop and sheet panel to window.visualViewport
 * so soft keyboards on iOS/Android shrink the sheet cleanly instead of covering inputs.
 * Each open sheet tracks its own first-click focus counter (`focusCount`) and resets to 0 on close.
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
    keepKeyboardOnNonTextTap = false,
    extendSheetBehindKeyboard = false,
  } = options;

  // Register this sheet/modal with a fresh count = 0
  const preFocusedActive = document.activeElement;
  const hasPreFocusedInput =
    isEditableKeyboardControl(preFocusedActive) && sheetEl.contains(preFocusedActive);
  if (hasPreFocusedInput && pageFocusSession.firstFocusedEl === preFocusedActive) {
    pageFocusSession.focusCount = 0;
    pageFocusSession.firstFocusedEl = null;
    pageFocusSession.firstFocusActive = false;
    pageFocusSession.forcedScrollActive = false;
  }
  const overlaySession: OverlayFocusSession = {
    sheetEl,
    focusCount: hasPreFocusedInput ? 1 : 0,
    firstFocusedEl: hasPreFocusedInput ? preFocusedActive : null,
    firstFocusActive: hasPreFocusedInput,
    forcedScrollActive: false,
  };
  registeredOverlays.push(overlaySession);

  const isAndroid = /Android/i.test(navigator.userAgent || '');
  let rafId: number | null = null;
  let kbFalseTimerId: number | null = null;
  let kbCollapseLayoutTimerId: number | null = null;
  let kbReturnAnimTimerId: number | null = null;
  let wasKbOpen = false;
  let reportedKbOpen: boolean | null = null;
  let lastStableKbVvHeight = 0;
  let focusHandoffUntil = 0;
  let allowKbBlurPressedAt = 0;

  let touchStartX = 0;
  let touchStartY = 0;
  let touchMoved = false;
  let touchPreFocusSnapshot: ScrollSnapshot | null = null;
  let touchStartFocusedEditable: HTMLElement | null = null;
  let touchStartEditable: HTMLElement | null = null;
  let pendingRestoreFromTapAt = 0;
  let pendingRestoreTarget: HTMLElement | null = null;

  const extendFocusHandoff = (durationMs = 450) => {
    const now = performance.now();
    if (now - allowKbBlurPressedAt < 500) return;
    focusHandoffUntil = Math.max(focusHandoffUntil, now + durationMs);
  };

  const computeBackdropTop = (vvOffsetTop: number): number => {
    // On mobile locked shell / un-scrolled overflow:hidden overlays, iOS Safari keeps
    // `position: fixed` anchored visually; offsetting `top` by `vv.offsetTop` double-pushes
    // the sheet downward on Tap 1 and snaps upward on Tap 2 / Title.
    if (isLockedMobileShellActive() || window.scrollY === 0) {
      return 0;
    }
    return Math.max(0, Math.round(vvOffsetTop));
  };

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

  const scheduleKbCollapseCheck = (delayMs: number) => {
    clearKbCollapseLayoutTimer();
    kbCollapseLayoutTimerId = window.setTimeout(() => {
      kbCollapseLayoutTimerId = null;
      syncNow(true);
    }, Math.max(40, delayMs));
  };

  const clearKbReturnAnimation = () => {
    if (kbReturnAnimTimerId !== null) {
      window.clearTimeout(kbReturnAnimTimerId);
      kbReturnAnimTimerId = null;
    }
    backdropEl.style.transition = '';
    sheetEl.style.transition = '';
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
    kbFalseTimerId = window.setTimeout(() => {
      kbFalseTimerId = null;
      if (reportedKbOpen !== false) {
        reportedKbOpen = false;
        onKeyboardStateChange?.(false);
      }
    }, 180);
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
    const now = performance.now();
    const inFocusHandoff = now < focusHandoffUntil;
    const isExplicitBlur = now - allowKbBlurPressedAt < 900;
    const activeInSheet =
      isEditableKeyboardControl(document.activeElement) &&
      sheetEl.contains(document.activeElement);

    if (!shouldApplyMobileLayout() || !vv) {
      if (wasKbOpen && !isExplicitBlur && (inFocusHandoff || !forceCollapseLayout)) {
        if (kbCollapseLayoutTimerId === null) {
          const waitMs = inFocusHandoff
            ? Math.max(180, Math.ceil(focusHandoffUntil - now) + 30)
            : 180;
          scheduleKbCollapseCheck(waitMs);
        }
        return;
      }
      clearKbCollapseLayoutTimer();
      clearKbReturnAnimation();
      backdropEl.style.top = '';
      backdropEl.style.height = '';
      backdropEl.style.bottom = '';
      sheetEl.style.maxHeight = '';
      sheetEl.style.paddingBottom = '';
      notifyKbState(false);
      if (wasKbOpen) {
        wasKbOpen = false;
        lastStableKbVvHeight = 0;
        if (
          isAndroid &&
          activeInSheet &&
          touchStartEditable === null &&
          document.activeElement instanceof HTMLElement
        ) {
          document.activeElement.blur();
        }
        scheduleResetLockedMobileViewportScroll();
      }
      return;
    }

    const kbOpen = window.innerHeight - vv.height > 90;
    if (kbOpen) {
      clearKbCollapseLayoutTimer();
      lastObservedKbHeight = Math.round(window.innerHeight - vv.height);
    } else if (wasKbOpen) {
      // Android Back closes the soft keyboard without blurring the focused input, so
      // activeInSheet alone must never permanently block sheet collapse once vv recovers.
      if (!isExplicitBlur && (inFocusHandoff || !forceCollapseLayout)) {
        notifyKbState(false);
        if (kbCollapseLayoutTimerId === null) {
          const waitMs = inFocusHandoff
            ? Math.max(180, Math.ceil(focusHandoffUntil - now) + 30)
            : 180;
          scheduleKbCollapseCheck(waitMs);
        }
        return;
      }
    }

    const prevWasKbOpen = wasKbOpen;
    const rawVvHeight = Math.max(220, Math.round(vv.height));
    // During an input-to-input switch gap before the next input finishes focusing, ignore transient
    // upward vv.height blips so paddingBottom never drops and bounces back up. When activeInSheet
    // is already focused (e.g. QWERTY -> shorter numeric pad), apply the exact keyboard height immediately.
    if (
      kbOpen &&
      wasKbOpen &&
      inFocusHandoff &&
      !isExplicitBlur &&
      !activeInSheet &&
      lastStableKbVvHeight > 0 &&
      rawVvHeight > lastStableKbVvHeight + 12
    ) {
      scheduleKbCollapseCheck(Math.max(120, Math.ceil(focusHandoffUntil - now) + 30));
      return;
    }

    clearKbCollapseLayoutTimer();
    notifyKbState(kbOpen);

    if (kbOpen) {
      lastStableKbVvHeight = rawVvHeight;
    } else {
      lastStableKbVvHeight = 0;
    }

    const lockedMobile = isLockedMobileShellActive();
    if (lockedMobile && window.scrollY !== 0) {
      resetLockedMobileViewportScroll();
    }

    const vvTop = computeBackdropTop(vv.offsetTop);
    const effectiveSheetVvHeight = rawVvHeight;
    const isBottomSheetViewport = window.innerWidth < 640;

    if (!kbOpen) {
      const prevPadBottom = Number.parseFloat(sheetEl.style.paddingBottom) || 0;
      const isReturningFromKeyboard = wasKbOpen;
      backdropEl.style.top = '';
      backdropEl.style.height = '';
      backdropEl.style.bottom = '';
      sheetEl.style.maxHeight = '';
      if (isReturningFromKeyboard && prevPadBottom > 24) {
        clearKbReturnAnimation();
        sheetEl.style.transition =
          'max-height 250ms cubic-bezier(0.32, 0.72, 0, 1), padding-bottom 250ms cubic-bezier(0.32, 0.72, 0, 1)';
        void sheetEl.offsetHeight;
        sheetEl.style.paddingBottom = '0px';
        kbReturnAnimTimerId = window.setTimeout(() => {
          kbReturnAnimTimerId = null;
          sheetEl.style.transition = '';
          sheetEl.style.paddingBottom = '';
        }, 260);
      } else {
        clearKbReturnAnimation();
        sheetEl.style.paddingBottom = '';
      }

      const didReturnFromKeyboard = wasKbOpen;
      wasKbOpen = false;
      if (didReturnFromKeyboard) {
        if (
          isAndroid &&
          activeInSheet &&
          touchStartEditable === null &&
          document.activeElement instanceof HTMLElement
        ) {
          document.activeElement.blur();
        }
        scheduleResetLockedMobileViewportScroll();
      }
    } else {
      clearKbReturnAnimation();
      const cs = window.getComputedStyle(backdropEl);
      const padTop = Number.parseFloat(cs.paddingTop) || 0;
      const padBottom = Number.parseFloat(cs.paddingBottom) || 0;
      const nextTop = `${vvTop}px`;

      let underKeyboardExtPx = 0;
      if (extendSheetBehindKeyboard && isBottomSheetViewport) {
        if (backdropEl.style.top !== nextTop) {
          backdropEl.style.top = nextTop;
        }
        if (backdropEl.style.height !== '') {
          backdropEl.style.height = '';
        }
        if (backdropEl.style.bottom !== '0px') {
          backdropEl.style.bottom = '0px';
        }
        const layoutBottom = Math.max(
          window.innerHeight,
          document.documentElement.clientHeight,
          Math.round(backdropEl.getBoundingClientRect().bottom)
        );
        underKeyboardExtPx = Math.max(0, Math.round(layoutBottom - (vvTop + effectiveSheetVvHeight)));
      } else {
        const nextHeight = `${effectiveSheetVvHeight}px`;
        if (backdropEl.style.top !== nextTop) {
          backdropEl.style.top = nextTop;
        }
        if (backdropEl.style.height !== nextHeight) {
          backdropEl.style.height = nextHeight;
        }
        if (backdropEl.style.bottom !== 'auto') {
          backdropEl.style.bottom = 'auto';
        }
      }

      const nextPadBottom = underKeyboardExtPx > 0 ? `${underKeyboardExtPx}px` : '';
      if (sheetEl.style.paddingBottom !== nextPadBottom) {
        sheetEl.style.paddingBottom = nextPadBottom;
      }

      const availableInnerHeight = Math.max(180, effectiveSheetVvHeight - padTop - padBottom);
      const targetMaxHeight = Math.floor(availableInnerHeight - 4) + underKeyboardExtPx;
      const nextMaxHeight = `${Math.max(180, targetMaxHeight)}px`;
      if (sheetEl.style.maxHeight !== nextMaxHeight) {
        sheetEl.style.maxHeight = nextMaxHeight;
      }
      wasKbOpen = true;
    }

    const active = document.activeElement;
    if (sheetEl.contains(active) && isEditableKeyboardControl(active)) {
      if (
        isFirstFocusScrollAllowed(active) ||
        (kbOpen &&
          !prevWasKbOpen &&
          !isElementComfortablyVisibleInVisualViewport(active, { predictKeyboard: false }))
      ) {
        scrollElementIntoVisualViewport(active, {
          behavior: 'auto',
          predictKeyboard: !kbOpen,
        });
      }
    }
  };

  const scheduleSync = () => {
    const vvCur = window.visualViewport;
    if (isLockedMobileShellActive() && window.scrollY !== 0) {
      resetLockedMobileViewportScroll();
    }
    if (
      vvCur &&
      backdropEl.style.bottom === 'auto' &&
      shouldApplyMobileLayout() &&
      (kbReturnAnimTimerId === null || window.innerHeight - vvCur.height > 90)
    ) {
      const immediateTop = `${computeBackdropTop(vvCur.offsetTop)}px`;
      if (backdropEl.style.top !== immediateTop) {
        backdropEl.style.top = immediateTop;
      }
    }
    if (rafId !== null) return;
    rafId = window.requestAnimationFrame(() => syncNow(false));
  };

  const onSheetTouchStartCapture = (e: TouchEvent) => {
    if (e.touches.length !== 1) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
    touchMoved = false;
    touchPreFocusSnapshot = null;

    if (isKbBlurAllowedTarget(e.target, sheetEl)) {
      allowKbBlurPressedAt = performance.now();
      focusHandoffUntil = 0;
      touchStartEditable = null;
      touchStartFocusedEditable = null;
      pendingRestoreFromTapAt = 0;
      pendingRestoreTarget = null;
      return;
    }

    const activeAtTouchStart = document.activeElement;
    touchStartFocusedEditable =
      keepKeyboardOnNonTextTap &&
      isEditableKeyboardControl(activeAtTouchStart) &&
      sheetEl.contains(activeAtTouchStart)
        ? activeAtTouchStart
        : null;
    pendingRestoreFromTapAt = 0;
    pendingRestoreTarget = null;

    const editable = resolveEditableKeyboardTarget(e.target, sheetEl);
    touchStartEditable = editable;
    if (wasKbOpen && (editable || keepKeyboardOnNonTextTap)) {
      extendFocusHandoff(480);
    }

    if (overlaySession.focusCount >= 1 && editable) {
      const snap = captureScrollSnapshot(sheetEl);
      touchPreFocusSnapshot = snap;
      lastPreFocusSnapshot = { snapshot: snap, at: performance.now(), target: editable };
    }
  };

  const onSheetTouchMoveCapture = (e: TouchEvent) => {
    if (e.touches.length !== 1 || touchMoved) return;
    const dx = Math.abs(e.touches[0].clientX - touchStartX);
    const dy = Math.abs(e.touches[0].clientY - touchStartY);
    const slop = touchStartEditable ? 14 : 7;
    if (dx > slop || dy > slop) {
      touchMoved = true;
      touchPreFocusSnapshot = null;
      overlaySession.firstFocusActive = false;
      overlaySession.forcedScrollActive = false;
      clearScheduledScrolls();
      cancelScrollFreezeGuard();
    }
  };

  const onSheetTouchEndCapture = (e: TouchEvent) => {
    const snap = touchPreFocusSnapshot;
    const prevFocusedEditable = touchStartFocusedEditable;
    touchPreFocusSnapshot = null;
    touchStartFocusedEditable = null;
    touchStartEditable = null;
    if (touchMoved || e.changedTouches.length !== 1) return;
    if (!isMobileKeyboardEnvironment()) return;

    const editable = resolveEditableKeyboardTarget(e.target, sheetEl);
    if (!editable) {
      if (keepKeyboardOnNonTextTap) {
        const activeNow = document.activeElement;
        const targetEditable =
          (isEditableKeyboardControl(activeNow) && sheetEl.contains(activeNow)
            ? activeNow
            : null) ??
          (prevFocusedEditable &&
          prevFocusedEditable.isConnected &&
          sheetEl.contains(prevFocusedEditable)
            ? prevFocusedEditable
            : null);

        if (targetEditable && !isKbBlurAllowedTarget(e.target, sheetEl)) {
          extendFocusHandoff(520);
          // Prevent iOS Safari native blur between touchend and delayed click on non-text controls
          if (e.cancelable) {
            e.preventDefault();
          }
          if (document.activeElement !== targetEditable && targetEditable.isConnected) {
            try {
              targetEditable.focus({ preventScroll: true });
            } catch {
              targetEditable.focus();
            }
          }
          const ctrl = findClickableNonTextControl(e.target, sheetEl);
          if (ctrl) {
            pendingRestoreTarget = targetEditable;
            pendingRestoreFromTapAt = performance.now();
            ctrl.click();
            pendingRestoreTarget = null;
            pendingRestoreFromTapAt = 0;

            const afterActive = document.activeElement;
            if (!(isEditableKeyboardControl(afterActive) && sheetEl.contains(afterActive))) {
              const fallback = targetEditable.isConnected
                ? targetEditable
                : findFallbackEditableInSheet(sheetEl);
              if (fallback) {
                try {
                  fallback.focus({ preventScroll: true });
                } catch {
                  fallback.focus();
                }
              }
            }
          } else {
            const nonTextSnap = captureScrollSnapshot(sheetEl);
            if (overlaySession.focusCount >= 1) {
              armScrollFreezeGuard(nonTextSnap, 320);
            }
          }
        }
      }
      return;
    }

    if (wasKbOpen || overlaySession.focusCount >= 1) {
      extendFocusHandoff(480);
    }

    const vvCur = window.visualViewport;
    const kbOpenNow = Boolean(vvCur && window.innerHeight - vvCur.height > 90);
    const alreadyComfortablyVisible = isElementComfortablyVisibleInVisualViewport(editable, {
      predictKeyboard: !kbOpenNow,
    });
    const isSubsequentFocus = overlaySession.focusCount >= 1;

    if (isSubsequentFocus) {
      const activeSnap = snap ?? captureScrollSnapshot(sheetEl);
      lastPreFocusSnapshot = { snapshot: activeSnap, at: performance.now(), target: editable };

      if (document.activeElement === editable) {
        if (alreadyComfortablyVisible) {
          armScrollFreezeGuard(activeSnap, 320);
        } else {
          cancelScrollFreezeGuard();
          scheduleKeyboardScrollIntoView(editable, { force: true });
        }
        return;
      }

      if (alreadyComfortablyVisible) {
        // Keep scroll pinned across field switches only when the target field is already visible
        armScrollFreezeGuard(activeSnap, 360);
      } else {
        cancelScrollFreezeGuard();
      }
    } else if (document.activeElement === editable) {
      if (!alreadyComfortablyVisible) {
        cancelScrollFreezeGuard();
        scheduleKeyboardScrollIntoView(editable, { force: true });
      }
      return;
    }

    // Focus synchronously with preventScroll on both Tap 1 and subsequent taps so iOS Safari
    // cannot pan visualViewport.offsetTop; onFocusIn scrolls the inner body cleanly whenever needed.
    if (e.cancelable) {
      e.preventDefault();
    }
    try {
      editable.focus({ preventScroll: true });
    } catch {
      editable.focus();
    }
  };

  const onSheetMouseDownCapture = (e: MouseEvent) => {
    if (e.button !== 0) return;
    if (isKbBlurAllowedTarget(e.target, sheetEl)) {
      allowKbBlurPressedAt = performance.now();
      focusHandoffUntil = 0;
      return;
    }
    if (!keepKeyboardOnNonTextTap) return;
    if (resolveEditableKeyboardTarget(e.target, sheetEl)) {
      if (wasKbOpen) extendFocusHandoff(480);
      return;
    }
    const activeNow = document.activeElement;
    if (isEditableKeyboardControl(activeNow) && sheetEl.contains(activeNow)) {
      extendFocusHandoff(480);
      e.preventDefault();
    }
  };

  const onSheetClick = (e: MouseEvent) => {
    if (!keepKeyboardOnNonTextTap) return;
    const targetEditable = pendingRestoreTarget;
    const armedAt = pendingRestoreFromTapAt;
    pendingRestoreTarget = null;
    pendingRestoreFromTapAt = 0;
    if (!targetEditable || performance.now() - armedAt > 750) return;
    if (!targetEditable.isConnected || !sheetEl.contains(targetEditable)) return;
    if (isKbBlurAllowedTarget(e.target, sheetEl)) return;
    const activeNow = document.activeElement;
    if (isEditableKeyboardControl(activeNow) && sheetEl.contains(activeNow)) return;
    extendFocusHandoff(420);
    const snap = captureScrollSnapshot(sheetEl);
    if (overlaySession.focusCount >= 1) {
      armScrollFreezeGuard(snap, 320);
    }
    try {
      targetEditable.focus({ preventScroll: true });
    } catch {
      targetEditable.focus();
    }
  };

  const onSheetFocusOut = (e: FocusEvent) => {
    if (!wasKbOpen) return;
    if (e.relatedTarget && isKbBlurAllowedTarget(e.relatedTarget, sheetEl)) {
      allowKbBlurPressedAt = performance.now();
      focusHandoffUntil = 0;
      return;
    }
    if (e.relatedTarget && isEditableKeyboardControl(e.relatedTarget) && sheetEl.contains(e.relatedTarget)) {
      extendFocusHandoff(420);
      return;
    }
    if (performance.now() - allowKbBlurPressedAt > 600) {
      extendFocusHandoff(280);
      if (kbCollapseLayoutTimerId === null) {
        scheduleKbCollapseCheck(310);
      }
    }
  };

  const onSheetFocusIn = (e: FocusEvent) => {
    if (isEditableKeyboardControl(e.target) && (wasKbOpen || overlaySession.focusCount >= 1)) {
      extendFocusHandoff(420);
    }
    clearKbCollapseLayoutTimer();
    scheduleSync();
  };

  syncNow(true);
  const vv = window.visualViewport;
  vv?.addEventListener('resize', scheduleSync);
  vv?.addEventListener('scroll', scheduleSync);
  window.addEventListener('resize', scheduleSync);
  sheetEl.addEventListener('touchstart', onSheetTouchStartCapture, { capture: true, passive: true });
  sheetEl.addEventListener('touchmove', onSheetTouchMoveCapture, { capture: true, passive: true });
  sheetEl.addEventListener('touchend', onSheetTouchEndCapture, { capture: true, passive: false });
  sheetEl.addEventListener('mousedown', onSheetMouseDownCapture, { capture: true, passive: false });
  sheetEl.addEventListener('click', onSheetClick);
  sheetEl.addEventListener('focusout', onSheetFocusOut);
  sheetEl.addEventListener('focusin', onSheetFocusIn);

  return () => {
    clearKbFalseTimer();
    clearKbCollapseLayoutTimer();
    clearKbReturnAnimation();
    clearScheduledScrolls();
    cancelScrollFreezeGuard();
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
    }
    vv?.removeEventListener('resize', scheduleSync);
    vv?.removeEventListener('scroll', scheduleSync);
    window.removeEventListener('resize', scheduleSync);
    sheetEl.removeEventListener('touchstart', onSheetTouchStartCapture, true);
    sheetEl.removeEventListener('touchmove', onSheetTouchMoveCapture, true);
    sheetEl.removeEventListener('touchend', onSheetTouchEndCapture, true);
    sheetEl.removeEventListener('mousedown', onSheetMouseDownCapture, true);
    sheetEl.removeEventListener('click', onSheetClick);
    sheetEl.removeEventListener('focusout', onSheetFocusOut);
    sheetEl.removeEventListener('focusin', onSheetFocusIn);
    backdropEl.style.top = '';
    backdropEl.style.height = '';
    backdropEl.style.bottom = '';
    sheetEl.style.maxHeight = '';
    sheetEl.style.paddingBottom = '';
    notifyKbState(false, true);

    // Reset focus counter to 0 when the edit sheet/modal closes
    overlaySession.focusCount = 0;
    overlaySession.firstFocusedEl = null;
    overlaySession.firstFocusActive = false;
    overlaySession.forcedScrollActive = false;
    const idx = registeredOverlays.indexOf(overlaySession);
    if (idx !== -1) {
      registeredOverlays.splice(idx, 1);
    }

    const active = document.activeElement as HTMLElement | null;
    if (active && sheetEl.contains(active) && typeof active.blur === 'function') {
      active.blur();
    }
    scheduleResetLockedMobileViewportScroll();
  };
}
