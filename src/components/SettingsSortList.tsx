import React from 'react';
import { ArrowDown, ArrowUp, Check } from 'lucide-react';
import { triggerHaptic } from '../utils/haptics';

export type SettingsSortDirection = 'asc' | 'desc';

export type SettingsSortAccent = 'sky' | 'emerald' | 'amber' | 'rose';

export interface SettingsSortCriterion<K extends string> {
  key: K;
  label: string;
  defaultDir: SettingsSortDirection;
  ascLabel: string;
  descLabel: string;
  /** When false, hides the asc/desc toggle button (for single-order modes like "menu order"). */
  supportsDirection?: boolean;
  /** Optional static text shown on the right when supportsDirection is false. */
  staticRightLabel?: string;
}

interface SettingsSortListProps<K extends string> {
  value: K;
  direction: SettingsSortDirection;
  options: readonly SettingsSortCriterion<K>[];
  onSelect: (key: K, dir: SettingsSortDirection) => void;
  accent?: SettingsSortAccent;
  /** Optional extra handler called after a selection/toggle (e.g., closing a sub-picker). */
  onAfterChange?: () => void;
}

const ACCENT_STYLES: Record<
  SettingsSortAccent,
  {
    activeRow: string;
    activeCheck: string;
    activeDirBtn: string;
  }
> = {
  sky: {
    activeRow:
      'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-500/40',
    activeCheck: 'text-sky-600 dark:text-sky-400',
    activeDirBtn:
      'bg-white/90 dark:bg-spesa-card/90 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-500/35',
  },
  emerald: {
    activeRow:
      'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-100 border border-emerald-200 dark:border-emerald-500/40',
    activeCheck: 'text-emerald-600 dark:text-emerald-400',
    activeDirBtn:
      'bg-white/90 dark:bg-spesa-card/90 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-500/35',
  },
  amber: {
    activeRow:
      'bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-100 border border-amber-200 dark:border-amber-500/40',
    activeCheck: 'text-amber-600 dark:text-amber-400',
    activeDirBtn:
      'bg-white/90 dark:bg-spesa-card/90 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-500/35',
  },
  rose: {
    activeRow:
      'bg-rose-50 dark:bg-rose-500/15 text-rose-900 dark:text-rose-100 border border-rose-200 dark:border-rose-500/40',
    activeCheck: 'text-rose-600 dark:text-rose-400',
    activeDirBtn:
      'bg-white/90 dark:bg-spesa-card/90 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-500/35',
  },
};

export function SettingsSortList<K extends string>({
  value,
  direction,
  options,
  onSelect,
  accent = 'sky',
  onAfterChange,
}: SettingsSortListProps<K>) {
  const styles = ACCENT_STYLES[accent];

  return (
    <div className="space-y-1.5">
      {options.map((criterion) => {
        const active = value === criterion.key;
        const effectiveDir: SettingsSortDirection = active ? direction : criterion.defaultDir;
        const dirLabel =
          effectiveDir === 'asc' ? criterion.ascLabel : criterion.descLabel;
        const supportsDir = criterion.supportsDirection !== false;

        return (
          <div
            key={criterion.key}
            className={`w-full min-h-[50px] pl-3.5 pr-2 rounded-2xl flex items-center justify-between gap-2 transition-colors ${
              active
                ? styles.activeRow
                : 'bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 border border-slate-200/60 dark:border-spesa-border'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onSelect(criterion.key, effectiveDir);
                onAfterChange?.();
              }}
              className="flex-1 min-w-0 min-h-[44px] flex items-center gap-2 text-sm font-semibold text-left cursor-pointer"
            >
              <span className="truncate">{criterion.label}</span>
              {active && <Check className={`w-4 h-4 shrink-0 ${styles.activeCheck}`} />}
            </button>

            {supportsDir ? (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  const nextDir: SettingsSortDirection = active
                    ? direction === 'asc'
                      ? 'desc'
                      : 'asc'
                    : effectiveDir === 'asc'
                      ? 'desc'
                      : 'asc';
                  onSelect(criterion.key, nextDir);
                  onAfterChange?.();
                }}
                aria-label={`Inverti ordine ${criterion.label}`}
                className={`min-h-[38px] px-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer ${
                  active
                    ? styles.activeDirBtn
                    : 'text-slate-500 dark:text-stone-400 hover:bg-white/60 dark:hover:bg-spesa-card/60'
                }`}
              >
                {effectiveDir === 'asc' ? (
                  <ArrowUp className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <ArrowDown className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{dirLabel}</span>
              </button>
            ) : criterion.staticRightLabel ? (
              <span className="min-h-[38px] px-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 shrink-0 text-slate-400 dark:text-stone-400">
                {criterion.staticRightLabel}
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
