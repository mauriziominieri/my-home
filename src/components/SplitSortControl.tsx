import React from 'react';
import { ArrowDown, ArrowUp, ChevronDown } from 'lucide-react';
import { triggerHaptic } from '../utils/haptics';

export type SplitSortDirection = 'asc' | 'desc';

export interface SplitSortOption<K extends string = string> {
  key: K;
  label: string;
  shortLabel?: string;
  defaultDir?: SplitSortDirection;
  ascLabel?: string;
  descLabel?: string;
}

interface SplitSortControlProps<K extends string> {
  value: K;
  direction: SplitSortDirection;
  options: readonly SplitSortOption<K>[];
  onChangeKey: (key: K, defaultDir: SplitSortDirection) => void;
  onToggleDirection: () => void;
  onOpenOptions?: () => void;
  ariaLabel?: string;
  directionAriaLabel?: string;
  size?: 'sm' | 'md';
  className?: string;
  arrowClassName?: string;
  warmSurface?: boolean;
}

export function SplitSortControl<K extends string>({
  value,
  direction,
  options,
  onChangeKey,
  onToggleDirection,
  onOpenOptions,
  ariaLabel = 'Scegli criterio ordinamento',
  directionAriaLabel,
  size = 'md',
  className = '',
  arrowClassName = 'text-sky-700 dark:text-sky-300',
  warmSurface = false,
}: SplitSortControlProps<K>) {
  const activeOption = options.find((o) => o.key === value) || options[0];
  const displayLabel = activeOption?.shortLabel || activeOption?.label || 'Ordina';
  const dirTitle =
    direction === 'asc'
      ? activeOption?.ascLabel || 'Ordine crescente · Clicca per invertire'
      : activeOption?.descLabel || 'Ordine decrescente · Clicca per invertire';
  const resolvedDirAria =
    directionAriaLabel ||
    (direction === 'asc'
      ? `${activeOption?.label || 'Ordinamento'}: crescente, clicca per invertire`
      : `${activeOption?.label || 'Ordinamento'}: decrescente, clicca per invertire`);

  const heightClass =
    size === 'sm' ? 'min-h-[44px] md:min-h-[34px]' : 'min-h-[44px] md:min-h-[36px]';
  const arrowMinWidthClass = size === 'sm' ? 'min-w-[40px] md:min-w-[32px]' : 'min-w-[40px] md:min-w-[34px]';

  const containerSurfaceClass = warmSurface
    ? 'bg-white dark:bg-spesa-card border-stone-200 dark:border-spesa-border'
    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800';
  const triggerHoverClass = warmSurface
    ? 'text-stone-800 dark:text-stone-200 active:bg-stone-100 dark:active:bg-spesa-subtle hover:bg-stone-50 dark:hover:bg-spesa-subtle/70'
    : 'text-slate-800 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70';
  const dividerClass = warmSurface
    ? 'bg-stone-200 dark:bg-spesa-border'
    : 'bg-slate-200 dark:bg-slate-800';
  const arrowHoverClass = warmSurface
    ? 'hover:bg-stone-50 dark:hover:bg-spesa-subtle/70'
    : 'hover:bg-slate-50 dark:hover:bg-slate-800/70';

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`inline-flex items-stretch rounded-xl border overflow-hidden shrink-0 ${containerSurfaceClass} ${className}`}
    >
      {onOpenOptions ? (
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            onOpenOptions();
          }}
          aria-label={ariaLabel}
          className={`flex-1 min-w-0 ${heightClass} pl-2.5 pr-1.5 md:pl-3 md:pr-1.5 text-[13px] md:text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${triggerHoverClass}`}
        >
          <span className="truncate">{displayLabel}</span>
          <ChevronDown className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0 opacity-60 ml-auto" />
        </button>
      ) : (
        <div
          className={`relative flex-1 min-w-0 ${heightClass} pl-2.5 pr-1.5 md:pl-3 md:pr-2 text-[13px] md:text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${triggerHoverClass}`}
        >
          <span className="truncate">{displayLabel}</span>
          <ChevronDown className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0 opacity-60 ml-auto" />
          <select
            aria-label={ariaLabel}
            value={value}
            onChange={(e) => {
              const nextKey = e.target.value as K;
              const matched = options.find((o) => o.key === nextKey);
              triggerHaptic('light');
              onChangeKey(nextKey, matched?.defaultDir || direction);
            }}
            className={`absolute inset-0 w-full h-full opacity-0 cursor-pointer text-base md:text-xs [color-scheme:light] dark:[color-scheme:dark] ${
              warmSurface
                ? 'bg-white dark:bg-spesa-card text-stone-900 dark:text-stone-100'
                : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
            }`}
          >
            {options.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      )}

      <span className={`w-px my-2 shrink-0 ${dividerClass}`} aria-hidden="true" />

      <button
        type="button"
        onClick={() => {
          triggerHaptic('light');
          onToggleDirection();
        }}
        aria-label={resolvedDirAria}
        title={dirTitle}
        className={`${arrowMinWidthClass} ${heightClass} inline-flex items-center justify-center active:scale-95 transition-all shrink-0 ${arrowHoverClass} ${arrowClassName}`}
      >
        {direction === 'asc' ? (
          <ArrowUp className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0" />
        ) : (
          <ArrowDown className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0" />
        )}
      </button>
    </div>
  );
}
