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
    size === 'sm' ? 'min-h-[40px] md:min-h-[34px]' : 'min-h-[44px] md:min-h-[36px]';
  const arrowMinWidthClass = size === 'sm' ? 'min-w-[34px] md:min-w-[32px]' : 'min-w-[36px] md:min-w-[34px]';

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`inline-flex items-stretch rounded-xl border bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 overflow-hidden shrink-0 ${className}`}
    >
      {onOpenOptions ? (
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            onOpenOptions();
          }}
          aria-label={ariaLabel}
          className={`flex-1 min-w-0 ${heightClass} pl-2.5 pr-1.5 text-slate-800 dark:text-slate-200 text-[12.5px] md:text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap active:bg-slate-100 dark:active:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors`}
        >
          <span className="truncate">{displayLabel}</span>
          <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-60 ml-auto" />
        </button>
      ) : (
        <div
          className={`relative flex-1 min-w-0 ${heightClass} pl-2.5 pr-2 text-slate-800 dark:text-slate-200 text-[12.5px] md:text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors`}
        >
          <span className="truncate">{displayLabel}</span>
          <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-60 ml-auto" />
          <select
            aria-label={ariaLabel}
            value={value}
            onChange={(e) => {
              const nextKey = e.target.value as K;
              const matched = options.find((o) => o.key === nextKey);
              triggerHaptic('light');
              onChangeKey(nextKey, matched?.defaultDir || direction);
            }}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer text-base md:text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark]"
          >
            {options.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      )}

      <span className="w-px bg-slate-200 dark:bg-slate-800 my-2 shrink-0" aria-hidden="true" />

      <button
        type="button"
        onClick={() => {
          triggerHaptic('light');
          onToggleDirection();
        }}
        aria-label={resolvedDirAria}
        title={dirTitle}
        className={`${arrowMinWidthClass} ${heightClass} inline-flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800/70 active:scale-95 transition-all shrink-0 ${arrowClassName}`}
      >
        {direction === 'asc' ? (
          <ArrowUp className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <ArrowDown className="w-3.5 h-3.5 shrink-0" />
        )}
      </button>
    </div>
  );
}
