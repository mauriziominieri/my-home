export interface OverlayVisualViewportOptions {
  mobileBreakpoint?: 'sm' | 'md' | 'always';
  /** Apply when virtual keyboard shrinks visualViewport even above breakpoint (e.g. phone landscape). */
  expandWhenKeyboardOpen?: boolean;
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

let activeScrollTimers: number[] = [];
let activeRafId: number | null = null;
let currentTargetEl: HTMLElement | null = null;

function clearScheduledScrolls(): void {
  if (activeRafId !== null && typeof window !== 'undefined') {
    window.cancelAnimationFrame(activeRafId);
    activeRafId = null;
  }
  if (activeScrollTimers.length > 0 && typeof window !== 'undefined') {
    for (const id of activeScrollTimers) {
      window.clearTimeout(id);
    }
    activeScrollTimers = [];
  }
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

export function scrollElementIntoVisualViewport(
  el: HTMLElement,
  options?: { behavior?: ScrollBehavior }
): void {
  if (typeof window === 'undefined' || !el.isConnected) return;
  if (!isMobileKeyboardEnvironment()) return;
  if (el.closest('[data-no-kb-scroll="true"]')) return;

  const vv = window.visualViewport;
  const vvTop = vv ? vv.offsetTop : 0;
  const vvHeight = vv ? vv.height : window.innerHeight;
  const vvBottom = vvTop + vvHeight;
  const behavior: ScrollBehavior = options?.behavior ?? 'smooth';

  const ancestors = findScrollableAncestors(el);
  if (ancestors.length === 0) return;

  const rootScroller =
    (document.scrollingElement as HTMLElement | null) || document.documentElement;

  for (const container of ancestors) {
    const elRect = el.getBoundingClientRect();
    if (elRect.width === 0 && elRect.height === 0) continue;

    const isRoot =
      container === rootScroller ||
      container === document.documentElement ||
      container === document.body;

    let bandTop: number;
    let bandBottom: number;

    if (isRoot) {
      const stickyTop = getStickyHeaderObstructionBottom(vvTop, vvHeight);
      bandTop = Math.max(vvTop + 12, stickyTop > 0 ? stickyTop + 10 : vvTop + 12);
      bandBottom = vvBottom - 16;
    } else {
      const cRect = container.getBoundingClientRect();
      const stickyTop =
        container.tagName === 'MAIN'
          ? getStickyHeaderObstructionBottom(vvTop, vvHeight)
          : 0;
      bandTop = Math.max(
        cRect.top + 8,
        vvTop + 10,
        stickyTop > 0 ? stickyTop + 8 : cRect.top + 8
      );
      bandBottom = Math.min(cRect.bottom - 10, vvBottom - 16);
    }

    const bandHeight = bandBottom - bandTop;
    if (bandHeight < 36) continue;

    const comfortTop = bandTop + 8;
    const comfortBottom = bandBottom - 12;

    if (elRect.top >= comfortTop && elRect.bottom <= comfortBottom) {
      continue;
    }

    let delta = 0;
    if (elRect.height > bandHeight * 0.65) {
      // Very tall control (e.g. multi-line textarea): bring top edge into view cleanly
      if (elRect.top < comfortTop) {
        delta = elRect.top - comfortTop;
      } else if (elRect.bottom > comfortBottom) {
        delta = Math.min(elRect.top - comfortTop, elRect.bottom - comfortBottom);
      }
    } else {
      // Normal input row: place slightly above vertical center so adjacent labels & keyboard edge stay clear
      const targetCenter = bandTop + bandHeight * 0.44;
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
      if (typeof container.scrollTo === 'function') {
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

export function scheduleKeyboardScrollIntoView(el: HTMLElement | null | undefined): void {
  if (!el || typeof window === 'undefined') return;
  if (!isMobileKeyboardEnvironment()) return;

  clearScheduledScrolls();
  currentTargetEl = el;

  const attempt = (behavior: ScrollBehavior) => {
    const target = currentTargetEl;
    if (!target || !target.isConnected) return;
    if (document.activeElement !== target) return;
    scrollElementIntoVisualViewport(target, { behavior });
  };

  activeRafId = window.requestAnimationFrame(() => {
    activeRafId = null;
    attempt('smooth');
  });

  // Catch asynchronous mobile soft-keyboard slide-up & autofill toolbar height transitions
  const delays = [90, 210, 360, 540];
  activeScrollTimers = delays.map((ms) =>
    window.setTimeout(() => {
      attempt('smooth');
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

  const kbInset = Math.round(window.innerHeight - (vv.offsetTop + vv.height));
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

  const onFocusIn = (e: FocusEvent) => {
    const target = e.target;
    if (!isEditableKeyboardControl(target)) {
      updateKeyboardClearanceVar();
      return;
    }
    updateKeyboardClearanceVar();
    scheduleKeyboardScrollIntoView(target);
  };

  const onFocusOut = () => {
    window.setTimeout(() => {
      if (!isEditableKeyboardControl(document.activeElement)) {
        clearScheduledScrolls();
        currentTargetEl = null;
      }
      updateKeyboardClearanceVar();
    }, 60);
  };

  const handleViewportChange = () => {
    vvRafId = null;
    updateKeyboardClearanceVar();
    const active = document.activeElement;
    if (isEditableKeyboardControl(active)) {
      scrollElementIntoVisualViewport(active, { behavior: 'smooth' });
      scheduleKeyboardScrollIntoView(active);
    }
  };

  const scheduleViewportChange = () => {
    if (vvRafId !== null) return;
    vvRafId = window.requestAnimationFrame(handleViewportChange);
  };

  document.addEventListener('focusin', onFocusIn, true);
  document.addEventListener('focusout', onFocusOut, true);
  const vv = window.visualViewport;
  vv?.addEventListener('resize', scheduleViewportChange);
  vv?.addEventListener('scroll', scheduleViewportChange);
  window.addEventListener('resize', scheduleViewportChange);

  return () => {
    clearScheduledScrolls();
    currentTargetEl = null;
    if (vvRafId !== null) {
      window.cancelAnimationFrame(vvRafId);
    }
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
 * and automatically scrolls any focused input inside the sheet into view.
 */
export function attachOverlayVisualViewportSync(
  backdropEl: HTMLElement,
  sheetEl: HTMLElement,
  options: OverlayVisualViewportOptions = {}
): () => void {
  if (typeof window === 'undefined') return () => {};
  const { mobileBreakpoint = 'always', expandWhenKeyboardOpen = true } = options;

  let rafId: number | null = null;

  const shouldApplyMobileLayout = () => {
    const vv = window.visualViewport;
    const kbOpen = expandWhenKeyboardOpen && Boolean(vv && vv.height < window.innerHeight - 90);
    if (kbOpen) return true;
    if (mobileBreakpoint === 'sm') return window.innerWidth < 640;
    if (mobileBreakpoint === 'md') return window.innerWidth < 768;
    return true;
  };

  const syncNow = () => {
    rafId = null;
    const vv = window.visualViewport;
    if (!shouldApplyMobileLayout() || !vv) {
      backdropEl.style.top = '';
      backdropEl.style.height = '';
      backdropEl.style.bottom = '';
      sheetEl.style.maxHeight = '';
      return;
    }

    const vvTop = Math.max(0, Math.round(vv.offsetTop));
    const vvHeight = Math.max(220, Math.round(vv.height));
    const kbOpen = window.innerHeight - vv.height > 90;

    backdropEl.style.top = `${vvTop}px`;
    backdropEl.style.height = `${vvHeight}px`;
    backdropEl.style.bottom = 'auto';
    sheetEl.style.maxHeight = `${Math.max(200, Math.round(vvHeight * (kbOpen ? 0.96 : 0.94)))}px`;

    const active = document.activeElement;
    if (isEditableKeyboardControl(active) && sheetEl.contains(active)) {
      scrollElementIntoVisualViewport(active, { behavior: 'smooth' });
    }
  };

  const scheduleSync = () => {
    if (rafId !== null) return;
    rafId = window.requestAnimationFrame(syncNow);
  };

  syncNow();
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
}
