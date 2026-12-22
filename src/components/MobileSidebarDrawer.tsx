import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { LucideIcon } from 'lucide-react';
import { BookOpen, Camera, Home, LogOut, Settings, X } from 'lucide-react';
import type { NavSection } from '../types/home';
import { triggerHaptic } from '../utils/haptics';
import { attachOverlayTouchScrollContainment } from '../utils/mobileKeyboardScroll';
import { PWAInstallButton } from './PWAInstallPrompt';

export interface MobileDrawerNavItem {
  id: NavSection;
  label: string;
  icon: LucideIcon;
}

export interface MobileSidebarDrawerUser {
  displayName?: string | null;
  email?: string | null;
}

export interface MobileSidebarDrawerProps {
  open: boolean;
  onClose: () => void;
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  dailyItems: readonly MobileDrawerNavItem[];
  homeItems: readonly MobileDrawerNavItem[];
  moreItems: readonly MobileDrawerNavItem[];
  dueRemindersCount: number;
  hasWhatsappBotAlert: boolean;
  user: MobileSidebarDrawerUser | null;
  avatarUrl?: string | null;
  onEditAvatar?: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

function getUserInitials(user: MobileSidebarDrawerUser | null): string {
  const source = (user?.displayName || user?.email || 'P').trim();
  if (!source) return 'P';
  const parts = source
    .replace(/@.*$/, '')
    .split(/[\s._-]+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export const MobileSidebarDrawer: React.FC<MobileSidebarDrawerProps> = ({
  open,
  onClose,
  activeNav,
  onSelectNav,
  dailyItems,
  homeItems,
  moreItems,
  dueRemindersCount,
  hasWhatsappBotAlert,
  user,
  avatarUrl,
  onEditAvatar,
  onSignIn,
  onSignOut,
}) => {
  const [rendered, setRendered] = useState(open);
  const [visible, setVisible] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (open) {
      setRendered(true);
      let raf2: number | null = null;
      const raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          setVisible(true);
        });
      });
      return () => {
        window.cancelAnimationFrame(raf1);
        if (raf2 !== null) window.cancelAnimationFrame(raf2);
      };
    }

    setVisible(false);
    const timer = window.setTimeout(() => {
      setRendered(false);
    }, 240);
    return () => window.clearTimeout(timer);
  }, [open]);

  // Escape key dismissal
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  // Touch-scroll containment behind the drawer while open (without mutating html/body height on iOS Safari)
  useEffect(() => {
    if (!rendered) return;
    const containerEl = containerRef.current;
    const detachTouch = containerEl
      ? attachOverlayTouchScrollContainment(containerEl)
      : undefined;
    return () => {
      detachTouch?.();
    };
  }, [rendered]);

  // Swipe-left-to-dismiss touch physics on the drawer panel
  useEffect(() => {
    if (!rendered || !open) return;
    const drawerEl = drawerRef.current;
    const backdropEl = backdropRef.current;
    if (!drawerEl) return;

    let tracking = false;
    let axisLocked: 'horizontal' | 'vertical' | null = null;
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let lastOffset = 0;
    let isClosing = false;
    let closeTimer: number | null = null;
    let resetTimer: number | null = null;

    const clearInlineDrag = () => {
      drawerEl.style.transition = '';
      drawerEl.style.transform = '';
      drawerEl.style.willChange = '';
      if (backdropEl) {
        backdropEl.style.transition = '';
        backdropEl.style.opacity = '';
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || isClosing) return;
      const touch = e.touches[0];
      tracking = true;
      axisLocked = null;
      startX = touch.clientX;
      startY = touch.clientY;
      startTime = performance.now();
      lastOffset = 0;
      if (resetTimer !== null) {
        window.clearTimeout(resetTimer);
        resetTimer = null;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!tracking || isClosing || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;

      if (axisLocked === null) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (dx < -4 && Math.abs(dx) > Math.abs(dy) * 1.15) {
          axisLocked = 'horizontal';
          drawerEl.style.transition = 'none';
          drawerEl.style.willChange = 'transform';
          if (backdropEl) backdropEl.style.transition = 'none';
        } else {
          axisLocked = 'vertical';
          tracking = false;
          return;
        }
      }

      if (axisLocked !== 'horizontal') return;
      if (e.cancelable) e.preventDefault();

      const clampedDx = Math.min(0, dx);
      lastOffset = clampedDx;
      drawerEl.style.transform = `translate3d(${clampedDx}px, 0, 0)`;

      if (backdropEl) {
        const width = Math.max(drawerEl.getBoundingClientRect().width, 240);
        const ratio = Math.max(0, 1 - Math.abs(clampedDx) / width);
        backdropEl.style.opacity = String(ratio);
      }
    };

    const finishDrag = () => {
      if (!tracking || isClosing) return;
      tracking = false;
      if (axisLocked !== 'horizontal') return;
      axisLocked = null;

      const elapsed = Math.max(performance.now() - startTime, 16);
      const velocity = lastOffset / elapsed; // negative when swiping left
      const width = Math.max(drawerEl.getBoundingClientRect().width, 240);
      const shouldDismiss =
        lastOffset < -Math.min(84, width * 0.28) || (velocity < -0.35 && lastOffset < -20);

      if (shouldDismiss) {
        isClosing = true;
        triggerHaptic('light');
        drawerEl.style.transition = 'transform 190ms cubic-bezier(0.32, 0.72, 0, 1)';
        drawerEl.style.transform = 'translate3d(calc(-100% - 28px), 0, 0)';
        if (backdropEl) {
          backdropEl.style.transition = 'opacity 190ms ease-out';
          backdropEl.style.opacity = '0';
        }
        closeTimer = window.setTimeout(() => {
          clearInlineDrag();
          onCloseRef.current();
        }, 185);
      } else {
        drawerEl.style.transition = 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)';
        drawerEl.style.transform = 'translate3d(0, 0, 0)';
        if (backdropEl) {
          backdropEl.style.transition = 'opacity 200ms ease-out';
          backdropEl.style.opacity = '';
        }
        resetTimer = window.setTimeout(() => {
          clearInlineDrag();
        }, 230);
      }
    };

    drawerEl.addEventListener('touchstart', onTouchStart, { passive: true });
    drawerEl.addEventListener('touchmove', onTouchMove, { passive: false });
    drawerEl.addEventListener('touchend', finishDrag, { passive: true });
    drawerEl.addEventListener('touchcancel', finishDrag, { passive: true });

    return () => {
      drawerEl.removeEventListener('touchstart', onTouchStart);
      drawerEl.removeEventListener('touchmove', onTouchMove);
      drawerEl.removeEventListener('touchend', finishDrag);
      drawerEl.removeEventListener('touchcancel', finishDrag);
      if (closeTimer !== null) window.clearTimeout(closeTimer);
      if (resetTimer !== null) window.clearTimeout(resetTimer);
      clearInlineDrag();
    };
  }, [rendered, open]);

  const handleSelectSection = useCallback(
    (id: NavSection) => {
      triggerHaptic('selection');
      onSelectNav(id);
      onClose();
    },
    [onClose, onSelectNav]
  );

  if (!rendered || typeof document === 'undefined') {
    return null;
  }

  const userInitials = getUserInitials(user);

  const renderPrimaryRow = (item: MobileDrawerNavItem) => {
    const Icon = item.icon;
    const active = activeNav === item.id;
    const badgeCount = item.id === 'promemoria' ? dueRemindersCount : 0;
    const showWaAlert = item.id === 'promemoria' && hasWhatsappBotAlert;

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleSelectSection(item.id)}
        className={`w-full min-h-[44px] flex items-center justify-between gap-2.5 px-2 py-1.5 rounded-[14px] text-[13.5px] transition-all duration-150 active:scale-[0.985] ${
          active
            ? 'bg-brand-500/[0.13] dark:bg-brand-400/[0.16] text-brand-700 dark:text-brand-200 font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
            : 'text-slate-700 dark:text-stone-200 font-medium hover:bg-stone-900/[0.045] dark:hover:bg-white/[0.06]'
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <span
            className={`w-7 h-7 rounded-[10px] inline-flex items-center justify-center shrink-0 transition-colors ${
              active
                ? 'bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950 shadow-xs'
                : 'bg-[var(--surface-card-light)]/90 dark:bg-white/[0.07] text-slate-500 dark:text-stone-300 shadow-[0_1px_2px_rgba(15,23,42,0.05)] dark:shadow-none'
            }`}
          >
            <Icon className="w-[15px] h-[15px]" strokeWidth={active ? 2.25 : 2} />
          </span>
          <span className="truncate">{item.label}</span>
        </span>
        {(badgeCount > 0 || showWaAlert) && (
          <span
            className={`text-[11px] font-mono font-semibold tabular-nums px-1.5 py-0.5 rounded-md ${
              showWaAlert
                ? 'bg-rose-500/12 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300'
                : 'bg-amber-500/12 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300'
            }`}
          >
            {showWaAlert && badgeCount === 0 ? 'WA!' : badgeCount}
          </span>
        )}
      </button>
    );
  };

  return createPortal(
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label="Menu di navigazione"
      className="fixed inset-0 z-[95] md:hidden flex pt-[max(1rem,calc(env(safe-area-inset-top)+0.85rem))] pb-[max(0.875rem,calc(env(safe-area-inset-bottom)+0.35rem))] pl-[max(0.625rem,env(safe-area-inset-left))] pr-4"
    >
      {/* Dimmed blurred backdrop */}
      <div
        ref={backdropRef}
        onClick={() => {
          triggerHaptic('light');
          onClose();
        }}
        className={`fixed inset-0 touch-none bg-stone-950/40 dark:bg-black/62 backdrop-blur-[4px] transition-opacity duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          visible ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Floating Liquid Glass Sidebar Sheet */}
      <div
        ref={drawerRef}
        className={`relative z-[1] w-[min(19.5rem,calc(100vw-2rem))] h-full flex flex-col overflow-hidden rounded-[28px] backdrop-blur-xl bg-[color-mix(in_srgb,var(--surface-canvas)_92%,#ffffff_8%)] dark:bg-[color-mix(in_srgb,var(--surface-canvas)_93%,#ffffff_7%)] border border-slate-200/80 dark:border-white/[0.12] ring-1 ring-slate-900/[0.06] dark:ring-black/40 shadow-[0_24px_56px_-12px_rgba(15,23,42,0.28),0_8px_20px_-4px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.45)] dark:shadow-[0_26px_60px_-10px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.12)] transition-transform duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          visible ? 'translate-x-0' : '-translate-x-[calc(100%+2rem)]'
        }`}
      >
        {/* Clean Borderless Header */}
        <div className="shrink-0 px-4 pt-3.5 pb-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => handleSelectSection('home')}
            className="inline-flex items-center gap-2.5 min-h-[40px] rounded-xl pr-2 active:scale-[0.98] transition-transform"
          >
            <span className="w-8 h-8 rounded-[11px] inline-flex items-center justify-center shrink-0 bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950 shadow-xs">
              <Home className="w-4 h-4" strokeWidth={2.2} />
            </span>
            <span className="font-bold tracking-tight text-slate-900 dark:text-stone-50 text-[16px]">
              my-home
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onClose();
            }}
            aria-label="Chiudi menu"
            className="w-10 h-10 inline-flex items-center justify-center rounded-full bg-stone-900/[0.05] dark:bg-white/[0.08] hover:bg-stone-900/[0.09] dark:hover:bg-white/[0.13] text-slate-600 dark:text-stone-300 active:scale-95 transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Navigation Sections (no hard horizontal lines) */}
        <nav className="flex-1 min-h-0 px-3 pt-1 pb-2 space-y-3.5 overflow-y-auto overflow-x-hidden overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="space-y-1">
            <div className="px-2 pb-0.5 text-[11px] font-semibold tracking-tight text-slate-400 dark:text-stone-400">
              Quotidiano
            </div>
            <div className="rounded-2xl p-1 space-y-0.5 bg-stone-900/[0.035] dark:bg-white/[0.04]">
              {dailyItems.map(renderPrimaryRow)}
            </div>
          </div>

          <div className="space-y-1">
            <div className="px-2 pb-0.5 text-[11px] font-semibold tracking-tight text-slate-400 dark:text-stone-400">
              Gestione casa
            </div>
            <div className="rounded-2xl p-1 space-y-0.5 bg-stone-900/[0.035] dark:bg-white/[0.04]">
              {homeItems.map(renderPrimaryRow)}
            </div>
          </div>

          <div className="space-y-1">
            <div className="px-2 pb-0.5 text-[11px] font-semibold tracking-tight text-slate-400 dark:text-stone-400">
              Altre sezioni
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {moreItems.map((item, idx) => {
                const Icon = item.icon;
                const active = activeNav === item.id;
                const isLastOdd = moreItems.length % 2 === 1 && idx === moreItems.length - 1;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectSection(item.id)}
                    className={`${
                      isLastOdd ? 'col-span-2' : ''
                    } min-h-[44px] flex items-center gap-2 px-2.5 py-2 rounded-2xl text-[13px] transition-all duration-150 active:scale-[0.98] ${
                      active
                        ? 'bg-brand-500/[0.14] dark:bg-brand-400/[0.18] text-brand-700 dark:text-brand-200 font-semibold'
                        : 'bg-stone-900/[0.035] dark:bg-white/[0.045] hover:bg-stone-900/[0.06] dark:hover:bg-white/[0.08] text-slate-700 dark:text-stone-200 font-medium'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-lg inline-flex items-center justify-center shrink-0 transition-colors ${
                        active
                          ? 'bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950'
                          : 'bg-[var(--surface-card-light)]/90 dark:bg-white/[0.07] text-slate-500 dark:text-stone-300'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" strokeWidth={active ? 2.25 : 2} />
                    </span>
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        {/* Bottom Thumb-Zone Dock: Quick Utilities, PWA Install & Account Card */}
        <div className="shrink-0 px-3 pt-1.5 pb-3 space-y-2">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => handleSelectSection('info')}
              className={`min-h-[44px] flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-2xl transition-all active:scale-[0.98] whitespace-nowrap ${
                activeNav === 'info'
                  ? 'bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950 shadow-xs'
                  : 'bg-stone-900/[0.045] dark:bg-white/[0.06] text-slate-700 dark:text-stone-200 hover:bg-stone-900/[0.08] dark:hover:bg-white/[0.10]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>Info Utili</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectSection('impostazioni')}
              className={`min-h-[44px] flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-2xl transition-all active:scale-[0.98] whitespace-nowrap ${
                activeNav === 'impostazioni'
                  ? 'bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950 shadow-xs'
                  : 'bg-stone-900/[0.045] dark:bg-white/[0.06] text-slate-700 dark:text-stone-200 hover:bg-stone-900/[0.08] dark:hover:bg-white/[0.10]'
              }`}
            >
              <Settings className="w-3.5 h-3.5 shrink-0" />
              <span>Impostazioni</span>
            </button>
          </div>

          <PWAInstallButton variant="drawer" />

          {user ? (
            <div className="flex items-center justify-between gap-2 p-2 pl-2.5 rounded-2xl bg-stone-900/[0.04] dark:bg-white/[0.05]">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onClose();
                    onEditAvatar?.();
                  }}
                  aria-label="Imposta foto profilo"
                  title="Imposta foto profilo"
                  className="group/avatar relative w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 text-[11px] font-bold tracking-tight bg-brand-600/14 text-brand-700 dark:bg-brand-400/20 dark:text-brand-200 ring-1 ring-brand-500/20 dark:ring-brand-400/30 active:scale-95 transition-transform"
                >
                  <span className="w-full h-full rounded-full overflow-hidden inline-flex items-center justify-center">
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={user.displayName || 'Profilo'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>{userInitials}</span>
                    )}
                  </span>
                  <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[var(--surface-card-light)] dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong ring-1 ring-[var(--surface-canvas)] flex items-center justify-center shadow-2xs">
                    <Camera className="w-2.5 h-2.5 text-brand-600 dark:text-brand-400" />
                  </span>
                </button>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
                    {user.displayName || 'Proprietario'}
                  </div>
                  {user.email && (
                    <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                      {user.email}
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onClose();
                  onSignOut();
                }}
                aria-label="Esci"
                title="Esci"
                className="min-h-[40px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-300 bg-rose-500/[0.08] hover:bg-rose-500/[0.14] dark:bg-rose-400/[0.10] dark:hover:bg-rose-400/[0.18] rounded-xl active:scale-95 transition-all shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Esci</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onClose();
                onSignIn();
              }}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 dark:text-slate-950 dark:bg-brand-400 dark:hover:bg-brand-300 rounded-2xl shadow-xs active:scale-[0.985] transition-all"
            >
              <span>Accedi con Google</span>
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
