import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Cpu,
  ExternalLink,
  Plus,
  Trash2,
} from 'lucide-react';
import type { ProductComponentRole, ProductResearchComponent } from '../types/home';
import {
  computeProductComponentsTotal,
  getProductComponentRoleLabel,
  PRODUCT_COMPONENT_ROLES,
} from '../utils/researchHelpers';

function formatEur(val: number): string {
  return val.toLocaleString('it-IT', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: val % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

function parsePriceDraft(raw: string): number | undefined {
  const clean = raw.trim().replace(/\s+/g, '').replace('€', '').replace(',', '.');
  if (!clean) return undefined;
  const num = Number(clean);
  if (!Number.isFinite(num) || num < 0) return undefined;
  return Math.min(1000000, Math.round(num * 100) / 100);
}

interface ResearchComponentsEditorProps {
  components: ProductResearchComponent[];
  onChange: (next: ProductResearchComponent[]) => void;
  onApplyTotalToPrice?: (totalEur: number) => void;
  onApplyTotalToPaid?: (totalEur: number) => void;
  showApplyToPaid?: boolean;
}

export const ResearchComponentsEditor: React.FC<ResearchComponentsEditorProps> = ({
  components,
  onChange,
  onApplyTotalToPrice,
  onApplyTotalToPaid,
  showApplyToPaid = false,
}) => {
  const [expanded, setExpanded] = useState(components.length > 0);
  const [draftRole, setDraftRole] = useState<ProductComponentRole>('cpu');
  const [draftName, setDraftName] = useState('');
  const [draftPrice, setDraftPrice] = useState('');
  const [draftStore, setDraftStore] = useState('');
  const [draftUrl, setDraftUrl] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftPurchased, setDraftPurchased] = useState(false);

  const totalEur = computeProductComponentsTotal(components);
  const purchasedCount = components.filter((c) => c.purchased).length;

  const handleAdd = () => {
    const cleanName = draftName.trim().slice(0, 120);
    if (!cleanName) return;
    if (components.length >= 24) return;
    const price = parsePriceDraft(draftPrice);
    const cleanUrl = draftUrl.trim().slice(0, 1000);
    const validUrl = /^https?:\/\/.+/.test(cleanUrl) ? cleanUrl : undefined;
    const cleanStore = draftStore.trim().slice(0, 60) || undefined;
    const cleanNotes = draftNotes.trim().slice(0, 200) || undefined;
    const nextItem: ProductResearchComponent = {
      id: `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      role: draftRole,
      name: cleanName,
      ...(typeof price === 'number' ? { priceEur: price } : {}),
      ...(cleanStore ? { store: cleanStore } : {}),
      ...(validUrl ? { url: validUrl } : {}),
      ...(cleanNotes ? { notes: cleanNotes } : {}),
      ...(draftPurchased ? { purchased: true } : {}),
    };
    onChange([...components, nextItem]);
    setDraftName('');
    setDraftPrice('');
    setDraftStore('');
    setDraftUrl('');
    setDraftNotes('');
    setDraftPurchased(false);
    // Advance role to the next common PC part for faster entry
    const idx = PRODUCT_COMPONENT_ROLES.findIndex((r) => r.id === draftRole);
    if (idx >= 0 && idx < PRODUCT_COMPONENT_ROLES.length - 1) {
      setDraftRole(PRODUCT_COMPONENT_ROLES[idx + 1].id);
    }
  };

  const handleUpdateItem = (
    id: string,
    patch: Partial<ProductResearchComponent>
  ) => {
    onChange(
      components.map((c) => {
        if (c.id !== id) return c;
        const merged: ProductResearchComponent = { ...c, ...patch };
        if (merged.priceEur === undefined) delete merged.priceEur;
        if (!merged.url) delete merged.url;
        if (!merged.store) delete merged.store;
        if (!merged.notes) delete merged.notes;
        if (!merged.purchased) delete merged.purchased;
        return merged;
      })
    );
  };

  const handleRemoveItem = (id: string) => {
    onChange(components.filter((c) => c.id !== id));
  };

  return (
    <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-500/30 bg-indigo-50/45 dark:bg-indigo-950/20 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-indigo-50/80 dark:hover:bg-indigo-950/35 transition-colors"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Cpu className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
            Componenti configurazione
          </span>
          {components.length > 0 && (
            <span className="text-[11px] font-mono font-semibold tabular-nums text-indigo-700 dark:text-indigo-300 shrink-0">
              {purchasedCount}/{components.length} · {formatEur(totalEur)}
            </span>
          )}
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-slate-500 dark:text-stone-400 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-500 dark:text-stone-400 shrink-0" />
        )}
      </button>

      {expanded && (
        <div className="px-3 pb-3 pt-1 space-y-2.5 border-t border-indigo-200/60 dark:border-indigo-500/20">
          {components.length > 0 && (
            <div className="space-y-1.5">
              {components.map((cmp) => (
                <div
                  key={cmp.id}
                  className="p-2 rounded-lg bg-white dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800 space-y-1.5"
                >
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
                    <select
                      value={cmp.role}
                      onChange={(e) =>
                        handleUpdateItem(cmp.id, {
                          role: e.target.value as ProductComponentRole,
                        })
                      }
                      aria-label="Tipo componente"
                      className="h-9 sm:h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs font-medium text-slate-900 dark:text-slate-100 shrink-0"
                    >
                      {PRODUCT_COMPONENT_ROLES.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label}
                        </option>
                      ))}
                    </select>

                    <input
                      type="text"
                      maxLength={120}
                      value={cmp.name}
                      onChange={(e) =>
                        handleUpdateItem(cmp.id, { name: e.target.value })
                      }
                      placeholder="Es. AMD Ryzen 7 7800X3D"
                      className="flex-1 min-w-[140px] h-9 sm:h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                    />

                    <div className="flex items-center gap-1 shrink-0">
                      <input
                        type="text"
                        inputMode="decimal"
                        defaultValue={
                          typeof cmp.priceEur === 'number' ? String(cmp.priceEur) : ''
                        }
                        onBlur={(e) =>
                          handleUpdateItem(cmp.id, {
                            priceEur: parsePriceDraft(e.target.value),
                          })
                        }
                        placeholder="€"
                        aria-label="Prezzo componente"
                        className="w-20 sm:w-16 h-9 sm:h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs font-mono tabular-nums text-right text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateItem(cmp.id, { purchased: !cmp.purchased })
                        }
                        title={
                          cmp.purchased
                            ? 'Segnato come acquistato'
                            : 'Segna come acquistato'
                        }
                        className={`w-9 h-9 sm:w-7 sm:h-7 rounded-md border inline-flex items-center justify-center shrink-0 transition-colors ${
                          cmp.purchased
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-slate-50 dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-400 hover:text-emerald-600'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(cmp.id)}
                        title="Rimuovi componente"
                        className="w-9 h-9 sm:w-7 sm:h-7 rounded-md border border-rose-200 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 inline-flex items-center justify-center shrink-0 hover:bg-rose-100 dark:hover:bg-rose-900/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                    <input
                      type="text"
                      maxLength={60}
                      value={cmp.store || ''}
                      onChange={(e) =>
                        handleUpdateItem(cmp.id, {
                          store: e.target.value.slice(0, 60) || undefined,
                        })
                      }
                      placeholder="Negozio (es. Amazon)"
                      className="h-9 sm:h-6.5 px-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
                    />
                    <input
                      type="url"
                      maxLength={1000}
                      value={cmp.url || ''}
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        handleUpdateItem(cmp.id, {
                          url: raw || undefined,
                        });
                      }}
                      placeholder="Link prodotto (https://...)"
                      className="h-9 sm:h-6.5 px-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
                    />
                    <input
                      type="text"
                      maxLength={200}
                      value={cmp.notes || ''}
                      onChange={(e) =>
                        handleUpdateItem(cmp.id, {
                          notes: e.target.value.slice(0, 200) || undefined,
                        })
                      }
                      placeholder="Nota breve (es. 2x16GB CL30)"
                      className="h-9 sm:h-6.5 px-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              ))}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 px-1">
                <div className="text-xs font-semibold text-slate-700 dark:text-stone-200">
                  Totale componenti:{' '}
                  <span className="font-mono tabular-nums text-indigo-700 dark:text-indigo-300">
                    {formatEur(totalEur)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {onApplyTotalToPrice && totalEur > 0 && (
                    <button
                      type="button"
                      onClick={() => onApplyTotalToPrice(totalEur)}
                      className="h-7 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold transition-colors"
                    >
                      Usa come prezzo
                    </button>
                  )}
                  {onApplyTotalToPaid && showApplyToPaid && totalEur > 0 && (
                    <button
                      type="button"
                      onClick={() => onApplyTotalToPaid(totalEur)}
                      className="h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition-colors"
                    >
                      Usa come pagato
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Add new component row */}
          {components.length < 24 && (
            <div className="p-2.5 rounded-lg border border-dashed border-indigo-300 dark:border-indigo-500/40 bg-white/80 dark:bg-slate-900/60 space-y-2">
              <div className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                Aggiungi componente ({components.length}/24)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
                <select
                  value={draftRole}
                  onChange={(e) => setDraftRole(e.target.value as ProductComponentRole)}
                  className="sm:col-span-3 h-9 sm:h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs text-slate-900 dark:text-slate-100"
                >
                  {PRODUCT_COMPONENT_ROLES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  maxLength={120}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAdd();
                    }
                  }}
                  placeholder="Nome modello (es. RTX 4070 Super)"
                  className="sm:col-span-6 h-9 sm:h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  value={draftPrice}
                  onChange={(e) => setDraftPrice(e.target.value)}
                  placeholder="Prezzo €"
                  className="sm:col-span-3 h-9 sm:h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs font-mono tabular-nums text-right text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
                <input
                  type="text"
                  maxLength={60}
                  value={draftStore}
                  onChange={(e) => setDraftStore(e.target.value)}
                  placeholder="Negozio (opzionale)"
                  className="sm:col-span-3 h-9 sm:h-7 px-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
                />
                <input
                  type="url"
                  maxLength={1000}
                  value={draftUrl}
                  onChange={(e) => setDraftUrl(e.target.value)}
                  placeholder="Link (opzionale, https://...)"
                  className="sm:col-span-5 h-9 sm:h-7 px-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
                />
                <input
                  type="text"
                  maxLength={200}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder="Note (opzionale)"
                  className="sm:col-span-4 h-9 sm:h-7 px-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-stone-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={draftPurchased}
                    onChange={(e) => setDraftPurchased(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 rounded"
                  />
                  <span>Già acquistato</span>
                </label>
                <button
                  type="button"
                  onClick={handleAdd}
                  disabled={!draftName.trim()}
                  className="min-h-[38px] sm:min-h-0 h-8 sm:h-7 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Aggiungi</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

interface ResearchComponentsListProps {
  components: ProductResearchComponent[];
  compact?: boolean;
  readOnly?: boolean;
  onTogglePurchased?: (componentId: string, nextPurchased: boolean) => void;
}

export const ResearchComponentsList: React.FC<ResearchComponentsListProps> = ({
  components,
  compact = false,
  readOnly = true,
  onTogglePurchased,
}) => {
  const [showAll, setShowAll] = useState(false);
  if (!components || components.length === 0) return null;

  const totalEur = computeProductComponentsTotal(components);
  const purchasedCount = components.filter((c) => c.purchased).length;
  const visible =
    showAll || !compact || components.length <= 4
      ? components
      : components.slice(0, 4);

  return (
    <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-500/30 bg-indigo-50/40 dark:bg-indigo-950/15 overflow-hidden">
      <div className="px-3 py-2 flex items-center justify-between gap-2 border-b border-indigo-200/60 dark:border-indigo-500/20">
        <div className="flex items-center gap-1.5 min-w-0">
          <Cpu className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
            Configurazione ({components.length})
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums shrink-0">
          <span
            className={
              purchasedCount === components.length
                ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                : 'text-slate-500 dark:text-stone-400'
            }
          >
            {purchasedCount}/{components.length} acq.
          </span>
          {totalEur > 0 && (
            <span className="font-bold text-indigo-700 dark:text-indigo-300">
              {formatEur(totalEur)}
            </span>
          )}
        </div>
      </div>

      <div className="divide-y divide-indigo-100/80 dark:divide-white/5">
        {visible.map((cmp) => (
          <div
            key={cmp.id}
            className="px-3 py-1.5 flex items-start justify-between gap-2 text-xs"
          >
            <div className="flex items-start gap-2 min-w-0">
              {!readOnly && onTogglePurchased ? (
                <button
                  type="button"
                  onClick={() => onTogglePurchased(cmp.id, !cmp.purchased)}
                  title={
                    cmp.purchased
                      ? 'Acquistato · clicca per annullare'
                      : 'Clicca per segnare come acquistato'
                  }
                  className={`mt-0.5 w-4 h-4 rounded border inline-flex items-center justify-center shrink-0 transition-colors ${
                    cmp.purchased
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-transparent hover:border-emerald-500'
                  }`}
                >
                  <Check className="w-2.5 h-2.5" />
                </button>
              ) : (
                <span
                  className={`mt-1 w-2 h-2 rounded-full shrink-0 ${
                    cmp.purchased
                      ? 'bg-emerald-500'
                      : 'bg-slate-300 dark:bg-slate-600'
                  }`}
                />
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-indigo-700 dark:text-indigo-300 shrink-0">
                    {getProductComponentRoleLabel(cmp.role, true)}
                  </span>
                  {cmp.url ? (
                    <a
                      href={cmp.url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-slate-900 dark:text-stone-100 hover:text-indigo-600 dark:hover:text-indigo-300 inline-flex items-center gap-1 break-words"
                    >
                      <span>{cmp.name}</span>
                      <ExternalLink className="w-2.5 h-2.5 opacity-60 shrink-0" />
                    </a>
                  ) : (
                    <span className="font-medium text-slate-900 dark:text-stone-100 break-words">
                      {cmp.name}
                    </span>
                  )}
                </div>
                {(cmp.store || cmp.notes) && (
                  <div className="text-[11px] text-slate-500 dark:text-stone-400 break-words">
                    {[cmp.store, cmp.notes].filter(Boolean).join(' · ')}
                  </div>
                )}
              </div>
            </div>
            {typeof cmp.priceEur === 'number' && (
              <span className="font-mono font-semibold tabular-nums text-slate-800 dark:text-stone-200 shrink-0">
                {formatEur(cmp.priceEur)}
              </span>
            )}
          </div>
        ))}
      </div>

      {compact && components.length > 4 && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="w-full py-1.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100/60 dark:hover:bg-indigo-900/30 border-t border-indigo-200/60 dark:border-indigo-500/20 transition-colors"
        >
          {showAll
            ? 'Mostra meno componenti'
            : `Vedi tutti i ${components.length} componenti`}
        </button>
      )}
    </div>
  );
};
