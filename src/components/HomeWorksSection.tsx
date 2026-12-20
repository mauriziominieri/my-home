import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Home,
  Paintbrush,
  Paperclip,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ProductResearchRecord } from '../types/home';
import {
  formatEuroIt,
  getResearchRoomLabel,
  getResearchStatusMeta,
  isNoLinkResearchUrl,
  ResearchRoomId,
} from '../utils/researchHelpers';
import { LinkedFurnitureMapLinks, MappaLinkableTarget } from './LinkedFurnitureMapLinks';

export interface HomeWorkDraftPreset {
  title: string;
  store: string;
  room?: ResearchRoomId | '';
  priceEur?: number;
  paidPriceEur?: number;
  notes?: string;
  color?: string;
}

const DEFAULT_HOME_WORK_PRESETS: Array<HomeWorkDraftPreset & { key: string; matchKeyword: string; chipLabel: string }> = [
  {
    key: 'pittura_casa',
    matchKeyword: 'pittura',
    chipLabel: 'Pittura casa · 2.400 €',
    title: 'Pittura casa (mattone chiaro salone/cucina + bianca antimuffa)',
    store: 'Imbianchino / Pittura',
    priceEur: 2400,
    paidPriceEur: 2400,
    color: 'Mattone chiaro / Bianco antimuffa',
    notes: 'Pittura mattone chiaro in salone e cucina, più pittura bianca antimuffa nel resto della casa.',
  },
  {
    key: 'parato_matrimoniale',
    matchKeyword: 'parat',
    chipLabel: 'Parato matrimoniale · 1.794 €',
    title: 'Parato Camera Matrimoniale',
    store: 'Carta da parati',
    room: 'stanza_matrimoniale',
    priceEur: 1794,
    paidPriceEur: 1794,
    notes: 'Carta da parati per la camera matrimoniale.',
  },
];

export interface HomeWorksSectionProps {
  items: ProductResearchRecord[];
  allLavoriItems: ProductResearchRecord[];
  getEffectiveItem: (item: ProductResearchRecord) => ProductResearchRecord;
  attachmentCountById?: Record<string, number>;
  readOnly: boolean;
  isFilteredToLavori: boolean;
  onToggleFilterToLavori: () => void;
  onAddHomeWork: (preset?: HomeWorkDraftPreset) => void;
  onEditItem: (item: ProductResearchRecord) => void;
  onDeleteItem: (item: ProductResearchRecord) => void;
  compact?: boolean;
  hideItemsList?: boolean;
  linkedFurnitureByResearchId?: Record<string, MappaLinkableTarget[]>;
  onOpenFurnitureOnMap?: (furnitureId: string) => void;
}

export const HomeWorksSection: React.FC<HomeWorksSectionProps> = ({
  items,
  allLavoriItems,
  getEffectiveItem,
  attachmentCountById,
  readOnly,
  isFilteredToLavori,
  onToggleFilterToLavori,
  onAddHomeWork,
  onEditItem,
  onDeleteItem,
  compact = false,
  hideItemsList = false,
  linkedFurnitureByResearchId,
  onOpenFurnitureOnMap,
}) => {
  const [expanded, setExpanded] = useState(true);

  const totals = items.reduce(
    (acc, raw) => {
      const eff = getEffectiveItem(raw);
      const price =
        eff.status === 'acquistato' && typeof eff.paidPriceEur === 'number'
          ? eff.paidPriceEur
          : typeof eff.priceEur === 'number'
            ? eff.priceEur
            : 0;
      acc.total += price;
      if (eff.status === 'acquistato' && typeof eff.paidPriceEur === 'number') {
        acc.paid += eff.paidPriceEur;
        acc.paidCount += 1;
      }
      return acc;
    },
    { total: 0, paid: 0, paidCount: 0 }
  );

  const missingPresets = !readOnly
    ? DEFAULT_HOME_WORK_PRESETS.filter(
        (preset) =>
          !allLavoriItems.some((item) =>
            getEffectiveItem(item).title.toLowerCase().includes(preset.matchKeyword)
          )
      )
    : [];

  const totalCount = allLavoriItems.length;

  return (
    <section
      aria-label="Lavori e finiture di casa"
      className={`rounded-2xl sm:rounded-xl border border-amber-200/90 bg-amber-50/60 dark:border-amber-500/30 dark:bg-amber-950/15 overflow-hidden ${
        compact ? 'text-xs' : ''
      }`}
    >
      {/* Header */}
      <div
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          compact ? 'px-3.5 py-3' : 'px-4 py-3.5 sm:py-3'
        } ${expanded && !hideItemsList && (items.length > 0 || missingPresets.length > 0) ? 'border-b border-amber-200/75 dark:border-amber-500/25' : ''}`}
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 border border-amber-200/90 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-500/35 flex items-center justify-center shrink-0 mt-0.5">
            <Paintbrush className="w-4 h-4" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                aria-expanded={expanded}
                className="inline-flex items-center gap-1 text-left font-semibold text-amber-950 dark:text-amber-100 hover:underline focus:outline-none"
              >
                <span className={compact ? 'text-sm' : 'text-xs sm:text-sm'}>
                  Lavori &amp; Finiture
                </span>
                {!hideItemsList && (items.length > 0 || missingPresets.length > 0) && (
                  expanded ? (
                    <ChevronDown className="w-3.5 h-3.5 text-amber-700/80 dark:text-amber-300/80 shrink-0" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-amber-700/80 dark:text-amber-300/80 shrink-0" />
                  )
                )}
              </button>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-100 text-amber-900 border border-amber-300/80 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-500/40 tabular-nums">
                {items.length} {items.length === 1 ? 'voce' : 'voci'}
              </span>
              {totals.total > 0 && (
                <span className="text-xs font-bold font-mono tabular-nums text-amber-900 dark:text-amber-200">
                  {formatEuroIt(totals.total)}
                </span>
              )}
              {totals.paidCount > 0 && totals.paid !== totals.total && (
                <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 tabular-nums">
                  (pagato {formatEuroIt(totals.paid)})
                </span>
              )}
            </div>
            <p className="text-[11px] text-amber-900/80 dark:text-amber-200/75 leading-relaxed">
              Spese non-prodotto come pittura, parati, posa e manodopera: tenute separate dagli articoli ma incluse nel totale casa.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {totalCount > 0 && (
            <button
              type="button"
              onClick={onToggleFilterToLavori}
              aria-pressed={isFilteredToLavori}
              className={`min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl sm:rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                isFilteredToLavori
                  ? 'bg-amber-600 text-white border-amber-600 hover:bg-amber-700 dark:bg-amber-500 dark:text-stone-950 dark:border-amber-500'
                  : 'bg-white text-amber-900 border-amber-300 hover:bg-amber-100/70 dark:bg-slate-900 dark:text-amber-200 dark:border-amber-500/40 dark:hover:bg-amber-500/20'
              }`}
            >
              <span>{isFilteredToLavori ? 'Mostra tutto' : 'Vista schede'}</span>
            </button>
          )}
          {!readOnly && (
            <button
              type="button"
              onClick={() => onAddHomeWork()}
              className="min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl sm:rounded-lg text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 dark:text-stone-950 dark:bg-amber-400 dark:hover:bg-amber-300 transition-colors whitespace-nowrap shadow-xs"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Aggiungi lavoro</span>
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      {expanded && !hideItemsList && (
        <div className={`${compact ? 'px-3.5 py-3 space-y-2.5' : 'px-4 py-3 space-y-3'}`}>
          {items.length > 0 ? (
            <div className="divide-y divide-amber-200/70 dark:divide-amber-500/20 rounded-xl border border-amber-200/80 dark:border-amber-500/25 bg-white/90 dark:bg-slate-900/70 overflow-hidden">
              {items.map((raw) => {
                const eff = getEffectiveItem(raw);
                const statusMeta = getResearchStatusMeta(eff.status);
                const roomLabel = eff.room ? getResearchRoomLabel(eff.room) : '';
                const hasRealUrl = !isNoLinkResearchUrl(eff.url);
                const displayPrice =
                  eff.status === 'acquistato' && typeof eff.paidPriceEur === 'number'
                    ? eff.paidPriceEur
                    : eff.priceEur;
                const attachCount = attachmentCountById?.[raw.id] || 0;

                return (
                  <div
                    key={raw.id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                      compact ? 'px-3 py-2.5' : 'px-3.5 py-2.5'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 break-words">
                          {eff.title}
                        </span>
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-medium whitespace-nowrap ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                        <span>{eff.store}</span>
                        {roomLabel && roomLabel !== 'Nessuna stanza' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Home className="w-3 h-3 shrink-0" />
                              <span>{roomLabel}</span>
                            </span>
                          </>
                        )}
                        {eff.color && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{eff.color}</span>
                          </>
                        )}
                        {attachCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300 font-medium tabular-nums">
                              <Paperclip className="w-3 h-3 shrink-0" />
                              <span>{attachCount}</span>
                            </span>
                          </>
                        )}
                      </div>
                      {eff.notes && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug line-clamp-2">
                          {eff.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                      <div className="text-left sm:text-right">
                        <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {typeof displayPrice === 'number'
                            ? formatEuroIt(displayPrice)
                            : 'Prezzo n/d'}
                        </div>
                        {eff.status === 'acquistato' &&
                          typeof eff.paidPriceEur === 'number' &&
                          typeof eff.priceEur === 'number' &&
                          eff.paidPriceEur !== eff.priceEur && (
                            <div className="text-[10px] text-slate-500 line-through font-mono tabular-nums">
                              {formatEuroIt(eff.priceEur)}
                            </div>
                          )}
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {linkedFurnitureByResearchId?.[raw.id]?.length ? (
                          <LinkedFurnitureMapLinks
                            items={linkedFurnitureByResearchId[raw.id]}
                            variant={compact ? 'mobile-card' : 'desktop'}
                            onSelect={(targetId) => onOpenFurnitureOnMap?.(targetId)}
                          />
                        ) : null}
                        {hasRealUrl && (
                          <a
                            href={eff.url}
                            target="_blank"
                            rel="noreferrer"
                            title="Apri link riferimento"
                            aria-label={`Apri link per ${eff.title}`}
                            className="w-9 h-9 sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sky-600 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-slate-700 transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {!readOnly && (
                          <>
                            <button
                              type="button"
                              onClick={() => onEditItem(raw)}
                              title="Modifica voce"
                              aria-label={`Modifica ${eff.title}`}
                              className="w-9 h-9 sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-slate-700 transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteItem(raw)}
                              title="Elimina voce"
                              aria-label={`Elimina ${eff.title}`}
                              className="w-9 h-9 sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-300 dark:hover:bg-rose-950/40 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-amber-900/75 dark:text-amber-200/75">
              Nessuna voce in Lavori &amp; Finiture ancora salvata. Puoi aggiungere spese senza link (es. pittura, posa, carta da parati, manodopera) con importo e allegati come preventivi o fatture.
            </p>
          )}

          {missingPresets.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-900/80 dark:text-amber-200/80">
                <Sparkles className="w-3 h-3 shrink-0" />
                <span>Aggiunta rapida:</span>
              </span>
              {missingPresets.map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => onAddHomeWork(preset)}
                  className="min-h-[36px] sm:min-h-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-amber-300/90 bg-white hover:bg-amber-100/70 text-amber-950 dark:border-amber-500/40 dark:bg-slate-900/85 dark:hover:bg-amber-500/20 dark:text-amber-100 text-[11px] font-semibold transition-colors tabular-nums"
                >
                  <Plus className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>{preset.chipLabel}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
